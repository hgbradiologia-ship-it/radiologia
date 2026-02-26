<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\RaioXImagem;
use App\Models\Paciente;
use App\Models\RaioXSyncEvento;
use App\Services\OrthancService;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Log;
use Laravel\Sanctum\PersonalAccessToken;
use Symfony\Component\HttpFoundation\StreamedResponse;

class RaioXController extends Controller
{
    public function __construct(
        protected OrthancService $orthanc
    ) {}

    /**
     * Webhook chamado pelo Orthanc quando uma nova instância DICOM é armazenada.
     * Configurar no Orthanc (Lua): OnStoredInstance -> POST para esta URL.
     * Body esperado: {"EventType":"StoredInstance","ID":"<instance-id>","Path":"Instances"}
     */
    public function webhook(Request $request): Response
    {
        $secret = config('orthanc.webhook_secret');
        if ($secret !== null && $secret !== '' && $request->header('X-Orthanc-Webhook-Secret') !== $secret) {
            Log::warning('RaioX webhook: secret inválido');
            return response('Unauthorized', 401);
        }

        $eventType = $request->input('EventType');
        $instanceId = $request->input('ID');

        if ($eventType !== 'StoredInstance' || empty($instanceId)) {
            return response('OK', 200);
        }

        if (RaioXImagem::withTrashed()->where('orthanc_instance_id', $instanceId)->exists()) {
            return response('OK', 200);
        }

        try {
            $meta = $this->orthanc->extractInstanceMetadata($instanceId);
            if (!$meta) {
                Log::warning('RaioX webhook: não foi possível extrair metadata da instance', ['id' => $instanceId]);
                return response('OK', 200);
            }

            $orthancPatientId = $meta['orthanc_patient_id'] ?? $this->orthanc->getInstancePatientId($instanceId);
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
        } catch (\Throwable $e) {
            Log::error('RaioX webhook: erro ao processar instance', ['id' => $instanceId, 'error' => $e->getMessage()]);
        }

        return response('OK', 200);
    }

    /**
     * Verifica se os registos em raio_x_imagens correspondem às instâncias no Orthanc:
     * - duplicados no sistema (mesmo orthanc_instance_id ou mesmo SOPInstanceUID);
     * - registos no sistema cuja instância já não existe no Orthanc;
     * - instâncias no Orthanc que não estão no sistema.
     */
    public function verificarOrthanc(Request $request)
    {
        $user = auth()->user();
        if (!$user) {
            return response()->json(['message' => 'Unauthenticated.'], 401);
        }

        if (!$this->orthanc->isEnabled()) {
            return response()->json(['message' => 'Orthanc não está habilitado.'], 503);
        }

        try {
            $nossoIds = RaioXImagem::pluck('orthanc_instance_id')->toArray();
            $orthancIds = $this->orthanc->collectInstanceIds(5000);
            $setOrthanc = array_flip($orthancIds);
            $setNosso = array_flip(array_unique($nossoIds));

            $em_sistema_que_nao_existem_no_orthanc = array_values(array_filter($nossoIds, fn ($id) => !isset($setOrthanc[$id])));
            $no_orthanc_que_nao_estao_no_sistema = array_values(array_filter($orthancIds, fn ($id) => !isset($setNosso[$id])));

            $duplicados_orthanc_instance_id = RaioXImagem::selectRaw('orthanc_instance_id, count(*) as n')
                ->groupBy('orthanc_instance_id')
                ->havingRaw('count(*) > 1')
                ->pluck('n', 'orthanc_instance_id')
                ->toArray();

            $sopUids = RaioXImagem::get()->map(function ($img) {
                $meta = $img->metadata;
                return is_array($meta) && isset($meta['SOPInstanceUID']) ? $meta['SOPInstanceUID'] : null;
            })->filter()->toArray();
            $porSop = [];
            foreach ($sopUids as $uid) {
                $porSop[$uid] = ($porSop[$uid] ?? 0) + 1;
            }
            $duplicados_sop_instance_uid = array_filter($porSop, fn ($n) => $n > 1);

            return response()->json([
                'total_em_sistema' => count($nossoIds),
                'total_no_orthanc' => count($orthancIds),
                'em_sistema_que_nao_existem_no_orthanc' => $em_sistema_que_nao_existem_no_orthanc,
                'total_em_sistema_que_nao_existem_no_orthanc' => count($em_sistema_que_nao_existem_no_orthanc),
                'no_orthanc_que_nao_estao_no_sistema' => array_slice($no_orthanc_que_nao_estao_no_sistema, 0, 100),
                'total_no_orthanc_que_nao_estao_no_sistema' => count($no_orthanc_que_nao_estao_no_sistema),
                'duplicados_orthanc_instance_id' => $duplicados_orthanc_instance_id,
                'duplicados_sop_instance_uid' => $duplicados_sop_instance_uid,
                'resumo' => [
                    'todos_do_sistema_existem_no_orthanc' => empty($em_sistema_que_nao_existem_no_orthanc),
                    'ha_duplicados_por_orthanc_id' => !empty($duplicados_orthanc_instance_id),
                    'ha_duplicados_por_sop_uid' => !empty($duplicados_sop_instance_uid),
                ],
            ]);
        } catch (\Throwable $e) {
            Log::error('RaioX verificar-orthanc error', ['message' => $e->getMessage(), 'trace' => $e->getTraceAsString()]);
            return response()->json([
                'message' => 'Erro ao verificar com o Orthanc.',
                'error' => $e->getMessage(),
            ], 500);
        }
    }

