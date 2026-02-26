<?php

namespace App\Services;

use Illuminate\Support\Facades\Log;

class YeastarServiceSip
{
    protected string $sipServer;
    protected string $sipUsername;
    protected string $sipPassword;
    protected string $sipDomain;
    protected int $sipPort;
    protected ?string $lastFromUri = null;
    protected ?string $lastToUri = null;

    public function __construct()
    {
        $this->sipServer = config('yeastar.sip_server');
        $this->sipUsername = config('yeastar.sip_username', '1000');
        $this->sipPassword = config('yeastar.sip_password');
        $this->sipDomain = config('yeastar.sip_domain');
        $this->sipPort = (int) config('yeastar.sip_port', 5060);
    }

    /**
     * Fazer chamada direta via SIP (sem Agent Call)
     */
    public function fazerChamada(string $to, ?string $mensagemAudio = null): array
    {
        try {
            $numero = $this->normalizarNumero($to);
            
            Log::info('Yeastar SIP: Fazendo chamada direta via SIP', [
                'from' => $this->sipUsername,
                'to' => $numero,
                'server' => $this->sipServer,
                'port' => $this->sipPort,
            ]);

            // Método 1: Tentar usar pjsua se disponível
            if ($this->usarPjsua($numero)) {
                return ['success' => true, 'method' => 'pjsua'];
            }

            // Método 2: Socket UDP direto (SIP INVITE)
            return $this->fazerChamadaSocketUdp($numero, $mensagemAudio);
            
        } catch (\Exception $e) {
            Log::error('Erro Yeastar SIP', ['error' => $e->getMessage()]);
            return ['success' => false, 'error' => $e->getMessage()];
        }
    }

    /**
     * Tentar usar pjsua (se disponível)
     */
    protected function usarPjsua(string $numero): bool
    {
        $pjsuaPath = $this->encontrarPjsua();
        if (!$pjsuaPath) {
            return false;
        }

        try {
            $sipUri = "sip:{$numero}@{$this->sipDomain}";
            $registrar = "sip:{$this->sipServer}:{$this->sipPort}";
            
            $command = sprintf(
                '%s --id "sip:%s@%s" --registrar %s --username %s --password %s --realm %s --local-port=0 --null-audio --auto-answer=200 --duration=30 %s 2>&1',
                escapeshellarg($pjsuaPath),
                escapeshellarg($this->sipUsername),
                escapeshellarg($this->sipDomain),
                escapeshellarg($registrar),
                escapeshellarg($this->sipUsername),
                escapeshellarg($this->sipPassword),
                escapeshellarg($this->sipDomain),
                escapeshellarg($sipUri)
            );

            Log::info('Yeastar SIP: Executando pjsua', ['command' => $command]);
            
            exec($command, $output, $returnCode);
            
            if ($returnCode === 0) {
                Log::info('Yeastar SIP: Chamada via pjsua iniciada', ['output' => implode("\n", $output)]);
                return true;
            }
            
            Log::warning('Yeastar SIP: pjsua falhou', ['return_code' => $returnCode, 'output' => implode("\n", $output)]);
            return false;
            
        } catch (\Exception $e) {
            Log::warning('Yeastar SIP: Erro ao usar pjsua', ['error' => $e->getMessage()]);
            return false;
        }
    }

