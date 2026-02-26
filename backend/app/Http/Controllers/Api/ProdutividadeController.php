<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Consulta;
use App\Models\Atendimento;
use App\Models\Medico;
use App\Models\Enfermeiro;
use App\Models\Hospital;
use App\Traits\PreparaDadosPdf;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Carbon\Carbon;

class ProdutividadeController extends Controller
{
    use PreparaDadosPdf;

    /**
     * Produtividade de Médicos
     */
    public function medicos(Request $request)
    {
        try {
            $user = auth()->user();
            
            // Período
            $dataInicio = $request->has('data_inicio') 
                ? Carbon::parse($request->data_inicio)->startOfDay()
                : Carbon::now()->subMonths($request->get('meses', 1))->startOfDay();
            
            $dataFim = $request->has('data_fim')
                ? Carbon::parse($request->data_fim)->endOfDay()
                : Carbon::now()->endOfDay();

            // Filtros
            $hospitalId = $request->get('hospital_id');
            $especialidade = $request->get('especialidade');
            $medicoId = $request->get('medico_id');

            // Query base
            $query = Consulta::whereBetween('data_consulta', [$dataInicio, $dataFim])
                ->where('status', 'realizada')
                ->with([
                    'medico:id,nome,crm,especialidade,hospital_id',
                    'medico.hospital:id,nome,tipo',
                    'paciente:id,nome',
                    'hospital:id,nome,tipo'
                ]);

            // Aplicar filtros de permissão
            if ($user && !$user->isAdminMaster()) {
                if ($user->hospital_id) {
                    $query->where(function($q) use ($user) {
                        $q->where('hospital_id', $user->hospital_id)
                          ->orWhere('hospital_destino_id', $user->hospital_id);
                    });
                }
            }

            // Filtros opcionais
            if ($hospitalId) {
                $query->where(function($q) use ($hospitalId) {
                    $q->where('hospital_id', $hospitalId)
                      ->orWhere('hospital_destino_id', $hospitalId);
                });
            }

            if ($medicoId) {
                $query->where('medico_id', $medicoId);
            }

            $consultas = $query->get();

            // Debug: verificar se há consultas
            \Log::info('Produtividade Médicos - Total de consultas encontradas: ' . $consultas->count());
            \Log::info('Produtividade Médicos - Período: ' . $dataInicio->format('Y-m-d') . ' a ' . $dataFim->format('Y-m-d'));
            \Log::info('Produtividade Médicos - User ID: ' . ($user ? $user->id : 'null') . ', Role: ' . ($user ? $user->role : 'null') . ', Hospital ID: ' . ($user ? $user->hospital_id : 'null'));
            
            if ($consultas->count() === 0) {
                \Log::warning('Produtividade Médicos - Nenhuma consulta encontrada. Verificando consultas no banco...');
                $totalConsultasBanco = Consulta::where('status', 'realizada')->count();
                $consultasNoPeriodo = Consulta::whereBetween('data_consulta', [$dataInicio, $dataFim])
                    ->where('status', 'realizada')
                    ->count();
                \Log::info('Produtividade Médicos - Total consultas realizadas no banco: ' . $totalConsultasBanco);
                \Log::info('Produtividade Médicos - Consultas realizadas no período: ' . $consultasNoPeriodo);
            }

            // Agrupar por médico
            $produtividade = $consultas->groupBy('medico_id')->map(function($group, $medicoId) use ($dataInicio, $dataFim) {
                $consulta = $group->first();
                $medico = $consulta->medico;
                
                if (!$medico) {
                    \Log::warning('Produtividade Médicos - Médico não encontrado para consulta ID: ' . $consulta->id . ', medico_id: ' . $medicoId);
                    // Buscar médico diretamente se não foi carregado
                    $medico = \App\Models\Medico::find($medicoId);
                    if (!$medico) {
                        return null;
                    }
                }

                $totalConsultas = $group->count();
                $diasUteis = $dataInicio->diffInDays($dataFim) + 1;
                $meses = max(1, $dataInicio->diffInMonths($dataFim) + 1);

                // Calcular tempo médio de consulta (se houver dados de início/fim)
                $consultasComTempo = $group->filter(function($consulta) {
                    return $consulta->inicio_consulta_online && $consulta->fim_consulta_online;
                });

                $tempoMedio = 0;
                if ($consultasComTempo->count() > 0) {
                    $tempos = $consultasComTempo->map(function($consulta) {
                        $inicio = Carbon::parse($consulta->inicio_consulta_online);
                        $fim = Carbon::parse($consulta->fim_consulta_online);
                        return $inicio->diffInMinutes($fim);
                    });
                    $tempoMedio = round($tempos->avg(), 1);
                }

                // Pacientes únicos
                $pacientesUnicos = $group->pluck('paciente_id')->unique()->count();

                // Consultas por tipo
                $consultasPorTipo = $group->groupBy('tipo_consulta')->map->count();

                // Consultas online vs presencial
                $consultasOnline = $group->where('consulta_online', true)->count();
                $consultasPresencial = $group->where('consulta_online', false)->count();

                // Distribuição por dia da semana
                $porDiaSemana = $group->groupBy(function($consulta) {
                    return Carbon::parse($consulta->data_consulta)->dayName;
                })->map->count();

                return [
                    'medico_id' => $medicoId,
                    'medico_nome' => $medico->nome,
                    'crm' => $medico->crm,
                    'especialidade' => $medico->especialidade,
                    'hospital_id' => $medico->hospital_id,
                    'hospital_nome' => $medico->relationLoaded('hospital') && $medico->hospital ? $medico->hospital->nome : ($medico->hospital_id ? (\App\Models\Hospital::find($medico->hospital_id)->nome ?? null) : null),
                    'total_consultas' => $totalConsultas,
                    'consultas_por_mes' => round($totalConsultas / $meses, 1),
                    'consultas_por_dia' => round($totalConsultas / max(1, $diasUteis), 2),
                    'pacientes_unicos' => $pacientesUnicos,
                    'pacientes_por_consulta' => round($pacientesUnicos / max(1, $totalConsultas), 2),
                    'tempo_medio_consulta' => $tempoMedio,
                    'consultas_online' => $consultasOnline,
                    'consultas_presencial' => $consultasPresencial,
                    'percentual_online' => $totalConsultas > 0 ? round(($consultasOnline / $totalConsultas) * 100, 1) : 0,
                    'consultas_por_tipo' => $consultasPorTipo,
                    'distribuicao_dia_semana' => $porDiaSemana,
                    'primeira_consulta' => $group->min('data_consulta'),
                    'ultima_consulta' => $group->max('data_consulta'),
                ];
            })->filter()->sortByDesc('total_consultas')->values();

            // Estatísticas gerais
            $totalConsultas = $consultas->count();
            $totalMedicos = $produtividade->count();
            $totalPacientesUnicos = $consultas->pluck('paciente_id')->unique()->count();

            // Filtrar por especialidade se fornecido
            if ($especialidade) {
                $produtividade = $produtividade->filter(function($item) use ($especialidade) {
                    return $item['especialidade'] && strtolower($item['especialidade']) === strtolower($especialidade);
                })->values();
            }
            
            // Log final para debug
            \Log::info('Produtividade Médicos - Resultado final', [
                'total_produtividade' => $produtividade->count(),
                'total_consultas' => $totalConsultas,
                'total_medicos' => $totalMedicos,
                'periodo' => $dataInicio->format('Y-m-d') . ' a ' . $dataFim->format('Y-m-d'),
            ]);

            return response()->json([
                'periodo' => [
                    'data_inicio' => $dataInicio->format('Y-m-d'),
                    'data_fim' => $dataFim->format('Y-m-d'),
                    'dias' => $diasUteis ?? $dataInicio->diffInDays($dataFim) + 1,
                    'meses' => $meses ?? max(1, $dataInicio->diffInMonths($dataFim) + 1),
                ],
                'filtros' => [
                    'hospital_id' => $hospitalId,
                    'especialidade' => $especialidade,
                    'medico_id' => $medicoId,
                ],
                'produtividade' => $produtividade,
                'estatisticas' => [
                    'total_consultas' => $totalConsultas,
                    'total_medicos' => $totalMedicos,
                    'total_pacientes_unicos' => $totalPacientesUnicos,
                    'media_consultas_por_medico' => $totalMedicos > 0 ? round($totalConsultas / $totalMedicos, 1) : 0,
                    'media_pacientes_por_medico' => $totalMedicos > 0 ? round($totalPacientesUnicos / $totalMedicos, 1) : 0,
                    'medico_mais_produtivo' => $produtividade->first(),
                    'top_10_medicos' => $produtividade->take(10),
                ],
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'message' => 'Erro ao calcular produtividade de médicos',
                'error' => config('app.debug') ? $e->getMessage() : 'Erro interno do servidor'
            ], 500);
        }
    }

