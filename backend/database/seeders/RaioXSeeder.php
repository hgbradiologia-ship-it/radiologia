<?php

namespace Database\Seeders;

use App\Models\User;
use App\Models\Hospital;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

/**
 * Seeder mínimo para o sistema Raio-X.
 * Cria admin_master e um hospital com admin.
 * Use: php artisan db:seed --class=RaioXSeeder
 */
class RaioXSeeder extends Seeder
{
    public function run(): void
    {
        $hospital = Hospital::firstOrCreate(
            ['nome' => 'Hospital Exemplo'],
            [
                'endereco' => null,
                'telefone' => null,
                'email' => null,
                'tipo' => 'municipal',
                'nivel' => 'A',
                'ativo' => true,
            ]
        );

        User::updateOrCreate(
            ['email' => 'admin@raio-x.local'],
            [
                'name' => 'Administrador',
                'password' => Hash::make('password'),
                'role' => 'admin_master',
                'hospital_id' => null,
            ]
        );

        User::updateOrCreate(
            ['email' => 'admin.hospital@raio-x.local'],
            [
                'name' => 'Admin Hospital',
                'password' => Hash::make('password'),
                'role' => 'admin',
                'hospital_id' => $hospital->id,
            ]
        );
    }
}
