<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Provincia;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;

class ProvinciaController extends Controller
{
    /**
     * Display a listing of the resource.
     */
    public function index(Request $request)
    {
        try {
            $query = Provincia::query();
            
            // Filtrar apenas ativas se solicitado
            if ($request->has('ativas') && $request->ativas) {
                $query->ativas();
            }
            
            // Ordenar por ordem e nome
            $provincias = $query->ordenadas()->get();
            
            return response()->json(['data' => $provincias]);
        } catch (\Exception $e) {
            Log::error('Erro ao buscar províncias: ' . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
                'file' => $e->getFile(),
                'line' => $e->getLine(),
            ]);
            
            return response()->json([
                'message' => 'Erro ao buscar províncias',
                'error' => config('app.debug') ? $e->getMessage() : 'Erro interno do servidor'
            ], 500);
        }
    }

    /**
     * Store a newly created resource in storage.
     */
    public function store(Request $request)
    {
        // Apenas admin_master pode criar províncias
        $user = auth()->user();
        if (!$user || !$user->isAdminMaster()) {
            return response()->json(['message' => 'Unauthorized. Admin Master access required to create provinces.'], 403);
        }
        
        $rules = [
            'codigo' => 'required|string|max:10|unique:provincias,codigo',
            'nome' => 'required|string|max:255|unique:provincias,nome',
            'ordem' => 'nullable|integer|min:0',
            'ativo' => 'boolean',
        ];
        
        $validated = $request->validate($rules);

        // Se ordem não fornecida, usar o próximo número disponível
        if (!isset($validated['ordem'])) {
            $maxOrdem = Provincia::max('ordem') ?? 0;
            $validated['ordem'] = $maxOrdem + 1;
        }

        // Por padrão, ativo é true
        if (!isset($validated['ativo'])) {
            $validated['ativo'] = true;
        }

        Log::info('Criando província com dados:', $validated);

        $provincia = Provincia::create($validated);
        
        Log::info('Província criada:', ['id' => $provincia->id, 'nome' => $provincia->nome]);
        
        return response()->json($provincia, 201);
    }

    /**
     * Display the specified resource.
     */
    public function show($id)
    {
        $provincia = Provincia::findOrFail($id);
        return response()->json($provincia);
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(Request $request, $id)
    {
        // Apenas admin_master pode editar províncias
        $user = auth()->user();
        if (!$user || !$user->isAdminMaster()) {
            return response()->json(['message' => 'Unauthorized. Admin Master access required to update provinces.'], 403);
        }
        
        $provincia = Provincia::findOrFail($id);

        $rules = [
            'codigo' => 'required|string|max:10|unique:provincias,codigo,' . $id,
            'nome' => 'required|string|max:255|unique:provincias,nome,' . $id,
            'ordem' => 'nullable|integer|min:0',
            'ativo' => 'boolean',
        ];
        
        $validated = $request->validate($rules);

        Log::info('Atualizando província com dados:', ['id' => $provincia->id, 'dados' => $validated]);

        $provincia->update($validated);
        
        Log::info('Província atualizada:', ['id' => $provincia->id, 'nome' => $provincia->nome]);
        
        return response()->json($provincia);
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy($id)
    {
        // Apenas admin_master pode deletar províncias
        $user = auth()->user();
        if (!$user || !$user->isAdminMaster()) {
            return response()->json(['message' => 'Unauthorized. Admin Master access required to delete provinces.'], 403);
        }
        
        $provincia = Provincia::findOrFail($id);
        
        // Verificar se há hospitais associados
        if ($provincia->hospitais()->count() > 0) {
            return response()->json([
                'message' => 'Não é possível excluir a província pois existem hospitais associados.',
            ], 422);
        }
        
        $provincia->delete();
        return response()->json(null, 204);
    }
}

