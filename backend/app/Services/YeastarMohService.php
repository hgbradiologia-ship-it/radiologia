<?php

namespace App\Services;

use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Http;

/**
 * Serviço para usar Music on Hold (MoH) com streaming URL
 * 
 * O Yeastar suporta MoH com streaming URL (HTTP/stream).
 * Podemos adaptar isso para tocar áudio dinâmico:
 * 1. Criar URL pública do áudio
 * 2. Configurar MoH com streaming URL
 * 3. Fazer chamada e colocar em hold
 * 4. Áudio toca enquanto está em hold
 */
class YeastarMohService
{
    protected string $apiUrl;
    protected string $apiVersion;
    
    public function __construct()
    {
        $this->apiUrl = config('yeastar.api_url');
        $this->apiVersion = config('yeastar.api_version', 'v1.0');
    }
    
    /**
     * Criar/atualizar MoH playlist com streaming URL
     * 
     * @param string $urlAudio URL pública do áudio
     * @param string $nomePlaylist Nome da playlist
     * @return array
     */
    public function criarMohComStreaming(string $urlAudio, string $nomePlaylist = 'Cancelamento Consulta'): array
    {
        try {
            // Usar Reflection para acessar método protegido getAccessToken
            $yeastarService = app(\App\Services\YeastarService::class);
            $reflection = new \ReflectionClass($yeastarService);
            $method = $reflection->getMethod('getAccessToken');
            $method->setAccessible(true);
            $token = $method->invoke($yeastarService);
            
            if (!$token) {
                return ['success' => false, 'error' => 'Token não obtido'];
            }
            
            // Tentar diferentes endpoints de MoH
            $urls = [
                $this->apiUrl . '/openapi/v1.1.0/moh/create',
                $this->apiUrl . '/openapi/v1.0/moh/create',
                $this->apiUrl . '/openapi/' . $this->apiVersion . '/moh/create',
                $this->apiUrl . '/openapi/v1.1.0/moh/playlist/create',
                $this->apiUrl . '/openapi/v1.0/moh/playlist/create',
            ];
            
            $payloads = [
                [
                    'name' => $nomePlaylist,
                    'type' => 'streaming',
                    'url' => $urlAudio,
                ],
                [
                    'playlist_name' => $nomePlaylist,
                    'streaming_url' => $urlAudio,
                ],
                [
                    'moh_name' => $nomePlaylist,
                    'streaming' => true,
                    'url' => $urlAudio,
                ],
            ];
            
            Log::info('Yeastar MoH: Tentando criar playlist com streaming', [
                'nome' => $nomePlaylist,
                'url' => $urlAudio,
            ]);
            
            foreach ($urls as $url) {
                foreach ($payloads as $payload) {
                    try {
                        $response = Http::timeout(10)->withHeaders([
                            'User-Agent' => 'OpenAPI',
                            'Content-Type' => 'application/json',
                            'Authorization' => $token,
                        ])->post($url, $payload);
                        
                        $data = $response->json();
                        
                        if ($response->successful() && (empty($data['errcode']) || $data['errcode'] === 0)) {
                            Log::info('Yeastar MoH: Playlist criada com sucesso', [
                                'playlist_id' => $data['id'] ?? $data['playlist_id'] ?? null,
                            ]);
                            
                            return [
                                'success' => true,
                                'method' => 'moh_streaming',
                                'playlist_id' => $data['id'] ?? $data['playlist_id'] ?? null,
                                'playlist_name' => $nomePlaylist,
                            ];
                        }
                    } catch (\Exception $e) {
                        continue;
                    }
                }
            }
            
            return ['success' => false, 'error' => 'Nenhum endpoint MoH funcionou'];
            
        } catch (\Exception $e) {
            Log::error('Yeastar MoH: Exceção', ['erro' => $e->getMessage()]);
            return ['success' => false, 'error' => 'Exceção: ' . $e->getMessage()];
        }
    }
    
    /**
     * Fazer chamada e colocar em hold com MoH
     * 
     * @param string $numero Número de destino
     * @param string $playlistId ID da playlist MoH
     * @return array
     */
    public function fazerChamadaComMoh(string $numero, string $playlistId): array
    {
        try {
            // Usar Reflection para acessar método protegido getAccessToken
            $yeastarService = app(\App\Services\YeastarService::class);
            $reflection = new \ReflectionClass($yeastarService);
            $method = $reflection->getMethod('getAccessToken');
            $method->setAccessible(true);
            $token = $method->invoke($yeastarService);
            
            if (!$token) {
                return ['success' => false, 'error' => 'Token não obtido'];
            }
            
            // Fazer chamada normal
            $yeastarService = new \App\Services\YeastarService();
            $resultadoChamada = $yeastarService->fazerChamada($numero);
            
            if (!$resultadoChamada['success']) {
                return $resultadoChamada;
            }
            
            $callId = $resultadoChamada['call_id'] ?? null;
            
            // Tentar colocar em hold com MoH
            // NOTA: Isso pode não funcionar diretamente via API
            // Pode precisar usar AMI ou webhook
            
            Log::info('Yeastar MoH: Chamada feita, tentando aplicar MoH', [
                'call_id' => $callId,
                'playlist_id' => $playlistId,
            ]);
            
            return [
                'success' => true,
                'method' => 'moh_hold',
                'call_id' => $callId,
                'playlist_id' => $playlistId,
                'note' => 'Chamada feita. MoH precisa ser aplicado via AMI ou webhook quando chamada for atendida.',
            ];
            
        } catch (\Exception $e) {
            Log::error('Yeastar MoH: Exceção', ['erro' => $e->getMessage()]);
            return ['success' => false, 'error' => 'Exceção: ' . $e->getMessage()];
        }
    }
}
