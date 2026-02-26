<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\RadiologyWorklist;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;

class MwlController extends Controller
{
    /**
     * Lista entradas da worklist (para o utilizador).
     */
    public function index(Request $request): JsonResponse
    {
        $query = RadiologyWorklist::with(['hospital:id,nome', 'paciente:id,nome,nif'])
            ->orderBy('scheduled_date')
            ->orderBy('scheduled_time');

        $user = auth()->user();
        if ($user?->hospital_id && !$user->isAdminMaster()) {
            $query->where(function ($q) use ($user) {
                $q->where('hospital_id', $user->hospital_id)
                    ->orWhereNull('hospital_id');
            });
        }

        if ($request->filled('status')) {
            $query->where('status', $request->status);
        }
        if ($request->filled('scheduled_date')) {
            $query->whereDate('scheduled_date', $request->scheduled_date);
        }
        if ($request->filled('modality')) {
            $query->where('modality', $request->modality);
        }

        $perPage = min((int) $request->get('per_page', 25), 100);
        $items = $query->paginate($perPage);

        return response()->json($items);
    }

    /**
     * Cria entrada na worklist.
     */
    public function store(Request $request): JsonResponse
    {
        $valid = $request->validate([
            'patient_id' => 'required|string|max:64',
            'patient_name' => 'required|string|max:255',
            'birth_date' => 'required|date',
            'sex' => 'nullable|string|in:M,F,O|max:1',
            'accession_number' => 'required|string|max:64',
            'procedure_description' => 'required|string|max:255',
            'modality' => 'nullable|string|max:16',
            'scheduled_station_ae' => 'nullable|string|max:64',
            'scheduled_date' => 'required|date',
            'scheduled_time' => ['required', 'string', 'regex:/^\d{1,2}:\d{2}(:\d{2})?$/'],
            'referring_physician' => 'nullable|string|max:255',
            'requested_procedure_id' => 'nullable|string|max:64',
            'paciente_id' => 'nullable|exists:pacientes,id',
            'hospital_id' => 'nullable|exists:hospitais,id',
        ]);

        $valid['sex'] = $valid['sex'] ?? 'O';
        $valid['modality'] = $valid['modality'] ?? 'DX';
        $valid['scheduled_station_ae'] = $valid['scheduled_station_ae'] ?? 'ORTHANC';

        $item = RadiologyWorklist::create($valid);
        $item->load(['hospital:id,nome', 'paciente:id,nome,nif']);

        return response()->json($item, 201);
    }

    /**
     * Atualiza entrada da worklist.
     */
    public function update(Request $request, int $id): JsonResponse
    {
        $item = RadiologyWorklist::findOrFail($id);

        $user = auth()->user();
        if ($user?->hospital_id && !$user->isAdminMaster() && $item->hospital_id && $item->hospital_id !== $user->hospital_id) {
            return response()->json(['message' => 'Não autorizado.'], 403);
        }

        $valid = $request->validate([
            'patient_id' => 'sometimes|string|max:64',
            'patient_name' => 'sometimes|string|max:255',
            'birth_date' => 'sometimes|date',
            'sex' => 'nullable|string|in:M,F,O|max:1',
            'accession_number' => 'sometimes|string|max:64',
            'procedure_description' => 'sometimes|string|max:255',
            'modality' => 'nullable|string|max:16',
            'scheduled_station_ae' => 'nullable|string|max:64',
            'scheduled_date' => 'sometimes|date',
            'scheduled_time' => ['sometimes', 'string', 'regex:/^\d{1,2}:\d{2}(:\d{2})?$/'],
            'referring_physician' => 'nullable|string|max:255',
            'requested_procedure_id' => 'nullable|string|max:64',
            'status' => 'sometimes|in:SCHEDULED,IN_PROGRESS,DONE,CANCELED',
        ]);

        $item->update($valid);
        $item->load(['hospital:id,nome', 'paciente:id,nome,nif']);

        return response()->json($item);
    }

    /**
     * Atualiza status de uma entrada.
     */
    public function updateStatus(Request $request, int $id): JsonResponse
    {
        $item = RadiologyWorklist::findOrFail($id);

        $user = auth()->user();
        if ($user?->hospital_id && !$user->isAdminMaster() && $item->hospital_id && $item->hospital_id !== $user->hospital_id) {
            return response()->json(['message' => 'Não autorizado.'], 403);
        }

        $valid = $request->validate([
            'status' => 'required|in:SCHEDULED,IN_PROGRESS,DONE,CANCELED',
        ]);

        $item->update(['status' => $valid['status']]);
        $item->load(['hospital:id,nome', 'paciente:id,nome,nif']);

        return response()->json($item);
    }