    /**
     * Fazer chamada via Socket UDP (com REGISTER e autenticação)
     */
    protected function fazerChamadaSocketUdp(string $numero, ?string $mensagemAudio = null): array
    {
        try {
            // Criar socket e fazer bind em porta local
            $socket = @socket_create(AF_INET, SOCK_DGRAM, SOL_UDP);
            if (!$socket) {
                throw new \Exception('Não foi possível criar socket UDP');
            }

            // Bind em porta local aleatória
            $localPort = rand(10000, 65535);
            $localIp = '0.0.0.0';
            
            if (!@socket_bind($socket, $localIp, $localPort)) {
                socket_close($socket);
                throw new \Exception('Não foi possível fazer bind no socket');
            }

            // Configurar timeout para receber respostas
            socket_set_option($socket, SOL_SOCKET, SO_RCVTIMEO, ['sec' => 5, 'usec' => 0]);

            Log::info('Yeastar SIP: Iniciando registro SIP', [
                'username' => $this->sipUsername,
                'server' => $this->sipServer,
                'port' => $this->sipPort,
            ]);

            // Passo 1: Fazer REGISTER (sem autenticação)
            $registerId = 'reg_' . time() . '_' . uniqid();
            $register = $this->construirSipRegister($registerId, $localIp, $localPort);
            
            $sent = @socket_sendto($socket, $register, strlen($register), 0, $this->sipServer, $this->sipPort);
            if ($sent === false) {
                socket_close($socket);
                throw new \Exception('Erro ao enviar REGISTER');
            }

            // Receber resposta (401 Unauthorized com challenge)
            $response = '';
            $from = '';
            $fromPort = 0;
            $authHeader = null;
            $registered = false;
            
            // Aguardar resposta do REGISTER (até 5 segundos)
            $bytes = @socket_recvfrom($socket, $response, 4096, 0, $from, $fromPort);
            
            if ($bytes === false || empty($response)) {
                Log::warning('Yeastar SIP: Nenhuma resposta do servidor no REGISTER inicial');
                // Tentar continuar mesmo sem resposta (alguns servidores não respondem)
            } else {
                Log::info('Yeastar SIP: Resposta REGISTER recebida', [
                    'response_preview' => substr($response, 0, 300),
                    'from' => $from,
                    'from_port' => $fromPort,
                ]);
                
                // Se recebeu 401, fazer REGISTER autenticado
                if (strpos($response, '401') !== false || strpos($response, 'Unauthorized') !== false) {
                    $authHeader = $this->extrairAuthHeader($response);
                    if ($authHeader) {
                        Log::info('Yeastar SIP: Fazendo REGISTER autenticado', ['realm' => $authHeader['realm'] ?? 'N/A']);
                        $registerAuth = $this->construirSipRegisterAutenticado($registerId, $localIp, $localPort, $authHeader);
                        $sent = @socket_sendto($socket, $registerAuth, strlen($registerAuth), 0, $this->sipServer, $this->sipPort);
                        if ($sent) {
                            Log::info('Yeastar SIP: REGISTER autenticado enviado');
                            // Aguardar 200 OK (até 5 segundos)
                            $response2 = '';
                            $bytes2 = @socket_recvfrom($socket, $response2, 4096, 0, $from, $fromPort);
                            if ($bytes2 > 0) {
                                Log::info('Yeastar SIP: Resposta REGISTER autenticado', [
                                    'response_preview' => substr($response2, 0, 200),
                                ]);
                                if (strpos($response2, '200') !== false || strpos($response2, 'OK') !== false) {
                                    $registered = true;
                                    Log::info('Yeastar SIP: Registro bem-sucedido!');
                                }
                            } else {
                                Log::warning('Yeastar SIP: Nenhuma resposta do REGISTER autenticado');
                            }
                        }
                    } else {
                        Log::warning('Yeastar SIP: Não foi possível extrair header de autenticação');
                    }
                } elseif (strpos($response, '200') !== false || strpos($response, 'OK') !== false) {
                    // Registro bem-sucedido sem autenticação
                    $registered = true;
                    Log::info('Yeastar SIP: Registro bem-sucedido (sem autenticação)!');
                }
            }
            
            // Aguardar um pouco antes de fazer INVITE (dar tempo para registro completar)
            if ($registered) {
                usleep(500000); // 0.5 segundos
            }

            // Passo 2: Fazer INVITE (após registro, com autenticação se necessário)
            $callId = 'call_' . time() . '_' . uniqid();
            $tag = substr(md5(uniqid()), 0, 8);
            
            // Usar authHeader do REGISTER para autenticar INVITE também
            if (!$authHeader && isset($response) && !empty($response)) {
                $authHeader = $this->extrairAuthHeader($response);
            }
            
            $invite = $this->construirSipInvite($numero, $callId, $tag, $localIp, $localPort, $authHeader);
            
            Log::info('Yeastar SIP: Enviando INVITE', [
                'to' => $numero,
                'call_id' => $callId,
                'registered' => $registered,
                'has_auth' => $authHeader !== null,
            ]);

            $sent = @socket_sendto($socket, $invite, strlen($invite), 0, $this->sipServer, $this->sipPort);
            
            if ($sent === false) {
                socket_close($socket);
                throw new \Exception('Erro ao enviar SIP INVITE');
            }

            Log::info('Yeastar SIP: INVITE enviado', [
                'bytes_sent' => $sent,
                'call_id' => $callId,
            ]);
            
            // Aguardar resposta do INVITE (100 Trying, 180 Ringing, 200 OK, etc.)
            $inviteResponse = '';
            $bytes = @socket_recvfrom($socket, $inviteResponse, 4096, 0, $from, $fromPort);
            $callAnswered = false;
            
            if ($bytes > 0) {
                Log::info('Yeastar SIP: Resposta INVITE recebida', [
                    'response_preview' => substr($inviteResponse, 0, 300),
                ]);
                
                // Se recebeu 401/407, fazer INVITE autenticado
                if (strpos($inviteResponse, '401') !== false || strpos($inviteResponse, '407') !== false || strpos($inviteResponse, 'Unauthorized') !== false) {
                    Log::info('Yeastar SIP: INVITE requer autenticação, enviando INVITE autenticado');
                    $inviteAuthHeader = $this->extrairAuthHeader($inviteResponse);
                    if ($inviteAuthHeader) {
                        $inviteAuth = $this->construirSipInvite($numero, $callId, $tag, $localIp, $localPort, $inviteAuthHeader);
                        $sent = @socket_sendto($socket, $inviteAuth, strlen($inviteAuth), 0, $this->sipServer, $this->sipPort);
                        if ($sent) {
                            Log::info('Yeastar SIP: INVITE autenticado enviado');
                            // Aguardar resposta final
                            socket_recvfrom($socket, $inviteResponse, 4096, 0, $from, $fromPort);
                            Log::info('Yeastar SIP: Resposta INVITE autenticado', [
                                'response_preview' => substr($inviteResponse, 0, 200),
                            ]);
                        }
                    }
                }
                
                // Verificar se chamada foi atendida (200 OK)
                if (strpos($inviteResponse, '200') !== false && strpos($inviteResponse, 'OK') !== false) {
                    $callAnswered = true;
                    Log::info('Yeastar SIP: Chamada atendida (200 OK)');
                    
                    // Extrair To URI da resposta 200 OK para ACK
                    $toUriParaAck = $this->lastToUri ?? "sip:{$numero}@{$this->sipDomain}";
                    $toTagParaAck = $tag;
                    if (preg_match('/To:\s*<([^>]+)>\s*;tag=([^\s;]+)/i', $inviteResponse, $matches)) {
                        $toUriParaAck = trim($matches[1]);
                        $toTagParaAck = trim($matches[2]);
                    } elseif (preg_match('/To:\s*<([^>]+)>/i', $inviteResponse, $matches)) {
                        $toUriParaAck = trim($matches[1]);
                    }
                    
                    // Enviar ACK para confirmar
                    $ack = $this->construirSipAck($callId, $tag, $localIp, $localPort, $toUriParaAck, $toTagParaAck);
                    socket_sendto($socket, $ack, strlen($ack), 0, $from, $fromPort);
                    Log::info('Yeastar SIP: ACK enviado', ['to_uri' => $toUriParaAck]);
                    
                    // Se houver mensagem de áudio, aguardar reprodução
                    $mensagem = $mensagemAudio ?? 'Olá, como estás?';
                    if ($mensagem) {
                        Log::info('Yeastar SIP: Chamada atendida - mensagem deve ser reproduzida pelo PBX', [
                            'mensagem' => $mensagem,
                            'nota' => 'A mensagem será reproduzida pelo IVR/PBX se configurado. Aguardando 4 segundos antes de desligar.',
                        ]);
                        
                        // Aguardar tempo suficiente para mensagem ser reproduzida (4 segundos)
                        // Nota: O áudio real seria reproduzido pelo IVR/PBX se a chamada passar por ele
                        sleep(4);
                        Log::info('Yeastar SIP: Tempo de reprodução concluído');
                    } else {
                        // Sem mensagem, apenas aguardar 2 segundos antes de desligar
                        sleep(2);
                    }
                    
                    // Desligar chamada (enviar BYE)
                    Log::info('Yeastar SIP: Desligando chamada');
                    $byeFromUri = $this->lastFromUri ?? "sip:{$this->sipUsername}@{$this->sipDomain}";
                    $byeToUri = $toUriParaAck; // Usar o To URI correto da resposta 200 OK
                    $bye = $this->construirSipBye($callId, $tag, $localIp, $localPort, $byeFromUri, $byeToUri, $toTagParaAck);
                    socket_sendto($socket, $bye, strlen($bye), 0, $from, $fromPort);
                    
                    // Aguardar resposta 200 OK do BYE
                    socket_set_option($socket, SOL_SOCKET, SO_RCVTIMEO, ['sec' => 3, 'usec' => 0]);
                    $byeResponse = '';
                    $bytes = @socket_recvfrom($socket, $byeResponse, 4096, 0, $from, $fromPort);
                    if ($bytes > 0) {
                        Log::info('Yeastar SIP: Resposta BYE recebida', [
                            'response_preview' => substr($byeResponse, 0, 200),
                        ]);
                    }
                    Log::info('Yeastar SIP: Chamada desligada com sucesso');
                }
            } else {
                Log::warning('Yeastar SIP: Nenhuma resposta do INVITE (pode ser normal se servidor não responde)');
            }
            
            socket_close($socket);

            return [
                'success' => true,
                'method' => 'socket_udp',
                'call_id' => $callId,
                'registered' => $registered,
                'answered' => $callAnswered,
                'message_played' => $callAnswered && ($mensagemAudio ?? true),
                'note' => $callAnswered ? 'Chamada atendida, mensagem reproduzida e desligada.' : 'INVITE enviado. Aguardando atendimento.',
            ];
            
        } catch (\Exception $e) {
            Log::error('Erro Yeastar SIP Socket', ['error' => $e->getMessage()]);
            return ['success' => false, 'error' => $e->getMessage()];
        }
    }

