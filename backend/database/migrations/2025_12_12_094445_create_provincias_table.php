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
        Schema::create('provincias', function (Blueprint $table) {
            $table->id();
            $table->string('codigo', 2)->unique()->comment('Código de 2 letras da província (ex: LU, HU)');
            $table->string('nome')->unique()->comment('Nome completo da província');
            $table->boolean('ativo')->default(true);
            $table->integer('ordem')->default(0)->comment('Ordem de exibição');
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('provincias');
    }
};
