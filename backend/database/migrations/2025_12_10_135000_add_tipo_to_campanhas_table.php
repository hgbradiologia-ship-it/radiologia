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
        if (Schema::hasColumn('campanhas', 'tipo')) {
            return;
        }
        Schema::table('campanhas', function (Blueprint $table) {
            $table->enum('tipo', ['consultas', 'cirurgias'])->default('consultas')->after('nome');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('campanhas', function (Blueprint $table) {
            $table->dropColumn('tipo');
        });
    }
};

