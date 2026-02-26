<?php

define('LARAVEL_START', microtime(true));

require __DIR__.'/vendor/autoload.php';

$app = require_once __DIR__.'/bootstrap/app.php';

$kernel = $app->make(Illuminate\Contracts\Console\Kernel::class);
$kernel->bootstrap();

use Illuminate\Support\Facades\DB;

try {
    $count = DB::table('vagas_extras')->count();
    DB::table('vagas_extras')->truncate();
    echo "✓ Tabela vagas_extras limpa com sucesso!\n";
    echo "Total de registros removidos: {$count}\n";
} catch (\Exception $e) {
    echo "✗ Erro ao limpar tabela: " . $e->getMessage() . "\n";
    echo "Stack trace: " . $e->getTraceAsString() . "\n";
    exit(1);
}

