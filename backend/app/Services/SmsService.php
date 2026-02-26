<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use App\Models\SmsLog;

class SmsService
{
    protected $provider;
    protected $apiKey;
    protected $apiSecret;
    protected $fromNumber;
    protected $apiUrl;

    public function __construct()
    {
        $this->provider = config('sms.provider', 'telcosms');
        $this->apiKey = config('sms.api_key');
        $this->apiSecret = config('sms.api_secret');
        $this->fromNumber = config('sms.from_number');
        $this->apiUrl = config('sms.api_url', 'https://www.telcosms.co.ao');
    }

    /**
     * Envia SMS para um número
     *
     * @param string $to Número de telefone destinatário (formato internacional)
     * @param string $message Mensagem a ser enviada
     * @param array $options Opções adicionais (consulta_id, tipo, etc.)
     * @return array
     */
    public function send(string $to, string $message, array $options = []): array
    {
        try {
            // Validar número de telefone
            $to = $this->formatPhoneNumber($to);
            
            if (!$this->isValidPhoneNumber($to)) {
                throw new \Exception('Número de telefone inválido: ' . $to);
            }

            // Verificar se SMS está habilitado
            if (!config('sms.enabled', false)) {
                Log::info('SMS desabilitado. Mensagem não enviada para: ' . $to);
                return [
                    'success' => false,
                    'message' => 'SMS desabilitado',
                    'error' => 'SMS service is disabled'
                ];
            }

            $result = $this->sendViaProvider($to, $message);

            // Registrar no log
            $this->logSms($to, $message, $result, $options);

            return $result;
        } catch (\Exception $e) {
            Log::error('Erro ao enviar SMS: ' . $e->getMessage());
            
            // Registrar erro no log
            $this->logSms($to ?? '', $message ?? '', [
                'success' => false,
                'error' => $e->getMessage()
            ], $options);

            return [
                'success' => false,
                'message' => 'Erro ao enviar SMS',
                'error' => $e->getMessage()
            ];
        }
    }

    /**
     * Envia SMS via provedor configurado
     */
    protected function sendViaProvider(string $to, string $message): array
    {
        switch ($this->provider) {
            case 'twilio':
                return $this->sendViaTwilio($to, $message);
            case 'telcosms':
                return $this->sendViaTelcoSms($to, $message);
            case 'aws':
                return $this->sendViaAws($to, $message);
            case 'custom':
                return $this->sendViaCustom($to, $message);
            default:
                throw new \Exception('Provedor SMS não configurado: ' . $this->provider);
        }
    }

    /**
     * Envia SMS via TelcoSMS (Angola)
     * Documentação: https://documenter.getpostman.com/view/9777660/2sAXjDeayT
     */
    protected function sendViaTelcoSms(string $to, string $message): array
    {
        $apiKey = $this->apiKey;
        
        if (!$apiKey) {
            throw new \Exception('API Key do TelcoSMS não configurada');
        }

        // Remover o + do número para TelcoSMS
        $phoneNumber = str_replace('+', '', $to);
        // Se começa com 244, remover (TelcoSMS espera apenas o número local)
        if (substr($phoneNumber, 0, 3) === '244') {
            $phoneNumber = substr($phoneNumber, 3);
        }

        $payload = [
            'message' => [
                'api_key_app' => $apiKey,
                'phone_number' => $phoneNumber,
                'message_body' => $message
            ]
        ];

        Log::info('Enviando SMS via TelcoSMS', [
            'url' => $this->apiUrl . '/send_message',
            'phone_number' => $phoneNumber,
            'api_key_prefix' => substr($apiKey, 0, 10) . '...',
            'message_length' => strlen($message),
            'provider' => 'telcosms'
        ]);

        try {
            $response = Http::timeout(30)
                ->asJson()
                ->post($this->apiUrl . '/send_message', $payload);

            Log::info('Resposta TelcoSMS recebida', [
                'status' => $response->status(),
                'status_text' => $response->status() === 200 ? 'OK' : 'ERRO',
                'body' => $response->body(),
                'headers' => $response->headers(),
                'phone_number' => $phoneNumber
            ]);
        } catch (\Illuminate\Http\Client\ConnectionException $e) {
            Log::error('Erro de conexão ao enviar SMS via TelcoSMS', [
                'error' => $e->getMessage(),
                'url' => $this->apiUrl . '/send_message',
                'phone_number' => $phoneNumber
            ]);
            throw new \Exception('Erro de conexão com TelcoSMS: ' . $e->getMessage());
        } catch (\Exception $e) {
            Log::error('Erro inesperado ao enviar SMS via TelcoSMS', [
                'error' => $e->getMessage(),
                'trace' => $e->getTraceAsString(),
                'phone_number' => $phoneNumber
            ]);
            throw $e;
        }

        if ($response->successful()) {
            $data = $response->json();
            return [
                'success' => true,
                'message' => 'SMS enviado com sucesso',
                'data' => $data
            ];
        }

        // Tentar parsear o erro
        $errorBody = $response->body();
        $errorJson = $response->json();
        
        $errorMessage = 'Erro desconhecido';
        if (isset($errorJson['status'])) {
            $errorMessage = $errorJson['status'];
        } elseif (isset($errorJson['message'])) {
            $errorMessage = $errorJson['message'];
        } elseif ($errorBody) {
            $errorMessage = $errorBody;
        }

        throw new \Exception('Erro TelcoSMS (' . $response->status() . '): ' . $errorMessage);
    }

