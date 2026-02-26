<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Schema;
use App\Models\Hospital;

class ApagarHospitaisExcetoMoxico extends Command
{
    /**
     * The name and signature of the console command.
     *
     * @var string
     */
    protected $signature = 'hospitais:apagar-exceto-moxico {--confirmar : Confirmar automaticamente sem pedir confirmação}';

    /**
     * The console command description.
     *
     * @var string
     */
    protected $description = 'Apaga todos os hospitais e dados relacionados, exceto HOSPITAL GERAL DO MOXICO';

    /**
     * Execute the console command.
     */
    public function handle()
    {
        // Buscar o hospital que deve ser preservado
        $hospitalMoxico = Hospital::where('nome', 'LIKE', '%HOSPITAL GERAL DO MOXICO%')
            ->orWhere('nome', 'LIKE', '%HOSPITAL GERAL DE MOXICO%')
            ->orWhere('nome', 'LIKE', '%MOXICO%')
            ->first();

        if (!$hospitalMoxico) {
            $this->error('❌ Hospital "HOSPITAL GERAL DO MOXICO" não encontrado!');
            $this->info('Por favor, verifique se o hospital existe no banco de dados.');
            return 1;
        }

        $hospitalMoxicoId = $hospitalMoxico->id;
        $hospitalMoxicoNome = $hospitalMoxico->nome;

        $this->info("🏥 Hospital a ser preservado: ID {$hospitalMoxicoId} - {$hospitalMoxicoNome}");

        // Contar hospitais que serão deletados
        $hospitaisParaDeletar = Hospital::where('id', '!=', $hospitalMoxicoId)->count();
        
        if ($hospitaisParaDeletar === 0) {
            $this->info('✅ Não há outros hospitais para deletar.');
            return 0;
        }

        $this->warn("⚠️  ATENÇÃO: Esta operação irá deletar {$hospitaisParaDeletar} hospital(is) e TODOS os dados relacionados!");
        $this->warn("⚠️  Esta ação NÃO pode ser desfeita!");

        // Contar dados relacionados
        $this->info("\n📊 Dados relacionados que serão afetados:");
        
        $contadores = $this->contarDadosRelacionados($hospitalMoxicoId);
        
        foreach ($contadores as $tabela => $quantidade) {
            if ($quantidade > 0) {
                $this->line("  - {$tabela}: {$quantidade} registro(s)");
            }
        }

        // Pedir confirmação
        if (!$this->option('confirmar')) {
            $confirmacao = $this->ask('Digite "SIM" para confirmar (ou qualquer outra coisa para cancelar):');
            
            if (strtoupper(trim($confirmacao)) !== 'SIM') {
                $this->info('❌ Operação cancelada.');
                return 0;
            }
        }

        try {
            DB::beginTransaction();

            $this->info("\n🗑️  Iniciando exclusão...\n");

            // 1. Deletar dados relacionados primeiro (respeitando foreign keys)
            
            // Tabelas com cascade (serão deletadas automaticamente, mas vamos fazer manualmente para logs)
            $this->deletarDadosRelacionados($hospitalMoxicoId);

            // 2. Atualizar registros com set null para o hospital preservado
            $this->atualizarRegistrosComSetNull($hospitalMoxicoId);

            // 3. Deletar os hospitais
            $this->info("Deletando {$hospitaisParaDeletar} hospital(is)...");
            $deletados = Hospital::where('id', '!=', $hospitalMoxicoId)->delete();
            
            DB::commit();

            $this->info("\n✅ {$deletados} hospital(is) deletado(s) com sucesso!");
            $this->info("✅ Hospital preservado: {$hospitalMoxicoNome} (ID: {$hospitalMoxicoId})");

            Log::info("Hospitais deletados exceto MOXICO", [
                'hospital_preservado_id' => $hospitalMoxicoId,
                'hospital_preservado_nome' => $hospitalMoxicoNome,
                'hospitais_deletados' => $deletados,
            ]);

            return 0;

        } catch (\Exception $e) {
            DB::rollBack();
            
            $this->error("❌ Erro ao deletar hospitais: " . $e->getMessage());
            $this->error("Stack trace: " . $e->getTraceAsString());
            
            Log::error('Erro ao deletar hospitais exceto MOXICO', [
                'erro' => $e->getMessage(),
                'trace' => $e->getTraceAsString(),
            ]);
            
            return 1;
        }
    }

