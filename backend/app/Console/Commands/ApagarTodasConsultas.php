<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use App\Models\Consulta;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

class ApagarTodasConsultas extends Command
{
    /**
     * The name and signature of the console command.
     *
     * @var string
     */
    protected $signature = 'consultas:apagar-todas {--confirmar : Confirma a exclusão sem pedir confirmação}';

    /**
     * The console command description.
     *
     * @var string
     */
    protected $description = 'Apaga todas as consultas do banco de dados';

    /**
     * Execute the console command.
     */
    public function handle()
    {
        $total = Consulta::count();
        
        if ($total === 0) {
            $this->info('Não há consultas para apagar.');
            return 0;
        }

        $this->warn("⚠️  ATENÇÃO: Esta ação irá apagar TODAS as {$total} consultas do banco de dados!");
        $this->warn('Esta ação NÃO pode ser desfeita!');
        $this->newLine();

        // Verificar relacionamentos que serão afetados
        $this->info('Verificando relacionamentos...');
        
        $solicitacoesExames = DB::table('solicitacoes_exames_laboratoriais')
            ->whereNotNull('consulta_id')
            ->count();
        
        $triagens = DB::table('triagens')
            ->whereNotNull('consulta_id')
            ->count();
        
        $campanhasVinculadas = DB::table('campanha_consulta')
            ->count();

        if ($solicitacoesExames > 0 || $triagens > 0 || $campanhasVinculadas > 0) {
            $this->warn('Relacionamentos que serão afetados:');
            if ($solicitacoesExames > 0) {
                $this->line("  - {$solicitacoesExames} solicitações de exames");
            }
            if ($triagens > 0) {
                $this->line("  - {$triagens} triagens");
            }
            if ($campanhasVinculadas > 0) {
                $this->line("  - {$campanhasVinculadas} vínculos com campanhas");
            }
            $this->newLine();
        }

        // Pedir confirmação
        if (!$this->option('confirmar')) {
            if (!$this->confirm('Tem certeza que deseja apagar TODAS as consultas?')) {
                $this->info('Operação cancelada.');
                return 0;
            }
        }

        try {
            DB::beginTransaction();

            // Apagar relacionamentos primeiro
            $this->info('Apagando relacionamentos...');
            
            if ($solicitacoesExames > 0) {
                DB::table('solicitacoes_exames_laboratoriais')
                    ->whereNotNull('consulta_id')
                    ->update(['consulta_id' => null]);
                $this->line("  ✓ {$solicitacoesExames} solicitações de exames desvinculadas");
            }
            
            if ($triagens > 0) {
                DB::table('triagens')
                    ->whereNotNull('consulta_id')
                    ->delete();
                $this->line("  ✓ {$triagens} triagens apagadas");
            }
            
            if ($campanhasVinculadas > 0) {
                DB::table('campanha_consulta')->delete();
                $this->line("  ✓ {$campanhasVinculadas} vínculos com campanhas removidos");
            }

            // Apagar todas as consultas
            $this->info("Apagando {$total} consultas...");
            $deleted = Consulta::query()->delete();
            
            DB::commit();

            $this->newLine();
            $this->info("✅ {$deleted} consultas apagadas com sucesso!");
            
            Log::info("Todas as consultas foram apagadas via comando artisan", [
                'total' => $deleted,
                'usuario' => auth()->id() ?? 'sistema',
            ]);

            return 0;
        } catch (\Exception $e) {
            DB::rollBack();
            
            $this->error('Erro ao apagar consultas: ' . $e->getMessage());
            Log::error('Erro ao apagar todas as consultas', [
                'erro' => $e->getMessage(),
                'trace' => $e->getTraceAsString(),
            ]);

            return 1;
        }
    }
}
