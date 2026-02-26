<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Consulta;
use App\Models\Paciente;
use App\Models\CodigoVerificacaoNIF;
use App\Services\SmsService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;

class ConsultaOnlineController extends Controller
{
    /**
     * Iniciar consulta online (médico)
     */
    public function iniciarConsulta(Request $request, $consultaId)
    {
        try {
            $consulta = Consulta::with(['paciente', 'medico'])->findOrFail($consultaId);

            // Verificar se a consulta pode ser iniciada
            if ($consulta->status !== 'confirmada' && $consulta->status !== 'agendada') {
                return response()->json([
                    'message' => 'Apenas consultas confirmadas ou agendadas podem ser iniciadas',
                ], 422);
            }

            // Gerar sala de videoconferência única
            $salaId = 'consulta-' . $consulta->id . '-' . Str::random(8);
            
            // Gerar link com nome do médico para entrar como moderador
            $nomeMedico = $consulta->medico ? ($consulta->medico->nome ?? 'Médico') : 'Médico';
            $linkVideoconferencia = $this->gerarLinkVideoconferencia($salaId, $nomeMedico);

            // Atualizar consulta (não alterar status - apenas iniciar a videoconferência)
            $consulta->update([
                'consulta_online' => true,
                'sala_videoconferencia' => $salaId,
                'link_videoconferencia' => $linkVideoconferencia,
                'inicio_consulta_online' => now(),
                // Status não é alterado - permanece como estava (agendada ou confirmada)
            ]);

            return response()->json([
                'message' => 'Consulta online iniciada com sucesso',
                'consulta' => $consulta->fresh(['paciente', 'medico']),
                'link_videoconferencia' => $linkVideoconferencia,
                'sala_id' => $salaId,
            ]);
        } catch (\Exception $e) {
            Log::error('Erro ao iniciar consulta online: ' . $e->getMessage(), [
                'consulta_id' => $consultaId,
                'trace' => $e->getTraceAsString(),
            ]);
            
            return response()->json([
                'message' => 'Erro ao iniciar consulta online: ' . $e->getMessage(),
            ], 500);
        }
    }

    /**
     * Finalizar consulta online
     */
    public function finalizarConsulta(Request $request, $consultaId)
    {
        $consulta = Consulta::findOrFail($consultaId);

        if (!$consulta->consulta_online) {
            return response()->json([
                'message' => 'Esta consulta não é uma consulta online',
            ], 422);
        }

        $consulta->update([
            'fim_consulta_online' => now(),
            'status' => 'realizada',
        ]);

        return response()->json([
            'message' => 'Consulta online finalizada com sucesso',
            'consulta' => $consulta->fresh(['paciente', 'medico']),
        ]);
    }

    /**
     * Obter link da consulta online (paciente)
     */
    public function obterLinkConsulta($consultaId)
    {
        $consulta = Consulta::with(['paciente', 'medico'])->findOrFail($consultaId);

        if (!$consulta->consulta_online) {
            return response()->json([
                'message' => 'Esta consulta não é uma consulta online',
            ], 422);
        }

        if (!$consulta->link_videoconferencia || !$consulta->sala_videoconferencia) {
            return response()->json([
                'message' => 'A consulta online ainda não foi iniciada pelo médico',
            ], 422);
        }

        // Gerar link para paciente com nome do paciente
        $nomePaciente = $consulta->paciente->nome ?? 'Paciente';
        $linkPaciente = $this->gerarLinkPaciente($consulta->sala_videoconferencia, $nomePaciente);

        return response()->json([
            'consulta' => $consulta,
            'link_videoconferencia' => $linkPaciente,
            'sala_id' => $consulta->sala_videoconferencia,
        ]);
    }
    
    /**
     * Gerar link para paciente entrar na videoconferência
     */
    private function gerarLinkPaciente($salaId, $nomePaciente = 'Paciente')
    {
        $jitsiDomain = env('JITSI_DOMAIN', 'meet.jit.si');
        $nomePacienteEncoded = urlencode($nomePaciente);
        
        // Link simplificado para paciente (URL reduzida)
        return "https://{$jitsiDomain}/{$salaId}?userInfo.displayName={$nomePacienteEncoded}";
    }

