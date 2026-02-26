<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('configuracoes_sistema', function (Blueprint $table) {
            $table->id();
            $table->string('chave')->unique();
            $table->text('valor')->nullable();
            $table->string('tipo')->default('string'); // string, boolean, integer
            $table->text('descricao')->nullable();
            $table->timestamps();
        });

        // Inserir configuração padrão para atribuição de médico
        DB::table('configuracoes_sistema')->insert([
            'chave' => 'atribuicao_medico_manual',
            'valor' => 'false',
            'tipo' => 'boolean',
            'descricao' => 'Se ativado, permite seleção manual do médico no agendamento. Se desativado, o médico é atribuído automaticamente.',
            'created_at' => now(),
            'updated_at' => now(),
        ]);
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('configuracoes_sistema');
    }
};

