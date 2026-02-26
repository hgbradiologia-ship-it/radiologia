<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Triagem;
use App\Models\Atendimento;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Facades\Log;
use Carbon\Carbon;

class TriagemController extends Controller
{
    public function index(Request $request)
    {
        try {
            $user = auth()->user();
            
            if (!$user) {
                return response()->json([
                    'message' => 'Não autenticado'
                ], 401);
            }
            
            $query = Triagem::query();
            
            // Filtrar por hospital - todos do hospital podem ver
            if (!$user->isAdminMaster() && $user->hospital_id) {
                $query->where('hospital_id', $user->hospital_id);
            }

            // Filtros
            if ($request->has('status')) {
                $query->where('status', $request->status);
            }

            if ($request->has('data')) {
                $query->whereDate('data_triagem', $request->data);
            }

            if ($request->has('paciente_id')) {
                $query->where('paciente_id', $request->paciente_id);
            }

            if ($request->has('nivel_prioridade')) {
                $query->where('nivel_prioridade', $request->nivel_prioridade);
            }

            if ($request->has('destino')) {
                $query->where('destino', $request->destino);
            }

            if ($request->has('search')) {
                $search = $request->search;
                $query->where(function($q) use ($search) {
                    $q->whereHas('paciente', function($q) use ($search) {
                        $q->where('nome', 'like', "%{$search}%")
                          ->orWhere('nif', 'like', "%{$search}%");
                    });
                });
            }

            // Carregar relacionamentos
            $query->with([
                'paciente:id,nome,nif,email,telefone',
                'usuario:id,name,email',
                'hospital:id,nome,tipo',
            ]);
            
            // Ordenar
            $query->orderBy('data_triagem', 'desc')
                  ->orderBy('hora_triagem', 'desc');
            
            $perPage = $request->get('per_page', 15);
            
            // Se per_page for muito grande, usar get() em vez de paginate()
            if ($perPage >= 1000) {
                $triagens = $query->get();
                return response()->json($triagens);
            }
            
            $triagens = $query->paginate($perPage);
            return response()->json($triagens);
        } catch (\Exception $e) {
            Log::error('Erro ao buscar triagens: ' . $e->getMessage());
            Log::error('Stack trace: ' . $e->getTraceAsString());
            return response()->json([
                'message' => 'Erro ao buscar triagens',
                'error' => config('app.debug') ? $e->getMessage() : 'Erro interno do servidor'
            ], 500);
        }
    }

