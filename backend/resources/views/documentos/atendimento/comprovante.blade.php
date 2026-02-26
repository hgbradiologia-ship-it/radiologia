<!DOCTYPE html>
<html lang="pt">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Comprovante de Atendimento</title>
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
            line-height: 1.4;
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
            margin-bottom: 1mm;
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
        
        .status-badge {
            display: inline-block;
            padding: 0.2mm 1mm;
            border-radius: 8px;
            font-size: 5px;
            font-weight: bold;
            text-transform: uppercase;
            letter-spacing: 0.2px;
        }
        
        .badge-finalizado {
            background: #28a745;
            color: #fff;
        }
        
        .badge-em_andamento {
            background: #17a2b8;
            color: #fff;
        }
        
        .badge-cancelado {
            background: #dc3545;
            color: #fff;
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
            <h1>COMPROVANTE DE ATENDIMENTO</h1>
            <div class="numero">Atendimento Nº {{ str_pad($atendimento->id, 6, '0', STR_PAD_LEFT) }} | Emitido em: {{ $data_emissao }}</div>
        </div>
        
        <!-- Dados Compactos -->
        <div class="info-compact">
            <div class="info-line">
                <span class="info-label">Paciente:</span>
                <span class="info-value">{{ $atendimento->paciente->nome }} | NIF: {{ $atendimento->paciente->nif }}</span>
            </div>
            @if($atendimento->paciente->telefone)
            <div class="info-line">
                <span class="info-label">Telefone:</span>
                <span class="info-value">{{ $atendimento->paciente->telefone }}</span>
            </div>
            @endif
            <div class="info-line">
                <span class="info-label">Data/Hora:</span>
                <span class="info-value">{{ \Carbon\Carbon::parse($atendimento->data_atendimento)->format('d/m/Y') }}@if($atendimento->hora_atendimento) às {{ \Carbon\Carbon::parse($atendimento->hora_atendimento)->format('H:i') }}@endif</span>
            </div>
            <div class="info-line">
                <span class="info-label">Tipo:</span>
                <span class="info-value">{{ ucfirst($atendimento->tipo_atendimento) }} | <span class="status-badge badge-{{ $atendimento->status }}">{{ ucfirst(str_replace('_', ' ', $atendimento->status)) }}</span></span>
            </div>
            @if($atendimento->medico)
            <div class="info-line">
                <span class="info-label">Médico:</span>
                <span class="info-value">{{ $atendimento->medico->nome }}@if($atendimento->medico->especialidade) ({{ $atendimento->medico->especialidade }})@endif</span>
            </div>
            @endif
            @if($atendimento->enfermeiro)
            <div class="info-line">
                <span class="info-label">Enfermeiro:</span>
                <span class="info-value">{{ $atendimento->enfermeiro->nome }}@if($atendimento->enfermeiro->registro) (Reg: {{ $atendimento->enfermeiro->registro }})@endif</span>
            </div>
            @endif
            @if($atendimento->hospital)
            <div class="info-line">
                <span class="info-label">Hospital:</span>
                <span class="info-value">{{ $atendimento->hospital->nome }}</span>
            </div>
            @endif
        </div>
        
        @if($atendimento->queixa_principal)
        <div class="info-section">
            <div class="section-title">Queixa Principal</div>
            <div style="font-size: 6px; color: #1a1a1a; padding: 0.8mm; background: #f8f9fa; border-radius: 2px; line-height: 1.4;">
                {{ $atendimento->queixa_principal }}
            </div>
        </div>
        @endif
        
        <!-- Rodapé -->
        <div class="footer-modern">
            <div class="texto">Documento gerado automaticamente pelo sistema</div>
        </div>
    </div>
</body>
</html>

