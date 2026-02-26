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
        Schema::table('solicitacoes_exames_laboratoriais', function (Blueprint $table) {
            // Adicionar campo para motivo de recusa (obrigatório quando recusado)
            $table->text('motivo_recusa')->nullable()->after('observacoes');
            
            // Adicionar campo para data de agendamento pelo laboratório
            $table->date('data_agendamento_laboratorio')->nullable()->after('data_prevista_realizacao');
            
            // Adicionar campo para turno de agendamento
            $table->enum('turno_agendamento', ['manha', 'tarde', 'noite'])->nullable()->after('data_agendamento_laboratorio');
            
            // Adicionar campo para registrar quem fez a triagem
            $table->foreignId('usuario_triagem_id')->nullable()->after('medico_solicitante_id')->constrained('users')->onDelete('set null');
            
            // Adicionar campo para data/hora da triagem
            $table->timestamp('data_triagem')->nullable()->after('data_agendamento_laboratorio');
        });

        // Atualizar o enum de status para incluir os novos estados
        // Nota: MySQL não suporta alteração direta de ENUM, então precisamos fazer via SQL raw
        // Incluímos os valores antigos para compatibilidade durante a transição
        DB::statement("ALTER TABLE solicitacoes_exames_laboratoriais MODIFY COLUMN status ENUM(
            'solicitado_medico',
            'aceite_laboratorio',
            'agendado_laboratorio',
            'nao_realizado_indisponibilidade',
            'em_processamento',
            'concluido',
            'cancelado_apos_aceite',
            'solicitado',
            'agendado',
            'em_andamento',
            'cancelado'
        ) DEFAULT 'solicitado_medico'");

        // Migrar dados existentes: 'solicitado' -> 'solicitado_medico'
        DB::table('solicitacoes_exames_laboratoriais')
            ->where('status', 'solicitado')
            ->update(['status' => 'solicitado_medico']);

        // Migrar dados existentes: 'agendado' -> 'agendado_laboratorio'
        DB::table('solicitacoes_exames_laboratoriais')
            ->where('status', 'agendado')
            ->update(['status' => 'agendado_laboratorio']);

        // Migrar dados existentes: 'em_andamento' -> 'em_processamento'
        DB::table('solicitacoes_exames_laboratoriais')
            ->where('status', 'em_andamento')
            ->update(['status' => 'em_processamento']);

        // Migrar dados existentes: 'cancelado' -> 'cancelado_apos_aceite' (assumindo que já foram aceitos)
        // Nota: Esta migração é conservadora - mantém cancelado como está se não tiver resultado
        DB::table('solicitacoes_exames_laboratoriais')
            ->where('status', 'cancelado')
            ->whereNotNull('resultado')
            ->orWhereNotNull('arquivo_resultado')
            ->update(['status' => 'cancelado_apos_aceite']);

        // Agora remover os estados antigos do ENUM (após migração)
        // Nota: Isso requer uma segunda alteração, mas MySQL não permite remover valores de ENUM diretamente
        // Vamos manter os valores antigos por compatibilidade, mas usar apenas os novos
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('solicitacoes_exames_laboratoriais', function (Blueprint $table) {
            $table->dropColumn([
                'motivo_recusa',
                'data_agendamento_laboratorio',
                'turno_agendamento',
                'usuario_triagem_id',
                'data_triagem'
            ]);
        });

        // Reverter enum para estados antigos
        DB::statement("ALTER TABLE solicitacoes_exames_laboratoriais MODIFY COLUMN status ENUM(
            'solicitado',
            'agendado',
            'em_andamento',
            'concluido',
            'cancelado'
        ) DEFAULT 'solicitado'");

        // Reverter dados migrados
        DB::table('solicitacoes_exames_laboratoriais')
            ->where('status', 'solicitado_medico')
            ->update(['status' => 'solicitado']);

        DB::table('solicitacoes_exames_laboratoriais')
            ->where('status', 'agendado_laboratorio')
            ->update(['status' => 'agendado']);

        DB::table('solicitacoes_exames_laboratoriais')
            ->where('status', 'em_processamento')
            ->update(['status' => 'em_andamento']);

        DB::table('solicitacoes_exames_laboratoriais')
            ->where('status', 'cancelado_apos_aceite')
            ->update(['status' => 'cancelado']);
    }
};

