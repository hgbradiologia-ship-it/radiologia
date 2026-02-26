<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use App\Services\SmsService;

class TestSmsCommand extends Command
{
    /**
     * The name and signature of the console command.
     *
     * @var string
     */
    protected $signature = 'sms:test {phone} {message?}';

    /**
     * The console command description.
     *
     * @var string
     */
    protected $description = 'Testa o envio de SMS via TelcoSMS';

    /**
     * Execute the console command.
     */
    public function handle()
    {
        $phone = $this->argument('phone');
        $message = $this->argument('message') ?? 'Teste de SMS do sistema HMX';

        $this->info('Testando envio de SMS...');
        $this->info("Número: {$phone}");
        $this->info("Mensagem: {$message}");
        $this->newLine();

        // Verificar se SMS está habilitado
        if (!config('sms.enabled', false)) {
            $this->error('SMS está desabilitado! Configure SMS_ENABLED=true no .env');
            return 1;
        }

        // Verificar se API key está configurada
        if (!config('sms.api_key')) {
            $this->error('API Key não configurada! Configure SMS_API_KEY no .env');
            return 1;
        }

        $this->info('Provedor: ' . config('sms.provider', 'telcosms'));
        $this->info('API Key: ' . substr(config('sms.api_key'), 0, 10) . '...');
        $this->newLine();

        try {
            $smsService = app(SmsService::class);
            $result = $smsService->send($phone, $message, ['tipo' => 'teste']);

            if ($result['success']) {
                $this->info('✅ SMS enviado com sucesso!');
                $this->info('Resposta: ' . json_encode($result, JSON_PRETTY_PRINT));
                return 0;
            } else {
                $this->error('❌ Falha ao enviar SMS');
                $this->error('Erro: ' . ($result['error'] ?? 'Erro desconhecido'));
                return 1;
            }
        } catch (\Exception $e) {
            $this->error('❌ Erro ao enviar SMS: ' . $e->getMessage());
            return 1;
        }
    }
}
