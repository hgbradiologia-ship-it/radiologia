<?php

return [
    'paths' => ['api/*', 'sanctum/csrf-cookie'],
    'allowed_methods' => ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    // Permitir acesso do domínio de produção e desenvolvimento
    'allowed_origins' => [
        'https://clamatec.com',
        'http://localhost:3000',
        'http://localhost:8001',
        'http://127.0.0.1:3000',
        'http://127.0.0.1:8001',
        'http://172.20.10.8',
        'http://172.20.10.8:80',
        'https://172.20.10.8',
        'https://172.20.10.8:443',
    ],
    // Permitir padrões para IPs locais (192.168.x.x, 10.x.x.x, 172.16-31.x.x) - HTTP e HTTPS
    'allowed_origins_patterns' => [
        '/^https?:\/\/192\.168\.\d+\.\d+(:\d+)?$/',
        '/^https?:\/\/10\.\d+\.\d+\.\d+(:\d+)?$/',
        '/^https?:\/\/172\.(1[6-9]|2[0-9]|3[0-1])\.\d+\.\d+(:\d+)?$/',
        '/^https?:\/\/(\d{1,3}\.){3}\d{1,3}(:\d+)?$/',
        '/^https?:\/\/localhost(:\d+)?$/',
        '/^https?:\/\/127\.0\.0\.1(:\d+)?$/',
    ],
    'allowed_headers' => ['*'],
    'exposed_headers' => [],
    'max_age' => 0,
    'supports_credentials' => true,
];
