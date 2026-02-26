<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('raio_x_imagens', function (Blueprint $table) {
            if (!Schema::hasColumn('raio_x_imagens', 'synced_to_central_at')) {
                $table->timestamp('synced_to_central_at')->nullable()->after('updated_at');
            }
        });
    }

    public function down(): void
    {
        Schema::table('raio_x_imagens', function (Blueprint $table) {
            if (Schema::hasColumn('raio_x_imagens', 'synced_to_central_at')) {
                $table->dropColumn('synced_to_central_at');
            }
        });
    }
};