    public function store(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'paciente_id' => 'required|exists:pacientes,id',
            'data_triagem' => 'required|date',
            'hora_triagem' => 'required',
            'queixa_principal' => 'nullable|string',
            'pressao_arterial' => 'nullable|string',
            'frequencia_cardiaca' => 'nullable|string',
            'frequencia_respiratoria' => 'nullable|string',
            'temperatura' => 'nullable|string',
            'saturacao_oxigenio' => 'nullable|string',
            'nivel_prioridade' => 'nullable|in:vermelho,laranja,amarelo,verde,azul',
            'observacoes' => 'nullable|string',
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        $user = auth()->user();
        
        if (!$user || !$user->hospital_id) {
            return response()->json([
                'message' => 'Usuário não possui hospital associado'
            ], 403);
        }
        
        // Validar que paciente não tem triagem em_andamento
        $triagemExistente = Triagem::where('paciente_id', $request->paciente_id)
            ->where('status', 'em_andamento')
            ->where('hospital_id', $user->hospital_id)
            ->first();
        
        if ($triagemExistente) {
            return response()->json([
                'errors' => ['paciente_id' => ['Este paciente já possui uma triagem em andamento. Finalize a triagem anterior antes de criar uma nova.']]
            ], 422);
        }

        try {
            $data = [
                'paciente_id' => $request->paciente_id,
                'hospital_id' => $user->hospital_id,
                'usuario_id' => $user->id,
                'data_triagem' => $request->data_triagem,
                'hora_triagem' => $request->hora_triagem,
                'status' => 'em_andamento',
                'nivel_prioridade' => $request->nivel_prioridade ?? 'verde',
            ];
            
            // Adicionar campos opcionais apenas se foram fornecidos e não estão vazios
            if ($request->filled('queixa_principal')) {
                $data['queixa_principal'] = $request->queixa_principal;
            }
            if ($request->filled('pressao_arterial')) {
                $data['pressao_arterial'] = $request->pressao_arterial;
            }
            if ($request->filled('frequencia_cardiaca')) {
                $data['frequencia_cardiaca'] = $request->frequencia_cardiaca;
            }
            if ($request->filled('frequencia_respiratoria')) {
                $data['frequencia_respiratoria'] = $request->frequencia_respiratoria;
            }
            if ($request->filled('temperatura')) {
                $data['temperatura'] = $request->temperatura;
            }
            if ($request->filled('saturacao_oxigenio')) {
                $data['saturacao_oxigenio'] = $request->saturacao_oxigenio;
            }
            if ($request->filled('observacoes')) {
                $data['observacoes'] = $request->observacoes;
            }
            
            // Garantir que hora_triagem está no formato correto (HH:MM:SS)
            if (isset($data['hora_triagem']) && strlen($data['hora_triagem']) === 5) {
                $data['hora_triagem'] = $data['hora_triagem'] . ':00';
            }

            $triagem = Triagem::create($data);
        } catch (\Exception $e) {
            Log::error('Erro ao criar triagem: ' . $e->getMessage());
            Log::error('Stack trace: ' . $e->getTraceAsString());
            Log::error('Dados recebidos: ' . json_encode($request->all()));
            return response()->json([
                'message' => 'Erro ao criar triagem',
                'error' => config('app.debug') ? $e->getMessage() : 'Erro interno do servidor'
            ], 500);
        }

        return response()->json([
            'message' => 'Triagem criada com sucesso!',
            'data' => $triagem->load(['paciente', 'usuario', 'hospital'])
        ], 201);
    }

    public function show($id)
    {
        try {
            $triagem = Triagem::with([
                'paciente',
                'usuario',
                'hospital',
                'atendimento',
            ])->findOrFail($id);

            $user = auth()->user();
            
            // Verificar permissão
            if ($user && !$user->isAdminMaster() && $user->hospital_id) {
                if ($triagem->hospital_id != $user->hospital_id) {
                    return response()->json([
                        'message' => 'Acesso negado'
                    ], 403);
                }
            }

            // Carregar relacionamentos relevantes (sem consulta, apenas atendimento)
            $triagem->load(['paciente', 'usuario', 'hospital', 'atendimento']);

            return response()->json(['data' => $triagem]);
        } catch (\Exception $e) {
            return response()->json([
                'message' => 'Triagem não encontrada',
                'error' => config('app.debug') ? $e->getMessage() : 'Erro interno do servidor'
            ], 404);
        }
    }

    public function update(Request $request, $id)
    {
        try {
            $triagem = Triagem::findOrFail($id);

            $user = auth()->user();
            
            // Verificar permissão
            if ($user && !$user->isAdminMaster() && $user->hospital_id) {
                if ($triagem->hospital_id != $user->hospital_id) {
                    return response()->json([
                        'message' => 'Acesso negado'
                    ], 403);
                }
            }

            $validator = Validator::make($request->all(), [
                'queixa_principal' => 'nullable|string',
                'pressao_arterial' => 'nullable|string',
                'frequencia_cardiaca' => 'nullable|string',
                'frequencia_respiratoria' => 'nullable|string',
                'temperatura' => 'nullable|string',
                'saturacao_oxigenio' => 'nullable|string',
                'nivel_prioridade' => 'nullable|in:vermelho,laranja,amarelo,verde,azul',
                'observacoes' => 'nullable|string',
            ]);

            if ($validator->fails()) {
                return response()->json(['errors' => $validator->errors()], 422);
            }

            $triagem->update($request->all());

            return response()->json([
                'message' => 'Triagem atualizada com sucesso!',
                'data' => $triagem->load(['paciente', 'usuario', 'hospital'])
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'message' => 'Erro ao atualizar triagem',
                'error' => config('app.debug') ? $e->getMessage() : 'Erro interno do servidor'
            ], 500);
        }
    }

