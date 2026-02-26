<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class AuditLog extends Model
{
    use HasFactory;

    protected $table = 'audit_logs';

    protected $fillable = [
        'usuario_id',
        'ip_address',
        'user_agent',
        'auditable_type',
        'auditable_id',
        'event',
        'model',
        'action',
        'old_values',
        'new_values',
        'changes',
        'url',
        'method',
        'request_data',
        'hospital_id',
        'status',
        'description',
        'error_message',
    ];

    protected $casts = [
        'old_values' => 'array',
        'new_values' => 'array',
        'changes' => 'array',
        'request_data' => 'array',
        'created_at' => 'datetime',
        'updated_at' => 'datetime',
    ];

    /**
     * Relacionamento com o usuário que executou a ação
     */
    public function usuario()
    {
        return $this->belongsTo(User::class, 'usuario_id');
    }

    /**
     * Relacionamento com o hospital
     */
    public function hospital()
    {
        return $this->belongsTo(Hospital::class);
    }

    /**
     * Relacionamento polimórfico com a entidade auditada
     */
    public function auditable()
    {
        return $this->morphTo();
    }

    /**
     * Scope para filtrar por modelo
     */
    public function scopeForModel($query, $model)
    {
        return $query->where('model', $model);
    }

    /**
     * Scope para filtrar por evento
     */
    public function scopeForEvent($query, $event)
    {
        return $query->where('event', $event);
    }

    /**
     * Scope para filtrar por usuário
     */
    public function scopeForUser($query, $userId)
    {
        return $query->where('usuario_id', $userId);
    }

    /**
     * Scope para filtrar por hospital
     */
    public function scopeForHospital($query, $hospitalId)
    {
        return $query->where('hospital_id', $hospitalId);
    }

    /**
     * Scope para filtrar por período
     */
    public function scopeForPeriod($query, $startDate, $endDate)
    {
        return $query->whereBetween('created_at', [$startDate, $endDate]);
    }

    /**
     * Scope para filtrar por status
     */
    public function scopeForStatus($query, $status)
    {
        return $query->where('status', $status);
    }
}

