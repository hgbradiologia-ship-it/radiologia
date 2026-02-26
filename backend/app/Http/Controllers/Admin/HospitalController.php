<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Hospital;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Log;

class HospitalController extends Controller
{
    /**
     * Display a listing of the resource.
     */
    public function index(Request $request)
    {
        try {
        $query = Hospital::with(['especialidades', 'provincia']);
        
        // Filtrar por tipo se fornecido
        if ($request->has('tipo')) {
            $query->where('tipo', $request->tipo);
        }
        
        // Filtrar apenas ativos se solicitado
        if ($request->has('ativos') && $request->ativos) {
                // Verificar se a coluna ativo existe antes de usar o scope
                if (Schema::hasColumn('hospitais', 'ativo')) {
            $query->ativos();
                } else {
                    // Se não existir a coluna, não filtrar por ativo
                    Log::warning('Coluna ativo não existe na tabela hospitais');
                }
        }
        
        $hospitais = $query->orderBy('nome')->get();
        return response()->json(['data' => $hospitais]);
        } catch (\Exception $e) {
            Log::error('Erro ao buscar hospitais: ' . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
                'file' => $e->getFile(),
                'line' => $e->getLine(),
                'request' => $request->all(),
            ]);
            
            return response()->json([
                'message' => 'Erro ao buscar hospitais',
                'error' => config('app.debug') ? $e->getMessage() : 'Erro interno do servidor'
            ], 500);
        }
    }

    /**
     * Store a newly created resource in storage.
     */
    public function store(Request $request)
    {
        // Apenas admin_master pode criar hospitais
        $user = auth()->user();
        if (!$user || !$user->isAdminMaster()) {
            return response()->json(['message' => 'Unauthorized. Admin Master access required to create hospitals.'], 403);
        }
        
        // TODOS os hospitais devem ter nível - nivel é obrigatório
        $rules = [
            'nome' => 'required|string|max:255',
            'endereco' => 'nullable|string',
            'provincia_id' => 'required|exists:provincias,id',
            'telefone' => 'nullable|string|max:50',
            'email' => 'nullable|email|max:255',
            'nif' => 'nullable|string|max:14',
            'tipo' => ['required', Rule::in(['central', 'municipal'])],
            'nivel' => ['required', 'string', 'max:1', Rule::exists('hospital_niveis_valores', 'nivel')->where(function ($query) {
                $query->where('ativo', true);
            })],
            'ativo' => 'boolean',
            'especialidades' => 'nullable|array',
            'especialidades.*' => 'exists:especialidades,id',
        ];
        
        $validated = $request->validate($rules);

        $especialidades = $validated['especialidades'] ?? [];
        unset($validated['especialidades']);
        
        // Verificar se a coluna nif existe antes de tentar criar
        if (Schema::hasColumn('hospitais', 'nif')) {
            // Remover nif se for vazio/null
            if (empty($validated['nif'])) {
                unset($validated['nif']);
            }
        } else {
            // Se a coluna não existir, remover nif do array
            unset($validated['nif']);
        }

        $hospital = Hospital::create($validated);
        
        // Associar especialidades se fornecidas
        if (!empty($especialidades)) {
            $hospital->especialidades()->sync($especialidades);
        }
        
        $hospital->load('especialidades');
        return response()->json($hospital, 201);
    }

    /**
     * Display the specified resource.
     */
    public function show($id)
    {
        $hospital = Hospital::with(['medicos', 'consultas', 'especialidades', 'provincia'])->findOrFail($id);
        return response()->json($hospital);
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(Request $request, $id)
    {
        try {
            // Apenas admin_master pode editar hospitais
            $user = auth()->user();
            if (!$user || !$user->isAdminMaster()) {
                return response()->json(['message' => 'Unauthorized. Admin Master access required to update hospitals.'], 403);
            }
            $hospital = Hospital::findOrFail($id);

            // TODOS os hospitais devem ter nível - nivel é obrigatório
            $rules = [
                'nome' => 'required|string|max:255',
                'endereco' => 'nullable|string',
                'provincia_id' => 'required|exists:provincias,id',
                'telefone' => 'nullable|string|max:50',
                'email' => 'nullable|email|max:255',
                'nif' => 'nullable|string|max:14',
                'tipo' => ['required', Rule::in(['central', 'municipal'])],
                'nivel' => ['required', 'string', 'max:1', Rule::exists('hospital_niveis_valores', 'nivel')->where(function ($query) {
                    $query->where('ativo', true);
                })],
                'ativo' => 'boolean',
                'especialidades' => 'nullable|array',
                'especialidades.*' => 'exists:especialidades,id',
            ];
            
            $validated = $request->validate($rules);

            $especialidades = $validated['especialidades'] ?? null;
            unset($validated['especialidades']);
            
            // Verificar se a coluna nif existe antes de tentar atualizar
            if (Schema::hasColumn('hospitais', 'nif')) {
                // Remover nif se for vazio/null
                if (empty($validated['nif'])) {
                    unset($validated['nif']);
                }
            } else {
                // Se a coluna não existir, remover nif do array
                unset($validated['nif']);
            }

            $hospital->update($validated);
            
            $hospital->refresh();
            
            // Atualizar especialidades se fornecidas
            if ($especialidades !== null) {
                $hospital->especialidades()->sync($especialidades);
            }
            
            $hospital->load('especialidades');
            return response()->json($hospital);
        } catch (\Illuminate\Validation\ValidationException $e) {
            Log::error('Erro de validação ao atualizar hospital:', [
                'id' => $id,
                'errors' => $e->errors(),
                'request_data' => $request->all(),
            ]);
            return response()->json([
                'message' => 'Erro de validação',
                'errors' => $e->errors()
            ], 422);
        } catch (\Exception $e) {
            Log::error('Erro ao atualizar hospital:', [
                'id' => $id,
                'message' => $e->getMessage(),
                'trace' => $e->getTraceAsString(),
                'request_data' => $request->all(),
            ]);
            return response()->json([
                'message' => 'Erro interno do servidor: ' . $e->getMessage()
            ], 500);
        }
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy($id)
    {
        // Apenas admin_master pode deletar hospitais
        $user = auth()->user();
        if (!$user || !$user->isAdminMaster()) {
            return response()->json(['message' => 'Unauthorized. Admin Master access required to delete hospitals.'], 403);
        }
        
        $hospital = Hospital::findOrFail($id);
        
        // Verificar se há médicos ou consultas associadas
        if ($hospital->medicos()->count() > 0) {
            return response()->json([
                'message' => 'Não é possível excluir o hospital pois existem médicos associados.',
            ], 422);
        }
        
        if ($hospital->consultas()->count() > 0) {
            return response()->json([
                'message' => 'Não é possível excluir o hospital pois existem consultas associadas.',
            ], 422);
        }
        
        $hospital->delete();
        return response()->json(null, 204);
    }

    /**
     * Associar especialidades a um hospital
     * Permite que admins associem especialidades ao seu próprio hospital
     */
    public function syncEspecialidades(Request $request, $id)
    {
        $user = auth()->user();
        $hospital = Hospital::findOrFail($id);
        
        // Verificar permissões
        if (!$user) {
            return response()->json(['message' => 'Unauthorized.'], 401);
        }
        
        // Admin_master pode associar a qualquer hospital
        // Admin normal/gestor só pode associar ao seu próprio hospital
        if (!$user->isAdminMaster() && $user->hospital_id != $hospital->id) {
            return response()->json(['message' => 'Unauthorized. Você só pode associar especialidades ao seu próprio hospital.'], 403);
        }
        
        $validated = $request->validate([
            'especialidades' => 'required|array',
            'especialidades.*' => 'exists:especialidades,id',
        ]);

        $hospital->especialidades()->sync($validated['especialidades']);
        $hospital->load('especialidades');
        
        return response()->json($hospital);
    }

    /**
     * Obter especialidades de um hospital
     */
    public function especialidades($id)
    {
        $hospital = Hospital::with('especialidades')->findOrFail($id);
        return response()->json(['data' => $hospital->especialidades]);
    }
}
