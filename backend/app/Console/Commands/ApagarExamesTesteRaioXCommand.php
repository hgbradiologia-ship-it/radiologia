<?php

namespace App\Console\Commands;

use App\Models\RaioXImagem;
use App\Services\OrthancService;
use Illuminate\Console\Command;

class ApagarExamesTesteRaioXCommand extends Command
{
    protected $signature = 'raio-x:apagar-exames-teste
                            {--dry-run : Apenas listar o que seria apagado, sem apagar}
                            {--todos : Apagar TODOS os registos locais (sem verificar Orthanc). Não apaga nada no Orthanc.}';

    protected $description = 'Apaga da base local (raio_x_imagens) os exames de teste. Não apaga nada no Orthanc.';

    public function handle(OrthancService $orthanc): int
    {
        $dryRun = (bool) $this->option('dry-run');
        $apagarTodos = (bool) $this->option('todos');

        if ($apagarTodos) {
            return $this->apagarTodosLocais($dryRun);
        }

        if (!$orthanc->isEnabled()) {
            $this->error('Orthanc não está habilitado. Use --todos para apagar todos os registos locais sem verificar o Orthanc.');
            return self::FAILURE;
        }

        if ($dryRun) {
            $this->warn('Modo dry-run: nada será apagado.');
        }

        $this->info('A obter lista de instâncias existentes no Orthanc...');
        try {
            $orthancInstanceIds = $orthanc->collectInstanceIds(50000);
        } catch (\Throwable $e) {
            $this->error('Erro ao contactar Orthanc: ' . $e->getMessage());
            $this->line('Use --todos para apagar todos os registos locais sem verificar o Orthanc.');
            return self::FAILURE;
        }

        $setOrthanc = array_flip(array_map('strval', $orthancInstanceIds));
        $this->info('Encontradas ' . count($orthancInstanceIds) . ' instância(s) no Orthanc.');

        $totalLocal = RaioXImagem::withTrashed()->count();
        $this->info("Registos locais (raio_x_imagens): {$totalLocal}.");

        $idsParaApagar = RaioXImagem::withTrashed()
            ->get(['id', 'orthanc_instance_id'])
            ->filter(function ($row) use ($setOrthanc) {
                $id = (string) $row->orthanc_instance_id;
                return $id !== '' && !isset($setOrthanc[$id]);
            })
            ->pluck('id')
            ->values()
            ->all();

        $total = count($idsParaApagar);
        if ($total === 0) {
            $this->info('Nenhum exame de teste encontrado (todos os registos locais existem no Orthanc).');
            return self::SUCCESS;
        }

        $this->info("Encontrados {$total} registo(s) de exame de teste (existem só na base local, não no Orthanc).");

        if ($dryRun) {
            $amostra = RaioXImagem::withTrashed()->whereIn('id', array_slice($idsParaApagar, 0, 20))->get(['id', 'orthanc_instance_id']);
            $this->table(
                ['ID', 'orthanc_instance_id'],
                $amostra->map(fn ($r) => ['id' => $r->id, 'orthanc_instance_id' => $r->orthanc_instance_id])->toArray()
            );
            if ($total > 20) {
                $this->line('... e mais ' . ($total - 20) . ' registo(s).');
            }
            return self::SUCCESS;
        }

        $chunkSize = 500;
        $deleted = 0;
        foreach (array_chunk($idsParaApagar, $chunkSize) as $chunk) {
            $deleted += RaioXImagem::withTrashed()->whereIn('id', $chunk)->forceDelete();
        }
        $this->info("Apagados {$deleted} registo(s) da base local. Nada foi apagado no Orthanc.");
        return self::SUCCESS;
    }

    private function apagarTodosLocais(bool $dryRun): int
    {
        $total = RaioXImagem::withTrashed()->count();
        if ($total === 0) {
            $this->info('Não há registos em raio_x_imagens.');
            return self::SUCCESS;
        }

        $this->info("Registos em raio_x_imagens: {$total}. Serão apagados apenas da base local (Orthanc não é alterado).");

        if ($dryRun) {
            $this->warn('Dry-run: nada foi apagado. Execute sem --dry-run para confirmar.');
            return self::SUCCESS;
        }

        if (!$this->confirm('Apagar todos os ' . $total . ' registos da tabela raio_x_imagens (só local)?')) {
            return self::SUCCESS;
        }

        $deleted = 0;
        $chunkSize = 500;
        while (true) {
            $ids = RaioXImagem::withTrashed()->limit($chunkSize)->pluck('id')->all();
            if (empty($ids)) {
                break;
            }
            $deleted += RaioXImagem::withTrashed()->whereIn('id', $ids)->forceDelete();
        }
        $this->info("Apagados {$deleted} registo(s) da base local. Nada foi apagado no Orthanc.");
        return self::SUCCESS;
    }
}
