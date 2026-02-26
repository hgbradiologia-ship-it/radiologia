<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\SolicitacaoExameLaboratorio;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Carbon\Carbon;
use Illuminate\Support\Facades\DB;

class RelatorioLaboratorioController extends Controller
{
    /**
     * Relatório de exames por status
     */
    public function porStatus(Request $request)
    {
        try {
            $user = auth()->user();
            
            if (!$user) {
                return response()->json(['message' => 'Usuário não autenticado'], 401);
            }

            // Filtros de data
            $dataInicio = $request->has('data_inicio') 
                ? Carbon::parse($request->data_inicio)->startOfDay()
                : Carbon::now()->subMonths(3)->startOfDay();
            
            $dataFim = $request->has('data_fim')
                ? Carbon::parse($request->data_fim)->endOfDay()
                : Carbon::now()->endOfDay();

            $query = SolicitacaoExameLaboratorio::query()
                ->whereBetween('data_solicitacao', [$dataInicio, $dataFim]);

            // Filtrar por hospital (exceto admin_master)
            if ($user->hospital_id && !$user->isAdminMaster()) {
                $query->where('hospital_id', $user->hospital_id);
            }

            // Agrupar por status
            $porStatus = $query->selectRaw('status, COUNT(*) as total')
                ->groupBy('status')
                ->orderByRaw("
                    CASE status
                        WHEN 'solicitado_medico' THEN 1
                        WHEN 'aceite_laboratorio' THEN 2
                        WHEN 'agendado_laboratorio' THEN 3
                        WHEN 'em_processamento' THEN 4
                        WHEN 'concluido' THEN 5
                        WHEN 'nao_realizado_indisponibilidade' THEN 6
                        WHEN 'cancelado_apos_aceite' THEN 7
                        ELSE 8
                    END
                ")
                ->get()
                ->map(function($item) {
                    return [
                        'status' => $item->status,
                        'label' => $this->getStatusLabel($item->status),
                        'total' => $item->total,
                    ];
                });

            $total = $query->count();

            return response()->json([
                'data' => $porStatus,
                'total' => $total,
                'periodo' => [
                    'inicio' => $dataInicio->format('Y-m-d'),
                    'fim' => $dataFim->format('Y-m-d'),
                ],
            ]);
        } catch (\Exception $e) {
            Log::error('Erro ao gerar relatório por status: ' . $e->getMessage());
            return response()->json([
                'message' => 'Erro ao gerar relatório',
                'error' => config('app.debug') ? $e->getMessage() : 'Erro interno do servidor'
            ], 500);
        }
    }

    /**
     * Relatório de exames por período (mensal)
     */
    public function porPeriodo(Request $request)
    {
        try {
            $user = auth()->user();
            
            if (!$user) {
                return response()->json(['message' => 'Usuário não autenticado'], 401);
            }

            $meses = $request->get('meses', 6); // Padrão: últimos 6 meses
            $periodos = [];

            for ($i = $meses - 1; $i >= 0; $i--) {
                $dataInicio = Carbon::now()->subMonths($i)->startOfMonth();
                $dataFim = Carbon::now()->subMonths($i)->endOfMonth();
                
                $query = SolicitacaoExameLaboratorio::query()
                    ->whereBetween('data_solicitacao', [$dataInicio, $dataFim]);

                // Filtrar por hospital
                if ($user->hospital_id && !$user->isAdminMaster()) {
                    $query->where('hospital_id', $user->hospital_id);
                }

                $periodos[] = [
                    'mes' => $dataInicio->format('Y-m'),
                    'mes_label' => $dataInicio->format('M/Y'),
                    'solicitado_medico' => (clone $query)->where('status', 'solicitado_medico')->count(),
                    'aceite_laboratorio' => (clone $query)->where('status', 'aceite_laboratorio')->count(),
                    'agendado_laboratorio' => (clone $query)->where('status', 'agendado_laboratorio')->count(),
                    'em_processamento' => (clone $query)->where('status', 'em_processamento')->count(),
                    'concluido' => (clone $query)->where('status', 'concluido')->count(),
                    'nao_realizado_indisponibilidade' => (clone $query)->where('status', 'nao_realizado_indisponibilidade')->count(),
                    'cancelado_apos_aceite' => (clone $query)->where('status', 'cancelado_apos_aceite')->count(),
                    'total' => (clone $query)->count(),
                ];
            }

            return response()->json([
                'data' => $periodos,
                'meses' => $meses,
            ]);
        } catch (\Exception $e) {
            Log::error('Erro ao gerar relatório por período: ' . $e->getMessage());
            return response()->json([
                'message' => 'Erro ao gerar relatório',
                'error' => config('app.debug') ? $e->getMessage() : 'Erro interno do servidor'
            ], 500);
        }
    }

    /**
     * Relatório de exames recusados com motivos
     */
    public function recusados(Request $request)
    {
        try {
            $user = auth()->user();
            
            if (!$user) {
                return response()->json(['message' => 'Usuário não autenticado'], 401);
            }

            // Filtros de data
            $dataInicio = $request->has('data_inicio') 
                ? Carbon::parse($request->data_inicio)->startOfDay()
                : Carbon::now()->subMonths(3)->startOfDay();
            
            $dataFim = $request->has('data_fim')
                ? Carbon::parse($request->data_fim)->endOfDay()
                : Carbon::now()->endOfDay();

            $query = SolicitacaoExameLaboratorio::query()
                ->where('status', 'nao_realizado_indisponibilidade')
                ->whereNotNull('motivo_recusa')
                ->whereBetween('data_solicitacao', [$dataInicio, $dataFim])
                ->with(['paciente:id,nome', 'exame:id,nome,codigo', 'medicoSolicitante:id,nome']);

            // Filtrar por hospital
            if ($user->hospital_id && !$user->isAdminMaster()) {
                $query->where('hospital_id', $user->hospital_id);
            }

            // Paginação
            $perPage = $request->get('per_page', 50);
            $recusados = $query->orderBy('data_solicitacao', 'desc')
                ->paginate($perPage);

            return response()->json($recusados);
        } catch (\Exception $e) {
            Log::error('Erro ao gerar relatório de recusados: ' . $e->getMessage());
            return response()->json([
                'message' => 'Erro ao gerar relatório',
                'error' => config('app.debug') ? $e->getMessage() : 'Erro interno do servidor'
            ], 500);
        }
    }

    /**
     * Relatório de taxa de realização
     */
    public function taxaRealizacao(Request $request)
    {
        try {
            $user = auth()->user();
            
            if (!$user) {
                return response()->json(['message' => 'Usuário não autenticado'], 401);
            }

            // Filtros de data
            $dataInicio = $request->has('data_inicio') 
                ? Carbon::parse($request->data_inicio)->startOfDay()
                : Carbon::now()->subMonths(3)->startOfDay();
            
            $dataFim = $request->has('data_fim')
                ? Carbon::parse($request->data_fim)->endOfDay()
                : Carbon::now()->endOfDay();

            $query = SolicitacaoExameLaboratorio::query()
                ->whereBetween('data_solicitacao', [$dataInicio, $dataFim]);

            // Filtrar por hospital
            if ($user->hospital_id && !$user->isAdminMaster()) {
                $query->where('hospital_id', $user->hospital_id);
            }

            $totalSolicitado = (clone $query)->where('status', 'solicitado_medico')->count();
            $totalAceite = (clone $query)->where('status', 'aceite_laboratorio')->count();
            $totalAgendado = (clone $query)->where('status', 'agendado_laboratorio')->count();
            $totalConcluido = (clone $query)->where('status', 'concluido')->count();
            $totalRecusado = (clone $query)->where('status', 'nao_realizado_indisponibilidade')->count();
            $totalGeral = (clone $query)->count();

            // Taxa de aceitação (aceitos + agendados) / solicitados
            $taxaAceitacao = $totalSolicitado > 0 
                ? (($totalAceite + $totalAgendado) / $totalSolicitado) * 100 
                : 0;

            // Taxa de realização (concluídos) / (aceitos + agendados)
            $totalAceitosOuAgendados = $totalAceite + $totalAgendado;
            $taxaRealizacao = $totalAceitosOuAgendados > 0
                ? ($totalConcluido / $totalAceitosOuAgendados) * 100
                : 0;

            // Taxa de recusa
            $taxaRecusa = $totalSolicitado > 0
                ? ($totalRecusado / $totalSolicitado) * 100
                : 0;

            return response()->json([
                'periodo' => [
                    'inicio' => $dataInicio->format('Y-m-d'),
                    'fim' => $dataFim->format('Y-m-d'),
                ],
                'totais' => [
                    'solicitado' => $totalSolicitado,
                    'aceite' => $totalAceite,
                    'agendado' => $totalAgendado,
                    'concluido' => $totalConcluido,
                    'recusado' => $totalRecusado,
                    'geral' => $totalGeral,
                ],
                'taxas' => [
                    'aceitacao' => round($taxaAceitacao, 2),
                    'realizacao' => round($taxaRealizacao, 2),
                    'recusa' => round($taxaRecusa, 2),
                ],
            ]);
        } catch (\Exception $e) {
            Log::error('Erro ao gerar relatório de taxa de realização: ' . $e->getMessage());
            return response()->json([
                'message' => 'Erro ao gerar relatório',
                'error' => config('app.debug') ? $e->getMessage() : 'Erro interno do servidor'
            ], 500);
        }
    }

    /**
     * Helper para obter label do status
     */
    private function getStatusLabel($status)
    {
        $labels = [
            'solicitado_medico' => 'Pendente Triagem',
            'aceite_laboratorio' => 'Aceito pelo Laboratório',
            'agendado_laboratorio' => 'Agendado pelo Laboratório',
            'nao_realizado_indisponibilidade' => 'Recusado - Indisponibilidade',
            'em_processamento' => 'Em Processamento',
            'concluido' => 'Concluído',
            'cancelado_apos_aceite' => 'Cancelado após Aceite',
            // Estados antigos (compatibilidade)
            'solicitado' => 'Solicitado',
            'agendado' => 'Agendado',
            'em_andamento' => 'Em Andamento',
            'cancelado' => 'Cancelado',
        ];

        return $labels[$status] ?? $status;
    }
}

