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
        Schema::table('configuracoes_sistema', function (Blueprint $table) {
            // Remover a constraint única antiga apenas na coluna 'chave'
            // A constraint composta ['chave', 'hospital_id'] já existe e é suficiente
            $table->dropUnique(['chave']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('configuracoes_sistema', function (Blueprint $table) {
            // Restaurar a constraint única antiga (se necessário)
            $table->unique('chave');
        });
    }
};
