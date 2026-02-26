<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\ExameHospitalNivelValor;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class ExameHospitalNivelValorController extends Controller
{
    /**
     * Listar valores por nível de um exame específico
     */
    public function index(Request $request)
    {
        $exameId = $request->get('exame_id');
        
        if (!$exameId) {
            return response()->json(['data' => []]);
        }

        $valores = ExameHospitalNivelValor::where('exame_id', $exameId)
            ->with('nivelValor')
            ->orderBy('nivel')
            ->get();

        return response()->json(['data' => $valores]);
    }

    /**
     * Criar ou atualizar valor de exame por nível
     */
    public function store(Request $request)
    {
        // Apenas admin_master pode criar valores por nível
        $user = auth()->user();
        if (!$user || !$user->isAdminMaster()) {
            return response()->json(['message' => 'Unauthorized. Admin Master access required to create exam values by level.'], 403);
        }
        
        $validator = Validator::make($request->all(), [
            'exame_id' => 'required|exists:exames,id',
            'nivel' => 'required|string|max:1|exists:hospital_niveis_valores,nivel',
            'valor' => 'required|numeric|min:0',
            'ativo' => 'boolean',
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        // Buscar ou criar registro
        $valor = ExameHospitalNivelValor::updateOrCreate(
            [
                'exame_id' => $request->exame_id,
                'nivel' => $request->nivel,
            ],
            [
                'valor' => $request->valor,
                'ativo' => $request->has('ativo') ? $request->ativo : true,
            ]
        );

        $valor->load('nivelValor');

        return response()->json(['data' => $valor], 201);
    }

    /**
     * Atualizar valor de exame por nível
     */
    public function update(Request $request, $id)
    {
        // Apenas admin_master pode atualizar valores por nível
        $user = auth()->user();
        if (!$user || !$user->isAdminMaster()) {
            return response()->json(['message' => 'Unauthorized. Admin Master access required to update exam values by level.'], 403);
        }
        
        $valor = ExameHospitalNivelValor::findOrFail($id);

        $validator = Validator::make($request->all(), [
            'valor' => 'required|numeric|min:0',
            'ativo' => 'boolean',
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        $valor->update($request->only(['valor', 'ativo']));
        $valor->load('nivelValor');

        return response()->json(['data' => $valor]);
    }

    /**
     * Deletar valor de exame por nível
     */
    public function destroy($id)
    {
        // Apenas admin_master pode deletar valores por nível
        $user = auth()->user();
        if (!$user || !$user->isAdminMaster()) {
            return response()->json(['message' => 'Unauthorized. Admin Master access required to delete exam values by level.'], 403);
        }
        
        $valor = ExameHospitalNivelValor::findOrFail($id);
        $valor->delete();

        return response()->json(null, 204);
    }

    /**
     * Salvar múltiplos valores de uma vez
     */
    public function storeBulk(Request $request)
    {
        // Apenas admin_master pode salvar valores em massa
        $user = auth()->user();
        if (!$user || !$user->isAdminMaster()) {
            return response()->json(['message' => 'Unauthorized. Admin Master access required to bulk save exam values by level.'], 403);
        }
        
        $validator = Validator::make($request->all(), [
            'exame_id' => 'required|exists:exames,id',
            'valores' => 'required|array',
            'valores.*.nivel' => 'required|string|max:1|exists:hospital_niveis_valores,nivel',
            'valores.*.valor' => 'required|numeric|min:0',
            'valores.*.ativo' => 'boolean',
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        $exameId = $request->exame_id;
        $valores = [];

        foreach ($request->valores as $valorData) {
            $valor = ExameHospitalNivelValor::updateOrCreate(
                [
                    'exame_id' => $exameId,
                    'nivel' => $valorData['nivel'],
                ],
                [
                    'valor' => $valorData['valor'],
                    'ativo' => $valorData['ativo'] ?? true,
                ]
            );
            $valor->load('nivelValor');
            $valores[] = $valor;
        }

        return response()->json(['data' => $valores], 201);
    }
}
