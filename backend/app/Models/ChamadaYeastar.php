<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ChamadaYeastar extends Model
{
    use HasFactory;

    protected $table = 'chamadas_yeastar';

    protected $fillable = [
        'paciente_id',
        'consulta_id',
        'usuario_id',
        'hospital_id',
        'call_id',
        'from_number',
        'to_number',
        'direction',
        'status',
        'tipo',
        'observacoes',
        'started_at',
        'answered_at',
        'ended_at',
        'duration',
        'api_response',
        'api_data',
        'error_message',
    ];

    protected $casts = [
        'started_at' => 'datetime',
        'answered_at' => 'datetime',
        'ended_at' => 'datetime',
        'api_response' => 'array',
        'api_data' => 'array',
    ];

    /**
     * Relacionamento com Paciente
     */
    public function paciente(): BelongsTo
    {
        return $this->belongsTo(Paciente::class);
    }

    /**
     * Relacionamento com Consulta
     */
    public function consulta(): BelongsTo
    {
        return $this->belongsTo(Consulta::class);
    }

    /**
     * Relacionamento com Usuário
     */
    public function usuario(): BelongsTo
    {
        return $this->belongsTo(User::class, 'usuario_id');
    }

    /**
     * Relacionamento com Hospital
     */
    public function hospital(): BelongsTo
    {
        return $this->belongsTo(Hospital::class);
    }

    /**
     * Verificar se a chamada está ativa
     */
    public function isActive(): bool
    {
        return in_array($this->status, ['initiated', 'ringing', 'answered']);
    }

    /**
     * Verificar se a chamada foi completada com sucesso
     */
    public function isCompleted(): bool
    {
        return $this->status === 'completed';
    }

    /**
     * Verificar se a chamada falhou
     */
    public function isFailed(): bool
    {
        return in_array($this->status, ['failed', 'busy', 'no_answer', 'cancelled']);
    }
}
