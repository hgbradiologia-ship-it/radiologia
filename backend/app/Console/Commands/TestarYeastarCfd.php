<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use App\Services\YeastarService;
use Illuminate\Support\Facades\Log;

class TestarYeastarCfd extends Command
{
    /**
     * The name and signature of the console command.
     *
     * @var string
     */
    protected $signature = 'yeastar:teste 
                            {numero : Número de telefone para testar (ex: 921203370)}
                            {--mensagem= : Mensagem personalizada (opcional)}
                            {--tipo=lembrete : Tipo de chamada (lembrete, confirmacao, cancelamento)}';

    /**
     * The console command description.
     *
     * @var string
     */
    protected $description = 'Testar a solução de manipulação de CFD no backend (upload de áudio + play_prompt)';

    /**
     * Execute the console command.
     */
    public function handle()
    {
        $numero = $this->argument('numero');
        $mensagem = $this->option('mensagem') ?? 'Olá Pedro, a sua consulta foi agendada para dia 13. A Nuelcia está grávida.';
        $tipo = $this->option('tipo');

        $this->info("🧪 Testando manipulação de CFD no backend...");
        $this->newLine();
        
        $this->info("📋 Parâmetros:");
        $this->line("   Número: {$numero}");
        $this->line("   Mensagem: " . substr($mensagem, 0, 80) . "...");
        $this->line("   Tipo: {$tipo}");
        $this->newLine();

        try {
            $yeastarService = new YeastarService();

            $this->info("🔄 Iniciando teste...");
            $this->line("   1. Gerando áudio via Google TTS...");
            $this->line("   2. Fazendo upload para Custom Prompt...");
            $this->line("   3. Fazendo chamada com play_prompt...");
            $this->newLine();

            $result = $yeastarService->fazerChamada(
                $numero,
                null, // pacienteId
                null, // consultaId
                null, // usuarioId
                null, // hospitalId
                $tipo,
                null, // observacoes
                null, // mensagemAudio
                $mensagem // mensagemTexto
            );

            $this->newLine();
            
            if ($result['success'] ?? false) {
                $this->info("✅ Teste executado com sucesso!");
                $this->newLine();
                
                $this->info("📊 Resultado:");
                $this->line("   Método usado: " . ($result['method'] ?? 'desconhecido'));
                $this->line("   Call ID: " . ($result['call_id'] ?? 'N/A'));
                
                if (isset($result['prompt_name'])) {
                    $this->line("   Prompt criado: " . $result['prompt_name']);
                }
                
                $this->newLine();
                $this->info("📞 Verifique se:");
                $this->line("   ✓ O telefone {$numero} tocou");
                $this->line("   ✓ O áudio foi reproduzido quando atender");
                $this->line("   ✓ A mensagem foi clara e completa");
                
            } else {
                $this->error("❌ Teste falhou!");
                $this->newLine();
                
                $this->error("Erro: " . ($result['error'] ?? 'Erro desconhecido'));
                
                if (isset($result['errcode'])) {
                    $this->line("Código de erro: " . $result['errcode']);
                }
                
                $this->newLine();
                $this->warn("💡 Dicas:");
                $this->line("   • Verifique as credenciais do Yeastar no .env");
                $this->line("   • Verifique os logs: tail -f storage/logs/laravel.log | grep Yeastar");
                $this->line("   • Verifique se o número está correto");
            }

            $this->newLine();
            $this->info("📝 Logs detalhados disponíveis em: storage/logs/laravel.log");
            
            return $result['success'] ? 0 : 1;

        } catch (\Exception $e) {
            $this->error("❌ Exceção durante o teste:");
            $this->error($e->getMessage());
            $this->newLine();
            $this->line("Stack trace:");
            $this->line($e->getTraceAsString());
            
            return 1;
        }
    }
}
