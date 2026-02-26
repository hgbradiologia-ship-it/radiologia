<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Cache;
use App\Models\Consulta;
use App\Models\Paciente;
use App\Models\CfdMensagem;
use Carbon\Carbon;
use App\Http\Controllers\Api\YeastarAudioController;

/**
 * Controller para Call Flow Designer (CFD) do Yeastar
 * 
 * Este endpoint é chamado pelo Call Flow Designer do Yeastar
 * para obter mensagens dinâmicas baseadas no número chamado
 * 
 * Compatível com Yeastar V84.21.0.66+ (TTS Variables)
 * 
 * Fluxo:
 * 1. Sistema faz chamada via CFD (YeastarService::fazerChamadaViaCallFlowDesigner)
 * 2. Mensagem é armazenada em cache com número como chave
 * 3. CFD faz HTTP Request para este endpoint
 * 4. Este endpoint retorna JSON estruturado com variáveis
 * 5. CFD usa variáveis no TTS Prompt com placeholders {1}, {2}, {3}...
 * 
 * Exemplo de uso no CFD:
 * - Texto TTS: "Olá {1}. Esta é uma chamada do {2} para lembrar da sua consulta..."
 * - Variáveis: {1} = $HttpRequest1.nome, {2} = $HttpRequest1.hospital
 */
