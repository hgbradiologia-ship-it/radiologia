<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Services\YeastarService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Validator;

class TesteChamadaController extends Controller
{
    protected $yeastarService;

    public function __construct(YeastarService $yeastarService)
    {
        $this->yeastarService = $yeastarService;
    }

    /**
     * Página de teste de chamadas
     */
    public function index()
    {
        return response()->json([
            'message' => 'Endpoint de teste de chamadas disponível',
            'endpoints' => [
                'POST /api/admin/teste-chamada' => 'Fazer chamada de teste',
            ],
        ]);
    }

    /**
     * Fazer chamada de teste
     */
    public function fazerChamada(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'numero' => 'required|string|min:9|max:15',
            'mensagem' => 'required|string|min:10|max:500',
            'tipo' => 'nullable|string|in:lembrete,confirmacao,cancelamento',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Dados inválidos',
                'errors' => $validator->errors(),
            ], 422);
        }

        try {
            $numero = $request->input('numero');
            $mensagem = $request->input('mensagem');
            $tipo = $request->input('tipo', 'lembrete');

            Log::info('Admin: Teste de chamada solicitado', [
                'numero' => $numero,
                'tipo' => $tipo,
                'mensagem_preview' => substr($mensagem, 0, 100),
            ]);

            // Fazer chamada via CFD
            $resultado = $this->yeastarService->fazerChamadaViaCallFlowDesigner(
                $numero,
                $mensagem,
                null, // consulta_id
                $tipo
            );

            if ($resultado['success']) {
                return response()->json([
                    'success' => true,
                    'message' => 'Chamada iniciada com sucesso',
                    'data' => $resultado,
                ], 200);
            } else {
                return response()->json([
                    'success' => false,
                    'message' => 'Erro ao iniciar chamada',
                    'error' => $resultado['error'] ?? 'Erro desconhecido',
                    'data' => $resultado,
                ], 400);
            }

        } catch (\Exception $e) {
            Log::error('Admin: Erro ao fazer chamada de teste', [
                'erro' => $e->getMessage(),
                'trace' => $e->getTraceAsString(),
            ]);

            return response()->json([
                'success' => false,
                'message' => 'Erro ao processar requisição',
                'error' => $e->getMessage(),
            ], 500);
        }
    }
}
