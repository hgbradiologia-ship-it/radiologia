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
        Schema::table('campanhas', function (Blueprint $table) {
            $table->boolean('publicado_no_portal')->default(false)->after('status');
            $table->integer('ordem_slide')->nullable()->after('publicado_no_portal');
            $table->string('imagem_slide')->nullable()->after('ordem_slide');
            $table->string('texto_botao')->nullable()->after('imagem_slide');
            $table->string('link_botao')->nullable()->after('texto_botao');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('campanhas', function (Blueprint $table) {
            $table->dropColumn(['publicado_no_portal', 'ordem_slide', 'imagem_slide', 'texto_botao', 'link_botao']);
        });
    }
};