    /**
     * Retorna eventos de sincronização (para notificar o frontend quando chegarem novos exames).
     *
     * Query:
     * - latest=1         -> devolve o último evento (ou null) para inicializar o cursor
     * - since_id=<id>    -> devolve o primeiro evento com id > since_id
     *
     * Nota: atualmente só gravamos evento quando houve novos exames (criados > 0).
     */
    public function syncEventos(Request $request)
    {
        $user = auth()->user();
        if (!$user) {
            return response()->json(['message' => 'Unauthenticated.'], 401);
        }

        try {
            if ($request->boolean('latest')) {
                $event = RaioXSyncEvento::orderByDesc('id')->first();
                return response()->json([
                    'event' => $event,
                ]);
            }

            $sinceId = (int) $request->query('since_id', 0);
            $event = RaioXSyncEvento::where('id', '>', $sinceId)->orderBy('id')->first();

            return response()->json([
                'event' => $event,
            ]);
        } catch (\Throwable $e) {
            Log::warning('RaioX syncEventos error', ['error' => $e->getMessage()]);
            return response()->json([
                'message' => 'Não foi possível obter eventos de sincronização.',
            ], 500);
        }
    }

    /**
     * Lista imagens de raio-X com filtros (paciente, hospital, processado).
     */
    public function index(Request $request)
    {
        $user = auth()->user();
        if (!$user) {
            return response()->json(['message' => 'Unauthenticated.'], 401);
        }

        try {
            $query = RaioXImagem::with(['paciente:id,nome,nif', 'hospital:id,nome', 'consulta:id,data_consulta']);

            // Excluir modalidades que não são imagens de diagnóstico
            $modalidadesExcluidas = config('orthanc.modalidades_excluidas', ['PR', 'KO']);
            $query->whereNotIn('modality', $modalidadesExcluidas);

            if ($user->hospital_id && !$user->isAdminMaster()) {
                $query->where(function ($q) use ($user) {
                    $q->where('hospital_id', $user->hospital_id)->orWhereNull('hospital_id');
                });
            }

            if ($request->filled('paciente_id')) {
                $query->where('paciente_id', $request->paciente_id);
            }
            if ($request->filled('paciente_nome')) {
                $term = trim((string) $request->input('paciente_nome'));
                if ($term !== '') {
                    $like = '%' . $term . '%';
                    $query->where(function ($q) use ($like) {
                        $q->whereHas('paciente', function ($p) use ($like) {
                            $p->where('nome', 'like', $like);
                        })
                        // fallback para exames não associados a um paciente na base (usar DICOM tags em metadata)
                        ->orWhereRaw("JSON_UNQUOTE(JSON_EXTRACT(metadata, '$.PatientName')) LIKE ?", [$like])
                        ->orWhereRaw("JSON_UNQUOTE(JSON_EXTRACT(metadata, '$.patientName')) LIKE ?", [$like]);
                    });
                }
            }
            if ($request->filled('hospital_id')) {
                $query->where('hospital_id', $request->hospital_id);
            }
            if ($request->has('processado')) {
                $query->where('processado', filter_var($request->processado, FILTER_VALIDATE_BOOLEAN));
            }
            if ($request->filled('data_inicio')) {
                $query->whereDate('data_exame', '>=', $request->data_inicio);
            }
            if ($request->filled('data_fim')) {
                $query->whereDate('data_exame', '<=', $request->data_fim);
            }

            $perPage = min((int) $request->get('per_page', 15), 50);
            $items = $query->orderByDesc('created_at')->paginate($perPage);

            return response()->json($items);
        } catch (\Throwable $e) {
            Log::error('RaioX index error', ['message' => $e->getMessage(), 'trace' => $e->getTraceAsString()]);
            $message = $e->getMessage();
            if (str_contains($message, 'raio_x_imagens') && (str_contains($message, "doesn't exist") || str_contains($message, 'no existe'))) {
                return response()->json([
                    'message' => 'Tabela raio_x_imagens não existe. Execute no servidor: php artisan migrate',
                    'error' => $message,
                ], 503);
            }
            return response()->json(['message' => 'Erro ao listar imagens.', 'error' => $message], 500);
        }
    }

