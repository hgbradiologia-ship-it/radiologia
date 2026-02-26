<?php

// Dentro do container, o backend está na raiz
$backendPath = file_exists(__DIR__ . '/backend/vendor/autoload.php') 
    ? __DIR__ . '/backend' 
    : __DIR__;

require $backendPath . '/vendor/autoload.php';

$app = require_once $backendPath . '/bootstrap/app.php';
$app->make(\Illuminate\Contracts\Console\Kernel::class)->bootstrap();

use Illuminate\Support\Facades\Http;

$service = app(\App\Services\YeastarService::class);

// Obter token usando reflection
$reflection = new ReflectionClass($service);
$method = $reflection->getMethod('getAccessToken');
$method->setAccessible(true);
$token = $method->invoke($service);

if (!$token) {
    echo "Erro: Token não obtido\n";
    exit(1);
}

// Listar prompts
$url = 'https://angovoipdemo.pbx.yeastarycm.co.za/openapi/v1.0/system/get_menuoptions';

$response = Http::withHeaders([
    'User-Agent' => 'OpenAPI',
    'Content-Type' => 'application/json',
    'Authorization' => $token,
])->get($url, [
    'menu' => 'custom_prompt',
]);

$statusCode = $response->status();
$data = $response->json();

echo "=== DEBUG ===\n";
echo "Status Code: " . $statusCode . "\n";
echo "URL: " . $url . "\n";
echo "Token (primeiros 20 chars): " . substr($token, 0, 20) . "...\n";
echo "\n=== RESPOSTA ===\n";
echo json_encode($data, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE) . "\n";
echo "\n";

if (isset($data['errcode']) && $data['errcode'] == 0 && isset($data['data'])) {
    echo "\n=== PROMPTS ENCONTRADOS ===\n";
    foreach ($data['data'] as $item) {
        echo "Nome: " . ($item['text'] ?? 'N/A') . "\n";
        echo "Value: " . ($item['value'] ?? 'N/A') . "\n";
        echo "Type: " . ($item['type'] ?? 'N/A') . "\n";
        echo "---\n";
    }
}
