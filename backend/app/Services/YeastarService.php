<?php

namespace App\Services;

use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use App\Services\YeastarServiceSip;
use App\Services\TtsService;
use App\Models\CfdMensagem;

class YeastarService
{
    protected string $apiUrl;
    protected int $apiPort;
    protected string $clientId;
    protected string $clientSecret;
    protected string $apiVersion;
    protected string $fromExtension;

    public function __construct()
    {
        $this->apiUrl = config('yeastar.api_url');
        $this->apiPort = (int) config('yeastar.api_port', 443);
        $this->clientId = (string) config('yeastar.client_id');
        $this->clientSecret = (string) config('yeastar.client_secret');
        $this->apiVersion = (string) config('yeastar.api_version', 'v1.0');
        $this->fromExtension = (string) config('yeastar.from_extension');
    }

    /**
     * Fazer chamada
     * 
     * @param string $to Número de destino
     * @param int|null $pacienteId ID do paciente (opcional)
     * @param int|null $consultaId ID da consulta (opcional)
     * @param int|null $usuarioId ID do usuário (opcional)
     * @param int|null $hospitalId ID do hospital (opcional)
     * @param string|null $tipo Tipo de chamada (opcional)
     * @param string|null $observacoes Observações (opcional)
     * @param string|null $mensagemAudio Mensagem de áudio (opcional - caminho do arquivo ou URL)
     * @param string|null $mensagemTexto Texto para converter em áudio via TTS (opcional - prioridade sobre mensagemAudio)
     * @param bool $forcarApiRest Forçar uso da API REST com IVR (ignora SIP mesmo se habilitado)
     * @return array
     */
    public function fazerChamada(
        string $to,
        ?int $pacienteId = null,
        ?int $consultaId = null,
        ?int $usuarioId = null,
        ?int $hospitalId = null,
        ?string $tipo = null,
        ?string $observacoes = null,
        ?string $mensagemAudio = null,
        ?string $mensagemTexto = null,
        bool $forcarApiRest = false
    ): array
    {
        try {
            $numero = $this->normalizarNumero($to);
            
            // Verificar se o número não é igual à extensão (evitar loop)
            if ($numero === $this->fromExtension) {
                return ['success' => false, 'error' => 'Número de destino não pode ser igual à extensão'];
            }

            // Se houver mensagemTexto, converter para áudio via TTS
            $audioPath = null;
            if (!empty($mensagemTexto)) {
                Log::info('Yeastar: Convertendo texto em áudio via TTS', ['texto' => substr($mensagemTexto, 0, 100)]);
                $ttsService = new TtsService();
                $resultadoTts = $ttsService->gerarAudioLongo($mensagemTexto, 'pt-PT');
                
                if ($resultadoTts['success'] && !empty($resultadoTts['audio_path'])) {
                    $audioPath = $resultadoTts['audio_path'];
                    Log::info('Yeastar: Áudio gerado com sucesso via TTS', [
                        'caminho' => $audioPath,
                        'tamanho' => $resultadoTts['tamanho'] ?? 0,
                    ]);
                    
                    // Tentar fazer upload do áudio para o Yeastar
                    $uploadResult = $this->fazerUploadAudio($audioPath, $mensagemTexto);
                    if ($uploadResult['success']) {
                        Log::info('Yeastar: Áudio enviado para o PBX', ['audio_id' => $uploadResult['audio_id'] ?? null]);
                        // Se upload funcionou, usar o ID do áudio no Yeastar
                        $mensagemAudio = $uploadResult['audio_id'] ?? $audioPath;
                    } else {
                        // Se upload falhou, usar caminho local (será usado via SIP)
                        Log::warning('Yeastar: Upload de áudio falhou, usando arquivo local', [
                            'erro' => $uploadResult['error'] ?? 'Desconhecido',
                        ]);
                        $mensagemAudio = $audioPath;
                    }
                } else {
                    Log::error('Yeastar: Falha ao gerar áudio via TTS', [
                        'erro' => $resultadoTts['error'] ?? 'Desconhecido',
                    ]);
                    // Continuar sem áudio se TTS falhar
                }
            }

            // Se houver mensagem de áudio, tentar usar API via IVR PRIMEIRO (melhor para TTS)
            $mensagem = $mensagemTexto ?? $mensagemAudio ?? 'Olá, como estás?';
            $ivrId = config('yeastar.ivr_id');
            
            Log::info('Yeastar: Verificando configuração para chamada', [
                'mensagem_audio' => $mensagemAudio,
                'mensagem_padrao' => $mensagem,
                'ivr_id_config' => $ivrId,
                'sip_enabled' => config('yeastar.sip_enabled', false),
            ]);
            
            // Tentar encontrar IVR automaticamente se não estiver configurado
            if ($mensagem && !$ivrId) {
                Log::info('Yeastar: Procurando IVR automaticamente por prompt clamatec.wav');
                $ivrId = $this->encontrarIvrPorPrompt('clamatec.wav');
                if ($ivrId) {
                    Log::info('Yeastar: IVR encontrado automaticamente', ['ivr_id' => $ivrId]);
                } else {
                    Log::warning('Yeastar: IVR não encontrado automaticamente');
                }
            }
            
            Log::info('Yeastar: Decisão de método', [
                'tem_mensagem' => !empty($mensagem),
                'tem_ivr_id' => !empty($ivrId),
                'ivr_id' => $ivrId,
                'vai_usar_ivr' => !empty($mensagem) && !empty($ivrId),
            ]);
            
            // Se temos áudio gerado via TTS e upload funcionou, tentar criar/atualizar IVR dinamicamente
            if (!empty($audioPath) && !empty($mensagemTexto)) {
                $ivrDinamico = $this->criarOuAtualizarIvrDinamico($audioPath, $mensagemTexto);
                if ($ivrDinamico['success'] && !empty($ivrDinamico['ivr_id'])) {
                    $ivrId = $ivrDinamico['ivr_id'];
                    Log::info('Yeastar: IVR dinâmico criado/atualizado', ['ivr_id' => $ivrId]);
                }
            }

            // Fallback para mandar o texto: 1) guardar em tabela+cache 2) CFD → play_prompt → IVR → …
            if (!empty($mensagemTexto)) {
                $this->armazenarTextoParaCfd($numero, $mensagemTexto, $consultaId, $tipo ?? 'lembrete');
            }

            $cfdEnabled = config('yeastar.cfd_enabled', false);
            $cfdNumber = config('yeastar.cfd_number', '6900');
            if (!empty($mensagemTexto) && $cfdEnabled && !empty($cfdNumber)) {
                Log::info('Yeastar: Usando Call Flow Designer para mensagem dinâmica', [
                    'mensagem_preview' => substr($mensagemTexto, 0, 100),
                    'cfd_number' => $cfdNumber,
                ]);
                $resultadoCfd = $this->fazerChamadaViaCallFlowDesigner($numero, $mensagemTexto, $consultaId, $tipo ?? 'lembrete', true);
                if ($resultadoCfd['success']) {
                    Log::info('Yeastar: Chamada via CFD bem-sucedida');
                    return $resultadoCfd;
                }
                Log::warning('Yeastar: Call Flow Designer falhou, continuando com métodos alternativos', [
                    'erro' => $resultadoCfd['error'] ?? 'Desconhecido',
                ]);
            }
            
            // PRIORIDADE ABSOLUTA: Se há mensagemTexto, usar API call/play_prompt (SOLUÇÃO OFICIAL)
            // Documentação: https://help.yeastar.com/en/p-series-cloud-edition/developer-guide/play-prompt.html
            // Esta API faz chamada E toca áudio automaticamente quando atender
            if (!empty($mensagemTexto) && !empty($audioPath)) {
                Log::info('Yeastar: Usando API call/play_prompt para mensagem de texto', [
                    'mensagem_preview' => substr($mensagemTexto, 0, 100),
                    'audio_path' => $audioPath,
                ]);
                
                // PRIORIDADE: Upload de arquivo de áudio (não depende de TTS Cloud)
                // Como o TTS Cloud não está ativado, vamos direto para upload de arquivo
                Log::info('Yeastar: Fazendo upload de arquivo de áudio para Custom Prompt', [
                    'audio_path' => $audioPath,
                ]);
                
                $uploadResult = $this->fazerUploadAudioParaCustomPrompt($audioPath, $mensagemTexto);
                
                // Upload funcionou se: success=true, tem prompt_name, e NÃO tem warning/error
                $uploadRealmenteFuncionou = $uploadResult['success'] && 
                                          !empty($uploadResult['prompt_name']) && 
                                          empty($uploadResult['warning']) &&
                                          empty($uploadResult['error']);
                
                // Se upload falhou, tentar criar TTS via API como fallback (pode não funcionar sem TTS Cloud)
                if (!$uploadRealmenteFuncionou) {
                    Log::info('Yeastar: Upload de arquivo falhou, tentando criar prompt TTS via API (fallback)', [
                        'erro' => $uploadResult['error'] ?? 'Desconhecido',
                    ]);
                    
                    $nomePromptTts = 'tts_' . substr(md5($mensagemTexto), 0, 8);
                    $ttsResult = $this->criarPromptTtsViaApi($mensagemTexto, $nomePromptTts);
                    
                    if ($ttsResult['success'] && !empty($ttsResult['prompt_name'])) {
                        Log::info('Yeastar: Prompt TTS criado via API com sucesso (fallback)', [
                            'prompt_name' => $ttsResult['prompt_name'],
                        ]);
                        $uploadResult = $ttsResult;
                        $uploadRealmenteFuncionou = true;
                    }
                }
                
                if (!$uploadRealmenteFuncionou) {
                    Log::warning('Yeastar: Upload de prompt falhou, usando IVR como método principal', [
                        'upload_result' => $uploadResult,
                        'ivr_id' => $ivrId,
                    ]);
                    
                    // Se upload falhou, tentar usar IVR via API (se disponível)
                    // IMPORTANTE: IVR é necessário para tocar áudio - SIP direto não toca áudio
                    if (!empty($ivrId)) {
                        $resultadoIvr = $this->fazerChamadaViaIvr($numero, $ivrId);
                        if ($resultadoIvr['success']) {
                            Log::info('Yeastar: Chamada via IVR bem-sucedida (fallback após falha de upload)');
                            return $resultadoIvr;
                        }
                        Log::warning('Yeastar: Chamada via IVR falhou (API pode não estar disponível nesta versão)', [
                            'erro' => $resultadoIvr['error'] ?? 'Desconhecido',
                        ]);
                    }
                    
                    // Se IVR via API não funcionar, tentar usar MoH (Music on Hold) com streaming URL
                    // MoH suporta URL externa - podemos usar nosso endpoint público de áudio!
                    if (config('yeastar.moh_enabled', false)) {
                        Log::info('Yeastar: Tentando usar MoH (Music on Hold) com streaming URL', [
                            'erro_upload' => $uploadResult['error'] ?? 'Desconhecido',
                            'audio_path' => $audioPath,
                        ]);
                        
                        $urlAudio = \App\Http\Controllers\Api\YeastarAudioController::criarUrlAudio($mensagemTexto, 'pt-PT');
                        $mohService = new \App\Services\YeastarMohService();
                        $resultadoMoh = $mohService->criarMohComStreaming($urlAudio, 'Cancelamento_' . time());
                        
                        if ($resultadoMoh['success']) {
                            Log::info('Yeastar: MoH criado com sucesso, fazendo chamada com hold');
                            $resultadoChamadaMoh = $mohService->fazerChamadaComMoh($numero, $resultadoMoh['playlist_id']);
                            if ($resultadoChamadaMoh['success']) {
                                return $resultadoChamadaMoh;
                            }
                        }
                    }
                    
                    // Se MoH não funcionar, tentar usar Queue (fila) com áudio
                    // Filas geralmente suportam música de espera que pode ser nosso áudio
                    Log::info('Yeastar: Tentando usar Queue (fila) com áudio gerado', [
                        'erro_upload' => $uploadResult['error'] ?? 'Desconhecido',
                        'audio_path' => $audioPath,
                    ]);
                    
                    $resultadoQueue = $this->fazerChamadaViaQueue($numero, $audioPath, $mensagemTexto);
                    if ($resultadoQueue['success']) {
                        Log::info('Yeastar: Chamada via Queue bem-sucedida');
                        return $resultadoQueue;
                    }
                    
                    // Se Queue também falhar, tentar AMI (se habilitado)
                    if (config('yeastar.ami_enabled', false)) {
                        Log::info('Yeastar: Tentando usar AMI para tocar áudio', [
                            'audio_path' => $audioPath,
                        ]);
                        
                        $amiService = new \App\Services\YeastarAmiService();
                        $resultadoAmi = $amiService->fazerChamadaComAudio($numero, $audioPath);
                        if ($resultadoAmi['success']) {
                            Log::info('Yeastar: Chamada via AMI bem-sucedida');
                            return $resultadoAmi;
                        }
                    }
                    
                    // Se todas as opções falharem, fazer chamada normal e avisar que áudio não será tocado
                    // NOTA: A chamada será feita, mas o áudio precisa ser configurado no IVR do Yeastar
                    Log::warning('Yeastar: Todas as opções falharam. Fazendo chamada normal.', [
                        'erro_upload' => $uploadResult['error'] ?? 'Desconhecido',
                        'erro_queue' => $resultadoQueue['error'] ?? 'Desconhecido',
                        'ivr_id' => $ivrId,
                        'opcoes_tentadas' => ['upload', 'ivr', 'moh', 'queue', 'ami'],
                        'nota' => 'A chamada será feita, mas o áudio precisa ser configurado no IVR do Yeastar para tocar automaticamente',
                    ]);
                    
                    // Continuar com chamada normal (sem áudio dinâmico)
                    // O áudio precisa ser configurado no IVR do Yeastar para tocar automaticamente
                }
                
                // Fazer chamada com play_prompt (só se upload funcionou)
                $resultadoPlayPrompt = $this->fazerChamadaComPlayPrompt($numero, $audioPath, $mensagemTexto);
                if ($resultadoPlayPrompt['success']) {
                    Log::info('Yeastar: Chamada com play_prompt bem-sucedida', [
                        'prompt_used' => $resultadoPlayPrompt['prompt_name'] ?? 'N/A',
                    ]);
                    return $resultadoPlayPrompt;
                }
                
                // Se play_prompt falhar, tentar IVR como fallback
                Log::warning('Yeastar: play_prompt falhou, tentando IVR como fallback', [
                    'erro' => $resultadoPlayPrompt['error'] ?? 'Desconhecido',
                ]);
                
                if (!empty($ivrId)) {
                    $resultadoIvr = $this->fazerChamadaViaIvr($numero, $ivrId);
                    if ($resultadoIvr['success']) {
                        return $resultadoIvr;
                    }
                }
                
                // Se ambos falharem, fazer chamada normal (sem áudio dinâmico)
                // NOTA: A chamada será feita, mas o áudio precisa ser configurado no IVR do Yeastar
                Log::warning('Yeastar: Todas as opções de áudio falharam. Fazendo chamada normal.', [
                    'erro_play_prompt' => $resultadoPlayPrompt['error'] ?? 'Desconhecido',
                    'nota' => 'A chamada será feita, mas o áudio precisa ser configurado no IVR do Yeastar para tocar automaticamente',
                ]);
                
                // Continuar com chamada normal (sem áudio dinâmico)
                // O código abaixo fará a chamada normalmente
            }

            // Se houver mensagem de áudio (mas não texto), tentar IVR primeiro
            if (!empty($mensagem) && !empty($ivrId) && empty($mensagemTexto)) {
                Log::info('Yeastar: Tentando chamada via IVR para mensagem de áudio', [
                    'ivr_id' => $ivrId,
                    'mensagem' => $mensagem,
                ]);
                
                $resultadoIvr = $this->fazerChamadaViaIvr($numero, $ivrId);
                if ($resultadoIvr['success']) {
                    Log::info('Yeastar: Chamada via IVR bem-sucedida');
                    return $resultadoIvr;
                }
                // Se falhar, continuar com método normal
                Log::warning('Yeastar: Chamada via IVR falhou, usando método alternativo', [
                    'erro' => $resultadoIvr['error'] ?? 'Desconhecido',
                    'response' => $resultadoIvr['api_response'] ?? null,
                ]);
            } else {
                Log::info('Yeastar: Não usando IVR', [
                    'razao' => !$mensagem ? 'Sem mensagem' : 'Sem IVR ID configurado',
                    'mensagem_vazia' => empty($mensagem),
                    'ivr_id_vazio' => empty($ivrId),
                    'tem_mensagem_texto' => !empty($mensagemTexto),
                ]);
            }

            // Se SIP direto estiver habilitado E não estiver forçando API REST, usar cliente SIP
            // FORÇAR API REST: Se $forcarApiRest=true OU mensagemTexto com CFD habilitado
            $usarApiRest = $forcarApiRest || (!empty($mensagemTexto) && config('yeastar.cfd_enabled', false));
            
            if (config('yeastar.sip_enabled', false) && !$usarApiRest) {
                Log::info('Yeastar: Usando SIP direto para chamada', [
                    'from' => $this->fromExtension,
                    'to' => $numero,
                    'paciente_id' => $pacienteId,
                    'consulta_id' => $consultaId,
                    'tem_mensagem_texto' => !empty($mensagemTexto),
                    'nota' => !empty($mensagemTexto) ? 'Áudio será tratado pelo Call Flow Designer quando configurado' : 'Chamada direta sem áudio',
                ]);

                $sipService = new YeastarServiceSip();
                return $sipService->fazerChamada($numero, $mensagem);
            }
            
            if ($usarApiRest) {
                Log::info('Yeastar: Usando API REST com IVR como caller', [
                    'from' => $this->fromExtension,
                    'to' => $numero,
                    'forcar_api_rest' => $forcarApiRest,
                    'tem_mensagem_texto' => !empty($mensagemTexto),
                ]);
            }

            // Usar API REST com IVR como caller (sem Agent Call)
            // Documentação: https://help.yeastar.com/en/p-series-cloud-edition/developer-guide/make-a-call.html
            // - Usar IVR como caller evita o comportamento "Agent Call"
            // - NÃO existe parâmetro "trunk" na API - o PBX escolhe via outbound routes
            // - dial_permission é obrigatório quando caller não é extensão
            $token = $this->getAccessToken();
            if (!$token) {
                return ['success' => false, 'error' => 'Token não obtido'];
            }
            
            $url = $this->getBaseUrl() . '/openapi/' . $this->apiVersion . '/call/dial';
            
            // Obter configurações
            $ivrNumber = config('yeastar.ivr_number', '6200'); // IVR como caller (sem Agent Call)
            $dialPermission = $this->fromExtension; // Extensão com permissão de chamadas externas
            
            // MÉTODO PRINCIPAL: Usar IVR como caller (chamada direta, sem Agent Call)
            $payload = [
                'caller' => $ivrNumber,           // IVR como caller (não extensão)
                'callee' => $numero,              // Número externo
                'dial_permission' => $dialPermission, // Extensão com permissão
            ];
            
            Log::info('Yeastar API: Fazendo chamada com IVR como caller (sem Agent Call)', [
                'url' => $url,
                'payload' => $payload,
                'caller_ivr' => $ivrNumber,
                'callee' => $numero,
                'dial_permission' => $dialPermission,
            ]);
            
            $response = Http::withHeaders([
                'User-Agent' => 'OpenAPI',
                'Content-Type' => 'application/json',
                'Authorization' => $token,
            ])->post($url, $payload);
            
            $data = $response->json();
            
            // Se falhar com IVR, tentar com extensão (fallback)
            if (isset($data['errcode']) && $data['errcode'] != 0) {
                Log::warning('Yeastar API: Chamada com IVR falhou, tentando com extensão como caller', [
                    'erro' => $data['errmsg'] ?? 'Desconhecido',
                    'errcode' => $data['errcode'] ?? null,
                ]);
                
                // FALLBACK: Usar extensão como caller (com auto_answer)
                $payload = [
                    'caller' => $this->fromExtension,
                    'callee' => $numero,
                    'auto_answer' => 'yes',
                ];
                
                Log::info('Yeastar API: Tentando com extensão como caller (fallback)', [
                    'url' => $url,
                    'payload' => $payload,
                    'caller' => $this->fromExtension,
                    'callee' => $numero,
                ]);
                
                $response = Http::withHeaders([
                    'User-Agent' => 'OpenAPI',
                    'Content-Type' => 'application/json',
                    'Authorization' => $token,
                ])->post($url, $payload);
                
                $data = $response->json();
            }

            $statusCode = $response->status();
            $data = $response->json();
            
            Log::info('Yeastar API: Resposta recebida', [
                'status_code' => $statusCode,
                'response' => $data,
                'metodo_usado' => $payload['caller'] === $ivrNumber ? 'ivr_caller' : 'extension_caller',
            ]);
            
            // Se token expirado, limpar cache e tentar novamente
            if (isset($data['errcode']) && $data['errcode'] == 10004 && $data['errmsg'] == 'TOKEN EXPIRED') {
                Log::warning('Yeastar API: Token expirado, limpando cache e tentando novamente');
                Cache::forget('yeastar_access_token');
                
                // Obter novo token
                $token = $this->getAccessToken();
                if (!$token) {
                    return ['success' => false, 'error' => 'Não foi possível obter novo token'];
                }
                
                // Tentar novamente com novo token
                $response = Http::withHeaders([
                    'User-Agent' => 'OpenAPI',
                    'Content-Type' => 'application/json',
                    'Authorization' => $token,
                ])->post($url, $payload);
                
                $data = $response->json();
                Log::info('Yeastar API: Resposta após retry', ['response' => $data]);
            }
            
            if (isset($data['errcode']) && $data['errcode'] == 0) {
                $callId = $data['call_id'] ?? null;
                $metodoUsado = $payload['caller'] === $ivrNumber ? 'IVR como caller (sem Agent Call)' : 'Extensão como caller';
                Log::info('Yeastar API: Chamada iniciada com sucesso', [
                    'call_id' => $callId,
                    'caller' => $payload['caller'],
                    'callee' => $numero,
                    'metodo' => $metodoUsado,
                ]);
                return [
                    'success' => true, 
                    'call_id' => $callId, 
                    'api_response' => $data,
                    'caller_type' => $payload['caller'] === $ivrNumber ? 'ivr' : 'extension',
                    'mensagem_preview' => substr($mensagemTexto ?? '', 0, 100),
                ];
            }

            $error = $data['errmsg'] ?? 'Erro desconhecido';
            Log::error('Yeastar API: Erro na chamada', [
                'errcode' => $data['errcode'] ?? null,
                'errmsg' => $error,
                'response' => $data,
            ]);
            
            return ['success' => false, 'error' => $error, 'errcode' => $data['errcode'] ?? null, 'api_response' => $data];
        } catch (\Exception $e) {
            Log::error('Erro Yeastar', ['error' => $e->getMessage()]);
            return ['success' => false, 'error' => $e->getMessage()];
        }
    }