    public function destroy($id)
    {
        try {
            $triagem = Triagem::findOrFail($id);

            $user = auth()->user();
            
            // Verificar permissão
            if ($user && !$user->isAdminMaster() && $user->hospital_id) {
                if ($triagem->hospital_id != $user->hospital_id) {
                    return response()->json([
                        'message' => 'Acesso negado'
                    ], 403);
                }
            }

            $triagem->delete();

            return response()->json(['message' => 'Triagem excluída com sucesso!'], 200);
        } catch (\Exception $e) {
            return response()->json([
                'message' => 'Erro ao excluir triagem',
                'error' => config('app.debug') ? $e->getMessage() : 'Erro interno do servidor'
            ], 500);
        }
    }

    /**
     * Concluir triagem e criar atendimento ou consulta conforme destino
     */
    public function concluir(Request $request, $id)
    {
        try {
            $triagem = Triagem::findOrFail($id);

            $user = auth()->user();
            
            // Verificar permissão
            if ($user && !$user->isAdminMaster() && $user->hospital_id) {
                if ($triagem->hospital_id != $user->hospital_id) {
                    return response()->json([
                        'message' => 'Acesso negado'
                    ], 403);
                }
            }

            $validator = Validator::make($request->all(), [
                'destino' => 'required|in:ambulatorio,urgencia',
            ]);

            if ($validator->fails()) {
                return response()->json(['errors' => $validator->errors()], 422);
            }

            $destino = $request->destino;
            $atendimentoId = null;

            if ($destino === 'ambulatorio') {
                // Criar atendimento ambulatorial
                $atendimento = Atendimento::create([
                    'paciente_id' => $triagem->paciente_id,
                    'hospital_id' => $triagem->hospital_id,
                    'usuario_id' => $user->id,
                    'data_atendimento' => $triagem->data_triagem,
                    'hora_atendimento' => $triagem->hora_triagem,
                    'tipo_atendimento' => 'ambulatorial',
                    'queixa_principal' => $triagem->queixa_principal,
                    'pressao_arterial' => $triagem->pressao_arterial,
                    'frequencia_cardiaca' => $triagem->frequencia_cardiaca,
                    'temperatura' => $triagem->temperatura,
                    'status' => 'em_andamento',
                ]);
                $atendimentoId = $atendimento->id;
            } else {
                // Criar atendimento de urgência (não consulta!)
                $atendimento = Atendimento::create([
                    'paciente_id' => $triagem->paciente_id,
                    'hospital_id' => $triagem->hospital_id,
                    'usuario_id' => $user->id,
                    'data_atendimento' => $triagem->data_triagem,
                    'hora_atendimento' => $triagem->hora_triagem,
                    'tipo_atendimento' => 'urgencia',
                    'queixa_principal' => $triagem->queixa_principal,
                    'pressao_arterial' => $triagem->pressao_arterial,
                    'frequencia_cardiaca' => $triagem->frequencia_cardiaca,
                    'frequencia_respiratoria' => $triagem->frequencia_respiratoria,
                    'temperatura' => $triagem->temperatura,
                    'status' => 'em_andamento',
                ]);
                $atendimentoId = $atendimento->id;
            }

            // Atualizar triagem
            $triagem->update([
                'status' => 'concluida',
                'destino' => $destino,
                'atendimento_id' => $atendimentoId,
                'consulta_id' => null, // Banco de urgência não usa consultas
            ]);

            return response()->json([
                'message' => 'Triagem concluída com sucesso!',
                'data' => $triagem->load(['paciente', 'usuario', 'hospital', 'atendimento']),
                'atendimento_id' => $atendimentoId,
            ]);
        } catch (\Exception $e) {
            Log::error('Erro ao concluir triagem', [
                'triagem_id' => $id ?? null,
                'destino' => $request->destino ?? null,
                'error' => $e->getMessage(),
                'trace' => $e->getTraceAsString()
            ]);
            return response()->json([
                'message' => 'Erro ao concluir triagem',
                'error' => config('app.debug') ? $e->getMessage() : 'Erro interno do servidor'
            ], 500);
        }
    }
}
