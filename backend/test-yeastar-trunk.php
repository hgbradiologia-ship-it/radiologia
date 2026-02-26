<?php

require __DIR__ . '/vendor/autoload.php';

$app = require_once __DIR__ . '/bootstrap/app.php';
$app->make(\Illuminate\Contracts\Console\Kernel::class)->bootstrap();

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Cache;

echo "=== Teste: Especificar Tronco Explicitamente ===\n\n";

// Limpar cache
Cache::forget('yeastar_access_token');

// Obter token
$url = 'https://angovoipdemo.pbx.yeastarycm.co.za/openapi/v1.0/get_token';
$response = Http::withHeaders(['User-Agent' => 'OpenAPI', 'Content-Type' => 'application/json'])
    ->post($url, ['username' => '3qz7weCshhcyCXJnNDfKzLqMXDWnolsR', 'password' => '7LyRxlIIitiPBLJmlFXTBPn61sTJgQai']);
$data = $response->json();
$token = $data['access_token'] ?? null;

if (!$token) {
    echo "❌ Erro ao obter token\n";
    exit(1);
}

Cache::put('yeastar_access_token', $token, now()->addSeconds(1800 - 300));
echo "✅ Token obtido\n\n";

$callId = 'test_trunk_' . time();

// Teste 1: Sem tronco (atual)
echo "Teste 1: Sem tronco (atual)\n";
$callResponse1 = Http::withHeaders([
    'User-Agent' => 'OpenAPI',
    'Content-Type' => 'application/json',
    'Authorization' => $token
])->post('https://angovoipdemo.pbx.yeastarycm.co.za/openapi/v1.0/call/dial', [
    'caller' => '1004',
    'callee' => '921203370',
    'call_id' => $callId . '_1'
]);

$callData1 = $callResponse1->json();
echo "Resultado: " . json_encode($callData1, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE) . "\n\n";

// Teste 2: Com tronco AGV
echo "Teste 2: Com tronco AGV\n";
$callResponse2 = Http::withHeaders([
    'User-Agent' => 'OpenAPI',
    'Content-Type' => 'application/json',
    'Authorization' => $token
])->post('https://angovoipdemo.pbx.yeastarycm.co.za/openapi/v1.0/call/dial', [
    'caller' => '1004',
    'callee' => '921203370',
    'call_id' => $callId . '_2',
    'trunk' => 'AGV'
]);

$callData2 = $callResponse2->json();
echo "Resultado: " . json_encode($callData2, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE) . "\n\n";

// Teste 3: Com trunk (minúsculo)
echo "Teste 3: Com trunk (minúsculo)\n";
$callResponse3 = Http::withHeaders([
    'User-Agent' => 'OpenAPI',
    'Content-Type' => 'application/json',
    'Authorization' => $token
])->post('https://angovoipdemo.pbx.yeastarycm.co.za/openapi/v1.0/call/dial', [
    'caller' => '1004',
    'callee' => '921203370',
    'call_id' => $callId . '_3',
    'trunk' => 'agv'
]);

$callData3 = $callResponse3->json();
echo "Resultado: " . json_encode($callData3, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE) . "\n\n";

echo "📞 Verifique o CDR para ver qual teste funcionou!\n";
echo "   Call IDs:\n";
echo "   - Teste 1: {$callId}_1\n";
echo "   - Teste 2: {$callId}_2\n";
echo "   - Teste 3: {$callId}_3\n";