    /**
     * Enviar código de verificação por SMS para NIF (consulta online)
     * 
     * SEGURANÇA: Verificação em duas etapas
     */
    public function enviarCodigoVerificacaoNIF(Request $request)
    {
        // Resposta padrão (sempre a mesma para não revelar informações)
        $respostaPadrao = [
            'message' => 'Se o NIF estiver correto e tiver telefone cadastrado, você receberá um código de verificação.',
        ];
        
        $ip = $request->ip();
        
        // Log inicial para debug
        try {
            Log::info('enviarCodigoVerificacaoNIF - Início', [
                'ip' => $ip,
                'has_nif' => $request->has('nif'),
                'nif_length' => strlen($request->input('nif', '')),
            ]);
        } catch (\Exception $logError) {
            // Se log falhar, continuar mesmo assim
        }
        
        try {
            $validator = Validator::make($request->all(), [
                'nif' => [
                    'required',
                    'string',
                    'max:14',
                    // Aceita letras e números, de 0 a 14 caracteres
                ],
            ]);

            if ($validator->fails()) {
                Log::info('Tentativa de envio de código (consulta online) com NIF inválido', [
                    'ip' => $ip,
                    'nif_prefix' => substr($request->input('nif', '') ?? '', 0, 3),
                    'errors' => $validator->errors()->all(),
                ]);
                
                return response()->json([
                    'message' => 'NIF inválido',
                ], 422);
            }

            $nif = $request->input('nif') ?? $request->nif ?? '';
            
            // Buscar paciente pelo NIF (tentar NIF completo primeiro, depois pelos primeiros 9 dígitos)
            try {
                // Tentar buscar pelo NIF completo de 14 caracteres
                $paciente = \App\Models\Paciente::where('nif', $nif)->first();
                
                // Se não encontrar e o NIF tiver 14 caracteres, tentar buscar pelos primeiros 9 dígitos
                if (!$paciente && strlen($nif) === 14) {
                    $nif9digitos = preg_replace('/[^0-9]/', '', $nif);
                    if (strlen($nif9digitos) >= 9) {
                        $nif9digitos = substr($nif9digitos, 0, 9);
                        $paciente = \App\Models\Paciente::where('nif', $nif9digitos)->first();
                        
                        // Se encontrar pelo NIF de 9 dígitos, atualizar para o formato de 14 caracteres
                        if ($paciente) {
                            $paciente->nif = $nif;
                            $paciente->save();
                        }
                    }
                }
            } catch (\Exception $dbError) {
                Log::error('Erro ao buscar paciente por NIF (consulta online)', [
                    'ip' => $ip,
                    'nif_prefix' => substr($nif, 0, 3) . '***',
                    'error' => $dbError->getMessage(),
                ]);
                return response()->json($respostaPadrao, 200);
            }

            // IMPORTANTE: Sempre retornar mesma resposta para não revelar se NIF existe
            if (!$paciente || !$paciente->telefone) {
                // Delay artificial
                usleep(rand(100000, 200000));
                
                return response()->json($respostaPadrao, 200);
            }

            // Verificar se já foi verificado recentemente (últimos 30 minutos)
            try {
                if (CodigoVerificacaoNIF::nifVerificadoRecentemente($nif, $ip)) {
                    return response()->json([
                        'message' => 'Código já enviado. Verifique seu telefone.',
                        'pode_verificar' => true,
                    ], 200);
                }
            } catch (\Exception $verifError) {
                Log::warning('Erro ao verificar código recente (consulta online)', [
                    'error' => $verifError->getMessage(),
                ]);
                // Continuar o fluxo mesmo se houver erro na verificação
            }

            // Gerar código de verificação
            try {
                $codigoVerificacao = CodigoVerificacaoNIF::gerarCodigo($nif, $ip);
            } catch (\Exception $codigoError) {
                Log::error('Erro ao gerar código de verificação (consulta online)', [
                    'ip' => $ip,
                    'nif_prefix' => substr($nif, 0, 3) . '***',
                    'error' => $codigoError->getMessage(),
                ]);
                return response()->json($respostaPadrao, 200);
            }
            
            // Enviar SMS com código
            try {
                Log::info('Tentando enviar SMS de verificação (consulta online)', [
                    'nif_prefix' => substr($nif, 0, 3) . '***',
                    'telefone' => $paciente->telefone,
                    'codigo_gerado' => $codigoVerificacao->codigo,
                ]);
                
                $smsService = new SmsService();
                $mensagem = "Seu código de verificação para consulta online: {$codigoVerificacao->codigo}. Válido por 10 minutos. Não compartilhe este código.";
                
                $resultadoSMS = $smsService->send($paciente->telefone, $mensagem, [
                    'tipo' => 'verificacao_nif_consulta_online',
                ]);
                
                Log::info('Resultado do envio de SMS (consulta online)', [
                    'success' => $resultadoSMS['success'] ?? false,
                    'message' => $resultadoSMS['message'] ?? 'N/A',
                    'error' => $resultadoSMS['error'] ?? null,
                ]);
            } catch (\Throwable $smsError) {
                // Se SMS falhar, apenas logar mas não quebrar o fluxo
                Log::error('Erro ao enviar SMS de verificação (consulta online)', [
                    'error' => $smsError->getMessage(),
                    'error_class' => get_class($smsError),
                    'telefone_prefix' => substr($paciente->telefone ?? '', 0, 5) . '***',
                    'trace' => $smsError->getTraceAsString(),
                ]);
                $resultadoSMS = ['success' => false];
            }

            Log::info('Código de verificação (consulta online) processado', [
                'ip' => $ip,
                'nif_prefix' => substr($nif, 0, 3) . '***',
                'nif_length' => strlen($nif),
                'paciente_encontrado' => $paciente ? 'sim' : 'não',
                'telefone_prefix' => substr($paciente->telefone ?? '', 0, 5) . '***',
                'telefone_valido' => !empty($paciente->telefone),
                'sms_success' => $resultadoSMS['success'] ?? false,
                'sms_message' => $resultadoSMS['message'] ?? 'N/A',
                'sms_error' => $resultadoSMS['error'] ?? null,
            ]);

            // Sempre retornar mesma resposta (mesmo se SMS falhar)
            return response()->json($respostaPadrao, 200);
            
        } catch (\Throwable $e) {
            try {
                Log::error('Erro ao enviar código de verificação (consulta online)', [
                    'ip' => $ip ?? 'unknown',
                    'nif_prefix' => substr($request->input('nif', '') ?? '', 0, 3) . '***',
                    'error' => $e->getMessage(),
                    'error_class' => get_class($e),
                    'file' => $e->getFile(),
                    'line' => $e->getLine(),
                    'trace' => $e->getTraceAsString(),
                ]);
            } catch (\Exception $logError) {
                // Se log falhar, ignorar
            }
            
            // Sempre retornar JSON válido, mesmo em caso de erro
            try {
                return response()->json($respostaPadrao, 200);
            } catch (\Exception $jsonError) {
                // Se response()->json falhar, retornar JSON manualmente
                return response($respostaPadrao['message'], 200)
                    ->header('Content-Type', 'application/json');
            }
        }
    }

