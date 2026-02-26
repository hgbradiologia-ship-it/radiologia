<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class MedicoHorario extends Model
{
    use HasFactory;

    protected $fillable = [
        'medico_id',
        'hospital_id',
        'data',
        'disponivel',
        'observacoes',
    ];

    protected $casts = [
        'data' => 'date',
        'disponivel' => 'boolean',
    ];

    public function medico()
    {
        return $this->belongsTo(Medico::class);
    }

    public function hospital()
    {
        return $this->belongsTo(Hospital::class);
    }
}