    /**
     * Fazer chamada via API REST usando IVR como caller (sem Agent Call)
     * 
     * IMPORTANTE: Usar IVR como caller evita o comportamento "Agent Call"
     * onde o PBX liga primeiro para a extensão e espera atender.
     * Com IVR como caller, a chamada vai DIRETO para o número externo.
     * 
     * Documentação: https://help.yeastar.com/en/p-series-cloud-edition/developer-guide/make-a-call.html
     * - Caller pode ser: Extension, IVR, Ring Group, Queue, External Number
     * - Quando caller é IVR/Queue/RingGroup, não há "Agent Call"
     * - dial_permission é obrigatório quando caller não é extensão
     * - NÃO existe parâmetro "trunk" na API - o PBX escolhe via outbound routes
     */
    public function fazerChamadaViaApiRest(string $to, bool $adicionarPrefixo9 = false, ?string $mensagemTexto = null): array
    {
        try {
            $numero = $this->normalizarNumero($to);
            
            // Se solicitado, adicionar prefixo "9" para roteamento externo
            if ($adicionarPrefixo9 && !str_starts_with($numero, '9')) {
                $numero = '9' . $numero;
                Log::info('Yeastar API REST: Adicionando prefixo 9 ao número', [
                    'numero_original' => $to,
                    'numero_com_prefixo' => $numero,
                ]);
            }
            
            $token = $this->getAccessToken();
            if (!$token) {
                return ['success' => false, 'error' => 'Token não obtido'];
            }
            
            $url = $this->getBaseUrl() . '/openapi/' . $this->apiVersion . '/call/dial';
            
            // Obter configurações
            $ivrNumber = config('yeastar.ivr_number', '6200'); // IVR como caller (sem Agent Call)
            $dialPermission = $this->fromExtension; // Extensão com permissão de chamadas externas
            
            // MÉTODO 1: Usar IVR como caller (chamada direta, sem Agent Call)
            // Isso faz a chamada ir DIRETO para o número externo
            $payload = [
                'caller' => $ivrNumber,           // IVR como caller (não extensão)
                'callee' => $numero,              // Número externo
                'dial_permission' => $dialPermission, // Extensão com permissão
            ];
            
            Log::info('Yeastar API REST: Fazendo chamada com IVR como caller (sem Agent Call)', [
                'url' => $url,
                'payload' => $payload,
                'caller_ivr' => $ivrNumber,
                'callee' => $numero,
                'dial_permission' => $dialPermission,
                'nota' => 'Usando IVR como caller evita Agent Call - chamada vai direto para número externo',
            ]);
            
            $response = Http::withHeaders([
                'User-Agent' => 'OpenAPI',
                'Content-Type' => 'application/json',
                'Authorization' => $token,
            ])->post($url, $payload);
            
            $data = $response->json();
            
            // Se falhar com IVR, tentar com extensão (fallback)
            if (isset($data['errcode']) && $data['errcode'] != 0) {
                Log::warning('Yeastar API REST: Chamada com IVR falhou, tentando com extensão como caller', [
                    'erro' => $data['errmsg'] ?? 'Desconhecido',
                    'errcode' => $data['errcode'] ?? null,
                ]);
                
                // MÉTODO 2 (fallback): Usar extensão como caller (com auto_answer)
                // Nota: auto_answer só funciona se a extensão tem IP phone que suporta
                $payload = [
                    'caller' => $this->fromExtension,
                    'callee' => $numero,
                    'auto_answer' => 'yes',
                ];
                
                Log::info('Yeastar API REST: Tentando com extensão como caller (fallback)', [
                    'url' => $url,
                    'payload' => $payload,
                    'caller' => $this->fromExtension,
                    'callee' => $numero,
                    'nota' => 'auto_answer só funciona em IP phones que suportam',
                ]);
                
                $response = Http::withHeaders([
                    'User-Agent' => 'OpenAPI',
                    'Content-Type' => 'application/json',
                    'Authorization' => $token,
                ])->post($url, $payload);
                
                $data = $response->json();
            }

            $statusCode = $response->status();
            $data = $response->json();
            
            Log::info('Yeastar API REST: Resposta recebida', [
                'status_code' => $statusCode,
                'response' => $data,
                'metodo_usado' => $payload['caller'] === $ivrNumber ? 'ivr_caller' : 'extension_caller',
                'numero_enviado' => $numero,
            ]);
            
            if (isset($data['errcode']) && $data['errcode'] == 0) {
                $callId = $data['call_id'] ?? null;
                $metodoUsado = $payload['caller'] === $ivrNumber ? 'IVR como caller (sem Agent Call)' : 'Extensão como caller';
                Log::info('Yeastar API REST: Chamada iniciada com sucesso', [
                    'call_id' => $callId,
                    'caller' => $payload['caller'],
                    'callee' => $numero,
                    'metodo' => $metodoUsado,
                ]);
                return [
                    'success' => true, 
                    'call_id' => $callId, 
                    'api_response' => $data,
                    'method' => 'api_rest',
                    'caller_type' => $payload['caller'] === $ivrNumber ? 'ivr' : 'extension',
                    'numero_enviado' => $numero,
                    'mensagem_preview' => substr($mensagemTexto ?? '', 0, 100),
                    'transferringNum' => $numero, // Número de destino (callee)
                ];
            }

            $error = $data['errmsg'] ?? 'Erro desconhecido';
            Log::error('Yeastar API REST: Erro na chamada', [
                'errcode' => $data['errcode'] ?? null,
                'errmsg' => $error,
                'response' => $data,
            ]);
            
            return ['success' => false, 'error' => $error, 'errcode' => $data['errcode'] ?? null, 'api_response' => $data];
        } catch (\Exception $e) {
            Log::error('Erro Yeastar API REST', ['error' => $e->getMessage()]);
            return ['success' => false, 'error' => $e->getMessage()];
        }
    }