    /**
     * Envia SMS via Twilio
     */
    protected function sendViaTwilio(string $to, string $message): array
    {
        $accountSid = $this->apiKey;
        $authToken = $this->apiSecret;
        $from = $this->fromNumber;

        $response = Http::withBasicAuth($accountSid, $authToken)
            ->asForm()
            ->post("https://api.twilio.com/2010-04-01/Accounts/{$accountSid}/Messages.json", [
                'From' => $from,
                'To' => $to,
                'Body' => $message
            ]);

        if ($response->successful()) {
            $data = $response->json();
            return [
                'success' => true,
                'message' => 'SMS enviado com sucesso',
                'sid' => $data['sid'] ?? null,
                'status' => $data['status'] ?? 'sent'
            ];
        }

        $error = $response->json();
        throw new \Exception('Erro Twilio: ' . ($error['message'] ?? 'Erro desconhecido'));
    }

    /**
     * Envia SMS via AWS SNS
     */
    protected function sendViaAws(string $to, string $message): array
    {
        // Implementação AWS SNS seria aqui
        // Por enquanto, retorna erro
        throw new \Exception('Provedor AWS SNS não implementado ainda');
    }

    /**
     * Envia SMS via API customizada
     */
    protected function sendViaCustom(string $to, string $message): array
    {
        if (!$this->apiUrl) {
            throw new \Exception('URL da API customizada não configurada');
        }

        $response = Http::withHeaders([
            'Authorization' => 'Bearer ' . $this->apiKey,
            'Content-Type' => 'application/json'
        ])->post($this->apiUrl, [
            'to' => $to,
            'message' => $message,
            'from' => $this->fromNumber
        ]);

        if ($response->successful()) {
            return [
                'success' => true,
                'message' => 'SMS enviado com sucesso',
                'data' => $response->json()
            ];
        }

        throw new \Exception('Erro na API customizada: ' . $response->body());
    }

    /**
     * Formata número de telefone para formato internacional
     */
    protected function formatPhoneNumber(string $phone): string
    {
        // Remove todos os caracteres não numéricos
        $phone = preg_replace('/[^0-9]/', '', $phone);

        // Se começa com 0, remove o 0
        if (substr($phone, 0, 1) === '0') {
            $phone = substr($phone, 1);
        }

        // Se não começa com código do país, adiciona código de Angola (+244)
        if (substr($phone, 0, 3) !== '244') {
            $phone = '244' . $phone;
        }

        // Adiciona o + no início
        return '+' . $phone;
    }

    /**
     * Valida número de telefone
     */
    protected function isValidPhoneNumber(string $phone): bool
    {
        // Remove o + para validar
        $phone = str_replace('+', '', $phone);
        
        // Deve ter entre 9 e 15 dígitos
        return preg_match('/^[0-9]{9,15}$/', $phone);
    }

    /**
     * Registra SMS no banco de dados
     */
    protected function logSms(string $to, string $message, array $result, array $options = []): void
    {
        try {
            SmsLog::create([
                'to' => $to,
                'message' => $message,
                'provider' => $this->provider,
                'success' => $result['success'] ?? false,
                'response' => json_encode($result),
                'consulta_id' => $options['consulta_id'] ?? null,
                'tipo' => $options['tipo'] ?? 'geral',
                'error' => $result['error'] ?? null,
            ]);
        } catch (\Exception $e) {
            Log::error('Erro ao registrar SMS no log: ' . $e->getMessage());
        }
    }

