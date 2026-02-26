<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('chamadas_yeastar', function (Blueprint $table) {
            $table->id();
            $table->foreignId('paciente_id')->nullable()->constrained()->onDelete('set null');
            $table->foreignId('consulta_id')->nullable()->constrained()->onDelete('set null');
            $table->foreignId('usuario_id')->nullable()->constrained('users')->onDelete('set null');
            $table->foreignId('hospital_id')->nullable()->constrained('hospitais')->onDelete('set null');
            
            $table->string('call_id')->nullable()->unique(); // ID da chamada no Yeastar
            $table->string('from_number')->nullable(); // Número/extensão de origem
            $table->string('to_number'); // Número de destino
            $table->enum('direction', ['inbound', 'outbound'])->default('outbound');
            $table->enum('status', ['initiated', 'ringing', 'answered', 'completed', 'failed', 'busy', 'no_answer', 'cancelled'])->default('initiated');
            $table->string('tipo')->default('geral'); // cancelamento, lembrete, geral, etc.
            $table->text('observacoes')->nullable();
            
            // Timestamps da chamada
            $table->timestamp('started_at')->nullable();
            $table->timestamp('answered_at')->nullable();
            $table->timestamp('ended_at')->nullable();
            $table->integer('duration')->nullable(); // Duração em segundos
            
            // Dados adicionais da API
            $table->json('api_response')->nullable(); // Resposta completa da API
            $table->json('api_data')->nullable(); // Dados adicionais da chamada
            $table->text('error_message')->nullable();
            
            $table->timestamps();
            
            // Índices
            $table->index('call_id');
            $table->index('status');
            $table->index('tipo');
            $table->index('created_at');
            $table->index(['paciente_id', 'created_at']);
            $table->index(['consulta_id', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('chamadas_yeastar');
    }
};
