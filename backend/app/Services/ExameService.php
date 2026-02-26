<?php

namespace App\Services;

use App\Models\Exame;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

class ExameService
{
    /**
     * Criar um novo exame
     *
     * @param array $data
     * @return Exame
     * @throws \Exception
     */
    public function criarExame(array $data): Exame
    {
        DB::beginTransaction();
        
        try {
            $exame = Exame::create($data);
            
            DB::commit();
            
            Log::info('Exame criado com sucesso', [
                'exame_id' => $exame->id,
                'nome' => $exame->nome,
                'codigo' => $exame->codigo,
            ]);
            
            return $exame;
            
        } catch (\Exception $e) {
            DB::rollBack();
            
            Log::error('Erro ao criar exame', [
                'error' => $e->getMessage(),
                'data' => $data,
                'trace' => $e->getTraceAsString(),
            ]);
            
            throw $e;
        }
    }

    /**
     * Atualizar um exame existente
     *
     * @param Exame $exame
     * @param array $data
     * @return Exame
     * @throws \Exception
     */
    public function atualizarExame(Exame $exame, array $data): Exame
    {
        DB::beginTransaction();
        
        try {
            $exame->update($data);
            
            DB::commit();
            
            Log::info('Exame atualizado com sucesso', [
                'exame_id' => $exame->id,
                'updated_fields' => array_keys($data),
            ]);
            
            return $exame->fresh();
            
        } catch (\Exception $e) {
            DB::rollBack();
            
            Log::error('Erro ao atualizar exame', [
                'exame_id' => $exame->id,
                'error' => $e->getMessage(),
                'data' => $data,
            ]);
            
            throw $e;
        }
    }

    /**
     * Verificar se o exame está em uso
     *
     * @param Exame $exame
     * @return bool
     */
    public function exameEstaEmUso(Exame $exame): bool
    {
        return $exame->solicitacoesExames()->exists();
    }

    /**
     * Deletar um exame
     *
     * @param Exame $exame
     * @return void
     * @throws \Exception
     */
    public function deletarExame(Exame $exame): void
    {
        if ($this->exameEstaEmUso($exame)) {
            throw new \Exception('Não é possível remover este exame pois ele está sendo usado em solicitações de exames.');
        }
        
        DB::beginTransaction();
        
        try {
            $exameId = $exame->id;
            $exame->delete();
            
            DB::commit();
            
            Log::info('Exame removido com sucesso', [
                'exame_id' => $exameId,
            ]);
            
        } catch (\Exception $e) {
            DB::rollBack();
            
            Log::error('Erro ao remover exame', [
                'exame_id' => $exame->id,
                'error' => $e->getMessage(),
            ]);
            
            throw $e;
        }
    }
}
