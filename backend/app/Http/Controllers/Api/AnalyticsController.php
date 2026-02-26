<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Consulta;
use App\Models\Paciente;
use App\Models\Medico;
use App\Models\Hospital;
use App\Models\Especialidade;
use App\Models\Campanha;
use App\Models\PdfConfiguracao;
use Illuminate\Http\Request;
use Carbon\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Barryvdh\DomPDF\Facade\Pdf;

class AnalyticsController extends Controller
{
    /**
     * Aplicar filtros de permissão baseado no papel do usuário
     */
    private function aplicarFiltrosPermissao($queryConsultas, $user, $hospitalFiltro = null)
    {
        if ($user && $user->isAdminMaster()) {
            // Admin_master vê todas as consultas, mas pode filtrar por hospital
            if ($hospitalFiltro) {
                $queryConsultas->where(function($q) use ($hospitalFiltro) {
                    $q->where('hospital_destino_id', $hospitalFiltro)
                      ->orWhere('hospital_id', $hospitalFiltro)
                      ->orWhereHas('medico', function($medicoQ) use ($hospitalFiltro) {
                          $medicoQ->where('hospital_id', $hospitalFiltro);
                      });
                });
            }
            // Se não houver filtro, vê todas (sem filtro adicional)
            return;
        } elseif ($user && $user->isGestor() && $user->hospital_id) {
            $queryConsultas->where('hospital_id', $user->hospital_id);
        } elseif ($user && $user->isAdminOnly()) {
            // Admin normal vê apenas consultas do seu hospital
            if ($user->hospital_id) {
                $queryConsultas->where(function($q) use ($user) {
                    $q->where('hospital_destino_id', $user->hospital_id)
                      ->orWhere('hospital_id', $user->hospital_id)
                      ->orWhereHas('medico', function($medicoQ) use ($user) {
                          $medicoQ->where('hospital_id', $user->hospital_id);
                      });
                });
            }
        } elseif ($user && $user->role === 'atendente' && $user->hospital_id) {
            $queryConsultas->where('hospital_id', $user->hospital_id);
        } elseif ($user && $user->isMedico() && $user->medico_id) {
            // Médico vê apenas suas próprias consultas
            $queryConsultas->where('medico_id', $user->medico_id);
        }
    }

    /**
     * Dashboard geral de analytics
     */
    public function dashboard(Request $request)
    {
        $user = auth()->user();
        
        // Verificar se foi fornecido período personalizado
        if ($request->has('data_inicio') && $request->has('data_fim')) {
            $dataInicio = Carbon::parse($request->data_inicio)->startOfDay();
            $dataFim = Carbon::parse($request->data_fim)->endOfDay();
            $periodo = 'personalizado';
        } else {
            $periodo = $request->get('periodo', '3meses'); // 1mes, 3meses, 6meses, 12meses
            
            $dataFim = Carbon::now();
            $dataInicio = match($periodo) {
                '1mes' => Carbon::now()->subMonth(),
                '3meses' => Carbon::now()->subMonths(3),
                '6meses' => Carbon::now()->subMonths(6),
                '12meses' => Carbon::now()->subMonths(12),
                default => Carbon::now()->subMonths(3),
            };
        }

        // Filtro de hospital (apenas para admin_master)
        $hospitalFiltro = null;
        if ($user && $user->isAdminMaster() && $request->has('hospital_id') && $request->hospital_id) {
            $hospitalFiltro = $request->hospital_id;
        }

        // Filtrar consultas baseado no papel do usuário
        $queryConsultas = Consulta::query();
        
        // Filtrar por data - usar startOfDay e endOfDay para garantir que pega todo o período
        $queryConsultas->whereBetween('data_consulta', [
            $dataInicio->copy()->startOfDay(),
            $dataFim->copy()->endOfDay()
        ]);
        
        // Aplicar filtros de permissão
        $this->aplicarFiltrosPermissao($queryConsultas, $user, $hospitalFiltro);

        // Carregar relacionamentos necessários - usar leftJoin para garantir que retorna mesmo sem relacionamentos
        $consultas = $queryConsultas->with([
            'medico:id,nome,especialidade,crm,hospital_id',
            'paciente:id,nome,nif',
            'hospital:id,nome,tipo'
        ])->get();

        // Garantir que retornamos dados mesmo se não houver consultas
        $resumo = [
            'total_consultas' => $consultas->count(),
            'agendadas' => $consultas->where('status', 'agendada')->count(),
            'confirmadas' => $consultas->where('status', 'confirmada')->count(),
            'realizadas' => $consultas->where('status', 'realizada')->count(),
            'canceladas' => $consultas->where('status', 'cancelada')->count(),
        ];

        return response()->json([
            'periodo' => $periodo,
            'data_inicio' => $dataInicio->format('Y-m-d'),
            'data_fim' => $dataFim->format('Y-m-d'),
            'resumo' => $resumo,
            'por_especialidade' => $this->consultasPorEspecialidade($consultas),
            'tendencia_mensal' => $this->tendenciaMensal($consultas, $dataInicio, $dataFim),
            'taxa_cancelamento' => $this->calcularTaxaCancelamento($consultas),
            'tempo_medio_espera' => $this->calcularTempoMedioEspera($consultas),
        ]);
    }

