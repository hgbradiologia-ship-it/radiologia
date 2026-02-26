<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable
{
    use HasApiTokens, HasFactory, Notifiable;

    protected $fillable = [
        'name',
        'email',
        'password',
        'role',
        'medico_id',
        'enfermeiro_id',
        'hospital_id',
    ];

    protected $hidden = [
        'password',
        'remember_token',
    ];

    protected $casts = [
        'email_verified_at' => 'datetime',
        'password' => 'hashed',
    ];

    public function isAdminMaster()
    {
        return $this->role === 'admin_master';
    }

    public function isAdmin()
    {
        return $this->role === 'admin' || $this->role === 'admin_master';
    }

    public function isAdminOnly()
    {
        return $this->role === 'admin';
    }

    public function medico()
    {
        return $this->belongsTo(\App\Models\Medico::class);
    }

    public function enfermeiro()
    {
        return $this->belongsTo(\App\Models\Enfermeiro::class);
    }

    public function hospital()
    {
        return $this->belongsTo(\App\Models\Hospital::class, 'hospital_id', 'id');
    }

    public function isGestor()
    {
        return $this->role === 'gestor';
    }

    public function isMedico()
    {
        return $this->role === 'medico';
    }

    public function isEnfermeiro()
    {
        return $this->role === 'enfermeiro';
    }

    public function isContabilista()
    {
        return $this->role === 'contabilista';
    }
}

