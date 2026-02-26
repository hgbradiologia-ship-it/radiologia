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
        // Verificar se há consultas duplicadas e manter apenas a mais recente
        $duplicadas = DB::select('SELECT consulta_id, COUNT(*) as total FROM campanha_consulta GROUP BY consulta_id HAVING total > 1');
        
        foreach ($duplicadas as $dup) {
            // Manter apenas o vínculo mais recente, remover os outros
            $vinculos = DB::table('campanha_consulta')
                ->where('consulta_id', $dup->consulta_id)
                ->orderBy('created_at', 'desc')
                ->get();
            
            // Remover todos exceto o primeiro (mais recente)
            if ($vinculos->count() > 1) {
                $idsParaRemover = $vinculos->skip(1)->pluck('id')->toArray();
                DB::table('campanha_consulta')->whereIn('id', $idsParaRemover)->delete();
            }
        }
        
        Schema::table('campanha_consulta', function (Blueprint $table) {
            // Adicionar constraint única para garantir que uma consulta só pode estar em uma campanha
            // Usar raw SQL para verificar se o índice já existe antes de criar
            $indexExists = DB::select("SHOW INDEX FROM campanha_consulta WHERE Key_name = 'campanha_consulta_consulta_id_unique'");
            if (empty($indexExists)) {
                DB::statement('ALTER TABLE campanha_consulta ADD UNIQUE KEY campanha_consulta_consulta_id_unique (consulta_id)');
            }
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('campanha_consulta', function (Blueprint $table) {
            // Reverter para o índice único original
            $table->dropUnique('campanha_consulta_consulta_id_unique');
            $table->unique(['campanha_id', 'consulta_id']);
        });
    }
};