    /**
     * Análise de demanda por especialidade (últimos 3 meses)
     * Identifica gargalos e especialidades com alta demanda
     */
    public function demandaEspecialidade(Request $request)
    {
        $user = auth()->user();
        
        // Verificar se foi fornecido período personalizado
        if ($request->has('data_inicio') && $request->has('data_fim')) {
            $dataInicio = Carbon::parse($request->data_inicio)->startOfDay();
            $dataFim = Carbon::parse($request->data_fim)->endOfDay();
            $meses = $dataInicio->diffInMonths($dataFim);
        } else {
            $meses = $request->get('meses', 3);
            $dataFim = Carbon::now();
            $dataInicio = Carbon::now()->subMonths($meses);
        }

        $queryConsultas = Consulta::query();
        
        // Filtrar por data e status - usar startOfDay e endOfDay
        $queryConsultas->whereBetween('data_consulta', [
            $dataInicio->startOfDay(),
            $dataFim->endOfDay()
        ])->whereIn('status', ['agendada', 'confirmada']); // Apenas consultas pendentes

        // Filtro de hospital (apenas para admin_master)
        $hospitalFiltro = null;
        if ($user && $user->isAdminMaster() && $request->has('hospital_id') && $request->hospital_id) {
            $hospitalFiltro = $request->hospital_id;
        }
        
        // Aplicar filtros de permissão
        $this->aplicarFiltrosPermissao($queryConsultas, $user, $hospitalFiltro);

        // Carregar relacionamento médico necessário
        $consultas = $queryConsultas->with('medico:id,nome,especialidade,hospital_id')->get();

        // Agrupar por especialidade
        $porEspecialidade = $consultas->groupBy(function($consulta) {
            return $consulta->medico ? $consulta->medico->especialidade : 'Sem especialidade';
        })->map(function($group, $especialidade) {
            $total = $group->count();
            $agendadas = $group->where('status', 'agendada')->count();
            $confirmadas = $group->where('status', 'confirmada')->count();
            
            // Calcular tempo médio de espera (dias entre agendamento e data da consulta)
            $temposEspera = $group->map(function($c) {
                $dataAgendamento = $c->created_at;
                $dataConsulta = Carbon::parse($c->data_consulta);
                return $dataAgendamento->diffInDays($dataConsulta);
            })->filter()->values();
            
            $tempoMedioEspera = $temposEspera->isNotEmpty() ? round($temposEspera->avg(), 1) : 0;

            return [
                'especialidade' => $especialidade,
                'total_pendentes' => $total,
                'agendadas' => $agendadas,
                'confirmadas' => $confirmadas,
                'tempo_medio_espera_dias' => $tempoMedioEspera,
                'nivel_prioridade' => $this->calcularNivelPrioridade($total, $tempoMedioEspera),
            ];
        })->sortByDesc('total_pendentes')->values();

        // Identificar especialidades críticas (alta demanda + alto tempo de espera)
        $especialidadesCriticas = $porEspecialidade->filter(function($item) {
            return $item['nivel_prioridade'] === 'critico' || $item['nivel_prioridade'] === 'alto';
        })->values();

        return response()->json([
            'periodo' => [
                'meses' => $meses,
                'data_inicio' => $dataInicio->format('Y-m-d'),
                'data_fim' => $dataFim->format('Y-m-d'),
            ],
            'total_consultas_pendentes' => $consultas->count(),
            'por_especialidade' => $porEspecialidade,
            'especialidades_criticas' => $especialidadesCriticas,
            'recomendacoes' => $this->gerarRecomendacoesDemanda($especialidadesCriticas),
        ]);
    }

    /**
     * Análise de tempo de espera
     */
    public function tempoEspera(Request $request)
    {
        $user = auth()->user();
        
        // Verificar se foi fornecido período personalizado
        if ($request->has('data_inicio') && $request->has('data_fim')) {
            $dataInicio = Carbon::parse($request->data_inicio)->startOfDay();
            $dataFim = Carbon::parse($request->data_fim)->endOfDay();
            $meses = $dataInicio->diffInMonths($dataFim);
        } else {
            $meses = $request->get('meses', 3);
            $dataFim = Carbon::now();
            $dataInicio = Carbon::now()->subMonths($meses);
        }

        $queryConsultas = Consulta::query();
        
        // Filtrar por data e status
        $queryConsultas->whereBetween('data_consulta', [
            $dataInicio->startOfDay(),
            $dataFim->endOfDay()
        ])->whereIn('status', ['agendada', 'confirmada', 'realizada']);

        // Filtro de hospital (apenas para admin_master)
        $hospitalFiltro = null;
        if ($user && $user->isAdminMaster() && $request->has('hospital_id') && $request->hospital_id) {
            $hospitalFiltro = $request->hospital_id;
        }
        
        // Aplicar filtros de permissão
        $this->aplicarFiltrosPermissao($queryConsultas, $user, $hospitalFiltro);

        $consultas = $queryConsultas->get();

        $temposEspera = $consultas->map(function($consulta) {
            $dataAgendamento = $consulta->created_at;
            $dataConsulta = Carbon::parse($consulta->data_consulta);
            return [
                'consulta_id' => $consulta->id,
                'especialidade' => $consulta->medico ? $consulta->medico->especialidade : 'Sem especialidade',
                'dias_espera' => $dataAgendamento->diffInDays($dataConsulta),
                'status' => $consulta->status,
            ];
        })->filter(function($item) {
            return $item['dias_espera'] >= 0; // Apenas esperas válidas
        });

        $tempoMedio = $temposEspera->avg('dias_espera');
        $tempoMediano = $this->calcularMediana($temposEspera->pluck('dias_espera')->toArray());
        $maximo = $temposEspera->max('dias_espera');
        $minimo = $temposEspera->min('dias_espera');

        // Distribuição por faixas
        $distribuicao = [
            '0-7 dias' => $temposEspera->where('dias_espera', '<=', 7)->count(),
            '8-15 dias' => $temposEspera->whereBetween('dias_espera', [8, 15])->count(),
            '16-30 dias' => $temposEspera->whereBetween('dias_espera', [16, 30])->count(),
            '31-60 dias' => $temposEspera->whereBetween('dias_espera', [31, 60])->count(),
            '60+ dias' => $temposEspera->where('dias_espera', '>', 60)->count(),
        ];

        return response()->json([
            'periodo' => [
                'meses' => $meses,
                'data_inicio' => $dataInicio->format('Y-m-d'),
                'data_fim' => $dataFim->format('Y-m-d'),
            ],
            'estatisticas' => [
                'tempo_medio' => round($tempoMedio, 1),
                'tempo_mediano' => round($tempoMediano, 1),
                'tempo_maximo' => $maximo,
                'tempo_minimo' => $minimo,
            ],
            'distribuicao' => $distribuicao,
            'por_especialidade' => $temposEspera->groupBy('especialidade')->map(function($group) {
                return [
                    'tempo_medio' => round($group->avg('dias_espera'), 1),
                    'total' => $group->count(),
                ];
            }),
        ]);
    }

