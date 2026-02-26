<?php

namespace App\Jobs;

use App\Models\Consulta;
use App\Services\SmsService;
use App\Services\YeastarService;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\Log;

class FazerChamadaLembreteJob implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    protected $consulta;
    protected $tipo; // lembrete, confirmacao
    protected $usuarioId;
    protected $hospitalId;

    /**
     * Create a new job instance.
     * 
     * @param Consulta $consulta
     * @param string $tipo Tipo de chamada: 'lembrete' ou 'confirmacao'
     * @param int|null $usuarioId
     * @param int|null $hospitalId
     */
    public function __construct(Consulta $consulta, string $tipo = 'lembrete', ?int $usuarioId = null, ?int $hospitalId = null)
    {
        $this->consulta = $consulta;
        $this->tipo = $tipo;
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
            $this->consulta->load(['paciente', 'medico', 'medico.especialidades', 'hospital']);

            $paciente = $this->consulta->paciente;
            if (!$paciente || !$paciente->telefone) {
                Log::warning('Paciente sem telefone, não é possível fazer chamada de lembrete', [
                    'consulta_id' => $this->consulta->id,
                    'paciente_id' => $paciente->id ?? null,
                ]);
                return;
            }

            // Formatar número de telefone
            $telefone = $this->formatarTelefone($paciente->telefone);
            if (!$telefone) {
                Log::warning('Número de telefone inválido para chamada de lembrete', [
                    'consulta_id' => $this->consulta->id,
                    'telefone' => $paciente->telefone,
                ]);
                return;
            }

            // Extrair dados da consulta
            $nomePaciente = $paciente->nome ?? 'Paciente';
            $primeiroNome = explode(' ', $nomePaciente)[0];
            
            $dataConsulta = \Carbon\Carbon::parse($this->consulta->data_consulta);
            $dataFormatada = $dataConsulta->format('d \d\e F');
            $diaSemana = $this->getDiaSemana($dataConsulta->dayOfWeek);
            
            $horaConsulta = $this->consulta->hora_consulta;
            if (strlen($horaConsulta) > 5) {
                $horaConsulta = substr($horaConsulta, 0, 5); // "08:00:00" -> "08:00"
            }
            
            $medico = $this->consulta->medico;
            $nomeMedico = $medico->nome ?? 'o médico';
            $especialidade = $medico->especialidades->first()->nome ?? $medico->especialidade ?? 'consulta médica';
            
            $hospital = $this->consulta->hospital;
            $nomeHospital = $hospital->nome ?? 'o hospital';

            // Gerar mensagem TTS dinâmica
            $mensagemTts = $this->gerarMensagemTts(
                $primeiroNome,
                $diaSemana,
                $dataFormatada,
                $horaConsulta,
                $nomeMedico,
                $especialidade,
                $nomeHospital
            );

            $observacoes = sprintf(
                '%s - Paciente: %s, Data: %s, Hora: %s, Médico: %s, Especialidade: %s, Hospital: %s',
                ucfirst($this->tipo),
                $nomePaciente,
                $dataFormatada,
                $horaConsulta,
                $nomeMedico,
                $especialidade,
                $nomeHospital
            );

            Log::info('Iniciando chamada de ' . $this->tipo . ' com TTS dinâmico', [
                'consulta_id' => $this->consulta->id,
                'paciente' => $nomePaciente,
                'telefone' => $telefone,
                'mensagem_tts' => $mensagemTts,
            ]);

            // Fazer chamada via Yeastar com TTS
            if (config('yeastar.enabled', false)) {
                $result = $yeastarService->fazerChamada(
                    $telefone,
                    $paciente->id,
                    $this->consulta->id,
                    $this->usuarioId,
                    $this->hospitalId ?? $this->consulta->hospital_id,
                    $this->tipo,
                    $observacoes,
                    null, // mensagemAudio
                    $mensagemTts // mensagemTexto para TTS
                );

                if ($result['success']) {
                    Log::info('Chamada de ' . $this->tipo . ' iniciada com sucesso', [
                        'consulta_id' => $this->consulta->id,
                        'paciente_id' => $paciente->id,
                        'telefone' => $telefone,
                        'call_id' => $result['call_id'] ?? null,
                    ]);
                    
                    // Atualizar consulta com flag de lembrete enviado
                    if ($this->tipo === 'lembrete') {
                        $this->consulta->update([
                            'lembrete_chamada_enviado' => true,
                            'lembrete_chamada_data' => now(),
                        ]);
                    }
                } else {
                    Log::warning('Falha ao iniciar chamada de ' . $this->tipo, [
                        'consulta_id' => $this->consulta->id,
                        'paciente_id' => $paciente->id,
                        'telefone' => $telefone,
                        'erro' => $result['error'] ?? 'Erro desconhecido',
                    ]);
                }
            } else {
                Log::info('Yeastar não habilitado, chamada de ' . $this->tipo . ' não realizada', [
                    'consulta_id' => $this->consulta->id,
                ]);
            }

        } catch (\Exception $e) {
            Log::error('Erro ao processar chamada de ' . $this->tipo, [
                'consulta_id' => $this->consulta->id,
                'erro' => $e->getMessage(),
                'trace' => $e->getTraceAsString(),
            ]);
        }
    }

    /**
     * Gerar mensagem TTS personalizada
     */
    protected function gerarMensagemTts(
        string $nome,
        string $diaSemana,
        string $data,
        string $hora,
        string $medico,
        string $especialidade,
        string $hospital
    ): string {
        if ($this->tipo === 'confirmacao') {
            return sprintf(
                "Olá %s. Esta é uma chamada do %s para confirmar a sua consulta. " .
                "Você tem uma consulta de %s marcada para %s, dia %s, às %s horas, " .
                "com o doutor %s. " .
                "Por favor, confirme a sua presença ou entre em contacto connosco para reagendar. " .
                "Obrigado.",
                $nome,
                $hospital,
                $especialidade,
                $diaSemana,
                $data,
                $hora,
                $medico
            );
        }

        // Lembrete padrão
        return sprintf(
            "Olá %s. Esta é uma chamada do %s para lembrar da sua consulta. " .
            "Você tem uma consulta de %s agendada para %s, dia %s, às %s horas, " .
            "com o doutor %s. " .
            "Por favor, compareça no horário marcado. " .
            "Obrigado e até breve.",
            $nome,
            $hospital,
            $especialidade,
            $diaSemana,
            $data,
            $hora,
            $medico
        );
    }

    /**
     * Obter nome do dia da semana em português
     */
    protected function getDiaSemana(int $dia): string
    {
        $dias = [
            0 => 'domingo',
            1 => 'segunda-feira',
            2 => 'terça-feira',
            3 => 'quarta-feira',
            4 => 'quinta-feira',
            5 => 'sexta-feira',
            6 => 'sábado',
        ];
        return $dias[$dia] ?? '';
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