    /**
     * Remove entrada da worklist.
     */
    public function destroy(int $id): JsonResponse
    {
        $item = RadiologyWorklist::findOrFail($id);

        $user = auth()->user();
        if ($user?->hospital_id && !$user->isAdminMaster() && $item->hospital_id && $item->hospital_id !== $user->hospital_id) {
            return response()->json(['message' => 'Não autorizado.'], 403);
        }

        $item->delete();
        return response()->json(['message' => 'Entrada removida.'], 200);
    }

    /**
     * Endpoint para o MWL SCP (serviço DICOM): retorna worklist em JSON.
     * Autenticação via Bearer token (MWL_TOKEN).
     * Parâmetros de filtro simulam o C-FIND query do equipamento.
     */
    public function worklist(Request $request): JsonResponse
    {
        $token = $request->bearerToken();
        $expected = config('orthanc.mwl_token');
        if (!$expected || $token !== $expected) {
            Log::warning('MWL worklist: token inválido ou não configurado');
            return response()->json(['message' => 'Unauthorized'], 401);
        }

        $query = RadiologyWorklist::scheduled();

        if ($request->filled('PatientID') || $request->filled('patient_id')) {
            $v = $request->get('PatientID') ?: $request->get('patient_id');
            $query->where('patient_id', 'like', str_replace('*', '%', $v));
        }
        if ($request->filled('PatientName') || $request->filled('patient_name')) {
            $v = $request->get('PatientName') ?: $request->get('patient_name');
            $query->where('patient_name', 'like', str_replace(['*', '?'], ['%', '_'], $v));
        }
        if ($request->filled('Modality') || $request->filled('modality')) {
            $v = $request->get('Modality') ?: $request->get('modality');
            $query->where('modality', $v);
        }
        if ($request->filled('ScheduledProcedureStepStartDate') || $request->filled('scheduled_date')) {
            $v = $request->get('ScheduledProcedureStepStartDate') ?: $request->get('scheduled_date');
            if (strlen($v) === 8) {
                $query->whereDate('scheduled_date', $v);
            } else {
                $query->where('scheduled_date', 'like', str_replace('*', '%', $v) . '%');
            }
        }
        if ($request->filled('ScheduledStationAETitle') || $request->filled('scheduled_station_ae')) {
            $v = $request->get('ScheduledStationAETitle') ?: $request->get('scheduled_station_ae');
            $query->where('scheduled_station_ae', 'like', str_replace('*', '%', $v));
        }
        if ($request->filled('AccessionNumber') || $request->filled('accession_number')) {
            $v = $request->get('AccessionNumber') ?: $request->get('accession_number');
            $query->where('accession_number', 'like', str_replace('*', '%', $v));
        }

        $limit = min((int) $request->get('limit', 100), 500);
        $items = $query->limit($limit)->get();

        $out = $items->map(function ($r) {
            $t = $r->scheduled_time;
            $timeStr = str_pad(preg_replace('/\D/', '', (string) $t), 6, '0');
            return [
                'PatientID' => $r->patient_id,
                'PatientName' => $r->patient_name,
                'PatientBirthDate' => $r->birth_date->format('Ymd'),
                'PatientSex' => $r->sex,
                'AccessionNumber' => $r->accession_number,
                'RequestingPhysician' => $r->referring_physician ?? '',
                'RequestedProcedureDescription' => $r->procedure_description,
                'RequestedProcedureID' => $r->requested_procedure_id ?? $r->accession_number,
                'ScheduledProcedureStepSequence' => [[
                    'Modality' => $r->modality,
                    'ScheduledStationAETitle' => $r->scheduled_station_ae,
                    'ScheduledProcedureStepStartDate' => $r->scheduled_date->format('Ymd'),
                    'ScheduledProcedureStepStartTime' => $timeStr,
                    'ScheduledProcedureStepDescription' => $r->procedure_description,
                    'ScheduledProcedureStepID' => (string) $r->id,
                ]],
            ];
        });

        return response()->json($out);
    }
}
