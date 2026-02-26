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
        // Adicionar 'enfermeiro' ao enum de roles (incluindo admin_master que já existe)
        DB::statement("ALTER TABLE users MODIFY COLUMN role ENUM('admin_master', 'admin', 'gestor', 'atendente', 'medico', 'enfermeiro') DEFAULT 'atendente'");
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        // Remover 'enfermeiro' do enum de roles (mantendo admin_master)
        DB::statement("ALTER TABLE users MODIFY COLUMN role ENUM('admin_master', 'admin', 'gestor', 'atendente', 'medico') DEFAULT 'atendente'");
    }
};