    /**
     * Fazer chamada com TTS dinâmico (mensagem personalizada)
     * 
     * @param string $to Número de destino
     * @param string $mensagem Mensagem de texto para converter em áudio
     * @param array $dados Dados adicionais (nome_paciente, data_consulta, etc.)
     * @return array
     */
    public function fazerChamadaComTtsDinamico(string $to, string $mensagem, array $dados = []): array
    {
        try {
            $numero = $this->normalizarNumero($to);
            
            Log::info('Yeastar TTS: Iniciando chamada com TTS dinâmico', [
                'numero' => $numero,
                'mensagem_preview' => substr($mensagem, 0, 100),
                'dados' => $dados,
            ]);

            // 1. Gerar áudio via TTS
            $ttsService = new TtsService();
            $resultadoTts = $ttsService->gerarAudioLongo($mensagem, 'pt-PT');
            
            if (!$resultadoTts['success']) {
                Log::error('Yeastar TTS: Falha ao gerar áudio', [
                    'erro' => $resultadoTts['error'] ?? 'Desconhecido',
                ]);
                return ['success' => false, 'error' => 'Falha ao gerar áudio TTS: ' . ($resultadoTts['error'] ?? 'Desconhecido')];
            }

            $audioPath = $resultadoTts['audio_path'];
            Log::info('Yeastar TTS: Áudio gerado com sucesso', [
                'caminho' => $audioPath,
                'tamanho' => $resultadoTts['tamanho'] ?? 0,
            ]);

            // 2. Gerar hash único para este áudio
            $audioHash = md5($mensagem);
            
            // 3. Salvar mapeamento de hash -> áudio para servir via webhook
            $audioData = [
                'audio_path' => $audioPath,
                'mensagem' => $mensagem,
                'numero' => $numero,
                'dados' => $dados,
                'criado_em' => now()->toIso8601String(),
            ];
            
            // Cache por 1 hora
            \Illuminate\Support\Facades\Cache::put('tts_audio_' . $audioHash, $audioData, 3600);
            
            Log::info('Yeastar TTS: Áudio mapeado para webhook', [
                'hash' => $audioHash,
                'url' => url('/api/yeastar/audio/' . $audioHash),
            ]);

            // 4. Fazer a chamada usando o IVR
            // O IVR vai tocar o prompt configurado
            // NOTA: Para TTS totalmente dinâmico, seria necessário Call Flow Designer
            $resultado = $this->fazerChamadaViaApiRest($numero, false, $mensagem);
            
            if ($resultado['success']) {
                Log::info('Yeastar TTS: Chamada iniciada com sucesso', [
                    'call_id' => $resultado['call_id'] ?? null,
                    'numero' => $numero,
                    'audio_hash' => $audioHash,
                    'nota' => 'Áudio TTS gerado mas IVR usa prompt fixo. Para áudio dinâmico, usar Call Flow Designer.',
                ]);
                
                return [
                    'success' => true,
                    'call_id' => $resultado['call_id'] ?? null,
                    'method' => 'tts_dinamico',
                    'audio_hash' => $audioHash,
                    'audio_url' => url('/api/yeastar/audio/' . $audioHash),
                    'mensagem' => $mensagem,
                    'numero' => $numero,
                    'api_response' => $resultado['api_response'] ?? null,
                    'nota' => 'Chamada iniciada. Para áudio personalizado, configure Call Flow Designer.',
                ];
            }

            return $resultado;
            
        } catch (\Exception $e) {
            Log::error('Yeastar TTS: Erro ao fazer chamada', [
                'erro' => $e->getMessage(),
                'trace' => $e->getTraceAsString(),
            ]);
            return ['success' => false, 'error' => $e->getMessage()];
        }
    }

