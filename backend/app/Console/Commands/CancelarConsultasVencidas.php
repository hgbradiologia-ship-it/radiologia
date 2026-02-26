<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use App\Models\Consulta;
use App\Services\RupeService;
use Carbon\Carbon;
use Illuminate\Support\Facades\Log;

class CancelarConsultasVencidas extends Command
{
    /**
     * The name and signature of the console command.
     *
     * @var string
     */
    protected $signature = 'consultas:cancelar-vencidas';

    /**
     * The console command description.
     *
     * @var string
     */
    protected $description = 'Cancela automaticamente consultas agendadas com data passada';

    /**
     * Execute the console command.
     */
    public function handle()
    {
        try {
            $agora = Carbon::now();
            
            // Buscar todas as consultas agendadas que devem ser canceladas:
            // 1. Data da consulta é anterior a hoje, OU
            // 2. Data da consulta é hoje mas a hora já passou (se hora_consulta não for null)
            $query = Consulta::where('status', 'agendada')
                ->where(function($q) use ($agora) {
                    // Consultas com data anterior a hoje
                    $q->whereDate('data_consulta', '<', $agora->format('Y-m-d'))
                      // OU consultas de hoje com hora já passada
                      ->orWhere(function($subQ) use ($agora) {
                          $subQ->whereDate('data_consulta', '=', $agora->format('Y-m-d'))
                               ->whereNotNull('hora_consulta')
                               ->whereRaw("CONCAT(data_consulta, ' ', hora_consulta) < ?", [$agora->format('Y-m-d H:i:s')]);
                      });
                });
            
            $consultasVencidas = $query->get();
            
            if ($consultasVencidas->count() > 0) {
                $canceladas = 0;
                $rupesCanceladas = 0;
                
                // Processar cada consulta individualmente para cancelar RUPEs
                foreach ($consultasVencidas as $consulta) {
                    try {
                        // Atualizar status da consulta
                        $consulta->update([
                            'status' => 'cancelada',
                            'updated_at' => Carbon::now()
                        ]);
                        $canceladas++;
                        
                        // Se tem RUPE gerado, cancelar também
                        $temRupeGerado = $consulta->rupe_gerado || $consulta->numero_rupe;
                        
                        if ($temRupeGerado && $consulta->numero_rupe) {
                            try {
                                // Obter hospital_id da consulta para usar credenciais corretas
                                $hospitalIdRupeConsulta = $consulta->hospital_id ?? $consulta->hospital_destino_id ?? null;
                                $rupeService = new RupeService($hospitalIdRupeConsulta);
                                
                                // Cancelar RUPE na API
                                $resultado = $rupeService->cancelarRupe(
                                    $consulta->numero_rupe,
                                    $consulta->numero_dc,
                                    'saudeconecta',
                                    null
                                );
                                
                                if ($resultado['success']) {
                                    // Atualizar estado do RUPE no banco
                                    $consulta->estado_rupe = 'C';
                                    $consulta->estado_rupe_descricao = 'CANCELADA';
                                    $consulta->rupe_pago = false;
                                    $consulta->save();
                                    $rupesCanceladas++;
                                    
                                    Log::info('RUPE cancelada automaticamente ao cancelar consulta vencida', [
                                        'consulta_id' => $consulta->id,
                                        'numero_rupe' => $consulta->numero_rupe,
                                    ]);
                                } else {
                                    Log::warning('Erro ao cancelar RUPE ao cancelar consulta vencida', [
                                        'consulta_id' => $consulta->id,
                                        'numero_rupe' => $consulta->numero_rupe,
                                        'erro' => $resultado['message'] ?? 'Erro desconhecido',
                                    ]);
                                }
                            } catch (\Exception $e) {
                                Log::error('Exceção ao cancelar RUPE ao cancelar consulta vencida: ' . $e->getMessage(), [
                                    'consulta_id' => $consulta->id,
                                    'numero_rupe' => $consulta->numero_rupe,
                                ]);
                            }
                        }
                    } catch (\Exception $e) {
                        Log::warning("Erro ao cancelar consulta {$consulta->id}: " . $e->getMessage());
                    }
                }
                
                $mensagem = "Canceladas automaticamente {$canceladas} consulta(s) agendada(s) com data/hora passada";
                if ($rupesCanceladas > 0) {
                    $mensagem .= " e {$rupesCanceladas} RUPE(s) cancelada(s)";
                }
                
                $this->info($mensagem);
                Log::info($mensagem);
                
                return Command::SUCCESS;
            } else {
                $this->info('Nenhuma consulta agendada vencida encontrada.');
                return Command::SUCCESS;
            }
        } catch (\Exception $e) {
            $this->error('Erro ao cancelar consultas agendadas vencidas: ' . $e->getMessage());
            Log::error('Erro ao cancelar consultas agendadas vencidas: ' . $e->getMessage());
            return Command::FAILURE;
        }
    }
}
