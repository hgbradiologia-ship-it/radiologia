<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\SolicitacaoExameLaboratorio;
use App\Services\RupeService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\DB;
use Carbon\Carbon;

class TriagemLaboratorioController extends Controller
{
    /**
     * Obter próximo número sequencial para RUPE de exames
     * Conta quantas RUPEs de exames já foram geradas e retorna o próximo número
     */
    private function getProximoSequencialRupeExame()
    {
        // Contar quantas RUPEs de exames já foram geradas no sistema
        $totalRupesGeradas = SolicitacaoExameLaboratorio::where('rupe_gerado', true)->count();
        
        // Retornar o próximo número sequencial (começa em 1)
        return $totalRupesGeradas + 1;
    }

    /**
     * Formatar número sequencial com padding de 6 dígitos
     */
    private function formatarSequencial($numero)
    {
        return str_pad($numero, 6, '0', STR_PAD_LEFT);
    }

    /**
     * Gerar RUPE para exames aceitos
     * 
     * @param array $solicitacoes Array de SolicitacaoExameLaboratorio
     * @return array|null Dados do RUPE gerado ou null se não foi possível gerar
     */
    private function gerarRupeParaExames(array $solicitacoes)
    {
        if (empty($solicitacoes)) {
            return null;
        }

        // Pegar a primeira solicitação para obter dados do paciente e hospital
        $primeiraSolicitacao = $solicitacoes[0];
        $paciente = $primeiraSolicitacao->paciente;
        $hospitalId = $primeiraSolicitacao->hospital_id;

        // Verificar se alguma solicitação vem do banco de urgência
        // Se tiver atendimento_id, verificar se o atendimento é do tipo 'urgencia'
        // Exames do banco de urgência não precisam de pagamento (RUPE)
        foreach ($solicitacoes as $solicitacao) {
            if ($solicitacao->atendimento_id) {
                $atendimento = \App\Models\Atendimento::find($solicitacao->atendimento_id);
                if ($atendimento && $atendimento->tipo_atendimento === 'urgencia') {
                    Log::info('Solicitação de exame do banco de urgência - não gerar RUPE', [
                        'solicitacao_id' => $solicitacao->id,
                        'atendimento_id' => $atendimento->id,
                        'tipo_atendimento' => $atendimento->tipo_atendimento,
                        'total_solicitacoes' => count($solicitacoes),
                    ]);
                    return null; // Não gerar RUPE para exames do banco de urgência
                }
            }
        }

        // Verificar se o paciente tem NIF
        if (!$paciente || !$paciente->nif) {
            Log::warning('Não foi possível gerar RUPE para exames: paciente sem NIF', [
                'paciente_id' => $paciente->id ?? null,
                'solicitacoes_ids' => array_map(fn($s) => $s->id, $solicitacoes),
            ]);
            return null;
        }

        // Verificar se o hospital cobra exames
        $hospitalCobraExame = \App\Models\ConfiguracaoSistema::getValor('hospital_cobra_exame', $hospitalId, false);
        
        // Se o hospital não cobra exames, não gerar RUPE
        if (!$hospitalCobraExame) {
            Log::info('Hospital não cobra exames - não gerar RUPE', [
                'hospital_id' => $hospitalId,
                'solicitacoes_ids' => array_map(fn($s) => $s->id, $solicitacoes),
            ]);
            return null; // Não gerar RUPE para hospitais que não cobram
        }

        try {
            // Buscar hospital para obter nível
            $hospital = \App\Models\Hospital::find($hospitalId);
            $nivelHospital = $hospital && $hospital->nivel ? $hospital->nivel : null;

            // Calcular o total dos valores dos exames
            // Buscar valor do exame baseado no nível do hospital
            $valorTotal = 0;
            $examesNomes = [];
            
            foreach ($solicitacoes as $solicitacao) {
                $solicitacao->load('exame');
                if ($solicitacao->exame) {
                    // Buscar valor do exame para o nível do hospital
                    // IMPORTANTE: Se o hospital tiver nível, DEVE usar o valor específico para aquele nível
                    // NÃO usar o valor padrão do exame quando o hospital tem nível configurado
                    $valorExame = null;
                    
                    // TODOS os hospitais devem ter nível - buscar valor específico para o nível
                    if (!$nivelHospital) {
                        Log::error('Hospital sem nível configurado - todos os hospitais devem ter nível', [
                            'hospital_id' => $hospitalId,
                            'exame_id' => $solicitacao->exame->id,
                        ]);
                        $valorExame = 0;
                    } else {
                        $valorNivel = $solicitacao->exame->valoresPorNivel()
                            ->where('nivel', $nivelHospital)
                            ->where('ativo', true)
                            ->first();
                        
                        if ($valorNivel) {
                            $valorExame = floatval($valorNivel->valor ?? 0);
                        } else {
                            // Não encontrou valor para o nível - não usar valor padrão
                            Log::warning('Valor não configurado para exame no nível do hospital', [
                                'exame_id' => $solicitacao->exame->id,
                                'exame_nome' => $solicitacao->exame->nome,
                                'hospital_id' => $hospitalId,
                                'hospital_nivel' => $nivelHospital,
                            ]);
                            $valorExame = 0; // Não usar valor padrão
                        }
                    }
                    
                    if ($valorExame > 0) {
                        $valorTotal += $valorExame;
                        $examesNomes[] = $solicitacao->exame->nome;
                    }
                }
            }

            if ($valorTotal <= 0) {
                $mensagemErro = $nivelHospital 
                    ? "Não foi possível gerar RUPE para exames: valores não configurados para o nível '{$nivelHospital}' do hospital. Configure os valores dos exames por nível em Configurações → Exames."
                    : "Não foi possível gerar RUPE para exames: valor total é zero ou negativo";
                
                Log::warning($mensagemErro, [
                    'solicitacoes_ids' => array_map(fn($s) => $s->id, $solicitacoes),
                    'hospital_id' => $hospitalId,
                    'hospital_nivel' => $hospital->nivel ?? null,
                    'exames_ids' => array_map(fn($s) => $s->exame_id, $solicitacoes),
                ]);
                return null;
            }

            // Gerar RUPE
            $rupeService = new RupeService($hospitalId);
            
            // Obter próximo sequencial para exames
            $sequencial = $this->getProximoSequencialRupeExame();
            $sequencialFormatado = $this->formatarSequencial($sequencial);
            $idOrigem = 'exame' . $sequencialFormatado;

            // Buscar código de imposto (do nível do hospital ou configuração padrão)
            $codigoImposto = null;
            if ($hospital && $hospital->nivel) {
                $codigoImposto = $hospital->getCodigoImposto();
            }
            
            if (empty($codigoImposto)) {
                // Buscar código de imposto padrão da configuração do sistema
                $codigoImposto = \App\Models\ConfiguracaoSistema::getValor('codigo_imposto_padrao', $hospitalId);
            }

            $dadosRupe = [
                'id_origem' => $idOrigem,
                'nif' => $paciente->nif,
                'valor' => $valorTotal,
                'codigo_imposto' => $codigoImposto,
                'observacao' => 'Pagamento de exames laboratoriais - ' . implode(', ', array_slice($examesNomes, 0, 3)) . (count($examesNomes) > 3 ? '...' : ''),
                'data_referencia' => date('Y-m-d'),
                // sistema_origem não informado - será usado o configurado pelo admin master
            ];

            $resultado = $rupeService->gerarRupe($dadosRupe);

            if ($resultado['success']) {
                // Consultar estado do RUPE
                $estadoRupe = 'E';
                $estadoRupeDescricao = 'EMITIDA';

                if ($resultado['numero_rupe']) {
                    try {
                        $consultaEstado = $rupeService->consultarRupe($resultado['numero_rupe']);
                        if ($consultaEstado['success'] && isset($consultaEstado['data']['DC']['DCItem'][0])) {
                            $dcItem = $consultaEstado['data']['DC']['DCItem'][0];
                            $estadoRupe = $dcItem['sitDC'] ?? 'E';
                            $estadoRupeDescricao = $dcItem['sitDescr'] ?? 'EMITIDA';
                        }
                    } catch (\Exception $e) {
                        Log::warning('Erro ao consultar estado do RUPE após geração para exames: ' . $e->getMessage());
                    }
                }

                // Atualizar todas as solicitações com dados do RUPE
                foreach ($solicitacoes as $solicitacao) {
                    $solicitacao->rupe_gerado = true;
                    $solicitacao->numero_rupe = $resultado['numero_rupe'] ?? null;
                    $solicitacao->numero_dc = $resultado['numero_dc'] ?? null;
                    $solicitacao->valor_rupe = $resultado['valor'] ?? $valorTotal;
                    $solicitacao->codigo_imposto_rupe = $codigoImposto;
                    $solicitacao->data_vencimento_rupe = $resultado['data_vencimento'] ?? null;
                    $solicitacao->data_geracao_rupe = Carbon::now();
                    $solicitacao->estado_rupe = $estadoRupe;
                    $solicitacao->save();
                }

                Log::info('RUPE gerado para exames aceitos', [
                    'solicitacoes_ids' => array_map(fn($s) => $s->id, $solicitacoes),
                    'numero_rupe' => $resultado['numero_rupe'],
                    'valor_total' => $valorTotal,
                    'hospital_id' => $hospitalId,
                ]);

                return [
                    'success' => true,
                    'numero_rupe' => $resultado['numero_rupe'],
                    'numero_dc' => $resultado['numero_dc'],
                    'valor' => $valorTotal,
                    'estado_rupe' => $estadoRupe,
                    'estado_rupe_descricao' => $estadoRupeDescricao,
                ];
            } else {
                Log::warning('Erro ao gerar RUPE para exames', [
                    'solicitacoes_ids' => array_map(fn($s) => $s->id, $solicitacoes),
                    'erro' => $resultado['message'] ?? 'Erro desconhecido',
                ]);
                return null;
            }
        } catch (\Exception $e) {
            Log::error('Exceção ao gerar RUPE para exames: ' . $e->getMessage(), [
                'solicitacoes_ids' => array_map(fn($s) => $s->id, $solicitacoes),
                'trace' => $e->getTraceAsString(),
            ]);
            return null;
        }
    }