    /**
     * Contar dados relacionados aos hospitais que serão deletados
     */
    private function contarDadosRelacionados($hospitalMoxicoId)
    {
        $contadores = [];

        // Tabelas com cascade
        if (Schema::hasTable('campanhas')) {
            $contadores['campanhas'] = DB::table('campanhas')
                ->where('hospital_id', '!=', $hospitalMoxicoId)
                ->count();
        }
        
        if (Schema::hasTable('hospital_especialidade')) {
            $contadores['hospital_especialidade'] = DB::table('hospital_especialidade')
                ->where('hospital_id', '!=', $hospitalMoxicoId)
                ->count();
        }
        
        if (Schema::hasTable('medico_hospital')) {
            $contadores['medico_hospital'] = DB::table('medico_hospital')
                ->where('hospital_id', '!=', $hospitalMoxicoId)
                ->count();
        }
        
        if (Schema::hasTable('medico_horarios')) {
            $contadores['medico_horarios'] = DB::table('medico_horarios')
                ->where('hospital_id', '!=', $hospitalMoxicoId)
                ->count();
        }
        
        if (Schema::hasTable('atendimentos')) {
            $contadores['atendimentos'] = DB::table('atendimentos')
                ->where('hospital_id', '!=', $hospitalMoxicoId)
                ->count();
        }
        
        if (Schema::hasTable('triagens')) {
            $contadores['triagens'] = DB::table('triagens')
                ->where('hospital_id', '!=', $hospitalMoxicoId)
                ->count();
        }
        
        if (Schema::hasTable('solicitacoes_exames_laboratoriais')) {
            $contadores['solicitacoes_exames_laboratoriais'] = DB::table('solicitacoes_exames_laboratoriais')
                ->where('hospital_id', '!=', $hospitalMoxicoId)
                ->count();
        }
        
        if (Schema::hasTable('enfermeiros')) {
            $contadores['enfermeiros'] = DB::table('enfermeiros')
                ->where('hospital_id', '!=', $hospitalMoxicoId)
                ->count();
        }
        
        if (Schema::hasTable('vagas_extras')) {
            $contadores['vagas_extras'] = DB::table('vagas_extras')
                ->where('hospital_id', '!=', $hospitalMoxicoId)
                ->count();
        }
        
        if (Schema::hasTable('configuracoes_sistema')) {
            $contadores['configuracoes_sistema'] = DB::table('configuracoes_sistema')
                ->where('hospital_id', '!=', $hospitalMoxicoId)
                ->count();
        }
        
        if (Schema::hasTable('pdf_configuracoes')) {
            $contadores['pdf_configuracoes'] = DB::table('pdf_configuracoes')
                ->where('hospital_id', '!=', $hospitalMoxicoId)
                ->count();
        }
        
        if (Schema::hasTable('idade_pagamento_intervals')) {
            $contadores['idade_pagamento_intervals'] = DB::table('idade_pagamento_intervals')
                ->where('hospital_id', '!=', $hospitalMoxicoId)
                ->count();
        }
        
        if (Schema::hasTable('campanha_compartilhamentos')) {
            $contadores['campanha_compartilhamentos'] = DB::table('campanha_compartilhamentos')
                ->where('hospital_id', '!=', $hospitalMoxicoId)
                ->count();
        }

        // Tabelas com set null (serão atualizadas)
        if (Schema::hasTable('users')) {
            $contadores['users'] = DB::table('users')
                ->where('hospital_id', '!=', $hospitalMoxicoId)
                ->whereNotNull('hospital_id')
                ->count();
        }
        
        if (Schema::hasTable('medicos')) {
            $contadores['medicos'] = DB::table('medicos')
                ->where('hospital_id', '!=', $hospitalMoxicoId)
                ->whereNotNull('hospital_id')
                ->count();
        }
        
        if (Schema::hasTable('consultas')) {
            $contadores['consultas'] = DB::table('consultas')
                ->where(function($query) use ($hospitalMoxicoId) {
                    $query->where('hospital_id', '!=', $hospitalMoxicoId)
                          ->whereNotNull('hospital_id')
                          ->orWhere('hospital_destino_id', '!=', $hospitalMoxicoId)
                          ->whereNotNull('hospital_destino_id');
                })
                ->count();
        }
        
        if (Schema::hasTable('audit_logs')) {
            $contadores['audit_logs'] = DB::table('audit_logs')
                ->where('hospital_id', '!=', $hospitalMoxicoId)
                ->whereNotNull('hospital_id')
                ->count();
        }
        
        if (Schema::hasTable('chamadas')) {
            $contadores['chamadas'] = DB::table('chamadas')
                ->where('hospital_id', '!=', $hospitalMoxicoId)
                ->whereNotNull('hospital_id')
                ->count();
        }
        
        if (Schema::hasTable('chamadas_yeastar')) {
            $contadores['chamadas_yeastar'] = DB::table('chamadas_yeastar')
                ->where('hospital_id', '!=', $hospitalMoxicoId)
                ->whereNotNull('hospital_id')
                ->count();
        }

        return $contadores;
    }

