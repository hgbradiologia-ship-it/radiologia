<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Schema;
use App\Models\Paciente;

class ApagarTodosPacientes extends Command
{
    protected $signature = 'pacientes:apagar-todos {--confirmar : Confirmar automaticamente sem pedir confirmação}';

    protected $description = 'Apaga todos os pacientes e todos os dados relacionados (consultas, triagens, atendimentos, exames, etc.)';

    public function handle()
    {
        $totalPacientes = Paciente::count();

        if ($totalPacientes === 0) {
            $this->info('Não há pacientes para apagar.');
            return 0;
        }

        $this->warn("⚠️  ATENÇÃO: Esta operação irá apagar TODOS os {$totalPacientes} paciente(s) e TODOS os dados relacionados!");
        $this->warn('Serão removidos: consultas, triagens, atendimentos, solicitações de exames, resultados de exames, vínculos com campanhas.');
        $this->warn('Chamadas (yeastar/voz) terão paciente_id definido como nulo.');
        $this->warn('Esta ação NÃO pode ser desfeita!');
        $this->newLine();

        $this->info('Resumo dos dados que serão afetados:');
        $consultas = Schema::hasTable('consultas') ? DB::table('consultas')->count() : 0;
        $triagens = Schema::hasTable('triagens') ? DB::table('triagens')->count() : 0;
        $atendimentos = Schema::hasTable('atendimentos') ? DB::table('atendimentos')->count() : 0;
        $solicitacoes = Schema::hasTable('solicitacoes_exames_laboratoriais') ? DB::table('solicitacoes_exames_laboratoriais')->count() : 0;
        $exameResultados = Schema::hasTable('exame_resultados') ? DB::table('exame_resultados')->count() : 0;
        $campanhaConsulta = Schema::hasTable('campanha_consulta') ? DB::table('campanha_consulta')->count() : 0;

        $this->line("  - Pacientes: {$totalPacientes}");
        $this->line("  - Consultas: {$consultas}");
        $this->line("  - Triagens: {$triagens}");
        $this->line("  - Atendimentos: {$atendimentos}");
        $this->line("  - Solicitações de exames: {$solicitacoes}");
        $this->line("  - Resultados de exames: {$exameResultados}");
        $this->line("  - Vínculos campanha-consulta: {$campanhaConsulta}");
        $this->newLine();

        if (!$this->option('confirmar')) {
            $confirmacao = $this->ask('Digite "APAGAR" para confirmar (ou qualquer outra coisa para cancelar):');
            if (strtoupper(trim($confirmacao)) !== 'APAGAR') {
                $this->info('Operação cancelada.');
                return 0;
            }
        }

        try {
            DB::beginTransaction();

            $this->info('Apagando todos os pacientes (os dados relacionados serão removidos em cascata)...');
            $deleted = Paciente::query()->delete();
            DB::commit();

            $this->newLine();
            $this->info("✅ {$deleted} paciente(s) e todos os dados relacionados foram apagados com sucesso.");

            Log::info('Todos os pacientes e dados relacionados foram apagados via comando artisan', [
                'total_pacientes' => $deleted,
            ]);

            return 0;
        } catch (\Exception $e) {
            DB::rollBack();
            $this->error('Erro ao apagar pacientes: ' . $e->getMessage());
            Log::error('Erro ao apagar todos os pacientes', [
                'erro' => $e->getMessage(),
                'trace' => $e->getTraceAsString(),
            ]);
            return 1;
        }
    }
}
