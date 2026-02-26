<!DOCTYPE html>
<html lang="pt">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Listagem de Triagem Laboratorial</title>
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
            padding: 0 5mm;
            background: #ffffff;
            overflow: hidden;
            box-sizing: border-box;
        }
        
        .documento-container {
            width: 100%;
            max-width: 100%;
            min-height: 297mm;
            background: #ffffff;
            margin: 0;
            padding: 0;
            box-sizing: border-box;
            overflow: hidden;
        }
        
        .content-wrapper {
            width: 100%;
            max-width: 100%;
            box-sizing: border-box;
            padding: 0;
            margin: 0;
        }
        
        .header-modern {
            background: transparent;
            color: #000000;
            padding: 3mm;
            margin: 0 0 3mm 0;
            text-align: center;
            box-sizing: border-box;
            width: 100%;
        }
        
        .logo-container {
            margin-bottom: 1mm;
        }
        
        .logo-container img {
            max-height: 15mm;
            max-width: 60mm;
            display: block;
            margin: 0 auto;
        }
        
        .governo-info {
            font-size: 8px;
            font-weight: bold;
            margin-bottom: 0.5mm;
            line-height: 1.3;
            color: #000000;
            display: block;
            letter-spacing: 0.2px;
            text-transform: uppercase;
        }
        
        .instituicao-nome {
            font-size: 14px;
            font-weight: bold;
            margin: 1mm 0 0.5mm 0;
            letter-spacing: 0.5px;
            color: #000000;
            display: block;
        }
        
        .documento-title {
            background: #f8f9fa;
            border-left: 4px solid #2c5530;
            padding: 2mm 3mm;
            margin: 0 0 3mm 0;
            border-radius: 3px;
            box-sizing: border-box;
            width: 100%;
        }
        
        .documento-title h1 {
            font-size: 14px;
            font-weight: bold;
            color: #2c5530;
            text-transform: uppercase;
            margin: 0;
        }
        
        .filtros-info {
            background: #f0f0f0;
            padding: 2mm;
            margin: 0 0 3mm 0;
            border-radius: 3px;
            font-size: 8px;
            box-sizing: border-box;
            width: 100%;
        }
        
        .filtros-info strong {
            color: #2c5530;
        }
        
        .triagem-table {
            width: 100%;
            border-collapse: collapse;
            margin: 5mm 0 2mm 0;
            font-size: 8px;
            table-layout: fixed;
            box-sizing: border-box;
            overflow: hidden;
            word-wrap: break-word;
            max-width: 100%;
        }
        
        .triagem-table th {
            background: #2c5530;
            color: #ffffff;
            padding: 2mm 1.5mm;
            text-align: left;
            font-weight: bold;
            font-size: 8px;
            word-wrap: break-word;
            overflow-wrap: break-word;
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: normal;
            line-height: 1.4;
        }
        
        .triagem-table td {
            padding: 2mm 1.5mm;
            border-bottom: 1px solid #e0e0e0;
            word-wrap: break-word;
            overflow-wrap: break-word;
            hyphens: auto;
            line-height: 1.4;
            font-size: 8px;
            overflow: hidden;
            white-space: normal;
        }
        
        .triagem-table th:nth-child(1),
        .triagem-table td:nth-child(1) {
            width: 18%;
        }
        
        .triagem-table th:nth-child(2),
        .triagem-table td:nth-child(2) {
            width: 20%;
        }
        
        .triagem-table th:nth-child(3),
        .triagem-table td:nth-child(3) {
            width: 15%;
        }
        
        .triagem-table th:nth-child(4),
        .triagem-table td:nth-child(4) {
            width: 12%;
        }
        
        .triagem-table th:nth-child(5),
        .triagem-table td:nth-child(5) {
            width: 15%;
        }
        
        .triagem-table th:nth-child(6),
        .triagem-table td:nth-child(6) {
            width: 20%;
        }
        
        .triagem-table tr:nth-child(even) {
            background: #f9f9f9;
        }
        
        .status-badge {
            display: inline-block;
            padding: 0.5mm 1mm;
            border-radius: 3px;
            font-size: 7px;
            font-weight: bold;
            text-transform: uppercase;
        }
        
        .status-solicitado_medico {
            background: #e3f2fd;
            color: #1976d2;
        }
        
        .status-aceite_laboratorio {
            background: #e8f5e9;
            color: #388e3c;
        }
        
        .status-agendado_laboratorio {
            background: #fff3e0;
            color: #f57c00;
        }
        
        .status-nao_realizado_indisponibilidade {
            background: #ffebee;
            color: #d32f2f;
        }
        
        .status-em_processamento {
            background: #f3e5f5;
            color: #7b1fa2;
        }
        
        .status-concluido {
            background: #e8f5e9;
            color: #2e7d32;
        }
        
        .urgente-badge {
            display: inline-block;
            padding: 0.5mm 1mm;
            border-radius: 3px;
            font-size: 7px;
            font-weight: bold;
            background: #ffebee;
            color: #d32f2f;
        }
        
        .resumo {
            background: #f8f9fa;
            padding: 2mm;
            margin-top: 3mm;
            border-radius: 3px;
            font-size: 9px;
            box-sizing: border-box;
        }
        
        .resumo strong {
            color: #2c5530;
        }
        
        .footer {
            margin-top: 5mm;
            padding-top: 2mm;
            border-top: 1px solid #e0e0e0;
            text-align: center;
            font-size: 7px;
            box-sizing: border-box;
            color: #666;
        }
        
        @page {
            margin: 20mm 20mm 20mm 20mm;
            size: A4;
        }
    </style>
