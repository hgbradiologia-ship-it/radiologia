<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Exame extends Model
{
    use HasFactory;

    protected $fillable = [
        'codigo',
        'nome',
        'unidade',
        'descricao',
        'tipo',
        'valor',
        'prazo_resultado',
        'preparo',
        'requer_jejum',
        'ativo',
    ];

    protected $casts = [
        'valor' => 'decimal:2',
        'requer_jejum' => 'boolean',
        'ativo' => 'boolean',
    ];

    /**
     * Solicitações de exames laboratoriais que usam este exame
     */
    public function solicitacoesExames()
    {
        return $this->hasMany(SolicitacaoExameLaboratorio::class, 'exame_id');
    }

    /**
     * Valores do exame por nível de hospital
     */
    public function valoresPorNivel()
    {
        return $this->hasMany(ExameHospitalNivelValor::class);
    }

    /**
     * Obter valor do exame para um nível específico
     */
    public function getValorPorNivel($nivel)
    {
        if (!$nivel) {
            return $this->valor; // Retorna valor padrão se não tiver nível
        }

        $valorNivel = $this->valoresPorNivel()
            ->where('nivel', $nivel)
            ->where('ativo', true)
            ->first();

        // Se tiver valor específico para o nível, retorna ele
        // Caso contrário, retorna o valor padrão do exame
        return $valorNivel ? $valorNivel->valor : $this->valor;
    }
}

