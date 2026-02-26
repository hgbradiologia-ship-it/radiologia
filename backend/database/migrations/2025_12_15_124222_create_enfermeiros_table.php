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
        Schema::create('enfermeiros', function (Blueprint $table) {
            $table->id();
            $table->string('nome');
            $table->string('registro')->unique(); // Registro profissional do enfermeiro
            $table->string('especialidade')->nullable(); // Ex: Enfermagem Geral, Enfermagem Obstétrica, etc.
            $table->string('email')->nullable();
            $table->string('telefone')->nullable();
            $table->foreignId('hospital_id')->constrained('hospitais')->onDelete('cascade');
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('enfermeiros');
    }
};
