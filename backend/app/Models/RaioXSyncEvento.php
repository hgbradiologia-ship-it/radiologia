<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class RaioXSyncEvento extends Model
{
    use HasFactory;

    protected $table = 'raio_x_sync_eventos';

    protected $fillable = [
        'criados',
        'total',
        'fonte',
        'payload',
    ];

    protected $casts = [
        'payload' => 'array',
    ];
}