    /**
     * Produtividade de Enfermeiros
     */
    public function enfermeiros(Request $request)
    {
        try {
            $user = auth()->user();
            
            // Período
            $dataInicio = $request->has('data_inicio') 
                ? Carbon::parse($request->data_inicio)->startOfDay()
                : Carbon::now()->subMonths($request->get('meses', 1))->startOfDay();
            
            $dataFim = $request->has('data_fim')
                ? Carbon::parse($request->data_fim)->endOfDay()
                : Carbon::now()->endOfDay();

            // Filtros
            $hospitalId = $request->get('hospital_id');
            $especialidade = $request->get('especialidade');
            $enfermeiroId = $request->get('enfermeiro_id');

            // Query base
            $query = Atendimento::whereBetween('data_atendimento', [$dataInicio, $dataFim])
                ->where('status', 'finalizado')
                ->with([
                    'enfermeiro:id,nome,registro,especialidade,hospital_id',
                    'enfermeiro.hospital:id,nome,tipo',
                    'paciente:id,nome',
                    'hospital:id,nome,tipo'
                ]);

            // Aplicar filtros de permissão
            if ($user && !$user->isAdminMaster()) {
                if ($user->hospital_id) {
                    $query->where('hospital_id', $user->hospital_id);
                }
            }

            // Filtros opcionais
            if ($hospitalId) {
                $query->where('hospital_id', $hospitalId);
            }

            if ($enfermeiroId) {
                $query->where('enfermeiro_id', $enfermeiroId);
            }

            $atendimentos = $query->get();

            // Debug: verificar se há atendimentos
            \Log::info('Produtividade Enfermeiros - Total de atendimentos encontrados: ' . $atendimentos->count());
            \Log::info('Produtividade Enfermeiros - Período: ' . $dataInicio->format('Y-m-d') . ' a ' . $dataFim->format('Y-m-d'));

            // Agrupar por enfermeiro
            $produtividade = $atendimentos->groupBy('enfermeiro_id')->map(function($group, $enfermeiroId) use ($dataInicio, $dataFim) {
                $atendimento = $group->first();
                $enfermeiro = $atendimento->enfermeiro;
                
                if (!$enfermeiro) {
                    \Log::warning('Produtividade Enfermeiros - Enfermeiro não encontrado para atendimento ID: ' . $atendimento->id . ', enfermeiro_id: ' . $enfermeiroId);
                    // Buscar enfermeiro diretamente se não foi carregado
                    $enfermeiro = \App\Models\Enfermeiro::find($enfermeiroId);
                    if (!$enfermeiro) {
                        return null;
                    }
                }

                $totalAtendimentos = $group->count();
                $diasUteis = $dataInicio->diffInDays($dataFim) + 1;
                $meses = max(1, $dataInicio->diffInMonths($dataFim) + 1);

                // Pacientes únicos
                $pacientesUnicos = $group->pluck('paciente_id')->unique()->count();

                // Atendimentos por tipo
                $atendimentosPorTipo = $group->groupBy('tipo_atendimento')->map->count();

                // Procedimentos realizados
                $totalProcedimentos = $group->filter(function($atendimento) {
                    return !empty($atendimento->procedimentos);
                })->count();

                // Distribuição por dia da semana
                $porDiaSemana = $group->groupBy(function($atendimento) {
                    return Carbon::parse($atendimento->data_atendimento)->dayName;
                })->map->count();

                return [
                    'enfermeiro_id' => $enfermeiroId,
                    'enfermeiro_nome' => $enfermeiro->nome,
                    'registro' => $enfermeiro->registro,
                    'especialidade' => $enfermeiro->especialidade,
                    'hospital_id' => $enfermeiro->hospital_id,
                    'hospital_nome' => $enfermeiro->relationLoaded('hospital') && $enfermeiro->hospital ? $enfermeiro->hospital->nome : ($enfermeiro->hospital_id ? (\App\Models\Hospital::find($enfermeiro->hospital_id)->nome ?? null) : null),
                    'total_atendimentos' => $totalAtendimentos,
                    'atendimentos_por_mes' => round($totalAtendimentos / $meses, 1),
                    'atendimentos_por_dia' => round($totalAtendimentos / max(1, $diasUteis), 2),
                    'pacientes_unicos' => $pacientesUnicos,
                    'pacientes_por_atendimento' => round($pacientesUnicos / max(1, $totalAtendimentos), 2),
                    'total_procedimentos' => $totalProcedimentos,
                    'percentual_com_procedimentos' => $totalAtendimentos > 0 ? round(($totalProcedimentos / $totalAtendimentos) * 100, 1) : 0,
                    'atendimentos_por_tipo' => $atendimentosPorTipo,
                    'distribuicao_dia_semana' => $porDiaSemana,
                    'primeiro_atendimento' => $group->min('data_atendimento'),
                    'ultimo_atendimento' => $group->max('data_atendimento'),
                ];
            })->filter()->sortByDesc('total_atendimentos')->values();

            // Estatísticas gerais
            $totalAtendimentos = $atendimentos->count();
            $totalEnfermeiros = $produtividade->count();
            $totalPacientesUnicos = $atendimentos->pluck('paciente_id')->unique()->count();

            // Filtrar por especialidade se fornecido
            if ($especialidade) {
                $produtividade = $produtividade->filter(function($item) use ($especialidade) {
                    return strtolower($item['especialidade']) === strtolower($especialidade);
                })->values();
            }

            return response()->json([
                'periodo' => [
                    'data_inicio' => $dataInicio->format('Y-m-d'),
                    'data_fim' => $dataFim->format('Y-m-d'),
                    'dias' => $diasUteis ?? $dataInicio->diffInDays($dataFim) + 1,
                    'meses' => $meses ?? max(1, $dataInicio->diffInMonths($dataFim) + 1),
                ],
                'filtros' => [
                    'hospital_id' => $hospitalId,
                    'especialidade' => $especialidade,
                    'enfermeiro_id' => $enfermeiroId,
                ],
                'produtividade' => $produtividade,
                'estatisticas' => [
                    'total_atendimentos' => $totalAtendimentos,
                    'total_enfermeiros' => $totalEnfermeiros,
                    'total_pacientes_unicos' => $totalPacientesUnicos,
                    'media_atendimentos_por_enfermeiro' => $totalEnfermeiros > 0 ? round($totalAtendimentos / $totalEnfermeiros, 1) : 0,
                    'media_pacientes_por_enfermeiro' => $totalEnfermeiros > 0 ? round($totalPacientesUnicos / $totalEnfermeiros, 1) : 0,
                    'enfermeiro_mais_produtivo' => $produtividade->first(),
                    'top_10_enfermeiros' => $produtividade->take(10),
                ],
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'message' => 'Erro ao calcular produtividade de enfermeiros',
                'error' => config('app.debug') ? $e->getMessage() : 'Erro interno do servidor'
            ], 500);
        }
    }

