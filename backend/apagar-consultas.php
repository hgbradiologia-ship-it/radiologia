<?php

/**
 * Script para apagar todas as consultas
 * 
 * USO:
 * php apagar-consultas.php
 * 
 * OU via Artisan:
 * php artisan consultas:apagar-todas
 */

require __DIR__.'/vendor/autoload.php';

$app = require_once __DIR__.'/bootstrap/app.php';
$kernel = $app->make(Illuminate\Contracts\Console\Kernel::class);
$kernel->bootstrap();

use App\Models\Consulta;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

echo "=== Apagar Todas as Consultas ===\n\n";

$total = Consulta::count();

if ($total === 0) {
    echo "Não há consultas para apagar.\n";
    exit(0);
}

echo "⚠️  ATENÇÃO: Esta ação irá apagar TODAS as {$total} consultas do banco de dados!\n";
echo "Esta ação NÃO pode ser desfeita!\n\n";

// Verificar relacionamentos
echo "Verificando relacionamentos...\n";

$solicitacoesExames = DB::table('solicitacoes_exames_laboratoriais')
    ->whereNotNull('consulta_id')
    ->count();

$triagens = DB::table('triagens')
    ->whereNotNull('consulta_id')
    ->count();

$campanhasVinculadas = DB::table('campanha_consulta')
    ->count();

if ($solicitacoesExames > 0 || $triagens > 0 || $campanhasVinculadas > 0) {
    echo "Relacionamentos que serão afetados:\n";
    if ($solicitacoesExames > 0) {
        echo "  - {$solicitacoesExames} solicitações de exames\n";
    }
    if ($triagens > 0) {
        echo "  - {$triagens} triagens\n";
    }
    if ($campanhasVinculadas > 0) {
        echo "  - {$campanhasVinculadas} vínculos com campanhas\n";
    }
    echo "\n";
}

// Pedir confirmação
echo "Tem certeza que deseja apagar TODAS as consultas? (digite 'SIM' para confirmar): ";
$handle = fopen("php://stdin", "r");
$line = trim(fgets($handle));
fclose($handle);

if ($line !== 'SIM') {
    echo "Operação cancelada.\n";
    exit(0);
}

try {
    DB::beginTransaction();

    // Apagar relacionamentos primeiro
    echo "Apagando relacionamentos...\n";
    
    if ($solicitacoesExames > 0) {
        DB::table('solicitacoes_exames_laboratoriais')
            ->whereNotNull('consulta_id')
            ->update(['consulta_id' => null]);
        echo "  ✓ {$solicitacoesExames} solicitações de exames desvinculadas\n";
    }
    
    if ($triagens > 0) {
        DB::table('triagens')
            ->whereNotNull('consulta_id')
            ->delete();
        echo "  ✓ {$triagens} triagens apagadas\n";
    }
    
    if ($campanhasVinculadas > 0) {
        DB::table('campanha_consulta')->delete();
        echo "  ✓ {$campanhasVinculadas} vínculos com campanhas removidos\n";
    }

    // Apagar todas as consultas
    echo "Apagando {$total} consultas...\n";
    $deleted = Consulta::query()->delete();
    
    DB::commit();

    echo "\n✅ {$deleted} consultas apagadas com sucesso!\n";
    
    Log::info("Todas as consultas foram apagadas via script", [
        'total' => $deleted,
    ]);

} catch (\Exception $e) {
    DB::rollBack();
    
    echo "❌ Erro ao apagar consultas: " . $e->getMessage() . "\n";
    Log::error('Erro ao apagar todas as consultas', [
        'erro' => $e->getMessage(),
        'trace' => $e->getTraceAsString(),
    ]);
    
    exit(1);
}
