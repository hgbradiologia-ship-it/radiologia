<?php

namespace App\Http\Middleware;

use Illuminate\Http\Middleware\TrustProxies as Middleware;
use Illuminate\Http\Request;

class TrustProxies extends Middleware
{
    /**
     * Os proxies confiáveis para esta aplicação.
     * 
     * Se você estiver usando um load balancer ou proxy reverso,
     * adicione o IP ou range de IPs aqui.
     * 
     * Exemplos:
     * - '*' para confiar em todos os proxies (não recomendado em produção)
     * - ['192.168.1.1'] para confiar em um IP específico
     * - ['192.168.1.0/24'] para confiar em um range de IPs
     */
    protected $proxies = '*'; // Em produção, especifique IPs específicos

    /**
     * Headers que devem ser usados para detectar proxies.
     * 
     * O Laravel usará esses headers para obter o IP real do cliente
     * quando a requisição passar por um proxy/load balancer.
     */
    protected $headers =
        Request::HEADER_X_FORWARDED_FOR |
        Request::HEADER_X_FORWARDED_HOST |
        Request::HEADER_X_FORWARDED_PORT |
        Request::HEADER_X_FORWARDED_PROTO |
        Request::HEADER_X_FORWARDED_AWS_ELB |
        Request::HEADER_X_FORWARDED_PREFIX;
}

