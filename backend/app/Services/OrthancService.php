<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class OrthancService
{
    protected string $baseUrl;
    protected ?string $username;
    protected ?string $password;
    protected int $timeout;

    public function __construct()
    {
        $this->baseUrl = config('orthanc.url', 'http://localhost:8042');
        $this->username = config('orthanc.username');
        $this->password = config('orthanc.password');
        $this->timeout = config('orthanc.timeout', 30);
    }

    public function isEnabled(): bool
    {
        return (bool) config('orthanc.enabled', false);
    }

    protected function client()
    {
        $req = Http::timeout($this->timeout)->baseUrl($this->baseUrl);
        if ($this->username !== null && $this->username !== '') {
            $req = $req->withBasicAuth($this->username, $this->password ?? '');
        }
        return $req;
    }

    /**
     * Obtém detalhes de um patient (paciente).
     */
    public function getPatient(string $patientId): ?array
    {
        $response = $this->client()->get("/patients/{$patientId}");
        if (!$response->successful()) {
            return null;
        }
        return $response->json();
    }

    /**
     * Lista todos os studies (estudos) no Orthanc.
     */
    public function getStudies(): array
    {
        // Orthanc REST API mudou: em versões recentes (/studies) exige o argumento "since"
        // Ex.: GET /studies?since=0&limit=100
        //
        // Para compatibilidade, fazemos paginação com since/limit e, se falhar, caímos no comportamento antigo.
        $limit = 500;
        $since = 0;
        $all = [];

        for ($i = 0; $i < 200; $i++) { // hard limit de segurança (200 * 500 = 100k estudos)
            $response = $this->client()->get('/studies', [
                'since' => $since,
                'limit' => $limit,
            ]);

            if ($response->successful()) {
                $batch = $response->json() ?? [];
                if (!is_array($batch) || count($batch) === 0) {
                    break;
                }
                foreach ($batch as $item) {
                    $id = $this->normalizeId($item);
                    if ($id !== null) {
                        $all[] = $id;
                    }
                }
                $since += count($batch);
                continue;
            }

            // Fallback para Orthanc mais antigo (aceita /studies sem query string)
            $fallback = $this->client()->get('/studies');
            if (!$fallback->successful()) {
                Log::warning('Orthanc getStudies failed', [
                    'status' => $response->status(),
                    'body' => $response->body(),
                    'fallback_status' => $fallback->status(),
                    'fallback_body' => $fallback->body(),
                ]);
                return [];
            }

            $data = $fallback->json() ?? [];
            if (!is_array($data)) {
                return [];
            }
            foreach ($data as $item) {
                $id = $this->normalizeId($item);
                if ($id !== null) {
                    $all[] = $id;
                }
            }
            break;
        }

        return $all;
    }

    /**
     * Obtém detalhes de um study.
     */
    public function getStudy(string $studyId): ?array
    {
        $response = $this->client()->get("/studies/{$studyId}");
        if (!$response->successful()) {
            return null;
        }
        return $response->json();
    }

    /**
     * Obtém tags simplificadas de um study (PatientName, PatientID, StudyDate, etc.).
     */
    public function getStudyModule(string $studyId): ?array
    {
        $response = $this->client()->get("/studies/{$studyId}/module");
        if (!$response->successful()) {
            return null;
        }
        return $response->json();
    }

    /**
     * Lista series de um study.
     */
    public function getSeries(string $studyId): array
    {
        $response = $this->client()->get("/studies/{$studyId}/series");
        if (!$response->successful()) {
            return [];
        }
        $data = $response->json() ?? [];
        if (!is_array($data)) {
            return [];
        }
        $out = [];
        foreach ($data as $item) {
            $id = $this->normalizeId($item);
            if ($id !== null) {
                $out[] = $id;
            }
        }
        return $out;
    }

    /**
     * Detalhes de uma série (MainDicomTags com SeriesInstanceUID, etc.).
     */
    public function getSeriesDetails(string $seriesId): ?array
    {
        $response = $this->client()->get("/series/{$seriesId}");
        if (!$response->successful()) {
            return null;
        }
        return $response->json();
    }

    /**
     * Lista instances de uma series.
     */
    public function getInstances(string $seriesId): array
    {
        $response = $this->client()->get("/series/{$seriesId}/instances");
        if (!$response->successful()) {
            return [];
        }
        $data = $response->json() ?? [];
        if (!is_array($data)) {
            return [];
        }
        $out = [];
        foreach ($data as $item) {
            $id = $this->normalizeId($item);
            if ($id !== null) {
                $out[] = $id;
            }
        }
        return $out;
    }

    /**
     * Informações de uma instance (imagem DICOM).
     */
    public function getInstance(string $instanceId): ?array
    {
        $response = $this->client()->get("/instances/{$instanceId}");
        if (!$response->successful()) {
            return null;
        }
        return $response->json();
    }

    /**
     * Obtém o ID do study pai de uma instance (fallback quando getInstance não devolve ParentStudy).
     */
    public function getInstanceParentStudyId(string $instanceId): ?string
    {
        $response = $this->client()->get("/instances/{$instanceId}/parent-study");
        if (!$response->successful()) {
            return null;
        }
        $data = $response->json();
        return $this->normalizeId($data);
    }

    /**
     * Tags simplificadas de uma instance (modality, SeriesDescription, etc.).
     */
    public function getInstanceSimplifiedTags(string $instanceId): ?array
    {
        $response = $this->client()->get("/instances/{$instanceId}/simplified-tags");
        if (!$response->successful()) {
            return null;
        }
        return $response->json();
    }

    /**
     * URL do preview (imagem PNG) de uma instance. Retorna URL absoluta para o Orthanc.
     */
    public function getInstancePreviewUrl(string $instanceId): string
    {
        return $this->baseUrl . '/instances/' . $instanceId . '/preview';
    }

    /**
     * Baixa o binário do preview (PNG) de uma instance.
     */
    public function getInstancePreview(string $instanceId): ?string
    {
        $response = $this->client()->get("/instances/{$instanceId}/preview");
        if (!$response->successful()) {
            return null;
        }
        return $response->body();
    }

    /**
     * Baixa o ficheiro DICOM completo.
     */
    public function getInstanceFile(string $instanceId): ?string
    {
        $response = $this->client()->get("/instances/{$instanceId}/file");
        if (!$response->successful()) {
            return null;
        }
        return $response->body();
    }

    /**
     * Envia um ficheiro DICOM para o Orthanc (upload). Body = raw DICOM binary.
     * Retorna o JSON da resposta (ID, ParentStudy, ParentSeries, etc.) ou null em caso de erro.
     */
    public function uploadInstance(string $dicomBinary): ?array
    {
        $response = $this->client()
            ->withBody($dicomBinary, 'application/dicom')
            ->post('/instances');

        if (!$response->successful()) {
            Log::warning('Orthanc uploadInstance failed', ['status' => $response->status(), 'body' => $response->body()]);
            return null;
        }
        return $response->json();
    }

    /**
     * Apaga uma instância do Orthanc (remove o DICOM do servidor).
     */
    public function deleteInstance(string $instanceId): bool
    {
        $response = $this->client()->delete("/instances/{$instanceId}");
        return $response->successful();
    }

    /**
     * Busca recursos locais (ex.: por PatientID ou PatientName).
     * POST /tools/find com Level e Query.
     */
    public function find(array $query): array
    {
        $response = $this->client()->post('/tools/find', $query);
        if (!$response->successful()) {
            return [];
        }
        return $response->json() ?? [];
    }

    /**
     * Extrai um valor de tag DICOM tentando várias chaves possíveis.
     */
    private function extractTagValue(array $tags, array $keyCandidates): ?string
    {
        foreach ($keyCandidates as $key) {
            if (!empty($tags[$key]) && is_string($tags[$key])) {
                return trim($tags[$key]);
            }
        }
        return null;
    }

    /**
     * Extrai StudyInstanceUID ou SeriesInstanceUID de um array de tags (MainDicomTags ou simplified-tags).
     */
    private function extractUidFromTags(array $tags, string $kind): ?string
    {
        $keys = $kind === 'Study'
            ? ['StudyInstanceUID', 'Study Instance UID', '0020,000D']
            : ['SeriesInstanceUID', 'Series Instance UID', '0020,000E'];
        foreach ($keys as $key) {
            if (!empty($tags[$key]) && is_string($tags[$key])) {
                return trim($tags[$key]);
            }
        }
        foreach ($tags as $k => $v) {
            if (!is_string($v) || $v === '') {
                continue;
            }
            $lower = str_replace([' ', '-', '_'], '', strtolower((string) $k));
            if ($kind === 'Study' && ($lower === 'studyinstanceuid' || str_contains($lower, 'study') && str_contains($lower, 'instance') && str_contains($lower, 'uid'))) {
                return trim($v);
            }
            if ($kind === 'Series' && ($lower === 'seriesinstanceuid' || str_contains($lower, 'series') && str_contains($lower, 'instance') && str_contains($lower, 'uid'))) {
                return trim($v);
            }
        }
        return null;
    }

    /**
     * Extrai metadata útil de uma instance para preencher RaioXImagem.
     * Usa IDs internos do Orthanc (ParentStudy, ParentSeries) e tags DICOM.
     */
    public function extractInstanceMetadata(string $instanceId): ?array
    {
        $instance = $this->getInstance($instanceId);
        if (!$instance) {
            return null;
        }

        $parentStudy = $instance['ParentStudy'] ?? $instance['parentstudy'] ?? null;
        $parentSeries = $instance['ParentSeries'] ?? $instance['parentseries'] ?? null;
        if (empty($parentStudy) && !empty($parentSeries)) {
            $seriesData = $this->getSeriesDetails($parentSeries);
            $parentStudy = $seriesData['ParentStudy'] ?? null;
        }
        if (empty($parentStudy)) {
            $parentStudy = $this->getInstanceParentStudyId($instanceId);
        }

        $tags = $this->getInstanceSimplifiedTags($instanceId);
        if (!$tags) {
            $orthancPatientId = $this->getInstancePatientId($instanceId);
            return [
                'orthanc_study_id' => $parentStudy,
                'orthanc_series_id' => $parentSeries,
                'orthanc_patient_id' => $orthancPatientId,
                'study_instance_uid' => null,
                'series_instance_uid' => null,
                'modality' => null,
                'descricao' => null,
                'data_exame' => null,
                'hora_exame' => null,
                'metadata' => [],
            ];
        }

        $modality = $tags['Modality'] ?? null;
        $seriesDescription = $tags['SeriesDescription'] ?? '';
        $studyDate = $tags['StudyDate'] ?? null;
        $studyTime = $tags['StudyTime'] ?? null;
        $patientName = $this->extractTagValue($tags, ['PatientName', 'Patient Name', '0010,0010']);
        $patientId = $this->extractTagValue($tags, ['PatientID', 'Patient ID', '0010,0020']);
        $sopInstanceUid = $tags['SOPInstanceUID'] ?? null;
        $patientBirthDate = $tags['PatientBirthDate'] ?? null;
        $patientSex = $tags['PatientSex'] ?? null;
        $accessionNumber = $tags['AccessionNumber'] ?? null;
        $studyId = $tags['StudyID'] ?? null;
        $seriesNumber = $tags['SeriesNumber'] ?? null;
        $instanceNumber = $tags['InstanceNumber'] ?? null;
        $institutionName = $this->extractTagValue($tags, ['InstitutionName', 'Institution Name', '0008,0080']);
        $referringPhysicianName = $tags['ReferringPhysicianName'] ?? null;

        $studyInstanceUid = $this->extractUidFromTags($tags, 'Study');
        $seriesInstanceUid = $this->extractUidFromTags($tags, 'Series');

        $orthancPatientId = $this->getInstancePatientId($instanceId);
        if ((empty($patientName) || empty($patientId)) && !empty($orthancPatientId)) {
            $patient = $this->getPatient($orthancPatientId);
            if (is_array($patient)) {
                $mainTags = $patient['MainDicomTags'] ?? [];
                if (empty($patientName)) {
                    $patientName = $this->extractTagValue($mainTags, ['PatientName', 'Patient Name', '0010,0010']);
                }
                if (empty($patientId)) {
                    $patientId = $this->extractTagValue($mainTags, ['PatientID', 'Patient ID', '0010,0020']);
                }
            }
        }

        if ((empty($studyInstanceUid) || empty($institutionName)) && !empty($parentStudy)) {
            $study = $this->getStudy($parentStudy);
            if (is_array($study)) {
                $mainTags = $study['MainDicomTags'] ?? [];
                if (empty($studyInstanceUid)) {
                    $studyInstanceUid = $this->extractUidFromTags($mainTags, 'Study');
                }
                if (empty($institutionName)) {
                    $institutionName = $this->extractTagValue($mainTags, ['InstitutionName', 'Institution Name', '0008,0080']);
                }
            }
            if (empty($studyInstanceUid)) {
                $studyModule = $this->getStudyModule($parentStudy);
                if (is_array($studyModule)) {
                    $studyInstanceUid = $this->extractUidFromTags($studyModule, 'Study');
                }
            }
        }
        if ((empty($seriesInstanceUid) || empty($institutionName)) && !empty($parentSeries)) {
            $series = $this->getSeriesDetails($parentSeries);
            if (is_array($series)) {
                $mainTags = $series['MainDicomTags'] ?? [];
                if (empty($seriesInstanceUid)) {
                    $seriesInstanceUid = $this->extractUidFromTags($mainTags, 'Series');
                }
                if (empty($institutionName)) {
                    $institutionName = $this->extractTagValue($mainTags, ['InstitutionName', 'Institution Name', '0008,0080']);
                }
            }
        }

        if (empty($studyInstanceUid)) {
            Log::debug('Orthanc extractInstanceMetadata: StudyInstanceUID não encontrado', [
                'instance_id' => $instanceId,
                'parent_study' => $parentStudy,
                'parent_series' => $parentSeries,
            ]);
        }

        $studyDateParsed = null;
        if ($studyDate && strlen($studyDate) >= 8) {
            try {
                $studyDateParsed = \Carbon\Carbon::createFromFormat('Ymd', substr($studyDate, 0, 8))->format('Y-m-d');
            } catch (\Throwable $e) {
                $studyDateParsed = null;
            }
        }
        $studyTimeParsed = null;
        if (!empty($studyTime) && strlen($studyTime) >= 6) {
            $studyTimeParsed = substr($studyTime, 0, 2) . ':' . substr($studyTime, 2, 2) . ':' . substr($studyTime, 4, 2);
        }

        return [
            'orthanc_study_id' => $parentStudy,
            'orthanc_series_id' => $parentSeries,
            'orthanc_patient_id' => $orthancPatientId,
            'study_instance_uid' => is_string($studyInstanceUid) ? trim($studyInstanceUid) : null,
            'series_instance_uid' => is_string($seriesInstanceUid) ? trim($seriesInstanceUid) : null,
            'modality' => $modality,
            'descricao' => $seriesDescription,
            'data_exame' => $studyDateParsed,
            'hora_exame' => $studyTimeParsed,
            'metadata' => [
                'SOPInstanceUID' => $sopInstanceUid,
                'StudyInstanceUID' => $studyInstanceUid,
                'SeriesInstanceUID' => $seriesInstanceUid,
                'PatientName' => $patientName,
                'PatientID' => $patientId,
                'PatientBirthDate' => $patientBirthDate,
                'PatientSex' => $patientSex,
                'StudyDescription' => $tags['StudyDescription'] ?? null,
                'StudyDate' => $studyDate,
                'StudyTime' => $studyTime,
                'StudyID' => $studyId,
                'AccessionNumber' => $accessionNumber,
                'SeriesDescription' => $seriesDescription,
                'SeriesNumber' => $seriesNumber,
                'InstanceNumber' => $instanceNumber,
                'InstitutionName' => $institutionName,
                'ReferringPhysicianName' => $referringPhysicianName,
            ],
        ];
    }

    /**
     * Obtém o Orthanc Patient ID a partir de uma instance.
     * A API pode devolver o UUID como string ou o objeto paciente (com chave ID).
     */
    public function getInstancePatientId(string $instanceId): ?string
    {
        $response = $this->client()->get("/instances/{$instanceId}/patient");
        if (!$response->successful()) {
            return null;
        }
        $data = $response->json();
        return $this->normalizeId($data);
    }

    /**
     * Normaliza resposta do Orthanc: pode vir como string (ID) ou array com chave ID.
     */
    private function normalizeId(mixed $item): ?string
    {
        if (is_string($item)) {
            return $item;
        }
        if (is_array($item) && isset($item['ID'])) {
            return is_string($item['ID']) ? $item['ID'] : (string) $item['ID'];
        }
        return null;
    }

    /**
     * Lista todos os IDs de instances no Orthanc (studies -> series -> instances).
     */
    public function collectInstanceIds(int $limit = 500): array
    {
        $ids = [];
        $studies = $this->getStudies();
        foreach ($studies as $studyItem) {
            $studyId = $this->normalizeId($studyItem);
            if ($studyId === null) {
                continue;
            }
            $seriesList = $this->getSeries($studyId);
            foreach ($seriesList as $seriesItem) {
                $seriesId = $this->normalizeId($seriesItem);
                if ($seriesId === null) {
                    continue;
                }
                $instancesList = $this->getInstances($seriesId);
                foreach ($instancesList as $instanceItem) {
                    $instanceId = $this->normalizeId($instanceItem);
                    if ($instanceId === null) {
                        continue;
                    }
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