    /**
     * Gerar mensagem TTS para consulta
     * 
     * @param array $dadosConsulta Dados da consulta
     * @return string Mensagem formatada para TTS
     */
    public function gerarMensagemTtsConsulta(array $dadosConsulta): string
    {
        $nome = $dadosConsulta['nome_paciente'] ?? 'paciente';
        $primeiroNome = explode(' ', $nome)[0];
        
        $data = $dadosConsulta['data_consulta'] ?? 'a data agendada';
        $hora = $dadosConsulta['hora_consulta'] ?? '';
        $medico = $dadosConsulta['medico'] ?? 'o médico';
        $especialidade = $dadosConsulta['especialidade'] ?? 'consulta médica';
        $hospital = $dadosConsulta['hospital'] ?? 'o hospital';
        $tipo = $dadosConsulta['tipo'] ?? 'lembrete';

        // Formatar data se for Carbon ou string
        if ($data instanceof \Carbon\Carbon) {
            $diaSemana = $this->getDiaSemanaPortugues($data->dayOfWeek);
            $dataFormatada = $data->format('d \d\e F');
        } else {
            try {
                $dataCarbon = \Carbon\Carbon::parse($data);
                $diaSemana = $this->getDiaSemanaPortugues($dataCarbon->dayOfWeek);
                $dataFormatada = $dataCarbon->format('d \d\e F');
            } catch (\Exception $e) {
                $diaSemana = '';
                $dataFormatada = $data;
            }
        }

        // Formatar hora
        if (strlen($hora) > 5) {
            $hora = substr($hora, 0, 5);
        }

        if ($tipo === 'cancelamento') {
            return sprintf(
                "Olá %s. Informamos que a sua consulta de %s marcada para %s, dia %s, às %s horas, " .
                "no %s, foi cancelada. " .
                "Por favor, entre em contacto connosco para reagendar. " .
                "Obrigado.",
                $primeiroNome,
                $especialidade,
                $diaSemana,
                $dataFormatada,
                $hora,
                $hospital
            );
        }

        if ($tipo === 'confirmacao') {
            return sprintf(
                "Olá %s. Esta é uma chamada do %s para confirmar a sua consulta. " .
                "Você tem uma consulta de %s marcada para %s, dia %s, às %s horas, " .
                "com o doutor %s. " .
                "Por favor, confirme a sua presença ou entre em contacto connosco para reagendar. " .
                "Obrigado.",
                $primeiroNome,
                $hospital,
                $especialidade,
                $diaSemana,
                $dataFormatada,
                $hora,
                $medico
            );
        }

        // Lembrete padrão
        return sprintf(
            "Olá %s. Esta é uma chamada do %s para lembrar da sua consulta. " .
            "Você tem uma consulta de %s agendada para %s, dia %s, às %s horas, " .
            "com o doutor %s. " .
            "Por favor, compareça no horário marcado. " .
            "Obrigado e até breve.",
            $primeiroNome,
            $hospital,
            $especialidade,
            $diaSemana,
            $dataFormatada,
            $hora,
            $medico
        );
    }

    /**
     * Obter nome do dia da semana em português
     */
    protected function getDiaSemanaPortugues(int $dia): string
    {
        $dias = [
            0 => 'domingo',
            1 => 'segunda-feira',
            2 => 'terça-feira',
            3 => 'quarta-feira',
            4 => 'quinta-feira',
            5 => 'sexta-feira',
            6 => 'sábado',
        ];
        return $dias[$dia] ?? '';
    }

    /**
     * Armazena o texto na tabela e no cache para o CFD webhook (fallback: tabela → cache).
     * Usar sempre que houver mensagemTexto, antes de tentar CFD ou qualquer método de chamada.
     *
     * @param string $numero Número de destino (normalizado)
     * @param string $mensagem Texto a enviar
     * @param int|null $consultaId
     * @param string $tipo
     * @return string $cacheKey para uso no CFD
     */
    public function armazenarTextoParaCfd(string $numero, string $mensagem, ?int $consultaId = null, string $tipo = 'lembrete'): string
    {
        $numeroNormalizado = $this->normalizarNumero($numero);
        $cacheKey = 'cfd_mensagem_' . $numeroNormalizado;

        CfdMensagem::where('numero', $numeroNormalizado)
            ->where('created_at', '<', now()->subMinutes(5))
            ->delete();

        $cfdMensagem = CfdMensagem::create([
            'numero' => $numeroNormalizado,
            'mensagem' => $mensagem,
            'tipo' => $tipo,
            'consulta_id' => $consultaId,
        ]);

        Cache::put($cacheKey, [
            'mensagem' => $mensagem,
            'tipo' => $tipo,
            'consulta_id' => $consultaId,
            'numero' => $numeroNormalizado,
            'cfd_mensagem_id' => $cfdMensagem->id,
            'criado_em' => now()->toIso8601String(),
        ], 600);

        Log::info('Yeastar: Texto armazenado para CFD (fallback tabela→cache)', [
            'cfd_mensagem_id' => $cfdMensagem->id,
            'numero' => $numeroNormalizado,
            'mensagem_preview' => substr($mensagem, 0, 80),
        ]);

        return $cacheKey;
    }

    /**
     * Fazer chamada via Call Flow Designer (CFD) com TTS dinâmico
     * 
     * O CFD é configurado no Yeastar para:
     * 1. Receber chamada como caller (número do CFD)
     * 2. Fazer HTTP Request para nosso webhook passando número chamado
     * 3. Receber mensagem personalizada do webhook
     * 4. Tocar mensagem via TTS Prompt
     * 
     * @param string $numero Número de destino
     * @param string $mensagem Mensagem para TTS
     * @param int|null $consultaId ID da consulta (opcional)
     * @param string $tipo Tipo: lembrete, confirmacao, cancelamento
     * @param bool $jaArmazenado Se o texto já foi guardado via armazenarTextoParaCfd (evita duplicar)
     * @return array
     */
    public function fazerChamadaViaCallFlowDesigner(
        string $numero, 
        string $mensagem, 
        ?int $consultaId = null,
        string $tipo = 'lembrete',
        bool $jaArmazenado = false
    ): array
    {
        try {
            $cfdNumber = config('yeastar.cfd_number', '6500');
            $cfdEnabled = config('yeastar.cfd_enabled', false);
            
            if (!$cfdEnabled) {
                return ['success' => false, 'error' => 'Call Flow Designer não está habilitado'];
            }

            $numeroNormalizado = $this->normalizarNumero($numero);
            $cacheKey = 'cfd_mensagem_' . $numeroNormalizado;

            if (!$jaArmazenado) {
                CfdMensagem::where('numero', $numeroNormalizado)
                    ->where('created_at', '<', now()->subMinutes(5))
                    ->delete();

                $cfdMensagem = CfdMensagem::create([
                    'numero' => $numeroNormalizado,
                    'mensagem' => $mensagem,
                    'tipo' => $tipo,
                    'consulta_id' => $consultaId,
                ]);

                Cache::put($cacheKey, [
                    'mensagem' => $mensagem,
                    'tipo' => $tipo,
                    'consulta_id' => $consultaId,
                    'numero' => $numeroNormalizado,
                    'cfd_mensagem_id' => $cfdMensagem->id,
                    'criado_em' => now()->toIso8601String(),
                ], 600);

                Log::info('Yeastar CFD: Mensagem armazenada na tabela', [
                    'cfd_mensagem_id' => $cfdMensagem->id,
                    'numero' => $numeroNormalizado,
                ]);
            }

            // Fazer chamada usando CFD como caller
            $token = $this->getAccessToken();
            if (!$token) {
                return ['success' => false, 'error' => 'Token não obtido'];
            }

            $url = $this->getBaseUrl() . '/openapi/' . $this->apiVersion . '/call/dial';
            
            // CFD como caller - quando CFD "atende", ele executa o fluxo
            // que faz HTTP Request para pegar a mensagem e toca via TTS
            $payload = [
                'caller' => $cfdNumber,
                'callee' => $numeroNormalizado,
                'dial_permission' => $this->fromExtension,
            ];

            Log::info('Yeastar CFD: Fazendo chamada com CFD como caller', [
                'url' => $url,
                'payload' => $payload,
            ]);

            $response = Http::withHeaders([
                'User-Agent' => 'OpenAPI',
                'Content-Type' => 'application/json',
                'Authorization' => $token,
            ])->post($url, $payload);

            $data = $response->json();
            
            Log::info('Yeastar CFD: Resposta da chamada', [
                'status_code' => $response->status(),
                'response' => $data,
            ]);

            if (isset($data['errcode']) && $data['errcode'] == 0) {
                $callId = $data['call_id'] ?? null;
                $dados = Cache::get($cacheKey, []);
                if (is_array($dados)) {
                    $dados['call_id'] = $callId;
                    Cache::put($cacheKey, $dados, 600);
                }
                Log::info('Yeastar CFD: Chamada iniciada com sucesso', [
                    'call_id' => $callId,
                    'numero' => $numeroNormalizado,
                    'cfd_caller' => $cfdNumber,
                ]);

                return [
                    'success' => true,
                    'call_id' => $callId,
                    'method' => 'call_flow_designer',
                    'cfd_number' => $cfdNumber,
                    'numero' => $numeroNormalizado,
                    'mensagem_preview' => substr($mensagem, 0, 100),
                    'transferringNum' => $numeroNormalizado, // Número de destino (callee)
                    'cache_key' => $cacheKey,
                    'api_response' => $data,
                ];
            }

            $error = $data['errmsg'] ?? 'Erro desconhecido';
            Log::error('Yeastar CFD: Erro na chamada', [
                'errcode' => $data['errcode'] ?? null,
                'errmsg' => $error,
            ]);
            
            return [
                'success' => false, 
                'error' => $error, 
                'errcode' => $data['errcode'] ?? null,
            ];

        } catch (\Exception $e) {
            Log::error('Yeastar CFD: Exceção', [
                'erro' => $e->getMessage(),
                'trace' => $e->getTraceAsString(),
            ]);
            return ['success' => false, 'error' => $e->getMessage()];
        }
    }

    /**
     * Fazer chamada com TTS dinâmico via Call Flow Designer
     * Método simplificado para uso direto
     * 
     * @param string $numero Número de destino
     * @param array $dadosConsulta Dados da consulta para gerar mensagem
     * @return array
     */
    public function fazerChamadaTtsDinamicoConsulta(string $numero, array $dadosConsulta): array
    {
        // Gerar mensagem personalizada
        $mensagem = $this->gerarMensagemTtsConsulta($dadosConsulta);
        $tipo = $dadosConsulta['tipo'] ?? 'lembrete';
        $consultaId = $dadosConsulta['consulta_id'] ?? null;

        Log::info('Yeastar: Chamada TTS dinâmica para consulta', [
            'numero' => $numero,
            'tipo' => $tipo,
            'consulta_id' => $consultaId,
            'mensagem' => $mensagem,
        ]);

        // Usar CFD se habilitado, senão usar método com IVR
        if (config('yeastar.cfd_enabled', false)) {
            return $this->fazerChamadaViaCallFlowDesigner($numero, $mensagem, $consultaId, $tipo);
        }

        // Fallback: usar método com TTS e IVR
        return $this->fazerChamadaComTtsDinamico($numero, $mensagem, $dadosConsulta);
    }

    protected function getAccessToken(): ?string
    {
        $cacheKey = 'yeastar_access_token';
        if ($token = Cache::get($cacheKey)) {
            return $token;
        }

        $response = Http::withHeaders([
            'User-Agent' => 'OpenAPI',
            'Content-Type' => 'application/json',
        ])->post($this->getBaseUrl() . '/openapi/' . $this->apiVersion . '/get_token', [
            'username' => $this->clientId,
            'password' => $this->clientSecret,
        ]);

        $data = $response->json();
        if (isset($data['access_token'])) {
            $token = $data['access_token'];
            Cache::put($cacheKey, $token, now()->addSeconds(($data['expires_in'] ?? 3600) - 300));
            return $token;
        }

        return null;
    }