    /**
     * Taxa de ocupação de médicos e salas
     */
    public function taxaOcupacao(Request $request)
    {
        $user = auth()->user();
        
        // Verificar se foi fornecido período personalizado
        if ($request->has('data_inicio') && $request->has('data_fim')) {
            $dataInicio = Carbon::parse($request->data_inicio)->startOfDay();
            $dataFim = Carbon::parse($request->data_fim)->endOfDay();
            $meses = $dataInicio->diffInMonths($dataFim);
        } else {
            $meses = $request->get('meses', 1);
            $dataFim = Carbon::now();
            $dataInicio = Carbon::now()->subMonths($meses);
        }

        $queryConsultas = Consulta::query();
        $queryConsultas->whereBetween('data_consulta', [
            $dataInicio->startOfDay(),
            $dataFim->endOfDay()
        ])->where('status', 'realizada');

        // Filtro de hospital (apenas para admin_master)
        $hospitalFiltro = null;
        if ($user && $user->isAdminMaster() && $request->has('hospital_id') && $request->hospital_id) {
            $hospitalFiltro = $request->hospital_id;
        }
        
        // Aplicar filtros de permissão
        $this->aplicarFiltrosPermissao($queryConsultas, $user, $hospitalFiltro);

        $consultas = $queryConsultas->with(['medico:id,nome,especialidade,hospital_id', 'sala:id,nome'])->get();

        // Taxa de ocupação por médico
        $medicos = Medico::all();
        $ocupacaoMedicos = $medicos->map(function($medico) use ($consultas, $dataInicio, $dataFim) {
            $consultasMedico = $consultas->where('medico_id', $medico->id);
            $totalConsultas = $consultasMedico->count();
            
            // Calcular dias úteis no período (assumindo 5 dias por semana)
            $diasUteis = $this->calcularDiasUteis($dataInicio, $dataFim);
            $horasDisponiveis = $diasUteis * 8; // 8 horas por dia
            $horasOcupadas = $totalConsultas * 1; // Assumindo 1 hora por consulta
            
            $taxaOcupacao = $horasDisponiveis > 0 ? ($horasOcupadas / $horasDisponiveis) * 100 : 0;

            return [
                'medico_id' => $medico->id,
                'medico_nome' => $medico->nome,
                'especialidade' => $medico->especialidade,
                'total_consultas' => $totalConsultas,
                'taxa_ocupacao' => round($taxaOcupacao, 2),
            ];
        })->sortByDesc('taxa_ocupacao')->values();

        return response()->json([
            'periodo' => [
                'meses' => $meses,
                'data_inicio' => $dataInicio->format('Y-m-d'),
                'data_fim' => $dataFim->format('Y-m-d'),
            ],
            'ocupacao_medicos' => $ocupacaoMedicos,
            'estatisticas' => [
                'taxa_media_ocupacao' => round($ocupacaoMedicos->avg('taxa_ocupacao'), 2),
                'medico_mais_ocupado' => $ocupacaoMedicos->first(),
                'medico_menos_ocupado' => $ocupacaoMedicos->last(),
            ],
        ]);
    }

    /**
     * Análise de cancelamentos
     */
    public function cancelamentos(Request $request)
    {
        $user = auth()->user();
        
        // Verificar se foi fornecido período personalizado
        if ($request->has('data_inicio') && $request->has('data_fim')) {
            $dataInicio = Carbon::parse($request->data_inicio)->startOfDay();
            $dataFim = Carbon::parse($request->data_fim)->endOfDay();
            $meses = $dataInicio->diffInMonths($dataFim);
        } else {
            $meses = $request->get('meses', 3);
            $dataFim = Carbon::now();
            $dataInicio = Carbon::now()->subMonths($meses);
        }

        $queryConsultas = Consulta::query();
        $queryConsultas->whereBetween('data_consulta', [
            $dataInicio->startOfDay(),
            $dataFim->endOfDay()
        ]);

        // Filtro de hospital (apenas para admin_master)
        $hospitalFiltro = null;
        if ($user && $user->isAdminMaster() && $request->has('hospital_id') && $request->hospital_id) {
            $hospitalFiltro = $request->hospital_id;
        }
        
        // Aplicar filtros de permissão
        $this->aplicarFiltrosPermissao($queryConsultas, $user, $hospitalFiltro);

        $consultas = $queryConsultas->get();
        $totalConsultas = $consultas->count();
        $canceladas = $consultas->where('status', 'cancelada');
        $taxaCancelamento = $totalConsultas > 0 ? ($canceladas->count() / $totalConsultas) * 100 : 0;

        // Cancelamentos por especialidade
        $porEspecialidade = $canceladas->groupBy(function($consulta) {
            return $consulta->medico ? $consulta->medico->especialidade : 'Sem especialidade';
        })->map(function($group, $especialidade) {
            return [
                'especialidade' => $especialidade,
                'total_canceladas' => $group->count(),
            ];
        })->sortByDesc('total_canceladas')->values();

        // Tendência de cancelamentos ao longo do tempo
        $tendencia = $consultas->groupBy(function($consulta) {
            return Carbon::parse($consulta->data_consulta)->format('Y-m');
        })->map(function($group) {
            $total = $group->count();
            $canceladas = $group->where('status', 'cancelada')->count();
            return [
                'total' => $total,
                'canceladas' => $canceladas,
                'taxa' => $total > 0 ? round(($canceladas / $total) * 100, 2) : 0,
            ];
        })->sortKeys()->values();

        return response()->json([
            'periodo' => [
                'meses' => $meses,
                'data_inicio' => $dataInicio->format('Y-m-d'),
                'data_fim' => $dataFim->format('Y-m-d'),
            ],
            'resumo' => [
                'total_consultas' => $totalConsultas,
                'total_canceladas' => $canceladas->count(),
                'taxa_cancelamento' => round($taxaCancelamento, 2),
            ],
            'por_especialidade' => $porEspecialidade,
            'tendencia' => $tendencia,
        ]);
    }

