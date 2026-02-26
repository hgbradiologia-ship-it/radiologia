<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Carbon\Carbon;

class CodigoVerificacaoNIF extends Model
{
    protected $table = 'codigos_verificacao_nif';
    
    protected $fillable = [
        'nif',
        'codigo',
        'ip_address',
        'tentativas',
        'verificado',
        'expires_at',
    ];

    protected $casts = [
        'verificado' => 'boolean',
        'expires_at' => 'datetime',
        'tentativas' => 'integer',
    ];

    /**
     * Gerar código de verificação único
     */
    public static function gerarCodigo($nif, $ipAddress)
    {
        // Remover códigos expirados ou antigos para o mesmo NIF
        self::where('nif', $nif)
            ->where(function($q) {
                $q->where('expires_at', '<', now())
                  ->orWhere('created_at', '<', now()->subHours(1));
            })
            ->delete();

        // Gerar código de 6 dígitos
        $codigo = str_pad(rand(0, 999999), 6, '0', STR_PAD_LEFT);

        // Criar registro
        $codigoVerificacao = self::create([
            'nif' => $nif,
            'codigo' => $codigo,
            'ip_address' => $ipAddress,
            'tentativas' => 0,
            'verificado' => false,
            'expires_at' => now()->addMinutes(10), // Expira em 10 minutos
        ]);

        return $codigoVerificacao;
    }

    /**
     * Verificar código
     */
    public static function verificarCodigo($nif, $codigo, $ipAddress)
    {
        $codigoVerificacao = self::where('nif', $nif)
            ->where('codigo', $codigo)
            ->where('ip_address', $ipAddress)
            ->where('expires_at', '>', now())
            ->where('verificado', false)
            ->first();

        if (!$codigoVerificacao) {
            return false;
        }

        // Incrementar tentativas
        $codigoVerificacao->increment('tentativas');

        // Se exceder 5 tentativas, invalidar
        if ($codigoVerificacao->tentativas > 5) {
            $codigoVerificacao->delete();
            return false;
        }

        // Marcar como verificado
        $codigoVerificacao->update([
            'verificado' => true,
        ]);

        return true;
    }

    /**
     * Verificar se NIF já foi verificado recentemente (últimos 30 minutos)
     */
    public static function nifVerificadoRecentemente($nif, $ipAddress)
    {
        return self::where('nif', $nif)
            ->where('ip_address', $ipAddress)
            ->where('verificado', true)
            ->where('expires_at', '>', now())
            ->where('created_at', '>', now()->subMinutes(30))
            ->exists();
    }
}