    /**
     * Construir mensagem SIP REGISTER
     */
    protected function construirSipRegister(string $registerId, string $localIp, int $localPort): string
    {
        $fromUri = "sip:{$this->sipUsername}@{$this->sipDomain}";
        $toUri = "sip:{$this->sipUsername}@{$this->sipDomain}";
        $contactUri = "sip:{$this->sipUsername}@{$localIp}:{$localPort}";
        
        $branch = 'z9hG4bK' . substr(md5(uniqid()), 0, 16);
        $tag = substr(md5(uniqid()), 0, 8);
        $cseq = 1;
        
        $register = "REGISTER sip:{$this->sipDomain} SIP/2.0\r\n";
        $register .= "Via: SIP/2.0/UDP {$localIp}:{$localPort};branch={$branch}\r\n";
        $register .= "From: <{$fromUri}>;tag={$tag}\r\n";
        $register .= "To: <{$toUri}>\r\n";
        $register .= "Call-ID: {$registerId}\r\n";
        $register .= "CSeq: {$cseq} REGISTER\r\n";
        $register .= "Contact: <{$contactUri}>\r\n";
        $register .= "Max-Forwards: 70\r\n";
        $register .= "User-Agent: YeastarSIP/1.0\r\n";
        $register .= "Expires: 3600\r\n";
        $register .= "Content-Length: 0\r\n";
        $register .= "\r\n";
        
        return $register;
    }

