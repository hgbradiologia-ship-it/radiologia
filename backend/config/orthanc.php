<?php

return [
    /*
    |--------------------------------------------------------------------------
    | Orthanc DICOM Server (Raio-X / Imagem)
    |--------------------------------------------------------------------------
    |
    | Configuração para integração com o servidor Orthanc que recebe e armazena
    | imagens DICOM (raio-X e outras modalidades) dos equipamentos.
    |
    */

    'enabled' => env('ORTHANC_ENABLED', false),

    'url' => rtrim(env('ORTHANC_URL', 'http://localhost:8042'), '/'),

    'username' => env('ORTHANC_USERNAME', 'orthanc'),
    'password' => env('ORTHANC_PASSWORD', 'orthanc'),

    /*
    | Webhook: Orthanc pode notificar quando uma nova instância é armazenada.
    | Configure no Orthanc (Lua) OnStoredInstance para chamar:
    | POST {webhook_url} com body: {"EventType":"StoredInstance","ID":"...","Path":"Instances"}
    */
    'webhook_url_path' => env('ORTHANC_WEBHOOK_PATH', 'api/raio-x/webhook'),
    'webhook_secret' => env('ORTHANC_WEBHOOK_SECRET'),

    /*
    | Timeout para requisições HTTP ao Orthanc (segundos)
    */
    'timeout' => (int) env('ORTHANC_TIMEOUT', 30),

    /*
    | Modalidades a considerar como "raio-X" (lista para filtro)
    */
    'modalidades_raio_x' => ['DX', 'CR', 'RG', 'XR'],

    /*
    | Modalidades a excluir da listagem (não são imagens de diagnóstico)
    | SR = Structured Report (relatórios de dose de radiação)
    | PR = Presentation State
    | KO = Key Object Selection
    */
    'modalidades_excluidas' => ['SR', 'PR', 'KO'],

    /*
    | MWL (Modality Worklist) - Token para o serviço DICOM MWL SCP aceder à API
    */
    'mwl_token' => env('MWL_TOKEN'),

    /*
    | Sync local → central: token para o endpoint receber-sync (ambiente central).
    | Definir RAIOX_SYNC_TOKEN no .env do servidor central.
    */
    'sync_token' => env('RAIOX_SYNC_TOKEN'),

    /*
    | Sync local → central: URL e token do central (ambiente local).
    | No servidor local definir CENTRAL_RAIOX_URL (ex: https://radiologia.ao/api) e CENTRAL_SYNC_TOKEN.
    */
    'central_sync_url' => rtrim(env('CENTRAL_RAIOX_URL', ''), '/'),
    'central_sync_token' => env('CENTRAL_SYNC_TOKEN'),
];