class YeastarCfdController extends Controller
{
    /**
     * Obter mensagem dinâmica para Call Flow Designer
     * 
     * O Yeastar Call Flow Designer chama este endpoint via HTTP Request
     * e usa a resposta no componente Prompt com TTS
     * 
     * Parâmetros esperados do CFD:
     * - callee: número chamado (destino)
     * - caller: número que originou (CFD)
     * - call_id: ID da chamada
     * 
     * @param Request $request
     * @return \Illuminate\Http\JsonResponse
     */
    public function obterMensagem(Request $request)
    {
        $callee = $request->input('callee', 'sem_numero');
        $tipo = $request->input('tipo', 'lembrete');
        
        // Log COMPLETO do body da requisição
        $bodyContent = $request->getContent();
        $allParams = $request->all();
        $headers = $request->headers->all();
        $method = $request->method();
        $url = $request->fullUrl();
        
        Log::info('Yeastar CFD: Requisição recebida - BODY COMPLETO', [
            'method' => $method,
            'url' => $url,
            'headers' => $headers,
            'body_raw' => $bodyContent,
            'body_parsed' => $allParams,
            'callee' => $callee,
            'tipo' => $tipo,
            'all_params' => $allParams,
            'content_type' => $request->header('Content-Type'),
        ]);
        
        // Tentar buscar da tabela primeiro, depois do cache
        $numeroLimpo = $this->limparNumero($callee);
        $cacheKey = 'cfd_mensagem_' . $numeroLimpo;
        
        // PRIORIDADE 1: Buscar no CACHE primeiro (mais rápido e pode ter mensagem recém-criada)
        $dadosCache = Cache::get($cacheKey);
        
        // PRIORIDADE 2: Buscar na tabela
        // Se temos número, buscar por número. Se não, buscar mensagem mais recente não usada
        if (!empty($numeroLimpo)) {
            // Buscar por número específico
            $cfdMensagem = CfdMensagem::where('numero', $numeroLimpo)
                ->whereNull('usado_em')
                ->where('created_at', '>=', now()->subMinutes(5))
                ->orderBy('created_at', 'desc')
                ->first();
        } else {
            // Se não temos número (callee não chegou), buscar mensagem mais recente não usada
            // Isso funciona porque o webhook é chamado logo após criar a mensagem
            Log::info('Yeastar CFD: callee não fornecido, buscando mensagem mais recente não usada');
            $cfdMensagem = CfdMensagem::whereNull('usado_em')
                ->where('created_at', '>=', now()->subMinutes(5))
                ->orderBy('created_at', 'desc')
                ->first();
            
            // Se encontrou, atualizar o numeroLimpo para usar no cache
            if ($cfdMensagem) {
                $numeroLimpo = $cfdMensagem->numero;
                $cacheKey = 'cfd_mensagem_' . $numeroLimpo;
                // Buscar cache com o número encontrado
                $dadosCache = Cache::get($cacheKey) ?: $dadosCache;
            }
        }
        
        // LIMPEZA: Apenas depois de buscar, limpar mensagens antigas (mais de 5 minutos)
        CfdMensagem::where('numero', $numeroLimpo)
            ->where('created_at', '<', now()->subMinutes(5))
            ->delete();
        
        Log::info('Yeastar CFD: Busca na tabela e cache', [
            'numero_original' => $callee,
            'numero_limpo' => $numeroLimpo,
            'encontrado_na_tabela' => !empty($cfdMensagem),
            'encontrado_no_cache' => !empty($dadosCache),
        ]);
        
        $dadosMensagem = null;
        
        // PRIORIDADE 1: Se encontrou na tabela, usar mensagem DIRETO da tabela (método mais confiável)
        // A mensagem já vem pronta do formulário e foi armazenada diretamente
        if ($cfdMensagem && !empty($cfdMensagem->mensagem)) {
            Log::info('Yeastar CFD: Mensagem encontrada na tabela - usando diretamente', [
                'cfd_mensagem_id' => $cfdMensagem->id,
                'mensagem_length' => strlen($cfdMensagem->mensagem),
                'mensagem_preview' => substr($cfdMensagem->mensagem, 0, 50),
            ]);
            
            // Usar mensagem DIRETO da tabela (método do fallback que funciona bem)
            $dadosMensagem = [
                'mensagem' => $cfdMensagem->mensagem, // Texto exato do formulário
                'tipo' => $cfdMensagem->tipo,
            ];
            
            // Marcar como usado
            $cfdMensagem->update(['usado_em' => now()]);
            
            // Limpar cache após uso
            Cache::forget($cacheKey);
        } else if ($dadosCache && !empty($dadosCache['mensagem'])) {
            // PRIORIDADE 2: Se não encontrou na tabela, usar mensagem DIRETO do cache
            Log::info('Yeastar CFD: Usando mensagem do cache - método direto', [
                'cache_key' => $cacheKey,
                'mensagem_length' => strlen($dadosCache['mensagem']),
                'mensagem_preview' => substr($dadosCache['mensagem'], 0, 50),
            ]);
            
            // Usar mensagem DIRETO do cache (método simples e confiável)
            $dadosMensagem = [
                'mensagem' => $dadosCache['mensagem'], // Texto exato armazenado no cache
                'tipo' => $dadosCache['tipo'] ?? $tipo,
            ];
            
            Cache::forget($cacheKey); // Limpar após uso
        } else {
                // NÃO USAR MENSAGEM PADRÃO - Se não há mensagem na tabela nem no cache, 
                // significa que a chamada não foi iniciada corretamente
                Log::error('Yeastar CFD: NENHUMA mensagem encontrada na tabela nem no cache!', [
                    'cache_key' => $cacheKey,
                    'numero_limpo' => $numeroLimpo,
                    'callee_original' => $callee,
                    'tipo' => $tipo,
                ]);
                
            // Retornar erro como texto puro (mesmo formato)
            $mensagemErro = 'A chamada não foi configurada corretamente. Por favor, tente novamente.';
            return response($mensagemErro, 404)
                ->header('Content-Type', 'text/plain; charset=utf-8')
                ->header('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0')
                ->header('Pragma', 'no-cache')
                ->header('Expires', '0');
        }
        
        // Se chegou aqui, $dadosMensagem foi definido (da tabela ou cache)
        Log::info('Yeastar CFD: Retornando mensagem', [
            'tipo' => $dadosMensagem['tipo'] ?? 'desconhecido',
            'mensagem_preview' => substr($dadosMensagem['mensagem'] ?? '', 0, 50),
            'mensagem_vazia' => empty($dadosMensagem['mensagem']),
            'dadosMensagem_keys' => array_keys($dadosMensagem ?? []),
        ]);
        
        // Verificar se a mensagem existe e não está vazia
        $mensagemTexto = $dadosMensagem['mensagem'] ?? '';
        
        if (empty($mensagemTexto) || trim($mensagemTexto) === '') {
            Log::error('Yeastar CFD: Mensagem vazia ao retornar!', [
                'dadosMensagem' => $dadosMensagem,
                'numero_limpo' => $numeroLimpo,
            ]);
            // Retornar erro em vez de mensagem padrão
            return response('Mensagem não encontrada para esta chamada.', 404)
                ->header('Content-Type', 'text/plain; charset=utf-8')
                ->header('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0')
                ->header('Pragma', 'no-cache')
                ->header('Expires', '0');
        }
        
        // SOLUÇÃO "IMPOSSÍVEL": Retornar texto puro (text/plain) já pronto para TTS
        // Não tentar extrair JSON no Yeastar - retornar texto direto
        // O Yeastar usa o texto diretamente no componente TTS/Prompt
        return response($mensagemTexto, 200)
            ->header('Content-Type', 'text/plain; charset=utf-8')
            ->header('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0')
            ->header('Pragma', 'no-cache')
            ->header('Expires', '0')
            ->header('Last-Modified', gmdate('D, d M Y H:i:s') . ' GMT');
    }

