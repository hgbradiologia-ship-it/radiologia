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
        Schema::table('consultas', function (Blueprint $table) {
            // Campos de Cirurgia (Fase 3)
            $table->text('cirurgia_procedimento')->nullable()->after('exames_complementares')->comment('Procedimento cirúrgico realizado');
            $table->text('cirurgia_tecnica')->nullable()->after('cirurgia_procedimento')->comment('Técnica cirúrgica utilizada');
            $table->text('cirurgia_anestesia')->nullable()->after('cirurgia_tecnica')->comment('Tipo de anestesia utilizada');
            $table->text('cirurgia_observacoes')->nullable()->after('cirurgia_anestesia')->comment('Observações da cirurgia');
            $table->datetime('cirurgia_data_inicio')->nullable()->after('cirurgia_observacoes')->comment('Data e hora de início da cirurgia');
            $table->datetime('cirurgia_data_fim')->nullable()->after('cirurgia_data_inicio')->comment('Data e hora de término da cirurgia');
            $table->string('cirurgia_medico_cirurgiao')->nullable()->after('cirurgia_data_fim')->comment('Médico cirurgião responsável');
            $table->string('cirurgia_anestesista')->nullable()->after('cirurgia_medico_cirurgiao')->comment('Anestesista responsável');
            
            // Campos de Pós-operatório
            $table->text('pos_operatorio_observacoes')->nullable()->after('cirurgia_anestesista')->comment('Observações do pós-operatório');
            $table->text('pos_operatorio_complicacoes')->nullable()->after('pos_operatorio_observacoes')->comment('Complicações pós-operatórias');
            $table->text('pos_operatorio_evolucao')->nullable()->after('pos_operatorio_complicacoes')->comment('Evolução do paciente');
            $table->string('pos_operatorio_pressao_arterial')->nullable()->after('pos_operatorio_evolucao')->comment('Pressão arterial pós-operatória');
            $table->string('pos_operatorio_frequencia_cardiaca')->nullable()->after('pos_operatorio_pressao_arterial')->comment('Frequência cardíaca pós-operatória');
            $table->string('pos_operatorio_temperatura')->nullable()->after('pos_operatorio_frequencia_cardiaca')->comment('Temperatura pós-operatória');
            $table->datetime('pos_operatorio_data')->nullable()->after('pos_operatorio_temperatura')->comment('Data do acompanhamento pós-operatório');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('consultas', function (Blueprint $table) {
            $table->dropColumn([
                'cirurgia_procedimento',
                'cirurgia_tecnica',
                'cirurgia_anestesia',
                'cirurgia_observacoes',
                'cirurgia_data_inicio',
                'cirurgia_data_fim',
                'cirurgia_medico_cirurgiao',
                'cirurgia_anestesista',
                'pos_operatorio_observacoes',
                'pos_operatorio_complicacoes',
                'pos_operatorio_evolucao',
                'pos_operatorio_pressao_arterial',
                'pos_operatorio_frequencia_cardiaca',
                'pos_operatorio_temperatura',
                'pos_operatorio_data',
            ]);
        });
    }
};

