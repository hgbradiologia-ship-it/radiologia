<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class RadiologyWorklist extends Model
{
    protected $table = 'radiology_worklists';

    protected $fillable = [
        'hospital_id',
        'paciente_id',
        'patient_id',
        'patient_name',
        'birth_date',
        'sex',
        'accession_number',
        'procedure_description',
        'modality',
        'scheduled_station_ae',
        'scheduled_date',
        'scheduled_time',
        'referring_physician',
        'requested_procedure_id',
        'status',
    ];

    protected $casts = [
        'birth_date' => 'date',
        'scheduled_date' => 'date',
    ];

    public function hospital(): BelongsTo
    {
        return $this->belongsTo(Hospital::class);
    }

    public function paciente(): BelongsTo
    {
        return $this->belongsTo(Paciente::class);
    }

    /**
     * Escopo para entradas agendadas (retornadas ao equipamento DICOM).
     */
    public function scopeScheduled($query)
    {
        return $query->where('status', 'SCHEDULED');
    }
}
