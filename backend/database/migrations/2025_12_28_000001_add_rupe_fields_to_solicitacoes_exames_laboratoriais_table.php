<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('solicitacoes_exames_laboratoriais', function (Blueprint $table) {
            $table->string('numero_rupe', 20)->nullable()->after('urgente');
            $table->string('numero_dc', 20)->nullable()->after('numero_rupe');
            $table->decimal('valor_rupe', 10, 2)->nullable()->after('numero_dc');
            $table->string('codigo_imposto_rupe', 10)->nullable()->after('valor_rupe');
            $table->date('data_vencimento_rupe')->nullable()->after('codigo_imposto_rupe');
            $table->boolean('rupe_gerado')->default(false)->after('data_vencimento_rupe');
            $table->string('estado_rupe', 20)->nullable()->after('rupe_gerado');
            $table->datetime('data_geracao_rupe')->nullable()->after('estado_rupe');
        });
    }

    public function down(): void
    {
        Schema::table('solicitacoes_exames_laboratoriais', function (Blueprint $table) {
            $table->dropColumn([
                'numero_rupe',
                'numero_dc',
                'valor_rupe',
                'codigo_imposto_rupe',
                'data_vencimento_rupe',
                'rupe_gerado',
                'estado_rupe',
                'data_geracao_rupe'
            ]);
        });
    }
};

