<?php

namespace App\Console\Commands;

use App\Models\Paciente;
use App\Models\RaioXImagem;
use Carbon\Carbon;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

class SimularRaioXImagensCommand extends Command
{
    protected $signature = 'raio-x:simular
                            {--n=200 : Quantidade de imagens a gerar}
                            {--dias=365 : Intervalo de datas (últimos N dias)}
                            {--pacientes=30 : Quantidade de pacientes fictícios a criar/usar}
                            {--truncate : Limpar tabela raio_x_imagens antes de gerar}';

    protected $description = 'Gera dados fictícios em raio_x_imagens para testar paginação, filtros e pesquisa.';

    public function handle(): int
    {
        $n = max(1, (int) $this->option('n'));
        $dias = max(1, (int) $this->option('dias'));
        $nPacientes = max(0, (int) $this->option('pacientes'));
        $truncate = (bool) $this->option('truncate');

        if ($truncate) {
            $this->warn('A limpar tabela raio_x_imagens...');
            Schema::disableForeignKeyConstraints();
            DB::table('raio_x_imagens')->truncate();
            Schema::enableForeignKeyConstraints();
        }

        // Criar/obter pacientes fictícios (opcional). Mesmo sem paciente_id,
        // a listagem consegue agrupar/pesquisar via metadata.PatientName.
        $pacientes = [];
        if ($nPacientes > 0) {
            $this->info("A preparar {$nPacientes} paciente(s) fictício(s)...");
            $pacientes = $this->seedPacientes($nPacientes);
        }

        $modalidades = ['DX', 'CR', 'XR', 'RG'];
        $instituicoes = [
            'HGB sala 1',
            'HGB sala 2',
            'Hospital Municipal',
            'Centro de Imagiologia',
        ];
        $estudos = [
            'Tórax',
            'Cranio',
            'Membros Superiores',
            'Membros Inferiores',
            'Coluna Lombar',
            'Bacia',
            'Ombro',
            'Joelho',
        ];
        $series = [
            'AP',
            'LAT',
            'Oblíqua',
            'PA',
            'Axial',
        ];

        $this->info("A gerar {$n} registo(s) em raio_x_imagens...");

        $created = 0;
        $now = Carbon::now();

        for ($i = 0; $i < $n; $i++) {
            $dataExame = $now->copy()->subDays(random_int(0, $dias))->startOfDay();
            $hora = sprintf('%02d:%02d:%02d', random_int(0, 23), random_int(0, 59), random_int(0, 59));

            $modality = $modalidades[array_rand($modalidades)];
            $studyDesc = $estudos[array_rand($estudos)];
            $seriesDesc = $studyDesc . ' ' . $series[array_rand($series)];
            $inst = $instituicoes[array_rand($instituicoes)];

            $processado = random_int(1, 100) <= 45; // ~45% concluídos

            // Misturar: alguns associados a paciente real da base, outros só via metadata
            $paciente = null;
            if (!empty($pacientes) && random_int(1, 100) <= 60) {
                $paciente = $pacientes[array_rand($pacientes)];
            }

            $patientName = $paciente?->nome ?? $this->randomName();
            $patientId = $paciente?->nif ?? (string) random_int(10000000, 99999999);

            // IDs Orthanc fictícios (não precisam existir no Orthanc para testar UI/listagem)
            $orthancInstanceId = substr((string) Str::uuid(), 0, 64);
            $orthancStudyId = substr((string) Str::uuid(), 0, 64);
            $orthancSeriesId = substr((string) Str::uuid(), 0, 64);
            $orthancPatientId = substr((string) Str::uuid(), 0, 64);

            // created_at/updated_at coerentes (ordenamos por created_at na API)
            $createdAt = $dataExame->copy()->addSeconds(random_int(0, 86399));

            RaioXImagem::create([
                'hospital_id' => null,
                'paciente_id' => $paciente?->id,
                'consulta_id' => null,
                'orthanc_study_id' => $orthancStudyId,
                'orthanc_series_id' => $orthancSeriesId,
                'orthanc_instance_id' => $orthancInstanceId,
                'orthanc_patient_id' => $orthancPatientId,
                'study_instance_uid' => '1.2.826.0.1.3680043.2.1125.' . random_int(100000000, 999999999),
                'series_instance_uid' => '1.2.826.0.1.3680043.2.1125.' . random_int(100000000, 999999999),
                'modality' => $modality,
                'descricao' => $seriesDesc,
                'data_exame' => $dataExame->format('Y-m-d'),
                'hora_exame' => $hora,
                'processado' => $processado,
                'metadata' => [
                    'PatientName' => $patientName,
                    'PatientID' => $patientId,
                    'InstitutionName' => $inst,
                    'StudyDescription' => $studyDesc,
                    'SeriesDescription' => $seriesDesc,
                    'StudyDate' => $dataExame->format('Ymd'),
                    'StudyTime' => str_replace(':', '', $hora),
                ],
                'created_at' => $createdAt,
                'updated_at' => $createdAt,
            ]);

            $created++;
        }

        $this->info("Concluído. Criados: {$created} registo(s).");
        return self::SUCCESS;
    }

    private function seedPacientes(int $n): array
    {
        $out = [];
        for ($i = 0; $i < $n; $i++) {
            $nome = $this->randomName();
            $nif = (string) random_int(10000000, 99999999);
            $numeroPaciente = 'PA' . str_pad((string) random_int(1, 99999999), 8, '0', STR_PAD_LEFT);

            // Garantir numero_paciente único (é obrigatório e unique)
            $tries = 0;
            while (Paciente::where('numero_paciente', $numeroPaciente)->exists() && $tries < 50) {
                $numeroPaciente = 'PA' . str_pad((string) random_int(1, 99999999), 8, '0', STR_PAD_LEFT);
                $tries++;
            }

            $paciente = Paciente::create([
                'numero_paciente' => $numeroPaciente,
                'nome' => $nome,
                'nif' => substr($nif, 0, 14),
                'telefone' => null,
                'email' => null,
            ]);

            $out[] = $paciente;
        }

        return $out;
    }

    private function randomName(): string
    {
        $first = [
            'Maria', 'Ana', 'João', 'Pedro', 'José', 'Carlos', 'Paulo', 'Helena',
            'Sofia', 'Rita', 'Manuel', 'António', 'Júlia', 'Rui', 'Marta', 'Lúcia',
            'Ester', 'Eliane', 'Alfredo', 'Zaya',
        ];
        $last = [
            'Silva', 'Santos', 'Fernandes', 'Pereira', 'Costa', 'Mendes', 'Gomes', 'Ramos',
            'Rocha', 'Carvalho', 'André', 'Mateus', 'Venda', 'Capumbe', 'Benguela',
        ];

        return $first[array_rand($first)] . ' ' . $last[array_rand($last)];
    }
}

