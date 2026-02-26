<!DOCTYPE html>
<html lang="pt">
<head>
    <meta charset="UTF-8">
    <title>Relatório de Produtividade</title>
    <style>
        @page {
            margin: 8mm;
            size: A4;
        }
        
        * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
        }
        
        body {
            font-family: 'DejaVu Sans', Arial, sans-serif;
            font-size: 9px;
            color: #000000;
            line-height: 1.4;
        }
        
        .header {
            text-align: center;
            margin-bottom: 3mm;
            padding-bottom: 2mm;
            border-bottom: 2px solid #000;
        }
        
        .logo-container {
            margin-bottom: 2mm;
        }
        
        .logo-container img {
            max-height: 20mm;
            max-width: 80mm;
            display: block;
            margin: 0 auto;
        }
        
        .governo-info {
            font-size: 8px;
            font-weight: bold;
            margin-bottom: 1mm;
            color: #000;
            text-transform: uppercase;
        }
        
        .instituicao-nome {
            font-size: 12px;
            font-weight: bold;
            margin-bottom: 2mm;
            color: #000;
        }
        
        .header h1 {
            font-size: 16px;
            font-weight: bold;
            margin-bottom: 1mm;
            text-transform: uppercase;
        }
        
        .header .periodo {
            font-size: 10px;
            color: #333;
            font-weight: bold;
        }
        
        table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 5mm;
            font-size: 8px;
        }
        
        thead {
            background: #333;
            color: #fff;
        }
        
        th {
            padding: 2mm;
            text-align: left;
            font-weight: bold;
            border: 1px solid #000;
            font-size: 8px;
        }
        
        td {
            padding: 1.5mm 2mm;
            border: 1px solid #ccc;
        }
        
        tbody tr:nth-child(even) {
            background: #f9f9f9;
        }
        
        .footer {
            margin-top: 5mm;
            padding-top: 2mm;
            border-top: 1px solid #ccc;
            text-align: center;
            font-size: 7px;
            color: #666;
        }
    </style>
</head>
<body>
    <div class="header">
        @if(isset($logo_base64) && $logo_base64)
        <div class="logo-container">
            <img src="{{ $logo_base64 }}" alt="Logo">
        </div>
        @endif
        @if(isset($configuracao) && $configuracao)
            @if($configuracao->a_republica)
                <div class="governo-info">{{ $configuracao->a_republica }}</div>
            @endif
            @if($configuracao->o_ministerio)
                <div class="governo-info">{{ $configuracao->o_ministerio }}</div>
            @endif
            @if($configuracao->o_governo)
                <div class="governo-info">{{ $configuracao->o_governo }}</div>
            @endif
            @if($configuracao->nome_instituicao)
                <div class="instituicao-nome">{{ $configuracao->nome_instituicao }}</div>
            @endif
        @endif
        <h1>RELATÓRIO DE PRODUTIVIDADE</h1>
        <div class="periodo">Período: {{ \Carbon\Carbon::parse($data_inicio)->format('d/m/Y') }} a {{ \Carbon\Carbon::parse($data_fim)->format('d/m/Y') }}</div>
    </div>

    @if(isset($data))
    <!-- Estatísticas Gerais -->
    <table>
        <thead>
            <tr>
                <th>Métrica</th>
                <th style="text-align: center;">Valor</th>
            </tr>
        </thead>
        <tbody>
            <tr>
                <td><strong>Total de Consultas Realizadas</strong></td>
                <td style="text-align: center;">{{ $data['estatisticas']['total_consultas_realizadas'] ?? 0 }}</td>
            </tr>
            <tr>
                <td><strong>Média por Médico</strong></td>
                <td style="text-align: center;">{{ number_format($data['estatisticas']['media_consultas_por_medico'] ?? 0, 1) }} consultas</td>
            </tr>
        </tbody>
    </table>

    @if(isset($data['produtividade_medicos']) && count($data['produtividade_medicos']) > 0)
    <table>
        <thead>
            <tr>
                <th>Médico</th>
                <th>Especialidade</th>
                <th style="text-align: center;">Total Consultas</th>
                <th style="text-align: center;">Consultas/Mês</th>
                <th style="text-align: center;">Pacientes Únicos</th>
            </tr>
        </thead>
        <tbody>
            @foreach(array_slice($data['produtividade_medicos'], 0, 20) as $medico)
            <tr>
                <td>{{ $medico['medico_nome'] }}</td>
                <td>{{ $medico['especialidade'] }}</td>
                <td style="text-align: center;">{{ $medico['total_consultas'] }}</td>
                <td style="text-align: center;">{{ number_format($medico['consultas_por_mes'], 1) }}</td>
                <td style="text-align: center;">{{ $medico['pacientes_unicos'] }}</td>
            </tr>
            @endforeach
        </tbody>
    </table>
    @endif
    @endif

    <div class="footer">
        Relatório gerado em {{ $data_emissao }}
        @if(isset($configuracao) && $configuracao)
            @if($configuracao->nome_instituicao)
            <br><strong>{{ $configuracao->nome_instituicao }}</strong>
            @endif
            @if($configuracao->mostrar_endereco && $configuracao->endereco)
            <br>{{ $configuracao->endereco }}
            @endif
            @if($configuracao->mostrar_contato)
                @if($configuracao->telefone)
                <br>Tel: {{ $configuracao->telefone }}
                @endif
                @if($configuracao->email)
                | Email: {{ $configuracao->email }}
                @endif
            @endif
        @endif
    </div>
</body>
</html>

