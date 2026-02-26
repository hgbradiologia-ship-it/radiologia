<?php

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\RaioXController;
use App\Http\Controllers\Api\UserController;
use App\Http\Controllers\Api\HospitalController;
use App\Http\Controllers\Api\MwlController;
use Illuminate\Support\Facades\Route;

// IMPORTANTE:
// Neste projeto as rotas são carregadas via AppServiceProvider (require),
// então precisamos aplicar explicitamente o middleware group 'api' aqui
// (inclui SubstituteBindings -> route model binding).
Route::middleware('api')->prefix('api')->group(function () {
    Route::post('/raio-x/webhook', [RaioXController::class, 'webhook']);
    Route::post('/raio-x/receber-sync', [RaioXController::class, 'receberSync']);
    Route::post('/login', [AuthController::class, 'login']);
    Route::get('/mwl/worklist', [MwlController::class, 'worklist']);
    // Preview público para QR (usa token via query string)
    Route::get('raio-x/{id}/preview-qr', [RaioXController::class, 'previewQr']);

    Route::middleware('auth:sanctum')->group(function () {
        Route::post('/logout', [AuthController::class, 'logout']);
        Route::get('/me', [AuthController::class, 'me']);

        Route::get('users', [UserController::class, 'index']);
        Route::post('users', [UserController::class, 'store']);
        Route::put('users/{id}', [UserController::class, 'update']);
        Route::delete('users/{id}', [UserController::class, 'destroy']);

        Route::get('hospitais', [HospitalController::class, 'index']);

        // Raio-X
        Route::get('raio-x', [RaioXController::class, 'index']);
        Route::get('raio-x/verificar-orthanc', [RaioXController::class, 'verificarOrthanc']);
        Route::post('raio-x/sincronizar-todos', [RaioXController::class, 'sincronizarTodos']);
        Route::get('raio-x/sync-eventos', [RaioXController::class, 'syncEventos']);
        Route::get('raio-x/sincronizar', [RaioXController::class, 'sincronizar']);
        Route::post('raio-x/sincronizar', [RaioXController::class, 'sincronizar']);
        Route::get('raio-x/{id}/preview', [RaioXController::class, 'preview']);
        Route::get('raio-x/{id}/download', [RaioXController::class, 'download']);
        Route::post('raio-x/{id}/processar', [RaioXController::class, 'processar']);
        Route::delete('raio-x/{id}', [RaioXController::class, 'destroy']);
        Route::post('raio-x/apagar-todos', [RaioXController::class, 'apagarTodos']);
        Route::get('raio-x/{id}', [RaioXController::class, 'show']);

        // MWL (Modality Worklist)
        Route::get('mwl', [MwlController::class, 'index']);
        Route::post('mwl', [MwlController::class, 'store']);
        Route::put('mwl/{id}', [MwlController::class, 'update']);
        Route::post('mwl/{id}/status', [MwlController::class, 'updateStatus']);
        Route::delete('mwl/{id}', [MwlController::class, 'destroy']);
    });
});
