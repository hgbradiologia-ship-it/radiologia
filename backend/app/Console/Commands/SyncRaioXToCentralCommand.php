<?php

namespace App\Console\Commands;

use App\Models\RaioXImagem;
use App\Services\OrthancService;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class SyncRaioXToCentralCommand extends Command
{
    protected $signature = 'raio-x:sync-to-central
                            {--limit=100 : Número máximo de exames a enviar por execução}
                            {--dry-run : Apenas listar o que seria enviado}';

    protected $description = 'Envia exames Raio-X (local) para o servidor central: DICOM para Orthanc central e registo em raio_x_imagens.';

    public function handle(OrthancService $orthanc): int
    {
        $baseUrl = config('orthanc.central_sync_url');
        $token = config('orthanc.central_sync_token');

        if (empty($baseUrl) || empty($token)) {
            $this->error('Configure CENTRAL_RAIOX_URL e CENTRAL_SYNC_TOKEN no .env (ambiente local).');
            return self::FAILURE;
        }

        if (!$orthanc->isEnabled()) {
            $this->error('Orthanc não está habilitado localmente. Necessário para obter o ficheiro DICOM.');
            return self::FAILURE;
        }

        $limit = (int) $this->option('limit');
        $dryRun = $this->option('dry-run');

        $imagens = RaioXImagem::whereNull('synced_to_central_at')
            ->orderBy('id')
            ->limit($limit)
            ->get();

        if ($imagens->isEmpty()) {
            $this->info('Nenhum exame por sincronizar com o central.');
            return self::SUCCESS;
        }

        $this->info(sprintf('Exames a enviar: %d', $imagens->count()));
        $endpoint = $baseUrl . '/raio-x/receber-sync';

        if ($dryRun) {
            foreach ($imagens as $img) {
                $this->line('  [dry-run] enviaria: id=' . $img->id . ', instance=' . $img->orthanc_instance_id);
            }
            return self::SUCCESS;
        }

        $sent = 0;
        $failed = 0;

        foreach ($imagens as $imagem) {
            $instanceId = $imagem->orthanc_instance_id;
            $dicomContent = $orthanc->getInstanceFile($instanceId);

            if ($dicomContent === null || $dicomContent === '') {
                $this->warn("  Ignorado (DICOM não obtido): {$instanceId}");
                $failed++;
                continue;
            }

            try {
                $response = Http::timeout(120)
                    ->withHeaders(['X-Sync-Token' => $token])
                    ->attach('dicom', $dicomContent, 'instance.dcm')
                    ->post($endpoint, [
                        'source_instance_id' => $instanceId,
                        'hospital_id' => $imagem->hospital_id,
                        'paciente_id' => $imagem->paciente_id,
                        'processado' => $imagem->processado ? '1' : '0',
                    ]);

                if ($response->successful() || $response->status() === 200) {
                    $imagem->synced_to_central_at = now();
                    $imagem->save();
                    $sent++;
                    $this->line("  OK: id={$imagem->id} -> central");
                } else {
                    $body = $response->json();
                    $msg = $body['message'] ?? $response->body();
                    $this->warn("  Falha id={$imagem->id}: {$msg}");
                    Log::warning('RaioX sync-to-central failed', ['id' => $imagem->id, 'status' => $response->status(), 'body' => $body]);
                    $failed++;
                }
            } catch (\Throwable $e) {
                $this->warn("  Erro id={$imagem->id}: " . $e->getMessage());
                Log::error('RaioX sync-to-central exception', ['id' => $imagem->id, 'error' => $e->getMessage()]);
                $failed++;
            }
        }

        $this->info("Concluído: {$sent} enviado(s), {$failed} falha(s).");
        return self::SUCCESS;
    }
}
