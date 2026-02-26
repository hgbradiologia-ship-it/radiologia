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
        Schema::create('campanhas', function (Blueprint $table) {
            $table->id();
            $table->string('nome');
            $table->text('descricao')->nullable();
            $table->string('especialidade')->nullable(); // Especialidade alvo da campanha (opcional)
            $table->foreignId('hospital_id')->nullable()->constrained('hospitais')->onDelete('cascade');
            $table->date('data_inicio');
            $table->date('data_fim');
            $table->enum('status', ['planejada', 'em_andamento', 'concluida', 'cancelada'])->default('planejada');
            $table->integer('meta_consultas')->nullable(); // Meta de consultas a atender
            $table->integer('consultas_atendidas')->default(0); // Contador de consultas atendidas
            $table->foreignId('created_by')->constrained('users')->onDelete('cascade');
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('campanhas');
    }
};

