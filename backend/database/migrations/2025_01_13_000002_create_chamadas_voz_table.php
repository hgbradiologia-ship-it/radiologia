<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('chamadas_voz', function (Blueprint $table) {
            $table->id();
            $table->foreignId('consulta_id')->nullable()->constrained('consultas')->onDelete('set null');
            $table->foreignId('paciente_id')->nullable()->constrained('pacientes')->onDelete('set null');
            $table->string('telefone', 20);
            $table->string('call_sid')->unique()->nullable();
            $table->enum('status', [
                'em_fila',
                'tocando',
                'em_andamento',
                'atendida',
                'ocupada',
                'falhou',
                'nao_atendida',
                'cancelada',
                'desconhecido'
            ])->default('em_fila');
            $table->timestamp('data_hora_chamada');
            $table->string('tipo', 50)->default('agendamento_consulta');
            $table->text('mensagem')->nullable();
            $table->integer('duracao_segundos')->nullable();
            $table->text('erro')->nullable();
            $table->timestamps();

            // Índices
            $table->index('consulta_id');
            $table->index('paciente_id');
            $table->index('call_sid');
            $table->index('status');
            $table->index('data_hora_chamada');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('chamadas_voz');
    }
};
