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
        Schema::create('hospital_niveis_valores', function (Blueprint $table) {
            $table->id();
            $table->string('nivel', 1)->unique()->comment('Nível do hospital: A, B, C, D, etc.');
            $table->decimal('valor_consulta', 10, 2)->default(0)->comment('Valor padrão da consulta para este nível');
            $table->decimal('valor_exame', 10, 2)->default(0)->comment('Valor padrão do exame para este nível');
            $table->string('codigo_imposto', 10)->nullable()->comment('Código de imposto padrão para este nível');
            $table->text('descricao')->nullable()->comment('Descrição do nível');
            $table->boolean('ativo')->default(true);
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('hospital_niveis_valores');
    }
};
