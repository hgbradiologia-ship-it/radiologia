<!DOCTYPE html>
<html lang="pt">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Resumo de Consulta</title>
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
            width: 100%;
            max-width: 100%;
            background: #ffffff;
            margin: 0 auto;
            padding: 3mm;
            box-sizing: border-box;
        }
        
        .header-modern {
            background: linear-gradient(135deg, #2c5530 0%, #3d6b42 100%);
            color: #000000;
            padding: 2mm;
            border-radius: 3px 3px 0 0;
            margin-bottom: 2mm;
            text-align: center;
        }
        
        .logo-container {
            margin-bottom: 0.5mm;
        }
        
        .logo-container img {
            max-height: 10mm;
            max-width: 50mm;
            filter: brightness(0);
            display: block;
            margin: 0 auto;
        }
        
        .governo-info {
            font-size: 7px;
            font-weight: bold;
            margin-bottom: 0.3mm;
            line-height: 1.2;
            color: #000000;
            display: block;
            letter-spacing: 0.1px;
            text-transform: uppercase;
        }
        
        .instituicao-nome {
            font-size: 11px;
            font-weight: bold;
            margin: 0.5mm 0 0.3mm 0;
            letter-spacing: 0.3px;
            color: #000000;
            display: block;
        }
        
        .documento-title {
            background: #f8f9fa;
            border-left: 3px solid #2c5530;
            padding: 1mm 2mm;
            margin-bottom: 2mm;
            border-radius: 2px;
        }
        
        .documento-title h1 {
            font-size: 10px;
            font-weight: bold;
            color: #2c5530;
            text-transform: uppercase;
            margin: 0;
        }
        
        .documento-title .numero {
            font-size: 8px;
            color: #666;
            margin-top: 0.2mm;
        }
        
        .info-grid {
            display: table;
            width: 100%;
            margin-bottom: 2mm;
            border-collapse: collapse;
        }
        
        .info-row {
            display: table-row;
        }
        
        .info-cell {
            display: table-cell;
            padding: 0.8mm 1mm;
            border-bottom: 1px solid #e9ecef;
            font-size: 8px;
        }
        
        .info-label {
            font-weight: 600;
            color: #495057;
            width: 35%;
            background: #f8f9fa;
        }
        
        .info-value {
            color: #1a1a1a;
            width: 65%;
        }
        
        .section-title {
            font-size: 9px;
            font-weight: bold;
            color: #2c5530;
            margin: 2mm 0 1mm 0;
            padding-bottom: 0.5mm;
            border-bottom: 2px solid #2c5530;
            text-transform: uppercase;
        }
        
        .content-box {
            background: #f8f9fa;
            padding: 2mm;
            border: 1px solid #e9ecef;
            border-left: 3px solid #2c5530;
            border-radius: 3px;
            margin-bottom: 1.5mm;
        }
        
        .content-text {
            font-size: 8px;
            color: #1a1a1a;
            line-height: 1.6;
            white-space: pre-wrap;
            word-wrap: break-word;
        }
        
        .vitals-grid {
            display: table;
            width: 100%;
            margin-bottom: 1.5mm;
            border-collapse: collapse;
        }
        
        .vital-item {
            display: table-cell;
            width: 16.66%;
            padding: 1mm;
            text-align: center;
            border: 1px solid #e9ecef;
            background: #ffffff;
        }
        
        .vital-label {
            font-size: 7px;
            color: #666;
            margin-bottom: 0.2mm;
        }
        
        .vital-value {
            font-size: 8px;
            font-weight: bold;
            color: #1a1a1a;
        }
        
        .assinatura-section {
            margin-top: 5mm;
            text-align: right;
        }
        
        .assinatura-line {
            border-top: 1px solid #000;
            width: 50mm;
            margin: 5mm auto 0.5mm;
        }
        
        .assinatura-text {
            font-size: 7px;
            color: #495057;
            text-align: center;
        }
        
        .footer-modern {
            background: #f8f9fa;
            border-top: 1px solid #2c5530;
            padding: 0.5mm 2mm;
            margin-top: 2mm;
            border-radius: 0 0 3px 3px;
            text-align: center;
        }
        
        .footer-modern .texto {
            font-size: 6px;
            color: #495057;
            line-height: 1.2;
        }
        
        @page {
            margin: 3mm;
            size: A4;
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
                
                <div class="instituicao-nome">{{ $configuracao->nome_instituicao }}</div>
            @else
                <div class="instituicao-nome">SaúdeConecta</div>
            @endif
        </div>
        
        <!-- Título do Documento -->
        <div class="documento-title">
            <h1>RESUMO DE CONSULTA MÉDICA</h1>
            <div class="numero">Nº {{ str_pad($consulta->id, 6, '0', STR_PAD_LEFT) }} | {{ \Carbon\Carbon::parse($consulta->data_consulta)->format('d/m/Y') }} | {{ $data_emissao }}</div>
        </div>
        
        <!-- Dados do Paciente e Consulta -->
        <div class="info-grid">
            <div class="info-row">
                <div class="info-cell info-label">Paciente:</div>
                <div class="info-cell info-value">{{ $consulta->paciente->nome }}</div>
            </div>
            <div class="info-row">
                <div class="info-cell info-label">NIF:</div>
                <div class="info-cell info-value">{{ $consulta->paciente->nif }}</div>
            </div>
            @if($consulta->paciente->data_nascimento)
            <div class="info-row">
                <div class="info-cell info-label">Data Nascimento:</div>
                <div class="info-cell info-value">{{ \Carbon\Carbon::parse($consulta->paciente->data_nascimento)->format('d/m/Y') }}</div>
            </div>
            @endif
            @if($consulta->medico)
            <div class="info-row">
                <div class="info-cell info-label">Médico:</div>
                <div class="info-cell info-value">{{ $consulta->medico->nome }}@if($consulta->medico->especialidade) - {{ $consulta->medico->especialidade }}@endif</div>
            </div>
            @endif
            @if($consulta->sala)
            <div class="info-row">
                <div class="info-cell info-label">Sala:</div>
                <div class="info-cell info-value">{{ $consulta->sala->numero }}@if($consulta->sala->nome) - {{ $consulta->sala->nome }}@endif</div>
            </div>
            @endif
        </div>
        
        <!-- Queixa Principal -->
        @if($consulta->queixa_principal)
        <div class="section-title">Queixa Principal</div>
        <div class="content-box">
            <div class="content-text">{{ $consulta->queixa_principal }}</div>
        </div>
        @endif
        
        <!-- Sinais Vitais -->
        @if($consulta->pressao_arterial || $consulta->frequencia_cardiaca || $consulta->frequencia_respiratoria || $consulta->temperatura || $consulta->peso || $consulta->altura)
        <div class="section-title">Sinais Vitais</div>
        <div class="vitals-grid">
            @if($consulta->pressao_arterial)
            <div class="vital-item">
                <div class="vital-label">PA</div>
                <div class="vital-value">{{ $consulta->pressao_arterial }}</div>
            </div>
            @endif
            @if($consulta->frequencia_cardiaca)
            <div class="vital-item">
                <div class="vital-label">FC</div>
                <div class="vital-value">{{ $consulta->frequencia_cardiaca }}</div>
            </div>
            @endif
            @if($consulta->frequencia_respiratoria)
            <div class="vital-item">
                <div class="vital-label">FR</div>
                <div class="vital-value">{{ $consulta->frequencia_respiratoria }}</div>
            </div>
            @endif
            @if($consulta->temperatura)
            <div class="vital-item">
                <div class="vital-label">Temp</div>
                <div class="vital-value">{{ $consulta->temperatura }}°C</div>
            </div>
            @endif
            @if($consulta->peso)
            <div class="vital-item">
                <div class="vital-label">Peso</div>
                <div class="vital-value">{{ $consulta->peso }} kg</div>
            </div>
            @endif
            @if($consulta->altura)
            <div class="vital-item">
                <div class="vital-label">Altura</div>
                <div class="vital-value">{{ $consulta->altura }} cm</div>
            </div>
            @endif
        </div>
        @endif
        
        <!-- Diagnóstico -->
        @if($consulta->diagnostico)
        <div class="section-title">Diagnóstico</div>
        <div class="content-box">
            <div class="content-text">{{ $consulta->diagnostico }}</div>
        </div>
        @endif
        
        <!-- Conduta -->
        @if($consulta->conduta)
        <div class="section-title">Conduta</div>
        <div class="content-box">
            <div class="content-text">{{ $consulta->conduta }}</div>
        </div>
        @endif
        
        <!-- Prescrição (resumida) -->
        @if($consulta->prescricao)
        <div class="section-title">Prescrição</div>
        <div class="content-box">
            <div class="content-text">{{ $consulta->prescricao }}</div>
        </div>
        @endif
        
        <!-- Observações -->
        @if($consulta->observacoes)
        <div class="section-title">Observações</div>
        <div class="content-box">
            <div class="content-text">{{ $consulta->observacoes }}</div>
        </div>
        @endif
        
        <!-- Assinatura -->
        <div class="assinatura-section">
            <div class="assinatura-line"></div>
            <div class="assinatura-text">
                @if($consulta->medico)
                    {{ $consulta->medico->nome }}@if($consulta->medico->crm) - Nº Ordem: {{ $consulta->medico->crm }}@endif
                @else
                    Médico Responsável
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

