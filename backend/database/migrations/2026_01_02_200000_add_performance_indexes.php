<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     * 
     * Adiciona índices críticos para melhorar performance com grandes volumes de dados
     */
    public function up(): void
    {
        // Índices para tabela consultas
        Schema::table('consultas', function (Blueprint $table) {
            // Índice simples para data_consulta (usado em filtros frequentes)
            if (!$this->indexExists('consultas', 'idx_consultas_data_consulta')) {
                $table->index('data_consulta', 'idx_consultas_data_consulta');
            }
            
            // Índice simples para status (usado em filtros frequentes)
            if (!$this->indexExists('consultas', 'idx_consultas_status')) {
                $table->index('status', 'idx_consultas_status');
            }
            
            // Índice simples para estado_rupe (usado em filtros)
            if (!$this->indexExists('consultas', 'idx_consultas_estado_rupe')) {
                $table->index('estado_rupe', 'idx_consultas_estado_rupe');
            }
            
            // Índice composto: hospital_id + data_consulta (filtro muito comum)
            if (!$this->indexExists('consultas', 'idx_consultas_hospital_data')) {
                $table->index(['hospital_id', 'data_consulta'], 'idx_consultas_hospital_data');
            }
            
            // Índice composto: hospital_id + status (filtro comum)
            if (!$this->indexExists('consultas', 'idx_consultas_hospital_status')) {
                $table->index(['hospital_id', 'status'], 'idx_consultas_hospital_status');
            }
            
            // Índice composto: paciente_id + data_consulta (histórico do paciente)
            if (!$this->indexExists('consultas', 'idx_consultas_paciente_data')) {
                $table->index(['paciente_id', 'data_consulta'], 'idx_consultas_paciente_data');
            }
            
            // Índice para busca por número RUPE
            if (!$this->indexExists('consultas', 'idx_consultas_numero_rupe')) {
                $table->index('numero_rupe', 'idx_consultas_numero_rupe');
            }
        });
        
        // Índices para tabela solicitacoes_exames_laboratoriais
        Schema::table('solicitacoes_exames_laboratoriais', function (Blueprint $table) {
            if (!$this->indexExists('solicitacoes_exames_laboratoriais', 'idx_solicitacoes_status')) {
                $table->index('status', 'idx_solicitacoes_status');
            }
            
            if (!$this->indexExists('solicitacoes_exames_laboratoriais', 'idx_solicitacoes_data')) {
                $table->index('data_solicitacao', 'idx_solicitacoes_data');
            }
            
            if (!$this->indexExists('solicitacoes_exames_laboratoriais', 'idx_solicitacoes_consulta_status')) {
                $table->index(['consulta_id', 'status'], 'idx_solicitacoes_consulta_status');
            }
            
            if (!$this->indexExists('solicitacoes_exames_laboratoriais', 'idx_solicitacoes_hospital_status')) {
                $table->index(['hospital_id', 'status'], 'idx_solicitacoes_hospital_status');
            }
        });
        
        // Índices para tabela pacientes
        Schema::table('pacientes', function (Blueprint $table) {
            // Índice para busca por nome (prefixo)
            if (!$this->indexExists('pacientes', 'idx_pacientes_nome')) {
                $table->index('nome', 'idx_pacientes_nome');
            }
            
            // Índice para busca por telefone
            if (!$this->indexExists('pacientes', 'idx_pacientes_telefone')) {
                $table->index('telefone', 'idx_pacientes_telefone');
            }
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('consultas', function (Blueprint $table) {
            $table->dropIndex('idx_consultas_data_consulta');
            $table->dropIndex('idx_consultas_status');
            $table->dropIndex('idx_consultas_estado_rupe');
            $table->dropIndex('idx_consultas_hospital_data');
            $table->dropIndex('idx_consultas_hospital_status');
            $table->dropIndex('idx_consultas_paciente_data');
            $table->dropIndex('idx_consultas_numero_rupe');
        });
        
        Schema::table('solicitacoes_exames_laboratoriais', function (Blueprint $table) {
            $table->dropIndex('idx_solicitacoes_status');
            $table->dropIndex('idx_solicitacoes_data');
            $table->dropIndex('idx_solicitacoes_consulta_status');
            $table->dropIndex('idx_solicitacoes_hospital_status');
        });
        
        Schema::table('pacientes', function (Blueprint $table) {
            $table->dropIndex('idx_pacientes_nome');
            $table->dropIndex('idx_pacientes_telefone');
        });
    }
    
    /**
     * Verifica se um índice já existe
     */
    private function indexExists(string $table, string $index): bool
    {
        $connection = Schema::getConnection();
        $databaseName = $connection->getDatabaseName();
        
        $result = $connection->select(
            "SELECT COUNT(*) as count FROM information_schema.statistics 
             WHERE table_schema = ? AND table_name = ? AND index_name = ?",
            [$databaseName, $table, $index]
        );
        
        return $result[0]->count > 0;
    }
};