</head>
<body>
    <div class="documento-container">
        <div class="content-wrapper">
        <!-- Header -->
        <div class="header-modern">
            @if($logo_base64)
            <div class="logo-container">
                <img src="{{ $logo_base64 }}" alt="Logo">
            </div>
            @endif
            @if($configuracao)
                @if($configuracao->a_republica)
                    <div class="governo-info">{{ $configuracao->a_republica }}</div>
                @endif
                @if($configuracao->o_ministerio)
                    <div class="governo-info">{{ $configuracao->o_ministerio }}</div>
                @endif
                @if($configuracao->o_governo)
                    <div class="governo-info">{{ $configuracao->o_governo }}</div>
                @endif
                <div class="instituicao-nome">{{ $configuracao->nome_instituicao ?? 'Hospital' }}</div>
            @else
                <div class="governo-info">REPÚBLICA DE ANGOLA</div>
                <div class="governo-info">MINISTÉRIO DA SAÚDE</div>
                <div class="instituicao-nome">Hospital</div>
            @endif
        </div>
        
        <!-- Título do Documento -->
        <div class="documento-title">
            <h1>Listagem de Triagem Laboratorial</h1>
        </div>
        
        <!-- Filtros Aplicados -->
        @if($filtros['status'] || $filtros['urgente'] || $filtros['data_solicitacao'] || $filtros['search'])
        <div class="filtros-info">
            <strong>Filtros aplicados:</strong>
            @if($filtros['status'])
            | Status: {{ ucfirst(str_replace('_', ' ', $filtros['status'])) }}
            @endif
            @if($filtros['urgente'])
            | Urgente: {{ $filtros['urgente'] === 'true' ? 'Sim' : 'Não' }}
            @endif
            @if($filtros['data_solicitacao'])
            | Data Solicitação: {{ \Carbon\Carbon::parse($filtros['data_solicitacao'])->format('d/m/Y') }}
            @endif
            @if($filtros['search'])
            | Busca: {{ $filtros['search'] }}
            @endif
        </div>
        @endif
        
        <!-- Listagem de Solicitações -->
        <table class="triagem-table">
            <thead>
                <tr>
                    <th>Paciente</th>
                    <th>Exame</th>
                    <th>Médico</th>
                    <th>Data Solicitação</th>
                    <th>Status</th>
                    <th>Observações</th>
                </tr>
            </thead>
            <tbody>
                @foreach($solicitacoes as $solicitacao)
                <tr>
                    <td>
                        <div>{{ $solicitacao->paciente->nome ?? 'N/A' }}</div>
                        <div style="font-size: 7px; color: #666;">NIF: {{ $solicitacao->paciente->nif ?? 'N/A' }}</div>
                        @if($solicitacao->urgente)
                        <span class="urgente-badge">URGENTE</span>
                        @endif
                    </td>
                    <td>
                        <div>{{ $solicitacao->exame->nome ?? 'N/A' }}</div>
                        @if($solicitacao->exame->codigo)
                        <div style="font-size: 7px; color: #666;">Código: {{ $solicitacao->exame->codigo }}</div>
                        @endif
                    </td>
                    <td>{{ $solicitacao->medicoSolicitante->nome ?? 'N/A' }}</td>
                    <td>{{ \Carbon\Carbon::parse($solicitacao->data_solicitacao)->format('d/m/Y') }}</td>
                    <td>
                        <span class="status-badge status-{{ $solicitacao->status }}">
                            {{ ucfirst(str_replace('_', ' ', $solicitacao->status)) }}
                        </span>
                    </td>
                    <td>{{ $solicitacao->observacoes ?? '-' }}</td>
                </tr>
                @endforeach
            </tbody>
        </table>
        
        <!-- Resumo -->
        <div class="resumo">
            <strong>Resumo:</strong> Total de {{ $total_solicitacoes }} solicitação(ões) no período selecionado.
        </div>
        
        <!-- Footer -->
        <div class="footer">
            Documento gerado em {{ \Carbon\Carbon::now()->format('d/m/Y H:i:s') }}
        </div>
        </div>
    </div>
</body>
</html>