    /**
     * Sugestões de campanhas baseadas em dados
     */
    public function sugestoesCampanhas(Request $request)
    {
        $user = auth()->user();
        
        // Verificar se foi fornecido período personalizado
        if ($request->has('data_inicio') && $request->has('data_fim')) {
            $dataInicio = Carbon::parse($request->data_inicio)->startOfDay();
            $dataFim = Carbon::parse($request->data_fim)->endOfDay();
            $meses = $dataInicio->diffInMonths($dataFim);
        } else {
            $meses = $request->get('meses', 3);
            $dataFim = Carbon::now();
            $dataInicio = Carbon::now()->subMonths($meses);
        }

        // Buscar dados de demanda
        $demandaResponse = $this->demandaEspecialidade($request);
        $demandaData = json_decode($demandaResponse->getContent(), true);

        $sugestoes = [];

        // Analisar especialidades críticas
        foreach ($demandaData['especialidades_criticas'] ?? [] as $especialidade) {
            if ($especialidade['total_pendentes'] >= 50 && $especialidade['tempo_medio_espera_dias'] >= 30) {
                $sugestoes[] = [
                    'tipo' => 'campanha_atendimento_rapido',
                    'prioridade' => 'alta',
                    'titulo' => "Campanha de Atendimento Rápido - {$especialidade['especialidade']}",
                    'descricao' => "Identificamos {$especialidade['total_pendentes']} consultas pendentes em {$especialidade['especialidade']} com tempo médio de espera de {$especialidade['tempo_medio_espera_dias']} dias.",
                    'especialidade' => $especialidade['especialidade'],
                    'acoes_sugeridas' => [
                        'Aumentar disponibilidade de horários para esta especialidade',
                        'Contratar médicos adicionais temporários',
                        'Criar horários especiais de atendimento',
                        'Priorizar pacientes com maior tempo de espera',
                    ],
                    'impacto_esperado' => "Redução de até " . round($especialidade['tempo_medio_espera_dias'] * 0.5) . " dias no tempo médio de espera",
                    'investimento_estimado' => 'Médio',
                ];
            }
        }

        // Analisar taxa de cancelamento
        $cancelamentosResponse = $this->cancelamentos($request);
        $cancelamentosData = json_decode($cancelamentosResponse->getContent(), true);

        if (($cancelamentosData['resumo']['taxa_cancelamento'] ?? 0) > 15) {
            $sugestoes[] = [
                'tipo' => 'campanha_reducao_cancelamentos',
                'prioridade' => 'media',
                'titulo' => 'Campanha de Redução de Cancelamentos',
                'descricao' => "Taxa de cancelamento de {$cancelamentosData['resumo']['taxa_cancelamento']}% está acima do ideal (15%).",
                'acoes_sugeridas' => [
                    'Implementar lembretes de consulta (SMS/Email)',
                    'Melhorar comunicação com pacientes',
                    'Oferecer reagendamento fácil',
                    'Analisar motivos de cancelamento',
                ],
                'impacto_esperado' => "Redução da taxa de cancelamento para menos de 10%",
                'investimento_estimado' => 'Baixo',
            ];
        }

        return response()->json([
            'periodo' => [
                'meses' => $meses,
                'data_inicio' => $dataInicio->format('Y-m-d'),
                'data_fim' => $dataFim->format('Y-m-d'),
            ],
            'total_sugestoes' => count($sugestoes),
            'sugestoes' => $sugestoes,
        ]);
    }

    /**
     * Análise de produtividade
     */
    public function produtividade(Request $request)
    {
        $user = auth()->user();
        
        // Verificar se foi fornecido período personalizado
        if ($request->has('data_inicio') && $request->has('data_fim')) {
            $dataInicio = Carbon::parse($request->data_inicio)->startOfDay();
            $dataFim = Carbon::parse($request->data_fim)->endOfDay();
            $meses = $dataInicio->diffInMonths($dataFim);
        } else {
            $meses = $request->get('meses', 3);
            $dataFim = Carbon::now();
            $dataInicio = Carbon::now()->subMonths($meses);
        }

        $queryConsultas = Consulta::query();
        $queryConsultas->whereBetween('data_consulta', [
            $dataInicio->startOfDay(),
            $dataFim->endOfDay()
        ])->where('status', 'realizada');

        // Filtro de hospital (apenas para admin_master)
        $hospitalFiltro = null;
        if ($user && $user->isAdminMaster() && $request->has('hospital_id') && $request->hospital_id) {
            $hospitalFiltro = $request->hospital_id;
        }
        
        // Aplicar filtros de permissão
        $this->aplicarFiltrosPermissao($queryConsultas, $user, $hospitalFiltro);

        $consultas = $queryConsultas->with('medico:id,nome,especialidade,hospital_id')->get();

        // Produtividade por médico
        $produtividadeMedicos = $consultas->groupBy('medico_id')->map(function($group, $medicoId) {
            $medico = $group->first()->medico;
            if (!$medico) return null;

            return [
                'medico_id' => $medicoId,
                'medico_nome' => $medico->nome,
                'especialidade' => $medico->especialidade,
                'total_consultas' => $group->count(),
                'consultas_por_mes' => round($group->count() / 3, 1), // Assumindo 3 meses
                'pacientes_unicos' => $group->pluck('paciente_id')->unique()->count(),
            ];
        })->filter()->sortByDesc('total_consultas')->values();

        return response()->json([
            'periodo' => [
                'meses' => $meses,
                'data_inicio' => $dataInicio->format('Y-m-d'),
                'data_fim' => $dataFim->format('Y-m-d'),
            ],
            'produtividade_medicos' => $produtividadeMedicos,
            'estatisticas' => [
                'total_consultas_realizadas' => $consultas->count(),
                'media_consultas_por_medico' => round($produtividadeMedicos->avg('total_consultas'), 1),
                'medico_mais_produtivo' => $produtividadeMedicos->first(),
            ],
        ]);
    }

