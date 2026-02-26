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
        Schema::create('atendimento_historico', function (Blueprint $table) {
            $table->id();
            $table->foreignId('atendimento_id')->constrained('atendimentos')->onDelete('cascade');
            $table->foreignId('usuario_id')->constrained('users')->onDelete('cascade'); // Quem fez a ação
            $table->foreignId('medico_id')->nullable()->constrained('medicos')->onDelete('set null'); // Médico que fez a ação (se aplicável)
            $table->foreignId('enfermeiro_id')->nullable()->constrained('enfermeiros')->onDelete('set null'); // Enfermeiro que fez a ação (se aplicável)
            $table->enum('acao', ['criado', 'anamnese_atualizada', 'prescricao_criada', 'prescricao_atualizada', 'exame_solicitado', 'exame_atualizado', 'finalizado', 'cancelado'])->default('criado');
            $table->text('descricao')->nullable(); // Descrição da ação
            $table->json('dados_anteriores')->nullable(); // Dados antes da alteração (para auditoria)
            $table->json('dados_novos')->nullable(); // Dados após a alteração
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('atendimento_historico');
    }
};
