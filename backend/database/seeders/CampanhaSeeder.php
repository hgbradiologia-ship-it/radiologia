<?php

namespace Database\Seeders;

use App\Models\Campanha;
use App\Models\Hospital;
use App\Models\User;
use Illuminate\Database\Seeder;
use Carbon\Carbon;

class CampanhaSeeder extends Seeder
{
    /**
     * Criar 10 campanhas de teste
     */
    public function run(): void
    {
        // Buscar hospital central
        $hospitalCentral = Hospital::where('tipo', 'central')->first();
        if (!$hospitalCentral) {
            $this->command->warn('⚠️  Nenhum hospital central encontrado. Criando um...');
            $hospitalCentral = Hospital::create([
                'nome' => 'Hospital Central',
                'tipo' => 'central',
                'endereco' => 'Endereço do Hospital Central',
                'ativo' => true,
            ]);
        }

        // Buscar usuário admin master para created_by
        $adminMaster = User::where('role', 'admin_master')->first();
        if (!$adminMaster) {
            $this->command->warn('⚠️  Nenhum admin master encontrado. Usando primeiro usuário...');
            $adminMaster = User::first();
        }

        if (!$adminMaster) {
            $this->command->error('❌ Nenhum usuário encontrado. Execute o DatabaseSeeder primeiro.');
            return;
        }

        $especialidades = [
            'Cardiologia',
            'Pediatria',
            'Ortopedia',
            'Oftalmologia',
            'Dermatologia',
            'Neurologia',
            'Ginecologia',
            'Urologia',
            'Endocrinologia',
            'Pneumologia',
        ];

        $statuses = ['planejada', 'em_andamento', 'concluida'];
        $hoje = Carbon::now();

        $campanhas = [
            [
                'nome' => 'Campanha de Prevenção Cardiovascular II',
                'descricao' => 'Segunda edição da campanha de prevenção cardiovascular. Foco em pacientes com histórico familiar de doenças cardíacas.',
                'especialidade' => 'Cardiologia',
                'data_inicio' => $hoje->copy()->addDays(5),
                'data_fim' => $hoje->copy()->addDays(40),
                'status' => 'planejada',
                'meta_consultas' => 120,
                'consultas_atendidas' => 0,
                'publicado_no_portal' => true,
                'ordem_slide' => 8,
                'texto_botao' => 'Inscrever-se',
            ],
            [
                'nome' => 'Campanha de Saúde Infantil - Segunda Fase',
                'descricao' => 'Continuidade da campanha de saúde infantil. Foco em vacinação e check-ups preventivos para crianças.',
                'especialidade' => 'Pediatria',
                'data_inicio' => $hoje->copy()->addDays(20),
                'data_fim' => $hoje->copy()->addDays(75),
                'status' => 'planejada',
                'meta_consultas' => 180,
                'consultas_atendidas' => 0,
                'publicado_no_portal' => false,
                'ordem_slide' => 0,
                'texto_botao' => null,
            ],
            [
                'nome' => 'Campanha de Ortopedia - Atendimento Rápido',
                'descricao' => 'Nova campanha focada em atendimento rápido para lesões ortopédicas. Prioridade para casos urgentes.',
                'especialidade' => 'Ortopedia',
                'data_inicio' => $hoje->copy()->addDays(10),
                'data_fim' => $hoje->copy()->addDays(35),
                'status' => 'planejada',
                'meta_consultas' => 90,
                'consultas_atendidas' => 0,
                'publicado_no_portal' => true,
                'ordem_slide' => 9,
                'texto_botao' => 'Agendar',
            ],
            [
                'nome' => 'Campanha de Saúde Ocular - Prevenção',
                'descricao' => 'Campanha preventiva de saúde ocular. Exames de rotina e diagnóstico precoce de problemas visuais.',
                'especialidade' => 'Oftalmologia',
                'data_inicio' => $hoje->copy()->addDays(15),
                'data_fim' => $hoje->copy()->addDays(50),
                'status' => 'planejada',
                'meta_consultas' => 110,
                'consultas_atendidas' => 0,
                'publicado_no_portal' => true,
                'ordem_slide' => 10,
                'texto_botao' => 'Agendar Exame',
            ],
            [
                'nome' => 'Campanha de Dermatologia - Verão 2025',
                'descricao' => 'Campanha especial de verão para cuidados com a pele. Prevenção de doenças de pele relacionadas ao sol.',
                'especialidade' => 'Dermatologia',
                'data_inicio' => $hoje->copy()->addDays(25),
                'data_fim' => $hoje->copy()->addDays(60),
                'status' => 'planejada',
                'meta_consultas' => 85,
                'consultas_atendidas' => 0,
                'publicado_no_portal' => true,
                'ordem_slide' => 11,
                'texto_botao' => 'Participar',
            ],
            [
                'nome' => 'Campanha de Neurologia - Cefaleias',
                'descricao' => 'Campanha especializada no tratamento de cefaleias e enxaquecas. Consultas neurológicas focadas em dores de cabeça.',
                'especialidade' => 'Neurologia',
                'data_inicio' => $hoje->copy()->addDays(12),
                'data_fim' => $hoje->copy()->addDays(55),
                'status' => 'planejada',
                'meta_consultas' => 75,
                'consultas_atendidas' => 0,
                'publicado_no_portal' => false,
                'ordem_slide' => 0,
                'texto_botao' => null,
            ],
            [
                'nome' => 'Campanha de Saúde da Mulher - Prevenção',
                'descricao' => 'Campanha preventiva de saúde feminina. Foco em exames preventivos e consultas ginecológicas de rotina.',
                'especialidade' => 'Ginecologia',
                'data_inicio' => $hoje->copy()->addDays(18),
                'data_fim' => $hoje->copy()->addDays(65),
                'status' => 'planejada',
                'meta_consultas' => 160,
                'consultas_atendidas' => 0,
                'publicado_no_portal' => true,
                'ordem_slide' => 12,
                'texto_botao' => 'Agendar',
            ],
            [
                'nome' => 'Campanha de Urologia - Saúde Masculina',
                'descricao' => 'Campanha focada na saúde urológica masculina. Consultas preventivas e tratamento de condições urológicas.',
                'especialidade' => 'Urologia',
                'data_inicio' => $hoje->copy()->addDays(22),
                'data_fim' => $hoje->copy()->addDays(70),
                'status' => 'planejada',
                'meta_consultas' => 65,
                'consultas_atendidas' => 0,
                'publicado_no_portal' => true,
                'ordem_slide' => 13,
                'texto_botao' => 'Inscrever-se',
            ],
            [
                'nome' => 'Campanha de Endocrinologia - Diabetes',
                'descricao' => 'Campanha especializada no tratamento e acompanhamento de diabetes. Consultas endocrinológicas focadas em controle glicêmico.',
                'especialidade' => 'Endocrinologia',
                'data_inicio' => $hoje->copy()->addDays(28),
                'data_fim' => $hoje->copy()->addDays(75),
                'status' => 'planejada',
                'meta_consultas' => 100,
                'consultas_atendidas' => 0,
                'publicado_no_portal' => false,
                'ordem_slide' => 0,
                'texto_botao' => null,
            ],
            [
                'nome' => 'Campanha de Pneumologia - Asma',
                'descricao' => 'Campanha especializada no tratamento de asma e doenças respiratórias crônicas. Consultas pneumológicas para controle e prevenção.',
                'especialidade' => 'Pneumologia',
                'data_inicio' => $hoje->copy()->addDays(30),
                'data_fim' => $hoje->copy()->addDays(80),
                'status' => 'planejada',
                'meta_consultas' => 88,
                'consultas_atendidas' => 0,
                'publicado_no_portal' => true,
                'ordem_slide' => 14,
                'texto_botao' => 'Agendar Consulta',
            ],
        ];

        $criadas = 0;
        foreach ($campanhas as $campanhaData) {
            $campanha = Campanha::updateOrCreate(
                [
                    'nome' => $campanhaData['nome'],
                    'especialidade' => $campanhaData['especialidade'],
                ],
                array_merge($campanhaData, [
                    'hospital_id' => $hospitalCentral->id,
                    'created_by' => $adminMaster->id,
                    'tipo' => 'consultas',
                ])
            );
            $criadas++;
            $this->command->info("✅ Campanha criada: {$campanha->nome} ({$campanha->status})");
        }

        $this->command->info("\n🎉 Total de {$criadas} campanha(s) criada(s) com sucesso!");
        
        // Estatísticas
        $planejadas = Campanha::where('status', 'planejada')->count();
        $emAndamento = Campanha::where('status', 'em_andamento')->count();
        $concluidas = Campanha::where('status', 'concluida')->count();
        $publicadas = Campanha::where('publicado_no_portal', true)->count();
        
        $this->command->info("\n📊 Estatísticas:");
        $this->command->info("   - Planejadas: {$planejadas}");
        $this->command->info("   - Em Andamento: {$emAndamento}");
        $this->command->info("   - Concluídas: {$concluidas}");
        $this->command->info("   - Publicadas no Portal: {$publicadas}");
    }
}

