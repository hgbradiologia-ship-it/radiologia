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
        // Remover foreign key temporariamente
        Schema::table('pdf_configuracoes', function (Blueprint $table) {
            $table->dropForeign(['hospital_id']);
        });

        // Remover o índice único
        Schema::table('pdf_configuracoes', function (Blueprint $table) {
            $table->dropUnique(['hospital_id']);
        });

        // Recriar foreign key
        Schema::table('pdf_configuracoes', function (Blueprint $table) {
            $table->foreign('hospital_id')->references('id')->on('hospitais')->onDelete('cascade');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('pdf_configuracoes', function (Blueprint $table) {
            $table->dropForeign(['hospital_id']);
            $table->unique('hospital_id');
            $table->foreign('hospital_id')->references('id')->on('hospitais')->onDelete('cascade');
        });
    }
};

