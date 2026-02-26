<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\SmsService;
use App\Models\Consulta;
use App\Models\SmsLog;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class SmsController extends Controller
{
    protected $smsService;

    public function __construct(SmsService $smsService)
    {
        $this->smsService = $smsService;
    }

    /**
     * Envia SMS genérico
     */
    public function send(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'to' => 'required|string',
            'message' => 'required|string|max:1600',
            'consulta_id' => 'nullable|exists:consultas,id',
            'tipo' => 'nullable|string|in:confirmacao,lembrete,cancelamento,geral',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'errors' => $validator->errors()
            ], 422);
        }

        $result = $this->smsService->send(
            $request->to,
            $request->message,
            [
                'consulta_id' => $request->consulta_id,
                'tipo' => $request->tipo ?? 'geral'
            ]
        );

        return response()->json($result, $result['success'] ? 200 : 400);
    }

    /**
     * Envia SMS de confirmação de consulta
     */
    public function sendConfirmacao($consultaId)
    {
        $consulta = Consulta::with(['paciente', 'medico', 'hospital'])->findOrFail($consultaId);

        if (!$consulta->paciente || !$consulta->paciente->telefone) {
            return response()->json([
                'success' => false,
                'message' => 'Paciente não tem telefone cadastrado'
            ], 400);
        }

        $result = $this->smsService->sendConsultaConfirmacao($consulta);

        return response()->json($result, $result['success'] ? 200 : 400);
    }

    /**
     * Envia SMS de lembrete de consulta
     */
    public function sendLembrete($consultaId)
    {
        $consulta = Consulta::with(['paciente', 'medico', 'hospital'])->findOrFail($consultaId);

        if (!$consulta->paciente || !$consulta->paciente->telefone) {
            return response()->json([
                'success' => false,
                'message' => 'Paciente não tem telefone cadastrado'
            ], 400);
        }

        $result = $this->smsService->sendConsultaLembrete($consulta);

        return response()->json($result, $result['success'] ? 200 : 400);
    }

    /**
     * Envia SMS de cancelamento de consulta
     */
    public function sendCancelamento($consultaId)
    {
        $consulta = Consulta::with(['paciente', 'medico', 'hospital'])->findOrFail($consultaId);

        if (!$consulta->paciente || !$consulta->paciente->telefone) {
            return response()->json([
                'success' => false,
                'message' => 'Paciente não tem telefone cadastrado'
            ], 400);
        }

        $result = $this->smsService->sendConsultaCancelamento($consulta);

        return response()->json($result, $result['success'] ? 200 : 400);
    }

    /**
     * Lista logs de SMS
     */
    public function logs(Request $request)
    {
        $query = SmsLog::with('consulta.paciente')
            ->orderBy('created_at', 'desc');

        // Filtros
        if ($request->has('consulta_id')) {
            $query->where('consulta_id', $request->consulta_id);
        }

        if ($request->has('tipo')) {
            $query->where('tipo', $request->tipo);
        }

        if ($request->has('success')) {
            $query->where('success', $request->success === 'true' || $request->success === true);
        }

        if ($request->has('to')) {
            $query->where('to', 'like', '%' . $request->to . '%');
        }

        if ($request->has('date_from')) {
            $query->whereDate('created_at', '>=', $request->date_from);
        }

        if ($request->has('date_to')) {
            $query->whereDate('created_at', '<=', $request->date_to);
        }

        $perPage = $request->get('per_page', 15);
        $logs = $query->paginate($perPage);

        return response()->json($logs);
    }

    /**
     * Estatísticas de SMS
     */
    public function stats(Request $request)
    {
        $query = SmsLog::query();

        if ($request->has('date_from')) {
            $query->whereDate('created_at', '>=', $request->date_from);
        }

        if ($request->has('date_to')) {
            $query->whereDate('created_at', '<=', $request->date_to);
        }

        $total = $query->count();
        $success = (clone $query)->where('success', true)->count();
        $failed = (clone $query)->where('success', false)->count();

        $byType = (clone $query)
            ->selectRaw('tipo, COUNT(*) as total, SUM(CASE WHEN success = 1 THEN 1 ELSE 0 END) as success_count')
            ->groupBy('tipo')
            ->get()
            ->mapWithKeys(function ($item) {
                return [$item->tipo => [
                    'total' => $item->total,
                    'success' => $item->success_count,
                    'failed' => $item->total - $item->success_count
                ]];
            });

        return response()->json([
            'total' => $total,
            'success' => $success,
            'failed' => $failed,
            'success_rate' => $total > 0 ? round(($success / $total) * 100, 2) : 0,
            'by_type' => $byType
        ]);
    }
}
