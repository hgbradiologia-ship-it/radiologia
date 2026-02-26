<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use App\Models\Consulta;
use App\Models\Paciente;
use App\Models\Medico;
use App\Models\Hospital;
use Carbon\Carbon;

class ConsultasMaternidadeSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        // Buscar ou criar hospital Maternidade
        $maternidade = Hospital::firstOrCreate(
            ['nome' => 'Maternidade'],
            [
                'tipo' => 'central',
                'endereco' => 'Endereço da Maternidade',
                'telefone' => null,
                'email' => null,
                'ativo' => true,
            ]
        );

        $this->command->info("✅ Hospital Maternidade: ID {$maternidade->id}");

        // Buscar médicos de Ginecologia ou Obstetrícia, ou criar se não existirem
        $medicosMaternidade = Medico::whereIn('especialidade', ['Ginecologia', 'Obstetrícia', 'Ginecologia e Obstetrícia'])
            ->where('hospital_id', $maternidade->id)
            ->get();

        if ($medicosMaternidade->isEmpty()) {
            // Criar médicos para a maternidade se não existirem
            $medicosMaternidade = collect([
                Medico::firstOrCreate(
                    ['crm' => 'CRM-MAT-001'],
                    [
                        'nome' => 'Dra. Maria Silva',
                        'especialidade' => 'Ginecologia',
                        'hospital_id' => $maternidade->id,
                        'email' => 'maria.silva@maternidade.com',
                        'telefone' => '+244 923 456 789',
                    ]
                ),
                Medico::firstOrCreate(
                    ['crm' => 'CRM-MAT-002'],
                    [
                        'nome' => 'Dra. Ana Santos',
                        'especialidade' => 'Obstetrícia',
                        'hospital_id' => $maternidade->id,
                        'email' => 'ana.santos@maternidade.com',
                        'telefone' => '+244 923 456 790',
                    ]
                ),
                Medico::firstOrCreate(
                    ['crm' => 'CRM-MAT-003'],
                    [
                        'nome' => 'Dr. João Costa',
                        'especialidade' => 'Ginecologia e Obstetrícia',
                        'hospital_id' => $maternidade->id,
                        'email' => 'joao.costa@maternidade.com',
                        'telefone' => '+244 923 456 791',
                    ]
                ),
            ]);
        }

        $this->command->info("✅ Médicos da Maternidade: {$medicosMaternidade->count()}");

        // Buscar pacientes
        $pacientes = Paciente::all();
        
        if ($pacientes->isEmpty()) {
            $this->command->warn('⚠️  Nenhum paciente encontrado. Criando pacientes de exemplo...');
            // Criar alguns pacientes de exemplo
            $pacientes = collect([
                Paciente::create([
                    'nome' => 'Maria da Silva',
                    'nif' => '12345678901',
                    'email' => 'maria@example.com',
                    'telefone' => '+244 923 111 111',
                ]),
                Paciente::create([
                    'nome' => 'Ana Santos',
                    'nif' => '12345678902',
                    'email' => 'ana@example.com',
                    'telefone' => '+244 923 111 112',
                ]),
                Paciente::create([
                    'nome' => 'Joana Costa',
                    'nif' => '12345678903',
                    'email' => 'joana@example.com',
                    'telefone' => '+244 923 111 113',
                ]),
            ]);
        }

        $statuses = ['agendada', 'confirmada', 'realizada', 'cancelada'];
        $statusWeights = [
            'agendada' => 30,
            'confirmada' => 25,
            'realizada' => 35,
            'cancelada' => 10,
        ];

        $consultas = [];
        $hoje = Carbon::today();
        
        // Criar 20 consultas na Maternidade
        for ($i = 0; $i < 20; $i++) {
            // Selecionar paciente aleatório
            $paciente = $pacientes->random();
            
            // Selecionar médico da maternidade
            $medico = $medicosMaternidade->random();
            
            // Gerar data aleatória (30 dias atrás até 60 dias à frente)
            $diasOffset = rand(-30, 60);
            $dataConsulta = $hoje->copy()->addDays($diasOffset);
            
            // Gerar hora aleatória (8h às 17h)
            $horaConsulta = Carbon::createFromTime(rand(8, 17), rand(0, 59), 0);
            
            // Selecionar status baseado nos pesos
            $status = $this->weightedRandom($statusWeights);
            
            // Se a consulta é realizada ou cancelada, deve ser no passado
            if (in_array($status, ['realizada', 'cancelada']) && $dataConsulta->isFuture()) {
                $dataConsulta = $hoje->copy()->subDays(rand(1, 30));
            }
            
            // Se a consulta é agendada ou confirmada, deve ser no futuro
            if (in_array($status, ['agendada', 'confirmada']) && $dataConsulta->isPast()) {
                $dataConsulta = $hoje->copy()->addDays(rand(1, 60));
            }
            
            // Determinar se foi agendada online (40% de chance para maternidade)
            $agendadaOnline = rand(1, 100) <= 40;
            
            $consultas[] = [
                'paciente_id' => $paciente->id,
                'medico_id' => $medico->id,
                'hospital_id' => null, // Hospital municipal de origem (opcional)
                'hospital_destino_id' => $maternidade->id, // Hospital destino (Maternidade)
                'sala_id' => null,
                'data_consulta' => $dataConsulta->format('Y-m-d'),
                'hora_consulta' => $horaConsulta->format('H:i:s'),
                'tipo_consulta' => 'Consulta de Especialidade',
                'status' => $status,
                'agendada_online' => $agendadaOnline,
                'consulta_online' => $agendadaOnline ? true : false,
                'observacoes' => $this->gerarObservacoes($status),
                'created_at' => now(),
                'updated_at' => now(),
            ];
        }

        // Inserir todas as consultas
        Consulta::insert($consultas);
        
        $this->command->info("✅ 20 consultas criadas na Maternidade com sucesso!");
    }

    /**
     * Seleção aleatória baseada em pesos
     */
    private function weightedRandom(array $weights): string
    {
        $total = array_sum($weights);
        $random = rand(1, $total);
        $current = 0;
        
        foreach ($weights as $key => $weight) {
            $current += $weight;
            if ($random <= $current) {
                return $key;
            }
        }
        
        return array_key_first($weights);
    }

    /**
     * Gerar observações baseadas no status
     */
    private function gerarObservacoes(string $status): ?string
    {
        $observacoes = [
            'agendada' => [
                'Consulta agendada na Maternidade.',
                'Paciente solicitou preferência por manhã.',
                'Primeira consulta na Maternidade.',
            ],
            'confirmada' => [
                'Consulta confirmada pelo paciente.',
                'Paciente confirmou presença na Maternidade.',
                'Confirmação recebida via telefone.',
            ],
            'realizada' => [
                'Consulta realizada com sucesso na Maternidade.',
                'Paciente compareceu e foi atendido.',
                'Exame realizado, paciente orientado.',
                'Prescrição médica fornecida.',
            ],
            'cancelada' => [
                'Consulta cancelada pelo paciente.',
                'Paciente não compareceu.',
                'Cancelamento solicitado com antecedência.',
            ],
        ];

        $opcoes = $observacoes[$status] ?? [null];
        return $opcoes[array_rand($opcoes)];
    }
}
