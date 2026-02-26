<?php

namespace App\Console\Commands;

use App\Models\Paciente;
use App\Models\RaioXImagem;
use App\Models\RaioXSyncEvento;
use App\Services\OrthancService;
use Illuminate\Console\Command;

class SyncOrthancRaioXCommand extends Command
{
    protected $signature = 'orthanc:sync-raio-x
                            {--limit=500 : Número máximo de instances a processar}
                            {--dry-run : Apenas listar, não criar registos}
                            {--fonte=auto : Fonte do sync (auto|manual|api)}';

    protected $description = 'Sincroniza instâncias DICOM do Orthanc para a tabela raio_x_imagens (quando o webhook não está configurado).';

    public function handle(OrthancService $orthanc): int
    {
        if (!$orthanc->isEnabled()) {
            $this->warn('Orthanc não está habilitado (ORTHANC_ENABLED=false).');
            return self::FAILURE;
        }

        $limit = (int) $this->option('limit');
        $dryRun = $this->option('dry-run');
        $fonte = trim((string) $this->option('fonte')) ?: 'auto';

        $this->info('A obter lista de instances do Orthanc (studies -> series -> instances)...');
        $instanceIds = $this->collectInstanceIdsFromStudies($orthanc, $limit);

        if (empty($instanceIds)) {
            $this->info('Nenhuma instance DICOM no Orthanc.');
            return self::SUCCESS;
        }

        $existing = RaioXImagem::whereIn('orthanc_instance_id', $instanceIds)->pluck('orthanc_instance_id')->flip();
        $toCreate = array_values(array_filter($instanceIds, fn ($id) => !$existing->has($id)));
        $this->info(sprintf('Total: %d instances. Já registadas: %d. A criar: %d.', count($instanceIds), count($instanceIds) - count($toCreate), count($toCreate)));

        if ($dryRun) {
            foreach ($toCreate as $id) {
                $this->line('  [dry-run] registaria: ' . $id);
            }
            return self::SUCCESS;
        }

        $created = 0;
        $createdSample = [];
        foreach ($toCreate as $instanceId) {
            if (RaioXImagem::where('orthanc_instance_id', $instanceId)->exists()) {
                continue;
            }
            $meta = $orthanc->extractInstanceMetadata($instanceId);
            if (!$meta) {
                $this->warn("  Ignorado (sem metadata): {$instanceId}");
                continue;
            }
            $orthancPatientId = $meta['orthanc_patient_id'] ?? $orthanc->getInstancePatientId($instanceId);
            $patientId = $meta['metadata']['PatientID'] ?? null;
            $pacienteId = null;
            if (!empty($patientId)) {
                $paciente = Paciente::where('nif', $patientId)->orWhere('numero_paciente', $patientId)->first();
                $pacienteId = $paciente?->id;
            }
            RaioXImagem::create([
                'orthanc_instance_id' => $instanceId,
                'orthanc_study_id' => $meta['orthanc_study_id'] ?? null,
                'orthanc_series_id' => $meta['orthanc_series_id'] ?? null,
                'study_instance_uid' => $meta['study_instance_uid'] ?? null,
                'series_instance_uid' => $meta['series_instance_uid'] ?? null,
                'orthanc_patient_id' => $orthancPatientId,
                'modality' => $meta['modality'] ?? null,
                'descricao' => $meta['descricao'] ?? null,
                'data_exame' => $meta['data_exame'] ?? null,
                'hora_exame' => $meta['hora_exame'] ?? null,
                'metadata' => $meta['metadata'] ?? null,
                'paciente_id' => $pacienteId,
                'processado' => false,
            ]);
            $created++;
            if (count($createdSample) < 20) {
                $createdSample[] = $instanceId;
            }
            $this->line("  Criado: {$instanceId}");
        }

        if ($created > 0) {
            try {
                RaioXSyncEvento::create([
                    'criados' => $created,
                    'total' => count($instanceIds),
                    'fonte' => substr($fonte, 0, 32),
                    'payload' => [
                        'amostra_instance_ids' => $createdSample,
                    ],
                ]);
            } catch (\Throwable $e) {
                $this->warn('Aviso: não foi possível gravar evento de sincronização: ' . $e->getMessage());
            }
        }

        $this->info("Sincronização concluída. Registos criados: {$created}.");
        return self::SUCCESS;
    }

    /**
     * Orthanc não tem um endpoint único "list all instances" na API básica;
     * percorremos studies -> series -> instances.
     */
    private function collectInstanceIdsFromStudies(OrthancService $orthanc, int $limit): array
    {
        $ids = [];
        $studies = $orthanc->getStudies();
        foreach ($studies as $studyId) {
            $series = $orthanc->getSeries($studyId);
            foreach ($series as $seriesId) {
                $instances = $orthanc->getInstances($seriesId);
                foreach ($instances as $instanceId) {
                    $ids[] = $instanceId;
                    if (count($ids) >= $limit) {
                        return $ids;
                    }
                }
            }
        }
        return $ids;
    }
}
