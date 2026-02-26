<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Log;

class ProtectNIFSearch
{
    /**
     * Protege a busca por NIF contra ataques de enumeração e força bruta
     */
    public function handle(Request $request, Closure $next)
    {
        // Obter IP real do cliente (considerando proxies)
        $ip = $request->ip();
        
        // Log para debug (apenas em desenvolvimento)
        if (config('app.debug')) {
            \Log::debug('ProtectNIFSearch - IP capturado', [
                'ip' => $ip,
                'ip_from_request' => $request->ip(),
                'x_forwarded_for' => $request->header('X-Forwarded-For'),
                'x_real_ip' => $request->header('X-Real-IP'),
                'remote_addr' => $request->server('REMOTE_ADDR'),
            ]);
        }
        
        // Obter NIF do body JSON (POST) ou query string (GET)
        $nif = $request->input('nif') ?? $request->get('nif');
        
        // Chave para rate limiting por IP
        $rateLimitKey = "nif_search_attempts:{$ip}";
        $blockedKey = "nif_search_blocked:{$ip}";
        
        // Verificar se o IP está bloqueado
        if (Cache::has($blockedKey)) {
            $blockedUntil = Cache::get($blockedKey);
            $remaining = $blockedUntil - now()->timestamp;
            
            if ($remaining > 0) {
                Log::warning('Tentativa de busca por NIF bloqueada', [
                    'ip' => $ip,
                    'nif' => $nif ? substr($nif, 0, 3) . '***' : 'null',
                    'blocked_until' => $blockedUntil,
                ]);
                
                return response()->json([
                    'message' => 'Muitas tentativas. Tente novamente mais tarde.',
                    'retry_after' => $remaining,
                ], 429);
            } else {
                // Remover bloqueio expirado
                Cache::forget($blockedKey);
            }
        }
        
        // Contar tentativas
        $attempts = Cache::get($rateLimitKey, 0);
        
        // Limite: 5 tentativas por minuto
        if ($attempts >= 5) {
            // Bloquear por 15 minutos
            Cache::put($blockedKey, now()->addMinutes(15)->timestamp, now()->addMinutes(15));
            Cache::forget($rateLimitKey);
            
            Log::warning('IP bloqueado por excesso de tentativas de busca por NIF', [
                'ip' => $ip,
                'attempts' => $attempts,
            ]);
            
            return response()->json([
                'message' => 'Muitas tentativas. Tente novamente em 15 minutos.',
                'retry_after' => 900,
            ], 429);
        }
        
        // Incrementar contador de tentativas
        Cache::put($rateLimitKey, $attempts + 1, now()->addMinute());
        
        // Adicionar delay artificial para dificultar enumeração (50-150ms)
        if ($attempts > 0) {
            usleep(rand(50000, 150000));
        }
        
        return $next($request);
    }
}