    /**
     * Envia SMS de agendamento de consulta com informações do RUPE
     */
    public function sendConsultaAgendamento($consulta, bool $incluirRupe = false): array
    {
        // Garantir que os relacionamentos necessários estejam carregados
        if (!$consulta->relationLoaded('medico')) {
            $consulta->load('medico:id,nome,especialidade');
        }
        
        if (!$consulta->paciente || !$consulta->paciente->telefone) {
            return [
                'success' => false,
                'message' => 'Paciente não tem telefone cadastrado'
            ];
        }

        $hospitalId = $consulta->hospital_id ?? $consulta->hospital_destino_id ?? null;
        
        // Mensagem padrão - incluir informações do RUPE se solicitado
        if ($incluirRupe && $consulta->rupe_gerado && $consulta->numero_rupe) {
            $mensagemPadrao = "Olá {nome_paciente}, sua consulta foi agendada! Data: {data_consulta}. Especialidade: {especialidade}. Médico: {medico}. Hospital: {hospital}.{info_rupe}";
        } else {
            $mensagemPadrao = "Olá {nome_paciente}, sua consulta foi agendada com sucesso! Data: {data_consulta}. Especialidade: {especialidade}. Médico: {medico}. Hospital: {hospital}. Aguarde confirmação.";
        }
        
        // Buscar mensagem personalizada do hospital ou usar padrão
        $mensagemTemplate = \App\Models\ConfiguracaoSistema::getValor(
            'sms_mensagem_agendamento',
            $hospitalId,
            $mensagemPadrao
        );
        
        // Se a mensagem estiver vazia, usar a padrão
        if (empty(trim($mensagemTemplate))) {
            $mensagemTemplate = $mensagemPadrao;
        }

        $message = $this->substituirPlaceholders($mensagemTemplate, $consulta, $incluirRupe);

        return $this->send(
            $consulta->paciente->telefone,
            $message,
            [
                'consulta_id' => $consulta->id,
                'tipo' => $incluirRupe ? 'agendamento_com_rupe' : 'agendamento'
            ]
        );
    }

    /**
     * Envia SMS de confirmação de consulta
     */
    public function sendConsultaConfirmacao($consulta): array
    {
        // Garantir que os relacionamentos necessários estejam carregados
        if (!$consulta->relationLoaded('medico')) {
            $consulta->load('medico:id,nome,especialidade');
        }
        
        if (!$consulta->paciente || !$consulta->paciente->telefone) {
            return [
                'success' => false,
                'message' => 'Paciente não tem telefone cadastrado'
            ];
        }

        $hospitalId = $consulta->hospital_id;
        
        // Mensagem padrão
        $mensagemPadrao = "Olá {nome_paciente}, sua consulta foi confirmada! Data: {data_consulta}. Especialidade: {especialidade}. Médico: {medico}. Hospital: {hospital}. Compareça na data agendada.";
        
        // Buscar mensagem personalizada do hospital ou usar padrão
        $mensagemTemplate = \App\Models\ConfiguracaoSistema::getValor(
            'sms_mensagem_confirmacao',
            $hospitalId,
            $mensagemPadrao
        );
        
        // Se a mensagem estiver vazia, usar a padrão
        if (empty(trim($mensagemTemplate))) {
            $mensagemTemplate = $mensagemPadrao;
        }

        $message = $this->substituirPlaceholders($mensagemTemplate, $consulta);

        return $this->send(
            $consulta->paciente->telefone,
            $message,
            [
                'consulta_id' => $consulta->id,
                'tipo' => 'confirmacao'
            ]
        );
    }

    /**
     * Envia SMS de lembrete de consulta
     */
    public function sendConsultaLembrete($consulta): array
    {
        // Garantir que os relacionamentos necessários estejam carregados
        if (!$consulta->relationLoaded('medico')) {
            $consulta->load('medico:id,nome,especialidade');
        }
        
        if (!$consulta->paciente || !$consulta->paciente->telefone) {
            return [
                'success' => false,
                'message' => 'Paciente não tem telefone cadastrado'
            ];
        }

        $hospitalId = $consulta->hospital_id;
        
        // Mensagem padrão
        $mensagemPadrao = "Olá {nome_paciente}, lembrete: você tem consulta agendada para {data_consulta}. Especialidade: {especialidade}. Médico: {medico}. Hospital: {hospital}. Compareça na data agendada.";
        
        // Buscar mensagem personalizada do hospital ou usar padrão
        $mensagemTemplate = \App\Models\ConfiguracaoSistema::getValor(
            'sms_mensagem_lembrete',
            $hospitalId,
            $mensagemPadrao
        );
        
        // Se a mensagem estiver vazia, usar a padrão
        if (empty(trim($mensagemTemplate))) {
            $mensagemTemplate = $mensagemPadrao;
        }

        $message = $this->substituirPlaceholders($mensagemTemplate, $consulta);

        return $this->send(
            $consulta->paciente->telefone,
            $message,
            [
                'consulta_id' => $consulta->id,
                'tipo' => 'lembrete'
            ]
        );
    }

