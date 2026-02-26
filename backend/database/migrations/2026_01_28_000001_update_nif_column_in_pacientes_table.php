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
        // Expandir coluna temporariamente para permitir truncar (evita "Data too long" se nif for < 14)
        DB::statement('ALTER TABLE pacientes MODIFY COLUMN nif VARCHAR(255) NULL');
        // Truncar NIFs que excedem 14 caracteres
        DB::statement("UPDATE pacientes SET nif = LEFT(nif, 14) WHERE CHAR_LENGTH(nif) > 14");

        // Verificar e remover constraint unique se existir
        $connection = Schema::getConnection();
        $databaseName = $connection->getDatabaseName();
        
        // Verificar se existe índice único na coluna nif
        $uniqueIndexes = DB::select(
            "SELECT INDEX_NAME 
             FROM information_schema.statistics 
             WHERE table_schema = ? 
             AND table_name = 'pacientes' 
             AND column_name = 'nif' 
             AND NON_UNIQUE = 0",
            [$databaseName]
        );

        // Remover índices únicos encontrados
        foreach ($uniqueIndexes as $index) {
            try {
                DB::statement("ALTER TABLE pacientes DROP INDEX `{$index->INDEX_NAME}`");
            } catch (\Exception $e) {
                // Se falhar, continuar (pode não existir)
            }
        }

        // Usar DB::statement para alterar a coluna diretamente
        // Isso permite alterar o tamanho e tornar nullable
        DB::statement('ALTER TABLE pacientes MODIFY COLUMN nif VARCHAR(14) NULL');

        // Adicionar índice não único para melhorar performance de buscas
        Schema::table('pacientes', function (Blueprint $table) {
            if (!$this->indexExists('pacientes', 'idx_pacientes_nif')) {
                $table->index('nif', 'idx_pacientes_nif');
            }
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('pacientes', function (Blueprint $table) {
            // Remover índice não único se existir
            try {
                $table->dropIndex('idx_pacientes_nif');
            } catch (\Exception $e) {
                // Se não existir, continuar
            }
        });

        // Reverter para unique (mas nullable)
        DB::statement('ALTER TABLE pacientes MODIFY COLUMN nif VARCHAR(14) NULL');

        Schema::table('pacientes', function (Blueprint $table) {
            // Adicionar unique novamente
            try {
                $table->unique('nif');
            } catch (\Exception $e) {
                // Se falhar, continuar
            }
        });
    }

    /**
     * Verifica se um índice já existe
     */
    private function indexExists(string $table, string $index): bool
    {
        $connection = Schema::getConnection();
        $databaseName = $connection->getDatabaseName();
        
        $result = DB::select(
            "SELECT COUNT(*) as count 
             FROM information_schema.statistics 
             WHERE table_schema = ? 
             AND table_name = ? 
             AND index_name = ?",
            [$databaseName, $table, $index]
        );
        
        return $result[0]->count > 0;
    }
};
