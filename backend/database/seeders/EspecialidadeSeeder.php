<?php

namespace Database\Seeders;

use App\Models\Especialidade;
use Illuminate\Database\Seeder;

class EspecialidadeSeeder extends Seeder
{
    public function run(): void
    {
        $especialidades = [
            ['nome' => 'Cardiologia', 'descricao' => 'Especialidade médica que trata doenças do coração e sistema circulatório.', 'ativa' => false, 'capacidade_diaria' => 20],
            ['nome' => 'Pediatria', 'descricao' => 'Especialidade médica dedicada ao cuidado de bebês, crianças e adolescentes.', 'ativa' => false, 'capacidade_diaria' => 30],
            ['nome' => 'Ginecologia', 'descricao' => 'Especialidade médica que trata da saúde do sistema reprodutor feminino.', 'ativa' => false, 'capacidade_diaria' => 25],
            ['nome' => 'Obstetrícia', 'descricao' => 'Especialidade médica que cuida da gravidez, parto e puerpério.', 'ativa' => false, 'capacidade_diaria' => 20],
            ['nome' => 'Ginecologia e Obstetrícia', 'descricao' => 'Especialidade médica que combina ginecologia e obstetrícia.', 'ativa' => false, 'capacidade_diaria' => 25],
            ['nome' => 'Ortopedia', 'descricao' => 'Especialidade médica que trata doenças e lesões do sistema musculoesquelético.', 'ativa' => false, 'capacidade_diaria' => 15],
            ['nome' => 'Oftalmologia', 'descricao' => 'Especialidade médica que trata doenças dos olhos e visão.', 'ativa' => false, 'capacidade_diaria' => 20],
            ['nome' => 'Dermatologia', 'descricao' => 'Especialidade médica que trata doenças da pele, cabelos e unhas.', 'ativa' => false, 'capacidade_diaria' => 18],
            ['nome' => 'Neurologia', 'descricao' => 'Especialidade médica que trata doenças do sistema nervoso.', 'ativa' => false, 'capacidade_diaria' => 15],
            ['nome' => 'Urologia', 'descricao' => 'Especialidade médica que trata doenças do sistema urinário e reprodutor masculino.', 'ativa' => false, 'capacidade_diaria' => 15],
            ['nome' => 'Endocrinologia', 'descricao' => 'Especialidade médica que trata doenças relacionadas aos hormônios e metabolismo.', 'ativa' => false, 'capacidade_diaria' => 12],
            ['nome' => 'Pneumologia', 'descricao' => 'Especialidade médica que trata doenças do sistema respiratório.', 'ativa' => false, 'capacidade_diaria' => 20],
            ['nome' => 'Gastroenterologia', 'descricao' => 'Especialidade médica que trata doenças do sistema digestivo.', 'ativa' => false, 'capacidade_diaria' => 18],
            ['nome' => 'Nefrologia', 'descricao' => 'Especialidade médica que trata doenças dos rins.', 'ativa' => false, 'capacidade_diaria' => 10],
            ['nome' => 'Oncologia', 'descricao' => 'Especialidade médica que trata câncer e tumores.', 'ativa' => false, 'capacidade_diaria' => 15],
            ['nome' => 'Psiquiatria', 'descricao' => 'Especialidade médica que trata transtornos mentais e comportamentais.', 'ativa' => false, 'capacidade_diaria' => 20],
            ['nome' => 'Anestesiologia', 'descricao' => 'Especialidade médica que cuida da anestesia e cuidados perioperatórios.', 'ativa' => false, 'capacidade_diaria' => 10],
            ['nome' => 'Radiologia', 'descricao' => 'Especialidade médica que utiliza imagens para diagnóstico.', 'ativa' => false, 'capacidade_diaria' => 25],
            ['nome' => 'Medicina Geral', 'descricao' => 'Especialidade médica de atenção primária e cuidados gerais.', 'ativa' => false, 'capacidade_diaria' => 40],
            ['nome' => 'Medicina de Família', 'descricao' => 'Especialidade médica focada em cuidados de saúde da família.', 'ativa' => false, 'capacidade_diaria' => 35],
        ];

        foreach ($especialidades as $especialidade) {
            Especialidade::updateOrCreate(
                ['nome' => $especialidade['nome']],
                $especialidade
            );
        }

        $this->command->info('✅ ' . count($especialidades) . ' especialidades criadas/atualizadas com sucesso!');
    }
}

