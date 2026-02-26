<!DOCTYPE html>
<html lang="pt">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Relatório de Especialidades por Hospital</title>
    <style>
        * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
        }
        
        body {
            font-family: 'DejaVu Sans', Arial, sans-serif;
            font-size: 8px;
            color: #1a1a1a;
            line-height: 1.3;
            margin: 0;
            padding: 0;
            background: #ffffff;
        }
        
        .documento-container {
            width: 85%;
            max-width: 85%;
            background: #ffffff;
            margin: 0 auto;
            padding: 3mm;
            box-sizing: border-box;
        }
        
        .header-modern {
            background: #ffffff;
            color: #000000;
            padding: 2.5mm;
            border-radius: 4px 4px 0 0;
            margin-bottom: 2mm;
            text-align: center;
            border: 1px solid #ddd;
        }
        
        .logo-container {
            margin-bottom: 1mm;
        }
        
        .logo-container img {
            max-height: 12mm;
            max-width: 55mm;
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
            letter-spacing: 0.2px;
            text-transform: uppercase;
        }
        
        .instituicao-nome {
            font-size: 11px;
            font-weight: bold;
            margin: 1mm 0 0.5mm 0;
            letter-spacing: 0.5px;
            color: #000000;
            display: block;
        }
        
        .documento-title {
            background: #f8f9fa;
            border-left: 4px solid #2c5530;
            padding: 1mm 2mm;
            margin-bottom: 2mm;
            border-radius: 3px;
        }
        
        .documento-title h1 {
            font-size: 11px;
            font-weight: bold;
            color: #2c5530;
            text-transform: uppercase;
            margin: 0;
        }
        
        .documento-title .numero {
            font-size: 7px;
            color: #666;
            margin-top: 0.3mm;
        }
        
        .info-box {
            background: #f8f9fa;
            border-left: 3px solid #2c5530;
            padding: 2mm;
            margin-bottom: 3mm;
            border-radius: 2px;
            font-size: 7px;
        }
        
        .info-box strong {
            color: #2c5530;
        }
        
        .hospital-section {
            margin-bottom: 4mm;
            page-break-inside: avoid;
        }
        
        .hospital-title {
            background: #e8f5e9;
            border-left: 4px solid #2c5530;
            padding: 2mm;
            font-size: 10px;
            font-weight: bold;
            color: #1a1a1a;
            margin-bottom: 2mm;
        }
        
        table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 2mm;
            font-size: 7px;
        }
        
        table th {
            background: #2c5530;
            color: #ffffff;
            padding: 1.5mm;
            text-align: left;
            font-weight: bold;
            border: 1px solid #1a4420;
        }
        
        table td {
            padding: 1.5mm;
            border: 1px solid #ddd;
            text-align: left;
        }
        
        table tr:nth-child(even) {
            background: #f9f9f9;
        }
        
        table tr:hover {
            background: #f0f0f0;
        }
        
        .total-row {
            background: #fff3cd !important;
            font-weight: bold;
            border-top: 2px solid #2c5530;
        }
        
        .total-geral {
            background: #d4edda !important;
            font-weight: bold;
            font-size: 8px;
            border-top: 3px solid #2c5530;
            border-bottom: 3px solid #2c5530;
        }
        
        .number {
            text-align: right;
            font-family: 'DejaVu Sans Mono', monospace;
        }
        
        .footer {
            margin-top: 5mm;
            padding-top: 2mm;
            border-top: 1px solid #ddd;
            text-align: center;
            font-size: 6px;
            color: #666;
        }
        
        @page {
            margin: 3mm;
            size: A4 landscape;
        }
        
        @media print {
            .hospital-section {
                page-break-inside: avoid;
            }
        }
    </style>