    /**
     * Lista exames pendentes de triagem (status: solicitado_medico)
     */
    public function index(Request $request)
    {
        try {
            $user = auth()->user();
            
            if (!$user) {
                return response()->json(['message' => 'Usuário não autenticado'], 401);
            }

            // Buscar exames do hospital do usuário
            $query = SolicitacaoExameLaboratorio::with([
                'paciente:id,nome,nif,telefone',
                'exame:id,nome,codigo',
                'medicoSolicitante:id,nome,especialidade',
                'consulta:id,data_consulta',
                'atendimento:id,data_atendimento',
                'hospital:id,nome'
            ]);

            // Filtrar por status se fornecido, caso contrário mostrar apenas pendentes
            if ($request->has('status') && $request->status) {
                $statusFiltro = $request->status;
                $query->where('status', $statusFiltro);
                Log::info('TriagemLaboratorioController@index - Filtrando por status', [
                    'status' => $statusFiltro,
                    'user_id' => $user->id,
                    'hospital_id' => $user->hospital_id
                ]);
            } else {
                // Por padrão, mostrar apenas pendentes de triagem
                $query->pendentesTriagem();
            }

            $query->orderBy('data_solicitacao', 'desc')
            ->orderBy('urgente', 'desc')
            ->orderBy('created_at', 'desc');

            // Filtrar por hospital (exceto admin_master)
            Log::info('TriagemLaboratorioController@index - Verificando filtro de hospital', [
                'user_id' => $user->id,
                'user_role' => $user->role,
                'user_hospital_id' => $user->hospital_id,
                'is_admin_master' => $user->isAdminMaster(),
                'total_antes_filtro' => $query->count()
            ]);
            
            if ($user->hospital_id && !$user->isAdminMaster()) {
                $query->where('hospital_id', $user->hospital_id);
                Log::info('TriagemLaboratorioController@index - Filtro de hospital aplicado', [
                    'hospital_id' => $user->hospital_id
                ]);
            } else {
                Log::info('TriagemLaboratorioController@index - Sem filtro de hospital (admin_master ou sem hospital_id)');
            }

            // Filtros opcionais
            if ($request->has('search') && $request->search) {
                $searchTerm = $request->search;
                $query->where(function($q) use ($searchTerm) {
                    $q->whereHas('paciente', function($subQ) use ($searchTerm) {
                        $subQ->where('nome', 'like', "%{$searchTerm}%")
                             ->orWhere('nif', 'like', "%{$searchTerm}%");
                    })
                    ->orWhereHas('exame', function($subQ) use ($searchTerm) {
                        $subQ->where('nome', 'like', "%{$searchTerm}%")
                             ->orWhere('codigo', 'like', "%{$searchTerm}%");
                    })
                    ->orWhereHas('medicoSolicitante', function($subQ) use ($searchTerm) {
                        $subQ->where('nome', 'like', "%{$searchTerm}%");
                    });
                });
            }

            if ($request->has('paciente_id')) {
                $query->where('paciente_id', $request->paciente_id);
            }

            if ($request->has('urgente')) {
                $query->where('urgente', $request->boolean('urgente'));
            }

            if ($request->has('data_solicitacao')) {
                $query->whereDate('data_solicitacao', $request->data_solicitacao);
            }

            // Paginação
            $perPage = $request->get('per_page', 15);
            $solicitacoes = $query->paginate($perPage);

            Log::info('TriagemLaboratorioController@index - Resultado da busca', [
                'total' => $solicitacoes->total(),
                'count' => $solicitacoes->count(),
                'status_filtro' => $request->get('status'),
                'user_id' => $user->id,
                'hospital_id' => $user->hospital_id
            ]);

            return response()->json($solicitacoes);
        } catch (\Exception $e) {
            Log::error('Erro ao listar exames para triagem: ' . $e->getMessage(), [
                'trace' => $e->getTraceAsString()
            ]);
            return response()->json([
                'message' => 'Erro ao listar exames para triagem',
                'error' => config('app.debug') ? $e->getMessage() : 'Erro interno do servidor'
            ], 500);
        }
    }

