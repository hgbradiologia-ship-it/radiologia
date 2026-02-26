<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Especialidade;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Facades\Log;

class EspecialidadeController extends Controller
{
    public function index(Request $request)
    {
        try {
            $user = auth()->user();
            
            // Se o usuário tem hospital_id, retornar todas as especialidades para que o admin possa associá-las ao hospital
            // A associação é feita via tabela pivot hospital_especialidade
            if ($user && $user->hospital_id) {
                // Retornar todas as especialidades (ativas e inativas) para que o admin possa ativá-las no seu hospital
                $especialidades = Especialidade::orderBy('nome')->get();
                
                // Carregar especialidades já associadas ao hospital do usuário
                $hospital = \App\Models\Hospital::find($user->hospital_id);
                $especialidadesHospital = $hospital ? $hospital->especialidades->pluck('id')->toArray() : [];
                
                // Adicionar flag indicando se a especialidade está associada ao hospital
                $especialidades = $especialidades->map(function($especialidade) use ($especialidadesHospital) {
                    $especialidade->associada_ao_hospital = in_array($especialidade->id, $especialidadesHospital);
                    return $especialidade;
                });
                
                return response()->json(['data' => $especialidades]);
            }
            
            // Admin_master ou usuário sem hospital_id vê todas as especialidades
            $especialidades = Especialidade::orderBy('nome')->get();
            return response()->json(['data' => $especialidades]);
        } catch (\Exception $e) {
            Log::error('Erro ao buscar especialidades: ' . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
                'file' => $e->getFile(),
                'line' => $e->getLine(),
            ]);
            
            return response()->json([
                'message' => 'Erro ao buscar especialidades',
                'error' => config('app.debug') ? $e->getMessage() : 'Erro interno do servidor',
                'data' => []
            ], 500);
        }
    }

    public function store(Request $request)
    {
        // Apenas admin_master pode criar especialidades
        $user = auth()->user();
        if (!$user || !$user->isAdminMaster()) {
            return response()->json(['message' => 'Unauthorized. Admin Master access required to create specialties.'], 403);
        }
        
        $validator = Validator::make($request->all(), [
            'nome' => 'required|string|max:255|unique:especialidades,nome',
            'descricao' => 'nullable|string',
            'ativa' => 'boolean',
            'capacidade_diaria' => 'nullable|integer|min:1|max:100',
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        $especialidade = Especialidade::create($request->all());

        return response()->json(['data' => $especialidade], 201);
    }

    public function show($id)
    {
        $especialidade = Especialidade::findOrFail($id);
        return response()->json(['data' => $especialidade]);
    }

    public function update(Request $request, $id)
    {
        // Apenas admin_master pode editar especialidades
        $user = auth()->user();
        if (!$user || !$user->isAdminMaster()) {
            return response()->json(['message' => 'Unauthorized. Admin Master access required to update specialties.'], 403);
        }
        $especialidade = Especialidade::findOrFail($id);

        $validator = Validator::make($request->all(), [
            'nome' => 'sometimes|required|string|max:255|unique:especialidades,nome,' . $id,
            'descricao' => 'nullable|string',
            'ativa' => 'boolean',
            'capacidade_diaria' => 'nullable|integer|min:1|max:100',
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        $especialidade->update($request->all());

        return response()->json(['data' => $especialidade]);
    }

    public function destroy($id)
    {
        // Apenas admin_master pode deletar especialidades
        $user = auth()->user();
        if (!$user || !$user->isAdminMaster()) {
            return response()->json(['message' => 'Unauthorized. Admin Master access required to delete specialties.'], 403);
        }
        $especialidade = Especialidade::findOrFail($id);
        $especialidade->delete();

        return response()->json(['message' => 'Especialidade removida com sucesso']);
    }
}

