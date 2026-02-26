<?php

namespace App\Helpers;

class PhoneMaskHelper
{
    /**
     * Mascara um número de telefone, mostrando apenas os últimos dígitos
     * 
     * @param string $phone Número de telefone
     * @param int $visibleDigits Número de dígitos visíveis no final (padrão: 4)
     * @return string Número mascarado
     */
    public static function mask(string $phone, int $visibleDigits = 4): string
    {
        if (empty($phone)) {
            return '';
        }

        // Remover espaços e caracteres especiais, mas manter o código do país
        $cleaned = preg_replace('/[^0-9+]/', '', $phone);
        
        // Se tiver código do país (+244), manter o código e mascarar o resto
        if (str_starts_with($cleaned, '+')) {
            $parts = explode('+', $cleaned, 2);
            $countryCode = '+' . $parts[1][0] ?? '';
            $number = substr($parts[1] ?? '', 1);
        } else {
            $countryCode = '';
            $number = $cleaned;
        }

        $length = strlen($number);
        
        if ($length <= $visibleDigits) {
            // Se o número for muito curto, mostrar tudo
            return $countryCode . $number;
        }

        // Mascarar todos os dígitos exceto os últimos N
        $masked = str_repeat('*', $length - $visibleDigits) . substr($number, -$visibleDigits);
        
        return $countryCode . $masked;
    }

    /**
     * Mascara um número de telefone de forma mais segura (apenas últimos 2 dígitos)
     * 
     * @param string $phone Número de telefone
     * @return string Número mascarado
     */
    public static function maskSecure(string $phone): string
    {
        return self::mask($phone, 2);
    }

    /**
     * Mascara um número de telefone de forma parcial (últimos 4 dígitos)
     * 
     * @param string $phone Número de telefone
     * @return string Número mascarado
     */
    public static function maskPartial(string $phone): string
    {
        return self::mask($phone, 4);
    }

    /**
     * Mascara um número de telefone mantendo o código do país e primeiros dígitos
     * 
     * @param string $phone Número de telefone
     * @param int $visibleStart Número de dígitos visíveis no início (após código do país)
     * @param int $visibleEnd Número de dígitos visíveis no final
     * @return string Número mascarado
     */
    public static function maskWithStart(string $phone, int $visibleStart = 2, int $visibleEnd = 2): string
    {
        if (empty($phone)) {
            return '';
        }

        $cleaned = preg_replace('/[^0-9+]/', '', $phone);
        
        // Separar código do país
        if (str_starts_with($cleaned, '+')) {
            $parts = explode('+', $cleaned, 2);
            $countryCode = '+' . ($parts[1][0] ?? '');
            $number = substr($parts[1] ?? '', 1);
        } else {
            $countryCode = '';
            $number = $cleaned;
        }

        $length = strlen($number);
        
        if ($length <= ($visibleStart + $visibleEnd)) {
            return $countryCode . $number;
        }

        $start = substr($number, 0, $visibleStart);
        $end = substr($number, -$visibleEnd);
        $middle = str_repeat('*', $length - $visibleStart - $visibleEnd);
        
        return $countryCode . $start . $middle . $end;
    }
}