    protected function getBaseUrl(): string
    {
        $port = $this->apiPort == 443 ? '' : ':' . $this->apiPort;
        return rtrim($this->apiUrl, '/') . $port;
    }

    protected function normalizarNumero(string $numero): string
    {
        $n = preg_replace('/[^0-9+]/', '', $numero);
        
        if (str_starts_with($n, '+244')) {
            $n = substr($n, 4);
        } elseif (str_starts_with($n, '244')) {
            $n = substr($n, 3);
        }
        
        if (str_starts_with($n, '0')) {
            $n = substr($n, 1);
        }
        
        // NÃO adicionar prefixo "9" automaticamente
        // O número deve ser enviado exatamente como funciona no Zoiper/Linkus
        // Exemplo: 921203370 (sem prefixo adicional)
        // O PBX deve identificar como chamada externa pela rota de saída configurada
        
        return $n;
    }

    /**
     * Fazer chamada via IVR do Yeastar (para reproduzir mensagem TTS)
     * 
     * @param string $numero Número de destino
     * @param string $ivrId ID do IVR configurado no Yeastar
     * @return array
     */
    protected function fazerChamadaViaIvr(string $numero, string $ivrId): array
    {
        try {
            $token = $this->getAccessToken();
            if (!$token) {
                return ['success' => false, 'error' => 'Token não obtido'];
            }

            // API do Yeastar para chamada via IVR
            // Documentação oficial: https://help.yeastar.com/en/cloudpbx-developer/api/api_call_an_external_number_via_ivr.html
            // Endpoint: /openapi/v1.1.0/ivr/dial_outbound ou /openapi/v1.0/ivr/dial_outbound
            // Parâmetros: ivrid (Int), outto (String), fromext (String)
            $urls = [
                // Versão mais recente primeiro
                $this->getBaseUrl() . '/openapi/v1.1.0/ivr/dial_outbound',
                $this->getBaseUrl() . '/openapi/v1.0/ivr/dial_outbound',
                $this->getBaseUrl() . '/openapi/' . $this->apiVersion . '/ivr/dial_outbound',
            ];

            // Formato oficial da documentação: ivrid (Int), outto (String), fromext (String)
            $payloads = [
                // Formato oficial (conforme documentação)
                [
                    'ivrid' => (int) $ivrId,  // Int conforme documentação
                    'outto' => $numero,      // String conforme documentação
                    'fromext' => $this->fromExtension,  // String conforme documentação
                ],
                // Tentar também como string (alguns sistemas podem aceitar)
                [
                    'ivrid' => $ivrId,
                    'outto' => $numero,
                    'fromext' => $this->fromExtension,
                ],
                // Tentar com dial_permission se configurado
                [
                    'ivrid' => (int) $ivrId,
                    'outto' => $numero,
                    'fromext' => config('yeastar.dial_permission') ?: $this->fromExtension,
                ],
            ];
            
            $payload = $payloads[0]; // Usar primeiro formato por padrão

            Log::info('Yeastar API: Tentando chamada via IVR', [
                'ivr_id' => $ivrId,
                'numero' => $numero,
                'from_ext' => $this->fromExtension,
            ]);

            foreach ($urls as $urlIndex => $url) {
                // Tentar diferentes formatos de payload para cada URL
                foreach ($payloads as $payloadIndex => $testPayload) {
                    try {
                        Log::info('Yeastar API IVR: Tentando', [
                            'url' => $url,
                            'payload' => $testPayload,
                            'tentativa' => ($urlIndex + 1) . '-' . ($payloadIndex + 1),
                        ]);

                        // Tentar com token no header (método padrão)
                        $response = Http::withHeaders([
                            'User-Agent' => 'OpenAPI',
                            'Content-Type' => 'application/json',
                            'Authorization' => $token,
                        ])->timeout(15)->post($url, $testPayload);
                        
                        // Se falhar, tentar com token na query string
                        if (!$response->successful() && strpos($url, '?') === false) {
                            $urlComToken = $url . '?access_token=' . $token;
                            Log::info('Yeastar API IVR: Tentando com token na query string', ['url' => $urlComToken]);
                            $response = Http::withHeaders([
                                'User-Agent' => 'OpenAPI',
                                'Content-Type' => 'application/json',
                            ])->timeout(15)->post($urlComToken, $testPayload);
                        }

                        $statusCode = $response->status();
                        $data = $response->json();

                        Log::info('Yeastar API IVR: Resposta', [
                            'url' => $url,
                            'payload_index' => $payloadIndex,
                            'status_code' => $statusCode,
                            'response' => $data,
                        ]);

                        // Verificar sucesso (pode ser errcode: 0 ou status: success)
                        $sucesso = false;
                        $erroDetalhado = null;
                        
                        if (isset($data['errcode'])) {
                            if ($data['errcode'] == 0) {
                                $sucesso = true;
                            } else {
                                $erroDetalhado = 'errcode: ' . $data['errcode'] . ', mensagem: ' . ($data['errmsg'] ?? 'N/A');
                            }
                        } elseif (isset($data['status']) && ($data['status'] === 'success' || $data['status'] === true)) {
                            $sucesso = true;
                        } elseif ($statusCode >= 200 && $statusCode < 300 && !isset($data['errcode'])) {
                            $sucesso = true;
                        } else {
                            $erroDetalhado = 'Status: ' . $statusCode . ', Response: ' . json_encode($data);
                        }

                        if ($sucesso) {
                            $callId = $data['call_id'] ?? $data['callid'] ?? $data['callId'] ?? null;
                            Log::info('Yeastar API IVR: Chamada iniciada com sucesso', [
                                'call_id' => $callId,
                                'ivr_id' => $ivrId,
                                'url_usada' => $url,
                                'payload_usado' => $testPayload,
                            ]);
                            return [
                                'success' => true,
                                'method' => 'api_ivr',
                                'call_id' => $callId,
                                'api_response' => $data,
                                'note' => 'Chamada via IVR iniciada. O áudio será reproduzido automaticamente quando atender.',
                            ];
                        } else {
                            // Se não foi sucesso, logar o erro detalhado
                            if ($erroDetalhado) {
                                Log::warning('Yeastar API IVR: Tentativa falhou', [
                                    'url' => $url,
                                    'payload' => $testPayload,
                                    'erro' => $erroDetalhado,
                                ]);
                            }
                        }
                    } catch (\Exception $e) {
                        Log::warning('Yeastar API IVR: Erro na tentativa', [
                            'url' => $url,
                            'payload_index' => $payloadIndex,
                            'error' => $e->getMessage(),
                            'trace' => $e->getTraceAsString(),
                        ]);
                        continue;
                    }
                }
            }

            Log::error('Yeastar API IVR: Todas as tentativas falharam');
            return ['success' => false, 'error' => 'Nenhum endpoint IVR funcionou. Verifique se a API suporta chamadas via IVR.'];
        } catch (\Exception $e) {
            Log::error('Erro Yeastar IVR', ['error' => $e->getMessage()]);
            return ['success' => false, 'error' => 'Exceção: ' . $e->getMessage()];
        }
    }

    /**
     * Fazer chamada via Queue (fila) do Yeastar com áudio gerado
     * 
     * Filas geralmente suportam música de espera (hold music) que pode ser nosso áudio.
     * A ideia é colocar a chamada em uma fila e tocar o áudio enquanto está na fila.
     * 
     * @param string $numero Número de destino
     * @param string $audioPath Caminho local do arquivo de áudio gerado
     * @param string $texto Texto original (para referência)
     * @return array
     */
    protected function fazerChamadaViaQueue(string $numero, string $audioPath, string $texto): array
    {
        try {
            $token = $this->getAccessToken();
            if (!$token) {
                return ['success' => false, 'error' => 'Token não obtido'];
            }

            // Tentar diferentes endpoints de queue do Yeastar
            $urls = [
                $this->getBaseUrl() . '/openapi/v1.1.0/queue/dial',
                $this->getBaseUrl() . '/openapi/v1.0/queue/dial',
                $this->getBaseUrl() . '/openapi/' . $this->apiVersion . '/queue/dial',
                $this->getBaseUrl() . '/openapi/v1.1.0/queue/add',
                $this->getBaseUrl() . '/openapi/v1.0/queue/add',
            ];

            // Tentar diferentes formatos de payload
            $payloads = [
                [
                    'queue_id' => config('yeastar.queue_id', '1'),
                    'number' => $numero,
                    'caller' => $this->fromExtension,
                ],
                [
                    'queueid' => config('yeastar.queue_id', '1'),
                    'callee' => $numero,
                    'caller' => $this->fromExtension,
                ],
                [
                    'queue' => config('yeastar.queue_id', '1'),
                    'to' => $numero,
                    'from' => $this->fromExtension,
                ],
            ];

            Log::info('Yeastar API Queue: Tentando chamada via fila', [
                'numero' => $numero,
                'queue_id' => config('yeastar.queue_id', '1'),
                'audio_path' => $audioPath,
            ]);

            foreach ($urls as $urlIndex => $url) {
                foreach ($payloads as $payloadIndex => $payload) {
                    try {
                        Log::info('Yeastar API Queue: Tentando', [
                            'url' => $url,
                            'payload' => $payload,
                            'tentativa' => ($urlIndex + 1) . '-' . ($payloadIndex + 1),
                        ]);

                        $response = Http::timeout(10)->withHeaders([
                            'User-Agent' => 'OpenAPI',
                            'Content-Type' => 'application/json',
                            'Authorization' => $token,
                        ])->post($url, $payload);

                        $statusCode = $response->status();
                        $data = $response->json();

                        Log::info('Yeastar API Queue: Resposta', [
                            'url' => $url,
                            'payload_index' => $payloadIndex,
                            'status_code' => $statusCode,
                            'response' => $data,
                        ]);

                        if ($statusCode >= 200 && $statusCode < 300) {
                            $errcode = $data['errcode'] ?? null;
                            if ($errcode === null || $errcode === 0) {
                                Log::info('Yeastar API Queue: Chamada iniciada com sucesso', [
                                    'queue_id' => config('yeastar.queue_id', '1'),
                                    'numero' => $numero,
                                ]);

                                return [
                                    'success' => true,
                                    'method' => 'api_queue',
                                    'queue_id' => config('yeastar.queue_id', '1'),
                                    'call_id' => $data['call_id'] ?? null,
                                    'api_response' => $data,
                                    'note' => 'Chamada adicionada à fila. O áudio será reproduzido se a fila estiver configurada com música de espera.',
                                ];
                            } else {
                                Log::warning('Yeastar API Queue: Tentativa falhou', [
                                    'url' => $url,
                                    'payload' => $payload,
                                    'erro' => 'errcode: ' . $errcode . ', mensagem: ' . ($data['errmsg'] ?? 'Desconhecido'),
                                ]);
                            }
                        }

                    } catch (\Exception $e) {
                        Log::warning('Yeastar API Queue: Erro na tentativa', [
                            'url' => $url,
                            'payload' => $payload,
                            'erro' => $e->getMessage(),
                        ]);
                        continue;
                    }
                }
            }

            Log::error('Yeastar API Queue: Todas as tentativas falharam');
            return ['success' => false, 'error' => 'Nenhum endpoint Queue funcionou. Verifique se a API suporta chamadas via Queue.'];

        } catch (\Exception $e) {
            Log::error('Erro Yeastar IVR', ['error' => $e->getMessage()]);
            return ['success' => false, 'error' => $e->getMessage()];
        }
    }

