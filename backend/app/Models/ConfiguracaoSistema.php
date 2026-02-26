<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class ConfiguracaoSistema extends Model
{
    use HasFactory;

    protected $table = 'configuracoes_sistema';

    protected $fillable = [
        'chave',
        'valor',
        'tipo',
        'descricao',
        'hospital_id',
    ];

    public function hospital()
    {
        return $this->belongsTo(\App\Models\Hospital::class);
    }

    /**
     * Obter valor da configuração por chave e hospital (ou global)
     */
    public static function getValor($chave, $hospitalId = null, $default = null)
    {
        // Primeiro tenta buscar configuração específica do hospital
        $config = null;
        if ($hospitalId) {
            $config = self::where('chave', $chave)
                ->where('hospital_id', $hospitalId)
                ->first();
        }
        
        // Se não encontrou configuração do hospital, busca configuração global
        if (!$config) {
            $config = self::where('chave', $chave)
                ->whereNull('hospital_id')
                ->first();
        }
        
        if (!$config) {
            return $default;
        }

        switch ($config->tipo) {
            case 'boolean':
                return filter_var($config->valor, FILTER_VALIDATE_BOOLEAN);
            case 'integer':
                return (int) $config->valor;
            default:
                return $config->valor;
        }
    }

    /**
     * Definir valor da configuração (por hospital ou global)
     */
    public static function setValor($chave, $valor, $tipo = 'string', $descricao = null, $hospitalId = null)
    {
        $config = self::updateOrCreate(
            [
                'chave' => $chave,
                'hospital_id' => $hospitalId,
            ],
            [
                'valor' => is_bool($valor) ? ($valor ? 'true' : 'false') : (string) $valor,
                'tipo' => $tipo,
                'descricao' => $descricao,
            ]
        );

        return $config;
    }
}

