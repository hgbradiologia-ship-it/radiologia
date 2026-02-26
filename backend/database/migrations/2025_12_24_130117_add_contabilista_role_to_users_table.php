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
        // Adicionar 'contabilista' ao enum de roles
        DB::statement("ALTER TABLE users MODIFY COLUMN role ENUM('admin_master', 'admin', 'gestor', 'atendente', 'medico', 'enfermeiro', 'contabilista') DEFAULT 'atendente'");
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        // Remover 'contabilista' do enum de roles
        DB::statement("ALTER TABLE users MODIFY COLUMN role ENUM('admin_master', 'admin', 'gestor', 'atendente', 'medico', 'enfermeiro') DEFAULT 'atendente'");
    }
};
