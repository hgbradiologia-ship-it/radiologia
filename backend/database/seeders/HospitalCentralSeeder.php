<?php

namespace Database\Seeders;

use App\Models\Hospital;
use App\Models\Medico;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class HospitalCentralSeeder extends Seeder
{
    /**
     * Criar hospital central e associar médicos existentes
     */
    public function run(): void
    {
        // Obter nível padrão (primeiro nível ativo) ou usar 'A'
        $nivelPadrao = DB::table('hospital_niveis_valores')
            ->where('ativo', true)
            ->orderBy('nivel')
            ->value('nivel') ?? 'A';

        // Criar ou buscar hospital central
        $hospitalCentral = Hospital::updateOrCreate(
            ['tipo' => 'central'],
            [
                'nome' => 'Hospital Central',
                'endereco' => 'Endereço do Hospital Central',
                'telefone' => null,
                'email' => null,
                'nivel' => $nivelPadrao,
                'ativo' => true,
            ]
        );

        $this->command->info("✅ Hospital Central criado/atualizado: ID {$hospitalCentral->id}");

        // Associar médicos existentes sem hospital ao hospital central
        $medicosSemHospital = Medico::whereNull('hospital_id')->get();
        
        if ($medicosSemHospital->count() > 0) {
            $atualizados = Medico::whereNull('hospital_id')
                ->update(['hospital_id' => $hospitalCentral->id]);
            
            $this->command->info("✅ {$atualizados} médico(s) associado(s) ao Hospital Central");
        } else {
            $this->command->info("ℹ️  Nenhum médico sem hospital encontrado");
        }

        // Mostrar estatísticas
        $totalMedicos = Medico::count();
        $medicosCentral = Medico::where('hospital_id', $hospitalCentral->id)->count();
        $medicosMunicipais = Medico::whereNotNull('hospital_id')
            ->where('hospital_id', '!=', $hospitalCentral->id)
            ->count();
        $medicosSemHospital = Medico::whereNull('hospital_id')->count();

        $this->command->info("\n📊 Estatísticas de Médicos:");
        $this->command->info("   Total: {$totalMedicos}");
        $this->command->info("   Hospital Central: {$medicosCentral}");
        $this->command->info("   Hospitais Municipais: {$medicosMunicipais}");
        $this->command->info("   Sem Hospital: {$medicosSemHospital}");
    }
}