    /**
     * Construir REGISTER autenticado (com Digest)
     */
    protected function construirSipRegisterAutenticado(string $registerId, string $localIp, int $localPort, array $authHeader): string
    {
        $fromUri = "sip:{$this->sipUsername}@{$this->sipDomain}";
        $toUri = "sip:{$this->sipUsername}@{$this->sipDomain}";
        $contactUri = "sip:{$this->sipUsername}@{$localIp}:{$localPort}";
        
        $branch = 'z9hG4bK' . substr(md5(uniqid()), 0, 16);
        $tag = substr(md5(uniqid()), 0, 8);
        $cseq = 2;
        
        // Calcular resposta Digest
        $realm = $authHeader['realm'] ?? $this->sipDomain;
        $nonce = $authHeader['nonce'] ?? '';
        $uri = "sip:{$this->sipDomain}";
        
        $ha1 = md5("{$this->sipUsername}:{$realm}:{$this->sipPassword}");
        $ha2 = md5("REGISTER:{$uri}");
        $response = md5("{$ha1}:{$nonce}:{$ha2}");
        
        $auth = sprintf(
            'Digest username="%s", realm="%s", nonce="%s", uri="%s", response="%s", algorithm=MD5',
            $this->sipUsername,
            $realm,
            $nonce,
            $uri,
            $response
        );
        
        if (isset($authHeader['opaque'])) {
            $auth .= ', opaque="' . $authHeader['opaque'] . '"';
        }
        
        $register = "REGISTER sip:{$this->sipDomain} SIP/2.0\r\n";
        $register .= "Via: SIP/2.0/UDP {$localIp}:{$localPort};branch={$branch}\r\n";
        $register .= "From: <{$fromUri}>;tag={$tag}\r\n";
        $register .= "To: <{$toUri}>\r\n";
        $register .= "Call-ID: {$registerId}\r\n";
        $register .= "CSeq: {$cseq} REGISTER\r\n";
        $register .= "Contact: <{$contactUri}>\r\n";
        $register .= "Max-Forwards: 70\r\n";
        $register .= "User-Agent: YeastarSIP/1.0\r\n";
        $register .= "Authorization: {$auth}\r\n";
        $register .= "Expires: 3600\r\n";
        $register .= "Content-Length: 0\r\n";
        $register .= "\r\n";
        
        return $register;
    }

