<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('vagas_extras', function (Blueprint $table) {
            $table->id();
            $table->foreignId('hospital_id')->nullable()->constrained('hospitais')->onDelete('cascade');
            $table->string('especialidade')->nullable(); // Nome da especialidade
            $table->foreignId('medico_id')->nullable()->constrained('medicos')->onDelete('cascade');
            $table->date('data');
            $table->integer('quantidade'); // Número de vagas extras a adicionar
            $table->text('observacoes')->nullable(); // Motivo da adição de vagas
            $table->foreignId('criado_por')->nullable()->constrained('users')->onDelete('set null');
            $table->timestamps();

            // Índices para melhor performance
            $table->index(['hospital_id', 'data']);
            $table->index(['especialidade', 'data']);
            $table->index(['medico_id', 'data']);
            $table->index('data');
            
            // Uma vaga extra por especialidade por data por hospital (evitar duplicatas)
            // Note: Não podemos usar unique constraint direto porque especialidade e medico_id podem ser null
            // A lógica de unicidade será tratada na aplicação
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('vagas_extras');
    }
};

