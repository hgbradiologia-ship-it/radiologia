<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Atendimento extends Model
{
    use HasFactory;

    protected $fillable = [
        'paciente_id',
        'medico_id',
        'enfermeiro_id',
        'hospital_id',
        'usuario_id',
        'data_atendimento',
        'hora_atendimento',
        'tipo_atendimento',
        'status',
        'queixa_principal',
        'historia_doenca_atual',
        'historia_patologica_pregressa',
        'historia_familiar',
        'historia_social',
        'exame_fisico',
        'pressao_arterial',
        'frequencia_cardiaca',
        'frequencia_respiratoria',
        'temperatura',
        'peso',
        'altura',
        'diagnostico',
        'conduta',
        'prescricao',
        'procedimentos',
        'observacoes',
    ];

    protected $casts = [
        'data_atendimento' => 'date',
    ];

    public function paciente()
    {
        return $this->belongsTo(Paciente::class);
    }

    public function medico()
    {
        return $this->belongsTo(Medico::class);
    }

    public function enfermeiro()
    {
        return $this->belongsTo(Enfermeiro::class);
    }

    public function hospital()
    {
        return $this->belongsTo(Hospital::class);
    }

    public function usuario()
    {
        return $this->belongsTo(User::class, 'usuario_id');
    }

    public function solicitacoesExames()
    {
        return $this->hasMany(SolicitacaoExameLaboratorio::class, 'atendimento_id');
    }

    public function historico()
    {
        return $this->hasMany(AtendimentoHistorico::class)->orderBy('created_at', 'desc');
    }

    public function triagem()
    {
        return $this->hasOne(Triagem::class);
    }
}
