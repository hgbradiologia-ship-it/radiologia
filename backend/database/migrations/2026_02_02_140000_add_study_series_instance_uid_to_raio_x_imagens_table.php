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
        Schema::table('raio_x_imagens', function (Blueprint $table) {
            if (!Schema::hasColumn('raio_x_imagens', 'study_instance_uid')) {
                $table->string('study_instance_uid', 256)->nullable()->index()->after('orthanc_series_id');
            }
            if (!Schema::hasColumn('raio_x_imagens', 'series_instance_uid')) {
                $table->string('series_instance_uid', 256)->nullable()->index()->after('study_instance_uid');
            }
        });
    }

    public function down(): void
    {
        if (!Schema::hasTable('raio_x_imagens')) {
            return;
        }
        Schema::table('raio_x_imagens', function (Blueprint $table) {
            if (Schema::hasColumn('raio_x_imagens', 'study_instance_uid')) {
                $table->dropColumn('study_instance_uid');
            }
            if (Schema::hasColumn('raio_x_imagens', 'series_instance_uid')) {
                $table->dropColumn('series_instance_uid');
            }
        });
    }
};
