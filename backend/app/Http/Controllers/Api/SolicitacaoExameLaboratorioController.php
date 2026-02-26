<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\SolicitacaoExameLaboratorio;
use App\Models\AuditLog;
use App\Services\RupeService;
use App\Traits\Auditable;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Carbon\Carbon;

class SolicitacaoExameLaboratorioController extends Controller
{
    use Auditable;

    /**
     * Listar exames com RUPE gerado (para módulo financeiro)
     */
    public function indexComRupe(Request $request)
    {
        try {
            $user = auth()->user();
            
            if (!$user) {
                return response()->json(['message' => 'Unauthenticated.'], 401);
            }

            $query = SolicitacaoExameLaboratorio::with([
                'paciente:id,nome,nif,email,telefone',
                'exame:id,nome,codigo',
                'medicoSolicitante:id,nome,crm',
                'hospital:id,nome,tipo',
                'consulta:id,data_consulta,hora_consulta',
            ])
            ->where('status', 'aceite_laboratorio') // Apenas exames aceitos na triagem
            ->where(function($q) {
                // Exames com RUPE gerado OU exames de hospitais que não cobram (sem RUPE)
                $q->where(function($subQ) {
                    $subQ->where('rupe_gerado', true)
            ->whereNotNull('numero_rupe');
                })
                ->orWhere(function($subQ) {
                    // Exames sem RUPE (de hospitais que não cobram)
                    $subQ->where(function($sq) {
                        $sq->where('rupe_gerado', false)
                           ->orWhereNull('rupe_gerado')
                           ->orWhereNull('numero_rupe');
                    });
                });
            });

            // Filtros por papel do usuário
            if ($user->isAdminMaster()) {
                // Admin master vê tudo
            } elseif ($user->isAdminOnly() && $user->hospital_id) {
                $query->where('hospital_id', $user->hospital_id);
            } elseif ($user->isGestor() && $user->hospital_id) {
                $query->where('hospital_id', $user->hospital_id);
            } elseif ($user->isContabilista() && $user->hospital_id) {
                $query->where('hospital_id', $user->hospital_id);
            } elseif ($user->role === 'atendente' && $user->hospital_id) {
                $query->where('hospital_id', $user->hospital_id);
            } else {
                return response()->json(['message' => 'Unauthorized.'], 403);
            }

            // Filtros de busca
            if ($request->has('search')) {
                $search = $request->search;
                $query->where(function($q) use ($search) {
                    $q->whereHas('paciente', function($p) use ($search) {
                        $p->where('nome', 'LIKE', "%{$search}%")
                          ->orWhere('nif', 'LIKE', "%{$search}%");
                    })
                    ->orWhere('numero_rupe', 'LIKE', "%{$search}%")
                    ->orWhere('numero_dc', 'LIKE', "%{$search}%");
                });
            }

            // Filtro por estado do RUPE
            if ($request->has('estado_rupe')) {
                if ($request->estado_rupe === 'sem_rupe') {
                    $query->where(function($q) {
                        $q->where('rupe_gerado', false)
                          ->orWhereNull('numero_rupe');
                    });
                } else {
                    $query->where('estado_rupe', $request->estado_rupe);
                }
            }
            // Removido filtro padrão - mostrar todos os RUPEs (incluindo pagos)

            // Filtro por intervalo de datas
            if ($request->has('data_inicio')) {
                $query->whereDate('data_geracao_rupe', '>=', $request->data_inicio);
            }

            if ($request->has('data_fim')) {
                $query->whereDate('data_geracao_rupe', '<=', $request->data_fim);
            }

            // Filtro por status do exame
            if ($request->has('status')) {
                $query->where('status', $request->status);
            }

            // Ordenação
            $sortBy = $request->get('sort_by', 'data_geracao_rupe');
            $sortDir = $request->get('sort_dir', 'desc');
            $query->orderBy($sortBy, $sortDir);

            $exames = $query->get();

            // Agrupar exames por bulk_group_id (requisições)
            // Se não tiver bulk_group_id, cada exame é sua própria requisição
            $gruposRequisicoes = [];
            $examesSemGrupo = [];
            
            foreach ($exames as $exame) {
                $grupoId = $exame->bulk_group_id;
                
                if ($grupoId) {
                    if (!isset($gruposRequisicoes[$grupoId])) {
                        $gruposRequisicoes[$grupoId] = [
                            'bulk_group_id' => $grupoId,
                            'exames' => [],
                            'primeiro_exame' => null, // Para pegar dados comuns (paciente, RUPE, etc)
                        ];
                    }
                    $gruposRequisicoes[$grupoId]['exames'][] = $exame;
                    if (!$gruposRequisicoes[$grupoId]['primeiro_exame']) {
                        $gruposRequisicoes[$grupoId]['primeiro_exame'] = $exame;
                    }
                } else {
                    // Exames sem grupo são tratados como requisições individuais
                    $examesSemGrupo[] = $exame;
                }
            }
            
            // Serializar requisições agrupadas
            $requisicoes = [];
            
            // Adicionar requisições agrupadas
            foreach ($gruposRequisicoes as $grupoId => $grupo) {
                $primeiroExame = $grupo['primeiro_exame'];
                $examesGrupo = $grupo['exames'];
                
                // Calcular totais
                $totalExames = count($examesGrupo);
                // IMPORTANTE: Quando exames estão agrupados, todos recebem o mesmo valor_rupe (valor total do grupo)
                // Não devemos somar os valores, mas sim usar o valor de um único exame do grupo
                $totalValor = $primeiroExame->valor_rupe ?? 0;
                
                // Serializar exames do grupo
                $examesSerializados = collect($examesGrupo)->map(function($exame) {
                    return [
                        'id' => $exame->id,
                        'exame' => $exame->exame ? [
                            'id' => $exame->exame->id,
                            'nome' => $exame->exame->nome,
                            'codigo' => $exame->exame->codigo,
                        ] : null,
                        'status' => $exame->status,
                        'urgente' => $exame->urgente,
                    ];
                })->toArray();
                
                $requisicoes[] = [
                    'id' => $grupoId, // Usar bulk_group_id como ID da requisição
                    'bulk_group_id' => $grupoId,
                    'numero_rupe' => $primeiroExame->numero_rupe,
                    'numero_dc' => $primeiroExame->numero_dc,
                    'valor_rupe' => $totalValor,
                    'codigo_imposto_rupe' => $primeiroExame->codigo_imposto_rupe,
                    'data_vencimento_rupe' => $primeiroExame->data_vencimento_rupe?->format('Y-m-d'),
                    'rupe_gerado' => $primeiroExame->rupe_gerado,
                    'estado_rupe' => $primeiroExame->estado_rupe,
                    'hospital_cobra_exame' => \App\Models\ConfiguracaoSistema::getValor('hospital_cobra_exame', $primeiroExame->hospital_id, false),
                    'data_geracao_rupe' => $primeiroExame->data_geracao_rupe?->format('Y-m-d H:i:s'),
                    'data_solicitacao' => $primeiroExame->data_solicitacao?->format('Y-m-d'),
                    'total_exames' => $totalExames,
                    'paciente' => $primeiroExame->paciente ? [
                        'id' => $primeiroExame->paciente->id,
                        'nome' => $primeiroExame->paciente->nome,
                        'nif' => $primeiroExame->paciente->nif,
                        'telefone' => $primeiroExame->paciente->telefone,
                    ] : null,
                    'medico_solicitante' => $primeiroExame->medicoSolicitante ? [
                        'id' => $primeiroExame->medicoSolicitante->id,
                        'nome' => $primeiroExame->medicoSolicitante->nome,
                        'crm' => $primeiroExame->medicoSolicitante->crm,
                    ] : null,
                    'hospital' => $primeiroExame->hospital ? [
                        'id' => $primeiroExame->hospital->id,
                        'nome' => $primeiroExame->hospital->nome,
                    ] : null,
                    'consulta' => $primeiroExame->consulta ? [
                        'id' => $primeiroExame->consulta->id,
                        'data_consulta' => $primeiroExame->consulta->data_consulta?->format('Y-m-d'),
                        'hora_consulta' => $primeiroExame->consulta->hora_consulta,
                    ] : null,
                    'exames' => $examesSerializados, // Lista de exames da requisição
                ];
            }
            
            // Adicionar exames sem grupo (requisições individuais)
            foreach ($examesSemGrupo as $exame) {
                $requisicoes[] = [
                    'id' => $exame->id, // Usar ID do exame como ID da requisição
                    'bulk_group_id' => null,
                    'numero_rupe' => $exame->numero_rupe,
                    'numero_dc' => $exame->numero_dc,
                    'valor_rupe' => $exame->valor_rupe,
                    'codigo_imposto_rupe' => $exame->codigo_imposto_rupe,
                    'data_vencimento_rupe' => $exame->data_vencimento_rupe?->format('Y-m-d'),
                    'rupe_gerado' => $exame->rupe_gerado,
                    'estado_rupe' => $exame->estado_rupe,
                    'hospital_cobra_exame' => \App\Models\ConfiguracaoSistema::getValor('hospital_cobra_exame', $exame->hospital_id, false),
                    'data_geracao_rupe' => $exame->data_geracao_rupe?->format('Y-m-d H:i:s'),
                    'data_solicitacao' => $exame->data_solicitacao?->format('Y-m-d'),
                    'total_exames' => 1,
                    'paciente' => $exame->paciente ? [
                        'id' => $exame->paciente->id,
                        'nome' => $exame->paciente->nome,
                        'nif' => $exame->paciente->nif,
                        'telefone' => $exame->paciente->telefone,
                    ] : null,
                    'exame' => $exame->exame ? [
                        'id' => $exame->exame->id,
                        'nome' => $exame->exame->nome,
                        'codigo' => $exame->exame->codigo,
                    ] : null,
                    'medico_solicitante' => $exame->medicoSolicitante ? [
                        'id' => $exame->medicoSolicitante->id,
                        'nome' => $exame->medicoSolicitante->nome,
                        'crm' => $exame->medicoSolicitante->crm,
                    ] : null,
                    'hospital' => $exame->hospital ? [
                        'id' => $exame->hospital->id,
                        'nome' => $exame->hospital->nome,
                    ] : null,
                    'consulta' => $exame->consulta ? [
                        'id' => $exame->consulta->id,
                        'data_consulta' => $exame->consulta->data_consulta?->format('Y-m-d'),
                        'hora_consulta' => $exame->consulta->hora_consulta,
                    ] : null,
                    'exames' => [[
                        'id' => $exame->id,
                        'exame' => $exame->exame ? [
                            'id' => $exame->exame->id,
                            'nome' => $exame->exame->nome,
                            'codigo' => $exame->exame->codigo,
                        ] : null,
                        'status' => $exame->status,
                        'urgente' => $exame->urgente,
                    ]],
                ];
            }

            return response()->json(['data' => $requisicoes], 200);
        } catch (\Exception $e) {
            Log::error('Erro ao listar exames com RUPE: ' . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
                'file' => $e->getFile(),
                'line' => $e->getLine(),
            ]);

            return response()->json([
                'message' => 'Erro ao listar exames com RUPE',
                'error' => $e->getMessage()
            ], 500);
        }
    }

    /**
     * Pagar RUPE de um exame
     */
    public function pagarRupe(Request $request, $id)
    {
        try {
            $user = auth()->user();
            
            // Verificar permissões: apenas admin, gestor, contabilista e atendente podem pagar RUPE
            if (!$user || (
                !$user->isAdminMaster() && 
                !$user->isAdminOnly() && 
                !$user->isGestor() && 
                !$user->isContabilista() && 
                $user->role !== 'atendente'
            )) {
                return response()->json([
                    'message' => 'Você não tem permissão para pagar RUPE',
                    'errors' => ['permission' => ['Apenas administradores, gestores, contabilistas e atendentes podem pagar RUPE']]
                ], 403);
            }
            
            $exame = SolicitacaoExameLaboratorio::with(['paciente', 'exame', 'medicoSolicitante', 'hospital'])->findOrFail($id);
            
            // Verificar se o hospital cobra exames
            $hospitalCobraExame = \App\Models\ConfiguracaoSistema::getValor('hospital_cobra_exame', $exame->hospital_id, false);
            
            // Se o hospital cobra, precisa ter RUPE gerado
            if ($hospitalCobraExame && (!$exame->rupe_gerado || !$exame->numero_rupe)) {
                return response()->json([
                    'message' => 'Este exame não possui RUPE gerado',
                    'errors' => ['rupe' => ['É necessário gerar RUPE antes de pagar']]
                ], 422);
            }
            
            // Se o hospital não cobra, apenas confirmar (sem pagamento)
            if (!$hospitalCobraExame) {
                // Atualizar status para em_processamento (disponível no laboratório)
                $exame->update(['status' => 'em_processamento']);
                
                // Registrar auditoria
                try {
                    \App\Models\AuditLog::create([
                        'usuario_id' => $user->id,
                        'ip_address' => $request->ip(),
                        'user_agent' => $request->userAgent(),
                        'auditable_type' => get_class($exame),
                        'auditable_id' => $exame->id,
                        'event' => 'updated',
                        'model' => class_basename($exame),
                        'action' => 'confirmar_exame_sem_cobranca',
                        'old_values' => ['status' => 'aceite_laboratorio'],
                        'new_values' => ['status' => 'em_processamento'],
                        'changes' => ['status' => ['old' => 'aceite_laboratorio', 'new' => 'em_processamento']],
                        'url' => $request->fullUrl(),
                        'method' => $request->method(),
                        'request_data' => [],
                        'hospital_id' => $exame->hospital_id,
                        'status' => 'success',
                        'description' => "Exame confirmado no financeiro (hospital não cobra). Disponível no laboratório.",
                        'error_message' => null,
                    ]);
                } catch (\Exception $e) {
                    Log::warning('Erro ao registrar auditoria de confirmação de exame sem cobrança', [
                        'exame_id' => $exame->id,
                        'error' => $e->getMessage(),
                    ]);
                }
                
                return response()->json([
                    'message' => 'Exame confirmado com sucesso. Disponível no laboratório.',
                    'exame' => $exame->load(['paciente', 'exame', 'medicoSolicitante', 'hospital']),
                ], 200);
            }

            // Verificar se o RUPE já está pago
            $estadoRupeAtual = $exame->estado_rupe ?? 'E';
            if ($estadoRupeAtual === 'P') {
                return response()->json([
                    'message' => 'Este RUPE já está pago',
                    'errors' => ['rupe' => ['O RUPE já foi marcado como pago']]
                ], 422);
            }

            // Verificar se o RUPE está cancelado ou anulado
            if ($estadoRupeAtual === 'C' || $estadoRupeAtual === 'A') {
                return response()->json([
                    'message' => 'Não é possível pagar um RUPE cancelado ou anulado',
                    'errors' => ['rupe' => ['O RUPE está ' . ($estadoRupeAtual === 'C' ? 'CANCELADO' : 'ANULADO')]]
                ], 422);
            }

            // Validar dados do request
            $validator = Validator::make($request->all(), [
                'balcao_pagamento' => 'nullable|string|max:255',
                'banco_pagamento' => 'nullable|string|max:255',
                'autenticacao' => 'nullable|string|max:255',
                'observacao' => 'nullable|string|max:500',
            ]);

            if ($validator->fails()) {
                return response()->json(['errors' => $validator->errors()], 422);
            }

            // Preparar dados para pagar RUPE
            $hospitalIdRupe = $exame->hospital_id ?? null;
            $rupeService = new RupeService($hospitalIdRupe);
            
            $dadosPagamento = [
                'balcao_pagamento' => $request->input('balcao_pagamento', ''),
                'banco_pagamento' => $request->input('banco_pagamento', ''),
                'autenticacao' => $request->input('autenticacao', ''),
                'observacao' => $request->input('observacao', 'Pagamento realizado'),
            ];

            // Pagar RUPE na API
            $resultado = $rupeService->pagarRupe($exame->numero_rupe, $dadosPagamento);

            if (!$resultado['success']) {
                return response()->json([
                    'message' => 'Erro ao pagar RUPE',
                    'error' => $resultado['message'] ?? 'Erro desconhecido',
                ], 500);
            }

            // Consultar o estado do RUPE após pagamento para confirmar
            try {
                $consultaEstado = $rupeService->consultarRupe($exame->numero_rupe);
                if ($consultaEstado['success'] && isset($consultaEstado['data'])) {
                    $rupeData = $consultaEstado['data'];
                    if (isset($rupeData['DC']['DCItem'][0])) {
                        $dcItem = $rupeData['DC']['DCItem'][0];
                        $estadoRupe = $dcItem['sitDC'] ?? 'P';
                        $estadoRupeDescricao = $dcItem['sitDescr'] ?? 'PAGA';
                    } else {
                        $estadoRupe = 'P';
                        $estadoRupeDescricao = 'PAGA';
                    }
                } else {
                    $estadoRupe = 'P';
                    $estadoRupeDescricao = 'PAGA';
                }
            } catch (\Exception $e) {
                Log::warning('Erro ao consultar estado do RUPE após pagamento', [
                    'numero_rupe' => $exame->numero_rupe,
                    'exame_id' => $exame->id,
                    'error' => $e->getMessage(),
                ]);
                // Usar valores padrão se falhar
                $estadoRupe = 'P';
                $estadoRupeDescricao = 'PAGA';
            }
            
            // Atualizar estado do RUPE no exame e em todos os exames do mesmo grupo (bulk_group_id)
            // E mudar status para em_processamento para aparecer no laboratório
            DB::beginTransaction();
            try {
                if ($exame->bulk_group_id) {
                    // Atualizar todos os exames com o mesmo bulk_group_id e numero_rupe
                    SolicitacaoExameLaboratorio::where('bulk_group_id', $exame->bulk_group_id)
                        ->where('numero_rupe', $exame->numero_rupe)
                        ->update([
                            'estado_rupe' => $estadoRupe,
                            'status' => 'em_processamento' // Disponível no laboratório após pagamento
                        ]);
                } else {
                    // Atualizar apenas o exame individual
                    $exame->estado_rupe = $estadoRupe;
                    $exame->status = 'em_processamento'; // Disponível no laboratório após pagamento
                    $exame->save();
                }
                DB::commit();
            } catch (\Exception $e) {
                DB::rollBack();
                Log::error('Erro ao atualizar estado do RUPE', [
                    'exame_id' => $exame->id,
                    'bulk_group_id' => $exame->bulk_group_id,
                    'error' => $e->getMessage(),
                ]);
                throw $e;
            }

            // Registrar auditoria
            try {
                AuditLog::create([
                    'usuario_id' => $user->id,
                    'ip_address' => $request->ip(),
                    'user_agent' => $request->userAgent(),
                    'auditable_type' => get_class($exame),
                    'auditable_id' => $exame->id,
                    'event' => 'updated',
                    'model' => class_basename($exame),
                    'action' => 'pagar_rupe_exame',
                    'old_values' => ['estado_rupe' => $estadoRupeAtual],
                    'new_values' => ['estado_rupe' => $estadoRupe],
                    'changes' => ['estado_rupe' => ['old' => $estadoRupeAtual, 'new' => $estadoRupe]],
                    'url' => $request->fullUrl(),
                    'method' => $request->method(),
                    'request_data' => $dadosPagamento,
                    'hospital_id' => $exame->hospital_id,
                    'status' => 'success',
                    'description' => "RUPE {$exame->numero_rupe} pago com sucesso. Estado: {$estadoRupeDescricao}",
                    'error_message' => null,
                ]);
            } catch (\Exception $e) {
                Log::warning('Erro ao registrar auditoria de pagamento RUPE do exame', [
                    'exame_id' => $exame->id,
                    'error' => $e->getMessage(),
                ]);
            }
            
            return response()->json([
                'message' => 'RUPE pago com sucesso',
                'rupe' => [
                    'numero_rupe' => $exame->numero_rupe,
                    'numero_dc' => $exame->numero_dc,
                    'estado' => $estadoRupe,
                    'estado_descricao' => $estadoRupeDescricao,
                ],
                'exame' => $exame->load(['paciente', 'exame', 'medicoSolicitante', 'hospital']),
            ], 200);
        } catch (\Illuminate\Database\Eloquent\ModelNotFoundException $e) {
            return response()->json([
                'message' => 'Exame não encontrado'
            ], 404);
        } catch (\Exception $e) {
            Log::error('Erro ao pagar RUPE do exame: ' . $e->getMessage(), [
                'exame_id' => $id,
                'trace' => $e->getTraceAsString(),
                'file' => $e->getFile(),
                'line' => $e->getLine(),
            ]);

            return response()->json([
                'message' => 'Erro ao pagar RUPE do exame',
                'error' => $e->getMessage()
            ], 500);
        }
    }
}