    /**
     * Envia SMS de cancelamento de consulta
     */
    public function sendConsultaCancelamento($consulta): array
    {
        if (!$consulta->paciente || !$consulta->paciente->telefone) {
            return [
                'success' => false,
                'message' => 'Paciente não tem telefone cadastrado'
            ];
        }

        $hospitalId = $consulta->hospital_id;
        
        // Mensagem padrão
        $mensagemPadrao = "Olá {nome_paciente}, sua consulta do dia {data_consulta} no {hospital} foi cancelada. Para reagendar, entre em contato conosco.";
        
        // Buscar mensagem personalizada do hospital ou usar padrão
        $mensagemTemplate = \App\Models\ConfiguracaoSistema::getValor(
            'sms_mensagem_cancelamento',
            $hospitalId,
            $mensagemPadrao
        );
        
        // Se a mensagem estiver vazia, usar a padrão
        if (empty(trim($mensagemTemplate))) {
            $mensagemTemplate = $mensagemPadrao;
        }

        $message = $this->substituirPlaceholders($mensagemTemplate, $consulta);

        return $this->send(
            $consulta->paciente->telefone,
            $message,
            [
                'consulta_id' => $consulta->id,
                'tipo' => 'cancelamento'
            ]
        );
    }

    /**
     * Envia SMS informando que resultado de exame está pronto
     */
    public function sendResultadoExamePronto($solicitacaoExame): array
    {
        try {
            // Garantir que os relacionamentos estejam carregados
            if (!$solicitacaoExame->relationLoaded('paciente')) {
                $solicitacaoExame->load('paciente');
            }
            if (!$solicitacaoExame->relationLoaded('exame')) {
                $solicitacaoExame->load('exame');
            }
            if (!$solicitacaoExame->relationLoaded('hospital')) {
                $solicitacaoExame->load('hospital');
            }
            
            if (!$solicitacaoExame->paciente || !$solicitacaoExame->paciente->telefone) {
                return [
                    'success' => false,
                    'message' => 'Paciente não tem telefone cadastrado'
                ];
            }

            $hospitalId = $solicitacaoExame->hospital_id ?? null;
            
            // Mensagem padrão (exame único)
            $mensagemPadrao = "Olá {nome_paciente}, os seus resultados já estão prontos para serem levantados no {hospital}.";

            // Buscar mensagem personalizada do hospital (exame único).
            // Fallback: chave antiga sms_mensagem_resultado_pronto.
            $mensagemTemplate = \App\Models\ConfiguracaoSistema::getValor(
                'sms_mensagem_resultado_pronto_individual',
                $hospitalId,
                ''
            );
            if (empty(trim($mensagemTemplate))) {
                $mensagemTemplate = \App\Models\ConfiguracaoSistema::getValor(
                    'sms_mensagem_resultado_pronto',
                    $hospitalId,
                    $mensagemPadrao
                );
            }
            if (empty(trim($mensagemTemplate))) {
                $mensagemTemplate = $mensagemPadrao;
            }

            // Substituir placeholders (se existirem)
            $message = $this->substituirPlaceholdersResultado($mensagemTemplate, $solicitacaoExame);
            $message = $this->limparMensagem($message);

            return $this->send(
                $solicitacaoExame->paciente->telefone,
                $message,
                [
                    'solicitacao_exame_id' => $solicitacaoExame->id,
                    'tipo' => 'resultado_pronto'
                ]
            );
        } catch (\Exception $e) {
            Log::error('Erro ao enviar SMS de resultado pronto: ' . $e->getMessage(), [
                'solicitacao_exame_id' => $solicitacaoExame->id ?? null,
                'trace' => $e->getTraceAsString(),
                'file' => $e->getFile(),
                'line' => $e->getLine()
            ]);
            
            return [
                'success' => false,
                'message' => 'Erro ao enviar SMS: ' . $e->getMessage(),
                'error' => $e->getMessage()
            ];
        }
    }

