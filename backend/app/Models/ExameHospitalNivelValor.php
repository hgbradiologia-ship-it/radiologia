<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class ExameHospitalNivelValor extends Model
{
    use HasFactory;

    protected $table = 'exame_hospital_nivel_valores';

    protected $fillable = [
        'exame_id',
        'nivel',
        'valor',
        'ativo',
    ];

    protected $casts = [
        'valor' => 'decimal:2',
        'ativo' => 'boolean',
    ];

    /**
     * Exame relacionado
     */
    public function exame()
    {
        return $this->belongsTo(Exame::class);
    }

    /**
     * Nível do hospital relacionado
     */
    public function nivelValor()
    {
        return $this->belongsTo(HospitalNivelValor::class, 'nivel', 'nivel');
    }
}
