<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('raio_x_sync_eventos')) {
            return;
        }
        Schema::create('raio_x_sync_eventos', function (Blueprint $table) {
            $table->id();
            $table->unsignedInteger('criados')->default(0);
            $table->unsignedInteger('total')->nullable();
            $table->string('fonte', 32)->default('auto'); // auto|manual|api
            $table->json('payload')->nullable(); // opcional (ex.: lista parcial de instance IDs)
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('raio_x_sync_eventos');
    }
};

