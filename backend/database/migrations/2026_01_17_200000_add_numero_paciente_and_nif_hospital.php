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
        // Adicionar numero_paciente na tabela pacientes
        Schema::table('pacientes', function (Blueprint $table) {
            $table->string('numero_paciente', 20)->unique()->nullable()->after('id');
        });
        
        // Adicionar nif na tabela hospitais
        Schema::table('hospitais', function (Blueprint $table) {
            $table->string('nif', 14)->nullable()->after('nome')->comment('NIF do hospital para usar quando paciente não tiver NIF');
        });
        
        // Gerar numero_paciente para pacientes existentes que não têm
        $pacientes = DB::table('pacientes')->whereNull('numero_paciente')->get();
        $sequencial = DB::table('pacientes')->max(DB::raw('CAST(SUBSTRING(numero_paciente, 3) AS UNSIGNED)')) ?? 0;
        
        foreach ($pacientes as $paciente) {
            $sequencial++;
            $numeroPaciente = 'PA' . str_pad($sequencial, 8, '0', STR_PAD_LEFT);
            
            // Verificar se o número já existe (caso raro)
            while (DB::table('pacientes')->where('numero_paciente', $numeroPaciente)->exists()) {
                $sequencial++;
                $numeroPaciente = 'PA' . str_pad($sequencial, 8, '0', STR_PAD_LEFT);
            }
            
            DB::table('pacientes')
                ->where('id', $paciente->id)
                ->update(['numero_paciente' => $numeroPaciente]);
        }
        
        // Tornar numero_paciente não nullable após gerar números para pacientes existentes
        Schema::table('pacientes', function (Blueprint $table) {
            $table->string('numero_paciente', 20)->nullable(false)->change();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('pacientes', function (Blueprint $table) {
            $table->dropColumn('numero_paciente');
        });
        
        Schema::table('hospitais', function (Blueprint $table) {
            $table->dropColumn('nif');
        });
    }
};
