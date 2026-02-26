<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;

class RaioXImagem extends Model
{
    use SoftDeletes;

    protected $table = 'raio_x_imagens';

    protected $fillable = [
        'hospital_id',
        'paciente_id',
        'consulta_id',
        'orthanc_study_id',
        'orthanc_series_id',
        'study_instance_uid',
        'series_instance_uid',
        'orthanc_instance_id',
        'orthanc_patient_id',
        'modality',
        'descricao',
        'data_exame',
        'hora_exame',
        'processado',
        'metadata',
        'synced_to_central_at',
    ];

    protected $casts = [
        'data_exame' => 'date',
        'processado' => 'boolean',
        'metadata' => 'array',
        'synced_to_central_at' => 'datetime',
    ];

    public function hospital(): BelongsTo
    {
        return $this->belongsTo(Hospital::class);
    }

    public function paciente(): BelongsTo
    {
        return $this->belongsTo(Paciente::class);
    }

    public function consulta(): BelongsTo
    {
        return $this->belongsTo(Consulta::class);
    }

    public function scopeRaioX($query)
    {
        $modalidades = config('orthanc.modalidades_raio_x', ['DX', 'CR', 'RG', 'XR']);
        return $query->whereIn('modality', $modalidades);
    }

    public function scopeNaoProcessados($query)
    {
        return $query->where('processado', false);
    }
}