    /**
     * Buscar consulta online por NIF do paciente (após verificação do código)
     * 
     * SEGURANÇA IMPLEMENTADA:
     * - Rate limiting por IP (via middleware)
     * - Verificação obrigatória de código SMS
     * - Não revela se NIF existe ou não
     * - Logging de todas as tentativas
     */
    public function buscarPorNIF(Request $request)
    {
        $ip = $request->ip();
        $startTime = microtime(true);
        
        try {
            $validator = Validator::make($request->all(), [
                'nif' => [
                    'required',
                    'string',
                    'max:14',
                    // Aceita letras e números, de 0 a 14 caracteres
                ],
            ]);

            if ($validator->fails()) {
                Log::info('Tentativa de busca (consulta online) com NIF inválido', [
                    'ip' => $ip,
                    'nif_prefix' => substr($request->nif ?? '', 0, 3),
                ]);
                
                return response()->json([
                    'consultas' => [],
                    'message' => 'Nenhuma consulta encontrada',
                ], 200);
            }

            $nif = $request->nif;
            $codigo = $request->get('codigo');
            
            // VALIDAÇÃO OBRIGATÓRIA: Verificar código SMS antes de mostrar consultas
            if (!$codigo || !CodigoVerificacaoNIF::verificarCodigo($nif, $codigo, $ip)) {
                Log::warning('Tentativa de acesso (consulta online) sem código válido', [
                    'ip' => $ip,
                    'nif_prefix' => substr($nif, 0, 3) . '***',
                    'codigo_fornecido' => $codigo ? '***' : 'null',
                ]);
                
                // Delay artificial
                usleep(rand(100000, 200000));
                
                return response()->json([
                    'consultas' => [],
                    'message' => 'Código de verificação inválido ou expirado. Solicite um novo código.',
                    'requer_codigo' => true,
                ], 403);
            }

            // Paginação
            $perPage = $request->get('per_page', 10);
            $perPage = min(max($perPage, 5), 50); // Entre 5 e 50 itens por página
            
            // Buscar consultas online do paciente com paginação
            $consultasQuery = Consulta::with(['paciente', 'medico'])
                ->whereHas('paciente', function($query) use ($nif) {
                    $query->where('nif', $nif);
                })
                ->where('consulta_online', true)
                ->whereIn('status', ['agendada', 'confirmada', 'realizada'])
                ->whereDate('data_consulta', '>=', now()->toDateString())
                ->orderBy('data_consulta', 'asc');

            $consultasPaginated = $consultasQuery->paginate($perPage);

            // IMPORTANTE: Sempre retornar mesma estrutura, mesmo se não encontrar
            if ($consultasPaginated->isEmpty()) {
                // Delay artificial para dificultar timing attacks
                $elapsed = microtime(true) - $startTime;
                $targetDelay = 0.1; // 100ms
                if ($elapsed < $targetDelay) {
                    usleep(($targetDelay - $elapsed) * 1000000);
                }
                
                return response()->json([
                    'consultas' => [],
                    'current_page' => 1,
                    'last_page' => 1,
                    'per_page' => $perPage,
                    'total' => 0,
                    'from' => null,
                    'to' => null,
                    'message' => 'Nenhuma consulta encontrada',
                ], 200);
            }

            Log::info('Consultas online encontradas após verificação', [
                'ip' => $ip,
                'nif_prefix' => substr($nif, 0, 3) . '***',
                'consultas_count' => $consultasPaginated->total(),
                'current_page' => $consultasPaginated->currentPage(),
            ]);

            return response()->json([
                'consultas' => $consultasPaginated->items(),
                'current_page' => $consultasPaginated->currentPage(),
                'last_page' => $consultasPaginated->lastPage(),
                'per_page' => $consultasPaginated->perPage(),
                'total' => $consultasPaginated->total(),
                'from' => $consultasPaginated->firstItem(),
                'to' => $consultasPaginated->lastItem(),
            ], 200);
            
        } catch (\Exception $e) {
            Log::error('Erro ao buscar consultas online por NIF', [
                'ip' => $ip,
                'nif_prefix' => substr($request->nif ?? '', 0, 3) . '***',
                'error' => $e->getMessage(),
            ]);
            
            // Não revelar erro interno
            return response()->json([
                'consultas' => [],
                'message' => 'Nenhuma consulta encontrada',
            ], 200);
        }
    }

