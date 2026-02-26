<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\IdadePagamentoInterval;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Facades\Log;

class IdadePagamentoIntervalController extends Controller
{
    /**
     * Listar todos os intervalos (por hospital ou global)
     */
    public function index(Request $request)
    {
        try {
            $user = auth()->user();
            if (!$user) {
                return response()->json(['message' => 'Não autenticado'], 401);
            }

            $query = IdadePagamentoInterval::with('hospital:id,nome');

            // Se especificar hospital_id, buscar intervalos desse hospital e globais
            if ($request->has('hospital_id')) {
                $hospitalId = $request->hospital_id;
                $query->where(function($q) use ($hospitalId) {
                    $q->where('hospital_id', $hospitalId)
                      ->orWhereNull('hospital_id');
                });
            } else {
                // Se não especificar, buscar apenas globais (ou todos se for admin_master)
                if (!$user->isAdminMaster() && !$user->isAdminOnly()) {
                    $query->whereNull('hospital_id');
                }
            }

            $intervalos = $query->orderBy('ordem')
                              ->orderBy('idade_minima')
                              ->get();

            return response()->json($intervalos);
        } catch (\Exception $e) {
            Log::error('Erro ao buscar intervalos de idade: ' . $e->getMessage());
            return response()->json(['message' => 'Erro ao buscar intervalos'], 500);
        }
    }

    /**
     * Criar novo intervalo
     */
    public function store(Request $request)
    {
        try {
            $user = auth()->user();
            if (!$user) {
                return response()->json(['message' => 'Não autenticado'], 401);
            }

            // Apenas admins podem criar intervalos
            if (!$user->isAdminMaster() && !$user->isAdminOnly()) {
                return response()->json(['message' => 'Acesso negado. Apenas administradores podem criar intervalos.'], 403);
            }

            $validator = Validator::make($request->all(), [
                'idade_minima' => 'nullable|integer|min:0',
                'idade_maxima' => 'nullable|integer|min:0',
                'hospital_id' => 'nullable|exists:hospitais,id',
                'ordem' => 'nullable|integer|min:0',
                'ativo' => 'nullable|boolean',
            ]);

            if ($validator->fails()) {
                return response()->json(['errors' => $validator->errors()], 422);
            }

            // Validar que idade_minima <= idade_maxima (se ambos não forem null)
            if ($request->idade_minima !== null && $request->idade_maxima !== null) {
                if ($request->idade_minima > $request->idade_maxima) {
                    return response()->json([
                        'errors' => ['idade_minima' => ['A idade mínima não pode ser maior que a idade máxima']]
                    ], 422);
                }
            }

            // Validar que pelo menos uma idade seja definida
            if ($request->idade_minima === null && $request->idade_maxima === null) {
                return response()->json([
                    'errors' => ['idade_minima' => ['É necessário definir pelo menos uma idade mínima ou máxima']]
                ], 422);
            }

            $intervalo = IdadePagamentoInterval::create([
                'idade_minima' => $request->idade_minima,
                'idade_maxima' => $request->idade_maxima,
                'hospital_id' => $request->hospital_id,
                'ordem' => $request->ordem ?? 0,
                'ativo' => $request->ativo ?? true,
            ]);

            $intervalo->load('hospital:id,nome');

            return response()->json($intervalo, 201);
        } catch (\Exception $e) {
            Log::error('Erro ao criar intervalo de idade: ' . $e->getMessage());
            return response()->json(['message' => 'Erro ao criar intervalo'], 500);
        }
    }

    /**
     * Atualizar intervalo
     */
    public function update(Request $request, $id)
    {
        try {
            $user = auth()->user();
            if (!$user) {
                return response()->json(['message' => 'Não autenticado'], 401);
            }

            // Apenas admins podem atualizar intervalos
            if (!$user->isAdminMaster() && !$user->isAdminOnly()) {
                return response()->json(['message' => 'Acesso negado. Apenas administradores podem atualizar intervalos.'], 403);
            }

            $intervalo = IdadePagamentoInterval::findOrFail($id);

            $validator = Validator::make($request->all(), [
                'idade_minima' => 'nullable|integer|min:0',
                'idade_maxima' => 'nullable|integer|min:0',
                'hospital_id' => 'nullable|exists:hospitais,id',
                'ordem' => 'nullable|integer|min:0',
                'ativo' => 'nullable|boolean',
            ]);

            if ($validator->fails()) {
                return response()->json(['errors' => $validator->errors()], 422);
            }

            // Validar que idade_minima <= idade_maxima (se ambos não forem null)
            $idadeMinima = $request->has('idade_minima') ? $request->idade_minima : $intervalo->idade_minima;
            $idadeMaxima = $request->has('idade_maxima') ? $request->idade_maxima : $intervalo->idade_maxima;

            if ($idadeMinima !== null && $idadeMaxima !== null) {
                if ($idadeMinima > $idadeMaxima) {
                    return response()->json([
                        'errors' => ['idade_minima' => ['A idade mínima não pode ser maior que a idade máxima']]
                    ], 422);
                }
            }

            // Validar que pelo menos uma idade seja definida
            if ($idadeMinima === null && $idadeMaxima === null) {
                return response()->json([
                    'errors' => ['idade_minima' => ['É necessário definir pelo menos uma idade mínima ou máxima']]
                ], 422);
            }

            $intervalo->update($request->only([
                'idade_minima',
                'idade_maxima',
                'hospital_id',
                'ordem',
                'ativo',
            ]));

            $intervalo->load('hospital:id,nome');

            return response()->json($intervalo);
        } catch (\Exception $e) {
            Log::error('Erro ao atualizar intervalo de idade: ' . $e->getMessage());
            return response()->json(['message' => 'Erro ao atualizar intervalo'], 500);
        }
    }

    /**
     * Deletar intervalo
     */
    public function destroy($id)
    {
        try {
            $user = auth()->user();
            if (!$user) {
                return response()->json(['message' => 'Não autenticado'], 401);
            }

            // Apenas admins podem excluir intervalos
            if (!$user->isAdminMaster() && !$user->isAdminOnly()) {
                return response()->json(['message' => 'Acesso negado. Apenas administradores podem excluir intervalos.'], 403);
            }

            $intervalo = IdadePagamentoInterval::findOrFail($id);
            $intervalo->delete();

            return response()->json(null, 204);
        } catch (\Exception $e) {
            Log::error('Erro ao deletar intervalo de idade: ' . $e->getMessage());
            return response()->json(['message' => 'Erro ao deletar intervalo'], 500);
        }
    }

    /**
     * Verificar se uma idade pode pagar
     */
    public function verificarIdade(Request $request)
    {
        try {
            $validator = Validator::make($request->all(), [
                'idade' => 'required|integer|min:0',
                'hospital_id' => 'nullable|exists:hospitais,id',
            ]);

            if ($validator->fails()) {
                return response()->json(['errors' => $validator->errors()], 422);
            }

            $podePagar = IdadePagamentoInterval::idadePodePagar(
                $request->idade,
                $request->hospital_id
            );

            return response()->json([
                'idade' => $request->idade,
                'pode_pagar' => $podePagar,
            ]);
        } catch (\Exception $e) {
            Log::error('Erro ao verificar idade: ' . $e->getMessage());
            return response()->json(['message' => 'Erro ao verificar idade'], 500);
        }
    }
}

