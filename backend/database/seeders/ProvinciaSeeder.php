<?php

namespace Database\Seeders;

use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;
use App\Models\Provincia;

class ProvinciaSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $provincias = [
            ['codigo' => 'LU', 'nome' => 'Luanda', 'ordem' => 1],
            ['codigo' => 'HU', 'nome' => 'Huambo', 'ordem' => 2],
            ['codigo' => 'BI', 'nome' => 'Bié', 'ordem' => 3],
            ['codigo' => 'BE', 'nome' => 'Benguela', 'ordem' => 4],
            ['codigo' => 'CU', 'nome' => 'Cunene', 'ordem' => 5],
            ['codigo' => 'CN', 'nome' => 'Cuando Cubango', 'ordem' => 6],
            ['codigo' => 'CC', 'nome' => 'Cuanza Norte', 'ordem' => 7],
            ['codigo' => 'CS', 'nome' => 'Cuanza Sul', 'ordem' => 8],
            ['codigo' => 'ML', 'nome' => 'Malanje', 'ordem' => 9],
            ['codigo' => 'UI', 'nome' => 'Uíge', 'ordem' => 10],
            ['codigo' => 'ZA', 'nome' => 'Zaire', 'ordem' => 11],
            ['codigo' => 'CB', 'nome' => 'Cabinda', 'ordem' => 12],
            ['codigo' => 'LN', 'nome' => 'Lunda Norte', 'ordem' => 13],
            ['codigo' => 'LS', 'nome' => 'Lunda Sul', 'ordem' => 14],
            ['codigo' => 'HG', 'nome' => 'Huíla', 'ordem' => 15],
            ['codigo' => 'NM', 'nome' => 'Namibe', 'ordem' => 16],
            ['codigo' => 'MX', 'nome' => 'Moxico', 'ordem' => 17],
            ['codigo' => 'BN', 'nome' => 'Bengo', 'ordem' => 18],
        ];

        foreach ($provincias as $provincia) {
            Provincia::updateOrCreate(
                ['codigo' => $provincia['codigo']],
                [
                    'nome' => $provincia['nome'],
                    'ativo' => true,
                    'ordem' => $provincia['ordem'],
                ]
            );
        }
    }
}
