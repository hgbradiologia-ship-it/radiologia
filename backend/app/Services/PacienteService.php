<?php

namespace App\Services;

use App\Models\Paciente;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

class PacienteService
{
    /**
     * Criar um novo paciente
     *
     * @param array $data
     * @return Paciente
     * @throws \Exception
     */
    public function criarPaciente(array $data): Paciente
    {
        DB::beginTransaction();
        
        try {
            // Verificar se já existe paciente com mesmo NIF (apenas se NIF for fornecido)
            if (!empty($data['nif'])) {
                $pacienteExistente = Paciente::where('nif', $data['nif'])->first();
                
                if ($pacienteExistente) {
                    throw new \Exception('Já existe um paciente cadastrado com este NIF.');
                }
            }
            
            // Gerar numero_paciente automaticamente (formato: PA00000001, PA00000002, ...)
            $ultimoNumero = DB::table('pacientes')
                ->whereNotNull('numero_paciente')
                ->where('numero_paciente', 'like', 'PA%')
                ->orderByRaw('CAST(SUBSTRING(numero_paciente, 3) AS UNSIGNED) DESC')
                ->value('numero_paciente');
            
            $sequencial = 1;
            if ($ultimoNumero) {
                $sequencial = (int) substr($ultimoNumero, 2) + 1;
            }
            
            $numeroPaciente = 'PA' . str_pad($sequencial, 8, '0', STR_PAD_LEFT);
            
            // Verificar se o número já existe (caso raro)
            while (Paciente::where('numero_paciente', $numeroPaciente)->exists()) {
                $sequencial++;
                $numeroPaciente = 'PA' . str_pad($sequencial, 8, '0', STR_PAD_LEFT);
            }
            
            // Adicionar numero_paciente aos dados
            $data['numero_paciente'] = $numeroPaciente;
            
            $paciente = Paciente::create($data);
            
            DB::commit();
            
            Log::info('Paciente criado com sucesso', [
                'paciente_id' => $paciente->id,
                'nome' => $paciente->nome,
                'nif' => $paciente->nif,
            ]);
            
            return $paciente;
            
        } catch (\Illuminate\Database\QueryException $e) {
            DB::rollBack();
            
            Log::error('Erro de banco de dados ao criar paciente', [
                'error' => $e->getMessage(),
                'sql_state' => $e->errorInfo[0] ?? null,
                'error_code' => $e->errorInfo[1] ?? null,
                'data' => $data,
            ]);
            
            // Verificar se é erro de chave duplicada (NIF já existe)
            if ($e->errorInfo[0] === '23000') {
                throw new \Exception('Já existe um paciente cadastrado com este NIF.');
            }
            
            throw new \Exception('Erro ao salvar os dados do paciente. Tente novamente.');
        } catch (\Exception $e) {
            DB::rollBack();
            
            Log::error('Erro ao criar paciente', [
                'error' => $e->getMessage(),
                'data' => $data,
                'trace' => $e->getTraceAsString(),
            ]);
            
            throw $e;
        }
    }

    /**
     * Atualizar um paciente existente
     *
     * @param Paciente $paciente
     * @param array $data
     * @return Paciente
     * @throws \Exception
     */
    public function atualizarPaciente(Paciente $paciente, array $data): Paciente
    {
        DB::beginTransaction();
        
        try {
            // Verificar se está tentando alterar NIF para um que já existe
            if (isset($data['nif']) && $data['nif'] !== $paciente->nif) {
                $pacienteExistente = Paciente::where('nif', $data['nif'])
                    ->where('id', '!=', $paciente->id)
                    ->first();
                
                if ($pacienteExistente) {
                    throw new \Exception('Já existe outro paciente cadastrado com este NIF.');
                }
            }
            
            $paciente->update($data);
            
            DB::commit();
            
            Log::info('Paciente atualizado com sucesso', [
                'paciente_id' => $paciente->id,
                'updated_fields' => array_keys($data),
            ]);
            
            return $paciente->fresh();
            
        } catch (\Exception $e) {
            DB::rollBack();
            
            Log::error('Erro ao atualizar paciente', [
                'paciente_id' => $paciente->id,
                'error' => $e->getMessage(),
                'data' => $data,
            ]);
            
            throw $e;
        }
    }

    /**
     * Verificar se o paciente tem consultas ou exames associados
     *
     * @param Paciente $paciente
     * @return bool
     */
    public function pacienteTemRegistros(Paciente $paciente): bool
    {
        return $paciente->consultas()->exists() || 
               $paciente->solicitacoesExames()->exists() ||
               $paciente->atendimentos()->exists();
    }

    /**
     * Deletar um paciente
     *
     * @param Paciente $paciente
     * @return void
     * @throws \Exception
     */
    public function deletarPaciente(Paciente $paciente): void
    {
        // Apenas admin_master pode deletar pacientes
        // E apenas se não tiver registros associados (essa verificação deve ser feita no controller)
        
        DB::beginTransaction();
        
        try {
            $pacienteId = $paciente->id;
            $pacienteNome = $paciente->nome;
            $paciente->delete();
            
            DB::commit();
            
            Log::info('Paciente removido com sucesso', [
                'paciente_id' => $pacienteId,
                'nome' => $pacienteNome,
            ]);
            
        } catch (\Exception $e) {
            DB::rollBack();
            
            Log::error('Erro ao remover paciente', [
                'paciente_id' => $paciente->id,
                'error' => $e->getMessage(),
            ]);
            
            throw $e;
        }
    }
}