    /**
     * Produtividade Comparativa (Médicos vs Enfermeiros)
     */
    public function comparativa(Request $request)
    {
        try {
            $user = auth()->user();
            
            // Período
            $dataInicio = $request->has('data_inicio') 
                ? Carbon::parse($request->data_inicio)->startOfDay()
                : Carbon::now()->subMonths($request->get('meses', 1))->startOfDay();
            
            $dataFim = $request->has('data_fim')
                ? Carbon::parse($request->data_fim)->endOfDay()
                : Carbon::now()->endOfDay();

            $hospitalId = $request->get('hospital_id');

            // Buscar dados de médicos
            $medicosRequest = new Request([
                'data_inicio' => $dataInicio->format('Y-m-d'),
                'data_fim' => $dataFim->format('Y-m-d'),
                'hospital_id' => $hospitalId,
            ]);
            $medicosResponse = $this->medicos($medicosRequest);
            $medicosData = json_decode($medicosResponse->getContent(), true);

            // Buscar dados de enfermeiros
            $enfermeirosRequest = new Request([
                'data_inicio' => $dataInicio->format('Y-m-d'),
                'data_fim' => $dataFim->format('Y-m-d'),
                'hospital_id' => $hospitalId,
            ]);
            $enfermeirosResponse = $this->enfermeiros($enfermeirosRequest);
            $enfermeirosData = json_decode($enfermeirosResponse->getContent(), true);

            return response()->json([
                'periodo' => [
                    'data_inicio' => $dataInicio->format('Y-m-d'),
                    'data_fim' => $dataFim->format('Y-m-d'),
                ],
                'medicos' => [
                    'total_profissionais' => $medicosData['estatisticas']['total_medicos'] ?? 0,
                    'total_atividades' => $medicosData['estatisticas']['total_consultas'] ?? 0,
                    'media_por_profissional' => $medicosData['estatisticas']['media_consultas_por_medico'] ?? 0,
                ],
                'enfermeiros' => [
                    'total_profissionais' => $enfermeirosData['estatisticas']['total_enfermeiros'] ?? 0,
                    'total_atividades' => $enfermeirosData['estatisticas']['total_atendimentos'] ?? 0,
                    'media_por_profissional' => $enfermeirosData['estatisticas']['media_atendimentos_por_enfermeiro'] ?? 0,
                ],
                'comparacao' => [
                    'total_profissionais' => ($medicosData['estatisticas']['total_medicos'] ?? 0) + ($enfermeirosData['estatisticas']['total_enfermeiros'] ?? 0),
                    'total_atividades' => ($medicosData['estatisticas']['total_consultas'] ?? 0) + ($enfermeirosData['estatisticas']['total_atendimentos'] ?? 0),
                    'razao_medicos_enfermeiros' => ($enfermeirosData['estatisticas']['total_enfermeiros'] ?? 0) > 0 
                        ? round(($medicosData['estatisticas']['total_medicos'] ?? 0) / ($enfermeirosData['estatisticas']['total_enfermeiros'] ?? 0), 2)
                        : 0,
                ],
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'message' => 'Erro ao calcular produtividade comparativa',
                'error' => config('app.debug') ? $e->getMessage() : 'Erro interno do servidor'
            ], 500);
        }
    }

