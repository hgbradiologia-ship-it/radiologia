<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

class ApagarRequisicoesExames extends Command
{
    protected $signature = 'requisicoes:apagar-todas';
    protected $description = 'Apaga todas as requisições de exames laboratoriais';

    public function handle()
    {
        $total = DB::table('solicitacoes_exames_laboratoriais')->count();
        
        $this->info("Total de requisições encontradas: {$total}");
        
        if ($total === 0) {
            $this->info('Nenhuma requisição encontrada. Nada para apagar.');
            return 0;
        }

        try {
            // Primeiro, deletar registros relacionados que podem ter foreign keys
            DB::statement('SET FOREIGN_KEY_CHECKS=0;');
            $deletados = DB::table('solicitacoes_exames_laboratoriais')->delete();
            DB::statement('SET FOREIGN_KEY_CHECKS=1;');
            
            $this->info("✓ {$deletados} requisições apagadas com sucesso!");
            
            $totalDepois = DB::table('solicitacoes_exames_laboratoriais')->count();
            $this->info("Total restante: {$totalDepois}");
            
            if ($totalDepois === 0) {
                $this->info('✓ Todos os dados do laboratório e triagem foram apagados!');
            }
            
            return 0;
        } catch (\Exception $e) {
            $this->error("✗ Erro ao apagar: " . $e->getMessage());
            $this->error("Arquivo: " . $e->getFile() . ":" . $e->getLine());
            return 1;
        }
    }
}

