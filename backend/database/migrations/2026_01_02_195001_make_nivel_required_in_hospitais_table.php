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
        // Primeiro, atualizar hospitais sem nível para ter um nível padrão (se necessário)
        // Por exemplo, definir como 'A' se não houver nenhum nível definido
        // Mas primeiro vamos verificar se há hospitais sem nível
        $hospitaisSemNivel = DB::table('hospitais')->whereNull('nivel')->count();
        
        if ($hospitaisSemNivel > 0) {
            // Verificar se existe algum nível ativo
            $nivelPadrao = DB::table('hospital_niveis_valores')
                ->where('ativo', true)
                ->orderBy('nivel')
                ->value('nivel');
            
            if ($nivelPadrao) {
                // Atualizar hospitais sem nível para o primeiro nível ativo encontrado
                DB::table('hospitais')
                    ->whereNull('nivel')
                    ->update(['nivel' => $nivelPadrao]);
            } else {
                // Se não houver níveis configurados, criar um nível padrão 'A'
                DB::table('hospital_niveis_valores')->insert([
                    'nivel' => 'A',
                    'valor_consulta' => 0,
                    'valor_exame' => 0,
                    'codigo_imposto' => null,
                    'descricao' => 'Nível padrão',
                    'ativo' => true,
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);
                
                // Atualizar hospitais sem nível para 'A'
                DB::table('hospitais')
                    ->whereNull('nivel')
                    ->update(['nivel' => 'A']);
            }
        }
        
        // Agora tornar o campo obrigatório
        Schema::table('hospitais', function (Blueprint $table) {
            $table->string('nivel', 1)->nullable(false)->change();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('hospitais', function (Blueprint $table) {
            $table->string('nivel', 1)->nullable()->change();
        });
    }
};