    /**
     * Análise geográfica
     */
    public function geografico(Request $request)
    {
        $user = auth()->user();
        
        // Verificar se foi fornecido período personalizado
        if ($request->has('data_inicio') && $request->has('data_fim')) {
            $dataInicio = Carbon::parse($request->data_inicio)->startOfDay();
            $dataFim = Carbon::parse($request->data_fim)->endOfDay();
            $meses = $dataInicio->diffInMonths($dataFim);
        } else {
            $meses = $request->get('meses', 3);
            $dataFim = Carbon::now();
            $dataInicio = Carbon::now()->subMonths($meses);
        }

        $queryConsultas = Consulta::query();
        $queryConsultas->whereBetween('data_consulta', [
            $dataInicio->startOfDay(),
            $dataFim->endOfDay()
        ]);

        // Filtro de hospital (apenas para admin_master)
        $hospitalFiltro = null;
        if ($user && $user->isAdminMaster() && $request->has('hospital_id') && $request->hospital_id) {
            $hospitalFiltro = $request->hospital_id;
        }
        
        // Aplicar filtros de permissão
        $this->aplicarFiltrosPermissao($queryConsultas, $user, $hospitalFiltro);

        $consultas = $queryConsultas->with('paciente:id,nome,cidade,estado')->get();

        // Agrupar por cidade/estado
        $porLocalizacao = $consultas->groupBy(function($consulta) {
            $paciente = $consulta->paciente;
            if (!$paciente) return 'Não informado';
            $cidade = $paciente->cidade ?? 'Não informado';
            $estado = $paciente->estado ?? '';
            return $cidade . ($estado ? ', ' . $estado : '');
        })->map(function($group, $localizacao) {
            return [
                'localizacao' => $localizacao,
                'total_consultas' => $group->count(),
                'pacientes_unicos' => $group->pluck('paciente_id')->unique()->count(),
            ];
        })->sortByDesc('total_consultas')->values();

        return response()->json([
            'periodo' => [
                'meses' => $meses,
                'data_inicio' => $dataInicio->format('Y-m-d'),
                'data_fim' => $dataFim->format('Y-m-d'),
            ],
            'por_localizacao' => $porLocalizacao,
        ]);
    }

    /**
     * Previsão de demanda
     */
    public function previsaoDemanda(Request $request)
    {
        $user = auth()->user();
        
        // Verificar se foi fornecido período personalizado
        if ($request->has('data_inicio') && $request->has('data_fim')) {
            $dataInicio = Carbon::parse($request->data_inicio)->startOfDay();
            $dataFim = Carbon::parse($request->data_fim)->endOfDay();
            $meses = $dataInicio->diffInMonths($dataFim);
        } else {
            $meses = $request->get('meses', 6); // Analisar últimos 6 meses para prever
            $dataFim = Carbon::now();
            $dataInicio = Carbon::now()->subMonths($meses);
        }

        $queryConsultas = Consulta::query();
        $queryConsultas->whereBetween('data_consulta', [
            $dataInicio->startOfDay(),
            $dataFim->endOfDay()
        ]);

        // Filtro de hospital (apenas para admin_master)
        $hospitalFiltro = null;
        if ($user && $user->isAdminMaster() && $request->has('hospital_id') && $request->hospital_id) {
            $hospitalFiltro = $request->hospital_id;
        }
        
        // Aplicar filtros de permissão
        $this->aplicarFiltrosPermissao($queryConsultas, $user, $hospitalFiltro);

        $consultas = $queryConsultas->with('medico:id,especialidade')->get();

        // Agrupar por mês e especialidade
        $historico = $consultas->groupBy(function($consulta) {
            return Carbon::parse($consulta->data_consulta)->format('Y-m');
        })->map(function($group) {
            return $group->groupBy(function($consulta) {
                return $consulta->medico ? $consulta->medico->especialidade : 'Sem especialidade';
            })->map->count();
        });

        // Calcular média e tendência
        $previsoes = [];
        foreach ($historico->first() ?? [] as $especialidade => $count) {
            $valores = $historico->pluck($especialidade)->filter()->values();
            if ($valores->count() >= 3) {
                $media = $valores->avg();
                $tendencia = $this->calcularTendencia($valores->toArray());
                
                $previsoes[] = [
                    'especialidade' => $especialidade,
                    'media_mensal' => round($media, 1),
                    'tendencia' => $tendencia, // 'crescente', 'decrescente', 'estavel'
                    'previsao_proximo_mes' => round($media * (1 + ($tendencia === 'crescente' ? 0.1 : ($tendencia === 'decrescente' ? -0.1 : 0))), 1),
                ];
            }
        }

        return response()->json([
            'periodo_analisado' => [
                'meses' => $meses,
                'data_inicio' => $dataInicio->format('Y-m-d'),
                'data_fim' => $dataFim->format('Y-m-d'),
            ],
            'previsoes' => $previsoes,
        ]);
    }

    // Métodos auxiliares privados

    private function consultasPorEspecialidade($consultas)
    {
        if ($consultas->isEmpty()) {
            return [];
        }
        
        $agrupadas = $consultas->groupBy(function($consulta) {
            return $consulta->medico ? $consulta->medico->especialidade : 'Sem especialidade';
        })->map->count();
        
        // Converter para array associativo para JSON
        $resultado = [];
        foreach ($agrupadas->sortByDesc(function($count) {
            return $count;
        })->take(10) as $especialidade => $count) {
            $resultado[$especialidade] = $count;
        }
        
        return $resultado;
    }

    private function tendenciaMensal($consultas, $dataInicio, $dataFim)
    {
        if ($consultas->isEmpty()) {
            return [];
        }
        
        $agrupadas = $consultas->groupBy(function($consulta) {
            return Carbon::parse($consulta->data_consulta)->format('Y-m');
        })->map(function($group) {
            return [
                'total' => $group->count(),
                'agendadas' => $group->where('status', 'agendada')->count(),
                'confirmadas' => $group->where('status', 'confirmada')->count(),
                'realizadas' => $group->where('status', 'realizada')->count(),
                'canceladas' => $group->where('status', 'cancelada')->count(),
            ];
        })->sortKeys();
        
        // Converter para array associativo para JSON
        $resultado = [];
        foreach ($agrupadas as $mes => $dados) {
            $resultado[$mes] = $dados;
        }
        
        return $resultado;
    }

    private function calcularTaxaCancelamento($consultas)
    {
        $total = $consultas->count();
        $canceladas = $consultas->where('status', 'cancelada')->count();
        return $total > 0 ? round(($canceladas / $total) * 100, 2) : 0;
    }

