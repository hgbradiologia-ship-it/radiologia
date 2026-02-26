<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;
use Carbon\Carbon;

class AuditoriaController extends Controller
{
    /**
     * Lista os logs de auditoria com filtros
     */
    public function index(Request $request)
    {
        try {
            $user = auth()->user();
            
            if (!$user) {
                return response()->json([
                    'message' => 'Usuário não autenticado.'
                ], 401);
            }

            $query = AuditLog::with(['usuario:id,name,email', 'hospital:id,nome']);

            // Filtro por hospital - admins só veem logs do seu hospital
            if ($user && !$user->isAdminMaster() && $user->hospital_id) {
                $query->where('hospital_id', $user->hospital_id);
            }

            // Filtros opcionais
            if ($request->has('model') && $request->model) {
                $query->where('model', $request->model);
            }

            if ($request->has('event') && $request->event) {
                $query->where('event', $request->event);
            }

            if ($request->has('usuario_id') && $request->usuario_id) {
                $query->where('usuario_id', $request->usuario_id);
            }

            if ($request->has('hospital_id') && $request->hospital_id) {
                // Apenas admin_master pode filtrar por hospital específico
                if ($user->isAdminMaster()) {
                    $query->where('hospital_id', $request->hospital_id);
                }
            }

            if ($request->has('status') && $request->status) {
                $query->where('status', $request->status);
            }

            if ($request->has('data_inicio') && $request->data_inicio) {
                $dataInicio = Carbon::parse($request->data_inicio)->startOfDay();
                $query->where('created_at', '>=', $dataInicio);
            }

            if ($request->has('data_fim') && $request->data_fim) {
                $dataFim = Carbon::parse($request->data_fim)->endOfDay();
                $query->where('created_at', '<=', $dataFim);
            }

            if ($request->has('search') && $request->search) {
                $search = $request->search;
                $query->where(function($q) use ($search) {
                    $q->where('action', 'like', "%{$search}%")
                      ->orWhere('description', 'like', "%{$search}%")
                      ->orWhere('model', 'like', "%{$search}%")
                      ->orWhereHas('usuario', function($q) use ($search) {
                          $q->where('name', 'like', "%{$search}%")
                            ->orWhere('email', 'like', "%{$search}%");
                      });
                });
            }

            // Ordenação
            $sortBy = $request->get('sort_by', 'created_at');
            $sortOrder = $request->get('sort_order', 'desc');
            $query->orderBy($sortBy, $sortOrder);

            // Paginação
            $perPage = $request->get('per_page', 50);
            $logs = $query->paginate($perPage);

            return response()->json($logs);
        } catch (\Illuminate\Database\QueryException $e) {
            // Se a tabela não existe, retornar array vazio
            if (str_contains($e->getMessage(), "doesn't exist") || str_contains($e->getMessage(), "Base table or view not found")) {
                \Log::warning('Tabela audit_logs não existe. Execute a migration: php artisan migrate');
                return response()->json([
                    'data' => [],
                    'current_page' => 1,
                    'last_page' => 1,
                    'per_page' => 50,
                    'total' => 0,
                ]);
            }
            \Log::error('Erro ao buscar logs de auditoria: ' . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
            ]);
            return response()->json([
                'message' => 'Erro ao buscar logs de auditoria',
                'error' => config('app.debug') ? $e->getMessage() : 'Erro interno do servidor'
            ], 500);
        } catch (\Exception $e) {
            \Log::error('Erro ao buscar logs de auditoria: ' . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
            ]);
            return response()->json([
                'message' => 'Erro ao buscar logs de auditoria',
                'error' => config('app.debug') ? $e->getMessage() : 'Erro interno do servidor'
            ], 500);
        }
    }

    /**
     * Exibe um log específico
     */
    public function show($id)
    {
        try {
            $user = auth()->user();
            
            if (!$user) {
                return response()->json([
                    'message' => 'Usuário não autenticado.'
                ], 401);
            }

            $log = AuditLog::with(['usuario:id,name,email', 'hospital:id,nome'])->findOrFail($id);

            // Verificar permissão - admins só veem logs do seu hospital
            if ($user && !$user->isAdminMaster() && $user->hospital_id) {
                if ($log->hospital_id != $user->hospital_id) {
                    return response()->json([
                        'message' => 'Acesso negado.'
                    ], 403);
                }
            }

            return response()->json(['data' => $log]);
        } catch (\Exception $e) {
            \Log::error('Erro ao buscar log de auditoria: ' . $e->getMessage());
            return response()->json([
                'message' => 'Log de auditoria não encontrado',
                'error' => config('app.debug') ? $e->getMessage() : 'Erro interno do servidor'
            ], 404);
        }
    }

    /**
     * Estatísticas de auditoria
     */
    public function statistics(Request $request)
    {
        try {
            $user = auth()->user();
            
            if (!$user) {
                return response()->json([
                    'message' => 'Usuário não autenticado.'
                ], 401);
            }

            $query = AuditLog::query();

            // Filtro por hospital
            if ($user && !$user->isAdminMaster() && $user->hospital_id) {
                $query->where('hospital_id', $user->hospital_id);
            }

            // Filtro por período
            if ($request->has('data_inicio') && $request->data_inicio) {
                $dataInicio = Carbon::parse($request->data_inicio)->startOfDay();
                $query->where('created_at', '>=', $dataInicio);
            }

            if ($request->has('data_fim') && $request->data_fim) {
                $dataFim = Carbon::parse($request->data_fim)->endOfDay();
                $query->where('created_at', '<=', $dataFim);
            }

            $stats = [
                'total' => $query->count(),
                'por_evento' => $query->selectRaw('event, count(*) as total')
                    ->groupBy('event')
                    ->pluck('total', 'event'),
                'por_modelo' => $query->selectRaw('model, count(*) as total')
                    ->groupBy('model')
                    ->orderBy('total', 'desc')
                    ->limit(10)
                    ->pluck('total', 'model'),
                'por_status' => $query->selectRaw('status, count(*) as total')
                    ->groupBy('status')
                    ->pluck('total', 'status'),
                'por_dia' => $query->selectRaw('DATE(created_at) as data, count(*) as total')
                    ->groupBy('data')
                    ->orderBy('data', 'desc')
                    ->limit(30)
                    ->get()
                    ->mapWithKeys(function($item) {
                        return [Carbon::parse($item->data)->format('Y-m-d') => $item->total];
                    }),
                'top_usuarios' => $query->selectRaw('usuario_id, count(*) as total')
                    ->whereNotNull('usuario_id')
                    ->groupBy('usuario_id')
                    ->orderBy('total', 'desc')
                    ->limit(10)
                    ->with('usuario:id,name,email')
                    ->get()
                    ->map(function($item) {
                        return [
                            'usuario' => $item->usuario,
                            'total' => $item->total,
                        ];
                    }),
            ];

            return response()->json(['data' => $stats]);
        } catch (\Illuminate\Database\QueryException $e) {
            // Se a tabela não existe, retornar estatísticas vazias
            if (str_contains($e->getMessage(), "doesn't exist") || str_contains($e->getMessage(), "Base table or view not found")) {
                \Log::warning('Tabela audit_logs não existe. Execute a migration: php artisan migrate');
                return response()->json([
                    'data' => [
                        'total' => 0,
                        'por_evento' => [],
                        'por_modelo' => [],
                        'por_status' => [],
                        'por_dia' => [],
                        'top_usuarios' => [],
                    ]
                ]);
            }
            \Log::error('Erro ao buscar estatísticas de auditoria: ' . $e->getMessage());
            return response()->json([
                'message' => 'Erro ao buscar estatísticas',
                'error' => config('app.debug') ? $e->getMessage() : 'Erro interno do servidor'
            ], 500);
        } catch (\Exception $e) {
            \Log::error('Erro ao buscar estatísticas de auditoria: ' . $e->getMessage());
            return response()->json([
                'message' => 'Erro ao buscar estatísticas',
                'error' => config('app.debug') ? $e->getMessage() : 'Erro interno do servidor'
            ], 500);
        }
    }
}

