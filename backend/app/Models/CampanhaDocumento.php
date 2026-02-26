<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class CampanhaDocumento extends Model
{
    use HasFactory;

    protected $fillable = [
        'campanha_id',
        'nome',
        'arquivo',
        'tipo',
        'tamanho',
        'descricao',
        'anexado_por',
    ];

    public function campanha()
    {
        return $this->belongsTo(Campanha::class);
    }

    public function anexadoPor()
    {
        return $this->belongsTo(User::class, 'anexado_por');
    }
}