    /**
     * Aceitar exame (Opção A)
     * Status: solicitado_medico -> aceite_laboratorio
     */
    public function aceitar(Request $request, $id)
    {
        try {
            $solicitacao = SolicitacaoExameLaboratorio::findOrFail($id);
            $user = auth()->user();

            // Verificar permissão
            if (!$user->isAdminMaster() && $user->hospital_id && $solicitacao->hospital_id != $user->hospital_id) {
                return response()->json([
                    'message' => 'Acesso negado. Você só pode triar exames do seu hospital.'
                ], 403);
            }

            // Verificar se pode ser triado
            if (!$solicitacao->podeSerTriado()) {
                return response()->json([
                    'message' => 'Este exame já foi triado ou não está pendente de triagem.'
                ], 422);
            }

            // Exames já não dependem do financeiro: aceitar vai direto para aceite_laboratorio
            $solicitacao->update([
                'status' => 'aceite_laboratorio',
                'usuario_triagem_id' => $user->id,
                'data_triagem' => now(),
            ]);

            $solicitacao->refresh();
            $solicitacao->load(['paciente', 'exame', 'medicoSolicitante', 'usuarioTriagem']);

            // Gerar RUPE opcionalmente (apenas para registo fiscal, se o hospital cobra) - fluxo não depende do financeiro
            $hospitalCobraExame = \App\Models\ConfiguracaoSistema::getValor('hospital_cobra_exame', $solicitacao->hospital_id, false);
            $rupeGerado = null;
            if ($hospitalCobraExame) {
                $rupeGerado = $this->gerarRupeParaExames([$solicitacao]);
                $solicitacao->refresh();
                $solicitacao->load(['paciente', 'exame', 'medicoSolicitante', 'usuarioTriagem']);
            }

            $mensagem = 'Exame aceito com sucesso!';
            if ($hospitalCobraExame && $rupeGerado && $rupeGerado['success']) {
                $mensagem .= ' RUPE gerado: ' . ($rupeGerado['numero_rupe'] ?? 'N/A') . '.';
            }

            Log::info('Exame aceito na triagem', [
                'solicitacao_id' => $solicitacao->id,
                'usuario_triagem_id' => $user->id,
                'rupe_gerado' => $rupeGerado !== null && isset($rupeGerado['success']) && $rupeGerado['success'],
            ]);

            return response()->json([
                'message' => $mensagem,
                'data' => $solicitacao,
                'rupe' => $rupeGerado,
            ]);
        } catch (\Exception $e) {
            Log::error('Erro ao aceitar exame: ' . $e->getMessage(), [
                'solicitacao_id' => $id,
                'trace' => $e->getTraceAsString()
            ]);
            return response()->json([
                'message' => 'Erro ao aceitar exame',
                'error' => config('app.debug') ? $e->getMessage() : 'Erro interno do servidor'
            ], 500);
        }
    }

