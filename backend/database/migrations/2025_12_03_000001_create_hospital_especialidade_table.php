<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('hospital_especialidade', function (Blueprint $table) {
            $table->id();
            $table->foreignId('hospital_id')->constrained('hospitais')->onDelete('cascade');
            $table->foreignId('especialidade_id')->constrained('especialidades')->onDelete('cascade');
            $table->timestamps();
            
            // Garantir que não haja duplicatas
            $table->unique(['hospital_id', 'especialidade_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('hospital_especialidade');
    }
};

