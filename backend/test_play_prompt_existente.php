<?php

require __DIR__ . '/vendor/autoload.php';

$app = require_once __DIR__ . '/bootstrap/app.php';
$app->make(\Illuminate\Contracts\Console\Kernel::class)->bootstrap();

use Illuminate\Support\Facades\Http;

$apiUrl = 'https://angovoipdemo.pbx.yeastarycm.co.za';
$clientId = '3qz7weCshhcyCXJnNDfKzLqMXDWnolsR';
$clientSecret = '7LyRxlIIitiPBLJmlFXTBPn61sTJgQai';

// Obter token
$tokenUrl = $apiUrl . '/openapi/v1.0/get_token';
$tokenResponse = Http::withHeaders([
    'User-Agent' => 'OpenAPI',
    'Content-Type' => 'application/json',
])->post($tokenUrl, [
    'username' => $clientId,
    'password' => $clientSecret,
]);

$tokenData = $tokenResponse->json();
$token = $tokenData['access_token'] ?? null;

if (!$token) {
    echo "Erro ao obter token\n";
    exit(1);
}

echo "Token obtido\n\n";

// Testar com prompt existente (clamatec)
$url = $apiUrl . '/openapi/v1.0/call/play_prompt';
$payload = [
    'number' => '921203370',
    'prompts' => ['clamatec'], // Prompt que sabemos que existe
    'count' => 1,
    'dial_permission' => '1004', // Usar extensão com permissão
];

echo "Testando com prompt 'clamatec' (existente)\n";
echo "Payload: " . json_encode($payload, JSON_PRETTY_PRINT) . "\n\n";

$response = Http::withHeaders([
    'User-Agent' => 'OpenAPI',
    'Content-Type' => 'application/json',
    'Authorization' => $token,
])->timeout(15)->post($url, $payload);

echo "Status: " . $response->status() . "\n";
echo "Response: " . $response->body() . "\n\n";

$data = $response->json();
if (isset($data['errcode']) && $data['errcode'] == 0) {
    echo "✅ SUCESSO! Chamada iniciada com prompt existente\n";
    echo "Call ID: " . ($data['call_id'] ?? 'N/A') . "\n";
    echo "\nAgora teste: quando atender, o áudio 'clamatec' deve ser reproduzido.\n";
} else {
    echo "❌ FALHOU\n";
    print_r($data);
}