    /**
     * Limpar número de telefone
     */
    protected function limparNumero(?string $numero): string
    {
        if (empty($numero)) {
            return '';
        }
        
        // Remover tudo que não for dígito
        $limpo = preg_replace('/[^0-9]/', '', $numero);
        
        // Remover prefixo +244 ou 244
        if (str_starts_with($limpo, '244') && strlen($limpo) > 9) {
            $limpo = substr($limpo, 3);
        }
        
        // Remover 0 inicial
        if (str_starts_with($limpo, '0')) {
            $limpo = substr($limpo, 1);
        }
        
        return $limpo;
    }

    /**
     * Extrair dados estruturados de uma consulta para TTS Variables
     * Compatível com Yeastar V84.21+ (TTS Variables)
     * 
     * @param Consulta $consulta
     * @param string $tipo
     * @return array
     */
    protected function extrairDadosConsulta(Consulta $consulta, string $tipo): array
    {
        $paciente = $consulta->paciente;
        $primeiroNome = explode(' ', $paciente->nome)[0];
        
        $dataConsulta = Carbon::parse($consulta->data_consulta);
        $diaSemana = $this->getDiaSemana($dataConsulta->dayOfWeek);
        $dataFormatada = $dataConsulta->format('d \d\e F');
        
        $hora = $consulta->hora_consulta ?? '';
        if (!empty($hora) && strlen($hora) > 5) {
            $hora = substr($hora, 0, 5);
        }
        if (empty($hora)) {
            $hora = 'horário marcado';
        }
        
        $medico = $consulta->medico->nome ?? 'o médico';
        $especialidade = $consulta->medico->especialidade ?? 'consulta médica';
        $hospital = $consulta->hospital->nome ?? 'o hospital';
        
        // Gerar mensagem completa para compatibilidade
        $mensagemCompleta = $this->gerarMensagemConsulta($consulta, $tipo);
        
        // Retornar dados estruturados para TTS Variables
        return [
            // Campos principais para TTS Variables
            'nome' => $primeiroNome,
            'hospital' => $hospital,
            'medico' => $medico,
            'especialidade' => $especialidade,
            'dia_semana' => $diaSemana,
            'data' => $dataFormatada,
            'hora' => $hora,
            'tipo' => $tipo,
            
            // Mensagem completa (para compatibilidade ou uso direto)
            'mensagem' => $mensagemCompleta,
            
            // Campos adicionais úteis
            'consulta_id' => $consulta->id,
            'data_completa' => $dataConsulta->format('d/m/Y'),
        ];
    }