    /**
     * Deletar dados relacionados com cascade
     */
    private function deletarDadosRelacionados($hospitalMoxicoId)
    {
        $tabelasCascade = [
            'campanhas',
            'hospital_especialidade',
            'medico_hospital',
            'medico_horarios',
            'atendimentos',
            'triagens',
            'solicitacoes_exames_laboratoriais',
            'enfermeiros',
            'vagas_extras',
            'configuracoes_sistema',
            'pdf_configuracoes',
            'idade_pagamento_intervals',
            'campanha_compartilhamentos',
        ];

        foreach ($tabelasCascade as $tabela) {
            if (Schema::hasTable($tabela)) {
                $deletados = DB::table($tabela)
                    ->where('hospital_id', '!=', $hospitalMoxicoId)
                    ->delete();
                
                if ($deletados > 0) {
                    $this->line("  ✓ {$tabela}: {$deletados} registro(s) deletado(s)");
                }
            }
        }
    }

    /**
     * Atualizar registros com set null
     */
    private function atualizarRegistrosComSetNull($hospitalMoxicoId)
    {
        $this->info("Atualizando registros com set null...");

        // Users - alguns podem ter restrict, então vamos atualizar para o hospital preservado primeiro
        if (Schema::hasTable('users')) {
            $users = DB::table('users')
                ->where('hospital_id', '!=', $hospitalMoxicoId)
                ->whereNotNull('hospital_id')
                ->where('role', '!=', 'admin_master') // admin_master pode ter null
                ->count();
            
            if ($users > 0) {
                // Atualizar para o hospital preservado (ou null se for admin_master)
                DB::table('users')
                    ->where('hospital_id', '!=', $hospitalMoxicoId)
                    ->whereNotNull('hospital_id')
                    ->where('role', '!=', 'admin_master')
                    ->update(['hospital_id' => $hospitalMoxicoId]);
                
                $this->line("  ✓ users: {$users} registro(s) atualizado(s) para hospital preservado");
            }
        }

        // Medicos
        if (Schema::hasTable('medicos')) {
            $medicos = DB::table('medicos')
                ->where('hospital_id', '!=', $hospitalMoxicoId)
                ->whereNotNull('hospital_id')
                ->update(['hospital_id' => null]);
            
            if ($medicos > 0) {
                $this->line("  ✓ medicos: {$medicos} registro(s) atualizado(s)");
            }
        }

        // Consultas (hospital_id e hospital_destino_id)
        if (Schema::hasTable('consultas')) {
            $consultas1 = DB::table('consultas')
                ->where('hospital_id', '!=', $hospitalMoxicoId)
                ->whereNotNull('hospital_id')
                ->update(['hospital_id' => null]);
            
            $consultas2 = DB::table('consultas')
                ->where('hospital_destino_id', '!=', $hospitalMoxicoId)
                ->whereNotNull('hospital_destino_id')
                ->update(['hospital_destino_id' => null]);
            
            if ($consultas1 > 0 || $consultas2 > 0) {
                $this->line("  ✓ consultas: " . ($consultas1 + $consultas2) . " registro(s) atualizado(s)");
            }
        }

        // Audit logs
        if (Schema::hasTable('audit_logs')) {
            $auditLogs = DB::table('audit_logs')
                ->where('hospital_id', '!=', $hospitalMoxicoId)
                ->whereNotNull('hospital_id')
                ->update(['hospital_id' => null]);
            
            if ($auditLogs > 0) {
                $this->line("  ✓ audit_logs: {$auditLogs} registro(s) atualizado(s)");
            }
        }

        // Chamadas
        if (Schema::hasTable('chamadas')) {
            $chamadas = DB::table('chamadas')
                ->where('hospital_id', '!=', $hospitalMoxicoId)
                ->whereNotNull('hospital_id')
                ->update(['hospital_id' => null]);
            
            if ($chamadas > 0) {
                $this->line("  ✓ chamadas: {$chamadas} registro(s) atualizado(s)");
            }
        }

        // Chamadas Yeastar
        if (Schema::hasTable('chamadas_yeastar')) {
            $chamadasYeastar = DB::table('chamadas_yeastar')
                ->where('hospital_id', '!=', $hospitalMoxicoId)
                ->whereNotNull('hospital_id')
                ->update(['hospital_id' => null]);
            
            if ($chamadasYeastar > 0) {
                $this->line("  ✓ chamadas_yeastar: {$chamadasYeastar} registro(s) atualizado(s)");
            }
        }
    }
}
