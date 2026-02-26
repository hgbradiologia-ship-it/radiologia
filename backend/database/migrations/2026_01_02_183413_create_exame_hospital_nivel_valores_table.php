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
        Schema::create('exame_hospital_nivel_valores', function (Blueprint $table) {
            $table->id();
            $table->foreignId('exame_id')->constrained('exames')->onDelete('cascade');
            $table->string('nivel', 1)->comment('Nível do hospital: A, B, C, D, etc.');
            $table->decimal('valor', 10, 2)->default(0)->comment('Valor do exame para este nível');
            $table->boolean('ativo')->default(true);
            $table->timestamps();
            
            // Índice único para garantir que cada exame só tenha um valor por nível
            $table->unique(['exame_id', 'nivel'], 'exame_nivel_unique');
            
            // Índice para buscar valores por nível rapidamente
            $table->index('nivel');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('exame_hospital_nivel_valores');
    }
};
