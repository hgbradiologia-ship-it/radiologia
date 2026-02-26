<?php

require __DIR__.'/vendor/autoload.php';

$app = require_once __DIR__.'/bootstrap/app.php';
$app->make('Illuminate\Contracts\Console\Kernel')->bootstrap();

use App\Models\User;
use Illuminate\Support\Facades\Hash;

// Criar Admin Master
$user = User::updateOrCreate(
    ['email' => 'admin_master@sitehmx.com'],
    [
        'name' => 'Administrador Master',
        'password' => Hash::make('password'),
        'role' => 'admin_master',
        'hospital_id' => null,
    ]
);

echo "✅ Admin Master criado/atualizado:\n";
echo "   Email: {$user->email}\n";
echo "   Senha: password\n";
echo "   Role: {$user->role}\n";

// Listar todos os usuários
echo "\n📋 Usuários no banco:\n";
$users = User::all(['email', 'role', 'name']);
foreach ($users as $u) {
    echo "   - {$u->email} ({$u->role}) - {$u->name}\n";
}
