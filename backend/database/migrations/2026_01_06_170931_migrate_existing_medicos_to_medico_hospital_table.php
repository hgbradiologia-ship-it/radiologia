<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        // Migrar médicos existentes para a tabela pivot medico_hospital
        // Cada médico existente será associado ao seu hospital_id atual
        DB::statement('
            INSERT INTO medico_hospital (medico_id, hospital_id, ativo, principal, created_at, updated_at)
            SELECT 
                id as medico_id,
                hospital_id,
                true as ativo,
                true as principal,
                NOW() as created_at,
                NOW() as updated_at
            FROM medicos
            WHERE hospital_id IS NOT NULL
            AND NOT EXISTS (
                SELECT 1 FROM medico_hospital mh 
                WHERE mh.medico_id = medicos.id 
                AND mh.hospital_id = medicos.hospital_id
            )
        ');
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        // Remover apenas registros marcados como principais (migração)
        DB::table('medico_hospital')
            ->where('principal', true)
            ->where('created_at', '>=', DB::raw('DATE_SUB(NOW(), INTERVAL 1 DAY)'))
            ->delete();
    }
};
