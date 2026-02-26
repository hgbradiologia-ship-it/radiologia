<!DOCTYPE html>
<html lang="pt">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Requisição de Exames - Atendimento</title>
    <style>
        * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
        }
        
        body {
            font-family: 'DejaVu Sans', Arial, sans-serif;
            font-size: 9px;
            color: #1a1a1a;
            line-height: 1.5;
            margin: 0;
            padding: 0;
            background: #ffffff;
        }
        
        .documento-container {
            width: 105mm;
            height: 148mm;
            background: #ffffff;
            position: absolute;
            top: 0;
            left: 0;
            padding: 3mm;
            box-sizing: border-box;
            display: flex;
            flex-direction: column;
        }
        
        .header-modern {
            background: linear-gradient(135deg, #2c5530 0%, #3d6b42 100%);
            color: #000000;
            padding: 1.5mm;
            border-radius: 3px 3px 0 0;
            margin-bottom: 1.5mm;
            text-align: center;
            flex-shrink: 0;
        }
        
        .logo-container {
            margin-bottom: 0.5mm;
        }
        
        .logo-container img {
            max-height: 8mm;
            max-width: 45mm;
            filter: brightness(0);
            display: block;
            margin: 0 auto;
        }
        
        .governo-info {
            font-size: 6px;
            font-weight: bold;
            margin-bottom: 0.2mm;
            opacity: 1;
            line-height: 1.2;
            color: #000000;
            display: block;
            letter-spacing: 0.1px;
            text-transform: uppercase;
        }
        
        .instituicao-nome {
            font-size: 10px;
            font-weight: bold;
            margin: 0.5mm 0 0.3mm 0;
            letter-spacing: 0.3px;
            color: #000000;
            display: block;
        }
        
        .documento-title {
            background: #f8f9fa;
            border-left: 3px solid #2c5530;
            padding: 0.5mm 1.2mm;
            margin-bottom: 0.8mm;
            border-radius: 2px;
            flex-shrink: 0;
        }
        
        .documento-title h1 {
            font-size: 7px;
            font-weight: bold;
            color: #2c5530;
            text-transform: uppercase;
            margin: 0;
        }
        
        .documento-title .numero {
            font-size: 4px;
            color: #666;
            margin-top: 0.2mm;
        }
        
        .info-section {
            margin-bottom: 1mm;
            flex-shrink: 0;
        }
        
        .section-title {
            font-size: 7px;
            font-weight: bold;
            color: #2c5530;
            margin-bottom: 0.5mm;
            padding-bottom: 0.3mm;
            border-bottom: 1.5px solid #2c5530;
            text-transform: uppercase;
            letter-spacing: 0.2px;
            flex-shrink: 0;
        }
        
        .info-compact {
            background: #f8f9fa;
            padding: 0.8mm 1.2mm;
            margin-bottom: 1mm;
            border: 1px solid #e9ecef;
            border-radius: 2px;
            flex-shrink: 0;
        }
        
        .info-line {
            display: flex;
            justify-content: space-between;
            align-items: center;
            font-size: 6px;
            margin-bottom: 0.3mm;
        }
        
        .info-line:last-child {
            margin-bottom: 0;
        }
        
        .info-label {
            font-weight: 600;
            color: #495057;
            font-size: 6px;
            margin-right: 2mm;
        }
        
        .info-value {
            color: #1a1a1a;
            font-size: 6px;
            text-align: right;
            flex: 1;
        }
        
        .exame-box {
            background: #f8f9fa;
            padding: 1mm 1.2mm;
            border-left: 3px solid #2c5530;
            border-radius: 2px;
            margin-bottom: 0.5mm;
        }
        
        .exame-nome {
            font-size: 7px;
            font-weight: bold;
            color: #2c5530;
            margin-bottom: 0.2mm;
            display: flex;
            align-items: center;
            justify-content: space-between;
        }
        
        .exame-codigo {
            font-size: 5px;
            color: #666;
        }
        
        .urgente-badge {
            display: inline-block;
            padding: 0.2mm 1mm;
            background: #dc3545;
            color: #fff;
            border-radius: 8px;
            font-size: 5px;
            font-weight: bold;
            text-transform: uppercase;
            margin-left: 1mm;
        }
        
        .observacoes-box {
            background: #fafafa;
            padding: 2mm;
            border: 1px solid #e9ecef;
            border-radius: 3px;
            margin-top: 1mm;
            min-height: 15mm;
        }
        
        .observacoes-text {
            font-size: 6px;
            color: #1a1a1a;
            line-height: 1.6;
            white-space: pre-wrap;
            word-wrap: break-word;
        }
        
        .assinatura-section {
            margin-top: 3mm;
            text-align: right;
        }
        
        .assinatura-line {
            border-top: 1px solid #000;
            width: 60mm;
            margin: 4mm auto 0.5mm;
        }
        
        .assinatura-text {
            font-size: 6px;
            color: #495057;
            text-align: center;
        }
        
        .footer-modern {
            background: #f8f9fa;
            border-top: 1.5px solid #2c5530;
            padding: 0.6mm 1.5mm;
            margin-top: 1mm;
            border-radius: 0 0 3px 3px;
            text-align: center;
            flex-shrink: 0;
        }
        
        .footer-modern .texto {
            font-size: 6px;
            color: #495057;
            line-height: 1.2;
        }
        
        @page {
            margin: 0;
            size: A4;
        }
        
        .documento-container * {
            max-width: 100%;
            box-sizing: border-box;
        }
    </style>
</head>
<body>
    <div class="documento-container">
        <!-- Cabeçalho -->
        <div class="header-modern">
            @if($configuracao && $configuracao->mostrar_logo && $logo_base64)
                <div class="logo-container">
                    <img src="{{ $logo_base64 }}" alt="Logo">
                </div>
            @endif
            
            @if($configuracao)
                @if($configuracao->a_republica)
                    <div class="governo-info">{{ $configuracao->a_republica }}</div>
                @else
                    <div class="governo-info">REPÚBLICA DE ANGOLA</div>
                @endif
                @if($configuracao->o_ministerio)
                    <div class="governo-info">{{ $configuracao->o_ministerio }}</div>
                @else
                    <div class="governo-info">MINISTÉRIO DA SAÚDE</div>
                @endif
                @if($configuracao->o_governo)
                    <div class="governo-info">{{ $configuracao->o_governo }}</div>
                @else
                    <div class="governo-info">REPÚBLICA DE ANGOLA</div>
                @endif
                
                <div class="instituicao-nome">{{ $configuracao->nome_instituicao }}</div>
            @else
                <div class="instituicao-nome">SaúdeConecta</div>
            @endif
        </div>
        
        <!-- Título do Documento -->
        <div class="documento-title">
            <h1>REQUISIÇÃO DE EXAMES LABORATORIAIS</h1>
            <div class="numero">Atendimento Nº {{ str_pad($atendimento->id, 6, '0', STR_PAD_LEFT) }} | Emitido em: {{ $data_emissao }}</div>
        </div>
        
        <!-- Dados Compactos -->
        <div class="info-compact">
            <div class="info-line">
                <span class="info-label">Paciente:</span>
                <span class="info-value">{{ $atendimento->paciente->nome }} | NIF: {{ $atendimento->paciente->nif }}</span>
            </div>
            @if($atendimento->paciente->data_nascimento)
            <div class="info-line">
                <span class="info-label">Nascimento:</span>
                <span class="info-value">{{ \Carbon\Carbon::parse($atendimento->paciente->data_nascimento)->format('d/m/Y') }}</span>
            </div>
            @endif
            <div class="info-line">
                <span class="info-label">Atendimento:</span>
                <span class="info-value">{{ \Carbon\Carbon::parse($atendimento->data_atendimento)->format('d/m/Y') }}@if($atendimento->hora_atendimento) às {{ \Carbon\Carbon::parse($atendimento->hora_atendimento)->format('H:i') }}@endif</span>
            </div>
            @if($atendimento->medico || $atendimento->enfermeiro)
            <div class="info-line">
                <span class="info-label">Profissional:</span>
                <span class="info-value">
                    {{ $atendimento->medico->nome ?? $atendimento->enfermeiro->nome }}
                    @if($atendimento->medico && $atendimento->medico->crm) (Nº Ordem: {{ $atendimento->medico->crm }})@endif
                    @if($atendimento->enfermeiro && $atendimento->enfermeiro->registro) (Reg: {{ $atendimento->enfermeiro->registro }})@endif
                </span>
            </div>
            @endif
        </div>
        
        <!-- Exames Solicitados -->
        <div class="info-section">
            <div class="section-title">Exames Solicitados ({{ $solicitacoes->count() }})</div>
            @foreach($solicitacoes as $solicitacao)
            <div class="exame-box">
                <div class="exame-nome">
                    <span>{{ $solicitacao->exame->nome ?? 'Exame não especificado' }}</span>
                    @if($solicitacao->urgente)
                        <span class="urgente-badge">URGENTE</span>
                    @endif
                </div>
                @if($solicitacao->exame && $solicitacao->exame->codigo)
                <div class="exame-codigo">Cód: {{ $solicitacao->exame->codigo }}</div>
                @endif
                @if($solicitacao->observacoes)
                <div class="exame-codigo" style="margin-top: 0.2mm; font-style: italic;">Obs: {{ $solicitacao->observacoes }}</div>
                @endif
                @if($solicitacao->data_prevista_realizacao)
                <div class="exame-codigo" style="margin-top: 0.2mm;">Data: {{ \Carbon\Carbon::parse($solicitacao->data_prevista_realizacao)->format('d/m/Y') }}</div>
                @endif
            </div>
            @endforeach
        </div>
        
        <!-- Assinatura -->
        <div class="assinatura-section">
            <div class="assinatura-line"></div>
            <div class="assinatura-text">
                @if($atendimento->medico)
                    {{ $atendimento->medico->nome }}@if($atendimento->medico->crm) - Nº Ordem: {{ $atendimento->medico->crm }}@endif
                @elseif($atendimento->enfermeiro)
                    {{ $atendimento->enfermeiro->nome }}@if($atendimento->enfermeiro->registro) - Registo: {{ $atendimento->enfermeiro->registro }}@endif
                @else
                    Profissional Solicitante
                @endif
            </div>
        </div>
        
        <!-- Rodapé -->
        <div class="footer-modern">
            <div class="texto">Documento gerado automaticamente pelo sistema</div>
        </div>
    </div>
</body>
</html>

