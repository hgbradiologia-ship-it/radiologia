<?php

return [
    /*
    |--------------------------------------------------------------------------
    | Yeastar P-Series Configuration
    |--------------------------------------------------------------------------
    |
    | Configurações para o Yeastar P-Series Cloud Edition
    | Versão do Firmware: 84.21.0.66
    | Documentação: https://help.yeastar.com/en/p-series-cloud-edition/developer-guide/about-this-guide.html
    |
    */

    /*
    |--------------------------------------------------------------------------
    | API Configuration
    |--------------------------------------------------------------------------
    */
    'api_url' => env('YEASTAR_API_URL', 'https://clamatec.pbx.yeastarycm.co.za'),
    'api_port' => env('YEASTAR_API_PORT', 443),
    'client_id' => env('YEASTAR_CLIENT_ID'),
    'client_secret' => env('YEASTAR_CLIENT_SECRET'),
    'api_version' => env('YEASTAR_API_VERSION', 'v1.0'),
    
    /*
    |--------------------------------------------------------------------------
    | SIP Configuration (opcional - para chamadas diretas via SIP)
    |--------------------------------------------------------------------------
    */
    'sip_enabled' => env('YEASTAR_SIP_ENABLED', false), // Pode não aceitar conexões SIP externas - usar API REST se falhar
    'sip_server' => env('YEASTAR_SIP_SERVER', 'clamatec.pbx.yeastarycm.co.za'),
    'sip_username' => env('YEASTAR_SIP_USERNAME', '1000'), // Extensão 1000
    'sip_password' => env('YEASTAR_SIP_PASSWORD', '6eqsuKnNXJ'), // Senha SIP
    'sip_domain' => env('YEASTAR_SIP_DOMAIN', 'clamatec.pbx.yeastarycm.co.za'),
    'sip_port' => env('YEASTAR_SIP_PORT', 5060),
    
    /*
    |--------------------------------------------------------------------------
    | Call Configuration
    |--------------------------------------------------------------------------
    */
    'from_extension' => env('YEASTAR_FROM_EXTENSION', '1000'), // Extensão de origem para chamadas
    'caller_id' => env('YEASTAR_CALLER_ID', 'Sistema Hospitalar'),
    'outbound_prefix' => env('YEASTAR_OUTBOUND_PREFIX', ''), // Prefixo para linha externa (ex: "9")
    'outbound_trunk' => env('YEASTAR_OUTBOUND_TRUNK', 'AGV'), // Tronco para chamadas externas (ex: "AGV")
    'dial_permission' => env('YEASTAR_DIAL_PERMISSION', null), // Extensão com permissões de saída (se 1000 não tiver)
    'ivr_id' => env('YEASTAR_IVR_ID', null), // ID do IVR configurado no Yeastar para tocar mensagens TTS
    'ivr_number' => env('YEASTAR_IVR_NUMBER', '6200'), // Número do IVR (usado como caller para evitar Agent Call)
    'queue_id' => env('YEASTAR_QUEUE_ID', '1'), // ID da fila (queue) configurada no Yeastar para tocar áudio
    'timeout' => env('YEASTAR_TIMEOUT', 30), // Timeout em segundos
    'enabled' => env('YEASTAR_ENABLED', false),
    
    /*
    |--------------------------------------------------------------------------
    | Chamadas Automáticas
    |--------------------------------------------------------------------------
    */
    'auto_call_cancelamento' => env('YEASTAR_AUTO_CALL_CANCELAMENTO', false),
    
    /*
    |--------------------------------------------------------------------------
    | Audio/IVR Configuration
    |--------------------------------------------------------------------------
    */
    'play_audio_enabled' => env('YEASTAR_PLAY_AUDIO_ENABLED', true),
    'audio_storage_path' => env('YEASTAR_AUDIO_STORAGE_PATH', storage_path('app/audio')),
    
    /*
    |--------------------------------------------------------------------------
    | AMI (Asterisk Manager Interface) Configuration
    |--------------------------------------------------------------------------
    | Para controle avançado de chamadas via AMI
    */
    'ami_enabled' => env('YEASTAR_AMI_ENABLED', false),
    'ami_host' => env('YEASTAR_AMI_HOST', env('YEASTAR_API_URL')),
    'ami_port' => env('YEASTAR_AMI_PORT', 5038),
    'ami_user' => env('YEASTAR_AMI_USER', env('YEASTAR_FROM_EXTENSION', '1000')),
    'ami_password' => env('YEASTAR_AMI_PASSWORD', env('YEASTAR_SIP_PASSWORD')),
    
    /*
    |--------------------------------------------------------------------------
    | Music on Hold (MoH) Configuration
    |--------------------------------------------------------------------------
    | Para usar MoH com streaming URL para áudio dinâmico
    */
    'moh_enabled' => env('YEASTAR_MOH_ENABLED', false),
    'moh_playlist_id' => env('YEASTAR_MOH_PLAYLIST_ID', null),
    
    /*
    |--------------------------------------------------------------------------
    | Call Flow Designer (CFD) Configuration
    |--------------------------------------------------------------------------
    | Para chamadas com TTS dinâmico usando Call Flow Designer
    | 
    | Como funciona:
    | 1. Sistema faz chamada usando CFD como caller
    | 2. CFD faz HTTP Request para webhook_url passando número chamado
    | 3. Webhook retorna mensagem personalizada
    | 4. CFD usa TTS Prompt para tocar a mensagem
    */
    'cfd_enabled' => env('YEASTAR_CFD_ENABLED', true),
    'cfd_flow_id' => env('YEASTAR_CFD_FLOW_ID', null), // ID do fluxo no Call Flow Designer (opcional)
    'cfd_number' => env('YEASTAR_CFD_NUMBER', '6900'), // Número do CFD (ex: 6900)
    'cfd_webhook_url' => env('YEASTAR_CFD_WEBHOOK_URL', null), // URL do webhook que CFD chama (ex: https://saudekonecta.ao/api/yeastar/cfd/mensagem)
];
