<!DOCTYPE html>
<html lang="pt">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Justificativo de Atendimento</title>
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
        
        .justificativo-content {
            background: #f8f9fa;
            padding: 2mm;
            border-left: 3px solid #2c5530;
            border-radius: 2px;
            margin: 1mm 0;
            min-height: 40mm;
            text-align: justify;
            flex: 1;
        }
        
        .justificativo-text {
            font-size: 6px;
            color: #1a1a1a;
            line-height: 1.6;
            margin-bottom: 1mm;
        }
        
        .paciente-nome {
            font-weight: bold;
            font-size: 7px;
            margin-bottom: 0.5mm;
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
            <h1>JUSTIFICATIVO DE ATENDIMENTO</h1>
            <div class="numero">Atendimento Nº {{ str_pad($atendimento->id, 6, '0', STR_PAD_LEFT) }} | Emitido em: {{ $data_emissao }}</div>
        </div>
        
        <!-- Conteúdo do Justificativo -->
        <div class="justificativo-content">
            <div class="justificativo-text">
                <p style="text-indent: 3mm; margin-bottom: 1.5mm;">
                    Atesto para os devidos fins que o(a) paciente <span class="paciente-nome">{{ $atendimento->paciente->nome }}</span>, 
                    NIF: {{ $atendimento->paciente->nif }},
                    @if($atendimento->paciente->data_nascimento)
                        nascido(a) em {{ \Carbon\Carbon::parse($atendimento->paciente->data_nascimento)->format('d/m/Y') }},
                    @endif
                    foi atendido(a) nesta unidade de saúde em {{ \Carbon\Carbon::parse($atendimento->data_atendimento)->format('d/m/Y') }}@if($atendimento->hora_atendimento) às {{ \Carbon\Carbon::parse($atendimento->hora_atendimento)->format('H:i') }}@endif.
                </p>
                
                @if($tipo_justificativo === 'doenca' && $dias_afastamento)
                <p style="text-indent: 3mm; margin-bottom: 1.5mm;">
                    Em virtude do quadro clínico apresentado, recomendo afastamento das atividades por <strong>{{ $dias_afastamento }} dia(s)</strong>, 
                    a partir de {{ \Carbon\Carbon::parse($atendimento->data_atendimento)->format('d/m/Y') }}.
                </p>
                @elseif($tipo_justificativo === 'saude')
                <p style="text-indent: 3mm; margin-bottom: 1.5mm;">
                    Após avaliação clínica, o(a) paciente encontra-se em condições de saúde adequadas para o exercício de suas atividades normais.
                </p>
                @elseif($tipo_justificativo === 'comparecimento')
                <p style="text-indent: 3mm; margin-bottom: 1.5mm;">
                    Atesto que o(a) paciente compareceu a esta unidade de saúde para atendimento em {{ \Carbon\Carbon::parse($atendimento->data_atendimento)->format('d/m/Y') }}@if($atendimento->hora_atendimento) às {{ \Carbon\Carbon::parse($atendimento->hora_atendimento)->format('H:i') }}@endif.
                </p>
                @endif
                
                @if($cid)
                <p style="text-indent: 3mm; margin-bottom: 1.5mm;">
                    CID: <strong>{{ $cid }}</strong>
                </p>
                @endif
                
                @if($observacoes)
                <p style="text-indent: 3mm; margin-bottom: 1.5mm;">
                    Observações: {{ $observacoes }}
                </p>
                @endif
                
                <p style="text-indent: 3mm; margin-top: 2mm;">
                    Este justificativo é válido apenas para o fim a que se destina e não possui valor legal para outros fins.
                </p>
            </div>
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
                    Profissional Responsável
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