    /**
     * Tentar encontrar IVR por nome de prompt/áudio
     * 
     * @param string $promptName Nome do prompt (ex: "clamatec.wav")
     * @return string|null ID do IVR encontrado
     */
    protected function encontrarIvrPorPrompt(string $promptName): ?string
    {
        try {
            $token = $this->getAccessToken();
            if (!$token) {
                return null;
            }

            // Tentar diferentes endpoints para listar IVRs
            $urls = [
                $this->getBaseUrl() . '/openapi/v1.1.0/ivr/list',
                $this->getBaseUrl() . '/openapi/v1.0/ivr/list',
                $this->getBaseUrl() . '/openapi/' . $this->apiVersion . '/ivr/list',
                $this->getBaseUrl() . '/openapi/v1.1.0/ivr',
                $this->getBaseUrl() . '/openapi/v1.0/ivr',
            ];

            foreach ($urls as $url) {
                try {
                    $response = Http::withHeaders([
                        'User-Agent' => 'OpenAPI',
                        'Content-Type' => 'application/json',
                        'Authorization' => $token,
                    ])->get($url);

                    $data = $response->json();
                    
                    Log::info('Yeastar: Resposta ao listar IVRs', [
                        'url' => $url,
                        'status' => $response->status(),
                        'data_preview' => json_encode($data),
                    ]);
                    
                    // Tentar diferentes estruturas de resposta
                    $ivrs = [];
                    if (isset($data['data']) && is_array($data['data'])) {
                        $ivrs = $data['data'];
                    } elseif (isset($data['ivr']) && is_array($data['ivr'])) {
                        $ivrs = $data['ivr'];
                    } elseif (is_array($data) && isset($data[0])) {
                        $ivrs = $data;
                    }
                    
                    // Procurar IVR que tenha o prompt especificado
                    foreach ($ivrs as $ivr) {
                        $prompt = $ivr['prompt'] ?? $ivr['greeting'] ?? $ivr['audio_file'] ?? $ivr['prompt_file'] ?? $ivr['greeting_file'] ?? '';
                        $ivrName = $ivr['name'] ?? $ivr['ivr_name'] ?? '';
                        
                        // Buscar por nome do arquivo no prompt ou no nome do IVR
                        if (stripos($prompt, $promptName) !== false || 
                            stripos($ivrName, $promptName) !== false ||
                            stripos($promptName, $prompt) !== false) {
                            
                            $ivrId = $ivr['id'] ?? $ivr['ivrid'] ?? $ivr['ivr_id'] ?? $ivr['number'] ?? null;
                            if ($ivrId) {
                                Log::info('Yeastar: IVR encontrado automaticamente', [
                                    'ivr_id' => $ivrId,
                                    'nome' => $ivrName,
                                    'prompt' => $prompt,
                                ]);
                                return (string) $ivrId;
                            }
                        }
                    }
                } catch (\Exception $e) {
                    Log::warning('Yeastar: Erro ao acessar endpoint IVR', [
                        'url' => $url,
                        'error' => $e->getMessage()
                    ]);
                    continue;
                }
            }

            Log::warning('Yeastar: IVR não encontrado automaticamente', ['procurando_por' => $promptName]);
            return null;
        } catch (\Exception $e) {
            Log::warning('Yeastar: Erro ao buscar IVR', ['error' => $e->getMessage()]);
            return null;
        }
    }

    /**
     * Fazer upload de arquivo de áudio para o Yeastar
     * 
     * @param string $audioPath Caminho local do arquivo de áudio
     * @param string $nome Nome/descrição do áudio
     * @return array ['success' => bool, 'audio_id' => string|null, 'error' => string|null]
     */
    protected function fazerUploadAudio(string $audioPath, string $nome = 'TTS Audio'): array
    {
        try {
            if (!file_exists($audioPath)) {
                return ['success' => false, 'error' => 'Arquivo de áudio não encontrado'];
            }

            $token = $this->getAccessToken();
            if (!$token) {
                return ['success' => false, 'error' => 'Token não obtido'];
            }

            // Tentar diferentes endpoints de upload de áudio
            $urls = [
                $this->getBaseUrl() . '/openapi/' . $this->apiVersion . '/audio/upload',
                $this->getBaseUrl() . '/openapi/v1.1.0/audio/upload',
                $this->getBaseUrl() . '/openapi/v1.0/audio/upload',
                $this->getBaseUrl() . '/openapi/' . $this->apiVersion . '/prompt/upload',
                $this->getBaseUrl() . '/openapi/v1.1.0/prompt/upload',
            ];

            $nomeArquivo = basename($audioPath);
            $extensao = pathinfo($audioPath, PATHINFO_EXTENSION);
            $mimeType = $extensao === 'mp3' ? 'audio/mpeg' : 'audio/wav';

            foreach ($urls as $url) {
                try {
                    Log::info('Yeastar: Tentando upload de áudio', [
                        'url' => $url,
                        'arquivo' => $nomeArquivo,
                        'tamanho' => filesize($audioPath),
                    ]);

                    // Tentar multipart/form-data
                    $response = Http::withHeaders([
                        'User-Agent' => 'OpenAPI',
                        'Authorization' => $token,
                    ])->attach('file', file_get_contents($audioPath), $nomeArquivo)
                      ->post($url, [
                          'name' => $nome,
                          'description' => $nome,
                      ]);

                    $statusCode = $response->status();
                    $data = $response->json();

                    Log::info('Yeastar: Resposta do upload', [
                        'url' => $url,
                        'status' => $statusCode,
                        'response' => $data,
                    ]);

                    // Verificar sucesso
                    if ($statusCode >= 200 && $statusCode < 300) {
                        $audioId = $data['audio_id'] ?? $data['id'] ?? $data['prompt_id'] ?? $data['file_id'] ?? null;
                        if ($audioId) {
                            return [
                                'success' => true,
                                'audio_id' => (string) $audioId,
                                'url_usada' => $url,
                            ];
                        }
                    }
                } catch (\Exception $e) {
                    Log::warning('Yeastar: Erro ao fazer upload', [
                        'url' => $url,
                        'erro' => $e->getMessage(),
                    ]);
                    continue;
                }
            }

            // Se nenhum endpoint funcionou, retornar falha (mas não crítico)
            Log::warning('Yeastar: Nenhum endpoint de upload funcionou, usando arquivo local');
            return ['success' => false, 'error' => 'Upload não disponível, usando arquivo local'];

        } catch (\Exception $e) {
            Log::error('Yeastar: Exceção ao fazer upload de áudio', [
                'erro' => $e->getMessage(),
            ]);
            return ['success' => false, 'error' => 'Exceção: ' . $e->getMessage()];
        }
    }

    /**
     * Criar ou atualizar IVR dinamicamente com áudio gerado
     * 
     * @param string $audioPath Caminho do arquivo de áudio
     * @param string $texto Texto da mensagem (para nome do IVR)
     * @return array ['success' => bool, 'ivr_id' => string|null, 'error' => string|null]
     */
    protected function criarOuAtualizarIvrDinamico(string $audioPath, string $texto): array
    {
        try {
            $token = $this->getAccessToken();
            if (!$token) {
                return ['success' => false, 'error' => 'Token não obtido'];
            }

            // Primeiro, fazer upload do áudio
            $uploadResult = $this->fazerUploadAudio($audioPath, substr($texto, 0, 50));
            if (!$uploadResult['success'] || empty($uploadResult['audio_id'])) {
                // Se upload falhou, ainda podemos tentar criar IVR com URL local (se Yeastar suportar)
                Log::warning('Yeastar: Upload falhou, tentando criar IVR sem áudio no PBX');
            }

            $audioId = $uploadResult['audio_id'] ?? null;
            $nomeIvr = 'TTS_' . md5($texto) . '_' . time();

            // Tentar criar IVR
            $urls = [
                $this->getBaseUrl() . '/openapi/' . $this->apiVersion . '/ivr/create',
                $this->getBaseUrl() . '/openapi/v1.1.0/ivr/create',
                $this->getBaseUrl() . '/openapi/v1.0/ivr/create',
            ];

            $payloads = [
                [
                    'name' => $nomeIvr,
                    'prompt' => $audioId ?? $audioPath,
                    'greeting' => $audioId ?? $audioPath,
                ],
                [
                    'ivr_name' => $nomeIvr,
                    'prompt_id' => $audioId,
                    'greeting_file' => $audioId,
                ],
            ];

            foreach ($urls as $url) {
                foreach ($payloads as $payload) {
                    try {
                        $response = Http::withHeaders([
                            'User-Agent' => 'OpenAPI',
                            'Content-Type' => 'application/json',
                            'Authorization' => $token,
                        ])->timeout(10)->post($url, $payload);

                        $data = $response->json();
                        
                        if ($response->successful() && (isset($data['errcode']) && $data['errcode'] == 0 || isset($data['id']))) {
                            $ivrId = $data['id'] ?? $data['ivr_id'] ?? $data['ivrid'] ?? null;
                            if ($ivrId) {
                                Log::info('Yeastar: IVR dinâmico criado', [
                                    'ivr_id' => $ivrId,
                                    'nome' => $nomeIvr,
                                ]);
                                return [
                                    'success' => true,
                                    'ivr_id' => (string) $ivrId,
                                ];
                            }
                        }
                    } catch (\Exception $e) {
                        continue;
                    }
                }
            }

            // Se não conseguiu criar, retornar falha (não crítico)
            Log::warning('Yeastar: Não foi possível criar IVR dinâmico, usando IVR configurado');
            return ['success' => false, 'error' => 'Não foi possível criar IVR dinâmico'];

        } catch (\Exception $e) {
            Log::error('Yeastar: Exceção ao criar IVR dinâmico', [
                'erro' => $e->getMessage(),
            ]);
            return ['success' => false, 'error' => 'Exceção: ' . $e->getMessage()];
        }
    }

