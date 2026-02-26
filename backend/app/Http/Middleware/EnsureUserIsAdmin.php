<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureUserIsAdmin
{
    public function handle(Request $request, Closure $next): Response
    {
        try {
            $user = $request->user();
            
            if (!$user) {
                \Illuminate\Support\Facades\Log::warning('EnsureUserIsAdmin: Usuário não autenticado', [
                    'path' => $request->path(),
                    'method' => $request->method()
                ]);
                return response()->json(['message' => 'Unauthenticated. Authentication required.'], 401);
            }

            // Log para debug
            \Illuminate\Support\Facades\Log::info('EnsureUserIsAdmin: Verificando usuário', [
                'user_id' => $user->id,
                'user_role' => $user->role,
                'has_isAdmin' => method_exists($user, 'isAdmin'),
                'isAdmin_result' => method_exists($user, 'isAdmin') ? $user->isAdmin() : 'N/A',
                'path' => $request->path(),
                'method' => $request->method()
            ]);

            // Verificar se é uma rota de leitura (GET) para hospitais ou especialidades
            $restrictedRoutes = ['hospitais', 'especialidades'];
            $isRestrictedRoute = false;
            $isReadOnly = false;
            $routePath = $request->path();
            
            foreach ($restrictedRoutes as $restrictedRoute) {
                if (str_contains($routePath, '/admin/' . $restrictedRoute)) {
                    $isRestrictedRoute = true;
                    // Verificar se é apenas leitura (GET) ou escrita (POST, PUT, DELETE)
                    $isReadOnly = $request->isMethod('GET');
                    break;
                }
            }
            
            // Se for rota de leitura (GET) para hospitais ou especialidades, permitir gestores também
            if ($isRestrictedRoute && $isReadOnly) {
                if (method_exists($user, 'isAdmin') && $user->isAdmin()) {
                    // Admin pode acessar
                } elseif (method_exists($user, 'isGestor') && $user->isGestor()) {
                    // Gestor pode acessar apenas leitura
                } else {
                    return response()->json(['message' => 'Unauthorized. Admin or Gestor access required.'], 403);
                }
            } else {
                // Para outras rotas ou operações de escrita, apenas admin
                if (!method_exists($user, 'isAdmin') || !$user->isAdmin()) {
                    \Illuminate\Support\Facades\Log::warning('EnsureUserIsAdmin: Acesso negado', [
                        'user_id' => $user->id,
                        'user_role' => $user->role,
                        'has_isAdmin' => method_exists($user, 'isAdmin'),
                        'isAdmin_result' => method_exists($user, 'isAdmin') ? $user->isAdmin() : 'N/A',
                        'path' => $request->path(),
                        'method' => $request->method()
                    ]);
                    return response()->json(['message' => 'Unauthorized. Admin access required.'], 403);
                }
            }
            
            // Para rotas de hospitais e especialidades (criação/edição/exclusão), apenas admin_master tem acesso
            if ($isRestrictedRoute && !$isReadOnly && !$user->isAdminMaster()) {
                return response()->json(['message' => 'Unauthorized. Admin Master access required to manage hospitals and specialties.'], 403);
            }

        return $next($request);
        } catch (\Exception $e) {
            \Illuminate\Support\Facades\Log::error('Erro no middleware EnsureUserIsAdmin: ' . $e->getMessage(), [
                'trace' => $e->getTraceAsString()
            ]);
            return response()->json(['message' => 'Erro interno do servidor'], 500);
        }
    }
}

