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
        // Adicionar coluna hospital_id se não existir
        if (!Schema::hasColumn('medico_horarios', 'hospital_id')) {
            Schema::table('medico_horarios', function (Blueprint $table) {
                $table->unsignedBigInteger('hospital_id')->nullable()->after('medico_id');
            });
        }
        
        // Migrar dados existentes: usar hospital_id do médico
        DB::statement('UPDATE medico_horarios mh 
                       INNER JOIN medicos m ON mh.medico_id = m.id 
                       SET mh.hospital_id = m.hospital_id 
                       WHERE mh.hospital_id IS NULL');
        
        // Verificar e remover foreign key se existir
        $foreignKeys = DB::select("
            SELECT CONSTRAINT_NAME 
            FROM information_schema.KEY_COLUMN_USAGE 
            WHERE TABLE_SCHEMA = DATABASE() 
            AND TABLE_NAME = 'medico_horarios' 
            AND COLUMN_NAME = 'hospital_id' 
            AND REFERENCED_TABLE_NAME IS NOT NULL
        ");
        
        foreach ($foreignKeys as $fk) {
            DB::statement("ALTER TABLE medico_horarios DROP FOREIGN KEY {$fk->CONSTRAINT_NAME}");
        }
        
        // Remover TODOS os índices únicos antigos que não incluem hospital_id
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
            // Remover apenas índices que não incluem hospital_id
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
                    \Log::info("Removido índice único antigo: {$indexName}");
                } catch (\Exception $e) {
                    \Log::warning("Não foi possível remover índice {$indexName}: " . $e->getMessage());
                }
            }
        }
        
        // Adicionar foreign key e tornar obrigatório
        Schema::table('medico_horarios', function (Blueprint $table) {
            $table->foreign('hospital_id')->references('id')->on('hospitais')->onDelete('cascade');
            $table->unsignedBigInteger('hospital_id')->nullable(false)->change();
        });
        
        // Adicionar constraint única correta usando SQL direto para garantir que seja criada
        try {
            DB::statement("ALTER TABLE medico_horarios ADD UNIQUE KEY medico_horarios_medico_hospital_data_unique (medico_id, hospital_id, data)");
        } catch (\Exception $e) {
            // Se já existe, tentar remover e recriar
            try {
                DB::statement("ALTER TABLE medico_horarios DROP INDEX medico_horarios_medico_hospital_data_unique");
                DB::statement("ALTER TABLE medico_horarios ADD UNIQUE KEY medico_horarios_medico_hospital_data_unique (medico_id, hospital_id, data)");
            } catch (\Exception $e2) {
                \Log::error("Erro ao criar constraint única: " . $e2->getMessage());
            }
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('medico_horarios', function (Blueprint $table) {
            $table->dropUnique(['medico_id', 'hospital_id', 'data']);
            $table->dropForeign(['hospital_id']);
            $table->dropColumn('hospital_id');
            
            // Restaurar unique constraint antigo
            $table->unique(['medico_id', 'data']);
        });
    }
};
