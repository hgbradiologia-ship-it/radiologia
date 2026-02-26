<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\MedicoHorario;
use App\Models\Consulta;
use App\Models\Medico;
use App\Models\Especialidade;
use App\Models\VagaExtra;
use Illuminate\Http\Request;
use Carbon\Carbon;

class EspecialidadeDisponibilidadeController extends Controller
{
    public function disponibilidade(Request $request)
    {
        $request->validate([
            'especialidade' => 'required|string',
            'mes' => 'nullable|date', // Mês para buscar disponibilidade (formato Y-m)
            'hospital_id' => 'nullable|exists:hospitais,id', // Filtrar por hospital
        ]);

        $especialidadeNome = $request->especialidade;
        $mes = $request->mes ? Carbon::parse($request->mes) : Carbon::now();
        $inicioMes = $mes->copy()->startOfMonth();
        $fimMes = $mes->copy()->endOfMonth();

        // Buscar médicos da especialidade, filtrando por hospital se fornecido
        // Incluir médicos vinculados via tabela pivot médico_hospital
        // IMPORTANTE: Usar distinct() para evitar médicos duplicados quando vinculados a múltiplos hospitais
        $queryMedicos = Medico::where('especialidade', $especialidadeNome);
        
        if ($request->has('hospital_id') && $request->hospital_id) {
            $hospitalId = $request->hospital_id;
            $queryMedicos->where(function($q) use ($hospitalId) {
                // Médicos com hospital_id direto igual ao hospital
                $q->where('hospital_id', $hospitalId)
                  // OU médicos vinculados via tabela pivot médico_hospital
                  ->orWhereHas('hospitais', function($subQuery) use ($hospitalId) {
                      $subQuery->where('hospitais.id', $hospitalId)
                               ->where('medico_hospital.ativo', true);
                  });
            });
        }
        
        // Garantir que cada médico apareça apenas uma vez, mesmo que vinculado a múltiplos hospitais
        $medicos = $queryMedicos->distinct()->get();
        
        if ($medicos->isEmpty()) {
            return response()->json([
                'data' => [],
                'mes' => $mes->format('Y-m'),
                'medicos' => [],
                'hospital_id' => $request->hospital_id ?? null,
            ]);
        }

        $medicoIds = $medicos->pluck('id')->toArray();

        // Buscar horários disponíveis de todos os médicos da especialidade
        // Filtrar por hospital se fornecido - cada hospital tem sua própria agenda
        $horariosQuery = MedicoHorario::whereIn('medico_id', $medicoIds)
            ->whereBetween('data', [$inicioMes->format('Y-m-d'), $fimMes->format('Y-m-d')])
            ->where('disponivel', true);
        
        if ($request->has('hospital_id') && $request->hospital_id) {
            $horariosQuery->where('hospital_id', $request->hospital_id);
        }
        
        $horarios = $horariosQuery->orderBy('data')->get();

        // Buscar consultas já agendadas de todos os médicos da especialidade
        // Filtrar por hospital se fornecido
        $consultasQuery = Consulta::whereIn('medico_id', $medicoIds)
            ->whereBetween('data_consulta', [$inicioMes->format('Y-m-d'), $fimMes->format('Y-m-d')])
            ->whereIn('status', ['agendada', 'confirmada']);
        
        if ($request->has('hospital_id') && $request->hospital_id) {
            // Consultas podem estar em hospital_id ou hospital_destino_id
            $consultasQuery->where(function($q) use ($request) {
                $q->where('hospital_id', $request->hospital_id)
                  ->orWhere('hospital_destino_id', $request->hospital_id);
            });
        }
        
        $consultasAgendadas = $consultasQuery->get()
            ->groupBy(function($consulta) {
                return Carbon::parse($consulta->data_consulta)->format('Y-m-d');
            })
            ->map(function($group) {
                // Agrupar por médico_id para contar consultas por médico por dia
                return $group->groupBy('medico_id')->map(function($consultasMedico) {
                    return $consultasMedico->count();
                });
            });

        // Agrupar por data e contar médicos disponíveis e vagas
        // IMPORTANTE: Cada médico deve ser contado apenas UMA VEZ por dia, mesmo que tenha horários em múltiplos hospitais
        $disponibilidade = [];
        
        foreach ($horarios as $horario) {
            $data = Carbon::parse($horario->data)->format('Y-m-d');
            
            if (!isset($disponibilidade[$data])) {
                $disponibilidade[$data] = [
                    'data' => $data,
                    'medicos_disponiveis' => [], // Array de IDs únicos de médicos
                    'total_medicos' => 0,
                ];
            }

            // Adicionar médico à lista de disponíveis neste dia (evitar duplicatas)
            // Usar array de IDs para garantir que cada médico seja contado apenas uma vez
            if (!in_array($horario->medico_id, $disponibilidade[$data]['medicos_disponiveis'])) {
                $disponibilidade[$data]['medicos_disponiveis'][] = $horario->medico_id;
                $disponibilidade[$data]['total_medicos'] = count($disponibilidade[$data]['medicos_disponiveis']);
            }
        }
        
        // Contar consultas apenas dos médicos que trabalham em cada dia específico
        foreach ($disponibilidade as $data => &$info) {
            $consultasDoDia = $consultasAgendadas->get($data, collect());
            $totalConsultas = 0;
            
            // Somar consultas apenas dos médicos que trabalham neste dia
            foreach ($info['medicos_disponiveis'] as $medicoId) {
                $totalConsultas += $consultasDoDia->get($medicoId, 0);
            }
            
            $info['consultas_marcadas'] = $totalConsultas;
        }
        
        // Buscar a especialidade para obter a capacidade diária configurada
        $especialidade = Especialidade::where('nome', $especialidadeNome)->first();
        $capacidadePorMedico = $especialidade && $especialidade->capacidade_diaria 
            ? $especialidade->capacidade_diaria 
            : 10; // Valor padrão caso não encontre a especialidade ou não tenha capacidade configurada
        
        // Calcular total de vagas usando apenas os médicos que trabalham naquele dia específico
        foreach ($disponibilidade as $data => &$info) {
            // total_medicos já contém apenas os médicos que trabalham neste dia
            // consultas_marcadas já contém apenas as consultas dos médicos que trabalham neste dia
            $info['total_vagas'] = ($info['total_medicos'] * $capacidadePorMedico) - $info['consultas_marcadas'];
            
            // Adicionar vagas extras por especialidade para esta data
            $hospitalId = $request->hospital_id ?? null;
            $vagasExtrasEspecialidade = VagaExtra::buscarPorEspecialidade($especialidadeNome, $data, $hospitalId);
            $info['total_vagas'] += $vagasExtrasEspecialidade;
            $info['vagas_extras'] = $vagasExtrasEspecialidade; // Informação adicional
            
            // Adicionar vagas extras individuais por médico
            // IMPORTANTE: usar a variável antes de ser transformada em array de objetos
            $medicosIdsArray = $info['medicos_disponiveis']; // Array de IDs
            $vagasExtrasPorMedico = 0;
            foreach ($medicosIdsArray as $medicoId) {
                $vagasExtrasMedico = VagaExtra::buscarPorMedico($medicoId, $data, $hospitalId);
                $vagasExtrasPorMedico += $vagasExtrasMedico;
            }
            $info['total_vagas'] += $vagasExtrasPorMedico;
            if ($vagasExtrasPorMedico > 0) {
                $info['vagas_extras'] = ($info['vagas_extras'] ?? 0) + $vagasExtrasPorMedico;
            }
        }

        // Adicionar informações dos médicos disponíveis em cada dia
        foreach ($disponibilidade as $data => &$info) {
            $medicosDisponiveis = Medico::whereIn('id', $info['medicos_disponiveis'])->get();
            $info['medicos'] = $medicosDisponiveis->map(function($medico) {
                return [
                    'id' => $medico->id,
                    'nome' => $medico->nome,
                    'crm' => $medico->crm,
                ];
            })->toArray();
            // Também adicionar como medicos_disponiveis para compatibilidade
            $info['medicos_disponiveis'] = $info['medicos'];
            // total_vagas já inclui as vagas extras (foi somado no loop anterior)
            $info['vagas_disponiveis'] = max(0, $info['total_vagas']);
        }

        // Ordenar por data
        ksort($disponibilidade);

        return response()->json([
            'data' => array_values($disponibilidade),
            'mes' => $mes->format('Y-m'),
            'especialidade' => $especialidadeNome,
            'total_medicos' => $medicos->count(),
            'hospital_id' => $request->hospital_id ?? null,
        ]);
    }
}

