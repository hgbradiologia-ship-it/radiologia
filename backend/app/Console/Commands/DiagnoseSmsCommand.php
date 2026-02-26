<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use App\Services\SmsService;
use App\Models\SmsLog;
use Illuminate\Support\Facades\DB;

class DiagnoseSmsCommand extends Command
{
    protected $signature = 'sms:diagnose';
    protected $description = 'Diagnostica problemas com o serviço de SMS';

    public function handle()
    {
        $this->info('🔍 Diagnóstico do Serviço de SMS');
        $this->newLine();

        // 1. Verificar configuração
        $this->info('1️⃣ Verificando configuração...');
        $enabled = config('sms.enabled', false);
        $provider = config('sms.provider', 'telcosms');
        $apiKey = config('sms.api_key');
        $apiUrl = config('sms.api_url', 'https://www.telcosms.co.ao');

        if ($enabled) {
            $this->info('   ✅ SMS está habilitado');
        } else {
            $this->error('   ❌ SMS está DESABILITADO');
            $this->warn('   Configure SMS_ENABLED=true no .env');
        }

        $this->info("   Provedor: {$provider}");
        
        if ($apiKey) {
            $this->info('   ✅ API Key configurada: ' . substr($apiKey, 0, 10) . '...');
        } else {
            $this->error('   ❌ API Key NÃO configurada');
            $this->warn('   Configure SMS_API_KEY no .env');
        }

        $this->info("   URL da API: {$apiUrl}");
        $this->newLine();

        // 2. Verificar logs recentes
        $this->info('2️⃣ Verificando logs recentes...');
        try {
            $recentLogs = SmsLog::orderBy('created_at', 'desc')
                ->limit(10)
                ->get();

            if ($recentLogs->isEmpty()) {
                $this->warn('   Nenhum log de SMS encontrado');
            } else {
                $this->info("   Encontrados {$recentLogs->count()} logs recentes:");
                foreach ($recentLogs as $log) {
                    $status = $log->success ? '✅' : '❌';
                    $date = $log->created_at->format('d/m/Y H:i:s');
                    $this->line("   {$status} {$date} - {$log->to} - " . ($log->success ? 'Sucesso' : ($log->error ?? 'Erro desconhecido')));
                }
            }
        } catch (\Exception $e) {
            $this->error('   Erro ao buscar logs: ' . $e->getMessage());
        }
        $this->newLine();

        // 3. Estatísticas
        $this->info('3️⃣ Estatísticas dos últimos 7 dias...');
        try {
            $stats = SmsLog::where('created_at', '>=', now()->subDays(7))
                ->select(
                    DB::raw('COUNT(*) as total'),
                    DB::raw('SUM(CASE WHEN success = 1 THEN 1 ELSE 0 END) as sucesso'),
                    DB::raw('SUM(CASE WHEN success = 0 THEN 1 ELSE 0 END) as falhas')
                )
                ->first();

            if ($stats && $stats->total > 0) {
                $this->info("   Total de tentativas: {$stats->total}");
                $this->info("   ✅ Sucessos: {$stats->sucesso}");
                $this->error("   ❌ Falhas: {$stats->falhas}");
                $percentual = ($stats->sucesso / $stats->total) * 100;
                $this->info("   Taxa de sucesso: " . number_format($percentual, 2) . "%");
            } else {
                $this->warn('   Nenhuma tentativa de SMS nos últimos 7 dias');
            }
        } catch (\Exception $e) {
            $this->error('   Erro ao calcular estatísticas: ' . $e->getMessage());
        }
        $this->newLine();

        // 4. Teste de conectividade
        $this->info('4️⃣ Testando conectividade com a API...');
        if ($enabled && $apiKey) {
            try {
                $response = \Illuminate\Support\Facades\Http::timeout(10)
                    ->get($apiUrl);
                
                if ($response->successful()) {
                    $this->info('   ✅ API está acessível');
                } else {
                    $this->error('   ❌ API retornou erro: ' . $response->status());
                }
            } catch (\Exception $e) {
                $this->error('   ❌ Erro ao conectar com a API: ' . $e->getMessage());
            }
        } else {
            $this->warn('   ⏭️  Pulando teste (SMS desabilitado ou API Key não configurada)');
        }
        $this->newLine();

        // 5. Recomendações
        $this->info('5️⃣ Recomendações:');
        if (!$enabled) {
            $this->warn('   • Configure SMS_ENABLED=true no arquivo .env');
        }
        if (!$apiKey) {
            $this->warn('   • Configure SMS_API_KEY no arquivo .env');
        }
        if ($enabled && $apiKey) {
            $this->info('   • Para testar o envio, execute: php artisan sms:test {telefone}');
            $this->info('   • Verifique os logs em: storage/logs/laravel.log');
        }

        return 0;
    }
}