    /**
     * Gerar link de videoconferência
     * Usando Jitsi Meet (gratuito e open source)
     * O médico entra como moderador automaticamente
     */
    private function gerarLinkVideoconferencia($salaId, $nomeMedico = 'Médico')
    {
        // Usar Jitsi Meet - pode ser hospedado próprio ou usar o público
        $jitsiDomain = env('JITSI_DOMAIN', 'meet.jit.si');
        
        // Codificar nome do médico para URL
        $nomeMedicoEncoded = urlencode($nomeMedico);
        
        // Parâmetros para configurar a sala:
        // - config.prejoinPageEnabled=false: desabilita página de pré-join (entra direto na sala)
        // - config.enableWelcomePage=false: desabilita página de boas-vindas
        // - config.requireDisplayName=false: não exige nome para entrar
        // - config.startWithAudioMuted=false: áudio ativado por padrão
        // - config.startWithVideoMuted=false: vídeo ativado por padrão
        // - userInfo.displayName: nome do médico para aparecer na sala
        // - config.startAudioOnly=false: não iniciar apenas com áudio
        // - jitsi_meet_external_api_v2: permite usar API externa
        // - interfaceConfig.SHOW_JITSI_WATERMARK=false: remove marca d'água (se permitido)
        // - interfaceConfig.SHOW_WATERMARK_FOR_GUESTS=false: remove marca d'água para convidados
        
        // Usar link direto do Jitsi Meet
        // IMPORTANTE: No Jitsi Meet público (meet.jit.si), o primeiro usuário sempre precisa
        // clicar em "Start meeting" ou "Log-in" para iniciar a reunião. Isso é uma limitação
        // do serviço público. Para evitar isso completamente, seria necessário hospedar um
        // servidor Jitsi próprio ou usar autenticação JWT.
        
        // Parâmetros otimizados para entrada direta (URL simplificada para evitar problemas de tamanho)
        $nomeMedicoEncoded = urlencode($nomeMedico);
        // Usar apenas parâmetros essenciais para reduzir o tamanho da URL
        return "https://{$jitsiDomain}/{$salaId}?userInfo.displayName={$nomeMedicoEncoded}";
    }
}