    /**
     * Detalhe de uma imagem (metadados + URL de preview).
     */
    public function show(int $id)
    {
        $imagem = RaioXImagem::with(['paciente:id,nome,nif', 'hospital:id,nome', 'consulta:id,data_consulta'])->find($id);
        if (!$imagem) {
            return response()->json(['message' => 'Imagem não encontrada.'], 404);
        }

        $user = auth()->user();
        if ($user && $user->hospital_id && !$user->isAdminMaster() && $imagem->hospital_id && $imagem->hospital_id !== $user->hospital_id) {
            return response()->json(['message' => 'Não autorizado.'], 403);
        }

        $data = $imagem->toArray();
        $data['preview_url'] = url('/api/raio-x/' . $id . '/preview');
        $data['download_url'] = url('/api/raio-x/' . $id . '/download');
        return response()->json($data);
    }

    /**
     * Stream do preview (PNG) da imagem a partir do Orthanc.
     * Alguns tipos DICOM (ex.: relatórios estruturados, ECG) não geram imagem no Orthanc.
     */
    public function preview(int $id): StreamedResponse|Response
    {
        $imagem = RaioXImagem::find($id);
        if (!$imagem) {
            return response('Not Found', 404);
        }

        $user = auth()->user();
        if ($user && $user->hospital_id && !$user->isAdminMaster() && $imagem->hospital_id && $imagem->hospital_id !== $user->hospital_id) {
            return response('Forbidden', 403);
        }

        try {
            $png = $this->orthanc->getInstancePreview($imagem->orthanc_instance_id);
        } catch (\Throwable $e) {
            Log::warning('RaioX preview: erro ao obter preview do Orthanc', ['id' => $id, 'error' => $e->getMessage()]);
            return response()->json([
                'message' => 'Não foi possível contactar o Orthanc. Tente mais tarde.',
            ], 503);
        }

        if ($png === null || $png === '') {
            return response()->json([
                'message' => 'Preview não disponível para este exame. Alguns formatos DICOM (ex.: relatórios, ECG) não geram imagem. Pode descarregar o ficheiro DICOM.',
            ], 404);
        }

        return response($png, 200, [
            'Content-Type' => 'image/png',
            'Cache-Control' => 'private, max-age=3600',
        ]);
    }

