<?php

namespace App\Jobs;

use App\Models\Consulta;
use App\Models\Paciente;
use App\Services\SmsService;
use App\Services\YeastarService;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\Log;

class FazerChamadaCancelamentoJob implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    protected $consulta;
    protected $usuarioId;
    protected $hospitalId;

    /**
     * Create a new job instance.
     */
    public function __construct(Consulta $consulta, ?int $usuarioId = null, ?int $hospitalId = null)
    {
        $this->consulta = $consulta;
        $this->usuarioId = $usuarioId;
        $this->hospitalId = $hospitalId;
    }

    /**
     * Execute the job.
     */
    public function handle(SmsService $smsService, YeastarService $yeastarService): void
    {
        try {
            // Carregar relacionamentos
            $this->consulta->load(['paciente', 'medico', 'hospital']);

            $paciente = $this->consulta->paciente;
            if (!$paciente || !$paciente->telefone) {
                Log::warning('Paciente sem telefone, não é possível notificar cancelamento', [
                    'consulta_id' => $this->consulta->id,
                    'paciente_id' => $paciente->id ?? null,
                ]);
                return;
            }

            // Formatar número de telefone
            $telefone = $this->formatarTelefone($paciente->telefone);
            if (!$telefone) {
                Log::warning('Número de telefone inválido', [
                    'consulta_id' => $this->consulta->id,
                    'telefone' => $paciente->telefone,
                ]);
                return;
            }

            // Preparar mensagem
            $dataConsulta = \Carbon\Carbon::parse($this->consulta->data_consulta)->format('d/m/Y');
            $horaConsulta = $this->consulta->hora_consulta;
            $especialidade = $this->consulta->medico->especialidade ?? 'Especialidade';
            $hospitalNome = $this->consulta->hospital->nome ?? 'Hospital';

            $mensagemSms = sprintf(
                "A sua consulta foi cancelada.\n\nData: %s\nHora: %s\nEspecialidade: %s\nHospital: %s\n\nPara reagendar, entre em contato com o hospital.",
                $dataConsulta,
                $horaConsulta,
                $especialidade,
                $hospitalNome
            );

            $observacoes = sprintf(
                'Cancelamento de consulta - Data: %s, Hora: %s, Especialidade: %s, Hospital: %s',
                $dataConsulta,
                $horaConsulta,
                $especialidade,
                $hospitalNome
            );

            $mensagemAudio = "A sua consulta foi cancelada. Data: {$dataConsulta}, Hora: {$horaConsulta}, Especialidade: {$especialidade}, Hospital: {$hospitalNome}.";
            $mensagemTexto = $mensagemAudio; // Mesma mensagem, mas como texto para TTS dinâmico

            // 1. Enviar SMS (mais confiável)
            $smsResult = $smsService->send($telefone, $mensagemSms, [
                'consulta_id' => $this->consulta->id,
                'paciente_id' => $paciente->id,
                'tipo' => 'cancelamento',
            ]);

            if ($smsResult['success']) {
                Log::info('SMS de cancelamento enviado com sucesso', [
                    'consulta_id' => $this->consulta->id,
                    'paciente_id' => $paciente->id,
                    'telefone' => $telefone,
                ]);
            } else {
                Log::warning('Falha ao enviar SMS de cancelamento', [
                    'consulta_id' => $this->consulta->id,
                    'paciente_id' => $paciente->id,
                    'telefone' => $telefone,
                    'erro' => $smsResult['error'] ?? 'Erro desconhecido',
                ]);
            }

            // 2. Fazer chamada via Yeastar (opcional, se estiver habilitado)
            // Usa Yeastar com número angolano para todas as chamadas
            if (config('yeastar.enabled', false) && config('yeastar.auto_call_cancelamento', false)) {
                $result = $yeastarService->fazerChamada(
                    $telefone,
                    $paciente->id,
                    $this->consulta->id,
                    $this->usuarioId,
                    $this->hospitalId ?? $this->consulta->hospital_id,
                    'cancelamento',
                    $observacoes,
                    null, // mensagemAudio (opcional)
                    $mensagemTexto // mensagemTexto para converter em áudio via TTS no Yeastar
                );

                if ($result['success']) {
                    Log::info('Chamada automática de cancelamento iniciada com sucesso', [
                        'consulta_id' => $this->consulta->id,
                        'paciente_id' => $paciente->id,
                        'telefone' => $telefone,
                        'chamada_id' => $result['chamada_id'] ?? null,
                    ]);
                } else {
                    Log::warning('Falha ao iniciar chamada automática de cancelamento', [
                        'consulta_id' => $this->consulta->id,
                        'paciente_id' => $paciente->id,
                        'telefone' => $telefone,
                        'erro' => $result['error'] ?? 'Erro desconhecido',
                    ]);
                }
            }

        } catch (\Exception $e) {
            Log::error('Erro ao processar cancelamento de consulta', [
                'consulta_id' => $this->consulta->id,
                'erro' => $e->getMessage(),
                'trace' => $e->getTraceAsString(),
            ]);
        }
    }

    /**
     * Formatar número de telefone para padrão internacional
     */
    protected function formatarTelefone(string $telefone): ?string
    {
        // Remover tudo que não for dígito
        $telefone = preg_replace('/[^0-9]/', '', $telefone);

        // Se começar com 0, remover (Angola)
        if (str_starts_with($telefone, '0')) {
            $telefone = substr($telefone, 1);
        }

        // Se tiver 9 dígitos e não começar com 244, adicionar código do país
        if (strlen($telefone) === 9 && !str_starts_with($telefone, '244')) {
            $telefone = '244' . $telefone;
        }

        // Adicionar '+' se não tiver
        if (!str_starts_with($telefone, '+')) {
            $telefone = '+' . $telefone;
        }

        // Validar formato (deve ter pelo menos 9 dígitos após o +)
        if (preg_match('/^\+[1-9]\d{9,14}$/', $telefone)) {
            return $telefone;
        }

        return null;
    }
}
