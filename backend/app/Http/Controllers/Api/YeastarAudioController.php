<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\TtsService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;

/**
 * Controller para servir áudio dinâmico para o Yeastar
 * 
 * Este controller expõe áudio gerado via Google TTS publicamente
 * para que o Yeastar possa tocar via URL (se suportar)
 */
class YeastarAudioController extends Controller
{
    /**
     * Servir áudio dinâmico gerado via Google TTS
     * 
     * URL: /api/yeastar/audio/{hash}
     * 
     * @param string $hash Hash identificador do áudio
     * @param Request $request
     * @return \Illuminate\Http\Response
     */
    public function servirAudio(string $hash, Request $request)
    {
        try {
            // Buscar dados do áudio pelo hash (pode ser cache ou banco)
            // Por enquanto, vamos gerar dinamicamente baseado no hash
            
            // Extrair informações do hash ou parâmetros
            $texto = $request->input('texto');
            $idioma = $request->input('idioma', 'pt-PT');
            
            // Se não tiver texto, tentar buscar do cache ou banco
            if (empty($texto)) {
                // Tentar buscar do cache
                $cacheKey = "yeastar_audio_{$hash}";
                $texto = \Illuminate\Support\Facades\Cache::get($cacheKey);
                
                if (empty($texto)) {
                    return response()->json([
                        'error' => 'Áudio não encontrado',
                    ], 404);
                }
            }
            
            Log::info('Yeastar Audio: Gerando áudio dinâmico', [
                'hash' => $hash,
                'texto_preview' => substr($texto, 0, 100),
            ]);
            
            // Gerar áudio via Google TTS
            try {
                $ttsService = new \App\Services\TtsService();
                $resultado = $ttsService->gerarAudioLongo($texto, $idioma);
                
                if (!$resultado['success'] || empty($resultado['audio_path'])) {
                    Log::error('Yeastar Audio: Falha ao gerar áudio', [
                        'erro' => $resultado['error'] ?? 'Desconhecido',
                        'resultado' => $resultado,
                    ]);
                    return response()->json([
                        'error' => 'Falha ao gerar áudio: ' . ($resultado['error'] ?? 'Desconhecido'),
                    ], 500);
                }
                
                $audioPath = $resultado['audio_path'];
                
                // Verificar se arquivo existe
                if (!file_exists($audioPath)) {
                    Log::error('Yeastar Audio: Arquivo não encontrado', [
                        'path' => $audioPath,
                    ]);
                    return response()->json([
                        'error' => 'Arquivo de áudio não encontrado',
                    ], 404);
                }
                
                // Retornar arquivo de áudio
                return response()->file($audioPath, [
                    'Content-Type' => 'audio/mpeg',
                    'Content-Disposition' => 'inline; filename="audio.mp3"',
                    'Cache-Control' => 'public, max-age=3600', // Cache por 1 hora
                ]);
            } catch (\Exception $e) {
                Log::error('Yeastar Audio: Exceção ao gerar áudio', [
                    'erro' => $e->getMessage(),
                    'trace' => $e->getTraceAsString(),
                ]);
                return response()->json([
                    'error' => 'Erro ao gerar áudio: ' . $e->getMessage(),
                ], 500);
            }
            
        } catch (\Exception $e) {
            Log::error('Yeastar Audio: Exceção ao servir áudio', [
                'hash' => $hash,
                'erro' => $e->getMessage(),
            ]);
            return response()->json([
                'error' => 'Erro ao processar requisição',
            ], 500);
        }
    }
    
    /**
     * Criar URL pública para áudio
     * 
     * @param string $texto Texto para converter em áudio
     * @param string $idioma Idioma (pt-PT, pt-BR, etc.)
     * @return string URL pública do áudio
     */
    public static function criarUrlAudio(string $texto, string $idioma = 'pt-PT'): string
    {
        // Criar hash único baseado no texto
        $hash = substr(md5($texto . $idioma), 0, 16);
        
        // Armazenar texto no cache para recuperar depois
        $cacheKey = "yeastar_audio_{$hash}";
        \Illuminate\Support\Facades\Cache::put($cacheKey, $texto, 3600); // 1 hora
        
        // Criar URL pública - usar domínio público para que o Yeastar possa acessar
        $baseUrl = config('app.url');
        if (str_contains($baseUrl, '172.20.10.8') || str_contains($baseUrl, 'localhost') || str_contains($baseUrl, '127.0.0.1')) {
            // Usar domínio público para que o Yeastar PBX possa acessar
            $baseUrl = env('APP_PUBLIC_URL', 'https://saudekonecta.ao');
        }
        
        $url = rtrim($baseUrl, '/') . '/api/yeastar/audio/' . $hash;
        $url .= '?texto=' . urlencode($texto);
        $url .= '&idioma=' . urlencode($idioma);
        
        return $url;
    }
}
