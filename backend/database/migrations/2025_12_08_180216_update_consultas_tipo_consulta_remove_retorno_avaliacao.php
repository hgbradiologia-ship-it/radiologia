<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        // Atualizar consultas com tipo "Retorno" para "Consulta de Especialidade"
        \DB::table('consultas')
            ->where('tipo_consulta', 'Retorno')
            ->update(['tipo_consulta' => 'Consulta de Especialidade']);
        
        // Atualizar consultas com tipo "Avaliação" para "Consulta de Especialidade"
        \DB::table('consultas')
            ->where('tipo_consulta', 'Avaliação')
            ->update(['tipo_consulta' => 'Consulta de Especialidade']);
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        // Não há como reverter com precisão, pois não sabemos qual era o tipo original
        // Mas podemos deixar vazio ou criar uma lógica de reversão se necessário
    }
};
