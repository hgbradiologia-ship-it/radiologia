<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Hospital;
use App\Models\Consulta;
use App\Models\Especialidade;
use App\Traits\PreparaDadosPdf;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Carbon\Carbon;
use Barryvdh\DomPDF\Facade\Pdf;

class RelatorioEspecialidadesController extends Controller
{
    use PreparaDadosPdf;
    /**
     * Gera relatório PDF com estatísticas de consultas por hospital e especialidade
     */
    public function gerarRelatorio(Request $request)
    {
        try {
            $user = auth()->user();
            
            if (!$user) {
                return response()->json([
                    'message' => 'Unauthenticated.'
                ], 401);
            }

            // Filtros opcionais
            $dataInicio = $request->input('data_inicio') 
                ? Carbon::parse($request->input('data_inicio'))->startOfDay()
                : null;
            $dataFim = $request->input('data_fim') 
                ? Carbon::parse($request->input('data_fim'))->endOfDay()
                : null;
            $hospitalId = $request->input('hospital_id');

            // Query base de consultas com joins
            $queryConsultas = DB::table('consultas')
                ->join('medicos', 'consultas.medico_id', '=', 'medicos.id')
                ->join('hospitais', 'consultas.hospital_id', '=', 'hospitais.id');

            // Aplicar filtros de permissão
            if ($user->isAdminMaster()) {
                // Admin master vê tudo
            } elseif ($user->isAdminOnly() && $user->hospital_id) {
                $queryConsultas->where(function($q) use ($user) {
                    $q->where('consultas.hospital_destino_id', $user->hospital_id)
                      ->orWhere('consultas.hospital_id', $user->hospital_id);
                });
            } elseif ($user->isGestor() && $user->hospital_id) {
                $queryConsultas->where('consultas.hospital_id', $user->hospital_id);
            }

            // Aplicar filtros de data
            if ($dataInicio) {
                $queryConsultas->where('consultas.data_consulta', '>=', $dataInicio->format('Y-m-d'));
            }
            if ($dataFim) {
                $queryConsultas->where('consultas.data_consulta', '<=', $dataFim->format('Y-m-d'));
            }

            // Aplicar filtro de hospital específico
            if ($hospitalId) {
                $queryConsultas->where('consultas.hospital_id', $hospitalId);
            }

            // Buscar dados agrupados por hospital e especialidade
            $dados = $queryConsultas
                ->selectRaw('
                    hospitais.id as hospital_id,
                    hospitais.nome as hospital_nome,
                    medicos.especialidade,
                    COUNT(*) as total_consultas,
                    SUM(CASE WHEN consultas.status = "agendada" THEN 1 ELSE 0 END) as total_agendados,
                    SUM(CASE WHEN consultas.status = "confirmada" THEN 1 ELSE 0 END) as total_confirmados,
                    SUM(CASE WHEN consultas.status = "realizada" THEN 1 ELSE 0 END) as total_realizados
                ')
                ->groupBy('hospitais.id', 'hospitais.nome', 'medicos.especialidade')
                ->orderBy('hospitais.nome')
                ->orderBy('medicos.especialidade')
                ->get();

            // Organizar dados por hospital
            $dadosPorHospital = [];
            $totaisGerais = [
                'total_agendados' => 0,
                'total_confirmados' => 0,
                'total_realizados' => 0
            ];

            foreach ($dados as $item) {
                $hospitalId = $item->hospital_id;
                if (!isset($dadosPorHospital[$hospitalId])) {
                    $dadosPorHospital[$hospitalId] = [
                        'hospital_id' => $hospitalId,
                        'hospital_nome' => $item->hospital_nome,
                        'especialidades' => [],
                        'totais' => [
                            'total_agendados' => 0,
                            'total_confirmados' => 0,
                            'total_realizados' => 0
                        ]
                    ];
                }

                // Total atendidos = Total realizados (mesmo valor)
                $totalRealizados = (int)$item->total_realizados;
                
                $dadosPorHospital[$hospitalId]['especialidades'][] = [
                    'especialidade' => $item->especialidade,
                    'total_agendados' => (int)$item->total_agendados,
                    'total_confirmados' => (int)$item->total_confirmados,
                    'total_realizados' => $totalRealizados,
                    'total_atendidos' => $totalRealizados, // Total atendidos = Total realizados
                    'total_consultas' => (int)$item->total_consultas
                ];

                // Acumular totais do hospital
                $dadosPorHospital[$hospitalId]['totais']['total_agendados'] += (int)$item->total_agendados;
                $dadosPorHospital[$hospitalId]['totais']['total_confirmados'] += (int)$item->total_confirmados;
                $dadosPorHospital[$hospitalId]['totais']['total_realizados'] += $totalRealizados;

                // Acumular totais gerais
                $totaisGerais['total_agendados'] += (int)$item->total_agendados;
                $totaisGerais['total_confirmados'] += (int)$item->total_confirmados;
                $totaisGerais['total_realizados'] += $totalRealizados;
            }

            // Preparar dados comuns do cabeçalho (logo, informações institucionais)
            // Converter hospitalId para int ou null se for string vazia
            $hospitalIdParaConfig = !empty($hospitalId) ? (int)$hospitalId : null;
            $dadosComuns = $this->prepararDadosComuns($hospitalIdParaConfig);

            // Calcular total_atendidos para cada hospital (igual a total_realizados)
            // Já foi calculado no loop anterior, apenas garantir que os totais estejam corretos
            foreach ($dadosPorHospital as &$hospital) {
                $hospital['totais']['total_atendidos'] = $hospital['totais']['total_realizados'];
            }
            unset($hospital);
            
            // Calcular totais gerais para atendidos (igual a realizados)
            $totaisGerais['total_atendidos'] = $totaisGerais['total_realizados'];

            // Preparar dados para a view
            $dadosView = [
                'dados_por_hospital' => array_values($dadosPorHospital),
                'totais_gerais' => $totaisGerais,
                'data_inicio' => $dataInicio ? $dataInicio->format('d/m/Y') : 'Início',
                'data_fim' => $dataFim ? $dataFim->format('d/m/Y') : 'Hoje',
                'data_geracao' => Carbon::now()->format('d/m/Y H:i:s'),
                'usuario' => $user->name ?? 'Sistema',
                'configuracao' => $dadosComuns['configuracao'],
                'logo_base64' => $dadosComuns['logo_base64'],
                'data_emissao' => $dadosComuns['data_emissao']
            ];

            // Gerar PDF
            $pdf = Pdf::loadView('documentos.relatorio-especialidades', $dadosView)
                ->setPaper('a4', 'landscape')
                ->setOption('encoding', 'utf-8');

            return $pdf->stream('relatorio-especialidades-' . date('Y-m-d') . '.pdf');

        } catch (\Exception $e) {
            \Log::error('Erro ao gerar relatório de especialidades: ' . $e->getMessage());
            \Log::error($e->getTraceAsString());
            
            return response()->json([
                'message' => 'Erro ao gerar relatório',
                'error' => $e->getMessage()
            ], 500);
        }
    }
}

