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
        Schema::create('sms_logs', function (Blueprint $table) {
            $table->id();
            $table->string('to', 20); // Número de telefone destinatário
            $table->text('message'); // Mensagem enviada
            $table->string('provider', 50)->default('twilio'); // Provedor usado (twilio, aws, custom)
            $table->boolean('success')->default(false); // Se foi enviado com sucesso
            $table->json('response')->nullable(); // Resposta do provedor
            $table->foreignId('consulta_id')->nullable()->constrained('consultas')->onDelete('set null'); // Relacionamento com consulta
            $table->string('tipo', 50)->default('geral'); // Tipo: confirmacao, lembrete, cancelamento, geral
            $table->text('error')->nullable(); // Mensagem de erro se houver
            $table->timestamps();
            
            // Índices para melhor performance
            $table->index('to');
            $table->index('consulta_id');
            $table->index('tipo');
            $table->index('success');
            $table->index('created_at');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('sms_logs');
    }
};
