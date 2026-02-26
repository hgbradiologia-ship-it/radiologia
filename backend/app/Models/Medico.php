<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Medico extends Model
{
    use HasFactory;

    protected $fillable = [
        'nome',
        'crm',
        'especialidade',
        'email',
        'telefone',
        'hospital_id',
    ];

    public function consultas()
    {
        return $this->hasMany(Consulta::class);
    }

    public function horarios()
    {
        return $this->hasMany(\App\Models\MedicoHorario::class);
    }

    /**
     * Buscar horários do médico em um hospital específico
     * Cada hospital tem sua própria agenda para o médico
     */
    public function horariosPorHospital($hospitalId)
    {
        return $this->hasMany(\App\Models\MedicoHorario::class)
                    ->where('hospital_id', $hospitalId);
    }

    // Hospital principal (mantido para compatibilidade)
    public function hospital()
    {
        return $this->belongsTo(Hospital::class, 'hospital_id', 'id');
    }

    // Relacionamento muitos-para-muitos com hospitais
    public function hospitais()
    {
        return $this->belongsToMany(Hospital::class, 'medico_hospital')
                    ->withPivot('ativo', 'principal')
                    ->withTimestamps();
    }

    // Hospitais ativos
    public function hospitaisAtivos()
    {
        return $this->hospitais()->wherePivot('ativo', true);
    }

    // Hospital principal
    public function hospitalPrincipal()
    {
        return $this->hospitais()->wherePivot('principal', true)->first();
    }

    public function user()
    {
        return $this->hasOne(User::class);
    }
}

