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
        Schema::create('medico_hospital', function (Blueprint $table) {
            $table->id();
            $table->foreignId('medico_id')->constrained('medicos')->onDelete('cascade');
            $table->foreignId('hospital_id')->constrained('hospitais')->onDelete('cascade');
            $table->boolean('ativo')->default(true);
            $table->boolean('principal')->default(false);
            $table->timestamps();
            
            // Evitar duplicatas: um médico não pode estar no mesmo hospital duas vezes
            $table->unique(['medico_id', 'hospital_id']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('medico_hospital');
    }
};
