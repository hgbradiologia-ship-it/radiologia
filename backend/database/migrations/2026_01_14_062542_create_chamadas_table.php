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
        Schema::create('chamadas', function (Blueprint $table) {
            $table->id();
            
            // Relacionamentos
            $table->foreignId('paciente_id')->nullable()->constrained('pacientes')->onDelete('set null');
            $table->foreignId('consulta_id')->nullable()->constrained('consultas')->onDelete('set null');
            $table->foreignId('usuario_id')->nullable()->constrained('users')->onDelete('set null');
            $table->foreignId('hospital_id')->nullable()->constrained('hospitais')->onDelete('set null');
            
            // Dados da chamada Twilio
            $table->string('call_sid')->unique()->nullable();
            $table->string('from_number', 20);
            $table->string('to_number', 20);
            $table->enum('direction', ['inbound', 'outbound']);
            $table->string('status', 50)->default('initiated'); // initiated, ringing, in-progress, completed, failed, busy, no-answer, canceled
            $table->integer('duration_seconds')->nullable();
            
            // Gravação
            $table->text('recording_url')->nullable();
            $table->string('recording_sid')->nullable();
            $table->integer('recording_duration')->nullable();
            
            // Metadados
            $table->string('tipo', 50)->default('geral'); // agendamento, lembrete, atendimento, geral
            $table->text('observacoes')->nullable();
            $table->string('resultado', 100)->nullable(); // atendida, não_atendida, ocupada, cancelada, etc.
            
            // Timestamps da chamada
            $table->timestamp('started_at')->nullable();
            $table->timestamp('answered_at')->nullable();
            $table->timestamp('ended_at')->nullable();
            
            $table->timestamps();
            
            // Índices
            $table->index('paciente_id');
            $table->index('consulta_id');
            $table->index('usuario_id');
            $table->index('hospital_id');
            $table->index('status');
            $table->index('direction');
            $table->index('created_at');
            $table->index(['hospital_id', 'created_at']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('chamadas');
    }
};
