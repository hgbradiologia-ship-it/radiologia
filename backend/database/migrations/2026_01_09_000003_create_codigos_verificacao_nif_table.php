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
        Schema::create('codigos_verificacao_nif', function (Blueprint $table) {
            $table->id();
            $table->string('nif', 9)->index();
            $table->string('codigo', 6);
            $table->string('ip_address', 45)->index();
            $table->integer('tentativas')->default(0);
            $table->boolean('verificado')->default(false);
            $table->timestamp('expires_at');
            $table->timestamps();
            
            $table->index(['nif', 'ip_address', 'verificado']);
            $table->index(['expires_at']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('codigos_verificacao_nif');
    }
};