    /**
     * Dashboard de Produtividade
     */
    public function dashboard(Request $request)
    {
        try {
            $user = auth()->user();
            
            // Período padrão: últimos 30 dias
            $dataInicio = $request->has('data_inicio') 
                ? Carbon::parse($request->data_inicio)->startOfDay()
                : Carbon::now()->subDays(30)->startOfDay();
            
            $dataFim = $request->has('data_fim')
                ? Carbon::parse($request->data_fim)->endOfDay()
                : Carbon::now()->endOfDay();

            $hospitalId = $request->get('hospital_id');

            // Consultas realizadas
            $queryConsultas = Consulta::whereBetween('data_consulta', [$dataInicio, $dataFim])
                ->where('status', 'realizada');
            
            if ($hospitalId) {
                $queryConsultas->where(function($q) use ($hospitalId) {
                    $q->where('hospital_id', $hospitalId)
                      ->orWhere('hospital_destino_id', $hospitalId);
                });
            } elseif ($user && !$user->isAdminMaster() && $user->hospital_id) {
                $queryConsultas->where(function($q) use ($user) {
                    $q->where('hospital_id', $user->hospital_id)
                      ->orWhere('hospital_destino_id', $user->hospital_id);
                });
            }

            $totalConsultas = $queryConsultas->count();
            $consultasPorDia = Consulta::whereBetween('data_consulta', [$dataInicio, $dataFim])
                ->where('status', 'realizada')
                ->when($hospitalId, function($q) use ($hospitalId) {
                    $q->where(function($query) use ($hospitalId) {
                        $query->where('hospital_id', $hospitalId)
                              ->orWhere('hospital_destino_id', $hospitalId);
                    });
                })
                ->when(!$hospitalId && $user && !$user->isAdminMaster() && $user->hospital_id, function($q) use ($user) {
                    $q->where(function($query) use ($user) {
                        $query->where('hospital_id', $user->hospital_id)
                              ->orWhere('hospital_destino_id', $user->hospital_id);
                    });
                })
                ->selectRaw('DATE(data_consulta) as data, COUNT(*) as total')
                ->groupBy('data')
                ->orderBy('data')
                ->get();

            // Atendimentos realizados
            $queryAtendimentos = Atendimento::whereBetween('data_atendimento', [$dataInicio, $dataFim])
                ->where('status', 'finalizado');
            
            if ($hospitalId) {
                $queryAtendimentos->where('hospital_id', $hospitalId);
            } elseif ($user && !$user->isAdminMaster() && $user->hospital_id) {
                $queryAtendimentos->where('hospital_id', $user->hospital_id);
            }

            $totalAtendimentos = $queryAtendimentos->count();
            $atendimentosPorDia = Atendimento::whereBetween('data_atendimento', [$dataInicio, $dataFim])
                ->where('status', 'finalizado')
                ->when($hospitalId, function($q) use ($hospitalId) {
                    $q->where('hospital_id', $hospitalId);
                })
                ->when(!$hospitalId && $user && !$user->isAdminMaster() && $user->hospital_id, function($q) use ($user) {
                    $q->where('hospital_id', $user->hospital_id);
                })
                ->selectRaw('DATE(data_atendimento) as data, COUNT(*) as total')
                ->groupBy('data')
                ->orderBy('data')
                ->get();

            // Top 5 médicos
            $topMedicosQuery = Consulta::whereBetween('data_consulta', [$dataInicio, $dataFim])
                ->where('status', 'realizada');
            
            if ($hospitalId) {
                $topMedicosQuery->where(function($q) use ($hospitalId) {
                    $q->where('hospital_id', $hospitalId)
                      ->orWhere('hospital_destino_id', $hospitalId);
                });
            } elseif ($user && !$user->isAdminMaster() && $user->hospital_id) {
                $topMedicosQuery->where(function($q) use ($user) {
                    $q->where('hospital_id', $user->hospital_id)
                      ->orWhere('hospital_destino_id', $user->hospital_id);
                });
            }

            $topMedicos = $topMedicosQuery
                ->selectRaw('medico_id, COUNT(*) as total')
                ->groupBy('medico_id')
                ->orderByDesc('total')
                ->limit(5)
                ->with('medico:id,nome,especialidade')
                ->get()
                ->map(function($item) {
                    return [
                        'medico_id' => $item->medico_id,
                        'medico_nome' => $item->medico->nome ?? 'N/A',
                        'especialidade' => $item->medico->especialidade ?? null,
                        'total_consultas' => (int)$item->total,
                    ];
                });

            // Top 5 enfermeiros
            $topEnfermeirosQuery = Atendimento::whereBetween('data_atendimento', [$dataInicio, $dataFim])
                ->where('status', 'finalizado')
                ->whereNotNull('enfermeiro_id');
            
            if ($hospitalId) {
                $topEnfermeirosQuery->where('hospital_id', $hospitalId);
            } elseif ($user && !$user->isAdminMaster() && $user->hospital_id) {
                $topEnfermeirosQuery->where('hospital_id', $user->hospital_id);
            }

            $topEnfermeiros = $topEnfermeirosQuery
                ->selectRaw('enfermeiro_id, COUNT(*) as total')
                ->groupBy('enfermeiro_id')
                ->orderByDesc('total')
                ->limit(5)
                ->with('enfermeiro:id,nome,especialidade')
                ->get()
                ->map(function($item) {
                    return [
                        'enfermeiro_id' => $item->enfermeiro_id,
                        'enfermeiro_nome' => $item->enfermeiro->nome ?? 'N/A',
                        'especialidade' => $item->enfermeiro->especialidade ?? null,
                        'total_atendimentos' => (int)$item->total,
                    ];
                });

            return response()->json([
                'periodo' => [
                    'data_inicio' => $dataInicio->format('Y-m-d'),
                    'data_fim' => $dataFim->format('Y-m-d'),
                ],
                'resumo' => [
                    'total_consultas' => $totalConsultas,
                    'total_atendimentos' => $totalAtendimentos,
                    'total_atividades' => $totalConsultas + $totalAtendimentos,
                ],
                'graficos' => [
                    'consultas_por_dia' => $consultasPorDia,
                    'atendimentos_por_dia' => $atendimentosPorDia,
                ],
                'rankings' => [
                    'top_5_medicos' => $topMedicos,
                    'top_5_enfermeiros' => $topEnfermeiros,
                ],
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'message' => 'Erro ao gerar dashboard de produtividade',
                'error' => config('app.debug') ? $e->getMessage() : 'Erro interno do servidor'
            ], 500);
        }
    }

