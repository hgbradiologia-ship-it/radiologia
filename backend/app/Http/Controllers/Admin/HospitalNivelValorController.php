<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\HospitalNivelValor;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Schema;

class HospitalNivelValorController extends Controller
{
    /**
     * Display a listing of the resource.
     */
    public function index()
    {
        try {
            // Verificar se a tabela existe
            if (!Schema::hasTable('hospital_niveis_valores')) {
                Log::warning('Tabela hospital_niveis_valores não existe');
                return response()->json(['data' => []], 200);
            }
            
        $niveis = HospitalNivelValor::orderBy('nivel')->get();
        
        return response()->json(['data' => $niveis]);
        } catch (\Exception $e) {
            Log::error('Erro ao buscar níveis de hospital: ' . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
                'file' => $e->getFile(),
                'line' => $e->getLine(),
            ]);
            
            return response()->json([
                'message' => 'Erro ao buscar níveis de hospital',
                'error' => config('app.debug') ? $e->getMessage() : 'Erro interno do servidor'
            ], 500);
        }
    }

    /**
     * Store a newly created resource in storage.
     */
    public function store(Request $request)
    {
        // Apenas admin_master pode criar níveis
        $user = auth()->user();
        if (!$user || !$user->isAdminMaster()) {
            return response()->json(['message' => 'Unauthorized. Admin Master access required to create hospital levels.'], 403);
        }
        
        $validator = Validator::make($request->all(), [
            'nivel' => 'required|string|max:1|unique:hospital_niveis_valores,nivel',
            'valor_consulta' => 'required|numeric|min:0',
            'valor_exame' => 'required|numeric|min:0',
            'codigo_imposto' => 'nullable|string|max:10',
            'descricao' => 'nullable|string',
            'ativo' => 'boolean',
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        $nivel = HospitalNivelValor::create($request->all());

        return response()->json(['data' => $nivel], 201);
    }

    /**
     * Display the specified resource.
     */
    public function show($id)
    {
        $nivel = HospitalNivelValor::findOrFail($id);
        return response()->json(['data' => $nivel]);
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(Request $request, $id)
    {
        // Apenas admin_master pode editar níveis
        $user = auth()->user();
        if (!$user || !$user->isAdminMaster()) {
            return response()->json(['message' => 'Unauthorized. Admin Master access required to update hospital levels.'], 403);
        }
        
        $nivel = HospitalNivelValor::findOrFail($id);

        $validator = Validator::make($request->all(), [
            'nivel' => 'required|string|max:1|unique:hospital_niveis_valores,nivel,' . $id,
            'valor_consulta' => 'required|numeric|min:0',
            'valor_exame' => 'required|numeric|min:0',
            'codigo_imposto' => 'nullable|string|max:10',
            'descricao' => 'nullable|string',
            'ativo' => 'boolean',
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        $nivel->update($request->all());

        return response()->json(['data' => $nivel]);
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy($id)
    {
        // Apenas admin_master pode deletar níveis
        $user = auth()->user();
        if (!$user || !$user->isAdminMaster()) {
            return response()->json(['message' => 'Unauthorized. Admin Master access required to delete hospital levels.'], 403);
        }
        
        $nivel = HospitalNivelValor::findOrFail($id);
        
        // Verificar se há hospitais usando este nível
        $hospitaisUsando = \App\Models\Hospital::where('nivel', $nivel->nivel)->count();
        if ($hospitaisUsando > 0) {
            return response()->json([
                'message' => 'Não é possível excluir o nível pois existem hospitais associados a ele.',
            ], 422);
        }
        
        $nivel->delete();

        return response()->json(null, 204);
    }
}
