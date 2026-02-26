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
        Schema::table('hospitais', function (Blueprint $table) {
            $table->string('nivel', 1)->nullable()->after('tipo')->comment('Nível do hospital: A, B, C, D, etc.');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('hospitais', function (Blueprint $table) {
            $table->dropColumn('nivel');
        });
    }
};