    /**
     * Agendar exame (Opção B)
     * Status: solicitado_medico -> agendado_laboratorio
     */
    public function agendar(Request $request, $id)
    {
        try {
            $validator = Validator::make($request->all(), [
                'data_agendamento_laboratorio' => 'required|date|after_or_equal:today',
                'turno_agendamento' => 'required|in:manha,tarde,noite',
            ]);

            if ($validator->fails()) {
                return response()->json(['errors' => $validator->errors()], 422);
            }

            $solicitacao = SolicitacaoExameLaboratorio::findOrFail($id);
            $user = auth()->user();

            // Verificar permissão
            if (!$user->isAdminMaster() && $user->hospital_id && $solicitacao->hospital_id != $user->hospital_id) {
                return response()->json([
                    'message' => 'Acesso negado. Você só pode triar exames do seu hospital.'
                ], 403);
            }

            // Verificar se pode ser triado
            if (!$solicitacao->podeSerTriado()) {
                return response()->json([
                    'message' => 'Este exame já foi triado ou não está pendente de triagem.'
                ], 422);
            }

            // Atualizar status
            $solicitacao->update([
                'status' => 'agendado_laboratorio',
                'data_agendamento_laboratorio' => $request->data_agendamento_laboratorio,
                'turno_agendamento' => $request->turno_agendamento,
                'usuario_triagem_id' => $user->id,
                'data_triagem' => now(),
            ]);

            $solicitacao->refresh();
            $solicitacao->load(['paciente', 'exame', 'medicoSolicitante', 'usuarioTriagem']);

            Log::info('Exame agendado na triagem', [
                'solicitacao_id' => $solicitacao->id,
                'usuario_triagem_id' => $user->id,
                'data_agendamento' => $request->data_agendamento_laboratorio,
                'turno' => $request->turno_agendamento,
            ]);

            return response()->json([
                'message' => 'Exame agendado com sucesso!',
                'data' => $solicitacao
            ]);
        } catch (\Exception $e) {
            Log::error('Erro ao agendar exame: ' . $e->getMessage(), [
                'solicitacao_id' => $id,
                'trace' => $e->getTraceAsString()
            ]);
            return response()->json([
                'message' => 'Erro ao agendar exame',
                'error' => config('app.debug') ? $e->getMessage() : 'Erro interno do servidor'
            ], 500);
        }
    }

