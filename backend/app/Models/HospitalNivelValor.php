<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class HospitalNivelValor extends Model
{
    use HasFactory;

    protected $table = 'hospital_niveis_valores';

    protected $fillable = [
        'nivel',
        'valor_consulta',
        'valor_exame',
        'codigo_imposto',
        'descricao',
        'ativo',
    ];

    protected $casts = [
        'valor_consulta' => 'decimal:2',
        'valor_exame' => 'decimal:2',
        'ativo' => 'boolean',
    ];

    /**
     * Hospitais com este nível
     */
    public function hospitais()
    {
        return $this->hasMany(Hospital::class, 'nivel', 'nivel');
    }
}
