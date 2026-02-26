<?php

namespace Database\Seeders;

use App\Models\User;
use App\Models\Hospital;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        // Primeiro criar hospitais e especialidades se necessário
        $this->call([
            ProvinciaSeeder::class,
            HospitalCentralSeeder::class,
            EspecialidadeSeeder::class,
            MedicamentoSeeder::class,
            ExameSeeder::class,
            ServicoSeeder::class,
        ]);

        // Criar Admin Master (não precisa de hospital)
        User::updateOrCreate(
            ['email' => 'admin_master@sitehmx.com'],
            [
                'name' => 'Administrador Master',
                'password' => Hash::make('password'),
                'role' => 'admin_master',
                'hospital_id' => null,
            ]
        );

        // Buscar ou criar hospital central para admin
        $hospitalCentral = Hospital::where('tipo', 'central')->where('ativo', true)->first();
        if (!$hospitalCentral) {
            $hospitalCentral = Hospital::where('tipo', 'central')->first();
        }
        
        // Buscar ou criar hospital municipal para gestor
        $hospitalMunicipal = Hospital::where('tipo', 'municipal')->where('ativo', true)->first();
        if (!$hospitalMunicipal) {
            $hospitalMunicipal = Hospital::where('tipo', 'municipal')->first();
        }

        // Usar updateOrCreate para evitar erro se usuário já existe
        if ($hospitalCentral) {
        User::updateOrCreate(
            ['email' => 'admin@sitehmx.com'],
            [
                'name' => 'Administrador',
                'password' => Hash::make('password'),
                'role' => 'admin',
                    'hospital_id' => $hospitalCentral->id,
            ]
        );
        }

        if ($hospitalMunicipal) {
        User::updateOrCreate(
            ['email' => 'gestor@sitehmx.com'],
            [
                'name' => 'Gestor',
                'password' => Hash::make('password'),
                'role' => 'gestor',
                    'hospital_id' => $hospitalMunicipal->id,
                ]
            );
        }
    }
}