    /**
     * Substitui placeholders na mensagem para resultado de exame
     */
    protected function substituirPlaceholdersResultado(string $template, $solicitacaoExame): string
    {
        // Garantir que os relacionamentos estejam carregados
        if (!$solicitacaoExame->relationLoaded('paciente')) {
            $solicitacaoExame->load('paciente');
        }
        if (!$solicitacaoExame->relationLoaded('exame')) {
            $solicitacaoExame->load('exame');
        }
        if (!$solicitacaoExame->relationLoaded('hospital')) {
            $solicitacaoExame->load('hospital');
        }
        
        $nomePaciente = ($solicitacaoExame->paciente && $solicitacaoExame->paciente->nome) ? $solicitacaoExame->paciente->nome : 'Paciente';
        // Não expor nome do exame no SMS (mensagem deve ser genérica)
        $nomeExame = 'resultados';
        $nomeHospital = ($solicitacaoExame->hospital && $solicitacaoExame->hospital->nome) ? $solicitacaoExame->hospital->nome : 'hospital';

        // Compatibilidade: suportar placeholders antigos e novos (curtos)
        $placeholders = [
            '{nome_paciente}' => $nomePaciente,
            '{paciente}' => $nomePaciente,
            '{nome_exame}' => $nomeExame,
            '{exame}' => $nomeExame,
            // Em exame único, {exames} cai no mesmo valor do exame
            '{exames}' => $nomeExame,
            '{hospital}' => $nomeHospital,
        ];

        $message = $template;
        foreach ($placeholders as $placeholder => $value) {
            $message = str_replace($placeholder, $value, $message);
        }

        return $message;
    }

    /**
     * Limpa mensagem removendo espaços extras e quebras de linha
     */
    protected function limparMensagem(string $message): string
    {
        // Remover múltiplas quebras de linha
        $message = preg_replace('/\n\s*\n+/', ' ', $message);
        // Remover múltiplos espaços
        $message = preg_replace('/\s{2,}/', ' ', $message);
        // Remover espaços no início e fim
        $message = trim($message);
        
        return $message;
    }

    /**
     * Substitui placeholders na mensagem pelos valores da consulta
     */
    private function substituirPlaceholders(string $template, $consulta, bool $incluirRupe = false): string
    {
        $data = $consulta->data_consulta ? \Carbon\Carbon::parse($consulta->data_consulta)->format('d/m/Y') : 'Data não informada';
        $hora = $consulta->hora_consulta ?? 'Hora não informada';
        $medico = $consulta->medico ? $consulta->medico->nome : 'Médico não informado';
        $especialidade = $consulta->medico && $consulta->medico->especialidade ? $consulta->medico->especialidade : 'Especialidade não informada';
        $hospital = $consulta->hospital ? $consulta->hospital->nome : 'Hospital não informado';
        $nomePaciente = $consulta->paciente ? $consulta->paciente->nome : 'Paciente';
        
        // Informações do RUPE
        $numeroRupe = $consulta->numero_rupe ?? null;
        $valorRupe = $consulta->valor_rupe ?? null;
        $dataVencimentoRupe = $consulta->data_vencimento_rupe ? \Carbon\Carbon::parse($consulta->data_vencimento_rupe)->format('d/m/Y') : null;
        $infoRupe = '';
        
        if ($incluirRupe && $numeroRupe) {
            $infoRupe = " RUPE: {$numeroRupe}";
            if ($valorRupe) {
                $infoRupe .= ", Valor: " . number_format($valorRupe, 2, ',', '.') . " MT";
            }
            if ($dataVencimentoRupe) {
                $infoRupe .= ", Vencimento: {$dataVencimentoRupe}";
            }
            $infoRupe .= ". Pague para confirmar sua consulta.";
        }

        $placeholders = [
            '{nome_paciente}' => $nomePaciente,
            '{data_consulta}' => $data,
            '{hora_consulta}' => $hora,
            '{medico}' => $medico,
            '{especialidade}' => $especialidade,
            '{hospital}' => $hospital,
            '{numero_rupe}' => $numeroRupe ?? 'N/A',
            '{valor_rupe}' => $valorRupe ? number_format($valorRupe, 2, ',', '.') . ' MT' : 'N/A',
            '{data_vencimento_rupe}' => $dataVencimentoRupe ?? 'N/A',
            '{info_rupe}' => $infoRupe,
        ];

        $mensagem = str_replace(array_keys($placeholders), array_values($placeholders), $template);
        
        // Remover quebras de linha múltiplas e espaços vazios excessivos
        $mensagem = preg_replace('/\n\s*\n+/', ' ', $mensagem); // Substituir múltiplas quebras por espaço
        $mensagem = preg_replace('/\s{2,}/', ' ', $mensagem); // Substituir múltiplos espaços por um único
        $mensagem = trim($mensagem); // Remover espaços no início e fim
        
        return $mensagem;
    }
}