    /**
     * Preview público via QR.
     * Exige token do Sanctum na query string: ?token=<plain-text-token>
     *
     * NOTA: este token é sensível. Use com cuidado (ideal: token curto/expira).
     */
    public function previewQr(Request $request, int $id): StreamedResponse|Response
    {
        $token = (string) $request->query('token', '');
        $token = trim($token);
        if ($token === '') {
            return response('Unauthorized', 401);
        }

        $pat = PersonalAccessToken::findToken($token);
        if (!$pat || !$pat->tokenable) {
            return response('Unauthorized', 401);
        }
        if ($pat->expires_at && $pat->expires_at->isPast()) {
            return response('Unauthorized', 401);
        }

        $user = $pat->tokenable;

        $imagem = RaioXImagem::find($id);
        if (!$imagem) {
            return response('Not Found', 404);
        }

        // Respeitar as mesmas regras de acesso do preview normal
        if ($user && isset($user->hospital_id) && $user->hospital_id && method_exists($user, 'isAdminMaster') && !$user->isAdminMaster()) {
            if ($imagem->hospital_id && $imagem->hospital_id !== $user->hospital_id) {
                return response('Forbidden', 403);
            }
        }

        try {
            $png = $this->orthanc->getInstancePreview($imagem->orthanc_instance_id);
        } catch (\Throwable $e) {
            Log::warning('RaioX previewQr: erro ao obter preview do Orthanc', ['id' => $id, 'error' => $e->getMessage()]);
            return response()->json([
                'message' => 'Não foi possível contactar o Orthanc. Tente mais tarde.',
            ], 503);
        }

        if ($png === null || $png === '') {
            return response()->json([
                'message' => 'Preview não disponível para este exame. Alguns formatos DICOM (ex.: relatórios, ECG) não geram imagem. Pode descarregar o ficheiro DICOM.',
            ], 404);
        }

        return response($png, 200, [
            'Content-Type' => 'image/png',
            'Cache-Control' => 'private, max-age=3600',
        ]);
    }

    /**
     * Marca como processado e opcionalmente associa a paciente e consulta.
     */
    public function processar(Request $request, int $id)
    {
        $imagem = RaioXImagem::find($id);
        if (!$imagem) {
            return response()->json(['message' => 'Imagem não encontrada.'], 404);
        }

        $imagem->processado = true;
        if ($request->filled('paciente_id')) {
            $imagem->paciente_id = $request->paciente_id;
        }
        if ($request->filled('consulta_id')) {
            $imagem->consulta_id = $request->consulta_id;
        }
        if ($request->filled('hospital_id')) {
            $imagem->hospital_id = $request->hospital_id;
        }
        $imagem->save();

        return response()->json($imagem->fresh(['paciente:id,nome,nif', 'consulta:id,data_consulta']));
    }

    /**
     * Apaga o registo da imagem de raio-X e remove o DICOM do Orthanc.
     */
    public function destroy(int $id)
    {
        $imagem = RaioXImagem::find($id);
        if (!$imagem) {
            return response()->json(['message' => 'Imagem não encontrada.'], 404);
        }

        $user = auth()->user();
        if ($user && $user->hospital_id && !$user->isAdminMaster() && $imagem->hospital_id && $imagem->hospital_id !== $user->hospital_id) {
            return response()->json(['message' => 'Não autorizado.'], 403);
        }

        $instanceId = $imagem->orthanc_instance_id;

        if ($this->orthanc->isEnabled() && $instanceId) {
            try {
                $this->orthanc->deleteInstance($instanceId);
            } catch (\Throwable $e) {
                Log::warning('RaioX destroy: erro ao apagar no Orthanc', ['id' => $id, 'instance' => $instanceId, 'error' => $e->getMessage()]);
            }
        }

        $imagem->forceDelete();
        return response()->json(['message' => 'Registo e ficheiro DICOM apagados.'], 200);
    }

    /**
     * Apaga todos os exames da lista (registo local e instâncias no Orthanc).
     */
    public function apagarTodos(Request $request)
    {
        $user = auth()->user();
        if (!$user) {
            return response()->json(['message' => 'Unauthenticated.'], 401);
        }

        $query = RaioXImagem::query();
        if ($user->hospital_id && !$user->isAdminMaster()) {
            $query->where(function ($q) use ($user) {
                $q->where('hospital_id', $user->hospital_id)->orWhereNull('hospital_id');
            });
        }

        $imagens = $query->get();
        $deleted = 0;

        foreach ($imagens as $imagem) {
            $instanceId = $imagem->orthanc_instance_id;
            if ($this->orthanc->isEnabled() && $instanceId) {
                try {
                    $this->orthanc->deleteInstance($instanceId);
                } catch (\Throwable $e) {
                    Log::warning('RaioX apagarTodos: erro ao apagar no Orthanc', ['id' => $imagem->id, 'instance' => $instanceId, 'error' => $e->getMessage()]);
                }
            }
            $imagem->forceDelete();
            $deleted++;
        }

        return response()->json([
            'message' => $deleted === 0 ? 'Nenhum exame para apagar.' : "{$deleted} exame(s) apagado(s).",
            'deleted' => $deleted,
        ], 200);
    }

