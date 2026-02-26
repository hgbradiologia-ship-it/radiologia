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
        Schema::table('solicitacoes_exames_laboratoriais', function (Blueprint $table) {
            $table->foreignId('atendimento_id')->nullable()->after('consulta_id')->constrained('atendimentos')->onDelete('cascade');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('solicitacoes_exames_laboratoriais', function (Blueprint $table) {
            $table->dropForeign(['atendimento_id']);
            $table->dropColumn('atendimento_id');
        });
    }
};
