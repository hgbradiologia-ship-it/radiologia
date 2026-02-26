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
        Schema::create('campanha_compartilhamentos', function (Blueprint $table) {
            $table->id();
            $table->foreignId('campanha_id')->constrained('campanhas')->onDelete('cascade');
            $table->foreignId('hospital_id')->constrained('hospitais')->onDelete('cascade');
            $table->enum('permissao', ['visual', 'editar'])->default('visual'); // Permissão: apenas visualizar ou pode editar
            $table->foreignId('compartilhado_por')->constrained('users')->onDelete('cascade');
            $table->timestamps();
            
            // Evitar duplicatas
            $table->unique(['campanha_id', 'hospital_id']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('campanha_compartilhamentos');
    }
};

