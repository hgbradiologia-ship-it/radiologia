<?php

namespace App\Console\Commands;

use App\Models\Hospital;
use App\Models\Medico;
use Illuminate\Console\Command;

class SetupHospitalCentral extends Command
{
    /**
     * The name and signature of the console command.
     *
     * @var string
     */
    protected $signature = 'hospital:setup-central';

    /**
     * The console command description.
     *
     * @var string
     */
    protected $description = 'Criar hospital central e associar médicos existentes';

    /**
     * Execute the console command.
     */
    public function handle()
    {
        $this->info('🏥 Configurando Hospital Central...');
        $this->newLine();

        // Criar ou buscar hospital central
        $hospitalCentral = Hospital::updateOrCreate(
            ['tipo' => 'central'],
            [
                'nome' => 'Hospital Central',
                'endereco' => 'Endereço do Hospital Central',
                'telefone' => null,
                'email' => null,
                'ativo' => true,
            ]
        );

        $this->info("✅ Hospital Central criado/atualizado: ID {$hospitalCentral->id} - {$hospitalCentral->nome}");

        // Associar médicos existentes sem hospital ao hospital central
        $medicosSemHospital = Medico::whereNull('hospital_id')->count();
        
        if ($medicosSemHospital > 0) {
            $atualizados = Medico::whereNull('hospital_id')
                ->update(['hospital_id' => $hospitalCentral->id]);
            
            $this->info("✅ {$atualizados} médico(s) associado(s) ao Hospital Central");
        } else {
            $this->info("ℹ️  Nenhum médico sem hospital encontrado");
        }

        // Mostrar estatísticas
        $this->newLine();
        $this->info('📊 Estatísticas de Médicos:');
        
        $totalMedicos = Medico::count();
        $medicosCentral = Medico::where('hospital_id', $hospitalCentral->id)->count();
        $medicosMunicipais = Medico::whereNotNull('hospital_id')
            ->where('hospital_id', '!=', $hospitalCentral->id)
            ->count();
        $medicosSemHospital = Medico::whereNull('hospital_id')->count();

        $this->table(
            ['Categoria', 'Quantidade'],
            [
                ['Total', $totalMedicos],
                ['Hospital Central', $medicosCentral],
                ['Hospitais Municipais', $medicosMunicipais],
                ['Sem Hospital', $medicosSemHospital],
            ]
        );

        $this->newLine();
        $this->info('✅ Configuração concluída!');
        
        return Command::SUCCESS;
    }
}
