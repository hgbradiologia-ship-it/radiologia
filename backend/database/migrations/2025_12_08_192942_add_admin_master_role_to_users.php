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
        // Alterar o enum da coluna role para incluir 'admin_master'
        DB::statement("ALTER TABLE users MODIFY COLUMN role ENUM('admin_master', 'admin', 'gestor', 'atendente', 'medico') DEFAULT 'atendente'");
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        // Reverter para o enum anterior
        DB::statement("ALTER TABLE users MODIFY COLUMN role ENUM('admin', 'gestor', 'atendente', 'medico') DEFAULT 'atendente'");
    }
};
