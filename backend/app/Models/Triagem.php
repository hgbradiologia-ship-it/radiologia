<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Triagem extends Model
{
    use HasFactory;

    protected $table = 'triagens';

    protected $fillable = [
        'paciente_id',
        'usuario_id',
        'hospital_id',
        'data_triagem',
        'hora_triagem',
        'queixa_principal',
        'pressao_arterial',
        'frequencia_cardiaca',
        'frequencia_respiratoria',
        'temperatura',
        'saturacao_oxigenio',
        'nivel_prioridade',
        'observacoes',
        'status',
        'destino',
        'atendimento_id',
        'consulta_id',
    ];

    protected $casts = [
        'data_triagem' => 'date',
    ];

    public function paciente()
    {
        return $this->belongsTo(Paciente::class);
    }

    public function usuario()
    {
        return $this->belongsTo(User::class, 'usuario_id');
    }

    public function hospital()
    {
        return $this->belongsTo(Hospital::class);
    }

    public function atendimento()
    {
        return $this->belongsTo(Atendimento::class);
    }

    public function consulta()
    {
        return $this->belongsTo(Consulta::class);
    }
}
