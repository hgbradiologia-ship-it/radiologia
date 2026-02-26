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
        Schema::table('configuracoes_sistema', function (Blueprint $table) {
            if (!Schema::hasColumn('configuracoes_sistema', 'hospital_id')) {
                $table->unsignedBigInteger('hospital_id')->nullable()->after('id');
            }
        });

        $conn = Schema::getConnection();
        $db = $conn->getDatabaseName();
        $fks = $conn->select("SELECT CONSTRAINT_NAME FROM information_schema.TABLE_CONSTRAINTS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'configuracoes_sistema' AND CONSTRAINT_TYPE = 'FOREIGN KEY'", [$db]);
        $fkNames = array_column($fks, 'CONSTRAINT_NAME');
        if (!in_array('configuracoes_sistema_hospital_id_foreign', $fkNames)) {
            Schema::table('configuracoes_sistema', function (Blueprint $table) {
                $table->foreign('hospital_id')->references('id')->on('hospitais')->onDelete('cascade');
            });
        }

        $uniques = $conn->select("SELECT CONSTRAINT_NAME FROM information_schema.TABLE_CONSTRAINTS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'configuracoes_sistema' AND CONSTRAINT_TYPE = 'UNIQUE'", [$db]);
        $uniqueNames = array_column($uniques, 'CONSTRAINT_NAME');
        if (!in_array('configuracoes_sistema_chave_hospital_id_unique', $uniqueNames)) {
            Schema::table('configuracoes_sistema', function (Blueprint $table) {
                $table->unique(['chave', 'hospital_id']);
            });
        }

        \DB::table('configuracoes_sistema')
            ->where('chave', 'atribuicao_medico_manual')
            ->update(['hospital_id' => null]);
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('configuracoes_sistema', function (Blueprint $table) {
            $table->dropForeign(['hospital_id']);
            $table->dropUnique(['chave', 'hospital_id']);
            $table->dropColumn('hospital_id');
        });
    }
};

