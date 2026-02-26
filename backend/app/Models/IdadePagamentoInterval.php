<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class IdadePagamentoInterval extends Model
{
    use HasFactory;

    protected $table = 'idade_pagamento_intervals';

    protected $fillable = [
        'idade_minima',
        'idade_maxima',
        'hospital_id',
        'ordem',
        'ativo',
    ];

    protected $casts = [
        'idade_minima' => 'integer',
        'idade_maxima' => 'integer',
        'hospital_id' => 'integer',
        'ordem' => 'integer',
        'ativo' => 'boolean',
    ];

    public function hospital()
    {
        return $this->belongsTo(Hospital::class);
    }

    /**
     * Verificar se uma idade está dentro deste intervalo
     */
    public function idadeEstaNoIntervalo($idade)
    {
        $minOk = $this->idade_minima === null || $idade >= $this->idade_minima;
        $maxOk = $this->idade_maxima === null || $idade <= $this->idade_maxima;
        
        return $minOk && $maxOk;
    }

    /**
     * Obter todos os intervalos ativos (por hospital ou global)
     */
    public static function getIntervalosAtivos($hospitalId = null)
    {
        $query = self::where('ativo', true)
            ->orderBy('ordem')
            ->orderBy('idade_minima');

        if ($hospitalId) {
            // Buscar intervalos específicos do hospital primeiro, depois globais
            $query->where(function($q) use ($hospitalId) {
                $q->where('hospital_id', $hospitalId)
                  ->orWhereNull('hospital_id');
            });
        } else {
            // Apenas globais
            $query->whereNull('hospital_id');
        }

        return $query->get();
    }

    /**
     * Verificar se uma idade pode pagar baseado nos intervalos configurados
     */
    public static function idadePodePagar($idade, $hospitalId = null)
    {
        $intervalos = self::getIntervalosAtivos($hospitalId);
        
        if ($intervalos->isEmpty()) {
            // Se não há intervalos configurados, assume que pode pagar
            return true;
        }

        // Verificar se a idade está em pelo menos um intervalo
        foreach ($intervalos as $intervalo) {
            if ($intervalo->idadeEstaNoIntervalo($idade)) {
                return true;
            }
        }

        return false;
    }
}

