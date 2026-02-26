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
        if (Schema::hasColumn('campanha_consulta', 'fase')) {
            return;
        }
        Schema::table('campanha_consulta', function (Blueprint $table) {
            $table->enum('fase', ['avaliacao', 'exames_pre_operatorios', 'cirurgia', 'pos_operatorio'])->nullable()->after('atendida_na_campanha');
            $table->enum('status_avaliacao', ['pendente', 'apto', 'nao_apto'])->nullable()->default('pendente')->after('fase')->comment('Status da fase de avaliação médica');
            $table->enum('status_exames', ['pendente', 'apto', 'nao_apto'])->nullable()->default('pendente')->after('status_avaliacao')->comment('Status da fase de exames pré-operatórios');
            $table->enum('status_cirurgia', ['pendente', 'agendada', 'em_andamento', 'concluida', 'cancelada'])->nullable()->default('pendente')->after('status_exames')->comment('Status da cirurgia');
            $table->enum('status_pos_operatorio', ['pendente', 'em_acompanhamento', 'alta_medica', 'complicacoes'])->nullable()->default('pendente')->after('status_cirurgia')->comment('Status do pós-operatório');
            $table->text('observacoes_avaliacao')->nullable()->after('status_pos_operatorio')->comment('Observações da avaliação médica');
            $table->text('observacoes_exames')->nullable()->after('observacoes_avaliacao')->comment('Observações dos exames pré-operatórios');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('campanha_consulta', function (Blueprint $table) {
            $table->dropColumn(['fase', 'status_avaliacao', 'status_exames', 'status_cirurgia', 'status_pos_operatorio', 'observacoes_avaliacao', 'observacoes_exames']);
        });
    }
};

