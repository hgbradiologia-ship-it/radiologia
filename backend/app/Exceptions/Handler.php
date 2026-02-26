<?php

namespace App\Exceptions;

use Illuminate\Foundation\Exceptions\Handler as ExceptionHandler;
use Illuminate\Http\Request;
use Illuminate\Auth\AuthenticationException;
use Throwable;

class Handler extends ExceptionHandler
{
    protected $dontReport = [
        //
    ];

    protected $dontFlash = [
        'current_password',
        'password',
        'password_confirmation',
    ];

    public function register(): void
    {
        $this->reportable(function (Throwable $e) {
            //
        });
    }

    public function render($request, Throwable $e)
    {
        // Tratar exceções de autenticação em rotas públicas de PDF
        if ($e instanceof AuthenticationException) {
            // Para rotas públicas de PDF, não redirecionar para login
            if ($request->is('api/*/recibo') || 
                $request->is('api/*/prescricao') || 
                $request->is('api/*/requisicao-exames')) {
                return response()->json([
                    'message' => 'Acesso não autorizado',
                ], 401)
                ->header('Access-Control-Allow-Origin', '*')
                ->header('Access-Control-Allow-Methods', 'GET, OPTIONS')
                ->header('Access-Control-Allow-Headers', 'Content-Type');
            }
        }
        
        // Não interceptar requisições de PDF (recibos, documentos, relatórios)
        if ($request->is('api/*/recibo') || 
            $request->is('api/*/prescricao') || 
            $request->is('api/*/atestado') ||
            $request->is('api/*/relatorio-consulta') ||
            $request->is('api/*/requisicao-exames') ||
            $request->is('api/*/resultado-exame') ||
            $request->is('api/*/comprovante-atendimento') ||
            $request->is('api/relatorios/*')) {
            return parent::render($request, $e);
        }
        
        // Para requisições de API, sempre retornar JSON
        if ($request->is('api/*')) {
            return $this->handleApiException($request, $e);
        }

        return parent::render($request, $e);
    }

    protected function handleApiException($request, Throwable $e)
    {
        // Log do erro para debug
        \Log::error('API Exception', [
            'url' => $request->fullUrl(),
            'method' => $request->method(),
            'exception' => get_class($e),
            'message' => $e->getMessage(),
            'file' => $e->getFile(),
            'line' => $e->getLine(),
            'trace' => $e->getTraceAsString(),
        ]);
        
        // Autenticação: em API deve ser sempre 401 (e não 500)
        if ($e instanceof AuthenticationException) {
            $jsonResponse = response()->json([
                'message' => 'Unauthenticated.',
            ], 401);

            return $jsonResponse
                ->header('Access-Control-Allow-Origin', '*')
                ->header('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS')
                ->header('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With, Accept, Origin')
                ->header('Access-Control-Allow-Credentials', 'true');
        }
        
        $statusCode = method_exists($e, 'getStatusCode') ? $e->getStatusCode() : 500;
        
        // Em produção, não expor mensagens de erro detalhadas
        $isDebug = config('app.debug', false);
        
        $response = [
            'message' => $isDebug 
                ? ($e->getMessage() ?: 'Internal Server Error')
                : $this->getGenericErrorMessage($statusCode),
        ];

        // Apenas em modo debug expor detalhes da exceção
        if ($isDebug) {
            $response['exception'] = get_class($e);
            $response['trace'] = $e->getTrace();
        }

        $jsonResponse = response()->json($response, $statusCode);
        
        // Adicionar headers CORS manualmente
        return $jsonResponse
            ->header('Access-Control-Allow-Origin', '*')
            ->header('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS')
            ->header('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With, Accept, Origin')
            ->header('Access-Control-Allow-Credentials', 'true');
    }
    
    /**
     * Retorna mensagens de erro genéricas para produção
     */
    protected function getGenericErrorMessage($statusCode)
    {
        $messages = [
            400 => 'Requisição inválida',
            401 => 'Não autorizado',
            403 => 'Acesso negado',
            404 => 'Recurso não encontrado',
            405 => 'Método não permitido',
            422 => 'Dados inválidos',
            429 => 'Muitas requisições. Tente novamente mais tarde',
            500 => 'Erro interno do servidor',
            502 => 'Erro de gateway',
            503 => 'Serviço temporariamente indisponível',
            504 => 'Timeout do gateway',
        ];
        
        return $messages[$statusCode] ?? 'Erro interno do servidor';
    }
}
