<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class SolicitacaoExameLaboratorio extends Model
{
    use HasFactory;

    protected $table = 'solicitacoes_exames_laboratoriais';

    protected $fillable = [
        'bulk_group_id',
        'consulta_id',
        'atendimento_id',
        'paciente_id',
        'exame_id',
        'medico_solicitante_id',
        'usuario_triagem_id',
        'hospital_id',
        'data_solicitacao',
        'data_prevista_realizacao',
        'data_agendamento_laboratorio',
        'turno_agendamento',
        'data_realizacao',
        'data_resultado',
        'data_triagem',
        'status',
        'observacoes',
        'motivo_recusa',
        'resultado',
        'arquivo_resultado',
        'urgente',
        'numero_rupe',
        'numero_dc',
        'valor_rupe',
        'codigo_imposto_rupe',
        'data_vencimento_rupe',
        'rupe_gerado',
        'estado_rupe',
        'data_geracao_rupe',
    ];

    protected $casts = [
        'data_solicitacao' => 'date',
        'data_prevista_realizacao' => 'date',
        'data_agendamento_laboratorio' => 'date',
        'data_realizacao' => 'date',
        'data_resultado' => 'date',
        'data_triagem' => 'datetime',
        'data_vencimento_rupe' => 'date',
        'data_geracao_rupe' => 'datetime',
        'urgente' => 'boolean',
        'rupe_gerado' => 'boolean',
        'valor_rupe' => 'decimal:2',
    ];

    public function consulta()
    {
        return $this->belongsTo(Consulta::class);
    }

    public function atendimento()
    {
        return $this->belongsTo(Atendimento::class);
    }

    public function paciente()
    {
        return $this->belongsTo(Paciente::class);
    }

    public function exame()
    {
        return $this->belongsTo(Exame::class);
    }

    public function medicoSolicitante()
    {
        return $this->belongsTo(Medico::class, 'medico_solicitante_id');
    }

    public function hospital()
    {
        return $this->belongsTo(Hospital::class);
    }

    public function usuarioTriagem()
    {
        return $this->belongsTo(User::class, 'usuario_triagem_id');
    }

    /**
     * Scope para buscar apenas exames que precisam de triagem (solicitados pelo médico)
     * Aceita tanto 'solicitado_medico' quanto 'solicitado' para compatibilidade
     */
    public function scopePendentesTriagem($query)
    {
        return $query->whereIn('status', ['solicitado_medico', 'solicitado']);
    }

    /**
     * Scope para buscar exames aceitos ou agendados (na fila do laboratório)
     */
    public function scopeNaFilaLaboratorio($query)
    {
        return $query->whereIn('status', ['aceite_laboratorio', 'agendado_laboratorio', 'em_processamento']);
    }

    /**
     * Scope para buscar exames recusados
     */
    public function scopeRecusados($query)
    {
        return $query->where('status', 'nao_realizado_indisponibilidade');
    }

    /**
     * Verifica se o exame pode ser triado (está em estado solicitado_medico ou solicitado)
     */
    public function podeSerTriado(): bool
    {
        return in_array($this->status, ['solicitado_medico', 'solicitado']);
    }

    /**
     * Verifica se o exame está na fila do laboratório
     */
    public function estaNaFila(): bool
    {
        return in_array($this->status, ['aceite_laboratorio', 'agendado_laboratorio', 'em_processamento']);
    }

    protected $hidden = [];
    
    protected $appends = [];
}

