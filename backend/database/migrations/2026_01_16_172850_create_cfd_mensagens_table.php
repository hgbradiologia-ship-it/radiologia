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
        Schema::create('cfd_mensagens', function (Blueprint $table) {
            $table->id();
            $table->string('numero', 20)->index(); // Número de telefone (normalizado)
            $table->text('mensagem'); // Mensagem formatada completa
            $table->string('tipo', 50)->default('lembrete'); // lembrete, confirmacao, cancelamento
            $table->unsignedBigInteger('consulta_id')->nullable(); // ID da consulta (se houver)
            $table->string('call_id', 100)->nullable(); // ID da chamada do Yeastar
            $table->timestamp('usado_em')->nullable(); // Quando foi usado (para limpeza)
            $table->timestamps();
            
            // Índices para busca rápida
            $table->index(['numero', 'tipo']);
            $table->index('usado_em');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('cfd_mensagens');
    }
};