    /**
     * Buscar dados estruturados de consulta baseado no número de telefone
     * Compatível com Yeastar V84.21+ (TTS Variables)
     * 
     * @param string $numeroLimpo
     * @param string $tipo
     * @return array
     */
    protected function buscarDadosConsultaPorNumero(string $numeroLimpo, string $tipo): array
    {
        // Tentar buscar consulta mais recente para este número
        $query = Consulta::whereHas('paciente', function($q) use ($numeroLimpo) {
            $q->where('telefone', 'like', '%' . $numeroLimpo . '%');
        });
        
        // Filtrar por status baseado no tipo
        if ($tipo === 'cancelamento') {
            $query->where('status', 'cancelada');
        } elseif ($tipo === 'confirmacao' || $tipo === 'lembrete') {
            $query->whereIn('status', ['agendada', 'confirmada', 'pendente']);
        }
        
        $consulta = $query->with(['paciente', 'medico', 'hospital'])
            ->orderBy('data_consulta', 'asc')
            ->first();
        
        // Se não encontrar, tentar buscar últimos 9 dígitos
        if (!$consulta && strlen($numeroLimpo) > 9) {
            $numeroSemPrefixo = substr($numeroLimpo, -9);
            
            $query = Consulta::whereHas('paciente', function($q) use ($numeroSemPrefixo) {
                $q->where('telefone', 'like', '%' . $numeroSemPrefixo . '%');
            });
            
            if ($tipo === 'cancelamento') {
                $query->where('status', 'cancelada');
            } elseif ($tipo === 'confirmacao' || $tipo === 'lembrete') {
                $query->whereIn('status', ['agendada', 'confirmada', 'pendente']);
            }
            
            $consulta = $query->with(['paciente', 'medico', 'hospital'])
                ->orderBy('data_consulta', 'asc')
                ->first();
        }
        
        if ($consulta && $consulta->paciente) {
            $dados = $this->extrairDadosConsulta($consulta, $tipo);
            
            Log::info('Yeastar CFD: Dados estruturados gerados para consulta', [
                'consulta_id' => $consulta->id,
                'paciente' => $consulta->paciente->nome,
                'tipo' => $tipo,
            ]);
            
            return $dados;
        }
        
        // NÃO RETORNAR MENSAGEM PADRÃO - Se não encontrar consulta, retornar erro
        Log::error('Yeastar CFD: Consulta não encontrada para número', [
            'numero' => $numeroLimpo,
            'tipo' => $tipo,
        ]);
        
        // Retornar erro em vez de mensagem padrão genérica
        return [
            'error' => 'Consulta não encontrada',
            'mensagem' => 'Não foi possível encontrar informações para esta chamada.',
            'numero' => $numeroLimpo,
            'tipo' => 'generico',
            'nome' => '',
            'hospital' => '',
            'medico' => '',
            'especialidade' => '',
            'dia_semana' => '',
            'data' => '',
            'hora' => '',
        ];
    }

