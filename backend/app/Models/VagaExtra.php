<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Carbon\Carbon;
use App\Models\User;

class VagaExtra extends Model
{
    use HasFactory;

    protected $table = 'vagas_extras';

    protected $fillable = [
        'hospital_id',
        'especialidade',
        'medico_id',
        'data',
        'quantidade',
        'observacoes',
        'criado_por',
    ];

    protected $casts = [
        'data' => 'date',
        'quantidade' => 'integer',
    ];

    public function hospital()
    {
        return $this->belongsTo(Hospital::class);
    }

    public function medico()
    {
        return $this->belongsTo(Medico::class);
    }

    public function criadoPor()
    {
        return $this->belongsTo(User::class, 'criado_por');
    }

    /**
     * Buscar vagas extras por especialidade e data
     * Não retorna vagas de datas passadas
     */
    public static function buscarPorEspecialidade($especialidade, $data, $hospitalId = null)
    {
        // Validar que a data não é passada
        $dataFormatada = is_string($data) ? Carbon::parse($data) : Carbon::instance($data);
        $hoje = Carbon::today()->startOfDay();
        
        // Se a data for passada, retornar 0 (sem vagas extras)
        if ($dataFormatada->lt($hoje)) {
            return 0;
        }
        
        $query = static::where('especialidade', $especialidade)
            ->whereDate('data', $data)
            ->whereNull('medico_id') // Apenas vagas por especialidade (não por médico específico)
            ->whereDate('data', '>=', $hoje->toDateString()); // Garantir que não é data passada

        if ($hospitalId) {
            $query->where(function($q) use ($hospitalId) {
                $q->where('hospital_id', $hospitalId)
                  ->orWhereNull('hospital_id'); // Incluir vagas sem hospital específico
            });
        }

        return (int) ($query->sum('quantidade') ?? 0);
    }

    /**
     * Buscar vagas extras por médico e data
     * Não retorna vagas de datas passadas
     */
    public static function buscarPorMedico($medicoId, $data, $hospitalId = null)
    {
        // Validar que a data não é passada
        $dataFormatada = is_string($data) ? Carbon::parse($data) : Carbon::instance($data);
        $hoje = Carbon::today()->startOfDay();
        
        // Se a data for passada, retornar 0 (sem vagas extras)
        if ($dataFormatada->lt($hoje)) {
            return 0;
        }
        
        $query = static::where('medico_id', $medicoId)
            ->whereDate('data', $data)
            ->whereNull('especialidade') // Apenas vagas por médico (não por especialidade)
            ->whereDate('data', '>=', $hoje->toDateString()); // Garantir que não é data passada

        if ($hospitalId) {
            $query->where(function($q) use ($hospitalId) {
                $q->where('hospital_id', $hospitalId)
                  ->orWhereNull('hospital_id'); // Incluir vagas sem hospital específico
            });
        }

        return (int) ($query->sum('quantidade') ?? 0);
    }

    /**
     * Buscar todas as vagas extras para uma data (especialidade ou médico)
     * Não retorna vagas de datas passadas
     */
    public static function buscarPorData($data, $hospitalId = null)
    {
        // Validar que a data não é passada
        $dataFormatada = is_string($data) ? Carbon::parse($data) : Carbon::instance($data);
        $hoje = Carbon::today()->startOfDay();
        
        // Se a data for passada, retornar collection vazia
        if ($dataFormatada->lt($hoje)) {
            return collect([]);
        }
        
        $query = static::whereDate('data', $data)
            ->whereDate('data', '>=', $hoje->toDateString()); // Garantir que não é data passada

        if ($hospitalId) {
            $query->where('hospital_id', $hospitalId);
        }

        return $query->get();
    }
}

