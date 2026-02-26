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
        Schema::table('campanha_consulta', function (Blueprint $table) {
            $table->boolean('atendida_na_campanha')->default(false)->after('vinculado_por');
            $table->foreignId('hospital_criador_id')->nullable()->after('atendida_na_campanha')->constrained('hospitais')->onDelete('set null');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('campanha_consulta', function (Blueprint $table) {
            $table->dropForeign(['hospital_criador_id']);
            $table->dropColumn(['atendida_na_campanha', 'hospital_criador_id']);
        });
    }
};

