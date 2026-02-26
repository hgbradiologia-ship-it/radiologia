<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use App\Models\Consulta;
use App\Services\RupeService;
use App\Services\SmsService;
use Carbon\Carbon;
use Illuminate\Support\Facades\Log;

class CancelarRupesVencidas extends Command
{
    /**
     * The name and signature of the console command.
     *
     * @var string
     */
    protected $signature = 'rupes:cancelar-vencidas';

    /**
     * The console command description.
     *
     * @var string
     */
    protected $description = 'Cancela automaticamente RUPEs não pagos após 48 horas e cancela as consultas associadas';

    /**
     * Execute the console command.
     */
    public function handle()
    {
        try {
            $agora = Carbon::now();
            $limite48Horas = $agora->copy()->subHours(48);
            
            // Buscar consultas com RUPE gerado há mais de 48 horas e não pagas
            $consultasComRupeVencido = Consulta::where('rupe_gerado', true)
                ->whereNotNull('numero_rupe')
                ->where('rupe_pago', false)
                ->where('status', '!=', 'cancelada')
                ->whereNotNull('data_geracao_rupe')
                ->where('data_geracao_rupe', '<=', $limite48Horas)
                ->get();
            
            if ($consultasComRupeVencido->count() > 0) {
                $rupesCanceladas = 0;
                $consultasCanceladas = 0;
                
                foreach ($consultasComRupeVencido as $consulta) {
                    try {
                        // Verificar status atual do RUPE na API antes de cancelar
                        $hospitalIdRupeConsulta = $consulta->hospital_id ?? $consulta->hospital_destino_id ?? null;
                        $rupeService = new RupeService($hospitalIdRupeConsulta);
                        
                        // Consultar status do RUPE
                        $statusRupe = $rupeService->consultarRupe($consulta->numero_rupe ?? $consulta->numero_dc);
                        
                        // Verificar formato de resposta da API
                        $sitDC = null;
                        if ($statusRupe['success'] && isset($statusRupe['data']['DC']['DCItem'][0])) {
                            $sitDC = $statusRupe['data']['DC']['DCItem'][0]['sitDC'] ?? null;
                        } elseif ($statusRupe['success'] && isset($statusRupe['data']['sitDC'])) {
                            $sitDC = $statusRupe['data']['sitDC'];
                        }
                        
                        // Se o RUPE já foi pago, atualizar status e pular
                        if ($sitDC === 'P') {
                            $consulta->rupe_pago = true;
                            $consulta->estado_rupe = 'P';
                            $consulta->estado_rupe_descricao = 'PAGA';
                            $consulta->save();
                            continue;
                        }
                        
                        // Se o RUPE já foi anulado, apenas cancelar a consulta
                        if ($sitDC === 'A') {
                            // RUPE já anulado na API, atualizar estado e cancelar consulta
                            $consulta->estado_rupe = 'A';
                            $consulta->estado_rupe_descricao = 'ANULADA';
                            $consulta->rupe_pago = false;
                            $consulta->save();
                            $this->cancelarConsultaPorRupeAnulado($consulta);
                            $consultasCanceladas++;
                            continue;
                        }
                        
                        // Cancelar RUPE na API
                        $resultado = $rupeService->cancelarRupe(
                            $consulta->numero_rupe,
                            $consulta->numero_dc,
                            'saudeconecta',
                            'consulta' . str_pad($consulta->id, 6, '0', STR_PAD_LEFT)
                        );
                        
                        if ($resultado['success']) {
                            // Atualizar estado do RUPE no banco
                            $consulta->estado_rupe = 'A';
                            $consulta->estado_rupe_descricao = 'ANULADA';
                            $consulta->rupe_pago = false;
                            $consulta->save();
                            $rupesCanceladas++;
                            
                            // Cancelar consulta associada
                            $this->cancelarConsultaPorRupeAnulado($consulta);
                            $consultasCanceladas++;
                            
                            Log::info('RUPE vencido cancelado automaticamente e consulta cancelada', [
                                'consulta_id' => $consulta->id,
                                'numero_rupe' => $consulta->numero_rupe,
                                'data_geracao' => $consulta->data_geracao_rupe,
                            ]);
                        } else {
                            Log::warning('Erro ao cancelar RUPE vencido', [
                                'consulta_id' => $consulta->id,
                                'numero_rupe' => $consulta->numero_rupe,
                                'erro' => $resultado['message'] ?? 'Erro desconhecido',
                            ]);
                        }
                    } catch (\Exception $e) {
                        Log::error('Exceção ao processar RUPE vencido: ' . $e->getMessage(), [
                            'consulta_id' => $consulta->id,
                            'numero_rupe' => $consulta->numero_rupe,
                            'trace' => $e->getTraceAsString(),
                        ]);
                    }
                }
                
                $mensagem = "Processadas {$consultasComRupeVencido->count()} consulta(s) com RUPE vencido. {$rupesCanceladas} RUPE(s) cancelada(s) e {$consultasCanceladas} consulta(s) cancelada(s).";
                
                $this->info($mensagem);
                Log::info($mensagem);
                
                return Command::SUCCESS;
            } else {
                $this->info('Nenhuma consulta com RUPE vencido encontrada.');
                return Command::SUCCESS;
            }
        } catch (\Exception $e) {
            $this->error('Erro ao cancelar RUPEs vencidos: ' . $e->getMessage());
            Log::error('Erro ao cancelar RUPEs vencidos: ' . $e->getMessage());
            return Command::FAILURE;
        }
    }
    
    /**
     * Cancela uma consulta quando seu RUPE é anulado
     */
    private function cancelarConsultaPorRupeAnulado(Consulta $consulta)
    {
        try {
            // Atualizar status da consulta para cancelada
            $consulta->status = 'cancelada';
            $consulta->save();
            
            // Enviar SMS de cancelamento se configurado
            try {
                $smsService = app(SmsService::class);
                $consulta->load(['paciente', 'medico', 'hospital']);
                
                if ($consulta->paciente && $consulta->paciente->telefone) {
                    $smsService->sendConsultaCancelamento($consulta);
                }
            } catch (\Exception $e) {
                Log::warning('Erro ao enviar SMS de cancelamento: ' . $e->getMessage());
            }
            
            Log::info('Consulta cancelada devido a RUPE anulado', [
                'consulta_id' => $consulta->id,
                'numero_rupe' => $consulta->numero_rupe,
            ]);
        } catch (\Exception $e) {
            Log::error('Erro ao cancelar consulta por RUPE anulado: ' . $e->getMessage(), [
                'consulta_id' => $consulta->id,
            ]);
        }
    }
}