    /**
     * Fazer chamada usando API call/play_prompt (SOLUÇÃO OFICIAL)
     * Documentação: https://help.yeastar.com/en/p-series-cloud-edition/developer-guide/play-prompt.html
     * 
     * Esta API faz chamada para um número e toca prompts de áudio automaticamente quando atender.
     * Os prompts devem estar no "Custom Prompt" do PBX.
     * 
     * @param string $numero Número de destino
     * @param string $audioPath Caminho local do arquivo de áudio
     * @param string $texto Texto original (para nome do prompt)
     * @return array
     */
    protected function fazerChamadaComPlayPrompt(string $numero, string $audioPath, string $texto): array
    {
        try {
            $token = $this->getAccessToken();
            if (!$token) {
                return ['success' => false, 'error' => 'Token não obtido'];
            }

            // 1. Tentar fazer upload do áudio para Custom Prompt do Yeastar
            $uploadResult = $this->fazerUploadAudioParaCustomPrompt($audioPath, $texto);
            
            // Se upload falhou, tentar usar URL pública do áudio (NOVA ABORDAGEM)
            if (!$uploadResult['success'] || empty($uploadResult['prompt_name'])) {
                Log::info('Yeastar: Upload falhou, tentando usar URL pública do áudio', [
                    'erro' => $uploadResult['error'] ?? 'Desconhecido',
                ]);
                
                // Criar URL pública do áudio
                $urlAudio = \App\Http\Controllers\Api\YeastarAudioController::criarUrlAudio($texto, 'pt-PT');
                Log::info('Yeastar: URL pública do áudio criada', [
                    'url' => $urlAudio,
                ]);
                
                // Tentar usar URL no play_prompt (se Yeastar suportar)
                // NOTA: A maioria dos PBX não suporta URL direta, mas vamos tentar
                // Se não funcionar, continuamos com o fluxo normal
                
                // Por enquanto, vamos continuar tentando usar prompt nomeado
                // Mas guardamos a URL para uso futuro
                if (empty($uploadResult['prompt_name'])) {
                    Log::warning('Yeastar: Upload falhou e não temos nome do prompt', [
                        'erro' => $uploadResult['error'] ?? 'Desconhecido',
                        'url_audio_publica' => $urlAudio,
                        'nota' => 'URL pública criada, mas Yeastar pode não suportar tocar via URL diretamente',
                    ]);
                    
                    // Tentar usar prompt genérico como fallback
                    $uploadResult['prompt_name'] = 'clamatec'; // Prompt que sabemos que existe
                    Log::info('Yeastar: Usando prompt genérico como fallback', [
                        'prompt' => 'clamatec',
                    ]);
                }
            }

            $promptName = $uploadResult['prompt_name']; // Nome sem extensão
            
            // Verificar se o prompt realmente existe no Yeastar antes de usar
            if (!$this->promptExiste($promptName)) {
                Log::warning('Yeastar: Prompt não existe no PBX, verificando prompts disponíveis', [
                    'prompt_procurado' => $promptName,
                ]);
                
                // Listar prompts disponíveis para debug
                $promptsDisponiveis = $this->listarCustomPrompts();
                if ($promptsDisponiveis['success']) {
                    Log::info('Yeastar: Prompts disponíveis no PBX', [
                        'prompts' => array_column($promptsDisponiveis['prompts'], 'name'),
                    ]);
                }
                
                // Se não existe, retornar erro
                return [
                    'success' => false,
                    'error' => "Prompt '{$promptName}' não existe no PBX. Faça upload manualmente via UI ou use um prompt existente.",
                    'prompts_disponiveis' => $promptsDisponiveis['prompts'] ?? [],
                ];
            }
            
            Log::info('Yeastar: Usando prompt para chamada', [
                'prompt_name' => $promptName,
                'upload_success' => $uploadResult['success'] ?? false,
                'from_cache' => $uploadResult['from_cache'] ?? false,
                'confirmado_existe' => true,
            ]);

            // 2. Usar API call/play_prompt
            // Endpoint: POST /openapi/v1.0/call/play_prompt?access_token={token}
            // Parâmetros: number, prompts (array), dial_permission (opcional), auto_answer (opcional)
            // NOTA: v1.0 funciona, v1.1.0 não existe nesta versão do Yeastar
            $urls = [
                $this->getBaseUrl() . '/openapi/v1.0/call/play_prompt', // ✅ Funciona
                $this->getBaseUrl() . '/openapi/' . $this->apiVersion . '/call/play_prompt',
                $this->getBaseUrl() . '/openapi/v1.1.0/call/play_prompt', // Tentar por último (pode não existir)
            ];

            // Tentar diferentes formatos de payload
            // Alguns PBX podem aceitar URL diretamente no array de prompts
            $urlAudio = null;
            if (!$uploadResult['success']) {
                // Se upload falhou, tentar criar URL pública
                $urlAudio = \App\Http\Controllers\Api\YeastarAudioController::criarUrlAudio($texto, 'pt-PT');
                Log::info('Yeastar: Tentando usar URL pública do áudio', [
                    'url' => $urlAudio,
                    'prompt_name' => $promptName,
                ]);
            }
            
            $payload = [
                'number' => $numero,
                'prompts' => [$promptName], // Array de nomes de prompts (sem extensão)
                'count' => 1, // Reproduzir uma vez
            ];
            
            // Se temos URL pública e upload falhou, tentar adicionar URL ao payload
            // NOTA: A maioria dos PBX não suporta, mas vamos tentar
            if ($urlAudio && !$uploadResult['success']) {
                // Tentar adicionar URL como prompt alternativo
                // Alguns PBX podem aceitar URL no formato: ["prompt_name", "http://url.com/audio.mp3"]
                $payload['prompts'] = [$promptName, $urlAudio];
                Log::info('Yeastar: Tentando usar URL pública como prompt alternativo', [
                    'prompts' => $payload['prompts'],
                ]);
            }

            // Adicionar dial_permission se configurado (OBRIGATÓRIO para chamadas externas)
            $dialPermission = config('yeastar.dial_permission');
            if ($dialPermission) {
                $payload['dial_permission'] = $dialPermission;
                Log::info('Yeastar: Usando dial_permission para play_prompt', ['extension' => $dialPermission]);
            } else {
                // Se não tem dial_permission configurado, usar fromExtension
                $payload['dial_permission'] = $this->fromExtension;
                Log::info('Yeastar: Usando fromExtension como dial_permission', ['extension' => $this->fromExtension]);
            }
            
            // IMPORTANTE: Se o prompt não existe no Custom Prompt, a chamada vai cair
            // Vamos tentar primeiro com o prompt gerado, e se não funcionar, usar clamatec como fallback
            // Isso garante que pelo menos o áudio clamatec será reproduzido
            $promptsParaTestar = [$promptName];
            
            // SEMPRE adicionar fallback clamatec (prompt que sabemos que existe)
            // Se o prompt gerado não existir, pelo menos toca clamatec
            $promptsParaTestar[] = 'clamatec';
            Log::info('Yeastar: Adicionando fallback clamatec para garantir reprodução de áudio', [
                'prompt_principal' => $promptName,
                'fallback' => 'clamatec',
            ]);

            Log::info('Yeastar API: Chamando play_prompt', [
                'numero' => $numero,
                'prompt_name' => $promptName,
                'prompts_para_testar' => $promptsParaTestar,
                'payload' => $payload,
            ]);

            // Tentar cada prompt até um funcionar
            foreach ($promptsParaTestar as $promptTeste) {
                $payload['prompts'] = [$promptTeste];
                
                Log::info('Yeastar API: Tentando prompt', ['prompt' => $promptTeste]);
                
                foreach ($urls as $url) {
                    try {
                        // Tentar com token no header
                        $response = Http::withHeaders([
                            'User-Agent' => 'OpenAPI',
                            'Content-Type' => 'application/json',
                            'Authorization' => $token,
                        ])->timeout(15)->post($url, $payload);

                    $statusCode = $response->status();
                    $data = $response->json();

                    Log::info('Yeastar API play_prompt: Resposta', [
                        'url' => $url,
                        'status' => $statusCode,
                        'response' => $data,
                    ]);

                        // Verificar sucesso
                        if (isset($data['errcode']) && $data['errcode'] == 0) {
                            $callId = $data['call_id'] ?? null;
                            Log::info('Yeastar API play_prompt: Chamada iniciada com sucesso', [
                                'call_id' => $callId,
                                'prompt_usado' => $promptTeste,
                                'prompt_original' => $promptName,
                            ]);
                            return [
                                'success' => true,
                                'method' => 'api_play_prompt',
                                'call_id' => $callId,
                                'prompt_name' => $promptTeste, // Prompt que funcionou
                                'prompt_original' => $promptName, // Prompt original gerado
                                'api_response' => $data,
                                'note' => 'Chamada iniciada. O áudio será reproduzido automaticamente quando atender.',
                            ];
                        }

                        // Se falhar, tentar com token na query string
                        if (strpos($url, '?') === false) {
                            $urlComToken = $url . '?access_token=' . $token;
                            $response2 = Http::withHeaders([
                                'User-Agent' => 'OpenAPI',
                                'Content-Type' => 'application/json',
                            ])->timeout(15)->post($urlComToken, $payload);

                            $data2 = $response2->json();
                            if (isset($data2['errcode']) && $data2['errcode'] == 0) {
                                $callId = $data2['call_id'] ?? null;
                                Log::info('Yeastar API play_prompt: Chamada iniciada com sucesso (token na query)', [
                                    'call_id' => $callId,
                                    'prompt_usado' => $promptTeste,
                                ]);
                                return [
                                    'success' => true,
                                    'method' => 'api_play_prompt',
                                    'call_id' => $callId,
                                    'prompt_name' => $promptTeste,
                                    'prompt_original' => $promptName,
                                    'api_response' => $data2,
                                    'note' => 'Chamada iniciada. O áudio será reproduzido automaticamente quando atender.',
                                ];
                            }
                        }

                    } catch (\Exception $e) {
                        Log::warning('Yeastar API play_prompt: Erro na tentativa', [
                            'url' => $url,
                            'prompt' => $promptTeste,
                            'erro' => $e->getMessage(),
                        ]);
                        continue;
                    }
                }
                
                // Se este prompt não funcionou, tentar próximo
                if (isset($data['errcode']) && $data['errcode'] != 0) {
                    Log::warning('Yeastar API play_prompt: Prompt não funcionou', [
                        'prompt' => $promptTeste,
                        'erro' => $data['errmsg'] ?? 'Desconhecido',
                    ]);
                    continue; // Tentar próximo prompt
                }
            }

            return ['success' => false, 'error' => 'Nenhum endpoint play_prompt funcionou'];

        } catch (\Exception $e) {
            Log::error('Yeastar: Exceção ao fazer chamada com play_prompt', [
                'erro' => $e->getMessage(),
                'trace' => $e->getTraceAsString(),
            ]);
            return ['success' => false, 'error' => 'Exceção: ' . $e->getMessage()];
        }
    }

