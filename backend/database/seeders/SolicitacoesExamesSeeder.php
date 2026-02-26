<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use App\Models\SolicitacaoExameLaboratorio;
use App\Models\Paciente;
use App\Models\Exame;
use App\Models\Medico;
use App\Models\Hospital;
use App\Models\Consulta;
use App\Models\Atendimento;
use Carbon\Carbon;
use Illuminate\Support\Facades\DB;

class SolicitacoesExamesSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        // Buscar dados existentes
        $pacientes = Paciente::all();
        $exames = Exame::where('tipo', 'laboratorio')->where('ativo', true)->get();
        $medicos = Medico::all();
        $hospitais = Hospital::all();
        $consultas = Consulta::all();
        $atendimentos = Atendimento::all();

        if ($pacientes->isEmpty() || $exames->isEmpty() || $medicos->isEmpty() || $hospitais->isEmpty()) {
            $this->command->warn('É necessário ter pacientes, exames, médicos e hospitais cadastrados antes de criar solicitações de exames.');
            return;
        }

        $statuses = ['solicitado', 'agendado', 'em_andamento', 'concluido', 'cancelado'];
        $statusWeights = [
            'solicitado' => 30,
            'agendado' => 20,
            'em_andamento' => 15,
            'concluido' => 30,
            'cancelado' => 5,
        ];

        $solicitacoes = [];
        $hoje = Carbon::today();
        $totalCriadas = 0;
        
        // Criar alguns grupos para testar requisição em massa
        $gruposParaMassa = 3; // 3 grupos com 5-7 exames cada
        $examesPorGrupo = [5, 6, 7]; // Número de exames por grupo
        
        // Criar grupos para requisição em massa
        for ($g = 0; $g < $gruposParaMassa; $g++) {
            $bulkGroupId = 'BULK-' . time() . '-' . uniqid() . '-' . $g;
            $pacienteGrupo = $pacientes->random();
            $medicoGrupo = $medicos->random();
            $hospitalGrupo = $hospitais->random();
            $consultaGrupo = !$consultas->isEmpty() ? $consultas->random() : null;
            $atendimentoGrupo = !$atendimentos->isEmpty() ? $atendimentos->random() : null;
            
            $numExamesGrupo = $examesPorGrupo[$g] ?? 5;
            $dataSolicitacaoGrupo = $hoje->copy()->subDays(rand(0, 30));
            
            for ($e = 0; $e < $numExamesGrupo; $e++) {
                $exame = $exames->random();
                $status = $this->weightedRandom($statuses, $statusWeights);
                
                $dataPrevista = $dataSolicitacaoGrupo->copy()->addDays(rand(1, 7));
                $dataRealizacao = null;
                $dataResultado = null;
                $resultado = null;
                
                if (in_array($status, ['concluido'])) {
                    $dataRealizacao = $dataPrevista->copy()->addDays(rand(0, 2));
                    $dataResultado = $dataRealizacao->copy()->addDays(rand(0, 3));
                    $resultado = "Resultado do exame {$exame->nome}:\nValores dentro da normalidade.";
                } elseif (in_array($status, ['em_andamento', 'agendado'])) {
                    $dataRealizacao = $dataPrevista->copy()->addDays(rand(-1, 1));
                }
                
                $urgente = rand(1, 100) <= 20;
                
                $hospitalId = $consultaGrupo 
                    ? ($consultaGrupo->hospital_id ?? $consultaGrupo->hospital_destino_id ?? $hospitalGrupo->id)
                    : ($atendimentoGrupo ? $atendimentoGrupo->hospital_id : $hospitalGrupo->id);
                
                $solicitacoes[] = [
                    'bulk_group_id' => $bulkGroupId,
                    'consulta_id' => $consultaGrupo ? $consultaGrupo->id : null,
                    'atendimento_id' => $atendimentoGrupo ? $atendimentoGrupo->id : null,
                    'paciente_id' => $pacienteGrupo->id,
                    'exame_id' => $exame->id,
                    'medico_solicitante_id' => $medicoGrupo->id,
                    'hospital_id' => $hospitalId,
                    'data_solicitacao' => $dataSolicitacaoGrupo->format('Y-m-d'),
                    'data_prevista_realizacao' => $dataPrevista->format('Y-m-d'),
                    'data_realizacao' => $dataRealizacao ? $dataRealizacao->format('Y-m-d') : null,
                    'data_resultado' => $dataResultado ? $dataResultado->format('Y-m-d') : null,
                    'status' => $status,
                    'observacoes' => null,
                    'resultado' => $resultado,
                    'urgente' => $urgente,
                    'created_at' => $dataSolicitacaoGrupo->format('Y-m-d H:i:s'),
                    'updated_at' => now()->format('Y-m-d H:i:s'),
                ];
                $totalCriadas++;
            }
        }
        
        // Criar solicitações individuais para completar 30
        $restantes = 30 - $totalCriadas;
        for ($i = 0; $i < $restantes; $i++) {
            // Selecionar dados aleatórios
            $paciente = $pacientes->random();
            $exame = $exames->random();
            $medico = $medicos->random();
            $hospital = $hospitais->random();
            
            // Decidir se é de consulta ou atendimento (70% consulta, 30% atendimento)
            $consulta = null;
            $atendimento = null;
            $hospitalId = $hospital->id;
            
            if (rand(1, 100) <= 70 && !$consultas->isEmpty()) {
                // Solicitação de consulta
                $consulta = $consultas->random();
                $hospitalId = $consulta->hospital_id ?? $consulta->hospital_destino_id ?? $hospital->id;
            } elseif (!$atendimentos->isEmpty()) {
                // Solicitação de atendimento
                $atendimento = $atendimentos->random();
                $hospitalId = $atendimento->hospital_id ?? $hospital->id;
            }
            
            // Selecionar status baseado nos pesos
            $status = $this->weightedRandom($statuses, $statusWeights);
            
            // Gerar datas
            $dataSolicitacao = $hoje->copy()->subDays(rand(0, 30));
            $dataPrevista = $dataSolicitacao->copy()->addDays(rand(1, 7));
            
            $dataRealizacao = null;
            $dataResultado = null;
            $resultado = null;
            
            if (in_array($status, ['concluido'])) {
                $dataRealizacao = $dataPrevista->copy()->addDays(rand(0, 2));
                $dataResultado = $dataRealizacao->copy()->addDays(rand(0, 3));
                $resultado = "Resultado do exame {$exame->nome}:\nValores dentro da normalidade.";
            } elseif (in_array($status, ['em_andamento', 'agendado'])) {
                $dataRealizacao = $dataPrevista->copy()->addDays(rand(-1, 1));
            }
            
            // Decidir se é urgente (20% de chance)
            $urgente = rand(1, 100) <= 20;
            
            // Observações opcionais
            $observacoes = null;
            if (rand(1, 100) <= 30) {
                $observacoes = [
                    'Paciente em jejum',
                    'Coleta preferencial pela manhã',
                    'Aguardar resultado para continuidade do tratamento',
                    'Paciente alérgico a látex',
                ][rand(0, 3)];
            }
            
            $solicitacoes[] = [
                'bulk_group_id' => null, // Solicitações individuais não têm bulk_group_id
                'consulta_id' => $consulta ? $consulta->id : null,
                'atendimento_id' => $atendimento ? $atendimento->id : null,
                'paciente_id' => $paciente->id,
                'exame_id' => $exame->id,
                'medico_solicitante_id' => $medico->id,
                'hospital_id' => $hospitalId,
                'data_solicitacao' => $dataSolicitacao->format('Y-m-d'),
                'data_prevista_realizacao' => $dataPrevista->format('Y-m-d'),
                'data_realizacao' => $dataRealizacao ? $dataRealizacao->format('Y-m-d') : null,
                'data_resultado' => $dataResultado ? $dataResultado->format('Y-m-d') : null,
                'status' => $status,
                'observacoes' => $observacoes,
                'resultado' => $resultado,
                'urgente' => $urgente,
                'created_at' => $dataSolicitacao->format('Y-m-d H:i:s'),
                'updated_at' => now()->format('Y-m-d H:i:s'),
            ];
            $totalCriadas++;
        }
        
        // Inserir em lote
        DB::table('solicitacoes_exames_laboratoriais')->insert($solicitacoes);
        
        $this->command->info("{$totalCriadas} solicitações de exames criadas com sucesso!");
        $this->command->info("Incluindo {$gruposParaMassa} grupos para teste de requisição em massa.");
    }
    
    /**
     * Seleciona um item aleatório baseado em pesos
     */
    private function weightedRandom(array $items, array $weights): string
    {
        $total = array_sum($weights);
        $random = rand(1, $total);
        $current = 0;
        
        foreach ($items as $index => $item) {
            $current += $weights[$item];
            if ($random <= $current) {
                return $item;
            }
        }
        
        return $items[0];
    }
}
