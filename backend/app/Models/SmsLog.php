<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class SmsLog extends Model
{
    use HasFactory;

    protected $table = 'sms_logs';

    protected $fillable = [
        'to',
        'message',
        'provider',
        'success',
        'response',
        'consulta_id',
        'tipo',
        'error',
    ];

    protected $casts = [
        'success' => 'boolean',
        'response' => 'array',
    ];

    /**
     * Relacionamento com Consulta
     */
    public function consulta(): BelongsTo
    {
        return $this->belongsTo(Consulta::class);
    }
}