    /**
     * Recusar exame (Opção C)
     * Status: solicitado_medico -> nao_realizado_indisponibilidade
     */
    public function recusar(Request $request, $id)
    {
        try {
            $validator = Validator::make($request->all(), [
                'motivo_recusa' => 'required|string|min:10|max:500',
            ], [
                'motivo_recusa.required' => 'O motivo da recusa é obrigatório.',
                'motivo_recusa.min' => 'O motivo deve ter pelo menos 10 caracteres.',
                'motivo_recusa.max' => 'O motivo deve ter no máximo 500 caracteres.',
            ]);

            if ($validator->fails()) {
                return response()->json(['errors' => $validator->errors()], 422);
            }

            $solicitacao = SolicitacaoExameLaboratorio::findOrFail($id);
            $user = auth()->user();

            // Verificar permissão
            if (!$user->isAdminMaster() && $user->hospital_id && $solicitacao->hospital_id != $user->hospital_id) {
                return response()->json([
                    'message' => 'Acesso negado. Você só pode triar exames do seu hospital.'
                ], 403);
            }

            // Verificar se pode ser triado
            if (!$solicitacao->podeSerTriado()) {
                return response()->json([
                    'message' => 'Este exame já foi triado ou não está pendente de triagem.'
                ], 422);
            }

            // Atualizar status
            $solicitacao->update([
                'status' => 'nao_realizado_indisponibilidade',
                'motivo_recusa' => $request->motivo_recusa,
                'usuario_triagem_id' => $user->id,
                'data_triagem' => now(),
            ]);

            $solicitacao->refresh();
            $solicitacao->load(['paciente', 'exame', 'medicoSolicitante', 'usuarioTriagem']);

            Log::info('Exame recusado na triagem', [
                'solicitacao_id' => $solicitacao->id,
                'usuario_triagem_id' => $user->id,
                'motivo_recusa' => $request->motivo_recusa,
            ]);

            return response()->json([
                'message' => 'Exame recusado e encerrado com sucesso!',
                'data' => $solicitacao
            ]);
        } catch (\Exception $e) {
            Log::error('Erro ao recusar exame: ' . $e->getMessage(), [
                'solicitacao_id' => $id,
                'trace' => $e->getTraceAsString()
            ]);
            return response()->json([
                'message' => 'Erro ao recusar exame',
                'error' => config('app.debug') ? $e->getMessage() : 'Erro interno do servidor'
            ], 500);
        }
    }

