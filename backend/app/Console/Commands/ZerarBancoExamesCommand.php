<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

class ZerarBancoExamesCommand extends Command
{
    protected $signature = 'exames:zerar
                            {--force : Não pedir confirmação}';

    protected $description = 'Zera todas as tabelas do banco de dados relacionadas a exames (raio-x, laboratoriais, resultados, catálogo).';

    /** Tabelas a truncar, por ordem (filhas antes das que têm FK para exames). */
    private array $tabelas = [
        'raio_x_imagens',
        'raio_x_sync_eventos',
        'exame_resultados',
        'solicitacoes_exames_laboratoriais',
        'exame_hospital_nivel_valores',
        'exames',
    ];

    public function handle(): int
    {
        $force = (bool) $this->option('force');

        $existentes = [];
        foreach ($this->tabelas as $tabela) {
            if (Schema::hasTable($tabela)) {
                $existentes[] = $tabela;
            }
        }

        if (empty($existentes)) {
            $this->info('Nenhuma das tabelas de exames existe neste banco.');
            return self::SUCCESS;
        }

        $this->warn('Serão truncadas as seguintes tabelas (todos os dados serão apagados):');
        $this->line(implode(', ', $existentes));

        if (!$force && !$this->confirm('Continuar?')) {
            return self::SUCCESS;
        }

        try {
            DB::statement('SET FOREIGN_KEY_CHECKS=0');

            foreach ($existentes as $tabela) {
                DB::table($tabela)->truncate();
                $this->line("  Truncada: {$tabela}");
            }
        } catch (\Throwable $e) {
            $this->error('Erro: ' . $e->getMessage());
            return self::FAILURE;
        } finally {
            DB::statement('SET FOREIGN_KEY_CHECKS=1');
        }

        $this->info('Banco de dados de exames zerado.');
        return self::SUCCESS;
    }
}
