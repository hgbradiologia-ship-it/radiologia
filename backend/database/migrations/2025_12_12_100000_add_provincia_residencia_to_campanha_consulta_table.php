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
            $table->string('provincia_residencia', 2)->nullable()->after('hospital_criador_id')->comment('Código da província de residência do paciente no momento da inscrição');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('campanha_consulta', function (Blueprint $table) {
            $table->dropColumn('provincia_residencia');
        });
    }
};