    /**
     * Gerar PDF de Produtividade de Médicos
     */
    public function pdfMedicos(Request $request)
    {
        try {
            $response = $this->medicos($request);
            $data = json_decode($response->getContent(), true);

            $hospitalId = $request->get('hospital_id');
            $dadosComuns = $this->prepararDadosComuns($hospitalId);

            $pdfData = array_merge($dadosComuns, [
                'data' => $data,
                'tipo' => 'medicos',
            ]);

            $pdf = Pdf::loadView('relatorios.produtividade-medicos-enfermeiros', $pdfData);
            $nomeArquivo = 'produtividade-medicos-' . Carbon::now()->format('YmdHis') . '.pdf';

            $response = $pdf->stream($nomeArquivo);
            return $this->adicionarHeadersCors($response, $nomeArquivo);
        } catch (\Exception $e) {
            return response()->json([
                'message' => 'Erro ao gerar PDF de produtividade de médicos',
                'error' => config('app.debug') ? $e->getMessage() : 'Erro interno do servidor'
            ], 500);
        }
    }

    /**
     * Gerar PDF de Produtividade de Enfermeiros
     */
    public function pdfEnfermeiros(Request $request)
    {
        try {
            $response = $this->enfermeiros($request);
            $data = json_decode($response->getContent(), true);

            $hospitalId = $request->get('hospital_id');
            $dadosComuns = $this->prepararDadosComuns($hospitalId);

            $pdfData = array_merge($dadosComuns, [
                'data' => $data,
                'tipo' => 'enfermeiros',
            ]);

            $pdf = Pdf::loadView('relatorios.produtividade-medicos-enfermeiros', $pdfData);
            $nomeArquivo = 'produtividade-enfermeiros-' . Carbon::now()->format('YmdHis') . '.pdf';

            $response = $pdf->stream($nomeArquivo);
            return $this->adicionarHeadersCors($response, $nomeArquivo);
        } catch (\Exception $e) {
            return response()->json([
                'message' => 'Erro ao gerar PDF de produtividade de enfermeiros',
                'error' => config('app.debug') ? $e->getMessage() : 'Erro interno do servidor'
            ], 500);
        }
    }

    /**
     * Adiciona headers CORS para permitir acesso de outras máquinas
     */
    private function adicionarHeadersCors($response, $nomeArquivo)
    {
        $response->headers->set('Content-Type', 'application/pdf');
        $response->headers->set('Content-Disposition', 'inline; filename="' . $nomeArquivo . '"');
        $response->headers->set('Access-Control-Allow-Origin', '*');
        $response->headers->set('Access-Control-Allow-Methods', 'GET, OPTIONS');
        $response->headers->set('Access-Control-Allow-Headers', 'Content-Type');
        $response->headers->set('Cache-Control', 'no-cache, no-store, must-revalidate');
        $response->headers->set('Pragma', 'no-cache');
        return $response;
    }
}