    /**
     * Recebe um exame enviado pelo ambiente local (sync local → central).
     * Multipart: dicom (ficheiro), source_instance_id (obrigatório), hospital_id, paciente_id, processado (opcionais).
     * Autenticação: header X-Sync-Token ou Authorization Bearer com o valor de config orthanc.sync_token.
     */
    public function receberSync(Request $request)
    {
        $token = config('orthanc.sync_token');
        if (empty($token)) {
            return response()->json(['message' => 'Sync não configurado no servidor central.'], 503);
        }

        $headerToken = $request->header('X-Sync-Token');
        $bearer = $request->bearerToken();
        if ($headerToken !== $token && $bearer !== $token) {
            return response()->json(['message' => 'Token de sync inválido.'], 401);
        }

        $sourceInstanceId = $request->input('source_instance_id');
        if (empty($sourceInstanceId)) {
            return response()->json(['message' => 'source_instance_id é obrigatório.'], 422);
        }

        $dicomFile = $request->file('dicom');
        if (!$dicomFile || !$dicomFile->isValid()) {
            return response()->json(['message' => 'Ficheiro DICOM (dicom) é obrigatório.'], 422);
        }

        $dicomContent = file_get_contents($dicomFile->getRealPath());
        if (strlen($dicomContent) === 0) {
            return response()->json(['message' => 'Ficheiro DICOM vazio.'], 422);
        }

        if (!$this->orthanc->isEnabled()) {
            return response()->json(['message' => 'Orthanc não está habilitado no servidor central.'], 503);
        }

        if (RaioXImagem::withTrashed()->where('metadata->sync_source_instance_id', $sourceInstanceId)->exists()) {
            return response()->json(['message' => 'Exame já sincronizado.', 'duplicate' => true], 200);
        }

        $uploaded = $this->orthanc->uploadInstance($dicomContent);
        if (!$uploaded) {
            return response()->json(['message' => 'Erro ao enviar DICOM para o Orthanc central.'], 502);
        }

        $newInstanceId = $uploaded['ID'] ?? null;
        if (empty($newInstanceId)) {
            return response()->json(['message' => 'Resposta do Orthanc sem ID de instância.'], 502);
        }

        $meta = $this->orthanc->extractInstanceMetadata($newInstanceId);
        if (!$meta) {
            return response()->json(['message' => 'Erro ao obter metadados da instância no Orthanc central.'], 502);
        }

        $metadata = $meta['metadata'] ?? [];
        $metadata['sync_source_instance_id'] = $sourceInstanceId;

        $patientId = $metadata['PatientID'] ?? null;
        $pacienteId = $request->input('paciente_id');
        if ($pacienteId === null && !empty($patientId)) {
            $paciente = Paciente::where('nif', $patientId)->orWhere('numero_paciente', $patientId)->first();
            $pacienteId = $paciente?->id;
        }

        $imagem = RaioXImagem::create([
            'orthanc_instance_id' => $newInstanceId,
            'orthanc_study_id' => $meta['orthanc_study_id'] ?? $uploaded['ParentStudy'] ?? null,
            'orthanc_series_id' => $meta['orthanc_series_id'] ?? $uploaded['ParentSeries'] ?? null,
            'study_instance_uid' => $meta['study_instance_uid'] ?? null,
            'series_instance_uid' => $meta['series_instance_uid'] ?? null,
            'orthanc_patient_id' => $meta['orthanc_patient_id'] ?? $this->orthanc->getInstancePatientId($newInstanceId),
            'modality' => $meta['modality'] ?? null,
            'descricao' => $meta['descricao'] ?? null,
            'data_exame' => $meta['data_exame'] ?? null,
            'hora_exame' => $meta['hora_exame'] ?? null,
            'metadata' => $metadata,
            'paciente_id' => $pacienteId,
            'hospital_id' => $request->input('hospital_id'),
            'consulta_id' => $request->input('consulta_id'),
            'processado' => (bool) $request->input('processado', false),
        ]);

        return response()->json([
            'message' => 'Exame sincronizado para o central.',
            'id' => $imagem->id,
            'orthanc_instance_id' => $newInstanceId,
        ], 201);
    }

