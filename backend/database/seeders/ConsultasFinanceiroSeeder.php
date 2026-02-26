<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use App\Models\Consulta;
use App\Models\Paciente;
use App\Models\Medico;
use App\Models\Hospital;
use App\Models\SalaConsulta;
use Carbon\Carbon;

class ConsultasFinanceiroSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        // Buscar dados existentes
        $pacientes = Paciente::all();
        $medicos = Medico::all();
        $hospitais = Hospital::all();
        $salas = SalaConsulta::where('disponivel', true)->get();

        if ($pacientes->isEmpty() || $medicos->isEmpty()) {
            $this->command->warn('É necessário ter pacientes e médicos cadastrados antes de criar consultas.');
            return;
        }

        if ($hospitais->isEmpty()) {
            $this->command->warn('É necessário ter hospitais cadastrados antes de criar consultas.');
            return;
        }

        $tiposConsulta = [
            'Consulta Geral',
            'Consulta de Especialidade',
        ];

        $consultas = [];
        $hoje = Carbon::today();
        
        // Criar 30 consultas confirmadas com 2+ dias de antecedência
        for ($i = 0; $i < 30; $i++) {
            // Selecionar paciente aleatório
            $paciente = $pacientes->random();
            
            // Selecionar médico aleatório
            $medico = $medicos->random();
            
            // Selecionar hospital do médico ou hospital aleatório
            $hospital = $medico->hospital_id 
                ? Hospital::find($medico->hospital_id) 
                : $hospitais->random();
            
            // Selecionar sala aleatória (se houver salas disponíveis)
            $sala = $salas->isNotEmpty() ? $salas->random() : null;
            
            // Gerar data com 2+ dias de antecedência (entre 2 e 30 dias no futuro)
            $diasOffset = rand(2, 30);
            $dataConsulta = $hoje->copy()->addDays($diasOffset);
            
            // Gerar hora aleatória (8h às 17h)
            $horaConsulta = Carbon::createFromTime(rand(8, 17), rand(0, 59), 0);
            
            // Tipo de consulta aleatório
            $tipoConsulta = $tiposConsulta[array_rand($tiposConsulta)];
            
            // Determinar se foi agendada online (30% de chance)
            $agendadaOnline = rand(1, 100) <= 30;
            
            // Status sempre confirmada
            $status = 'confirmada';
            
            // Definir se foi paga (50% de chance)
            $paga = rand(1, 100) <= 50;
            
            $consultas[] = [
                'paciente_id' => $paciente->id,
                'medico_id' => $medico->id,
                'hospital_id' => $hospital->id,
                'sala_id' => $sala ? $sala->id : null,
                'data_consulta' => $dataConsulta->format('Y-m-d'),
                'hora_consulta' => $horaConsulta->format('H:i:s'),
                'tipo_consulta' => $tipoConsulta,
                'status' => $status,
                'paga' => $paga,
                'agendada_online' => $agendadaOnline,
                'observacoes' => $this->gerarObservacoes(),
                'created_at' => now(),
                'updated_at' => now(),
            ];
        }

        // Inserir todas as consultas
        Consulta::insert($consultas);
        
        $this->command->info('30 consultas confirmadas com 2+ dias de antecedência criadas com sucesso!');
        $this->command->info('Consultas pagas: ' . count(array_filter($consultas, fn($c) => $c['paga'])));
        $this->command->info('Consultas não pagas: ' . count(array_filter($consultas, fn($c) => !$c['paga'])));
    }

    /**
     * Gerar observações para consultas confirmadas
     */
    private function gerarObservacoes(): ?string
    {
        $observacoes = [
            'Consulta confirmada pelo paciente.',
            'Paciente confirmou presença.',
            'Confirmação recebida via telefone.',
            'Consulta confirmada com sucesso.',
            'Paciente confirmou comparecimento.',
            'Confirmação realizada pelo atendente.',
            null, // Algumas podem não ter observações
        ];

        return $observacoes[array_rand($observacoes)];
    }
}