    /**
     * Triagem em massa (múltiplos exames da mesma solicitação)
     */
    public function triagemMassa(Request $request)
    {
        try {
            $validator = Validator::make($request->all(), [
                'solicitacao_ids' => 'required|array|min:1',
                'solicitacao_ids.*' => 'required|exists:solicitacoes_exames_laboratoriais,id',
                'acao' => 'required|in:aceitar,agendar,recusar',
                'data_agendamento_laboratorio' => 'required_if:acao,agendar|date|after_or_equal:today',
                'turno_agendamento' => 'required_if:acao,agendar|in:manha,tarde,noite',
                'motivo_recusa' => 'required_if:acao,recusar|string|min:10|max:500',
            ]);

            if ($validator->fails()) {
                return response()->json(['errors' => $validator->errors()], 422);
            }

            $user = auth()->user();
            $solicitacaoIds = $request->solicitacao_ids;
            $acao = $request->acao;
            $sucesso = 0;
            $erros = 0;
            $errosDetalhes = [];
            $solicitacoesAceitas = [];

            DB::beginTransaction();

            try {
                foreach ($solicitacaoIds as $solicitacaoId) {
                    try {
                        $solicitacao = SolicitacaoExameLaboratorio::findOrFail($solicitacaoId);

                        // Verificar permissão
                        if (!$user->isAdminMaster() && $user->hospital_id && $solicitacao->hospital_id != $user->hospital_id) {
                            $erros++;
                            $errosDetalhes[] = "Exame #{$solicitacaoId}: Acesso negado";
                            continue;
                        }

                        // Verificar se pode ser triado
                        if (!$solicitacao->podeSerTriado()) {
                            $erros++;
                            $errosDetalhes[] = "Exame #{$solicitacaoId}: Já foi triado";
                            continue;
                        }

                        // Aplicar ação (exames já não dependem do financeiro)
                        $dadosUpdate = [
                            'usuario_triagem_id' => $user->id,
                            'data_triagem' => now(),
                        ];

                        switch ($acao) {
                            case 'aceitar':
                                $dadosUpdate['status'] = 'aceite_laboratorio';
                                break;
                            case 'agendar':
                                $dadosUpdate['status'] = 'agendado_laboratorio';
                                $dadosUpdate['data_agendamento_laboratorio'] = $request->data_agendamento_laboratorio;
                                $dadosUpdate['turno_agendamento'] = $request->turno_agendamento;
                                break;
                            case 'recusar':
                                $dadosUpdate['status'] = 'nao_realizado_indisponibilidade';
                                $dadosUpdate['motivo_recusa'] = $request->motivo_recusa;
                                break;
                        }

                        $solicitacao->update($dadosUpdate);
                        $sucesso++;
                        
                        // Se for ação de aceitar, armazenar solicitação para gerar RUPE depois
                        if ($acao === 'aceitar') {
                            $solicitacao->load(['paciente', 'exame']);
                            $solicitacoesAceitas[] = $solicitacao;
                        }
                    } catch (\Exception $e) {
                        $erros++;
                        $errosDetalhes[] = "Exame #{$solicitacaoId}: " . $e->getMessage();
                        Log::error("Erro ao processar exame na triagem em massa: {$e->getMessage()}", [
                            'solicitacao_id' => $solicitacaoId,
                        ]);
                    }
                }

                // Se houver exames aceitos, gerar RUPE em grupo opcionalmente (apenas para registo fiscal; fluxo não depende do financeiro)
                $rupeGerado = null;
                if ($acao === 'aceitar' && !empty($solicitacoesAceitas)) {
                    $gruposPorHospital = [];
                    foreach ($solicitacoesAceitas as $solicitacao) {
                        $hospitalId = $solicitacao->hospital_id ?? 'sem_hospital';
                        if (!isset($gruposPorHospital[$hospitalId])) {
                            $gruposPorHospital[$hospitalId] = [];
                        }
                        $gruposPorHospital[$hospitalId][] = $solicitacao;
                    }
                    foreach ($gruposPorHospital as $hospitalId => $examesHospital) {
                        $hospitalCobraExame = \App\Models\ConfiguracaoSistema::getValor('hospital_cobra_exame', $hospitalId, false);
                        if ($hospitalCobraExame) {
                            $grupos = [];
                            foreach ($examesHospital as $solicitacao) {
                                $chave = ($solicitacao->paciente_id ?? 'sem_paciente') . '_' . $hospitalId;
                                if (!isset($grupos[$chave])) {
                                    $grupos[$chave] = [];
                                }
                                $grupos[$chave][] = $solicitacao;
                            }
                            foreach ($grupos as $grupo) {
                                $rupeGerado = $this->gerarRupeParaExames($grupo);
                            }
                        }
                    }
                }

                DB::commit();

                $mensagem = "Triagem concluída: {$sucesso} exame(s) processado(s) com sucesso";
                if ($erros > 0) {
                    $mensagem .= ", {$erros} erro(s)";
                }
                if ($rupeGerado && $rupeGerado['success']) {
                    $mensagem .= ". RUPE gerado: " . ($rupeGerado['numero_rupe'] ?? 'N/A');
                }

                return response()->json([
                    'message' => $mensagem,
                    'sucesso' => $sucesso,
                    'erros' => $erros,
                    'erros_detalhes' => $erros > 0 ? $errosDetalhes : null,
                    'rupe' => $rupeGerado,
                ]);
            } catch (\Exception $e) {
                DB::rollBack();
                throw $e;
            }
        } catch (\Exception $e) {
            Log::error('Erro na triagem em massa: ' . $e->getMessage(), [
                'trace' => $e->getTraceAsString()
            ]);
            return response()->json([
                'message' => 'Erro na triagem em massa',
                'error' => config('app.debug') ? $e->getMessage() : 'Erro interno do servidor'
            ], 500);
        }
    }