</head>
<body>
    <div class="documento-container">
        <!-- Cabeçalho -->
        <div class="header-modern">
            @if(isset($configuracao) && $configuracao && $configuracao->mostrar_logo && isset($logo_base64) && $logo_base64)
                <div class="logo-container">
                    <img src="{{ $logo_base64 }}" alt="Logo">
                </div>
            @endif
            
            @if(isset($configuracao) && $configuracao)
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
                
                <div class="instituicao-nome">{{ $configuracao->nome_instituicao ?? 'SaúdeConecta' }}</div>
            @else
                <div class="governo-info">REPÚBLICA DE ANGOLA</div>
                <div class="governo-info">MINISTÉRIO DA SAÚDE</div>
                <div class="instituicao-nome">SaúdeConecta</div>
            @endif
        </div>
        
        <!-- Título do Documento -->
        <div class="documento-title">
            <h1>RELATÓRIO DE ESPECIALIDADES POR HOSPITAL</h1>
            <div class="numero">Período: {{ $data_inicio }} a {{ $data_fim }} | Gerado em: {{ $data_geracao }} | Por: {{ $usuario }}</div>
        </div>

        <div class="info-box">
            <strong>Filtros aplicados:</strong> 
            Período de {{ $data_inicio }} a {{ $data_fim }}. 
            Total de {{ count($dados_por_hospital) }} hospital(is) encontrado(s).
        </div>

        @foreach($dados_por_hospital as $hospital)
            <div class="hospital-section">
                <div class="hospital-title">
                    {{ $hospital['hospital_nome'] }}
                </div>
                
                <table>
                    <thead>
                        <tr>
                            <th style="width: 40%;">Especialidade</th>
                            <th style="width: 15%;" class="number">Agendados</th>
                            <th style="width: 15%;" class="number">Confirmados</th>
                            <th style="width: 15%;" class="number">Realizados</th>
                            <th style="width: 15%;" class="number">Total Atendidos</th>
                        </tr>
                    </thead>
                    <tbody>
                        @foreach($hospital['especialidades'] as $especialidade)
                            <tr>
                                <td>{{ $especialidade['especialidade'] }}</td>
                                <td class="number">{{ number_format($especialidade['total_agendados'], 0, ',', '.') }}</td>
                                <td class="number">{{ number_format($especialidade['total_confirmados'], 0, ',', '.') }}</td>
                                <td class="number">{{ number_format($especialidade['total_realizados'], 0, ',', '.') }}</td>
                                <td class="number">{{ number_format($especialidade['total_atendidos'], 0, ',', '.') }}</td>
                            </tr>
                        @endforeach
                        <tr class="total-row">
                            <td><strong>TOTAL DO HOSPITAL</strong></td>
                            <td class="number"><strong>{{ number_format($hospital['totais']['total_agendados'], 0, ',', '.') }}</strong></td>
                            <td class="number"><strong>{{ number_format($hospital['totais']['total_confirmados'], 0, ',', '.') }}</strong></td>
                            <td class="number"><strong>{{ number_format($hospital['totais']['total_realizados'], 0, ',', '.') }}</strong></td>
                            <td class="number"><strong>{{ number_format($hospital['totais']['total_atendidos'], 0, ',', '.') }}</strong></td>
                        </tr>
                    </tbody>
                </table>
            </div>
        @endforeach

        @if(count($dados_por_hospital) > 1)
            <div class="hospital-section">
                <div class="hospital-title" style="background: #d4edda;">
                    RESUMO GERAL - TODOS OS HOSPITAIS
                </div>
                
                <table>
                    <thead>
                        <tr>
                            <th style="width: 40%;">Categoria</th>
                            <th style="width: 15%;" class="number">Agendados</th>
                            <th style="width: 15%;" class="number">Confirmados</th>
                            <th style="width: 15%;" class="number">Realizados</th>
                            <th style="width: 15%;" class="number">Total Atendidos</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr class="total-geral">
                            <td><strong>TOTAL GERAL</strong></td>
                            <td class="number"><strong>{{ number_format($totais_gerais['total_agendados'], 0, ',', '.') }}</strong></td>
                            <td class="number"><strong>{{ number_format($totais_gerais['total_confirmados'], 0, ',', '.') }}</strong></td>
                            <td class="number"><strong>{{ number_format($totais_gerais['total_realizados'], 0, ',', '.') }}</strong></td>
                            <td class="number"><strong>{{ number_format($totais_gerais['total_atendidos'], 0, ',', '.') }}</strong></td>
                        </tr>
                    </tbody>
                </table>
            </div>
        @endif

        <div class="footer">
            Relatório gerado automaticamente pelo Sistema de Gestão Hospitalar | 
            {{ date('d/m/Y H:i:s') }}
        </div>
    </div>
</body>
</html>

