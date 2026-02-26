<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
use App\Models\User;
use App\Models\Hospital;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        // Primeiro, atualizar usuários sem hospital_id (exceto admin_master que não precisa)
        $usersWithoutHospital = User::whereNull('hospital_id')
            ->where('role', '!=', 'admin_master')
            ->get();
        
        foreach ($usersWithoutHospital as $user) {
            $hospitalId = null;
            
            // Se for médico, pegar hospital do médico
            if ($user->role === 'medico' && $user->medico_id) {
                $medico = \App\Models\Medico::find($user->medico_id);
                if ($medico && $medico->hospital_id) {
                    $hospitalId = $medico->hospital_id;
                }
            }
            
            // Se ainda não tem hospital_id, buscar baseado no role
            if (!$hospitalId) {
                if ($user->role === 'admin') {
                    // Buscar primeiro hospital central
                    $hospital = Hospital::where('tipo', 'central')->where('ativo', true)->first();
                    if ($hospital) {
                        $hospitalId = $hospital->id;
                    }
                } elseif ($user->role === 'gestor') {
                    // Buscar primeiro hospital municipal
                    $hospital = Hospital::where('tipo', 'municipal')->where('ativo', true)->first();
                    if ($hospital) {
                        $hospitalId = $hospital->id;
                    }
                } else {
                    // Para atendente ou outros, buscar qualquer hospital ativo
                    $hospital = Hospital::where('ativo', true)->first();
                    if ($hospital) {
                        $hospitalId = $hospital->id;
                    }
                }
            }
            
            // Se ainda não encontrou hospital, criar um padrão ou usar o primeiro disponível
            if (!$hospitalId) {
                $hospital = Hospital::first();
                if ($hospital) {
                    $hospitalId = $hospital->id;
                }
            }
            
            // Atualizar usuário com hospital_id
            if ($hospitalId) {
                $user->update(['hospital_id' => $hospitalId]);
            }
        }
        
        // Manter hospital_id como nullable para permitir admin_master ter NULL
        // A validação será feita no UserController (apenas admin_master pode ter NULL)
        // Não precisamos alterar a coluna, apenas garantir que todos os outros usuários tenham hospital_id
        
        // Recriar a foreign key constraint com RESTRICT (não permite deletar hospital se houver usuários)
        // Primeiro remover a constraint existente se houver
        try {
            Schema::table('users', function (Blueprint $table) {
                $table->dropForeign(['hospital_id']);
            });
        } catch (\Exception $e) {
            // Se não existir, continuar
        }
        
        Schema::table('users', function (Blueprint $table) {
            $table->foreign('hospital_id')->references('id')->on('hospitais')->onDelete('restrict');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        // Remover a foreign key constraint
        Schema::table('users', function (Blueprint $table) {
            $table->dropForeign(['hospital_id']);
        });
        
        // Alterar a coluna para nullable
        Schema::table('users', function (Blueprint $table) {
            $table->foreignId('hospital_id')->nullable()->change();
        });
        
        // Recriar a foreign key constraint original com SET NULL
        Schema::table('users', function (Blueprint $table) {
            $table->foreign('hospital_id')->references('id')->on('hospitais')->onDelete('set null');
        });
    }
};
