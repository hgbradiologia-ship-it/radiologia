<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use App\Models\Consulta;
use App\Models\Paciente;
use App\Models\Medico;
use App\Models\Hospital;
use Carbon\Carbon;

class ConsultasEspecialidadeSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        // Buscar hospital municipal
        $hospitalMunicipal = Hospital::where('tipo', 'municipal')->first();
        
        if (!$hospitalMunicipal) {
            $this->command->error('Nenhum hospital municipal encontrado. Crie um hospital municipal primeiro.');
            return;
        }

        // Buscar hospital central
        $hospitalCentral = Hospital::where('tipo', 'central')->first();
        
        if (!$hospitalCentral) {
            $this->command->error('Nenhum hospital central encontrado. Crie um hospital central primeiro.');
            return;
        }

        // Buscar médicos do hospital central com especialidades
        $medicosEspecialistas = Medico::where('hospital_id', $hospitalCentral->id)
            ->whereNotNull('especialidade')
            ->where('especialidade', '!=', '')
            ->get();

        if ($medicosEspecialistas->isEmpty()) {
            $this->command->error('Nenhum médico especialista encontrado no hospital central.');
            return;
        }

        // Buscar pacientes
        $pacientes = Paciente::all();

        if ($pacientes->isEmpty()) {
            $this->command->error('Nenhum paciente encontrado. Crie pacientes primeiro.');
            return;
        }

        $this->command->info("Criando 10 consultas de especialidade para o hospital: {$hospitalMunicipal->nome}");

        $consultas = [];
        $hoje = Carbon::today();
        $especialidades = ['Cardiologia', 'Neurologia', 'Ortopedia', 'Pediatria', 'Ginecologia', 'Dermatologia', 'Oftalmologia'];
        
        // Criar 10 consultas de especialidade
        for ($i = 0; $i < 10; $i++) {
            // Selecionar paciente aleatório
            $paciente = $pacientes->random();
            
            // Selecionar médico especialista aleatório do hospital central
            $medico = $medicosEspecialistas->random();
            
            // Gerar data futura (1 a 30 dias à frente)
            $diasOffset = rand(1, 30);
            $dataConsulta = $hoje->copy()->addDays($diasOffset);
            
            // Gerar hora aleatória (8h às 17h)
            $horaConsulta = Carbon::createFromTime(rand(8, 17), rand(0, 3) * 15, 0); // Horários em intervalos de 15 min
            
            // Status: 50% agendada, 50% confirmada
            $status = rand(1, 2) === 1 ? 'agendada' : 'confirmada';
            
            // Selecionar especialidade aleatória ou usar a do médico
            $especialidade = $medico->especialidade ?? $especialidades[array_rand($especialidades)];
            
            $consultas[] = [
                'paciente_id' => $paciente->id,
                'medico_id' => $medico->id,
                'hospital_id' => $hospitalMunicipal->id, // Hospital municipal (origem)
                'sala_id' => null, // Consultas online não precisam de sala física
                'data_consulta' => $dataConsulta->format('Y-m-d'),
                'hora_consulta' => $horaConsulta->format('H:i:s'),
                'tipo_consulta' => 'Consulta de Especialidade',
                'status' => $status,
                'agendada_online' => true, // Agendada online pelo gestor
                'consulta_online' => true, // Consulta será online
                'observacoes' => "Consulta de especialidade agendada pelo hospital municipal. Especialidade: {$especialidade}",
                'created_at' => now(),
                'updated_at' => now(),
            ];
        }

        // Inserir todas as consultas
        Consulta::insert($consultas);
        
        $this->command->info('✅ 10 consultas de especialidade criadas com sucesso!');
        $this->command->info("   Hospital de origem: {$hospitalMunicipal->nome}");
        $this->command->info("   Médicos do hospital central: {$medicosEspecialistas->count()} disponíveis");
        $this->command->info("   Todas as consultas estão marcadas como online (consulta_online = true)");
    }
}

