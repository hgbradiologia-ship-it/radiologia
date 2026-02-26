<?php

require __DIR__ . '/vendor/autoload.php';

$app = require_once __DIR__ . '/bootstrap/app.php';
$kernel = $app->make(Illuminate\Contracts\Console\Kernel::class);
$kernel->bootstrap();

use Database\Seeders\SolicitacoesExamesSeeder;

$seeder = new SolicitacoesExamesSeeder();
$seeder->run();

echo "Seeder executado com sucesso!\n";

