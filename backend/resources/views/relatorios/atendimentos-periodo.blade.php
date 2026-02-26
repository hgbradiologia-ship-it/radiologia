<!DOCTYPE html>
<html lang="pt">
<head>
    <meta charset="UTF-8">
    <title>Relatório de Atendimentos por Período</title>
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
        
        .filtros {
            margin-bottom: 4mm;
            font-size: 8px;
            padding: 2mm;
            background: #f5f5f5;
        }
        
        .estatisticas {
            margin-bottom: 4mm;
            font-size: 8px;
            padding: 2mm;
            background: #e8f5e9;
            border-left: 4px solid #2c5530;
        }
        
        .estatisticas h3 {
            font-size: 10px;
            font-weight: bold;
            margin-bottom: 2mm;
            color: #2c5530;
        }
        
        .estatisticas-grid {
            display: block;
            width: 100%;
        }
        
        .estatistica-item {
            display: inline;
            padding: 0 2mm;
            margin-right: 3mm;
        }
        
        .estatistica-item:not(:last-child)::after {
            content: " | ";
            margin-left: 2mm;
        }
        
        .estatistica-item strong {
            color: #2c5530;
        }
        
        table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 5mm;
            font-size: 7px;
        }
        
        thead {
            background: #2c5530;
            color: #fff;
        }
        
        th {
            padding: 2mm;
            text-align: left;
            font-weight: bold;
            border: 1px solid #000;
            font-size: 7px;
        }
        
        td {
            padding: 1.5mm 2mm;
            border: 1px solid #ccc;
            font-size: 7px;
        }
        
        tbody tr:nth-child(even) {
            background: #f9f9f9;
        }
        
        .status-badge {
            padding: 0.5mm 1.5mm;
            border-radius: 3px;
            font-size: 6px;
            font-weight: bold;
            text-transform: uppercase;
        }
        
        .status-em_andamento {
            background: #d1ecf1;
            color: #0c5460;
        }
        
        .status-finalizado {
            background: #d4edda;
            color: #155724;
        }
        
        .status-cancelado {
            background: #f8d7da;
            color: #721c24;
        }
        
        .tipo-badge {
            padding: 0.5mm 1.5mm;
            border-radius: 3px;
            font-size: 6px;
            font-weight: bold;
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
        <h1>RELATÓRIO DE ATENDIMENTOS</h1>
        <div class="periodo">Período: {{ \Carbon\Carbon::parse($data_inicio)->format('d/m/Y') }} a {{ \Carbon\Carbon::parse($data_fim)->format('d/m/Y') }}</div>
    </div>

    @if(isset($filtros) && (($filtros['status'] ?? null) || ($filtros['tipo_atendimento'] ?? null) || ($filtros['medico_id'] ?? null) || ($filtros['enfermeiro_id'] ?? null) || ($filtros['idade_minima'] ?? null) || ($filtros['idade_maxima'] ?? null)))
    <div class="filtros">
        <strong>Filtros Aplicados:</strong>
        @if(!empty($filtros['status']))
            | Status: {{ ucfirst(str_replace('_', ' ', $filtros['status'])) }}
        @endif
        @if(!empty($filtros['tipo_atendimento']))
            | Tipo: {{ ucfirst($filtros['tipo_atendimento']) }}
        @endif
        @if(!empty($filtros['medico_id']))
            | Médico ID: {{ $filtros['medico_id'] }}
        @endif
        @if(!empty($filtros['enfermeiro_id']))
            | Enfermeiro ID: {{ $filtros['enfermeiro_id'] }}
        @endif
        @if(!empty($filtros['idade_minima']) || !empty($filtros['idade_maxima']))
            | Faixa Etária:
            @if(!empty($filtros['idade_minima']))
                {{ $filtros['idade_minima'] }} anos
            @endif
            @if(!empty($filtros['idade_minima']) && !empty($filtros['idade_maxima']))
                a
            @endif
            @if(!empty($filtros['idade_maxima']))
                {{ $filtros['idade_maxima'] }} anos
            @endif
        @endif
    </div>
    @endif

    @if(isset($estatisticas))
    <div class="estatisticas">
        <h3>ESTATÍSTICAS DO PERÍODO</h3>
        <div class="estatisticas-grid">
            <div class="estatistica-item">
                <strong>Total:</strong> {{ $estatisticas['total'] }}
            </div>
            @if($estatisticas['por_status']->count() > 0)
            <div class="estatistica-item">
                <strong>Status:</strong>
                @foreach($estatisticas['por_status'] as $status => $total)
                    {{ ucfirst(str_replace('_', ' ', $status)) }}: {{ $total }}@if(!$loop->last), @endif
                @endforeach
            </div>
            @endif
            @if($estatisticas['por_tipo']->count() > 0)
            <div class="estatistica-item">
                <strong>Tipo:</strong>
                @foreach($estatisticas['por_tipo'] as $tipo => $total)
                    {{ ucfirst($tipo) }}: {{ $total }}@if(!$loop->last), @endif
                @endforeach
            </div>
            @endif
        </div>
    </div>
    @endif

    <table>
        <thead>
            <tr>
                <th>ID</th>
                <th>Data</th>
                <th>Hora</th>
                <th>Paciente</th>
                <th>NIF</th>
                <th>Tipo</th>
                <th>Profissional</th>
                <th>Status</th>
            </tr>
        </thead>
        <tbody>
            @forelse($atendimentos as $atendimento)
            <tr>
                <td>{{ str_pad($atendimento->id, 6, '0', STR_PAD_LEFT) }}</td>
                <td>{{ \Carbon\Carbon::parse($atendimento->data_atendimento)->format('d/m/Y') }}</td>
                <td>{{ $atendimento->hora_atendimento ? \Carbon\Carbon::parse($atendimento->hora_atendimento)->format('H:i') : '-' }}</td>
                <td>{{ $atendimento->paciente->nome }}</td>
                <td>{{ $atendimento->paciente->nif }}</td>
                <td>
                    <span class="tipo-badge">{{ ucfirst($atendimento->tipo_atendimento) }}</span>
                </td>
                <td>
                    @if($atendimento->medico)
                        {{ $atendimento->medico->nome }}
                        @if($atendimento->medico->especialidade)
                            ({{ $atendimento->medico->especialidade }})
                        @endif
                    @elseif($atendimento->enfermeiro)
                        {{ $atendimento->enfermeiro->nome }}
                    @else
                        -
                    @endif
                </td>
                <td>
                    <span class="status-badge status-{{ $atendimento->status }}">
                        {{ ucfirst(str_replace('_', ' ', $atendimento->status)) }}
                    </span>
                </td>
            </tr>
            @empty
            <tr>
                <td colspan="8" style="text-align: center; padding: 4mm;">
                    Nenhum atendimento encontrado no período selecionado.
                </td>
            </tr>
            @endforelse
        </tbody>
    </table>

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

