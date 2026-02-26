<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\YeastarService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Validator;

/**
 * Controlador Yeastar simplificado: apenas discar via API.
 * Não persiste em banco; demais endpoints retornam 501.
 */
class YeastarController extends Controller
{
    public function __construct(private YeastarService $yeastarService)
    {
    }

    /**
     * Fazer uma chamada.
     */
    public function fazerChamada(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'to' => 'required|string',
            'mensagem' => 'required|string|min:1', // Mínimo 1 caractere (qualquer texto válido)
            'paciente_id' => 'nullable|integer|exists:pacientes,id',
            'consulta_id' => 'nullable|integer|exists:consultas,id',
            'tipo' => 'nullable|string',
            'observacoes' => 'nullable|string',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Dados inválidos',
                'errors' => $validator->errors(),
            ], 422);
        }

        try {
            // Obter usuário autenticado e hospital
            $user = $request->user();
            $hospitalId = $user->hospital_id ?? ($user->medico->hospital_id ?? null);
            
            // Usar mensagem do formulário (obrigatória)
            $mensagemTexto = trim($request->input('mensagem'));
            $tipo = $request->input('tipo', 'geral');
            $observacoes = $request->input('observacoes');
            
            // Usar exatamente a mensagem fornecida pelo usuário (sem geração automática)
            $result = $this->yeastarService->fazerChamada(
                $request->input('to'),
                $request->input('paciente_id'),
                $request->input('consulta_id'),
                $user->id ?? null,
                $hospitalId,
                $tipo,
                $observacoes,
                null, // mensagemAudio
                $mensagemTexto // mensagemTexto - isso fará usar CFD
            );

            // Log detalhado do resultado
            Log::info('Yeastar fazerChamada: Resultado retornado', [
                'success' => $result['success'] ?? false,
                'has_mensagem_preview' => isset($result['mensagem_preview']),
                'has_error' => isset($result['error']),
                'error_message' => $result['error'] ?? null,
                'call_id' => $result['call_id'] ?? null,
                'method' => $result['method'] ?? null,
            ]);

            // Se sucesso e tem mensagem_preview, retornar apenas mensagem_preview
            if ($result['success'] && isset($result['mensagem_preview'])) {
                Log::info('Yeastar fazerChamada: Retornando apenas mensagem_preview');
                return response()->json([
                    'mensagem_preview' => $result['mensagem_preview'],
                ], 200);
            }
            
            // Se erro, retornar JSON completo com erro
            Log::warning('Yeastar fazerChamada: Retornando erro', [
                'result' => $result,
                'status_code' => $result['success'] ? 200 : 400,
            ]);
            return response()->json(array_merge($result, ['success' => false]), $result['success'] ? 200 : 400);
        } catch (\Throwable $e) {
            Log::error('Yeastar: erro ao fazer chamada', [
                'error' => $e->getMessage(),
                'trace' => $e->getTraceAsString(),
            ]);
            return response()->json([
                'success' => false,
                'error' => $e->getMessage(),
            ], 500);
        }
    }

    /**
     * Fazer chamadas para múltiplos números
     */
    public function fazerChamadaMultipla(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'numeros' => 'required|array|min:1',
            'numeros.*' => 'required|string',
            'mensagem' => 'required|string|min:1',
            'paciente_id' => 'nullable|integer|exists:pacientes,id',
            'consulta_id' => 'nullable|integer|exists:consultas,id',
            'tipo' => 'nullable|string',
            'observacoes' => 'nullable|string',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Dados inválidos',
                'errors' => $validator->errors(),
            ], 422);
        }

        try {
            $user = $request->user();
            $hospitalId = $user->hospital_id ?? ($user->medico->hospital_id ?? null);
            $numeros = $request->input('numeros', []);
            $mensagemTexto = trim($request->input('mensagem'));
            $tipo = $request->input('tipo', 'geral');
            $observacoes = $request->input('observacoes');
            $pacienteId = $request->input('paciente_id');
            $consultaId = $request->input('consulta_id');

            $resultados = [];
            $totalSucessos = 0;
            $totalErros = 0;

            Log::info('Yeastar fazerChamadaMultipla: Iniciando', [
                'total_numeros' => count($numeros),
                'tipo' => $tipo,
            ]);

            // Processar cada número sequencialmente (pode melhorar para paralelo depois)
            foreach ($numeros as $numero) {
                $numeroLimpo = trim($numero);
                if (empty($numeroLimpo)) {
                    continue;
                }

                try {
                    Log::info('Yeastar fazerChamadaMultipla: Processando número', [
                        'numero' => $numeroLimpo,
                    ]);

                    $result = $this->yeastarService->fazerChamada(
                        $numeroLimpo,
                        $pacienteId,
                        $consultaId,
                        $user->id ?? null,
                        $hospitalId,
                        $tipo,
                        $observacoes,
                        null, // mensagemAudio
                        $mensagemTexto // mensagemTexto - usa CFD
                    );

                    if ($result['success']) {
                        $totalSucessos++;
                    } else {
                        $totalErros++;
                    }

                    $resultados[] = [
                        'numero' => $numeroLimpo,
                        'success' => $result['success'] ?? false,
                        'call_id' => $result['call_id'] ?? null,
                        'method' => $result['method'] ?? null,
                        'mensagem_preview' => $result['mensagem_preview'] ?? null,
                        'error' => $result['error'] ?? null,
                    ];

                    // Pequeno delay entre chamadas para evitar sobrecarga
                    if (count($numeros) > 1) {
                        usleep(500000); // 0.5 segundos
                    }

                } catch (\Throwable $e) {
                    $totalErros++;
                    Log::error('Yeastar fazerChamadaMultipla: Erro ao processar número', [
                        'numero' => $numeroLimpo,
                        'error' => $e->getMessage(),
                    ]);

                    $resultados[] = [
                        'numero' => $numeroLimpo,
                        'success' => false,
                        'error' => $e->getMessage(),
                    ];
                }
            }

            Log::info('Yeastar fazerChamadaMultipla: Concluído', [
                'total' => count($resultados),
                'sucessos' => $totalSucessos,
                'erros' => $totalErros,
            ]);

            return response()->json([
                'success' => $totalErros === 0,
                'total' => count($resultados),
                'sucessos' => $totalSucessos,
                'erros' => $totalErros,
                'resultados' => $resultados,
                'mensagem_preview' => $mensagemTexto, // Retornar mensagem para exibição
            ], 200);

        } catch (\Throwable $e) {
            Log::error('Yeastar fazerChamadaMultipla: Erro geral', [
                'error' => $e->getMessage(),
                'trace' => $e->getTraceAsString(),
            ]);
            return response()->json([
                'success' => false,
                'error' => $e->getMessage(),
            ], 500);
        }
    }

    /**
     * Gerar mensagem padrão baseada no tipo
     */
    protected function gerarMensagemPorTipo(?string $tipo, ?string $observacoes): string
    {
        $tipo = $tipo ?? 'geral';
        $observacoesTexto = !empty($observacoes) ? " Observações: {$observacoes}." : '';
        
        $mensagens = [
            'agendamento' => "Olá, esta é uma chamada do sistema hospitalar para agendar sua consulta.{$observacoesTexto} Por favor, entre em contacto connosco. Obrigado.",
            'lembrete' => "Olá, esta é uma chamada do sistema hospitalar para lembrá-lo de sua consulta.{$observacoesTexto} Por favor, compareça no horário marcado. Obrigado.",
            'atendimento' => "Olá, esta é uma chamada do sistema hospitalar para atendimento.{$observacoesTexto} Por favor, entre em contacto connosco. Obrigado.",
            'geral' => "Olá, esta é uma chamada do sistema hospitalar.{$observacoesTexto} Por favor, entre em contacto connosco para mais informações. Obrigado.",
        ];
        
        return $mensagens[$tipo] ?? $mensagens['geral'];
    }

    /**
     * Fazer chamada com TTS dinâmico via Call Flow Designer
     * 
     * POST /api/yeastar/chamada-dinamica
     * {
     *   "to": "921203370",
     *   "mensagem": "Olá, esta é uma mensagem personalizada.",
     *   "tipo": "lembrete" // ou "confirmacao", "cancelamento"
     * }
     * 
     * OU com dados de consulta:
     * {
     *   "to": "921203370",
     *   "tipo": "lembrete",
     *   "dados": {
     *     "nome_paciente": "João Silva",
     *     "data_consulta": "2026-01-20",
     *     "hora_consulta": "10:00",
     *     "medico": "Dr. António",
     *     "especialidade": "Cardiologia",
     *     "hospital": "Hospital Municipal"
     *   }
     * }
     */
    public function fazerChamadaDinamica(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'to' => 'required|string',
            'mensagem' => 'nullable|string',
            'tipo' => 'nullable|string|in:lembrete,confirmacao,cancelamento',
            'dados' => 'nullable|array',
            'dados.nome_paciente' => 'nullable|string',
            'dados.data_consulta' => 'nullable|string',
            'dados.hora_consulta' => 'nullable|string',
            'dados.medico' => 'nullable|string',
            'dados.especialidade' => 'nullable|string',
            'dados.hospital' => 'nullable|string',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Dados inválidos',
                'errors' => $validator->errors(),
            ], 422);
        }

        try {
            $numero = $request->input('to');
            $tipo = $request->input('tipo', 'lembrete');
            
            // Se foi passada mensagem direta, usar ela
            if ($request->has('mensagem') && !empty($request->input('mensagem'))) {
                $mensagem = $request->input('mensagem');
                
                Log::info('Yeastar: Chamada dinâmica com mensagem personalizada', [
                    'numero' => $numero,
                    'tipo' => $tipo,
                    'mensagem_preview' => substr($mensagem, 0, 100),
                ]);

                $result = $this->yeastarService->fazerChamadaViaCallFlowDesigner(
                    $numero,
                    $mensagem,
                    null,
                    $tipo
                );
            } else {
                // Gerar mensagem a partir dos dados
                $dados = $request->input('dados', []);
                $dados['tipo'] = $tipo;
                
                Log::info('Yeastar: Chamada dinâmica com dados de consulta', [
                    'numero' => $numero,
                    'tipo' => $tipo,
                    'dados' => $dados,
                ]);

                $result = $this->yeastarService->fazerChamadaTtsDinamicoConsulta($numero, $dados);
            }

            return response()->json($result, $result['success'] ? 200 : 400);

        } catch (\Throwable $e) {
            Log::error('Yeastar: erro ao fazer chamada dinâmica', [
                'error' => $e->getMessage(),
                'trace' => $e->getTraceAsString(),
            ]);
            return response()->json([
                'success' => false,
                'error' => $e->getMessage(),
            ], 500);
        }
    }

    /**
     * Callback público para webhooks do Yeastar
     * 
     * Eventos suportados:
     * - 30018: Prompt Playback Completed (quando áudio termina de tocar)
     * - Eventos de chamada: quando chamada é atendida, encerrada, etc.
     */
    public function callback(Request $request)
    {
        $data = $request->all();
        $eventType = $data['type'] ?? null;
        
        Log::info('Webhook Yeastar recebido', [
            'event_type' => $eventType,
            'data' => $data,
        ]);
        
        // Processar evento 30018: Prompt Playback Completed
        if ($eventType == 30018) {
            $callId = $data['msg']['call_id'] ?? null;
            $prompt = $data['msg']['prompt'] ?? null;
            $memberStatus = $data['msg']['members'][0]['outbound']['member_status'] ?? null;
            
            Log::info('Yeastar: Prompt terminou de tocar', [
                'call_id' => $callId,
                'prompt' => $prompt,
                'status' => $memberStatus,
            ]);
            
            // Aqui podemos fazer ações após o prompt terminar
            // Ex: encerrar chamada, tocar outro prompt, etc.
        }
        
        // Processar eventos de chamada
        if (isset($data['msg']['call_id'])) {
            $callId = $data['msg']['call_id'];
            Log::info('Yeastar: Evento de chamada', [
                'call_id' => $callId,
                'event_type' => $eventType,
            ]);
        }
        
        return response()->json(['success' => true]);
    }

    /**
     * Teste da solução de manipulação de CFD no backend
     * 
     * POST /api/yeastar/teste
     * {
     *   "to": "921203370",
     *   "mensagem": "Olá Pedro, a sua consulta foi agendada para dia 13. A Nuelcia está grávida."
     * }
     * 
     * Este endpoint testa:
     * 1. Geração de áudio via Google TTS
     * 2. Upload do áudio para Custom Prompt
     * 3. Chamada com play_prompt (API oficial)
     */
    public function teste(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'to' => 'required|string',
            'mensagem' => 'required|string|min:10',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Dados inválidos',
                'errors' => $validator->errors(),
            ], 422);
        }

        try {
            $numero = $request->input('to');
            $mensagem = $request->input('mensagem');
            
            Log::info('Yeastar TESTE: Iniciando teste completo', [
                'numero' => $numero,
                'mensagem_preview' => substr($mensagem, 0, 100),
            ]);

            // Usar fazerChamada com mensagemTexto para testar o fluxo completo:
            // 1. Geração de áudio
            // 2. Upload para Custom Prompt
            // 3. Chamada com play_prompt
            $result = $this->yeastarService->fazerChamada(
                $numero,
                null, // pacienteId
                null, // consultaId
                null, // usuarioId
                null, // hospitalId
                'teste', // tipo
                null, // observacoes
                null, // mensagemAudio
                $mensagem // mensagemTexto ← Isso vai acionar o fluxo completo
            );

            Log::info('Yeastar TESTE: Resultado', [
                'success' => $result['success'] ?? false,
                'method' => $result['method'] ?? 'desconhecido',
                'call_id' => $result['call_id'] ?? null,
            ]);

            return response()->json([
                'success' => $result['success'] ?? false,
                'message' => $result['success'] 
                    ? 'Teste iniciado com sucesso! Verifique se o telefone tocou e se o áudio foi reproduzido.' 
                    : 'Teste falhou',
                'result' => $result,
                'info' => [
                    'numero' => $numero,
                    'mensagem' => $mensagem,
                    'metodo_usado' => $result['method'] ?? 'desconhecido',
                    'call_id' => $result['call_id'] ?? null,
                ],
            ], $result['success'] ? 200 : 400);

        } catch (\Throwable $e) {
            Log::error('Yeastar TESTE: Erro', [
                'error' => $e->getMessage(),
                'trace' => $e->getTraceAsString(),
            ]);
            return response()->json([
                'success' => false,
                'error' => $e->getMessage(),
                'trace' => config('app.debug') ? $e->getTraceAsString() : null,
            ], 500);
        }
    }

    /**
     * Listar chamadas (retorna lista vazia - chamadas não são persistidas)
     */
    public function index(Request $request)
    {
        // Retornar estrutura esperada pela página de telefonia
        return response()->json([
            'data' => [],
            'current_page' => 1,
            'last_page' => 1,
            'per_page' => 15,
            'total' => 0,
            'from' => null,
            'to' => null,
        ]);
    }

    /**
     * Detalhes de uma chamada (não implementado - chamadas não são persistidas)
     */
    public function show($id)
    {
        return response()->json([
            'success' => false,
            'message' => 'Não implementado - chamadas não são persistidas',
        ], 501);
    }

    /**
     * Cancelar chamada (não implementado)
     */
    public function cancelar($id)
    {
        return response()->json([
            'success' => false,
            'message' => 'Não implementado',
        ], 501);
    }

    /**
     * Estatísticas de chamadas (retorna estrutura básica)
     */
    public function estatisticas()
    {
        // Retornar estrutura esperada pela página de telefonia
        return response()->json([
            'total' => 0,
            'atendidas' => 0,
            'nao_atendidas' => 0,
            'ocupadas' => 0,
            'taxa_atendimento' => 0,
            'duracao_media_formatada' => '00:00:00',
        ]);
    }
}
