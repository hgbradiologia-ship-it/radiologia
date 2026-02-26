<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Enfermeiro extends Model
{
    use HasFactory;

    protected $fillable = [
        'nome',
        'registro',
        'especialidade',
        'email',
        'telefone',
        'hospital_id',
    ];

    public function hospital()
    {
        return $this->belongsTo(Hospital::class, 'hospital_id', 'id');
    }

    public function user()
    {
        return $this->hasOne(User::class, 'enfermeiro_id');
    }
}
