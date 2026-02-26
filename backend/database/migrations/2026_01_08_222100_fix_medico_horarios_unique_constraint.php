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
        // Remover constraint antiga que não inclui hospital_id
        try {
            DB::statement("ALTER TABLE medico_horarios DROP INDEX medico_horarios_medico_id_data_unique");
            \Log::info("✅ Removido índice único antigo: medico_horarios_medico_id_data_unique");
        } catch (\Exception $e) {
            // Ignorar se não existir - pode já ter sido removido
            \Log::info("ℹ️ Índice antigo não existe (já foi removido ou nunca existiu)");
        }
        
        // Buscar e remover todos os índices únicos que não incluem hospital_id
        try {
            $indexes = DB::select("
                SELECT DISTINCT INDEX_NAME 
                FROM information_schema.STATISTICS 
                WHERE TABLE_SCHEMA = DATABASE() 
                AND TABLE_NAME = 'medico_horarios' 
                AND NON_UNIQUE = 0
                AND INDEX_NAME != 'PRIMARY'
            ");
            
            foreach ($indexes as $index) {
                $indexName = $index->INDEX_NAME;
                $columns = DB::select("
                    SELECT COLUMN_NAME 
                    FROM information_schema.STATISTICS 
                    WHERE TABLE_SCHEMA = DATABASE() 
                    AND TABLE_NAME = 'medico_horarios' 
                    AND INDEX_NAME = ?
                ", [$indexName]);
                
                $columnNames = array_column($columns, 'COLUMN_NAME');
                
                // Se o índice não inclui hospital_id, removê-lo
                if (!in_array('hospital_id', $columnNames)) {
                    try {
                        DB::statement("ALTER TABLE medico_horarios DROP INDEX {$indexName}");
                        \Log::info("✅ Removido índice único antigo: {$indexName} (colunas: " . implode(', ', $columnNames) . ")");
                    } catch (\Exception $e) {
                        \Log::warning("⚠️ Não foi possível remover índice {$indexName}: " . $e->getMessage());
                    }
                }
            }
        } catch (\Exception $e) {
            \Log::warning("⚠️ Erro ao buscar índices: " . $e->getMessage());
        }
        
        // Remover constraint nova se já existir (para recriar)
        try {
            DB::statement("ALTER TABLE medico_horarios DROP INDEX medico_horarios_medico_hospital_data_unique");
            \Log::info("ℹ️ Removida constraint antiga para recriar");
        } catch (\Exception $e) {
            // Ignorar se não existir
        }
        
        // Criar a constraint correta COM hospital_id
        try {
            DB::statement("ALTER TABLE medico_horarios ADD UNIQUE KEY medico_horarios_medico_hospital_data_unique (medico_id, hospital_id, data)");
            \Log::info("✅ Constraint única criada com sucesso: medico_horarios_medico_hospital_data_unique (medico_id, hospital_id, data)");
        } catch (\Exception $e) {
            \Log::error("❌ Erro ao criar constraint única: " . $e->getMessage());
            // Não lançar exceção para não quebrar a migration se já existir
            if (strpos($e->getMessage(), 'Duplicate key name') === false) {
                throw $e;
            }
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        // Não fazer nada no down - deixar como está
    }
};

