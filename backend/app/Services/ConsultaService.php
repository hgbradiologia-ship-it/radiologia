<?php

namespace App\Services;

use App\Models\Consulta;
use App\Models\MedicoHorario;
use App\Models\SalaConsulta;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Carbon\Carbon;

class ConsultaService
{
    /**
     * Criar uma nova consulta
     *
     * @param array $data
     * @return Consulta
     * @throws \Exception
     */
    public function criarConsulta(array $data): Consulta
    {
        DB::beginTransaction();
        
        try {
            // Validar disponibilidade do médico e sala
            $this->validarDisponibilidade($data);
            
            // Atribuir sala automaticamente se não fornecida
            if (empty($data['sala_id']) && !empty($data['data_consulta']) && !empty($data['hora_consulta'])) {
                $data['sala_id'] = $this->atribuirSala($data);
            }
            
            // Criar consulta
            $consulta = Consulta::create($data);
            
            DB::commit();
            
            Log::info('Consulta criada com sucesso', [
                'consulta_id' => $consulta->id,
                'paciente_id' => $consulta->paciente_id,
                'medico_id' => $consulta->medico_id,
            ]);
            
            return $consulta->fresh(['paciente', 'medico', 'hospital', 'sala']);
            
        } catch (\Exception $e) {
            DB::rollBack();
            
            Log::error('Erro ao criar consulta', [
                'error' => $e->getMessage(),
                'data' => $data,
            ]);
            
            throw $e;
        }
    }

    /**
     * Atualizar uma consulta existente
     *
     * @param Consulta $consulta
     * @param array $data
     * @return Consulta
     * @throws \Exception
     */
    public function atualizarConsulta(Consulta $consulta, array $data): Consulta
    {
        DB::beginTransaction();
        
        try {
            // Validar disponibilidade se data/hora mudaram
            if (isset($data['data_consulta']) || isset($data['hora_consulta']) || isset($data['medico_id'])) {
                $consultaData = array_merge($consulta->toArray(), $data);
                $this->validarDisponibilidade($consultaData, $consulta->id);
            }
            
            // Atualizar consulta
            $consulta->update($data);
            
            DB::commit();
            
            Log::info('Consulta atualizada com sucesso', [
                'consulta_id' => $consulta->id,
                'updated_fields' => array_keys($data),
            ]);
            
            return $consulta->fresh(['paciente', 'medico', 'hospital', 'sala']);
            
        } catch (\Exception $e) {
            DB::rollBack();
            
            Log::error('Erro ao atualizar consulta', [
                'consulta_id' => $consulta->id,
                'error' => $e->getMessage(),
                'data' => $data,
            ]);
            
            throw $e;
        }
    }

    /**
     * Validar disponibilidade do médico e sala
     *
     * @param array $data
     * @param int|null $excludeConsultaId
     * @return void
     * @throws \Exception
     */
    protected function validarDisponibilidade(array $data, ?int $excludeConsultaId = null): void
    {
        if (empty($data['data_consulta']) || empty($data['hora_consulta']) || empty($data['medico_id'])) {
            return; // Validação básica, não pode validar disponibilidade sem dados completos
        }
        
        $dataConsulta = Carbon::parse($data['data_consulta']);
        $horaConsulta = $data['hora_consulta'];
        $medicoId = $data['medico_id'];
        
        // Verificar se o médico tem horário disponível
        $horarioDisponivel = MedicoHorario::where('medico_id', $medicoId)
            ->where('data', $dataConsulta->format('Y-m-d'))
            ->where('hora', $horaConsulta)
            ->where('disponivel', true)
            ->exists();
        
        if (!$horarioDisponivel) {
            throw new \Exception('O médico não possui horário disponível para esta data e hora.');
        }
        
        // Verificar se já existe consulta no mesmo horário (exceto a atual)
        $consultaExistente = Consulta::where('medico_id', $medicoId)
            ->where('data_consulta', $dataConsulta->format('Y-m-d'))
            ->where('hora_consulta', $horaConsulta)
            ->whereIn('status', ['agendada', 'confirmada']);
        
        if ($excludeConsultaId) {
            $consultaExistente->where('id', '!=', $excludeConsultaId);
        }
        
        if ($consultaExistente->exists()) {
            throw new \Exception('Já existe uma consulta agendada para este médico neste horário.');
        }
    }

    /**
     * Atribuir sala automaticamente baseada na disponibilidade
     *
     * @param array $data
     * @return int|null
     */
    protected function atribuirSala(array $data): ?int
    {
        if (empty($data['hospital_id']) || empty($data['data_consulta']) || empty($data['hora_consulta'])) {
            return null;
        }
        
        // Buscar salas disponíveis do hospital
        $salasDisponiveis = SalaConsulta::where('hospital_id', $data['hospital_id'])
            ->where('ativa', true)
            ->get();
        
        if ($salasDisponiveis->isEmpty()) {
            return null;
        }
        
        $dataConsulta = Carbon::parse($data['data_consulta']);
        $horaConsulta = $data['hora_consulta'];
        
        // Verificar qual sala está livre neste horário
        foreach ($salasDisponiveis as $sala) {
            $consultaNaSala = Consulta::where('sala_id', $sala->id)
                ->where('data_consulta', $dataConsulta->format('Y-m-d'))
                ->where('hora_consulta', $horaConsulta)
                ->whereIn('status', ['agendada', 'confirmada'])
                ->exists();
            
            if (!$consultaNaSala) {
                return $sala->id;
            }
        }
        
        // Se nenhuma sala estiver livre, retornar null
        return null;
    }

    /**
     * Cancelar consultas agendadas com data passada
     *
     * @return int
     */
    public function cancelarConsultasVencidas(): int
    {
        $hoje = Carbon::today();
        
        $canceladas = Consulta::where('status', 'agendada')
            ->whereDate('data_consulta', '<', $hoje)
            ->update(['status' => 'cancelada']);
        
        if ($canceladas > 0) {
            Log::info('Consultas vencidas canceladas automaticamente', [
                'quantidade' => $canceladas,
            ]);
        }
        
        return $canceladas;
    }
}