    /**
     * Estatísticas de triagem
     */
    public function estatisticas(Request $request)
    {
        try {
            $user = auth()->user();

            $query = SolicitacaoExameLaboratorio::query();

            // Filtrar por hospital (exceto admin_master)
            if ($user->hospital_id && !$user->isAdminMaster()) {
                $query->where('hospital_id', $user->hospital_id);
            }

            // Filtro de data opcional
            if ($request->has('data_inicio')) {
                $query->whereDate('data_solicitacao', '>=', $request->data_inicio);
            }
            if ($request->has('data_fim')) {
                $query->whereDate('data_solicitacao', '<=', $request->data_fim);
            }

            $estatisticas = [
                'solicitado_medico' => (clone $query)->where('status', 'solicitado_medico')->count(),
                'aceite_laboratorio' => (clone $query)->where('status', 'aceite_laboratorio')->count(),
                'agendado_laboratorio' => (clone $query)->where('status', 'agendado_laboratorio')->count(),
                'nao_realizado_indisponibilidade' => (clone $query)->where('status', 'nao_realizado_indisponibilidade')->count(),
                'em_processamento' => (clone $query)->where('status', 'em_processamento')->count(),
                'concluido' => (clone $query)->where('status', 'concluido')->count(),
                'total' => (clone $query)->count(),
            ];

            return response()->json($estatisticas);
        } catch (\Exception $e) {
            Log::error('Erro ao buscar estatísticas de triagem: ' . $e->getMessage());
            return response()->json([
                'message' => 'Erro ao buscar estatísticas',
                'error' => config('app.debug') ? $e->getMessage() : 'Erro interno do servidor'
            ], 500);
        }
    }
}

