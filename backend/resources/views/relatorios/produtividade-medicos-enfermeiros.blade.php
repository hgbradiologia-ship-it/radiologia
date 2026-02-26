<!DOCTYPE html>
<html lang="pt">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Relatório de Produtividade - {{ ucfirst($tipo) }}</title>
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
            padding: 2.5mm;
            border-radius: 4px 4px 0 0;
            margin-bottom: 2mm;
            text-align: center;
        }
        
        .logo-container {
            margin-bottom: 1mm;
        }
        
        .logo-container img {
            max-height: 12mm;
            max-width: 55mm;
            filter: brightness(0);
            display: block;
            margin: 0 auto;
        }
        
        .governo-info {
            font-size: 8px;
            font-weight: bold;
            margin-bottom: 0.4mm;
            line-height: 1.3;
            color: #000000;
            display: block;
            letter-spacing: 0.2px;
            text-transform: uppercase;
        }
        
        .instituicao-nome {
            font-size: 13px;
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
            font-size: 12px;
            font-weight: bold;
            color: #2c5530;
            text-transform: uppercase;
            margin: 0;
        }
        
        .documento-title .info {
            font-size: 9px;
            color: #666;
            margin-top: 0.3mm;
        }
        
        .info-section {
            margin-bottom: 2mm;
        }
        
        .section-title {
            font-size: 10px;
            font-weight: bold;
            color: #2c5530;
            margin-bottom: 1mm;
            padding-bottom: 0.5mm;
            border-bottom: 2px solid #2c5530;
            text-transform: uppercase;
        }
        
        .stats-grid {
            display: table;
            width: 100%;
            margin-bottom: 2mm;
            border-collapse: collapse;
        }
        
        .stat-item {
            display: table-cell;
            padding: 1.5mm;
            border: 1px solid #e9ecef;
            background: #f8f9fa;
            text-align: center;
            width: 25%;
        }
        
        .stat-label {
            font-size: 7px;
            color: #666;
            margin-bottom: 0.5mm;
        }
        
        .stat-value {
            font-size: 11px;
            font-weight: bold;
            color: #2c5530;
        }
        
        table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 2mm;
            font-size: 8px;
        }
        
        thead {
            background: #2c5530;
            color: #ffffff;
        }
        
        th {
            padding: 1mm;
            text-align: left;
            font-weight: bold;
            font-size: 8px;
        }
        
        td {
            padding: 0.8mm;
            border-bottom: 1px solid #e9ecef;
        }
        
        tbody tr:nth-child(even) {
            background: #f8f9fa;
        }
        
        tbody tr:hover {
            background: #e9ecef;
        }
        
        .text-right {
            text-align: right;
        }
        
        .text-center {
            text-align: center;
        }
        
        .footer-modern {
            background: #f8f9fa;
            border-top: 2px solid #2c5530;
            padding: 0.8mm 2mm;
            margin-top: 2mm;
            border-radius: 0 0 4px 4px;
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
            <h1>RELATÓRIO DE PRODUTIVIDADE - {{ strtoupper($tipo === 'medicos' ? 'MÉDICOS' : 'ENFERMEIROS') }}</h1>
            <div class="info">
                Período: {{ \Carbon\Carbon::parse($data['periodo']['data_inicio'])->format('d/m/Y') }} a {{ \Carbon\Carbon::parse($data['periodo']['data_fim'])->format('d/m/Y') }} | 
                Emitido em: {{ $data_emissao }}
            </div>
        </div>
        
        <!-- Estatísticas Gerais -->
        <div class="info-section">
            <div class="section-title">Estatísticas Gerais</div>
            <div class="stats-grid">
                <div class="stat-item">
                    <div class="stat-label">Total de {{ $tipo === 'medicos' ? 'Consultas' : 'Atendimentos' }}</div>
                    <div class="stat-value">{{ number_format($data['estatisticas']['total_' . ($tipo === 'medicos' ? 'consultas' : 'atendimentos'])], 0, ',', '.') }}</div>
                </div>
                <div class="stat-item">
                    <div class="stat-label">Total de {{ ucfirst($tipo) }}</div>
                    <div class="stat-value">{{ $data['estatisticas']['total_' . $tipo] }}</div>
                </div>
                <div class="stat-item">
                    <div class="stat-label">Média por {{ $tipo === 'medicos' ? 'Médico' : 'Enfermeiro' }}</div>
                    <div class="stat-value">{{ number_format($data['estatisticas']['media_' . ($tipo === 'medicos' ? 'consultas' : 'atendimentos') . '_por_' . substr($tipo, 0, -1)], 1, ',', '.') }}</div>
                </div>
                <div class="stat-item">
                    <div class="stat-label">Pacientes Únicos</div>
                    <div class="stat-value">{{ number_format($data['estatisticas']['total_pacientes_unicos'], 0, ',', '.') }}</div>
                </div>
            </div>
        </div>
        
        <!-- Tabela de Produtividade -->
        @if(isset($data['produtividade']) && count($data['produtividade']) > 0)
        <div class="info-section">
            <div class="section-title">Produtividade Individual</div>
            <table>
                <thead>
                    <tr>
                        <th>#</th>
                        <th>{{ $tipo === 'medicos' ? 'Médico' : 'Enfermeiro' }}</th>
                        @if($tipo === 'medicos')
                        <th>Nº Ordem</th>
                        @else
                        <th>Registro</th>
                        @endif
                        <th>Especialidade</th>
                        <th>Hospital</th>
                        <th class="text-center">Total</th>
                        <th class="text-center">Por Mês</th>
                        <th class="text-center">Por Dia</th>
                        <th class="text-center">Pacientes</th>
                        @if($tipo === 'medicos')
                        <th class="text-center">Online</th>
                        @else
                        <th class="text-center">Procedimentos</th>
                        @endif
                    </tr>
                </thead>
                <tbody>
                    @foreach($data['produtividade'] as $index => $item)
                    <tr>
                        <td class="text-center">{{ $index + 1 }}</td>
                        <td>{{ $item[$tipo === 'medicos' ? 'medico_nome' : 'enfermeiro_nome'] }}</td>
                        <td>{{ $item[$tipo === 'medicos' ? 'crm' : 'registro'] ?? '-' }}</td>
                        <td>{{ $item['especialidade'] ?? '-' }}</td>
                        <td>{{ $item['hospital_nome'] ?? '-' }}</td>
                        <td class="text-center">{{ number_format($item['total_' . ($tipo === 'medicos' ? 'consultas' : 'atendimentos')], 0, ',', '.') }}</td>
                        <td class="text-center">{{ number_format($item[($tipo === 'medicos' ? 'consultas' : 'atendimentos') . '_por_mes'], 1, ',', '.') }}</td>
                        <td class="text-center">{{ number_format($item[($tipo === 'medicos' ? 'consultas' : 'atendimentos') . '_por_dia'], 2, ',', '.') }}</td>
                        <td class="text-center">{{ $item['pacientes_unicos'] }}</td>
                        @if($tipo === 'medicos')
                        <td class="text-center">{{ $item['consultas_online'] ?? 0 }} ({{ $item['percentual_online'] ?? 0 }}%)</td>
                        @else
                        <td class="text-center">{{ $item['total_procedimentos'] ?? 0 }}</td>
                        @endif
                    </tr>
                    @endforeach
                </tbody>
            </table>
        </div>
        @endif
        
        <!-- Top 10 -->
        @if(isset($data['estatisticas']['top_10_' . $tipo]) && count($data['estatisticas']['top_10_' . $tipo]) > 0)
        <div class="info-section">
            <div class="section-title">Top 10 {{ ucfirst($tipo) }} Mais Produtivos</div>
            <table>
                <thead>
                    <tr>
                        <th>#</th>
                        <th>{{ $tipo === 'medicos' ? 'Médico' : 'Enfermeiro' }}</th>
                        <th>Especialidade</th>
                        <th class="text-center">Total</th>
                        <th class="text-center">Por Mês</th>
                    </tr>
                </thead>
                <tbody>
                    @foreach($data['estatisticas']['top_10_' . $tipo] as $index => $item)
                    <tr>
                        <td class="text-center">{{ $index + 1 }}</td>
                        <td>{{ $item[$tipo === 'medicos' ? 'medico_nome' : 'enfermeiro_nome'] }}</td>
                        <td>{{ $item['especialidade'] ?? '-' }}</td>
                        <td class="text-center">{{ number_format($item['total_' . ($tipo === 'medicos' ? 'consultas' : 'atendimentos')], 0, ',', '.') }}</td>
                        <td class="text-center">{{ number_format($item[($tipo === 'medicos' ? 'consultas' : 'atendimentos') . '_por_mes'], 1, ',', '.') }}</td>
                    </tr>
                    @endforeach
                </tbody>
            </table>
        </div>
        @endif
        
        <!-- Rodapé -->
        <div class="footer-modern">
            <div class="texto">Documento gerado automaticamente pelo sistema</div>
        </div>
    </div>
</body>
</html>

