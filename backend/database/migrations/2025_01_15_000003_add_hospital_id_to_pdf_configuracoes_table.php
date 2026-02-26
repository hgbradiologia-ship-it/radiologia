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
        Schema::table('pdf_configuracoes', function (Blueprint $table) {
            $table->unsignedBigInteger('hospital_id')->nullable()->after('id');
            $table->foreign('hospital_id')->references('id')->on('hospitais')->onDelete('cascade');
            $table->unique('hospital_id'); // Uma configuração por hospital (ou global se null)
        });

        // Atualizar a configuração existente para ser global (hospital_id = null)
        \DB::table('pdf_configuracoes')
            ->whereNull('hospital_id')
            ->update(['hospital_id' => null]);
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('pdf_configuracoes', function (Blueprint $table) {
            $table->dropForeign(['hospital_id']);
            $table->dropUnique(['hospital_id']);
            $table->dropColumn('hospital_id');
        });
    }
};

