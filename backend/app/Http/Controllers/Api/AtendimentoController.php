<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Atendimento;
use App\Models\AtendimentoHistorico;
use App\Models\SolicitacaoExameLaboratorio;
use App\Models\Triagem;
use App\Traits\PreparaDadosPdf;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Facades\Log;
use Barryvdh\DomPDF\Facade\Pdf;
use Carbon\Carbon;

class AtendimentoController extends Controller
{
    use PreparaDadosPdf;
    public function index(Request $request)
    {
        try {
            $query = Atendimento::with([
                'paciente:id,nome,nif,email,telefone',
                'medico:id,nome,especialidade,crm',
                'enfermeiro:id,nome,registro',
                'hospital:id,nome,tipo',
                'usuario:id,name,email',
            ]);

            $user = auth()->user();
            
            // Filtrar por hospital - todos médicos e enfermeiros do hospital podem ver
            if ($user && !$user->isAdminMaster() && $user->hospital_id) {
                $query->where('hospital_id', $user->hospital_id);
            }

            // Filtros
            if ($request->has('status')) {
                $query->where('status', $request->status);
            }

            if ($request->has('data')) {
                $query->whereDate('data_atendimento', $request->data);
            }

            if ($request->has('medico_id')) {
                $query->where('medico_id', $request->medico_id);
            }

            if ($request->has('paciente_id')) {
                $query->where('paciente_id', $request->paciente_id);
            }

            if ($request->has('tipo_atendimento')) {
                $query->where('tipo_atendimento', $request->tipo_atendimento);
            }

            if ($request->has('search')) {
                $search = $request->search;
                $query->where(function($q) use ($search) {
                    $q->whereHas('paciente', function($q) use ($search) {
                        $q->where('nome', 'like', "%{$search}%")
                          ->orWhere('nif', 'like', "%{$search}%");
                    })
                    ->orWhereHas('medico', function($q) use ($search) {
                        $q->where('nome', 'like', "%{$search}%");
                    })
                    ->orWhereHas('enfermeiro', function($q) use ($search) {
                        $q->where('nome', 'like', "%{$search}%");
                    });
                });
            }

            $perPage = $request->get('per_page', 15);
            
            // Se per_page for muito grande, usar get() em vez de paginate()
            if ($perPage >= 1000) {
                $atendimentos = $query->orderBy('data_atendimento', 'desc')
                                      ->orderBy('hora_atendimento', 'desc')
                                      ->get();
                // Retornar no formato esperado pelo frontend
                return response()->json([
                    'data' => $atendimentos,
                    'total' => $atendimentos->count(),
                    'per_page' => $atendimentos->count(),
                    'current_page' => 1,
                    'last_page' => 1,
                ]);
            }
            
            $atendimentos = $query->orderBy('data_atendimento', 'desc')
                                  ->orderBy('hora_atendimento', 'desc')
                                  ->paginate($perPage);

            return response()->json($atendimentos);
        } catch (\Exception $e) {
            Log::error('Erro ao buscar atendimentos: ' . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
                'request' => $request->all()
            ]);
            return response()->json([
                'message' => 'Erro ao buscar atendimentos',
                'error' => config('app.debug') ? $e->getMessage() : 'Erro interno do servidor'
            ], 500);
        }
    }

    public function store(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'paciente_id' => 'required|exists:pacientes,id',
            'medico_id' => 'nullable|exists:medicos,id',
            'enfermeiro_id' => 'nullable|exists:enfermeiros,id',
            'data_atendimento' => 'required|date',
            'hora_atendimento' => 'required',
            'tipo_atendimento' => 'required|in:ambulatorial,emergencia,urgencia,rotina',
            'queixa_principal' => 'nullable|string',
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        $user = auth()->user();
        
        // Validar que paciente não tem atendimento em_andamento
        $atendimentoExistente = Atendimento::where('paciente_id', $request->paciente_id)
            ->where('status', 'em_andamento')
            ->where('hospital_id', $user->hospital_id)
            ->first();
        
        if ($atendimentoExistente) {
            return response()->json([
                'errors' => ['paciente_id' => ['Este paciente já possui um atendimento em andamento. Finalize ou cancele o atendimento anterior antes de criar um novo.']]
            ], 422);
        }

        // Médico/enfermeiro não é obrigatório no início - pode ser definido depois
        $data = $request->all();
        $data['hospital_id'] = $user->hospital_id;
        $data['usuario_id'] = $user->id;
        $data['status'] = 'em_andamento';
        // Não definir médico/enfermeiro se não foi informado
        if (!$request->medico_id) {
            $data['medico_id'] = null;
        }
        if (!$request->enfermeiro_id) {
            $data['enfermeiro_id'] = null;
        }

        $atendimento = Atendimento::create($data);
        
        // Registrar histórico de criação
        \App\Models\AtendimentoHistorico::create([
            'atendimento_id' => $atendimento->id,
            'usuario_id' => $user->id,
            'medico_id' => $atendimento->medico_id,
            'enfermeiro_id' => $atendimento->enfermeiro_id,
            'acao' => 'criado',
            'descricao' => 'Atendimento criado',
        ]);

        return response()->json([
            'message' => 'Atendimento criado com sucesso!',
            'data' => $atendimento->load(['paciente', 'medico', 'enfermeiro', 'hospital'])
        ], 201);
    }

    public function show($id)
    {
        try {
            $atendimento = Atendimento::with([
                'paciente',
                'medico',
                'enfermeiro',
                'hospital',
                'usuario',
                'solicitacoesExames.exame',
            ])->findOrFail($id);

            $user = auth()->user();
            
            // Verificar permissão
            if ($user && !$user->isAdminMaster() && $user->hospital_id) {
                if ($atendimento->hospital_id != $user->hospital_id) {
                    return response()->json([
                        'message' => 'Acesso negado'
                    ], 403);
                }
            }

            return response()->json(['data' => $atendimento]);
        } catch (\Exception $e) {
            return response()->json([
                'message' => 'Atendimento não encontrado',
                'error' => config('app.debug') ? $e->getMessage() : 'Erro interno do servidor'
            ], 404);
        }
    }

    public function update(Request $request, $id)
    {
        try {
            Log::info('Iniciando atualização de atendimento', [
                'atendimento_id' => $id,
                'user_id' => auth()->id(),
                'request_keys' => array_keys($request->all())
            ]);
            
            $atendimento = Atendimento::findOrFail($id);

            $user = auth()->user();
            
            if (!$user) {
                Log::warning('Usuário não autenticado ao tentar atualizar atendimento', [
                    'atendimento_id' => $id
                ]);
                return response()->json([
                    'message' => 'Usuário não autenticado'
                ], 401);
            }
            
            // Verificar permissão
            if (!$user->isAdminMaster() && $user->hospital_id) {
                if ($atendimento->hospital_id != $user->hospital_id) {
                    return response()->json([
                        'message' => 'Acesso negado'
                    ], 403);
                }
            }

            $validator = Validator::make($request->all(), [
                'medico_id' => 'nullable|exists:medicos,id',
                'enfermeiro_id' => 'nullable|exists:enfermeiros,id',
                'queixa_principal' => 'nullable|string',
                'historia_doenca_atual' => 'nullable|string',
                'historia_patologica_pregressa' => 'nullable|string',
                'historia_familiar' => 'nullable|string',
                'historia_social' => 'nullable|string',
                'exame_fisico' => 'nullable|string',
                'pressao_arterial' => 'nullable|string',
                'frequencia_cardiaca' => 'nullable|string',
                'frequencia_respiratoria' => 'nullable|string',
                'temperatura' => 'nullable|string',
                'peso' => 'nullable|string',
                'altura' => 'nullable|string',
                'diagnostico' => 'nullable|string',
                'conduta' => 'nullable|string',
                'prescricao' => 'nullable|string',
                'procedimentos' => 'nullable|string',
                'observacoes' => 'nullable|string',
                'status' => 'nullable|in:em_andamento,finalizado,cancelado',
                'acao' => 'nullable|string', // Tipo de ação para histórico
            ]);

            if ($validator->fails()) {
                return response()->json(['errors' => $validator->errors()], 422);
            }

            // Capturar dados anteriores para histórico (apenas atributos, sem relacionamentos)
            try {
                $dadosAnteriores = $atendimento->getAttributes();
            } catch (\Exception $e) {
                Log::warning('Erro ao obter atributos anteriores', [
                    'atendimento_id' => $atendimento->id,
                    'error' => $e->getMessage()
                ]);
                $dadosAnteriores = [];
            }
            
            // Filtrar apenas campos fillable e remover campos de controle
            $dadosParaAtualizar = $request->only([
                'medico_id',
                'enfermeiro_id',
                'queixa_principal',
                'historia_doenca_atual',
                'historia_patologica_pregressa',
                'historia_familiar',
                'historia_social',
                'exame_fisico',
                'pressao_arterial',
                'frequencia_cardiaca',
                'frequencia_respiratoria',
                'temperatura',
                'peso',
                'altura',
                'diagnostico',
                'conduta',
                'prescricao',
                'procedimentos',
                'observacoes',
                'status',
            ]);
            
            // Remover apenas campos null/vazios (mas manter 0, false, etc)
            $dadosParaAtualizar = array_filter($dadosParaAtualizar, function($value, $key) {
                // Permitir valores booleanos, numéricos (incluindo 0), e strings não vazias
                if ($value === null) return false;
                if ($value === '') return false;
                return true;
            }, ARRAY_FILTER_USE_BOTH);
            
            // Atualizar atendimento apenas se houver dados para atualizar
            if (!empty($dadosParaAtualizar)) {
                try {
                    Log::info('Atualizando atendimento', [
                        'atendimento_id' => $atendimento->id,
                        'campos' => array_keys($dadosParaAtualizar)
                    ]);
                    $atendimento->update($dadosParaAtualizar);
                    $atendimento->refresh(); // Recarregar após update
                } catch (\Exception $e) {
                    Log::error('Erro ao atualizar registro do atendimento', [
                        'atendimento_id' => $atendimento->id,
                        'error' => $e->getMessage(),
                        'trace' => $e->getTraceAsString()
                    ]);
                    throw $e; // Re-lançar para ser capturado pelo catch principal
                }
            }
            
            // Registrar histórico baseado na ação (apenas se ação foi especificada e usuário existe)
            if ($user && $request->has('acao') && $request->acao !== 'atualizado') {
                try {
                    $acao = $request->get('acao');
                    $descricao = $this->getDescricaoAcao($acao, $request->all());
                    
                    // Determinar médico/enfermeiro do usuário atual
                    $medicoId = $user->medico_id ?? $request->get('medico_id');
                    $enfermeiroId = $user->enfermeiro_id ?? $request->get('enfermeiro_id');
                    
                    // Recarregar atendimento para obter dados atualizados
                    $atendimento->refresh();
                    
                    // Obter apenas atributos do modelo (sem relacionamentos) para evitar problemas de serialização JSON
                    $dadosNovos = $atendimento->getAttributes();
                    
                    AtendimentoHistorico::create([
                        'atendimento_id' => $atendimento->id,
                        'usuario_id' => $user->id,
                        'medico_id' => $medicoId,
                        'enfermeiro_id' => $enfermeiroId,
                        'acao' => $acao,
                        'descricao' => $descricao,
                        'dados_anteriores' => $dadosAnteriores,
                        'dados_novos' => $dadosNovos,
                    ]);
                } catch (\Exception $e) {
                    // Log do erro mas não interrompe o fluxo
                    Log::warning('Erro ao registrar histórico de atendimento: ' . $e->getMessage());
                }
            }
            
            // Se mudou status para finalizado, registrar ação específica
            if ($user && $request->has('status') && $request->status === 'finalizado' && $atendimento->status === 'finalizado') {
                try {
                    $medicoId = $user->medico_id ?? $request->get('medico_id');
                    $enfermeiroId = $user->enfermeiro_id ?? $request->get('enfermeiro_id');
                    
                    AtendimentoHistorico::create([
                        'atendimento_id' => $atendimento->id,
                        'usuario_id' => $user->id,
                        'medico_id' => $medicoId,
                        'enfermeiro_id' => $enfermeiroId,
                        'acao' => 'finalizado',
                        'descricao' => 'Atendimento finalizado',
                    ]);
                } catch (\Exception $e) {
                    // Log do erro mas não interrompe o fluxo
                    Log::warning('Erro ao registrar histórico de finalização: ' . $e->getMessage());
                }
            }

            // Recarregar relacionamentos antes de retornar
            try {
                $atendimento->load(['paciente', 'medico', 'enfermeiro', 'hospital']);
            } catch (\Exception $e) {
                Log::warning('Erro ao carregar relacionamentos do atendimento', [
                    'atendimento_id' => $atendimento->id,
                    'error' => $e->getMessage()
                ]);
            }
            
            return response()->json([
                'message' => 'Atendimento atualizado com sucesso!',
                'data' => $atendimento
            ]);
        } catch (\Exception $e) {
            Log::error('Erro ao atualizar atendimento', [
                'atendimento_id' => $id,
                'user_id' => auth()->id(),
                'error' => $e->getMessage(),
                'trace' => $e->getTraceAsString(),
                'request_data' => $request->except(['password', 'token'])
            ]);
            return response()->json([
                'message' => 'Erro ao atualizar atendimento',
                'error' => config('app.debug') ? $e->getMessage() : 'Erro interno do servidor'
            ], 500);
        }
    }

    public function destroy($id)
    {
        try {
            $atendimento = Atendimento::findOrFail($id);

            $user = auth()->user();
            
            if (!$user) {
                return response()->json([
                    'message' => 'Usuário não autenticado.'
                ], 401);
            }
            
            // Apenas admins podem deletar atendimentos concluídos/finalizados
            if (!$user->isAdmin() && !$user->isAdminMaster()) {
                return response()->json([
                    'message' => 'Apenas administradores podem deletar atendimentos.'
                ], 403);
            }
            
            // Apenas atendimentos finalizados podem ser deletados por admins
            if ($atendimento->status !== 'finalizado') {
                return response()->json([
                    'message' => 'Apenas atendimentos finalizados podem ser deletados.'
                ], 403);
            }
            
            // Verificar se o admin pode deletar atendimentos da sua instituição
            if ($user->isAdminMaster()) {
                // Admin master pode deletar qualquer atendimento finalizado
            } elseif ($user->isAdmin() && $user->hospital_id) {
                // Admin pode deletar apenas atendimentos finalizados do seu hospital
                if ($atendimento->hospital_id != $user->hospital_id) {
                    return response()->json([
                        'message' => 'Você só pode deletar atendimentos finalizados da sua instituição.'
                    ], 403);
                }
            } else {
                return response()->json([
                    'message' => 'Acesso negado.'
                ], 403);
            }

            // Buscar e apagar a triagem associada
            // Usar o relacionamento do modelo para garantir consistência
            $triagem = $atendimento->triagem;
            if ($triagem) {
                Log::info('Apagando triagem associada ao atendimento', [
                    'atendimento_id' => $id,
                    'triagem_id' => $triagem->id
                ]);
                $triagem->delete();
            }

            // Apagar o atendimento
            $atendimento->delete();

            Log::info('Atendimento excluído com sucesso', [
                'atendimento_id' => $id,
                'user_id' => $user ? $user->id : null
            ]);

            return response()->json(['message' => 'Atendimento excluído com sucesso!'], 200);
        } catch (\Exception $e) {
            Log::error('Erro ao excluir atendimento', [
                'atendimento_id' => $id ?? null,
                'error' => $e->getMessage(),
                'trace' => $e->getTraceAsString()
            ]);
            return response()->json([
                'message' => 'Erro ao excluir atendimento',
                'error' => config('app.debug') ? $e->getMessage() : 'Erro interno do servidor'
            ], 500);
        }
    }

    /**
     * Obter histórico de atendimentos de um paciente
     */
    public function historicoPaciente($pacienteId)
    {
        try {
            $user = auth()->user();
            
            $atendimentos = Atendimento::with([
                'medico',
                'enfermeiro',
                'hospital',
                'historico.usuario',
                'historico.medico',
                'historico.enfermeiro',
            ])
            ->where('paciente_id', $pacienteId)
            ->where('hospital_id', $user->hospital_id)
            ->orderBy('data_atendimento', 'desc')
            ->orderBy('hora_atendimento', 'desc')
            ->get();

            return response()->json(['data' => $atendimentos]);
        } catch (\Exception $e) {
            return response()->json([
                'message' => 'Erro ao buscar histórico',
                'error' => config('app.debug') ? $e->getMessage() : 'Erro interno do servidor'
            ], 500);
        }
    }

    /**
     * Registrar ação específica (anamnese, prescrição, exame)
     */
    public function registrarAcao(Request $request, $id)
    {
        try {
            $atendimento = Atendimento::findOrFail($id);

            $user = auth()->user();
            
            // Verificar permissão
            if ($user && !$user->isAdminMaster() && $user->hospital_id) {
                if ($atendimento->hospital_id != $user->hospital_id) {
                    return response()->json([
                        'message' => 'Acesso negado'
                    ], 403);
                }
            }

            $validator = Validator::make($request->all(), [
                'acao' => 'required|in:anamnese_atualizada,prescricao_criada,prescricao_atualizada,exame_solicitado,exame_atualizado',
                'descricao' => 'nullable|string',
                'dados' => 'nullable|array',
            ]);

            if ($validator->fails()) {
                return response()->json(['errors' => $validator->errors()], 422);
            }

            $medicoId = $user->medico_id ?? $request->get('medico_id');
            $enfermeiroId = $user->enfermeiro_id ?? $request->get('enfermeiro_id');

            $historico = AtendimentoHistorico::create([
                'atendimento_id' => $atendimento->id,
                'usuario_id' => $user->id,
                'medico_id' => $medicoId,
                'enfermeiro_id' => $enfermeiroId,
                'acao' => $request->acao,
                'descricao' => $request->descricao ?? $this->getDescricaoAcao($request->acao),
                'dados_novos' => $request->dados,
            ]);

            return response()->json([
                'message' => 'Ação registrada com sucesso!',
                'data' => $historico->load(['usuario', 'medico', 'enfermeiro'])
            ], 201);
        } catch (\Exception $e) {
            return response()->json([
                'message' => 'Erro ao registrar ação',
                'error' => config('app.debug') ? $e->getMessage() : 'Erro interno do servidor'
            ], 500);
        }
    }

    /**
     * Obter descrição da ação
     */
    private function getDescricaoAcao($acao, $dados = [])
    {
        $descricoes = [
            'criado' => 'Atendimento criado',
            'anamnese_atualizada' => 'Anamnese atualizada',
            'prescricao_criada' => 'Prescrição criada',
            'prescricao_atualizada' => 'Prescrição atualizada',
            'exame_solicitado' => 'Exame solicitado',
            'exame_atualizado' => 'Exame atualizado',
            'finalizado' => 'Atendimento finalizado',
            'cancelado' => 'Atendimento cancelado',
        ];

        return $descricoes[$acao] ?? 'Ação realizada';
    }

    /**
     * Prepara dados comuns para todos os documentos PDF
     */
    // Método mantido para compatibilidade, mas agora usa o trait
    private function prepararDadosComunsPdf($hospitalId = null)
    {
        return $this->prepararDadosComuns($hospitalId);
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
        $response->headers->set('Expires', '0');
        
        return $response;
    }

    /**
     * 1. GERAR RECEITA MÉDICA (PRESCRIÇÃO)
     */
    public function gerarReceita($id)
    {
        try {
            $atendimento = Atendimento::with(['paciente', 'medico', 'enfermeiro', 'hospital'])->findOrFail($id);

            $user = auth()->user();
            
            // Verificar permissão
            if ($user && !$user->isAdminMaster() && $user->hospital_id) {
                if ($atendimento->hospital_id != $user->hospital_id) {
                    return response()->json([
                        'message' => 'Acesso negado'
                    ], 403);
                }
            }

            // Buscar configuração do PDF baseada no hospital do atendimento
            $hospitalId = $atendimento->hospital_id ?? null;
            $dadosComuns = $this->prepararDadosComunsPdf($hospitalId);
            
            $data = array_merge($dadosComuns, [
                'atendimento' => $atendimento,
            ]);
            
            $pdf = Pdf::loadView('documentos.atendimento.prescricao', $data);
            $nomeArquivo = 'receita-medica-atendimento-' . $atendimento->id . '-' . Carbon::now()->format('YmdHis') . '.pdf';
            
            $response = $pdf->stream($nomeArquivo);
            return $this->adicionarHeadersCors($response, $nomeArquivo);
        } catch (\Exception $e) {
            Log::error('Erro ao gerar receita médica', [
                'atendimento_id' => $id,
                'error' => $e->getMessage()
            ]);
            return response()->json([
                'message' => 'Erro ao gerar receita médica',
                'error' => config('app.debug') ? $e->getMessage() : 'Erro interno do servidor'
            ], 500);
        }
    }

    /**
     * 2. GERAR SOLICITAÇÃO DE EXAMES
     */
    public function gerarSolicitacaoExames($id)
    {
        try {
            $atendimento = Atendimento::with([
                'paciente', 
                'medico', 
                'enfermeiro', 
                'hospital',
                'solicitacoesExames.exame'
            ])->findOrFail($id);

            $user = auth()->user();
            
            // Verificar permissão
            if ($user && !$user->isAdminMaster() && $user->hospital_id) {
                if ($atendimento->hospital_id != $user->hospital_id) {
                    return response()->json([
                        'message' => 'Acesso negado'
                    ], 403);
                }
            }

            $solicitacoes = $atendimento->solicitacoesExames;

            if ($solicitacoes->isEmpty()) {
                return response()->json([
                    'message' => 'Nenhum exame solicitado para este atendimento'
                ], 404);
            }

            // Buscar configuração do PDF baseada no hospital do atendimento
            $hospitalId = $atendimento->hospital_id ?? null;
            $dadosComuns = $this->prepararDadosComunsPdf($hospitalId);
            
            $data = array_merge($dadosComuns, [
                'atendimento' => $atendimento,
                'solicitacoes' => $solicitacoes,
            ]);
            
            $pdf = Pdf::loadView('documentos.atendimento.requisicao-exame', $data);
            $nomeArquivo = 'solicitacao-exames-atendimento-' . $atendimento->id . '-' . Carbon::now()->format('YmdHis') . '.pdf';
            
            $response = $pdf->stream($nomeArquivo);
            return $this->adicionarHeadersCors($response, $nomeArquivo);
        } catch (\Exception $e) {
            Log::error('Erro ao gerar solicitação de exames', [
                'atendimento_id' => $id,
                'error' => $e->getMessage()
            ]);
            return response()->json([
                'message' => 'Erro ao gerar solicitação de exames',
                'error' => config('app.debug') ? $e->getMessage() : 'Erro interno do servidor'
            ], 500);
        }
    }

    /**
     * 3. GERAR COMPROVATIVO DE ATENDIMENTO
     */
    public function gerarComprovante($id)
    {
        try {
            $atendimento = Atendimento::with(['paciente', 'medico', 'enfermeiro', 'hospital'])->findOrFail($id);

            $user = auth()->user();
            
            // Verificar permissão
            if ($user && !$user->isAdminMaster() && $user->hospital_id) {
                if ($atendimento->hospital_id != $user->hospital_id) {
                    return response()->json([
                        'message' => 'Acesso negado'
                    ], 403);
                }
            }

            // Buscar configuração do PDF baseada no hospital do atendimento
            $hospitalId = $atendimento->hospital_id ?? null;
            $dadosComuns = $this->prepararDadosComunsPdf($hospitalId);
            
            $data = array_merge($dadosComuns, [
                'atendimento' => $atendimento,
            ]);
            
            $pdf = Pdf::loadView('documentos.atendimento.comprovante', $data);
            $nomeArquivo = 'comprovante-atendimento-' . $atendimento->id . '-' . Carbon::now()->format('YmdHis') . '.pdf';
            
            $response = $pdf->stream($nomeArquivo);
            return $this->adicionarHeadersCors($response, $nomeArquivo);
        } catch (\Exception $e) {
            Log::error('Erro ao gerar comprovante de atendimento', [
                'atendimento_id' => $id,
                'error' => $e->getMessage()
            ]);
            return response()->json([
                'message' => 'Erro ao gerar comprovante de atendimento',
                'error' => config('app.debug') ? $e->getMessage() : 'Erro interno do servidor'
            ], 500);
        }
    }

    /**
     * 4. GERAR JUSTIFICATIVO DE ATENDIMENTO
     */
    public function gerarJustificativo($id, Request $request)
    {
        try {
            $atendimento = Atendimento::with(['paciente', 'medico', 'enfermeiro', 'hospital'])->findOrFail($id);

            $user = auth()->user();
            
            // Verificar permissão
            if ($user && !$user->isAdminMaster() && $user->hospital_id) {
                if ($atendimento->hospital_id != $user->hospital_id) {
                    return response()->json([
                        'message' => 'Acesso negado'
                    ], 403);
                }
            }

            // Validar que o atendimento está em andamento ou finalizado
            if (!in_array($atendimento->status, ['em_andamento', 'finalizado'])) {
                return response()->json([
                    'message' => 'Apenas atendimentos em andamento ou finalizados podem gerar justificativo',
                    'error' => 'Atendimento não válido'
                ], 422);
            }
            
            // Validar dados do justificativo
            $validated = $request->validate([
                'tipo_justificativo' => 'required|in:saude,doenca,comparecimento',
                'dias_afastamento' => 'nullable|string',
                'cid' => 'nullable|string|max:20',
                'observacoes' => 'nullable|string|max:500',
            ]);
            
            // Converter dias_afastamento para inteiro se fornecido e válido
            $diasAfastamento = null;
            if (!empty($validated['dias_afastamento']) && is_numeric($validated['dias_afastamento'])) {
                $diasAfastamento = (int) $validated['dias_afastamento'];
                if ($diasAfastamento < 0 || $diasAfastamento > 365) {
                    return response()->json([
                        'message' => 'Dias de afastamento deve ser entre 0 e 365',
                        'error' => 'Dias de afastamento inválido'
                    ], 422);
                }
            }
            
            // Validação adicional: dias de afastamento obrigatório para justificativo de doença
            if ($validated['tipo_justificativo'] === 'doenca' && ($diasAfastamento === null || $diasAfastamento <= 0)) {
                return response()->json([
                    'message' => 'Dias de afastamento são obrigatórios para justificativo de doença',
                    'error' => 'Dias de afastamento obrigatório'
                ], 422);
            }

            // Buscar configuração do PDF baseada no hospital do atendimento
            $hospitalId = $atendimento->hospital_id ?? null;
            $dadosComuns = $this->prepararDadosComunsPdf($hospitalId);
            
            $data = array_merge($dadosComuns, [
                'atendimento' => $atendimento,
                'tipo_justificativo' => $validated['tipo_justificativo'],
                'dias_afastamento' => $diasAfastamento,
                'cid' => !empty($validated['cid']) ? trim($validated['cid']) : null,
                'observacoes' => !empty($validated['observacoes']) ? trim($validated['observacoes']) : null,
            ]);
            
            $pdf = Pdf::loadView('documentos.atendimento.justificativo', $data);
            $nomeArquivo = 'justificativo-atendimento-' . $atendimento->id . '-' . Carbon::now()->format('YmdHis') . '.pdf';
            
            $response = $pdf->stream($nomeArquivo);
            return $this->adicionarHeadersCors($response, $nomeArquivo);
        } catch (\Illuminate\Validation\ValidationException $e) {
            return response()->json([
                'message' => 'Erro de validação',
                'errors' => $e->errors()
            ], 422);
        } catch (\Exception $e) {
            Log::error('Erro ao gerar justificativo de atendimento', [
                'atendimento_id' => $id,
                'error' => $e->getMessage()
            ]);
            return response()->json([
                'message' => 'Erro ao gerar justificativo de atendimento',
                'error' => config('app.debug') ? $e->getMessage() : 'Erro interno do servidor'
            ], 500);
        }
    }

    /**
     * 5. GERAR RELATÓRIO DE ATENDIMENTOS
     */
    public function gerarRelatorio(Request $request)
    {
        try {
            $user = auth()->user();
            
            // Validar filtros
            $validated = $request->validate([
                'data_inicio' => 'required|date',
                'data_fim' => 'required|date|after_or_equal:data_inicio',
                'status' => 'nullable|in:em_andamento,finalizado,cancelado',
                'tipo_atendimento' => 'nullable|in:ambulatorial,emergencia,urgencia,rotina',
                'medico_id' => 'nullable|exists:medicos,id',
                'hospital_id' => 'nullable|exists:hospitais,id',
                'idade_minima' => 'nullable|integer|min:0|max:150',
                'idade_maxima' => 'nullable|integer|min:0|max:150|gte:idade_minima',
                'enfermeiro_id' => 'nullable|exists:enfermeiros,id',
            ]);

            $query = Atendimento::with([
                'paciente:id,nome,nif,data_nascimento',
                'medico:id,nome,especialidade,crm',
                'enfermeiro:id,nome,registro',
                'hospital:id,nome',
            ]);

            // Filtrar por hospital do usuário
            if ($user && !$user->isAdminMaster() && $user->hospital_id) {
                $query->where('hospital_id', $user->hospital_id);
            }

            // Aplicar filtros
            $query->whereBetween('data_atendimento', [
                $validated['data_inicio'],
                $validated['data_fim']
            ]);

            if (!empty($validated['status'])) {
                $query->where('status', $validated['status']);
            }

            if (!empty($validated['tipo_atendimento'])) {
                $query->where('tipo_atendimento', $validated['tipo_atendimento']);
            }

            if (!empty($validated['medico_id'])) {
                $query->where('medico_id', $validated['medico_id']);
            }

            if (!empty($validated['hospital_id']) && $user && $user->isAdminMaster()) {
                $query->where('hospital_id', $validated['hospital_id']);
            }

            if (!empty($validated['enfermeiro_id'])) {
                $query->where('enfermeiro_id', $validated['enfermeiro_id']);
            }

            // Filtro por faixa etária
            if (!empty($validated['idade_minima']) || !empty($validated['idade_maxima'])) {
                $query->whereHas('paciente', function($q) use ($validated) {
                    if (!empty($validated['idade_minima'])) {
                        // Idade mínima: paciente deve ter pelo menos X anos
                        // Data de nascimento deve ser <= (hoje - X anos)
                        $dataMaxima = Carbon::now()->subYears($validated['idade_minima']);
                        $q->where('data_nascimento', '<=', $dataMaxima->format('Y-m-d'));
                    }
                    if (!empty($validated['idade_maxima'])) {
                        // Idade máxima: paciente deve ter no máximo X anos
                        // Data de nascimento deve ser >= (hoje - X anos - 1 dia)
                        $dataMinima = Carbon::now()->subYears($validated['idade_maxima'] + 1)->addDay();
                        $q->where('data_nascimento', '>=', $dataMinima->format('Y-m-d'));
                    }
                });
            }

            $atendimentos = $query->orderBy('data_atendimento', 'desc')
                                  ->orderBy('hora_atendimento', 'desc')
                                  ->get();

            // Estatísticas
            $totalAtendimentos = $atendimentos->count();
            $porStatus = $atendimentos->groupBy('status')->map->count();
            $porTipo = $atendimentos->groupBy('tipo_atendimento')->map->count();
            $porDia = $atendimentos->groupBy(function($item) {
                return \Carbon\Carbon::parse($item->data_atendimento)->format('d/m/Y');
            })->map->count();

            // Buscar configuração do PDF baseada no hospital do usuário ou do filtro
            $hospitalId = $validated['hospital_id'] ?? $user->hospital_id ?? null;
            $dadosComuns = $this->prepararDadosComunsPdf($hospitalId);
            
            // Garantir que todas as chaves existam no array de filtros
            $filtros = [
                'status' => $validated['status'] ?? null,
                'tipo_atendimento' => $validated['tipo_atendimento'] ?? null,
                'medico_id' => $validated['medico_id'] ?? null,
                'enfermeiro_id' => $validated['enfermeiro_id'] ?? null,
                'hospital_id' => $validated['hospital_id'] ?? null,
                'idade_minima' => $validated['idade_minima'] ?? null,
                'idade_maxima' => $validated['idade_maxima'] ?? null,
            ];
            
            $data = array_merge($dadosComuns, [
                'atendimentos' => $atendimentos,
                'data_inicio' => $validated['data_inicio'],
                'data_fim' => $validated['data_fim'],
                'filtros' => $filtros,
                'estatisticas' => [
                    'total' => $totalAtendimentos,
                    'por_status' => $porStatus,
                    'por_tipo' => $porTipo,
                    'por_dia' => $porDia,
                ],
            ]);
            
            $pdf = Pdf::loadView('relatorios.atendimentos-periodo', $data);
            $nomeArquivo = 'relatorio-atendimentos-' . Carbon::now()->format('YmdHis') . '.pdf';
            
            $response = $pdf->stream($nomeArquivo);
            return $this->adicionarHeadersCors($response, $nomeArquivo);
        } catch (\Illuminate\Validation\ValidationException $e) {
            return response()->json([
                'message' => 'Erro de validação',
                'errors' => $e->errors()
            ], 422);
        } catch (\Exception $e) {
            Log::error('Erro ao gerar relatório de atendimentos', [
                'error' => $e->getMessage()
            ]);
            return response()->json([
                'message' => 'Erro ao gerar relatório de atendimentos',
                'error' => config('app.debug') ? $e->getMessage() : 'Erro interno do servidor'
            ], 500);
        }
    }
}
