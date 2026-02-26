<?php

return [
    /*
    |--------------------------------------------------------------------------
    | SMS Provider Configuration
    |--------------------------------------------------------------------------
    |
    | Configure o provedor de SMS que deseja usar.
    | Opções: twilio, telcosms, aws, custom
    |
    */

    'enabled' => env('SMS_ENABLED', false),

    'provider' => env('SMS_PROVIDER', 'telcosms'),

    /*
    |--------------------------------------------------------------------------
    | TelcoSMS Configuration (Angola)
    |--------------------------------------------------------------------------
    |
    | Configurações para o provedor TelcoSMS
    | API: https://www.telcosms.co.ao
    |
    */

    'api_key' => env('SMS_API_KEY', env('TELCOSMS_API_KEY')),
    'api_secret' => env('SMS_API_SECRET'), // Não usado no TelcoSMS, mas mantido para compatibilidade
    'from_number' => env('SMS_FROM_NUMBER'), // Não usado no TelcoSMS, mas mantido para compatibilidade

    /*
    |--------------------------------------------------------------------------
    | Twilio Configuration
    |--------------------------------------------------------------------------
    |
    | Configurações para o provedor Twilio (alternativa)
    |
    */

    'twilio_account_sid' => env('TWILIO_ACCOUNT_SID'),
    'twilio_auth_token' => env('TWILIO_AUTH_TOKEN'),
    'twilio_from_number' => env('TWILIO_FROM_NUMBER'),

    /*
    |--------------------------------------------------------------------------
    | Custom API Configuration
    |--------------------------------------------------------------------------
    |
    | Configurações para API customizada de SMS
    |
    */

    'api_url' => env('SMS_API_URL'),

    /*
    |--------------------------------------------------------------------------
    | SMS Settings
    |--------------------------------------------------------------------------
    |
    | Configurações gerais de SMS
    |
    */

    'auto_send_confirmacao' => env('SMS_AUTO_SEND_CONFIRMACAO', false),
    'auto_send_cancelamento' => env('SMS_AUTO_SEND_CANCELAMENTO', false),
    'auto_send_lembrete' => env('SMS_AUTO_SEND_LEMBRETE', false),
    'lembrete_horas_antes' => env('SMS_LEMBRETE_HORAS_ANTES', 24),
];

