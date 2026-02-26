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
        Schema::table('codigos_verificacao_nif', function (Blueprint $table) {
            // Alterar tamanho do campo nif de 9 para 14 caracteres
            $table->string('nif', 14)->change();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('codigos_verificacao_nif', function (Blueprint $table) {
            // Reverter para 9 caracteres
            $table->string('nif', 9)->change();
        });
    }
};
