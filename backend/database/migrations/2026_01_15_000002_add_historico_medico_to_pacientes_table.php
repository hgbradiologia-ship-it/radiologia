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
        Schema::table('pacientes', function (Blueprint $table) {
            // Dados históricos gerais que devem aparecer em todas as consultas
            $table->text('historia_patologica_pregressa')->nullable()->after('estado');
            $table->text('historia_familiar')->nullable();
            $table->text('historia_social')->nullable();
            $table->text('alergias')->nullable();
            $table->text('medicacoes_uso_continuo')->nullable();
            $table->text('cirurgias_anteriores')->nullable();
            $table->text('doencas_cronicas')->nullable();
            
            // Campos históricos específicos por especialidade
            
            // Ginecologia/Obstetrícia
            $table->string('menarca')->nullable()->comment('Idade da primeira menstruação');
            $table->string('gestacoes')->nullable()->comment('Número total de gestações (ex: G3)');
            $table->string('partos')->nullable()->comment('Número total de partos (ex: P2)');
            $table->string('abortos')->nullable()->comment('Número total de abortos (ex: A1)');
            $table->text('historia_gestacional')->nullable()->comment('Complicações em gestações anteriores');
            
            // Cardiologia
            $table->text('fatores_risco_cardiovascular')->nullable()->comment('Hipertensão, diabetes, tabagismo, sedentarismo');
            
            // Dermatologia
            $table->text('exposicao_solar')->nullable()->comment('Histórico de exposição solar, uso de protetor');
            
            // Psiquiatria
            $table->text('historia_psiquiatrica')->nullable()->comment('Tratamentos psiquiátricos anteriores, internações');
            $table->text('uso_substancias')->nullable()->comment('Álcool, tabaco, drogas ilícitas');
            
            // Pneumologia
            $table->text('historia_tabagismo')->nullable()->comment('Anos de tabagismo, maços/dia, tempo sem fumar');
            $table->text('exposicao_ocupacional')->nullable()->comment('Poeiras, gases, produtos químicos no trabalho');
            
            // Gastroenterologia
            $table->text('historia_alimentar')->nullable()->comment('Dieta, intolerâncias, alergias alimentares');
            
            // Nefrologia
            $table->text('historia_renal')->nullable()->comment('Infecções urinárias, cálculos, doenças renais anteriores');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('pacientes', function (Blueprint $table) {
            $table->dropColumn([
                'historia_patologica_pregressa',
                'historia_familiar',
                'historia_social',
                'alergias',
                'medicacoes_uso_continuo',
                'cirurgias_anteriores',
                'doencas_cronicas',
                // Campos específicos por especialidade
                'menarca',
                'gestacoes',
                'partos',
                'abortos',
                'historia_gestacional',
                'fatores_risco_cardiovascular',
                'exposicao_solar',
                'historia_psiquiatrica',
                'uso_substancias',
                'historia_tabagismo',
                'exposicao_ocupacional',
                'historia_alimentar',
                'historia_renal',
            ]);
        });
    }
};

