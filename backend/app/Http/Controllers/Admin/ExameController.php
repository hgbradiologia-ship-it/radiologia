<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreExameRequest;
use App\Http\Requests\UpdateExameRequest;
use App\Models\Exame;
use App\Services\ExameService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;

class ExameController extends Controller
{
    protected $exameService;

    public function __construct(ExameService $exameService)
    {
        $this->exameService = $exameService;
    }

    /**
     * Listar todos os exames
     */
    public function index()
    {
        try {
            $exames = Exame::orderBy('nome')->get();
            return $this->successResponse($exames, 'Exames recuperados com sucesso');
        } catch (\Exception $e) {
            Log::error('Erro ao listar exames', [
                'error' => $e->getMessage(),
                'trace' => $e->getTraceAsString(),
            ]);
            return $this->serverErrorResponse('Erro ao listar exames', $e);
        }
    }

    /**
     * Criar um novo exame
     */
    public function store(StoreExameRequest $request)
    {
        try {
            $exame = $this->exameService->criarExame($request->validated());
            return $this->successResponse($exame, 'Exame criado com sucesso', 201);
        } catch (\Exception $e) {
            Log::error('Erro ao criar exame', [
                'error' => $e->getMessage(),
                'data' => $request->all(),
            ]);
            return $this->errorResponse($e->getMessage(), 422);
        }
    }

    /**
     * Exibir um exame específico
     */
    public function show($id)
    {
        try {
            $exame = Exame::findOrFail($id);
            return $this->successResponse($exame, 'Exame recuperado com sucesso');
        } catch (\Illuminate\Database\Eloquent\ModelNotFoundException $e) {
            return $this->notFoundResponse('Exame não encontrado');
        } catch (\Exception $e) {
            Log::error('Erro ao buscar exame', [
                'exame_id' => $id,
                'error' => $e->getMessage(),
            ]);
            return $this->serverErrorResponse('Erro ao buscar exame', $e);
        }
    }

    /**
     * Atualizar um exame existente
     */
    public function update(UpdateExameRequest $request, $id)
    {
        try {
            $exame = Exame::findOrFail($id);
            $exame = $this->exameService->atualizarExame($exame, $request->validated());
            return $this->successResponse($exame, 'Exame atualizado com sucesso');
        } catch (\Illuminate\Database\Eloquent\ModelNotFoundException $e) {
            return $this->notFoundResponse('Exame não encontrado');
        } catch (\Exception $e) {
            Log::error('Erro ao atualizar exame', [
                'exame_id' => $id,
                'error' => $e->getMessage(),
                'data' => $request->all(),
            ]);
            return $this->errorResponse($e->getMessage(), 422);
        }
    }

    /**
     * Remover um exame
     */
    public function destroy($id)
    {
        try {
            $exame = Exame::findOrFail($id);
            $this->exameService->deletarExame($exame);
            return $this->successResponse(null, 'Exame removido com sucesso');
        } catch (\Illuminate\Database\Eloquent\ModelNotFoundException $e) {
            return $this->notFoundResponse('Exame não encontrado');
        } catch (\Exception $e) {
            Log::error('Erro ao remover exame', [
                'exame_id' => $id,
                'error' => $e->getMessage(),
            ]);
            return $this->errorResponse($e->getMessage(), 422);
        }
    }
}