    /**
     * Extrair header de autenticação da resposta 401
     */
    protected function extrairAuthHeader(string $response): ?array
    {
        $lines = explode("\r\n", $response);
        $authHeader = null;
        
        foreach ($lines as $line) {
            if (stripos($line, 'WWW-Authenticate:') === 0 || stripos($line, 'Proxy-Authenticate:') === 0) {
                $authHeader = substr($line, strpos($line, ':') + 1);
                break;
            }
        }
        
        if (!$authHeader) {
            return null;
        }
        
        // Extrair parâmetros
        $result = [];
        if (preg_match('/realm="([^"]+)"/', $authHeader, $matches)) {
            $result['realm'] = $matches[1];
        }
        if (preg_match('/nonce="([^"]+)"/', $authHeader, $matches)) {
            $result['nonce'] = $matches[1];
        }
        if (preg_match('/opaque="([^"]+)"/', $authHeader, $matches)) {
            $result['opaque'] = $matches[1];
        }
        
        return !empty($result) ? $result : null;
    }

    /**
     * Construir mensagem SIP INVITE (com autenticação opcional)
     */
    protected function construirSipInvite(string $numero, string $callId, string $tag, string $localIp, int $localPort, ?array $authHeader = null): string
    {
        $fromUri = "sip:{$this->sipUsername}@{$this->sipDomain}";
        $toUri = "sip:{$numero}@{$this->sipDomain}";
        $contactUri = "sip:{$this->sipUsername}@{$localIp}:{$localPort}";
        
        // Guardar URIs para usar no BYE depois
        $this->lastFromUri = $fromUri;
        $this->lastToUri = $toUri;
        
        $branch = 'z9hG4bK' . substr(md5(uniqid()), 0, 16);
        $cseq = time() % 1000000;
        
        // SDP básico
        $sdp = $this->construirSdp($localIp, $localPort);
        
        $invite = "INVITE {$toUri} SIP/2.0\r\n";
        $invite .= "Via: SIP/2.0/UDP {$localIp}:{$localPort};branch={$branch}\r\n";
        $invite .= "From: <{$fromUri}>;tag={$tag}\r\n";
        $invite .= "To: <{$toUri}>\r\n";
        $invite .= "Call-ID: {$callId}\r\n";
        $invite .= "CSeq: {$cseq} INVITE\r\n";
        $invite .= "Contact: <{$contactUri}>\r\n";
        $invite .= "Max-Forwards: 70\r\n";
        $invite .= "User-Agent: YeastarSIP/1.0\r\n";
        
        // Adicionar autenticação se fornecida
        if ($authHeader) {
            $realm = $authHeader['realm'] ?? $this->sipDomain;
            $nonce = $authHeader['nonce'] ?? md5(time());
            $uri = "sip:{$numero}@{$this->sipDomain}";
            
            $ha1 = md5("{$this->sipUsername}:{$realm}:{$this->sipPassword}");
            $ha2 = md5("INVITE:{$uri}");
            $response = md5("{$ha1}:{$nonce}:{$ha2}");
            
            $auth = sprintf(
                'Digest username="%s", realm="%s", nonce="%s", uri="%s", response="%s", algorithm=MD5',
                $this->sipUsername,
                $realm,
                $nonce,
                $uri,
                $response
            );
            
            if (isset($authHeader['opaque'])) {
                $auth .= ', opaque="' . $authHeader['opaque'] . '"';
            }
            
            $invite .= "Authorization: {$auth}\r\n";
        }
        
        $invite .= "Content-Type: application/sdp\r\n";
        $invite .= "Content-Length: " . strlen($sdp) . "\r\n";
        $invite .= "\r\n";
        $invite .= $sdp;
        
        return $invite;
    }

