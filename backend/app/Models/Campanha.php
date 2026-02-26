<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Campanha extends Model
{
    use HasFactory;

    protected $fillable = [
        'nome',
        'tipo',
        'descricao',
        'especialidade',
        'hospital_id',
        'data_inicio',
        'data_fim',
        'status',
        'cobra',
        'meta_consultas',
        'consultas_atendidas',
        'created_by',
        'publicado_no_portal',
        'ordem_slide',
        'imagem_slide',
        'texto_botao',
        'link_botao',
    ];

    protected $casts = [
        'data_inicio' => 'date',
        'data_fim' => 'date',
        'meta_consultas' => 'integer',
        'consultas_atendidas' => 'integer',
        'publicado_no_portal' => 'boolean',
        'cobra' => 'boolean',
        'ordem_slide' => 'integer',
    ];

    public function hospital()
    {
        return $this->belongsTo(Hospital::class);
    }

    public function criador()
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function consultas()
    {
        return $this->belongsToMany(Consulta::class, 'campanha_consulta')
                    ->withPivot('data_vinculacao', 'vinculado_por', 'atendida_na_campanha', 'hospital_criador_id', 'fase', 'status_avaliacao', 'status_exames', 'status_cirurgia', 'status_pos_operatorio', 'observacoes_avaliacao', 'observacoes_exames')
                    ->withTimestamps();
    }

    public function consultasPendentes()
    {
        return $this->consultas()->whereIn('status', ['agendada', 'confirmada']);
    }

    public function consultasAtendidas()
    {
        return $this->consultas()->where('status', 'realizada');
    }

    public function getTotalConsultasAttribute()
    {
        return $this->consultas()->count();
    }

    public function getTotalPendentesAttribute()
    {
        return $this->consultasPendentes()->count();
    }

    public function getTotalAtendidasAttribute()
    {
        return $this->consultasAtendidas()->count();
    }

    public function getProgressoAttribute()
    {
        if ($this->meta_consultas && $this->meta_consultas > 0) {
            return round(($this->total_atendidas / $this->meta_consultas) * 100, 2);
        }
        return null;
    }

    /**
     * Documentos anexados à campanha
     */
    public function documentos()
    {
        return $this->hasMany(CampanhaDocumento::class);
    }

    /**
     * Hospitais com os quais a campanha foi compartilhada
     */
    public function compartilhamentos()
    {
        return $this->hasMany(CampanhaCompartilhamento::class);
    }

    /**
     * Hospitais que podem visualizar/editar esta campanha
     */
    public function hospitaisCompartilhados()
    {
        return $this->belongsToMany(Hospital::class, 'campanha_compartilhamentos')
                    ->withPivot('permissao', 'compartilhado_por')
                    ->withTimestamps();
    }

    /**
     * Scope para campanhas publicadas no portal
     */
    public function scopePublicadasNoPortal($query)
    {
        return $query->where('publicado_no_portal', '=', 1)
                    ->where('status', '!=', 'cancelada');
    }

    /**
     * Scope para ordenar por ordem do slide
     */
    public function scopeOrdenadasPorSlide($query)
    {
        return $query->orderBy('ordem_slide', 'asc')
                    ->orderBy('created_at', 'desc');
    }
}

