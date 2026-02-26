<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Hospital extends Model
{
    use HasFactory;

    protected $table = 'hospitais';

    protected $fillable = [
        'nome',
        'nif',
        'endereco',
        'provincia_id',
        'telefone',
        'email',
        'tipo',
        'nivel',
        'ativo',
    ];

    protected $casts = [
        'ativo' => 'boolean',
    ];

    /**
     * Médicos associados a este hospital (relacionamento antigo - mantido para compatibilidade)
     */
    public function medicos()
    {
        return $this->hasMany(Medico::class);
    }

    /**
     * Médicos associados via tabela pivot (muitos-para-muitos)
     */
    public function medicosPivot()
    {
        return $this->belongsToMany(Medico::class, 'medico_hospital')
                    ->withPivot('ativo', 'principal')
                    ->withTimestamps();
    }

    /**
     * Médicos ativos neste hospital
     */
    public function medicosAtivos()
    {
        return $this->medicosPivot()->wherePivot('ativo', true);
    }

    /**
     * Consultas originadas deste hospital (hospital municipal)
     */
    public function consultas()
    {
        return $this->hasMany(Consulta::class);
    }

    /**
     * Scope para hospitais ativos
     */
    public function scopeAtivos($query)
    {
        return $query->where('ativo', true);
    }

    /**
     * Scope para hospitais municipais
     */
    public function scopeMunicipais($query)
    {
        return $query->where('tipo', 'municipal');
    }

    /**
     * Scope para hospital central
     */
    public function scopeCentral($query)
    {
        return $query->where('tipo', 'central');
    }

    /**
     * Especialidades disponíveis neste hospital
     */
    public function especialidades()
    {
        return $this->belongsToMany(Especialidade::class, 'hospital_especialidade', 'hospital_id', 'especialidade_id')
                    ->withTimestamps();
    }

    /**
     * Valores configurados para o nível deste hospital
     */
    public function nivelValor()
    {
        return $this->hasOne(HospitalNivelValor::class, 'nivel', 'nivel');
    }

    /**
     * Obter valor da consulta baseado no nível do hospital
     */
    public function getValorConsulta()
    {
        if (!$this->nivel) {
            return null;
        }
        
        $nivelValor = HospitalNivelValor::where('nivel', $this->nivel)
            ->where('ativo', true)
            ->first();
            
        return $nivelValor ? $nivelValor->valor_consulta : null;
    }

    /**
     * Obter valor do exame baseado no nível do hospital
     */
    public function getValorExame()
    {
        if (!$this->nivel) {
            return null;
        }
        
        $nivelValor = HospitalNivelValor::where('nivel', $this->nivel)
            ->where('ativo', true)
            ->first();
            
        return $nivelValor ? $nivelValor->valor_exame : null;
    }

    /**
     * Obter código de imposto baseado no nível do hospital
     */
    public function getCodigoImposto()
    {
        if (!$this->nivel) {
            return null;
        }
        
        $nivelValor = HospitalNivelValor::where('nivel', $this->nivel)
            ->where('ativo', true)
            ->first();
            
        return $nivelValor ? $nivelValor->codigo_imposto : null;
    }

    /**
     * Relacionamento com província
     */
    public function provincia()
    {
        return $this->belongsTo(Provincia::class);
    }
}
