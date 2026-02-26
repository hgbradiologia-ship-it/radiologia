<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class AtendimentoHistorico extends Model
{
    use HasFactory;

    protected $table = 'atendimento_historico';

    protected $fillable = [
        'atendimento_id',
        'usuario_id',
        'medico_id',
        'enfermeiro_id',
        'acao',
        'descricao',
        'dados_anteriores',
        'dados_novos',
    ];

    protected $casts = [
        'dados_anteriores' => 'array',
        'dados_novos' => 'array',
    ];

    public function atendimento()
    {
        return $this->belongsTo(Atendimento::class);
    }

    public function usuario()
    {
        return $this->belongsTo(User::class, 'usuario_id');
    }

    public function medico()
    {
        return $this->belongsTo(Medico::class);
    }

    public function enfermeiro()
    {
        return $this->belongsTo(Enfermeiro::class);
    }
}