    /**
     * Sincroniza uma instância do Orthanc manualmente (registar no sistema).
     */
    public function sincronizar(Request $request)
    {
        if (!$this->orthanc->isEnabled()) {
            return response()->json(['message' => 'Orthanc não está habilitado.'], 503);
        }

        $instanceId = $request->input('orthanc_instance_id');
        if (empty($instanceId)) {
            return response()->json(['message' => 'orthanc_instance_id é obrigatório.'], 422);
        }

        if (RaioXImagem::withTrashed()->where('orthanc_instance_id', $instanceId)->exists()) {
            return response()->json(['message' => 'Instância já registada (ou foi removida da lista).'], 409);
        }

        $meta = $this->orthanc->extractInstanceMetadata($instanceId);
        if (!$meta) {
            return response()->json(['message' => 'Instância não encontrada no Orthanc ou erro ao obter metadata.'], 404);
        }

        $orthancPatientId = $meta['orthanc_patient_id'] ?? $this->orthanc->getInstancePatientId($instanceId);
        $patientId = $meta['metadata']['PatientID'] ?? null;
        $pacienteId = null;
        if (!empty($patientId)) {
            $paciente = Paciente::where('nif', $patientId)->orWhere('numero_paciente', $patientId)->first();
            $pacienteId = $paciente?->id;
        }

        $imagem = RaioXImagem::create([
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
            'paciente_id' => $pacienteId ?? $request->input('paciente_id'),
            'hospital_id' => $request->input('hospital_id'),
            'consulta_id' => $request->input('consulta_id'),
            'processado' => false,
        ]);

        return response()->json($imagem->load(['paciente:id,nome,nif']), 201);
    }

