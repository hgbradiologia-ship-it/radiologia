<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('raio_x_imagens')) {
            return;
        }
        if (Schema::hasColumn('raio_x_imagens', 'deleted_at')) {
            return;
        }
        Schema::table('raio_x_imagens', function (Blueprint $table) {
            $table->softDeletes();
        });
    }

    public function down(): void
    {
        if (!Schema::hasTable('raio_x_imagens') || !Schema::hasColumn('raio_x_imagens', 'deleted_at')) {
            return;
        }
        Schema::table('raio_x_imagens', function (Blueprint $table) {
            $table->dropSoftDeletes();
        });
    }
};
