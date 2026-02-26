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
        Schema::table('campanha_consulta', function (Blueprint $table) {
            // Remover a foreign key primeiro
            $table->dropForeign(['vinculado_por']);
            
            // Tornar o campo nullable
            $table->foreignId('vinculado_por')->nullable()->change();
            
            // Recriar a foreign key com nullable
            $table->foreign('vinculado_por')->references('id')->on('users')->onDelete('set null');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('campanha_consulta', function (Blueprint $table) {
            // Remover a foreign key
            $table->dropForeign(['vinculado_por']);
            
            // Tornar o campo obrigatório novamente
            $table->foreignId('vinculado_por')->nullable(false)->change();
            
            // Recriar a foreign key sem nullable
            $table->foreign('vinculado_por')->references('id')->on('users')->onDelete('cascade');
        });
    }
};
