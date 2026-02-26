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
        Schema::create('triagens', function (Blueprint $table) {
            $table->id();
            $table->foreignId('paciente_id')->constrained('pacientes')->onDelete('cascade');
            $table->foreignId('usuario_id')->constrained('users')->onDelete('cascade'); // Quem fez a triagem
            $table->foreignId('hospital_id')->constrained('hospitais')->onDelete('cascade');
            $table->date('data_triagem');
            $table->time('hora_triagem');
            $table->text('queixa_principal')->nullable();
            $table->string('pressao_arterial')->nullable();
            $table->string('frequencia_cardiaca')->nullable();
            $table->string('frequencia_respiratoria')->nullable();
            $table->string('temperatura')->nullable();
            $table->string('saturacao_oxigenio')->nullable();
            $table->enum('nivel_prioridade', ['vermelho', 'laranja', 'amarelo', 'verde', 'azul'])->default('verde');
            $table->text('observacoes')->nullable();
            $table->enum('status', ['em_andamento', 'concluida'])->default('em_andamento');
            $table->enum('destino', ['ambulatorio', 'urgencia'])->nullable();
            $table->foreignId('atendimento_id')->nullable()->constrained('atendimentos')->onDelete('set null');
            $table->foreignId('consulta_id')->nullable()->constrained('consultas')->onDelete('set null');
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('triagens');
    }
};