    private function calcularTempoMedioEspera($consultas)
    {
        $tempos = $consultas->map(function($consulta) {
            $dataAgendamento = $consulta->created_at;
            $dataConsulta = Carbon::parse($consulta->data_consulta);
            return $dataAgendamento->diffInDays($dataConsulta);
        })->filter(function($dias) {
            return $dias >= 0;
        });

        return $tempos->isNotEmpty() ? round($tempos->avg(), 1) : 0;
    }

    private function calcularNivelPrioridade($totalPendentes, $tempoMedioEspera)
    {
        if ($totalPendentes >= 50 && $tempoMedioEspera >= 30) {
            return 'critico';
        } elseif ($totalPendentes >= 30 && $tempoMedioEspera >= 20) {
            return 'alto';
        } elseif ($totalPendentes >= 20 || $tempoMedioEspera >= 15) {
            return 'medio';
        }
        return 'baixo';
    }

    private function gerarRecomendacoesDemanda($especialidadesCriticas)
    {
        $recomendacoes = [];
        
        foreach ($especialidadesCriticas as $especialidade) {
            $recomendacoes[] = [
                'especialidade' => $especialidade['especialidade'],
                'acao' => 'Criar campanha de atendimento rápido',
                'justificativa' => "{$especialidade['total_pendentes']} consultas pendentes com tempo médio de espera de {$especialidade['tempo_medio_espera_dias']} dias",
            ];
        }

        return $recomendacoes;
    }

    private function calcularMediana($array)
    {
        sort($array);
        $count = count($array);
        if ($count === 0) return 0;
        $middle = floor($count / 2);
        return $count % 2 === 0 
            ? ($array[$middle - 1] + $array[$middle]) / 2 
            : $array[$middle];
    }

    private function calcularDiasUteis($dataInicio, $dataFim)
    {
        $dias = 0;
        $data = $dataInicio->copy();
        while ($data->lte($dataFim)) {
            if ($data->dayOfWeek !== Carbon::SATURDAY && $data->dayOfWeek !== Carbon::SUNDAY) {
                $dias++;
            }
            $data->addDay();
        }
        return $dias;
    }

    private function calcularTendencia($valores)
    {
        if (count($valores) < 2) return 'estavel';
        
        $primeiraMetade = array_slice($valores, 0, ceil(count($valores) / 2));
        $segundaMetade = array_slice($valores, ceil(count($valores) / 2));
        
        $mediaPrimeira = array_sum($primeiraMetade) / count($primeiraMetade);
        $mediaSegunda = array_sum($segundaMetade) / count($segundaMetade);
        
        $diferenca = (($mediaSegunda - $mediaPrimeira) / $mediaPrimeira) * 100;
        
        if ($diferenca > 5) return 'crescente';
        if ($diferenca < -5) return 'decrescente';
        return 'estavel';
    }

