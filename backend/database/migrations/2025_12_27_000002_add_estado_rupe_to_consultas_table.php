<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('consultas', function (Blueprint $table) {
            $table->string('estado_rupe', 1)->nullable()->after('rupe_pago')->comment('E=EMITIDA, P=PAGA, C=CANCELADA, A=ANULADA');
            $table->string('estado_rupe_descricao', 50)->nullable()->after('estado_rupe');
        });
    }

    public function down(): void
    {
        Schema::table('consultas', function (Blueprint $table) {
            $table->dropColumn(['estado_rupe', 'estado_rupe_descricao']);
        });
    }
};