    /**
     * Sincroniza todos os exames do Orthanc para o sistema (regista em raio_x_imagens).
     */
    public function sincronizarTodos(Request $request)
    {
        // Evitar timeout em sincronizações longas (vários exames)
        set_time_limit(300);

        $user = auth()->user();
        if (!$user) {
            return response()->json(['message' => 'Unauthenticated.'], 401);
        }

        if (!$this->orthanc->isEnabled()) {
            return response()->json(['message' => 'Orthanc não está habilitado.'], 503);
        }

        try {
            $limit = min((int) $request->get('limit', 500), 1000);
            $instanceIds = $this->orthanc->collectInstanceIds($limit);

            if (empty($instanceIds)) {
                return response()->json([
                    'message' => 'Nenhum exame encontrado no Orthanc.',
                    'total' => 0,
                    'criados' => 0,
                ]);
            }

            $existing = RaioXImagem::withTrashed()->whereIn('orthanc_instance_id', $instanceIds)->pluck('orthanc_instance_id')->flip();
            $toCreate = array_values(array_filter($instanceIds, fn ($id) => !$existing->has($id)));
            $created = 0;

            foreach ($toCreate as $instanceId) {
                if (RaioXImagem::withTrashed()->where('orthanc_instance_id', $instanceId)->exists()) {
                    continue;
                }
                $meta = $this->orthanc->extractInstanceMetadata($instanceId);
                if (!$meta) {
                    continue;
                }
                $orthancPatientId = $meta['orthanc_patient_id'] ?? $this->orthanc->getInstancePatientId($instanceId);
                if (is_array($orthancPatientId)) {
                    $orthancPatientId = $orthancPatientId['ID'] ?? json_encode($orthancPatientId);
                }
                $orthancPatientId = is_string($orthancPatientId) ? substr($orthancPatientId, 0, 64) : null;

                $patientId = $meta['metadata']['PatientID'] ?? null;
                $pacienteId = null;
                if (!empty($patientId)) {
                    $paciente = Paciente::where('nif', $patientId)->orWhere('numero_paciente', $patientId)->first();
                    $pacienteId = $paciente?->id;
                }

                $metadata = $meta['metadata'] ?? null;
                if (is_array($metadata)) {
                    $metadata = $this->sanitizeMetadataForJson($metadata);
                }

                RaioXImagem::create([
                    'orthanc_instance_id' => $instanceId,
                    'orthanc_study_id' => $meta['orthanc_study_id'] ?? null,
                    'orthanc_series_id' => $meta['orthanc_series_id'] ?? null,
                    'study_instance_uid' => $meta['study_instance_uid'] ?? null,
                    'series_instance_uid' => $meta['series_instance_uid'] ?? null,
                    'orthanc_patient_id' => $orthancPatientId,
                    'modality' => $meta['modality'] ?? null,
                    'descricao' => isset($meta['descricao']) ? substr((string) $meta['descricao'], 0, 512) : null,
                    'data_exame' => $meta['data_exame'] ?? null,
                    'hora_exame' => $meta['hora_exame'] ?? null,
                    'metadata' => $metadata,
                    'paciente_id' => $pacienteId,
                    'processado' => false,
                ]);
                $created++;
            }

            if ($created > 0) {
                try {
                    RaioXSyncEvento::create([
                        'criados' => $created,
                        'total' => count($instanceIds),
                        'fonte' => 'api',
                        'payload' => null,
                    ]);
                } catch (\Throwable $e) {
                    Log::warning('RaioX: não foi possível gravar evento de sync (api)', ['error' => $e->getMessage()]);
                }
            }

            return response()->json([
                'message' => $created > 0
                    ? "Sincronização concluída. {$created} exame(s) importado(s) do Orthanc."
                    : 'Nenhum exame novo para importar (todos já estavam no sistema).',
                'total' => count($instanceIds),
                'criados' => $created,
            ]);
        } catch (\Throwable $e) {
            Log::error('RaioX sincronizar-todos error', [
                'message' => $e->getMessage(),
                'trace' => $e->getTraceAsString(),
            ]);
            $message = $e->getMessage();
            if (str_contains($message, 'raio_x_imagens') && (str_contains($message, "doesn't exist") || str_contains($message, 'no existe'))) {
                return response()->json([
                    'message' => 'Tabela raio_x_imagens não existe. Execute no servidor: php artisan migrate',
                    'error' => $message,
                ], 503);
            }
            if (str_contains($message, 'Connection') || str_contains($message, 'timed out') || str_contains($message, 'cURL')) {
                return response()->json([
                    'message' => 'Não foi possível ligar ao Orthanc. Verifique ORTHANC_URL e a rede.',
                    'error' => $message,
                ], 503);
            }
            return response()->json([
                'message' => 'Erro ao sincronizar com o Orthanc.',
                'error' => $message,
            ], 500);
        }
    }

    /**
     * Garante que metadata contém apenas valores serializáveis em JSON (evita erros de encoding).
     */
    private function sanitizeMetadataForJson(array $meta): array
    {
        $out = [];
        foreach ($meta as $key => $value) {
            if ($value === null || is_scalar($value)) {
                $out[$key] = $value;
                continue;
            }
            if (is_array($value)) {
                $out[$key] = $this->sanitizeMetadataForJson($value);
                continue;
            }
            $out[$key] = (string) $value;
        }
        return $out;
    }

    /**
     * Download do ficheiro DICOM original.
     */
    public function download(int $id): Response|StreamedResponse
    {
        $imagem = RaioXImagem::find($id);
        if (!$imagem) {
            return response('Not Found', 404);
        }

        $user = auth()->user();
        if ($user && $user->hospital_id && !$user->isAdminMaster() && $imagem->hospital_id && $imagem->hospital_id !== $user->hospital_id) {
            return response('Forbidden', 403);
        }

        $dicom = $this->orthanc->getInstanceFile($imagem->orthanc_instance_id);
        if ($dicom === null) {
            return response('Ficheiro DICOM não disponível', 502);
        }

        $filename = 'raio-x-' . $imagem->id . '-' . $imagem->orthanc_instance_id . '.dcm';
        return response($dicom, 200, [
            'Content-Type' => 'application/dicom',
            'Content-Disposition' => 'attachment; filename="' . $filename . '"',
            'Cache-Control' => 'private, max-age=3600',
        ]);
    }
}
