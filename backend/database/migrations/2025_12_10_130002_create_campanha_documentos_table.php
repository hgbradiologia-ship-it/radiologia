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
        Schema::create('campanha_documentos', function (Blueprint $table) {
            $table->id();
            $table->foreignId('campanha_id')->constrained('campanhas')->onDelete('cascade');
            $table->string('nome'); // Nome do arquivo original
            $table->string('arquivo'); // Caminho do arquivo no storage
            $table->string('tipo')->nullable(); // Tipo do arquivo (pdf, imagem, etc)
            $table->integer('tamanho')->nullable(); // Tamanho em bytes
            $table->text('descricao')->nullable(); // Descrição opcional do documento
            $table->foreignId('anexado_por')->constrained('users')->onDelete('cascade');
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('campanha_documentos');
    }
};