    /**
     * Relatórios de Campanhas de Cirurgia
     */
    public function relatoriosCampanhasCirurgia(Request $request)
    {
        $user = auth()->user();
        $tipo = $request->get('tipo', 'aptos'); // aptos, nao_aptos, complicacoes, sucessos
        
        // Filtros de data
        $dataInicio = $request->has('data_inicio') 
            ? Carbon::parse($request->data_inicio)->startOfDay() 
            : Carbon::now()->subMonths(3)->startOfDay();
        $dataFim = $request->has('data_fim') 
            ? Carbon::parse($request->data_fim)->endOfDay() 
            : Carbon::now()->endOfDay();
        
        // Filtro de hospital (apenas para admin_master)
        $hospitalFiltro = null;
        if ($user && $user->isAdminMaster() && $request->has('hospital_id') && $request->hospital_id) {
            $hospitalFiltro = $request->hospital_id;
        }
        
        // Buscar campanhas de cirurgia
        $queryCampanhas = Campanha::where('tipo', 'cirurgias')
            ->whereBetween('data_inicio', [$dataInicio, $dataFim]);
        
        // Aplicar filtro de hospital se necessário
        if ($hospitalFiltro) {
            $queryCampanhas->where('hospital_id', $hospitalFiltro);
        } elseif ($user && !$user->isAdminMaster() && $user->hospital_id) {
            $queryCampanhas->where('hospital_id', $user->hospital_id);
        }
        
        $campanhas = $queryCampanhas->get();
        $campanhaIds = $campanhas->pluck('id')->toArray();
        
        if (empty($campanhaIds)) {
            return response()->json([
                'tipo' => $tipo,
                'periodo' => [
                    'data_inicio' => $dataInicio->format('Y-m-d'),
                    'data_fim' => $dataFim->format('Y-m-d'),
                ],
                'total' => 0,
                'consultas' => [],
                'estatisticas' => [],
            ]);
        }
        
        // Buscar consultas vinculadas às campanhas
        $queryConsultas = DB::table('campanha_consulta')
            ->join('consultas', 'campanha_consulta.consulta_id', '=', 'consultas.id')
            ->join('pacientes', 'consultas.paciente_id', '=', 'pacientes.id')
            ->join('medicos', 'consultas.medico_id', '=', 'medicos.id')
            ->join('campanhas', 'campanha_consulta.campanha_id', '=', 'campanhas.id')
            ->whereIn('campanha_consulta.campanha_id', $campanhaIds)
            ->select(
                'consultas.*',
                'pacientes.nome as paciente_nome',
                'pacientes.nif as paciente_nif',
                'medicos.nome as medico_nome',
                'medicos.especialidade',
                'campanhas.nome as campanha_nome',
                'campanha_consulta.fase',
                'campanha_consulta.status_avaliacao',
                'campanha_consulta.status_exames',
                'campanha_consulta.status_cirurgia',
                'campanha_consulta.status_pos_operatorio',
                'campanha_consulta.observacoes_avaliacao',
                'campanha_consulta.observacoes_exames'
            );
        
        // Aplicar filtros específicos por tipo de relatório
        switch ($tipo) {
            case 'aptos':
                // Pacientes APTO em todas as fases
                $queryConsultas->where('campanha_consulta.status_avaliacao', 'apto')
                    ->where('campanha_consulta.status_exames', 'apto');
                break;
                
            case 'nao_aptos':
                // Pacientes NÃO APTO em alguma fase
                $queryConsultas->where(function($q) {
                    $q->where('campanha_consulta.status_avaliacao', 'nao_apto')
                      ->orWhere('campanha_consulta.status_exames', 'nao_apto');
                });
                break;
                
            case 'complicacoes':
                // Pacientes com complicações pós-operatórias
                $queryConsultas->whereNotNull('consultas.pos_operatorio_complicacoes')
                    ->where('consultas.pos_operatorio_complicacoes', '!=', '');
                break;
                
            case 'sucessos':
                // Pacientes com alta médica
                $queryConsultas->where('campanha_consulta.status_pos_operatorio', 'alta_medica');
                break;
        }
        
        $consultas = $queryConsultas->get();
        
        // Estatísticas
        $estatisticas = [
            'total' => $consultas->count(),
            'por_campanha' => $consultas->groupBy('campanha_nome')->map->count(),
            'por_especialidade' => $consultas->groupBy('especialidade')->map->count(),
            'por_fase' => $consultas->groupBy('fase')->map->count(),
        ];

        // Estatísticas por província de residência
        if (Schema::hasTable('provincias') && Schema::hasColumn('campanha_consulta', 'provincia_residencia')) {
            $inscricoesPorProvincia = DB::table('campanha_consulta')
                ->leftJoin('provincias', 'campanha_consulta.provincia_residencia', '=', 'provincias.codigo')
                ->whereIn('campanha_consulta.campanha_id', $campanhaIds)
                ->whereNotNull('campanha_consulta.provincia_residencia')
                ->select(
                    'provincias.codigo',
                    'provincias.nome',
                    DB::raw('COUNT(*) as total')
                )
                ->groupBy('provincias.codigo', 'provincias.nome')
                ->orderBy('total', 'desc')
                ->get()
                ->map(function($item) {
                    return [
                        'codigo' => $item->codigo,
                        'nome' => $item->nome ?? 'Não informado',
                        'total' => $item->total,
                    ];
                });
            
            $estatisticas['por_provincia'] = $inscricoesPorProvincia;
        }
        
        // Formatar dados das consultas
        $consultasFormatadas = $consultas->map(function($consulta) {
            return [
                'id' => $consulta->id,
                'paciente' => [
                    'nome' => $consulta->paciente_nome,
                    'nif' => $consulta->paciente_nif,
                ],
                'medico' => [
                    'nome' => $consulta->medico_nome,
                    'especialidade' => $consulta->especialidade,
                ],
                'campanha' => $consulta->campanha_nome,
                'data_consulta' => $consulta->data_consulta,
                'fase' => $consulta->fase,
                'status_avaliacao' => $consulta->status_avaliacao,
                'status_exames' => $consulta->status_exames,
                'status_cirurgia' => $consulta->status_cirurgia,
                'status_pos_operatorio' => $consulta->status_pos_operatorio,
                'observacoes_avaliacao' => $consulta->observacoes_avaliacao,
                'observacoes_exames' => $consulta->observacoes_exames,
                'cirurgia_procedimento' => $consulta->cirurgia_procedimento ?? null,
                'pos_operatorio_complicacoes' => $consulta->pos_operatorio_complicacoes ?? null,
                'pos_operatorio_evolucao' => $consulta->pos_operatorio_evolucao ?? null,
            ];
        })->values();
        
        return response()->json([
            'tipo' => $tipo,
            'periodo' => [
                'data_inicio' => $dataInicio->format('Y-m-d'),
                'data_fim' => $dataFim->format('Y-m-d'),
            ],
            'total' => $consultas->count(),
            'consultas' => $consultasFormatadas,
            'estatisticas' => $estatisticas,
        ]);
    }

    /**
     * Prepara dados comuns para PDFs (cabeçalho, logo, etc)
     */
    private function prepararDadosComunsPdf($user = null)
    {
        // Buscar hospital do usuário
        $hospitalId = null;
        if ($user) {
            // Prioridade: hospital_id direto do usuário
            if ($user->hospital_id) {
                $hospitalId = $user->hospital_id;
            } 
            // Se for médico, buscar hospital do médico
            elseif ($user->medico_id && $user->medico && $user->medico->hospital_id) {
                $hospitalId = $user->medico->hospital_id;
            }
        }
        
        // Buscar configuração do PDF (por hospital ou global)
        $configuracao = null;
        if ($hospitalId) {
            $configuracao = PdfConfiguracao::where('hospital_id', $hospitalId)->first();
        }
        if (!$configuracao) {
            $configuracao = PdfConfiguracao::whereNull('hospital_id')->first();
        }
        
        $logoBase64 = null;
        if ($configuracao && $configuracao->logo_path && $configuracao->mostrar_logo) {
            try {
                $logoPath = storage_path('app/public/' . $configuracao->logo_path);
                if (file_exists($logoPath)) {
                    $logoContent = file_get_contents($logoPath);
                    $logoBase64 = 'data:image/' . pathinfo($logoPath, PATHINFO_EXTENSION) . ';base64,' . base64_encode($logoContent);
                }
            } catch (\Exception $e) {
                \Log::warning('Erro ao carregar logo para PDF: ' . $e->getMessage());
            }
        }
        
        return [
            'configuracao' => $configuracao,
            'logo_base64' => $logoBase64,
            'data_emissao' => Carbon::now()->format('d/m/Y H:i:s'),
        ];
    }

    /**
     * Gera PDF do Dashboard
     */
    public function pdfDashboard(Request $request)
    {
        try {
            $user = auth()->user();
            // Carregar relacionamentos do usuário se necessário
            if ($user && $user->medico_id && !$user->relationLoaded('medico')) {
                $user->load('medico.hospital');
            }
            $dadosComuns = $this->prepararDadosComunsPdf($user);
            
            // Buscar dados do dashboard
            $dashboardResponse = $this->dashboard($request);
            $dashboardData = json_decode($dashboardResponse->getContent(), true);
            
            $data = array_merge($dadosComuns, [
                'data' => $dashboardData,
                'data_inicio' => $dashboardData['data_inicio'],
                'data_fim' => $dashboardData['data_fim'],
            ]);
            
            $pdf = Pdf::loadView('relatorios.dashboard', $data);
            $nomeArquivo = 'dashboard-' . Carbon::now()->format('YmdHis') . '.pdf';
            
            return $pdf->stream($nomeArquivo);
        } catch (\Exception $e) {
            return response()->json([
                'message' => 'Erro ao gerar PDF do dashboard',
                'error' => config('app.debug') ? $e->getMessage() : 'Erro interno do servidor'
            ], 500);
        }
    }

