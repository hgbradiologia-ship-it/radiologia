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
        Schema::create('atendimentos', function (Blueprint $table) {
            $table->id();
            $table->foreignId('paciente_id')->constrained('pacientes')->onDelete('cascade');
            $table->foreignId('medico_id')->nullable()->constrained('medicos')->onDelete('set null');
            $table->foreignId('enfermeiro_id')->nullable()->constrained('enfermeiros')->onDelete('set null');
            $table->foreignId('hospital_id')->constrained('hospitais')->onDelete('cascade');
            $table->foreignId('usuario_id')->nullable()->constrained('users')->onDelete('set null'); // Usuário que registrou o atendimento
            $table->date('data_atendimento');
            $table->time('hora_atendimento');
            $table->enum('tipo_atendimento', ['ambulatorial', 'emergencia', 'urgencia', 'rotina'])->default('ambulatorial');
            $table->enum('status', ['em_andamento', 'finalizado', 'cancelado'])->default('em_andamento');
            
            // Anamnese
            $table->text('queixa_principal')->nullable();
            $table->text('historia_doenca_atual')->nullable();
            $table->text('historia_patologica_pregressa')->nullable();
            $table->text('historia_familiar')->nullable();
            $table->text('historia_social')->nullable();
            $table->text('exame_fisico')->nullable();
            $table->string('pressao_arterial')->nullable();
            $table->string('frequencia_cardiaca')->nullable();
            $table->string('frequencia_respiratoria')->nullable();
            $table->string('temperatura')->nullable();
            $table->string('peso')->nullable();
            $table->string('altura')->nullable();
            $table->text('diagnostico')->nullable();
            $table->text('conduta')->nullable();
            
            // Prescrição (JSON)
            $table->text('prescricao')->nullable();
            
            // Observações gerais
            $table->text('observacoes')->nullable();
            
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('atendimentos');
    }
};
