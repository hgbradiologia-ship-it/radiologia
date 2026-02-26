<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use App\Helpers\PhoneMaskHelper;

class Paciente extends Model
{
    use HasFactory;

    protected $fillable = [
        'numero_paciente',
        'nome',
        'nif',
        'email',
        'telefone',
        'autorizar_chamadas_automaticas',
        'data_nascimento',
        'endereco',
        'cidade',
        'estado',
        'ativo',
        // Dados históricos médicos gerais (da primeira consulta)
        'historia_patologica_pregressa',
        'historia_familiar',
        'historia_social',
        'alergias',
        'medicacoes_uso_continuo',
        'cirurgias_anteriores',
        'doencas_cronicas',
        // Campos históricos específicos por especialidade
        // Ginecologia/Obstetrícia
        'menarca',
        'gestacoes',
        'partos',
        'abortos',
        'historia_gestacional',
        // Cardiologia
        'fatores_risco_cardiovascular',
        // Dermatologia
        'exposicao_solar',
        // Psiquiatria
        'historia_psiquiatrica',
        'uso_substancias',
        // Pneumologia
        'historia_tabagismo',
        'exposicao_ocupacional',
        // Gastroenterologia
        'historia_alimentar',
        // Nefrologia
        'historia_renal',
    ];

    protected $casts = [
        'data_nascimento' => 'date',
        'ativo' => 'boolean',
        'autorizar_chamadas_automaticas' => 'boolean',
    ];

    public function consultas()
    {
        return $this->hasMany(Consulta::class);
    }

    public function atendimentos()
    {
        return $this->hasMany(Atendimento::class);
    }

    public function solicitacoesExames()
    {
        return $this->hasMany(SolicitacaoExameLaboratorio::class);
    }

    /**
     * Acessor para telefone mascarado
     */
    public function getTelefoneMascaradoAttribute(): string
    {
        if (!$this->telefone) {
            return '';
        }
        return \App\Helpers\PhoneMaskHelper::maskPartial($this->telefone);
    }
}

