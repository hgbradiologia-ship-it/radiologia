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
        Schema::create('idade_pagamento_intervals', function (Blueprint $table) {
            $table->id();
            $table->integer('idade_minima')->nullable(); // null = sem limite mínimo
            $table->integer('idade_maxima')->nullable(); // null = sem limite máximo
            $table->unsignedBigInteger('hospital_id')->nullable(); // null = configuração global
            $table->integer('ordem')->default(0); // Para ordenar os intervalos
            $table->boolean('ativo')->default(true);
            $table->timestamps();

            $table->foreign('hospital_id')->references('id')->on('hospitais')->onDelete('cascade');
            $table->index(['hospital_id', 'ativo']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('idade_pagamento_intervals');
    }
};

