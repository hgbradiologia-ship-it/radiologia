<?php

return [
    /*
    |--------------------------------------------------------------------------
    | Twilio Configuration
    |--------------------------------------------------------------------------
    |
    | Configurações para o Twilio (SMS e Voice)
    |
    */

    'account_sid' => env('TWILIO_ACCOUNT_SID'),
    'auth_token' => env('TWILIO_AUTH_TOKEN'),
    'voice_from_number' => env('TWILIO_VOICE_FROM_NUMBER'),
    'sms_from_number' => env('TWILIO_SMS_FROM_NUMBER', env('TWILIO_FROM_NUMBER')),
    
    /*
    |--------------------------------------------------------------------------
    | Twilio Voice Configuration
    |--------------------------------------------------------------------------
    |
    | URL para o TwiML que será usado nas chamadas de voz
    | Esta URL deve ser acessível publicamente
    |
    */
    
    'twiml_url' => env('TWILIO_TWIML_URL', env('APP_URL') . '/api/twilio/voice/twiml'),
    
    /*
    |--------------------------------------------------------------------------
    | Voice Settings
    |--------------------------------------------------------------------------
    |
    | Configurações gerais de chamadas de voz
    |
    */
    
    'voice_enabled' => env('TWILIO_VOICE_ENABLED', false),
    'voice_language' => env('TWILIO_VOICE_LANGUAGE', 'pt-BR'),
    'voice_gender' => env('TWILIO_VOICE_GENDER', 'female'), // female ou male
    
    /*
    |--------------------------------------------------------------------------
    | Cloud PBX Configuration
    |--------------------------------------------------------------------------
    |
    | Configurações para o Cloud PBX
    |
    */
    
    'record_calls' => env('TWILIO_RECORD_CALLS', false),
    'ivr_enabled' => env('TWILIO_IVR_ENABLED', false),
    'queue_enabled' => env('TWILIO_QUEUE_ENABLED', false),
];