    /**
     * Buscar mensagem baseada no número de telefone
     * @deprecated Use buscarDadosConsultaPorNumero() para TTS Variables
     */
    protected function buscarMensagemPorNumero(string $numeroLimpo, string $tipo): array
    {
        // Tentar buscar consulta mais recente para este número
        $query = Consulta::whereHas('paciente', function($q) use ($numeroLimpo) {
            $q->where('telefone', 'like', '%' . $numeroLimpo . '%');
        });
        
        // Filtrar por status baseado no tipo
        if ($tipo === 'cancelamento') {
            $query->where('status', 'cancelada');
        } elseif ($tipo === 'confirmacao' || $tipo === 'lembrete') {
            $query->whereIn('status', ['agendada', 'confirmada', 'pendente']);
        }
        
        $consulta = $query->with(['paciente', 'medico', 'hospital'])
            ->orderBy('data_consulta', 'asc')
            ->first();
        
        // Se não encontrar, tentar buscar últimos 9 dígitos
        if (!$consulta && strlen($numeroLimpo) > 9) {
            $numeroSemPrefixo = substr($numeroLimpo, -9);
            
            $query = Consulta::whereHas('paciente', function($q) use ($numeroSemPrefixo) {
                $q->where('telefone', 'like', '%' . $numeroSemPrefixo . '%');
            });
            
            if ($tipo === 'cancelamento') {
                $query->where('status', 'cancelada');
            } elseif ($tipo === 'confirmacao' || $tipo === 'lembrete') {
                $query->whereIn('status', ['agendada', 'confirmada', 'pendente']);
            }
            
            $consulta = $query->with(['paciente', 'medico', 'hospital'])
                ->orderBy('data_consulta', 'asc')
                ->first();
        }
        
        if ($consulta && $consulta->paciente) {
            $mensagem = $this->gerarMensagemConsulta($consulta, $tipo);
            
            Log::info('Yeastar CFD: Mensagem gerada para consulta', [
                'consulta_id' => $consulta->id,
                'paciente' => $consulta->paciente->nome,
                'tipo' => $tipo,
            ]);
            
            return [
                'texto' => $mensagem,
                'tipo' => $tipo,
                'consulta_id' => $consulta->id,
                'paciente_nome' => $consulta->paciente->nome,
                'source' => 'database',
            ];
        }
        
        // NÃO RETORNAR MENSAGEM PADRÃO - Retornar erro em vez de mensagem genérica
        Log::error('Yeastar CFD: Consulta não encontrada - não retornar mensagem padrão', [
            'numero' => $numeroLimpo,
            'tipo' => $tipo,
        ]);
        
        return [
            'error' => 'Mensagem não encontrada',
            'texto' => 'A chamada não foi configurada corretamente. Por favor, tente novamente.',
            'tipo' => 'generico',
            'source' => 'error',
        ];
    }

    /**
     * Gerar mensagem personalizada para consulta
     */
    protected function gerarMensagemConsulta(Consulta $consulta, string $tipo): string
    {
        $paciente = $consulta->paciente;
        $primeiroNome = explode(' ', $paciente->nome)[0];
        
        $dataConsulta = Carbon::parse($consulta->data_consulta);
        $diaSemana = $this->getDiaSemana($dataConsulta->dayOfWeek);
        $dataFormatada = $dataConsulta->format('d \d\e F');
        
        $hora = $consulta->hora_consulta ?? '';
        if (!empty($hora) && strlen($hora) > 5) {
            $hora = substr($hora, 0, 5);
        }
        if (empty($hora)) {
            $hora = 'horário marcado';
        }
        
        $medico = $consulta->medico->nome ?? 'o médico';
        $especialidade = $consulta->medico->especialidade ?? 'consulta médica';
        $hospital = $consulta->hospital->nome ?? 'o hospital';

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
    protected function getDiaSemana(int $dia): string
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
     * Página de teste do webhook CFD
     * Acesse via GET /api/yeastar/cfd/teste
     */
    public function paginaTeste()
    {
        $html = file_get_contents(__DIR__ . '/../../../../public/test-webhook.html');
        
        if ($html === false) {
            // Se o arquivo não existir, retornar HTML inline
            $html = view('test-webhook')->render();
        }
        
        return response($html, 200)
            ->header('Content-Type', 'text/html; charset=utf-8');
    }

    /**
     * Endpoint de teste simples - sempre retorna mensagem de teste
     * Útil para verificar se o endpoint está acessível
     */
    public function testeSimples(Request $request)
    {
        $callee = $request->input('callee', 'sem_numero');
        
        // Sempre retornar uma mensagem de teste
        $mensagem = "Olá, esta é uma mensagem de teste do webhook CFD. Número recebido: {$callee}. O sistema está funcionando corretamente. Obrigado.";
        
        return response($mensagem, 200)
            ->header('Content-Type', 'text/plain; charset=utf-8');
    }
}
