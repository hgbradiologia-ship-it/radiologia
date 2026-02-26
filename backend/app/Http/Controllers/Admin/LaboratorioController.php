<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\SolicitacaoExameLaboratorio;
use App\Services\SmsService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\DB;

class LaboratorioController extends Controller
{
    public function index(Request $request)
    {
        try {
            // Verificar autenticação primeiro
            $user = auth()->user();
            
            if (!$user) {
                Log::warning('LaboratorioController@index - Usuário não autenticado');
                return response()->json(['message' => 'Usuário não autenticado'], 401);
            }
            
            Log::info('LaboratorioController@index - Iniciando', [
                'user_id' => $user->id,
                'user_role' => $user->role,
                'hospital_id' => $user->hospital_id,
            ]);
            
            $query = SolicitacaoExameLaboratorio::query();
            
            if ($user->isAdminMaster()) {
                // Admin_master vê todos os exames (sem filtro)
            } elseif ($user->hospital_id) {
                // Todos os usuários (admin, gestor, médico, atendente) veem apenas exames do seu hospital
                // IMPORTANTE: Cada consulta da campanha tem sua própria solicitação de exame isolada
                // O hospital_id da solicitação é definido na criação com base em:
                // - Para consultas de campanha: usa hospital_criador_id do pivot (hospital que criou a consulta)
                //   Cada consulta pertence a um hospital específico, não ao hospital da campanha
                // - Para consultas normais: usa hospital_id da consulta ou do médico
                // - Para atendimentos: usa hospital_id do atendimento
                // Isso garante que cada hospital só vê suas próprias solicitações
                $query->where('hospital_id', $user->hospital_id);
                
                // Filtrar por tipo de hospital:
                // - Hospitais municipais: requisições de atendimentos OU sem consulta/atendimento (criadas na triagem)
                // - Hospitais centrais: requisições de consultas OU sem consulta/atendimento (criadas na triagem)
                try {
                    $hospital = \App\Models\Hospital::find($user->hospital_id);
                    if ($hospital) {
                        if ($hospital->tipo === 'municipal') {
                            // Hospital municipal: requisições de atendimentos OU sem consulta/atendimento (triagem direta)
                            $query->where(function($q) {
                                $q->whereNotNull('atendimento_id')
                                  ->orWhere(function($q2) {
                                      // Exames criados diretamente na triagem (sem consulta nem atendimento)
                                      $q2->whereNull('consulta_id')
                                         ->whereNull('atendimento_id');
                                  });
                            });
                        } elseif ($hospital->tipo === 'central') {
                            // Hospital central: requisições de consultas OU sem consulta/atendimento (triagem direta)
                            $query->where(function($q) {
                                $q->whereNotNull('consulta_id')
                                  ->orWhere(function($q2) {
                                      // Exames criados diretamente na triagem (sem consulta nem atendimento)
                                      $q2->whereNull('consulta_id')
                                         ->whereNull('atendimento_id');
                                  });
                            });
                        }
                    }
                } catch (\Exception $e) {
                    Log::warning('Erro ao buscar hospital do usuário: ' . $e->getMessage(), [
                        'user_id' => $user->id,
                        'hospital_id' => $user->hospital_id
                    ]);
                }
            } else {
                // Usuário sem hospital_id não pode ver nenhum exame
                // Retornar array vazio diretamente
                return response()->json(['data' => []]);
            }

            // Filtros
            // IMPORTANTE: Filtrar por consulta_id ou atendimento_id para garantir isolamento
            if ($request->has('consulta_id') && $request->consulta_id !== '') {
                $query->where('consulta_id', $request->consulta_id)
                      ->whereNull('atendimento_id'); // Garantir que não seja de atendimento
            }

            if ($request->has('atendimento_id') && $request->atendimento_id !== '') {
                $query->where('atendimento_id', $request->atendimento_id)
                      ->whereNull('consulta_id'); // Garantir que não seja de consulta
            }

            // Filtro de banco de urgência
            if ($request->has('banco_urgencia') && $request->banco_urgencia === 'true') {
                // Filtrar apenas exames de atendimentos de urgência
                $query->whereHas('atendimento', function($q) {
                    $q->where('tipo_atendimento', 'urgencia');
                });
            }
            
            // Filtro de campanha
            if ($request->has('campanha') && $request->campanha === 'true') {
                // Filtrar apenas exames de consultas que estão em campanhas
                // Deve ter consulta_id e a consulta deve estar vinculada a uma campanha
                $query->whereNotNull('consulta_id')
                      ->whereHas('consulta', function($q) {
                          $q->whereHas('campanhas');
                      });
            }
            
            // Filtro de status
            // IMPORTANTE: Se não houver filtro de status, mostrar apenas exames na fila do laboratório
            // (aceitos ou agendados), não os pendentes de triagem
            if ($request->has('status') && $request->status !== '') {
                if ($request->status === 'concluido') {
                    // Para status "concluido", incluir também exames com resultado mesmo que não tenham status "concluido"
                    $query->where(function($q) {
                        $q->where('status', 'concluido')
                          ->orWhere(function($q2) {
                              // Exames com resultado (texto ou arquivo) devem aparecer como concluídos
                              $q2->whereNotNull('resultado')
                                 ->where('resultado', '!=', '');
                          })
                          ->orWhere(function($q3) {
                              // Exames com arquivo de resultado
                              $q3->whereNotNull('arquivo_resultado')
                                 ->where('arquivo_resultado', '!=', '');
                          });
                    });
                } else {
                $query->where('status', $request->status);
                }
            } else {
                // Sem filtro de status: mostrar apenas exames na fila (aceitos, agendados, em processamento)
                // Excluir: solicitado_medico (pendente triagem) e nao_realizado_indisponibilidade (recusado)
                $query->whereIn('status', [
                    'aceite_laboratorio',
                    'agendado_laboratorio',
                    'em_processamento',
                    'concluido',
                    'cancelado_apos_aceite',
                    // Manter compatibilidade com estados antigos durante transição
                    'agendado',
                    'em_andamento',
                    'concluido',
                ]);
            }

            if ($request->has('paciente_id') && $request->paciente_id !== '') {
                $query->where('paciente_id', $request->paciente_id);
            }

            if ($request->has('medico_id') && $request->medico_id !== '') {
                $query->where('medico_solicitante_id', $request->medico_id);
            }

            if ($request->has('exame_id') && $request->exame_id !== '') {
                $query->where('exame_id', $request->exame_id);
            }

            if ($request->has('urgente') && $request->urgente !== '') {
                $query->where('urgente', $request->urgente === 'true');
            }

            if ($request->has('data_inicio') && $request->data_inicio !== '') {
                $query->whereDate('data_solicitacao', '>=', $request->data_inicio);
            }

            if ($request->has('data_fim') && $request->data_fim !== '') {
                $query->whereDate('data_solicitacao', '<=', $request->data_fim);
            }

            if ($request->has('search') && $request->search !== '') {
                $search = $request->search;
                $query->where(function($q) use ($search) {
                    $q->whereHas('paciente', function($q) use ($search) {
                        $q->where('nome', 'like', "%{$search}%")
                          ->orWhere('nif', 'like', "%{$search}%");
                    })
                    ->orWhereHas('exame', function($q) use ($search) {
                        $q->where('nome', 'like', "%{$search}%")
                          ->orWhere('codigo', 'like', "%{$search}%");
                    })
                    ->orWhereHas('medicoSolicitante', function($q) use ($search) {
                        $q->where('nome', 'like', "%{$search}%");
                    })
                    ->orWhere('observacoes', 'like', "%{$search}%");
                });
            }

            // Paginação
            $perPage = $request->get('per_page', 15);
            
            // Se per_page for muito grande, usar get() em vez de paginate()
            if ($perPage >= 1000) {
                $solicitacoes = $query->with([
                                        'paciente', 
                                        'exame', 
                                        'medicoSolicitante', 
                                        'consulta.campanhas', 
                                        'atendimento', 
                                        'hospital'
                                    ])
                                      ->orderBy('urgente', 'desc')
                                      ->orderBy('data_solicitacao', 'desc')
                                      ->orderBy('created_at', 'desc')
                                      ->get();
                
                // Retornar no formato esperado pelo frontend
                return response()->json([
                    'data' => $solicitacoes->toArray(),
                    'total' => $solicitacoes->count(),
                    'per_page' => $solicitacoes->count(),
                    'current_page' => 1,
                    'last_page' => 1,
                    'from' => 1,
                    'to' => $solicitacoes->count(),
                ]);
            }
            
            $solicitacoes = $query->with([
                                    'paciente', 
                                    'exame', 
                                    'medicoSolicitante', 
                                    'consulta.campanhas', 
                                    'atendimento', 
                                    'hospital'
                                ])
                                  ->orderBy('urgente', 'desc')
                                  ->orderBy('data_solicitacao', 'desc')
                                  ->orderBy('created_at', 'desc')
                                  ->paginate($perPage);

            // Debug: verificar quantos têm resultado
            $comResultado = $solicitacoes->filter(function($s) {
                return !empty($s->resultado) || !empty($s->arquivo_resultado);
            })->count();

            Log::info('LaboratorioController@index - Query executada com sucesso', [
                'count' => $solicitacoes->total(),
                'current_page' => $solicitacoes->currentPage(),
                'last_page' => $solicitacoes->lastPage(),
                'com_resultado' => $comResultado,
                'exemplo_resultado' => $solicitacoes->first() ? [
                    'id' => $solicitacoes->first()->id,
                    'tem_resultado' => !empty($solicitacoes->first()->resultado),
                    'tem_arquivo' => !empty($solicitacoes->first()->arquivo_resultado),
                    'status' => $solicitacoes->first()->status
                ] : null
            ]);

            return response()->json($solicitacoes);
        } catch (\Exception $e) {
            Log::error('Erro ao buscar solicitações de laboratório: ' . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
                'file' => $e->getFile(),
                'line' => $e->getLine(),
                'user_id' => auth()->id(),
                'user_role' => auth()->user()?->role,
                'request_path' => $request->path(),
                'request_method' => $request->method(),
            ]);
            return response()->json([
                'message' => 'Erro ao carregar solicitações',
                'error' => config('app.debug') ? $e->getMessage() . ' em ' . $e->getFile() . ':' . $e->getLine() : 'Erro interno do servidor'
            ], 500);
        }
    }

    public function store(Request $request)
    {
        try {
            // Verificar se é criação em massa (múltiplos exames)
            if ($request->has('exames') && is_array($request->exames) && count($request->exames) > 1) {
                return $this->storeBulk($request);
            }

            $validator = Validator::make($request->all(), [
                'consulta_id' => 'nullable|exists:consultas,id',
                'atendimento_id' => 'nullable|exists:atendimentos,id',
                'paciente_id' => 'required|exists:pacientes,id',
                'exame_id' => 'required|exists:exames,id',
                'medico_solicitante_id' => 'nullable|exists:medicos,id',
                'hospital_id' => 'nullable|exists:hospitais,id',
                'data_solicitacao' => 'required|date',
                'data_prevista_realizacao' => 'nullable|date',
                'observacoes' => 'nullable|string',
                'urgente' => 'nullable|boolean',
            ]);

            if ($validator->fails()) {
                return response()->json(['errors' => $validator->errors()], 422);
            }

            $data = $request->all();
            // Remover data_prevista_realizacao se for null
            if (isset($data['data_prevista_realizacao']) && $data['data_prevista_realizacao'] === null) {
                unset($data['data_prevista_realizacao']);
            }
            // Garantir que medico_solicitante_id seja null se não fornecido
            if (!isset($data['medico_solicitante_id']) || $data['medico_solicitante_id'] === '') {
                $data['medico_solicitante_id'] = null;
            }
            
            // Definir hospital_id automaticamente
            $user = auth()->user();
            if (!$user) {
                return response()->json(['message' => 'Usuário não autenticado'], 401);
            }
            
            if (!isset($data['hospital_id']) || !$data['hospital_id']) {
                if ($user->hospital_id) {
                    // Se não foi fornecido, usar o hospital do usuário
                    $data['hospital_id'] = $user->hospital_id;
                } elseif (isset($data['atendimento_id']) && $data['atendimento_id']) {
                    // Tentar pegar do atendimento
                    $atendimento = \App\Models\Atendimento::find($data['atendimento_id']);
                    if ($atendimento && $atendimento->hospital_id) {
                        $data['hospital_id'] = $atendimento->hospital_id;
                    }
                } elseif (isset($data['consulta_id']) && $data['consulta_id']) {
                    // Tentar pegar da consulta
                    // IMPORTANTE: Cada consulta tem sua própria solicitação de exame isolada
                    // Para consultas de campanha, usar o hospital_criador_id do pivot (hospital que criou a consulta)
                    // Isso garante que cada hospital só vê suas próprias solicitações, não as de outros hospitais da campanha
                    $consulta = \App\Models\Consulta::with('campanhas')->find($data['consulta_id']);
                    if ($consulta) {
                        // Verificar se a consulta está vinculada a uma campanha
                        $campanhaVinculada = $consulta->campanhas()->first();
                        if ($campanhaVinculada) {
                            // Se a consulta está em uma campanha, usar SEMPRE o hospital_criador_id do pivot
                            // Cada consulta pertence a um hospital específico (hospital_criador_id)
                            // Nunca usar hospital_id da campanha (que é compartilhado entre todos)
                            $pivotData = DB::table('campanha_consulta')
                                ->where('consulta_id', $consulta->id)
                                ->where('campanha_id', $campanhaVinculada->id)
                                ->first();
                            
                            if ($pivotData && $pivotData->hospital_criador_id) {
                                $data['hospital_id'] = $pivotData->hospital_criador_id;
                            }
                        }
                        
                        // Se ainda não tem hospital_id (consulta não está em campanha ou não tem hospital_criador_id),
                        // usar o da consulta ou do médico
                        if (!isset($data['hospital_id']) || !$data['hospital_id']) {
                            if ($consulta->hospital_id) {
                                $data['hospital_id'] = $consulta->hospital_id;
                            } elseif ($consulta->medico && $consulta->medico->hospital_id) {
                                $data['hospital_id'] = $consulta->medico->hospital_id;
                            }
                        }
                    }
                } elseif (isset($data['medico_solicitante_id']) && $data['medico_solicitante_id']) {
                    // Tentar pegar do médico solicitante
                    $medico = \App\Models\Medico::find($data['medico_solicitante_id']);
                    if ($medico && $medico->hospital_id) {
                        $data['hospital_id'] = $medico->hospital_id;
                    }
                }
            }
            
            // Garantir que hospital_id existe
            if (!isset($data['hospital_id']) || !$data['hospital_id']) {
                return response()->json([
                    'message' => 'Não foi possível determinar o hospital para a solicitação'
                ], 422);
            }
            
            // Garantir que consulta_id ou atendimento_id seja salvo se fornecido
            if (isset($data['atendimento_id']) && !empty($data['atendimento_id'])) {
                Log::info('Criando solicitação de exame com atendimento_id: ' . $data['atendimento_id']);
                
                // Verificar se o atendimento é do banco de urgência
                $atendimento = \App\Models\Atendimento::find($data['atendimento_id']);
                if ($atendimento && $atendimento->tipo_atendimento === 'urgencia') {
                    // Exames do banco de urgência vão direto para o laboratório (aceitos automaticamente)
                    $data['status'] = 'aceite_laboratorio';
                    Log::info('Exame do banco de urgência - aceito automaticamente', [
                        'atendimento_id' => $data['atendimento_id'],
                        'tipo_atendimento' => $atendimento->tipo_atendimento,
                    ]);
                }
            } elseif (isset($data['consulta_id']) && !empty($data['consulta_id'])) {
                Log::info('Criando solicitação de exame com consulta_id: ' . $data['consulta_id']);
            } else {
                Log::warning('Solicitação de exame criada SEM consulta_id ou atendimento_id');
            }
            
            // Garantir que o status seja 'solicitado_medico' para aparecer na triagem (se não foi definido acima)
            if (!isset($data['status']) || empty($data['status'])) {
                $data['status'] = 'solicitado_medico';
            }
            
            $solicitacao = SolicitacaoExameLaboratorio::create($data);
            
            // Se for atendimento, registrar histórico (apenas uma vez)
            if (isset($data['atendimento_id']) && $data['atendimento_id']) {
                try {
                    \App\Models\AtendimentoHistorico::create([
                        'atendimento_id' => $data['atendimento_id'],
                        'usuario_id' => $user->id,
                        'medico_id' => $user->medico_id ?? null,
                        'enfermeiro_id' => $user->enfermeiro_id ?? null,
                        'acao' => 'exame_solicitado',
                        'descricao' => 'Exame solicitado',
                        'dados_novos' => ['exame_id' => $data['exame_id'] ?? null],
                    ]);
                } catch (\Exception $e) {
                    Log::warning('Erro ao registrar histórico de exame: ' . $e->getMessage());
                }
            }

            return response()->json([
                'message' => 'Solicitação de exame criada com sucesso!',
                'data' => $solicitacao->load(['paciente', 'exame', 'medicoSolicitante', 'consulta', 'atendimento', 'hospital'])
            ], 201);
        } catch (\Exception $e) {
            Log::error('Erro ao criar solicitação de exame', [
                'error' => $e->getMessage(),
                'file' => $e->getFile(),
                'line' => $e->getLine(),
                'trace' => $e->getTraceAsString(),
                'request_data' => $request->all()
            ]);
            
            return response()->json([
                'message' => 'Erro ao criar solicitação de exame',
                'error' => config('app.debug') ? $e->getMessage() . ' em ' . $e->getFile() . ':' . $e->getLine() : 'Erro interno do servidor'
            ], 500);
        }
    }

    /**
     * Criar múltiplas solicitações em massa com o mesmo bulk_group_id
     */
    private function storeBulk(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'consulta_id' => 'nullable|exists:consultas,id',
            'atendimento_id' => 'nullable|exists:atendimentos,id',
            'paciente_id' => 'required|exists:pacientes,id',
            'medico_solicitante_id' => 'nullable|exists:medicos,id',
            'data_solicitacao' => 'required|date',
            'data_prevista_realizacao' => 'nullable|date',
            'observacoes' => 'nullable|string',
            'urgente' => 'boolean',
            'exames' => 'required|array|min:2',
            'exames.*' => 'required|exists:exames,id',
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        // Gerar ID único para o grupo bulk
        $bulkGroupId = 'BULK-' . time() . '-' . uniqid();

        $solicitacoes = [];
        $examesIds = $request->exames;

        // Definir hospital_id automaticamente
        $user = auth()->user();
        $hospitalId = $request->hospital_id;
        if (!$hospitalId && $user && $user->hospital_id) {
            $hospitalId = $user->hospital_id;
        } elseif (!$hospitalId && $request->atendimento_id) {
            $atendimento = \App\Models\Atendimento::find($request->atendimento_id);
            if ($atendimento && $atendimento->hospital_id) {
                $hospitalId = $atendimento->hospital_id;
            }
        } elseif (!$hospitalId && $request->consulta_id) {
            // Tentar pegar da consulta
            // IMPORTANTE: Cada consulta tem sua própria solicitação de exame isolada
            // Para consultas de campanha, usar o hospital_criador_id do pivot (hospital que criou a consulta)
            // Isso garante que cada hospital só vê suas próprias solicitações, não as de outros hospitais da campanha
            $consulta = \App\Models\Consulta::with('campanhas')->find($request->consulta_id);
            if ($consulta) {
                // Verificar se a consulta está vinculada a uma campanha
                $campanhaVinculada = $consulta->campanhas()->first();
                if ($campanhaVinculada) {
                    // Se a consulta está em uma campanha, usar SEMPRE o hospital_criador_id do pivot
                    // Cada consulta pertence a um hospital específico (hospital_criador_id)
                    // Nunca usar hospital_id da campanha (que é compartilhado entre todos)
                    $pivotData = DB::table('campanha_consulta')
                        ->where('consulta_id', $consulta->id)
                        ->where('campanha_id', $campanhaVinculada->id)
                        ->first();
                    
                    if ($pivotData && $pivotData->hospital_criador_id) {
                        $hospitalId = $pivotData->hospital_criador_id;
                    }
                }
                
                // Se ainda não tem hospital_id (consulta não está em campanha ou não tem hospital_criador_id),
                // usar o da consulta ou do médico
                if (!$hospitalId) {
                    if ($consulta->hospital_id) {
                        $hospitalId = $consulta->hospital_id;
                    } elseif ($consulta->medico && $consulta->medico->hospital_id) {
                        $hospitalId = $consulta->medico->hospital_id;
                    }
                }
            }
        } elseif (!$hospitalId && $request->medico_solicitante_id) {
            $medico = \App\Models\Medico::find($request->medico_solicitante_id);
            if ($medico && $medico->hospital_id) {
                $hospitalId = $medico->hospital_id;
            }
        }
        
        // Se for atendimento, registrar histórico
        if ($request->atendimento_id) {
            try {
                \App\Models\AtendimentoHistorico::create([
                    'atendimento_id' => $request->atendimento_id,
                    'usuario_id' => $user->id,
                    'medico_id' => $user->medico_id,
                    'enfermeiro_id' => $user->enfermeiro_id,
                    'acao' => 'exame_solicitado',
                    'descricao' => count($examesIds) . ' exame(s) solicitado(s) em massa',
                    'dados_novos' => ['exames_ids' => $examesIds],
                ]);
            } catch (\Exception $e) {
                \Log::warning('Erro ao registrar histórico de exames: ' . $e->getMessage());
            }
        }

        // Verificar se é atendimento de urgência para aceitar automaticamente
        $isBancoUrgencia = false;
        if (isset($request->atendimento_id) && !empty($request->atendimento_id)) {
            \Log::info('Criando solicitações de exames em massa com atendimento_id: ' . $request->atendimento_id);
            
            // Verificar se o atendimento é do banco de urgência
            $atendimento = \App\Models\Atendimento::find($request->atendimento_id);
            if ($atendimento && $atendimento->tipo_atendimento === 'urgencia') {
                $isBancoUrgencia = true;
                \Log::info('Exames do banco de urgência em massa - aceitos automaticamente', [
                    'atendimento_id' => $request->atendimento_id,
                    'tipo_atendimento' => $atendimento->tipo_atendimento,
                ]);
            }
        } elseif (isset($request->consulta_id) && !empty($request->consulta_id)) {
            \Log::info('Criando solicitações de exames em massa com consulta_id: ' . $request->consulta_id);
        } else {
            \Log::warning('Solicitações de exames em massa criadas SEM consulta_id ou atendimento_id');
        }

        foreach ($examesIds as $exameId) {
            $data = [
                'bulk_group_id' => $bulkGroupId,
                'paciente_id' => $request->paciente_id,
                'exame_id' => $exameId,
                'medico_solicitante_id' => $request->medico_solicitante_id ?? null,
                'hospital_id' => $hospitalId,
                'data_solicitacao' => $request->data_solicitacao,
                'data_prevista_realizacao' => $request->data_prevista_realizacao,
                'observacoes' => $request->observacoes,
                'urgente' => $request->urgente ?? false,
                'status' => $isBancoUrgencia ? 'aceite_laboratorio' : 'solicitado_medico',
            ];
            
            // Adicionar consulta_id ou atendimento_id conforme o caso
            if ($request->atendimento_id) {
                $data['atendimento_id'] = $request->atendimento_id;
            } elseif ($request->consulta_id) {
                $data['consulta_id'] = $request->consulta_id;
            }

            $solicitacoes[] = SolicitacaoExameLaboratorio::create($data);
        }

        return response()->json([
            'message' => count($solicitacoes) . ' solicitação(ões) criada(s) em massa com sucesso!',
            'data' => SolicitacaoExameLaboratorio::where('bulk_group_id', $bulkGroupId)
                ->with(['paciente', 'exame', 'medicoSolicitante', 'consulta', 'hospital'])
                ->get(),
            'bulk_group_id' => $bulkGroupId,
        ], 201);
    }

    public function show($id)
    {
        $solicitacao = SolicitacaoExameLaboratorio::with(['paciente', 'exame', 'medicoSolicitante', 'consulta', 'atendimento', 'hospital'])
                                                   ->findOrFail($id);
        
        // Verificar permissão - apenas usuários do mesmo hospital podem visualizar
        $user = auth()->user();
        if ($user && !$user->isAdminMaster() && $user->hospital_id) {
            if ($solicitacao->hospital_id != $user->hospital_id) {
                return response()->json([
                    'message' => 'Acesso negado. Você só pode visualizar solicitações do seu hospital.'
                ], 403);
            }
        }
        
        // Garantir que todos os campos estão sendo retornados
        Log::info('LaboratorioController@show - Retornando solicitação', [
            'id' => $solicitacao->id,
            'tem_resultado' => !empty($solicitacao->resultado),
            'tem_arquivo' => !empty($solicitacao->arquivo_resultado),
            'resultado_length' => $solicitacao->resultado ? strlen($solicitacao->resultado) : 0,
            'status' => $solicitacao->status
        ]);
        
        return response()->json(['data' => $solicitacao]);
    }

    public function update(Request $request, $id)
    {
        try {
            $solicitacao = SolicitacaoExameLaboratorio::findOrFail($id);
            $statusAnterior = $solicitacao->status;
            // Verificar se já tinha resultado antes da atualização
            $tinhaResultadoAntes = !empty($solicitacao->resultado) || !empty($solicitacao->arquivo_resultado);
            
            // Verificar permissão - apenas usuários do mesmo hospital podem atualizar
            $user = auth()->user();
            if ($user && !$user->isAdminMaster() && $user->hospital_id) {
                if ($solicitacao->hospital_id != $user->hospital_id) {
                    return response()->json([
                        'message' => 'Acesso negado. Você só pode atualizar solicitações do seu hospital.'
                    ], 403);
                }
            }

            $validator = Validator::make($request->all(), [
                'data_prevista_realizacao' => 'nullable|date',
                'data_realizacao' => 'nullable|date',
                'data_resultado' => 'nullable|date',
                'status' => 'nullable|in:solicitado_medico,aceite_laboratorio,agendado_laboratorio,nao_realizado_indisponibilidade,em_processamento,concluido,cancelado_apos_aceite,solicitado,agendado,em_andamento,cancelado',
                'observacoes' => 'nullable|string',
                'resultado' => 'nullable|string',
                'arquivo_resultado' => 'nullable|file|mimes:pdf,doc,docx,jpg,jpeg,png|max:10240',
                'urgente' => 'nullable|boolean',
            ]);

            if ($validator->fails()) {
                return response()->json(['errors' => $validator->errors()], 422);
            }

            // Preparar dados para atualização - apenas campos permitidos
            $data = [];
            
            if ($request->has('data_prevista_realizacao')) {
                $data['data_prevista_realizacao'] = $request->data_prevista_realizacao;
            }
            if ($request->has('data_realizacao')) {
                $data['data_realizacao'] = $request->data_realizacao;
            }
            if ($request->has('data_resultado')) {
                $data['data_resultado'] = $request->data_resultado;
            }
            // Status só é alterado se explicitamente enviado
            // Não alterar automaticamente ao inserir resultado
            if ($request->has('status') && $request->status) {
                $data['status'] = $request->status;
            }
            if ($request->has('observacoes')) {
                $data['observacoes'] = $request->observacoes;
            }
            // IMPORTANTE: resultado pode ser string vazia, mas ainda deve ser salvo se fornecido
            // Para FormData, tentar diferentes métodos de acesso
            $resultadoValue = null;
            if ($request->has('resultado')) {
                $resultadoValue = $request->input('resultado');
            } elseif ($request->get('resultado') !== null) {
                $resultadoValue = $request->get('resultado');
            } elseif ($request->post('resultado') !== null) {
                $resultadoValue = $request->post('resultado');
            }
            
            if ($resultadoValue !== null) {
                $data['resultado'] = ($resultadoValue === '' || $resultadoValue === null) ? null : $resultadoValue;
            }
            if ($request->has('urgente')) {
                $data['urgente'] = $request->boolean('urgente');
            }
            
            // Se está inserindo resultado ou arquivo, verificar se pode concluir
            // Só pode concluir se estiver aceito, agendado ou em processamento
            $temResultado = isset($data['resultado']) && $data['resultado'] !== null && $data['resultado'] !== '';
            $temArquivo = $request->hasFile('arquivo_resultado');
            if ($temResultado || $temArquivo) {
                // Verificar se o exame está na fila (pode receber resultado)
                $statusAtual = $solicitacao->status;
                $podeReceberResultado = in_array($statusAtual, [
                    'aceite_laboratorio',
                    'agendado_laboratorio',
                    'em_processamento',
                    // Compatibilidade com estados antigos durante transição
                    'agendado',
                    'em_andamento',
                ]);

                if ($podeReceberResultado) {
                    // Verificar se o status foi explicitamente fornecido e é válido
                    $statusExplicitamenteFornecido = isset($data['status']) && 
                                                     $data['status'] !== '' && 
                                                     $data['status'] !== null;
                    
                    // Se não especificou status explicitamente, marcar como concluído automaticamente
                    if (!$statusExplicitamenteFornecido) {
                        $data['status'] = 'concluido';
                        Log::info('Status atualizado automaticamente para concluido ao inserir resultado', [
                            'solicitacao_id' => $solicitacao->id,
                            'tem_resultado' => $temResultado,
                            'tem_arquivo' => $temArquivo,
                        ]);
                    }
                    // Se não tem data_resultado, usar data atual
                    if (!isset($data['data_resultado']) || !$data['data_resultado']) {
                        $data['data_resultado'] = now()->format('Y-m-d');
                    }
                } else {
                    // Se não está na fila, não pode inserir resultado
                    return response()->json([
                        'message' => 'Não é possível inserir resultado. O exame precisa ser aceito ou agendado pelo laboratório primeiro.'
                    ], 422);
                }
            }
            
            // Upload de arquivo de resultado (fazer ANTES do array_filter)
            if ($request->hasFile('arquivo_resultado')) {
                // Remove arquivo antigo se existir
                if ($solicitacao->arquivo_resultado) {
                    Storage::disk('public')->delete($solicitacao->arquivo_resultado);
                }

                $arquivo = $request->file('arquivo_resultado');
                $path = $arquivo->store('laboratorio/resultados', 'public');
                $data['arquivo_resultado'] = $path;
            }
            
            // Remover valores vazios (mas manter 0, false e strings não vazias)
            // IMPORTANTE: não remover campos importantes mesmo se vazios
            $camposImportantes = ['resultado', 'status', 'data_resultado', 'data_realizacao', 'observacoes', 'arquivo_resultado'];
            $dataFiltrada = [];
            
            foreach ($data as $key => $value) {
                // Sempre manter campos importantes se foram fornecidos
                if (in_array($key, $camposImportantes)) {
                    $dataFiltrada[$key] = $value;
                } elseif ($value !== null && $value !== '') {
                    $dataFiltrada[$key] = $value;
                }
            }
            
            $data = $dataFiltrada;

            // Log antes de atualizar - debug completo
            // IMPORTANTE: Para FormData, usar getContent() para ver o que está chegando
            $rawContent = $request->getContent();
            $contentType = $request->header('Content-Type');
            
            Log::info('LaboratorioController@update - Dados antes de atualizar', [
                'solicitacao_id' => $solicitacao->id,
                'content_type' => $contentType,
                'is_multipart' => str_contains($contentType ?? '', 'multipart/form-data'),
                'request_all' => $request->all(),
                'request_all_keys' => array_keys($request->all()),
                'request_has_resultado' => $request->has('resultado'),
                'request_input_resultado' => $request->input('resultado'),
                'request_get_resultado' => $request->get('resultado'),
                'request_post_resultado' => $request->post('resultado'),
                'data_to_update' => $data,
                'resultado_in_data' => isset($data['resultado']),
                'resultado_value' => isset($data['resultado']) ? substr($data['resultado'], 0, 100) : null,
                'tem_arquivo' => isset($data['arquivo_resultado']),
            ]);
            
            $solicitacao->update($data);
            
            // Recarregar a solicitação com todos os relacionamentos
            $solicitacao->refresh();
            $solicitacao->load(['paciente', 'exame', 'medicoSolicitante', 'consulta', 'atendimento', 'hospital']);
            
            // Garantir que bulk_group_id está disponível após refresh
            $bulkGroupId = $solicitacao->bulk_group_id;

            // Verificar se resultado foi lançado (inserido ou atualizado)
            $temResultadoAgora = !empty($solicitacao->resultado) || !empty($solicitacao->arquivo_resultado);
            $resultadoFoiLancado = false;
            
            // Resultado foi lançado se:
            // 1. Não tinha resultado antes e agora tem, OU
            // 2. Resultado foi atualizado (novo resultado ou novo arquivo foi inserido nesta requisição)
            if (!$tinhaResultadoAntes && $temResultadoAgora) {
                $resultadoFoiLancado = true;
            } elseif ($temResultadoAgora && (isset($data['resultado']) || isset($data['arquivo_resultado']))) {
                // Se tinha resultado antes mas foi atualizado nesta requisição, também considerar como lançado
                $resultadoFoiLancado = true;
            }

            // Enviar SMS quando resultado é lançado (sempre; não perguntar)
            // Grupos: só enviar quando TODOS os resultados do grupo estiverem lançados
            if ($resultadoFoiLancado) {
                try {
                    if (!config('sms.enabled', false)) {
                        Log::info('SMS desabilitado no sistema - não será enviado', [
                            'solicitacao_id' => $solicitacao->id,
                        ]);
                    } else {
                        Log::info('Resultado lançado - envio de SMS', [
                            'solicitacao_id' => $solicitacao->id,
                            'bulk_group_id' => $bulkGroupId,
                            'tipo' => $bulkGroupId ? 'grupo' : 'individual',
                        ]);
                        if ($bulkGroupId) {
                            $this->verificarEEnviarSmsGrupoBulkResultados($bulkGroupId);
                        } else {
                            $smsService = app(SmsService::class);
                            if (!$solicitacao->relationLoaded('paciente')) {
                                $solicitacao->load('paciente');
                            }
                            if (!$solicitacao->relationLoaded('exame')) {
                                $solicitacao->load('exame');
                            }
                            if (!$solicitacao->relationLoaded('hospital')) {
                                $solicitacao->load('hospital');
                            }
                            if ($solicitacao->paciente && $solicitacao->paciente->telefone) {
                                $result = $smsService->sendResultadoExamePronto($solicitacao);
                                if (!$result['success']) {
                                    Log::warning('Falha ao enviar SMS de resultado pronto (exame individual)', [
                                        'solicitacao_id' => $solicitacao->id,
                                        'error' => $result['error'] ?? 'Erro desconhecido'
                                    ]);
                                } else {
                                    Log::info('SMS de resultado pronto enviado com sucesso (exame individual)', [
                                        'solicitacao_id' => $solicitacao->id,
                                        'telefone' => $solicitacao->paciente->telefone
                                    ]);
                                }
                            } else {
                                Log::info('SMS não enviado: paciente sem telefone', [
                                    'solicitacao_id' => $solicitacao->id,
                                    'paciente_id' => $solicitacao->paciente_id
                                ]);
                            }
                        }
                    }
                } catch (\Exception $e) {
                    Log::error('Erro ao enviar SMS de resultado pronto: ' . $e->getMessage(), [
                        'solicitacao_id' => $solicitacao->id,
                        'trace' => $e->getTraceAsString(),
                        'file' => $e->getFile(),
                        'line' => $e->getLine()
                    ]);
                }
            }

            // Log após atualizar - verificar se foi salvo
            Log::info('Solicitação de exame atualizada', [
                'solicitacao_id' => $solicitacao->id,
                'status' => $solicitacao->status,
                'tem_resultado' => !empty($solicitacao->resultado),
                'tem_arquivo' => !empty($solicitacao->arquivo_resultado),
                'resultado_length' => $solicitacao->resultado ? strlen($solicitacao->resultado) : 0,
                'resultado_preview' => $solicitacao->resultado ? substr($solicitacao->resultado, 0, 50) : null,
                'data_atualizada' => $data,
            ]);

            // Retornar dados completos incluindo resultado
            return response()->json([
                'message' => 'Solicitação atualizada com sucesso!',
                'data' => $solicitacao
            ]);
        } catch (\Exception $e) {
            Log::error('Erro ao atualizar solicitação: ' . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
                'file' => $e->getFile(),
                'line' => $e->getLine(),
                'request_data' => $request->all(),
                'solicitacao_id' => $id ?? null
            ]);
            return response()->json([
                'message' => 'Erro ao atualizar solicitação',
                'error' => config('app.debug') ? $e->getMessage() . ' em ' . $e->getFile() . ':' . $e->getLine() : 'Erro interno do servidor'
            ], 500);
        }
    }

    /**
     * Concluir exame - alterar status para concluído
     */
    public function concluirExame($id)
    {
        try {
            $solicitacao = SolicitacaoExameLaboratorio::findOrFail($id);
            
            // Verificar permissão
            $user = auth()->user();
            if ($user && !$user->isAdminMaster() && $user->hospital_id) {
                if ($solicitacao->hospital_id != $user->hospital_id) {
                    return response()->json([
                        'message' => 'Acesso negado. Você só pode concluir exames do seu hospital.'
                    ], 403);
                }
            }

            // Verificar se há resultado antes de concluir
            if (empty($solicitacao->resultado) && empty($solicitacao->arquivo_resultado)) {
                return response()->json([
                    'message' => 'Não é possível concluir o exame sem resultado. Insira o resultado primeiro.'
                ], 422);
            }

            // Atualizar status para concluído
            $solicitacao->update([
                'status' => 'concluido',
                'data_resultado' => $solicitacao->data_resultado ?: now()->toDateString(),
            ]);
            
            $solicitacao->refresh();
            $solicitacao->load(['paciente', 'exame', 'medicoSolicitante', 'consulta', 'atendimento', 'hospital']);

            Log::info('Exame concluído', [
                'solicitacao_id' => $solicitacao->id,
                'status' => $solicitacao->status,
            ]);

            return response()->json([
                'message' => 'Exame concluído com sucesso!',
                'data' => $solicitacao
            ]);
        } catch (\Exception $e) {
            Log::error('Erro ao concluir exame: ' . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
                'solicitacao_id' => $id
            ]);
            return response()->json([
                'message' => 'Erro ao concluir exame',
                'error' => config('app.debug') ? $e->getMessage() : 'Erro interno do servidor'
            ], 500);
        }
    }

    public function destroy($id)
    {
        $solicitacao = SolicitacaoExameLaboratorio::findOrFail($id);
        
        // Verificar permissão - apenas usuários do mesmo hospital podem excluir
        $user = auth()->user();
        if ($user && !$user->isAdminMaster() && $user->hospital_id) {
            if ($solicitacao->hospital_id != $user->hospital_id) {
                return response()->json([
                    'message' => 'Acesso negado. Você só pode excluir solicitações do seu hospital.'
                ], 403);
            }
        }

        // Remove arquivo se existir
        if ($solicitacao->arquivo_resultado) {
            Storage::disk('public')->delete($solicitacao->arquivo_resultado);
        }

        $solicitacao->delete();

        return response()->json(['message' => 'Solicitação excluída com sucesso!'], 200);
    }

    public function downloadArquivo($id)
    {
        $solicitacao = SolicitacaoExameLaboratorio::findOrFail($id);

        if (!$solicitacao->arquivo_resultado) {
            return response()->json(['message' => 'Arquivo não encontrado'], 404);
        }

        $path = storage_path('app/public/' . $solicitacao->arquivo_resultado);

        if (!file_exists($path)) {
            return response()->json(['message' => 'Arquivo não encontrado no servidor'], 404);
        }

        return response()->download($path);
    }

    public function apagarTodas(Request $request)
    {
        try {
            $user = auth()->user();
            
            if (!$user || (!$user->isAdminMaster() && !$user->isAdminOnly())) {
                return response()->json([
                    'message' => 'Acesso negado. Apenas administradores podem apagar todas as requisições.'
                ], 403);
            }

            $totalAntes = SolicitacaoExameLaboratorio::count();
            
            // Desabilitar verificação de foreign keys temporariamente
            DB::statement('SET FOREIGN_KEY_CHECKS=0;');
            $deletados = SolicitacaoExameLaboratorio::query()->delete();
            DB::statement('SET FOREIGN_KEY_CHECKS=1;');
            
            Log::info('Todas as requisições de exames foram apagadas', [
                'user_id' => $user->id,
                'total_antes' => $totalAntes,
                'deletados' => $deletados
            ]);

            return response()->json([
                'message' => 'Todas as requisições foram apagadas com sucesso!',
                'total_antes' => $totalAntes,
                'deletados' => $deletados
            ], 200);
        } catch (\Exception $e) {
            Log::error('Erro ao apagar todas as requisições: ' . $e->getMessage(), [
                'trace' => $e->getTraceAsString()
            ]);
            return response()->json([
                'message' => 'Erro ao apagar requisições',
                'error' => config('app.debug') ? $e->getMessage() : 'Erro interno do servidor'
            ], 500);
        }
    }

    /**
     * Verifica se todos os exames de um grupo bulk têm resultado lançado e envia SMS (sempre; não perguntar).
     *
     * @param string $bulkGroupId ID do grupo bulk
     */
    private function verificarEEnviarSmsGrupoBulkResultados($bulkGroupId)
    {
        try {
            // Buscar todos os exames do grupo
            $examesGrupo = SolicitacaoExameLaboratorio::where('bulk_group_id', $bulkGroupId)
                ->with(['paciente', 'exame', 'hospital'])
                ->get();

            if ($examesGrupo->isEmpty()) {
                Log::warning('Grupo bulk não encontrado', ['bulk_group_id' => $bulkGroupId]);
                return;
            }

            // Verificar se todos os exames têm resultado lançado (resultado ou arquivo_resultado)
            $totalExames = $examesGrupo->count();
            $examesComResultado = $examesGrupo->filter(function($exame) {
                return !empty($exame->resultado) || !empty($exame->arquivo_resultado);
            })->count();

            Log::info('Verificando grupo bulk para envio de SMS (resultados)', [
                'bulk_group_id' => $bulkGroupId,
                'total_exames' => $totalExames,
                'exames_com_resultado' => $examesComResultado,
            ]);

            // Se todos os exames têm resultado lançado, enviar SMS
            if ($examesComResultado === $totalExames) {
                Log::info('Todos os resultados do grupo bulk foram lançados - enviando SMS', [
                    'bulk_group_id' => $bulkGroupId,
                    'total_exames' => $totalExames,
                ]);

                $smsService = app(SmsService::class);
                $paciente = $examesGrupo->first()->paciente;
                $hospital = $examesGrupo->first()->hospital;

                // Verificar se paciente tem telefone
                if (!$paciente || !$paciente->telefone) {
                    Log::info('SMS não enviado: paciente sem telefone', [
                        'bulk_group_id' => $bulkGroupId,
                        'paciente_id' => $paciente?->id,
                    ]);
                    return;
                }

                // Enviar SMS com informações de todos os exames
                $hospitalId = $hospital?->id ?? null;
                $mensagemPadrao = "Olá {nome_paciente}, os seus resultados já estão prontos para serem levantados no {hospital}.";
                
                // Buscar mensagem personalizada do hospital (grupo).
                // Fallback: sms_mensagem_resultado_pronto (chave antiga).
                $mensagemTemplate = \App\Models\ConfiguracaoSistema::getValor(
                    'sms_mensagem_resultado_pronto_grupo',
                    $hospitalId,
                    ''
                );
                if (empty(trim($mensagemTemplate))) {
                    $mensagemTemplate = \App\Models\ConfiguracaoSistema::getValor(
                        'sms_mensagem_resultado_pronto',
                        $hospitalId,
                        $mensagemPadrao
                    );
                }
                
                // Se a mensagem estiver vazia, usar a padrão
                if (empty(trim($mensagemTemplate))) {
                    $mensagemTemplate = $mensagemPadrao;
                }

                // Substituir placeholders básicos
                $placeholders = [
                    '{nome_paciente}' => $paciente?->nome ?? 'Paciente',
                    '{paciente}' => $paciente?->nome ?? 'Paciente',
                    '{hospital}' => $hospital?->nome ?? 'hospital',
                ];
                $message = str_replace(array_keys($placeholders), array_values($placeholders), $mensagemTemplate);
                // Limpar espaços / quebras extras
                $message = preg_replace('/\n\s*\n+/', ' ', $message);
                $message = preg_replace('/\s{2,}/', ' ', $message);
                $message = trim($message);

                // Enviar SMS
                $result = $smsService->send(
                    $paciente->telefone,
                    $message,
                    [
                        'bulk_group_id' => $bulkGroupId,
                        'tipo' => 'resultado_pronto_massa',
                        'exames_ids' => $examesGrupo->pluck('id')->toArray(),
                    ]
                );

                if ($result['success']) {
                    Log::info('SMS de resultados prontos (massa) enviado com sucesso', [
                        'bulk_group_id' => $bulkGroupId,
                        'telefone' => $paciente->telefone,
                        'total_exames' => $totalExames,
                    ]);
                } else {
                    Log::warning('Falha ao enviar SMS de resultados prontos (massa)', [
                        'bulk_group_id' => $bulkGroupId,
                        'error' => $result['error'] ?? 'Erro desconhecido',
                    ]);
                }
            } else {
                Log::info('Ainda há exames sem resultado no grupo bulk - SMS não será enviado', [
                    'bulk_group_id' => $bulkGroupId,
                    'total_exames' => $totalExames,
                    'exames_com_resultado' => $examesComResultado,
                    'pendentes' => $totalExames - $examesComResultado,
                ]);
            }
        } catch (\Exception $e) {
            Log::error('Erro ao verificar e enviar SMS para grupo bulk: ' . $e->getMessage(), [
                'bulk_group_id' => $bulkGroupId,
                'trace' => $e->getTraceAsString(),
                'file' => $e->getFile(),
                'line' => $e->getLine(),
            ]);
        }
    }
}

