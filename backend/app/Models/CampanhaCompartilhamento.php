<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class CampanhaCompartilhamento extends Model
{
    use HasFactory;

    protected $fillable = [
        'campanha_id',
        'hospital_id',
        'permissao',
        'compartilhado_por',
    ];

    public function campanha()
    {
        return $this->belongsTo(Campanha::class);
    }

    public function hospital()
    {
        return $this->belongsTo(Hospital::class);
    }

    public function compartilhadoPor()
    {
        return $this->belongsTo(User::class, 'compartilhado_por');
    }
}

