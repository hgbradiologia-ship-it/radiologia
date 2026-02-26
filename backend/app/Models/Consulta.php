<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Consulta extends Model
{
    use HasFactory;

    protected $fillable = [
        'paciente_id',
        'medico_id',
        'hospital_id',
        'hospital_destino_id',
        'sala_id',
        'data_consulta',
        'hora_consulta',
        'tipo_consulta',
        'status',
        'agendada_online',
        'consulta_online',
        'link_videoconferencia',
        'sala_videoconferencia',
        'inicio_consulta_online',
        'fim_consulta_online',
        'observacoes',
        'queixa_principal',
        'historia_doenca_atual',
        'historia_patologica_pregressa',
        'historia_familiar',
        'historia_social',
        'exame_fisico',
        'pressao_arterial',
        'frequencia_cardiaca',
        'frequencia_respiratoria',
        'temperatura',
        'peso',
        'altura',
        // Campos de Pediatria
        'perimetro_cefalico',
        'desenvolvimento_psicomotor',
        'alimentacao',
        'vacinas',
        // Campos de Oftalmologia
        'acuidade_visual_od',
        'acuidade_visual_oe',
        'pressao_intraocular_od',
        'pressao_intraocular_oe',
        'refracao_od',
        'refracao_oe',
        'exame_fundoscopia',
        'biomicroscopia',
        // Campos de Cardiologia
        'fatores_risco',
        'saturacao_oxigenio',
        'ritmo_cardiaco',
        'sopros',
        'edema',
        'pulso_periferico',
        // Campos de Ortopedia
        'mecanismo_lesao',
        'regiao_afetada',
        'deformidade',
        'amplitude_movimento',
        'forca_muscular',
        'sensibilidade',
        // Campos de Ginecologia
        'menarca',
        'ciclo_menstrual',
        'gestacoes',
        'partos',
        'abortos',
        'metodo_contraceptivo',
        'exame_pelvico',
        'exame_mamas',
        'citologia',
        // Campos de Medicina Interna
        'exame_cardiovascular',
        'exame_respiratorio',
        'exame_abdomen',
        'exame_neurologico',
        // Campos de Cirurgia Geral
        'historia_cirurgica',
        'sinais_peritoneais',
        'massa_palpavel',
        'descricao_massa',
        'risco_cirurgico',
        'asa_score',
        // Campos de Otorrinolaringologia
        'sintomas_ouvido',
        'sintomas_nariz',
        'sintomas_garganta',
        'exame_ouvido',
        'exame_nariz',
        'exame_garganta',
        'exame_pescoco',
        'teste_auditivo',
        // Campos de Estomatologia
        'historia_odontologica',
        'habitos_parafuncionais',
        'exame_intraoral',
        'exame_dentario',
        'oclusao',
        'exame_extraoral',
        // Campos de Neurocirurgia
        'sintomas_neurologicos',
        'historia_cirurgica_neuro',
        'nivel_consciencia',
        'glasgow',
        'exame_motor',
        'exame_sensorial',
        'reflexos',
        'pares_cranianos',
        // Campos de Urologia
        'sintomas_urinarios',
        'sintomas_genitais',
        'exame_genital',
        'exame_retal',
        'exame_urinario',
        // Campos de Dermatologia
        'historia_familiar_dermatologica',
        'exposicao_solar',
        'uso_medicamentos',
        'localizacao_lesao',
        'tipo_lesao',
        'cor_lesao',
        'tamanho_lesao',
        'distribuicao_lesao',
        'exame_unhas',
        'exame_cabelos',
        // Campos de Psiquiatria
        'historia_psiquiatrica',
        'historia_familiar_psiquiatrica',
        'uso_substancias',
        'aparencia_geral',
        'comportamento',
        'humor_afeto',
        'pensamento',
        'percepcao',
        'cognicao',
        'insight',
        // Campos de Obstetrícia
        'dum',
        'ig',
        'altura_uterina',
        'apresentacao',
        'batimentos_cardiacos_fetais',
        'movimentos_fetais',
        'historia_gestacional',
        // Campos de Pneumologia
        'sintomas_respiratorios',
        'historia_tabagismo',
        'exposicao_ocupacional',
        'inspecao_torax',
        'palpacao_torax',
        'percussao_torax',
        'ausculta_pulmonar',
        // Campos de Gastroenterologia
        'sintomas_digestivos',
        'habito_intestinal',
        'historia_alimentar',
        'inspecao_abdomen',
        'ausculta_abdomen',
        'percussao_abdomen',
        'palpacao_abdomen',
        // Campos de Endocrinologia
        'sintomas_endocrinos',
        'historia_familiar_endocrina',
        'exame_tireoide',
        'exame_pele',
        'distribuicao_gorduras',
        'sinais_vitais_especificos',
        // Campos de Nefrologia
        'sintomas_renais',
        'historia_renal',
        'localizacao_edema',
        // Campos de Hematologia
        'sintomas_hematologicos',
        'historia_familiar_hematologica',
        'exame_palidez',
        'exame_linfonodos',
        'exame_hepatosplenomegalia',
        'sinais_sangramento',
        // Campos de Reumatologia
        'sintomas_reumaticos',
        'historia_familiar_reumatica',
        'articulacoes_afetadas',
        'dor_articular',
        'edema_articular',
        'rigidez_matinal',
        'limitacao_movimento',
        'diagnostico',
        'conduta',
        'prescricao',
        'exames_complementares',
        // Campos de Cirurgia
        'cirurgia_procedimento',
        'cirurgia_tecnica',
        'cirurgia_anestesia',
        'cirurgia_observacoes',
        'cirurgia_data_inicio',
        'cirurgia_data_fim',
        'cirurgia_medico_cirurgiao',
        'cirurgia_anestesista',
        // Campos de Pós-operatório
        'pos_operatorio_observacoes',
        'pos_operatorio_complicacoes',
        'pos_operatorio_evolucao',
        'pos_operatorio_pressao_arterial',
        'pos_operatorio_frequencia_cardiaca',
        'pos_operatorio_temperatura',
        'pos_operatorio_data',
        'paga',
        'pedido',
        // Campos de RUPE
        'numero_rupe',
        'numero_dc',
        'valor_rupe',
        'codigo_imposto_rupe',
        'data_vencimento_rupe',
        'rupe_gerado',
        'rupe_pago',
        'data_geracao_rupe',
        'estado_rupe',
        'estado_rupe_descricao',
    ];

    protected $casts = [
        'data_consulta' => 'date',
        'agendada_online' => 'boolean',
        'consulta_online' => 'boolean',
        'inicio_consulta_online' => 'datetime',
        'fim_consulta_online' => 'datetime',
        'cirurgia_data_inicio' => 'datetime',
        'cirurgia_data_fim' => 'datetime',
        'pos_operatorio_data' => 'datetime',
        'paga' => 'boolean',
        'pedido' => 'boolean',
        'valor_rupe' => 'decimal:2',
        'data_vencimento_rupe' => 'date',
        'rupe_gerado' => 'boolean',
        'rupe_pago' => 'boolean',
        'data_geracao_rupe' => 'datetime',
    ];

    public function paciente()
    {
        return $this->belongsTo(Paciente::class);
    }

    public function medico()
    {
        return $this->belongsTo(Medico::class);
    }

    public function sala()
    {
        return $this->belongsTo(SalaConsulta::class, 'sala_id');
    }

    public function solicitacoesExames()
    {
        return $this->hasMany(SolicitacaoExameLaboratorio::class, 'consulta_id');
    }

    public function hospital()
    {
        return $this->belongsTo(Hospital::class, 'hospital_id', 'id');
    }

    public function hospitalDestino()
    {
        return $this->belongsTo(Hospital::class, 'hospital_destino_id', 'id');
    }

    public function campanhas()
    {
        return $this->belongsToMany(Campanha::class, 'campanha_consulta')
                    ->withPivot('data_vinculacao', 'vinculado_por', 'atendida_na_campanha', 'hospital_criador_id')
                    ->withTimestamps();
    }

    /**
     * Hospital que criou a consulta na campanha (via pivot)
     */
    public function hospitalCriador()
    {
        return $this->belongsToMany(Hospital::class, 'campanha_consulta', 'consulta_id', 'hospital_criador_id')
                    ->withPivot('campanha_id');
    }

    /**
     * Verificar se a consulta foi agendada pelo portal (site)
     * Portal não é um hospital, é apenas a origem indicada pelo campo agendada_online
     */
    public function isAgendadaPortal()
    {
        // Portal é indicado apenas pelo campo agendada_online = true
        // Não verificar mais pelo nome do hospital, pois Portal não é um hospital
            return $this->agendada_online === true;
    }

    public function triagem()
    {
        return $this->hasOne(Triagem::class);
    }

    /**
     * Obter a origem da consulta (Portal, Municipal ou Hospital Central)
     */
    public function getOrigemAttribute()
    {
        try {
            // Se foi agendada online (portal), retornar Portal
            if ($this->isAgendadaPortal()) {
                return 'Portal';
            }
            
            // Garantir que o relacionamento hospital está carregado
            if (!$this->relationLoaded('hospital') && $this->hospital_id) {
                $this->load('hospital');
            }
            
            // Se tem hospital, retornar o nome do hospital (pode ser Municipal ou Central)
            if ($this->hospital) {
                return $this->hospital->nome;
            }
            
            return 'Não especificado';
        } catch (\Exception $e) {
            // Em caso de erro, retornar baseado apenas em agendada_online
            if ($this->agendada_online === true) {
                return 'Portal';
            }
            return 'Não especificado';
        }
    }
}