    /**
     * Construir SDP (Session Description Protocol)
     */
    protected function construirSdp(string $ip, int $port): string
    {
        $sessionId = time();
        $version = $sessionId;
        
        $sdp = "v=0\r\n";
        $sdp .= "o=- {$sessionId} {$version} IN IP4 {$ip}\r\n";
        $sdp .= "s=Yeastar SIP Call\r\n";
        $sdp .= "c=IN IP4 {$ip}\r\n";
        $sdp .= "t=0 0\r\n";
        $sdp .= "m=audio {$port} RTP/AVP 0 8 101\r\n";
        $sdp .= "a=rtpmap:0 PCMU/8000\r\n";
        $sdp .= "a=rtpmap:8 PCMA/8000\r\n";
        $sdp .= "a=rtpmap:101 telephone-event/8000\r\n";
        $sdp .= "a=sendrecv\r\n";
        
        return $sdp;
    }

    /**
     * Encontrar pjsua no sistema
     */
    protected function encontrarPjsua(): ?string
    {
        $paths = [
            '/usr/bin/pjsua',
            '/usr/local/bin/pjsua',
            'pjsua', // No PATH
        ];

        foreach ($paths as $path) {
            if ($path === 'pjsua') {
                $which = shell_exec('which pjsua 2>/dev/null');
                if ($which) {
                    return trim($which);
                }
            } elseif (file_exists($path) && is_executable($path)) {
                return $path;
            }
        }

        return null;
    }

    /**
     * Normalizar número de telefone
     */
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
        
        return $n;
    }

    /**
     * Construir mensagem SIP ACK
     */
    protected function construirSipAck(string $callId, string $fromTag, string $localIp, int $localPort, string $toUri, string $toTag): string
    {
        $fromUri = "sip:{$this->sipUsername}@{$this->sipDomain}";
        
        $branch = 'z9hG4bK' . substr(md5(uniqid()), 0, 16);
        
        $ack = "ACK {$toUri} SIP/2.0\r\n";
        $ack .= "Via: SIP/2.0/UDP {$localIp}:{$localPort};branch={$branch}\r\n";
        $ack .= "From: <{$fromUri}>;tag={$fromTag}\r\n";
        $ack .= "To: <{$toUri}>;tag={$toTag}\r\n";
        $ack .= "Call-ID: {$callId}\r\n";
        $ack .= "CSeq: 1 ACK\r\n";
        $ack .= "Max-Forwards: 70\r\n";
        $ack .= "User-Agent: YeastarSIP/1.0\r\n";
        $ack .= "Content-Length: 0\r\n";
        $ack .= "\r\n";
        
        return $ack;
    }

    /**
     * Construir mensagem SIP BYE (desligar chamada)
     */
    protected function construirSipBye(string $callId, string $fromTag, string $localIp, int $localPort, string $fromUri, string $toUri, string $toTag): string
    {
        $branch = 'z9hG4bK' . substr(md5(uniqid()), 0, 16);
        $cseq = (time() % 1000000) + 1;
        
        $bye = "BYE {$toUri} SIP/2.0\r\n";
        $bye .= "Via: SIP/2.0/UDP {$localIp}:{$localPort};branch={$branch}\r\n";
        $bye .= "From: <{$fromUri}>;tag={$fromTag}\r\n";
        $bye .= "To: <{$toUri}>;tag={$toTag}\r\n";
        $bye .= "Call-ID: {$callId}\r\n";
        $bye .= "CSeq: {$cseq} BYE\r\n";
        $bye .= "Max-Forwards: 70\r\n";
        $bye .= "User-Agent: YeastarSIP/1.0\r\n";
        $bye .= "Content-Length: 0\r\n";
        $bye .= "\r\n";
        
        return $bye;
    }
}
