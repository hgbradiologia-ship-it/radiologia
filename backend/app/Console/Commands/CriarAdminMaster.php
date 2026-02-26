<?php

namespace App\Console\Commands;

use App\Models\User;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Hash;

class CriarAdminMaster extends Command
{
    protected $signature = 'user:create-admin-master';
    protected $description = 'Cria ou atualiza o usuário Admin Master';

    public function handle()
    {
        $email = 'admin_master@sitehmx.com';
        $password = 'password';

        $user = User::updateOrCreate(
            ['email' => $email],
            [
                'name' => 'Administrador Master',
                'password' => Hash::make($password),
                'role' => 'admin_master',
                'hospital_id' => null,
            ]
        );

        $this->info('✅ Admin Master criado/atualizado com sucesso!');
        $this->line('');
        $this->line('📋 Credenciais de Acesso:');
        $this->line('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
        $this->line("📧 Email: {$email}");
        $this->line("🔑 Senha: {$password}");
        $this->line('👤 Role: admin_master');
        $this->line('🏥 Hospital: Nenhum (acesso global)');
        $this->line('🌐 URL de Login: http://102.219.124.188/gestao/login');
        $this->line('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
        $this->line('');
        $this->warn('⚠️  IMPORTANTE: Altere a senha após o primeiro login!');

        return Command::SUCCESS;
    }
}
