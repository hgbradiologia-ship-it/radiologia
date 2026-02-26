<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class CfdMensagem extends Model
{
    use HasFactory;

    protected $table = 'cfd_mensagens';

    protected $fillable = [
        'numero',
        'mensagem',
        'tipo',
        'consulta_id',
        'call_id',
        'usado_em',
    ];

    protected $casts = [
        'usado_em' => 'datetime',
    ];

    /**
     * Relacionamento com Consulta (opcional)
     */
    public function consulta()
    {
        return $this->belongsTo(Consulta::class);
    }
}