    /**
     * Gera PDF de Demanda por Especialidade
     */
    public function pdfDemanda(Request $request)
    {
        try {
            $user = auth()->user();
            // Carregar relacionamentos do usuário se necessário
            if ($user && $user->medico_id && !$user->relationLoaded('medico')) {
                $user->load('medico.hospital');
            }
            $dadosComuns = $this->prepararDadosComunsPdf($user);
            
            // Buscar dados de demanda
            $demandaResponse = $this->demandaEspecialidade($request);
            $demandaData = json_decode($demandaResponse->getContent(), true);
            
            $data = array_merge($dadosComuns, [
                'data' => $demandaData,
                'data_inicio' => $demandaData['periodo']['data_inicio'],
                'data_fim' => $demandaData['periodo']['data_fim'],
            ]);
            
            $pdf = Pdf::loadView('relatorios.demanda', $data);
            $nomeArquivo = 'demanda-especialidade-' . Carbon::now()->format('YmdHis') . '.pdf';
            
            return $pdf->stream($nomeArquivo);
        } catch (\Exception $e) {
            return response()->json([
                'message' => 'Erro ao gerar PDF de demanda',
                'error' => config('app.debug') ? $e->getMessage() : 'Erro interno do servidor'
            ], 500);
        }
    }

    /**
     * Gera PDF de Tempo de Espera
     */
    public function pdfTempoEspera(Request $request)
    {
        try {
            $user = auth()->user();
            // Carregar relacionamentos do usuário se necessário
            if ($user && $user->medico_id && !$user->relationLoaded('medico')) {
                $user->load('medico.hospital');
            }
            $dadosComuns = $this->prepararDadosComunsPdf($user);
            
            // Buscar dados de tempo de espera
            $tempoResponse = $this->tempoEspera($request);
            $tempoData = json_decode($tempoResponse->getContent(), true);
            
            $data = array_merge($dadosComuns, [
                'data' => $tempoData,
                'data_inicio' => $tempoData['periodo']['data_inicio'],
                'data_fim' => $tempoData['periodo']['data_fim'],
            ]);
            
            $pdf = Pdf::loadView('relatorios.tempo-espera', $data);
            $nomeArquivo = 'tempo-espera-' . Carbon::now()->format('YmdHis') . '.pdf';
            
            return $pdf->stream($nomeArquivo);
        } catch (\Exception $e) {
            return response()->json([
                'message' => 'Erro ao gerar PDF de tempo de espera',
                'error' => config('app.debug') ? $e->getMessage() : 'Erro interno do servidor'
            ], 500);
        }
    }

    /**
     * Gera PDF de Produtividade
     */
    public function pdfProdutividade(Request $request)
    {
        try {
            $user = auth()->user();
            // Carregar relacionamentos do usuário se necessário
            if ($user && $user->medico_id && !$user->relationLoaded('medico')) {
                $user->load('medico.hospital');
            }
            $dadosComuns = $this->prepararDadosComunsPdf($user);
            
            // Buscar dados de produtividade
            $produtividadeResponse = $this->produtividade($request);
            $produtividadeData = json_decode($produtividadeResponse->getContent(), true);
            
            $data = array_merge($dadosComuns, [
                'data' => $produtividadeData,
                'data_inicio' => $produtividadeData['periodo']['data_inicio'],
                'data_fim' => $produtividadeData['periodo']['data_fim'],
            ]);
            
            $pdf = Pdf::loadView('relatorios.produtividade', $data);
            $nomeArquivo = 'produtividade-' . Carbon::now()->format('YmdHis') . '.pdf';
            
            return $pdf->stream($nomeArquivo);
        } catch (\Exception $e) {
            return response()->json([
                'message' => 'Erro ao gerar PDF de produtividade',
                'error' => config('app.debug') ? $e->getMessage() : 'Erro interno do servidor'
            ], 500);
        }
    }

    /**
     * Gera PDF de Campanhas de Cirurgia
     */
    public function pdfCampanhasCirurgia(Request $request)
    {
        try {
            $user = auth()->user();
            // Carregar relacionamentos do usuário se necessário
            if ($user && $user->medico_id && !$user->relationLoaded('medico')) {
                $user->load('medico.hospital');
            }
            $dadosComuns = $this->prepararDadosComunsPdf($user);
            
            // Buscar dados de campanhas de cirurgia
            $cirurgiaResponse = $this->relatoriosCampanhasCirurgia($request);
            $cirurgiaData = json_decode($cirurgiaResponse->getContent(), true);
            
            $tipo = $request->get('tipo', 'aptos');
            $tipoLabel = match($tipo) {
                'aptos' => 'Pacientes APTOS',
                'nao_aptos' => 'Pacientes NÃO APTOS',
                'complicacoes' => 'Complicações Pós-operatórias',
                'sucessos' => 'Sucessos (Alta Médica)',
                default => 'Relatório de Campanhas de Cirurgia'
            };
            
            $data = array_merge($dadosComuns, [
                'data' => $cirurgiaData,
                'tipo' => $tipo,
                'tipo_label' => $tipoLabel,
                'data_inicio' => $cirurgiaData['periodo']['data_inicio'] ?? '',
                'data_fim' => $cirurgiaData['periodo']['data_fim'] ?? '',
            ]);
            
            $pdf = Pdf::loadView('relatorios.campanhas-cirurgia', $data);
            $nomeArquivo = 'campanhas-cirurgia-' . $tipo . '-' . Carbon::now()->format('YmdHis') . '.pdf';
            
            return $pdf->stream($nomeArquivo);
        } catch (\Exception $e) {
            return response()->json([
                'message' => 'Erro ao gerar PDF de campanhas de cirurgia',
                'error' => config('app.debug') ? $e->getMessage() : 'Erro interno do servidor'
            ], 500);
        }
    }
}

