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
        Schema::create('audit_logs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('usuario_id')->nullable()->constrained('users')->onDelete('set null');
            $table->string('ip_address', 45)->nullable();
            $table->text('user_agent')->nullable();
            
            // Tipo de entidade afetada
            $table->string('auditable_type')->nullable(); // Ex: 'App\Models\Consulta', 'App\Models\Paciente'
            $table->unsignedBigInteger('auditable_id')->nullable(); // ID da entidade
            
            // Informações da ação
            $table->string('event'); // created, updated, deleted, viewed, etc.
            $table->string('model'); // Nome do modelo (ex: 'Consulta', 'Paciente')
            $table->string('action'); // Ação descritiva (ex: 'Consulta criada', 'Paciente atualizado')
            
            // Dados da auditoria
            $table->json('old_values')->nullable(); // Valores antes da alteração
            $table->json('new_values')->nullable(); // Valores após a alteração
            $table->json('changes')->nullable(); // Apenas os campos que mudaram
            
            // Contexto adicional
            $table->string('url')->nullable(); // URL da requisição
            $table->string('method')->nullable(); // Método HTTP (GET, POST, PUT, DELETE)
            $table->json('request_data')->nullable(); // Dados da requisição (sanitizado)
            
            // Informações do hospital (para filtragem)
            $table->foreignId('hospital_id')->nullable()->constrained('hospitais')->onDelete('set null');
            
            // Status e observações
            $table->enum('status', ['success', 'error', 'warning'])->default('success');
            $table->text('description')->nullable(); // Descrição detalhada
            $table->text('error_message')->nullable(); // Mensagem de erro se houver
            
            $table->timestamps();
            
            // Índices para performance
            $table->index(['usuario_id', 'created_at']);
            $table->index(['auditable_type', 'auditable_id']);
            $table->index(['model', 'event']);
            $table->index(['hospital_id', 'created_at']);
            $table->index('created_at');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('audit_logs');
    }
};