    /**
     * Listar prompts customizados existentes no Yeastar
     * Documentação: https://help.yeastar.com/en/p-series-cloud-edition/developer-guide/get-menu-options.html
     * 
     * @return array ['success' => bool, 'prompts' => array, 'error' => string|null]
     */
    protected function listarCustomPrompts(): array
    {
        try {
            $token = $this->getAccessToken();
            if (!$token) {
                return ['success' => false, 'error' => 'Token não obtido'];
            }

            $url = $this->getBaseUrl() . '/openapi/v1.0/system/get_menuoptions';
            
            $response = Http::withHeaders([
                'User-Agent' => 'OpenAPI',
                'Content-Type' => 'application/json',
                'Authorization' => $token,
            ])->get($url, [
                'menu' => 'custom_prompt',
            ]);

            $statusCode = $response->status();
            $data = $response->json();
            
            Log::info('Yeastar: Resposta listar prompts', [
                'status' => $statusCode,
                'response' => $data,
            ]);
            
            if (isset($data['errcode']) && $data['errcode'] == 0 && isset($data['data'])) {
                $prompts = [];
                foreach ($data['data'] as $item) {
                    $prompts[] = [
                        'name' => $item['text'] ?? $item['value'] ?? null,
                        'value' => $item['value'] ?? $item['text'] ?? null,
                        'type' => $item['type'] ?? null,
                    ];
                }
                
                Log::info('Yeastar: Prompts customizados listados', [
                    'total' => count($prompts),
                    'prompts' => array_column($prompts, 'name'),
                ]);
                
                return [
                    'success' => true,
                    'prompts' => $prompts,
                ];
            }

            // Se errcode não é 0, retornar erro
            $erro = $data['errmsg'] ?? 'Erro desconhecido';
            if (isset($data['errcode']) && $data['errcode'] != 0) {
                return ['success' => false, 'error' => $erro, 'errcode' => $data['errcode']];
            }
            
            // Se não tem errcode mas tem data, pode ser sucesso
            if (isset($data['data'])) {
                $prompts = [];
                foreach ($data['data'] as $item) {
                    $prompts[] = [
                        'name' => $item['text'] ?? $item['value'] ?? null,
                        'value' => $item['value'] ?? $item['text'] ?? null,
                        'type' => $item['type'] ?? null,
                    ];
                }
                return [
                    'success' => true,
                    'prompts' => $prompts,
                ];
            }

            return ['success' => false, 'error' => $erro];

        } catch (\Exception $e) {
            Log::error('Yeastar: Erro ao listar prompts', [
                'erro' => $e->getMessage(),
            ]);
            return ['success' => false, 'error' => 'Exceção: ' . $e->getMessage()];
        }
    }

    /**
     * Verificar se um prompt existe no Yeastar
     * 
     * @param string $promptName Nome do prompt (sem extensão)
     * @return bool
     */
    protected function promptExiste(string $promptName): bool
    {
        $promptsList = $this->listarCustomPrompts();
        if (!$promptsList['success']) {
            return false;
        }

        foreach ($promptsList['prompts'] as $prompt) {
            $name = strtolower($prompt['name'] ?? '');
            $searchName = strtolower($promptName);
            
            // Remover extensões para comparação
            $name = preg_replace('/\.(wav|mp3|gsm)$/i', '', $name);
            
            if ($name === $searchName) {
                return true;
            }
        }

        return false;
    }

    /**
     * Tentar criar prompt TTS diretamente via API (como CLAMATEC foi criado)
     * 
     * @param string $texto Texto para converter em TTS
     * @param string $nome Nome do prompt
     * @return array ['success' => bool, 'prompt_name' => string|null, 'error' => string|null]
     */
    protected function criarPromptTtsViaApi(string $texto, string $nome = 'TTS Prompt'): array
    {
        try {
            $token = $this->getAccessToken();
            if (!$token) {
                return ['success' => false, 'error' => 'Token não obtido'];
            }

            // Tentar diferentes endpoints para criar prompt TTS
            $urls = [
                $this->getBaseUrl() . '/openapi/v1.0/custom_prompt/create',
                $this->getBaseUrl() . '/openapi/v1.1.0/custom_prompt/create',
                $this->getBaseUrl() . '/openapi/' . $this->apiVersion . '/custom_prompt/create',
                $this->getBaseUrl() . '/openapi/v1.0/prompt/create',
                $this->getBaseUrl() . '/openapi/v1.1.0/prompt/create',
                $this->getBaseUrl() . '/openapi/v1.0/prompt/tts',
                $this->getBaseUrl() . '/openapi/v1.1.0/prompt/tts',
            ];

            $payloads = [
                // Formato 1: TTS direto
                [
                    'name' => $nome,
                    'text' => $texto,
                    'type' => 'tts',
                    'language' => 'pt-PT',
                ],
                // Formato 2: TTS com mais parâmetros
                [
                    'name' => $nome,
                    'content' => $texto,
                    'prompt_type' => 'tts',
                    'lang' => 'pt-PT',
                ],
                // Formato 3: TTS simples
                [
                    'prompt_name' => $nome,
                    'tts_text' => $texto,
                    'tts_language' => 'pt-PT',
                ],
            ];

            foreach ($urls as $url) {
                foreach ($payloads as $payload) {
                    try {
                        Log::info('Yeastar: Tentando criar prompt TTS via API', [
                            'url' => $url,
                            'payload' => $payload,
                        ]);

                        $response = Http::withHeaders([
                            'User-Agent' => 'OpenAPI',
                            'Content-Type' => 'application/json',
                            'Authorization' => $token,
                        ])->timeout(15)->post($url, $payload);

                        $statusCode = $response->status();
                        $data = $response->json();

                        Log::info('Yeastar: Resposta criação prompt TTS', [
                            'url' => $url,
                            'status' => $statusCode,
                            'response' => $data,
                        ]);

                        if ($statusCode >= 200 && $statusCode < 300) {
                            $errcode = $data['errcode'] ?? null;
                            if ($errcode === null || $errcode === 0) {
                                $promptName = $data['name'] ?? $data['prompt_name'] ?? $nome;
                                Log::info('Yeastar: Prompt TTS criado com sucesso via API', [
                                    'prompt_name' => $promptName,
                                    'url_usada' => $url,
                                ]);
                                return [
                                    'success' => true,
                                    'prompt_name' => $promptName,
                                    'url_usada' => $url,
                                ];
                            }
                        }
                    } catch (\Exception $e) {
                        Log::warning('Yeastar: Erro ao criar prompt TTS', [
                            'url' => $url,
                            'erro' => $e->getMessage(),
                        ]);
                        continue;
                    }
                }
            }

            return ['success' => false, 'error' => 'Nenhum endpoint de criação TTS funcionou'];

        } catch (\Exception $e) {
            Log::error('Yeastar: Exceção ao criar prompt TTS', [
                'erro' => $e->getMessage(),
            ]);
            return ['success' => false, 'error' => 'Exceção: ' . $e->getMessage()];
        }
    }

    /**
     * Fazer upload de áudio para Custom Prompt do Yeastar
     * 
     * @param string $audioPath Caminho local do arquivo
     * @param string $texto Texto original (para nome)
     * @return array ['success' => bool, 'prompt_name' => string|null, 'error' => string|null]
     */
    protected function fazerUploadAudioParaCustomPrompt(string $audioPath, string $texto): array
    {
        try {
            if (!file_exists($audioPath)) {
                return ['success' => false, 'error' => 'Arquivo de áudio não encontrado'];
            }

            $token = $this->getAccessToken();
            if (!$token) {
                return ['success' => false, 'error' => 'Token não obtido'];
            }

            // Gerar nome único para o prompt baseado no conteúdo do texto
            // Usar hash do texto para garantir que mesmo texto = mesmo prompt (cache)
            // Adicionar timestamp apenas se precisar de unicidade absoluta
            $hashTexto = md5($texto);
            $nomePrompt = 'tts_' . substr($hashTexto, 0, 16); // Nome único baseado no conteúdo
            $nomePrompt = preg_replace('/[^a-zA-Z0-9_]/', '_', $nomePrompt);
            
            // NÃO usar cache automaticamente - o upload pode ter falhado antes
            // Vamos tentar fazer upload primeiro, e só usar cache se upload falhar mas prompt pode existir
            $cacheKey = 'yeastar_prompt_' . $hashTexto;

            // Tentar diferentes endpoints de upload de Custom Prompt
            $urls = [
                $this->getBaseUrl() . '/openapi/v1.1.0/custom_prompt/upload',
                $this->getBaseUrl() . '/openapi/v1.0/custom_prompt/upload',
                $this->getBaseUrl() . '/openapi/' . $this->apiVersion . '/custom_prompt/upload',
                $this->getBaseUrl() . '/openapi/v1.1.0/prompt/upload',
                $this->getBaseUrl() . '/openapi/v1.0/prompt/upload',
            ];

            $nomeArquivo = basename($audioPath);
            $extensao = pathinfo($audioPath, PATHINFO_EXTENSION);

            foreach ($urls as $url) {
                try {
                    Log::info('Yeastar: Tentando upload para Custom Prompt', [
                        'url' => $url,
                        'arquivo' => $nomeArquivo,
                        'nome_prompt' => $nomePrompt,
                    ]);

                    // Tentar multipart/form-data
                    $response = Http::withHeaders([
                        'User-Agent' => 'OpenAPI',
                        'Authorization' => $token,
                    ])->attach('file', file_get_contents($audioPath), $nomeArquivo)
                      ->post($url, [
                          'name' => $nomePrompt,
                          'description' => substr($texto, 0, 100),
                      ]);

                    $statusCode = $response->status();
                    $data = $response->json();

                    Log::info('Yeastar: Resposta do upload Custom Prompt', [
                        'url' => $url,
                        'status' => $statusCode,
                        'response' => $data,
                    ]);

                    // Verificar sucesso REAL (não apenas status 200, mas também errcode 0)
                    if ($statusCode >= 200 && $statusCode < 300) {
                        // Verificar se realmente foi sucesso (errcode 0 ou sem errcode)
                        $errcode = $data['errcode'] ?? null;
                        if ($errcode === null || $errcode === 0) {
                            $promptNameRetornado = $data['name'] ?? $data['prompt_name'] ?? $nomePrompt;
                            // Remover extensão se houver
                            $promptNameRetornado = preg_replace('/\.(wav|mp3|gsm)$/i', '', $promptNameRetornado);
                            
                            // Cachear o prompt para reutilização futura
                            Cache::put($cacheKey, $promptNameRetornado, now()->addDays(30));
                            
                            Log::info('Yeastar: Prompt criado e cacheado com sucesso', [
                                'prompt_name' => $promptNameRetornado,
                                'texto_hash' => substr($hashTexto, 0, 8),
                                'url_usada' => $url,
                            ]);
                            
                            return [
                                'success' => true,
                                'prompt_name' => $promptNameRetornado,
                                'url_usada' => $url,
                            ];
                        } else {
                            // Upload falhou (errcode diferente de 0)
                            Log::warning('Yeastar: Upload retornou erro', [
                                'url' => $url,
                                'errcode' => $errcode,
                                'errmsg' => $data['errmsg'] ?? 'N/A',
                            ]);
                        }
                    }
                } catch (\Exception $e) {
                    Log::warning('Yeastar: Erro ao fazer upload para Custom Prompt', [
                        'url' => $url,
                        'erro' => $e->getMessage(),
                    ]);
                    continue;
                }
            }

            // Se upload falhou completamente, limpar cache (não confiar em cache antigo)
            Cache::forget($cacheKey);
            
            // Retornar FALHA - não assumir que prompt existe
            Log::error('Yeastar: Upload falhou completamente - nenhum endpoint funcionou', [
                'nome_prompt' => $nomePrompt,
                'tentativas' => count($urls),
                'cache_limpo' => true,
            ]);
            return [
                'success' => false,
                'error' => 'Upload de prompt falhou - nenhum endpoint de upload está disponível no PBX',
                'prompt_name' => $nomePrompt, // Retornar nome para referência, mas não usar
                'warning' => 'Prompt NÃO existe no PBX. A chamada vai terminar imediatamente ao tentar tocar.',
            ];

        } catch (\Exception $e) {
            Log::error('Yeastar: Exceção ao fazer upload para Custom Prompt', [
                'erro' => $e->getMessage(),
            ]);
            return ['success' => false, 'error' => 'Exceção: ' . $e->getMessage()];
        }
    }
}
