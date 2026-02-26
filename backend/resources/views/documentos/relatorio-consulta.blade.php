<!DOCTYPE html>
<html lang="pt">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Relatório de Consulta</title>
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
            width: 85%;
            max-width: 85%;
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
        
        .documento-title .numero {
            font-size: 9px;
            color: #666;
            margin-top: 0.3mm;
        }
        
        .info-section {
            margin-bottom: 2mm;
        }
        
        .section-title {
            font-size: 9px;
            font-weight: bold;
            color: #2c5530;
            margin-bottom: 1mm;
            padding-bottom: 0.5mm;
            border-bottom: 2px solid #2c5530;
            text-transform: uppercase;
        }
        
        .info-item {
            margin-bottom: 0.8mm;
            padding-bottom: 0.5mm;
            border-bottom: 1px solid #e9ecef;
            display: flex;
            justify-content: space-between;
        }
        
        .info-item:last-child {
            border-bottom: none;
        }
        
        .info-label {
            font-weight: 600;
            color: #495057;
            font-size: 8px;
            min-width: 30mm;
        }
        
        .info-value {
            color: #1a1a1a;
            font-size: 8px;
            text-align: right;
            flex: 1;
        }
        
        .content-box {
            background: linear-gradient(to bottom, #ffffff 0%, #f8f9fa 100%);
            padding: 3mm;
            border: 2px solid #e9ecef;
            border-left: 4px solid #2c5530;
            border-radius: 4px;
            margin-top: 1mm;
            min-height: 15mm;
            box-shadow: 0 1px 3px rgba(0,0,0,0.08);
        }
        
        .content-text {
            font-size: 8px;
            color: #1a1a1a;
            line-height: 1.7;
            white-space: pre-wrap;
            word-wrap: break-word;
        }
        
        .vitals-grid {
            display: table;
            width: 100%;
            margin-top: 1mm;
            border-collapse: collapse;
        }
        
        .vital-item {
            display: table-cell;
            width: 25%;
            padding: 1mm;
            text-align: center;
            border: 1px solid #e9ecef;
            background: #ffffff;
        }
        
        .vital-label {
            font-size: 7px;
            color: #666;
            margin-bottom: 0.3mm;
        }
        
        .vital-value {
            font-size: 9px;
            font-weight: bold;
            color: #1a1a1a;
        }
        
        .assinatura-section {
            margin-top: 8mm;
            text-align: right;
        }
        
        .assinatura-line {
            border-top: 1px solid #000;
            width: 60mm;
            margin: 8mm auto 1mm;
        }
        
        .assinatura-text {
            font-size: 8px;
            color: #495057;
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
            <h1>RELATÓRIO DE CONSULTA MÉDICA</h1>
            <div class="numero">Nº {{ str_pad($consulta->id, 6, '0', STR_PAD_LEFT) }} | Emitido em: {{ $data_emissao }}</div>
        </div>
        
        <!-- Dados do Paciente -->
        <div class="info-section">
            <div class="section-title">Dados do Paciente</div>
            <div class="info-item">
                <span class="info-label">Nome Completo:</span>
                <span class="info-value">{{ $consulta->paciente->nome }}</span>
            </div>
            <div class="info-item">
                <span class="info-label">NIF:</span>
                <span class="info-value">{{ $consulta->paciente->nif }}</span>
            </div>
            @if($consulta->paciente->data_nascimento)
            <div class="info-item">
                <span class="info-label">Data de Nascimento:</span>
                <span class="info-value">{{ \Carbon\Carbon::parse($consulta->paciente->data_nascimento)->format('d/m/Y') }}</span>
            </div>
            @endif
        </div>
        
        <!-- Dados da Consulta -->
        <div class="info-section">
            <div class="section-title">Dados da Consulta</div>
            <div class="info-item">
                <span class="info-label">Data:</span>
                <span class="info-value">{{ \Carbon\Carbon::parse($consulta->data_consulta)->locale('pt')->isoFormat('dddd, DD/MM/YYYY') }}</span>
            </div>
            @if($consulta->hora_consulta)
            <div class="info-item">
                <span class="info-label">Hora:</span>
                <span class="info-value">{{ \Carbon\Carbon::parse($consulta->hora_consulta)->format('H:i') }}</span>
            </div>
            @endif
            @if($consulta->medico)
            <div class="info-item">
                <span class="info-label">Médico:</span>
                <span class="info-value">{{ $consulta->medico->nome }}@if($consulta->medico->especialidade) - {{ $consulta->medico->especialidade }}@endif</span>
            </div>
            @endif
            @if($consulta->sala)
            <div class="info-item">
                <span class="info-label">Sala:</span>
                <span class="info-value">{{ $consulta->sala->numero }}@if($consulta->sala->nome) - {{ $consulta->sala->nome }}@endif</span>
            </div>
            @endif
        </div>
        
        <!-- Histórico Médico do Paciente -->
        @php
            $paciente = $consulta->paciente;
            $temHistorico = $paciente->historia_patologica_pregressa || 
                           $paciente->historia_familiar || 
                           $paciente->historia_social ||
                           $paciente->alergias ||
                           $paciente->medicacoes_uso_continuo ||
                           $paciente->cirurgias_anteriores ||
                           $paciente->doencas_cronicas;
        @endphp
        
        @if($temHistorico)
        <div class="info-section">
            <div class="section-title">Histórico Médico do Paciente</div>
            @if($paciente->historia_patologica_pregressa)
            <div class="content-box">
                <div class="content-text"><strong>História Patológica Pregressa:</strong> {{ $paciente->historia_patologica_pregressa }}</div>
            </div>
            @endif
            @if($paciente->historia_familiar)
            <div class="content-box" style="margin-top: 1mm;">
                <div class="content-text"><strong>História Familiar:</strong> {{ $paciente->historia_familiar }}</div>
            </div>
            @endif
            @if($paciente->historia_social)
            <div class="content-box" style="margin-top: 1mm;">
                <div class="content-text"><strong>História Social:</strong> {{ $paciente->historia_social }}</div>
            </div>
            @endif
            @if($paciente->alergias)
            <div class="content-box" style="margin-top: 1mm;">
                <div class="content-text"><strong>Alergias:</strong> {{ $paciente->alergias }}</div>
            </div>
            @endif
            @if($paciente->medicacoes_uso_continuo)
            <div class="content-box" style="margin-top: 1mm;">
                <div class="content-text"><strong>Medicações de Uso Contínuo:</strong> {{ $paciente->medicacoes_uso_continuo }}</div>
            </div>
            @endif
            @if($paciente->cirurgias_anteriores)
            <div class="content-box" style="margin-top: 1mm;">
                <div class="content-text"><strong>Cirurgias Anteriores:</strong> {{ $paciente->cirurgias_anteriores }}</div>
            </div>
            @endif
            @if($paciente->doencas_cronicas)
            <div class="content-box" style="margin-top: 1mm;">
                <div class="content-text"><strong>Doenças Crônicas:</strong> {{ $paciente->doencas_cronicas }}</div>
            </div>
            @endif
        </div>
        @endif
        
        <!-- Histórico Específico por Especialidade -->
        @php
            $especialidade = $consulta->medico->especialidade ?? null;
            $temHistoricoEspecifico = false;
            
            // Verificar campos específicos por especialidade
            if ($especialidade) {
                $especialidadeLower = strtolower($especialidade);
                
                // Ginecologia/Obstetrícia
                if (strpos($especialidadeLower, 'ginecologia') !== false || 
                    strpos($especialidadeLower, 'obstetrícia') !== false ||
                    strpos($especialidadeLower, 'obstetricia') !== false) {
                    $temHistoricoEspecifico = $paciente->menarca || 
                                             $paciente->gestacoes || 
                                             $paciente->partos || 
                                             $paciente->abortos ||
                                             $paciente->historia_gestacional ||
                                             $consulta->menarca ||
                                             $consulta->gestacoes ||
                                             $consulta->partos ||
                                             $consulta->abortos ||
                                             $consulta->historia_gestacional;
                }
                // Cardiologia
                elseif (strpos($especialidadeLower, 'cardiologia') !== false) {
                    $temHistoricoEspecifico = $paciente->fatores_risco_cardiovascular || 
                                             $consulta->fatores_risco ||
                                             $consulta->fatores_risco_cardiovascular;
                }
                // Dermatologia
                elseif (strpos($especialidadeLower, 'dermatologia') !== false) {
                    $temHistoricoEspecifico = $paciente->exposicao_solar || 
                                             $consulta->exposicao_solar;
                }
                // Psiquiatria
                elseif (strpos($especialidadeLower, 'psiquiatria') !== false) {
                    $temHistoricoEspecifico = $paciente->historia_psiquiatrica || 
                                             $paciente->uso_substancias ||
                                             $consulta->historia_psiquiatrica ||
                                             $consulta->uso_substancias;
                }
                // Pneumologia
                elseif (strpos($especialidadeLower, 'pneumologia') !== false) {
                    $temHistoricoEspecifico = $paciente->historia_tabagismo || 
                                             $paciente->exposicao_ocupacional ||
                                             $consulta->historia_tabagismo ||
                                             $consulta->exposicao_ocupacional;
                }
                // Gastroenterologia
                elseif (strpos($especialidadeLower, 'gastroenterologia') !== false || 
                        strpos($especialidadeLower, 'gastro') !== false) {
                    $temHistoricoEspecifico = $paciente->historia_alimentar || 
                                             $consulta->historia_alimentar;
                }
                // Nefrologia
                elseif (strpos($especialidadeLower, 'nefrologia') !== false) {
                    $temHistoricoEspecifico = $paciente->historia_renal || 
                                             $consulta->historia_renal;
                }
            }
        @endphp
        
        @if($temHistoricoEspecifico)
        <div class="info-section">
            <div class="section-title">Histórico Específico - {{ $especialidade }}</div>
            
            @if(strpos(strtolower($especialidade ?? ''), 'ginecologia') !== false || 
                strpos(strtolower($especialidade ?? ''), 'obstetrícia') !== false ||
                strpos(strtolower($especialidade ?? ''), 'obstetricia') !== false)
                @if($consulta->menarca || $paciente->menarca)
                <div class="info-item">
                    <span class="info-label">Menarca:</span>
                    <span class="info-value">{{ $consulta->menarca ?? $paciente->menarca }}</span>
                </div>
                @endif
                @if($consulta->gestacoes || $paciente->gestacoes)
                <div class="info-item">
                    <span class="info-label">Gestações:</span>
                    <span class="info-value">{{ $consulta->gestacoes ?? $paciente->gestacoes }}</span>
                </div>
                @endif
                @if($consulta->partos || $paciente->partos)
                <div class="info-item">
                    <span class="info-label">Partos:</span>
                    <span class="info-value">{{ $consulta->partos ?? $paciente->partos }}</span>
                </div>
                @endif
                @if($consulta->abortos || $paciente->abortos)
                <div class="info-item">
                    <span class="info-label">Abortos:</span>
                    <span class="info-value">{{ $consulta->abortos ?? $paciente->abortos }}</span>
                </div>
                @endif
                @if($consulta->historia_gestacional || $paciente->historia_gestacional)
                <div class="content-box" style="margin-top: 1mm;">
                    <div class="content-text"><strong>História Gestacional:</strong> {{ $consulta->historia_gestacional ?? $paciente->historia_gestacional }}</div>
                </div>
                @endif
            @endif
            
            @if(strpos(strtolower($especialidade ?? ''), 'cardiologia') !== false)
                @if($consulta->fatores_risco || $consulta->fatores_risco_cardiovascular || $paciente->fatores_risco_cardiovascular)
                <div class="content-box">
                    <div class="content-text"><strong>Fatores de Risco:</strong> {{ $consulta->fatores_risco ?? $consulta->fatores_risco_cardiovascular ?? $paciente->fatores_risco_cardiovascular }}</div>
                </div>
                @endif
            @endif
            
            @if(strpos(strtolower($especialidade ?? ''), 'dermatologia') !== false)
                @if($consulta->exposicao_solar || $paciente->exposicao_solar)
                <div class="content-box">
                    <div class="content-text"><strong>Exposição Solar:</strong> {{ $consulta->exposicao_solar ?? $paciente->exposicao_solar }}</div>
                </div>
                @endif
            @endif
            
            @if(strpos(strtolower($especialidade ?? ''), 'psiquiatria') !== false)
                @if($consulta->historia_psiquiatrica || $paciente->historia_psiquiatrica)
                <div class="content-box">
                    <div class="content-text"><strong>História Psiquiátrica:</strong> {{ $consulta->historia_psiquiatrica ?? $paciente->historia_psiquiatrica }}</div>
                </div>
                @endif
                @if($consulta->uso_substancias || $paciente->uso_substancias)
                <div class="content-box" style="margin-top: 1mm;">
                    <div class="content-text"><strong>Uso de Substâncias:</strong> {{ $consulta->uso_substancias ?? $paciente->uso_substancias }}</div>
                </div>
                @endif
            @endif
            
            @if(strpos(strtolower($especialidade ?? ''), 'pneumologia') !== false)
                @if($consulta->historia_tabagismo || $paciente->historia_tabagismo)
                <div class="content-box">
                    <div class="content-text"><strong>História de Tabagismo:</strong> {{ $consulta->historia_tabagismo ?? $paciente->historia_tabagismo }}</div>
                </div>
                @endif
                @if($consulta->exposicao_ocupacional || $paciente->exposicao_ocupacional)
                <div class="content-box" style="margin-top: 1mm;">
                    <div class="content-text"><strong>Exposição Ocupacional:</strong> {{ $consulta->exposicao_ocupacional ?? $paciente->exposicao_ocupacional }}</div>
                </div>
                @endif
            @endif
            
            @if(strpos(strtolower($especialidade ?? ''), 'gastroenterologia') !== false || 
                strpos(strtolower($especialidade ?? ''), 'gastro') !== false)
                @if($consulta->historia_alimentar || $paciente->historia_alimentar)
                <div class="content-box">
                    <div class="content-text"><strong>História Alimentar:</strong> {{ $consulta->historia_alimentar ?? $paciente->historia_alimentar }}</div>
                </div>
                @endif
            @endif
            
            @if(strpos(strtolower($especialidade ?? ''), 'nefrologia') !== false)
                @if($consulta->historia_renal || $paciente->historia_renal)
                <div class="content-box">
                    <div class="content-text"><strong>História Renal:</strong> {{ $consulta->historia_renal ?? $paciente->historia_renal }}</div>
                </div>
                @endif
            @endif
        </div>
        @endif
        
        <!-- Anamnese -->
        @if($consulta->queixa_principal || $consulta->historia_doenca_atual)
        <div class="info-section">
            <div class="section-title">Anamnese</div>
            @if($consulta->queixa_principal)
            <div class="content-box">
                <div class="content-text"><strong>Queixa Principal:</strong> {{ $consulta->queixa_principal }}</div>
            </div>
            @endif
            @if($consulta->historia_doenca_atual)
            <div class="content-box" style="margin-top: 1mm;">
                <div class="content-text"><strong>História da Doença Atual:</strong> {{ $consulta->historia_doenca_atual }}</div>
            </div>
            @endif
        </div>
        @endif
        
        <!-- Sinais Vitais -->
        @if($consulta->pressao_arterial || $consulta->frequencia_cardiaca || $consulta->frequencia_respiratoria || $consulta->temperatura || $consulta->peso || $consulta->altura)
        <div class="info-section">
            <div class="section-title">Sinais Vitais</div>
            <div class="vitals-grid">
                @if($consulta->pressao_arterial)
                <div class="vital-item">
                    <div class="vital-label">Pressão Arterial</div>
                    <div class="vital-value">{{ $consulta->pressao_arterial }}</div>
                </div>
                @endif
                @if($consulta->frequencia_cardiaca)
                <div class="vital-item">
                    <div class="vital-label">FC</div>
                    <div class="vital-value">{{ $consulta->frequencia_cardiaca }} bpm</div>
                </div>
                @endif
                @if($consulta->frequencia_respiratoria)
                <div class="vital-item">
                    <div class="vital-label">FR</div>
                    <div class="vital-value">{{ $consulta->frequencia_respiratoria }} rpm</div>
                </div>
                @endif
                @if($consulta->temperatura)
                <div class="vital-item">
                    <div class="vital-label">Temperatura</div>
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
        </div>
        @endif
        
        <!-- Exame Físico -->
        @if($consulta->exame_fisico)
        <div class="info-section">
            <div class="section-title">Exame Físico</div>
            <div class="content-box">
                <div class="content-text">{{ $consulta->exame_fisico }}</div>
            </div>
        </div>
        @endif
        
        <!-- Exames Específicos por Especialidade -->
        @php
            $especialidade = $consulta->medico->especialidade ?? null;
            $temExamesEspecificos = false;
            
            if ($especialidade) {
                $especialidadeLower = strtolower($especialidade);
                
                // Verificar se há campos específicos preenchidos (exemplos principais)
                if (strpos($especialidadeLower, 'pediatria') !== false) {
                    $temExamesEspecificos = $consulta->perimetro_cefalico || 
                                           $consulta->desenvolvimento_psicomotor || 
                                           $consulta->alimentacao || 
                                           $consulta->vacinas;
                }
                elseif (strpos($especialidadeLower, 'oftalmologia') !== false) {
                    $temExamesEspecificos = $consulta->acuidade_visual_od || 
                                           $consulta->acuidade_visual_oe ||
                                           $consulta->pressao_intraocular_od ||
                                           $consulta->pressao_intraocular_oe;
                }
                elseif (strpos($especialidadeLower, 'ginecologia') !== false) {
                    $temExamesEspecificos = $consulta->exame_pelvico || 
                                           $consulta->exame_mamas ||
                                           $consulta->citologia ||
                                           $consulta->ciclo_menstrual ||
                                           $consulta->metodo_contraceptivo;
                }
                elseif (strpos($especialidadeLower, 'obstetrícia') !== false || 
                        strpos($especialidadeLower, 'obstetricia') !== false) {
                    $temExamesEspecificos = $consulta->dum || 
                                           $consulta->ig ||
                                           $consulta->altura_uterina ||
                                           $consulta->apresentacao ||
                                           $consulta->batimentos_cardiacos_fetais;
                }
            }
        @endphp
        
        @if($temExamesEspecificos)
        <div class="info-section">
            <div class="section-title">Exame Específico - {{ $especialidade }}</div>
            
            @if(strpos(strtolower($especialidade ?? ''), 'pediatria') !== false)
                @if($consulta->perimetro_cefalico)
                <div class="info-item">
                    <span class="info-label">Perímetro Cefálico:</span>
                    <span class="info-value">{{ $consulta->perimetro_cefalico }} cm</span>
                </div>
                @endif
                @if($consulta->desenvolvimento_psicomotor)
                <div class="content-box">
                    <div class="content-text"><strong>Desenvolvimento Psicomotor:</strong> {{ $consulta->desenvolvimento_psicomotor }}</div>
                </div>
                @endif
                @if($consulta->alimentacao)
                <div class="content-box" style="margin-top: 1mm;">
                    <div class="content-text"><strong>Alimentação:</strong> {{ $consulta->alimentacao }}</div>
                </div>
                @endif
                @if($consulta->vacinas)
                <div class="content-box" style="margin-top: 1mm;">
                    <div class="content-text"><strong>Situação Vacinal:</strong> {{ $consulta->vacinas }}</div>
                </div>
                @endif
            @endif
            
            @if(strpos(strtolower($especialidade ?? ''), 'oftalmologia') !== false)
                <div class="vitals-grid" style="margin-top: 1mm;">
                    @if($consulta->acuidade_visual_od)
                    <div class="vital-item">
                        <div class="vital-label">AV OD</div>
                        <div class="vital-value">{{ $consulta->acuidade_visual_od }}</div>
                    </div>
                    @endif
                    @if($consulta->acuidade_visual_oe)
                    <div class="vital-item">
                        <div class="vital-label">AV OE</div>
                        <div class="vital-value">{{ $consulta->acuidade_visual_oe }}</div>
                    </div>
                    @endif
                    @if($consulta->pressao_intraocular_od)
                    <div class="vital-item">
                        <div class="vital-label">PIO OD</div>
                        <div class="vital-value">{{ $consulta->pressao_intraocular_od }} mmHg</div>
                    </div>
                    @endif
                    @if($consulta->pressao_intraocular_oe)
                    <div class="vital-item">
                        <div class="vital-label">PIO OE</div>
                        <div class="vital-value">{{ $consulta->pressao_intraocular_oe }} mmHg</div>
                    </div>
                    @endif
                </div>
            @endif
            
            @if(strpos(strtolower($especialidade ?? ''), 'ginecologia') !== false)
                @if($consulta->ciclo_menstrual)
                <div class="content-box">
                    <div class="content-text"><strong>Ciclo Menstrual:</strong> {{ $consulta->ciclo_menstrual }}</div>
                </div>
                @endif
                @if($consulta->metodo_contraceptivo)
                <div class="info-item">
                    <span class="info-label">Método Contraceptivo:</span>
                    <span class="info-value">{{ $consulta->metodo_contraceptivo }}</span>
                </div>
                @endif
                @if($consulta->exame_pelvico)
                <div class="content-box" style="margin-top: 1mm;">
                    <div class="content-text"><strong>Exame Pélvico:</strong> {{ $consulta->exame_pelvico }}</div>
                </div>
                @endif
                @if($consulta->exame_mamas)
                <div class="content-box" style="margin-top: 1mm;">
                    <div class="content-text"><strong>Exame das Mamas:</strong> {{ $consulta->exame_mamas }}</div>
                </div>
                @endif
                @if($consulta->citologia)
                <div class="info-item">
                    <span class="info-label">Citologia:</span>
                    <span class="info-value">{{ $consulta->citologia }}</span>
                </div>
                @endif
            @endif
            
            @if(strpos(strtolower($especialidade ?? ''), 'obstetrícia') !== false || 
                strpos(strtolower($especialidade ?? ''), 'obstetricia') !== false)
                @if($consulta->dum)
                <div class="info-item">
                    <span class="info-label">DUM:</span>
                    <span class="info-value">{{ $consulta->dum }}</span>
                </div>
                @endif
                @if($consulta->ig)
                <div class="info-item">
                    <span class="info-label">IG:</span>
                    <span class="info-value">{{ $consulta->ig }}</span>
                </div>
                @endif
                @if($consulta->altura_uterina)
                <div class="info-item">
                    <span class="info-label">Altura Uterina:</span>
                    <span class="info-value">{{ $consulta->altura_uterina }} cm</span>
                </div>
                @endif
                @if($consulta->apresentacao)
                <div class="info-item">
                    <span class="info-label">Apresentação:</span>
                    <span class="info-value">{{ ucfirst($consulta->apresentacao) }}</span>
                </div>
                @endif
                @if($consulta->batimentos_cardiacos_fetais)
                <div class="info-item">
                    <span class="info-label">BFC:</span>
                    <span class="info-value">{{ $consulta->batimentos_cardiacos_fetais }} bpm</span>
                </div>
                @endif
            @endif
        </div>
        @endif
        
        <!-- Diagnóstico -->
        @if($consulta->diagnostico)
        <div class="info-section">
            <div class="section-title">Diagnóstico</div>
            <div class="content-box">
                <div class="content-text">{{ $consulta->diagnostico }}</div>
            </div>
        </div>
        @endif
        
        <!-- Conduta -->
        @if($consulta->conduta)
        <div class="info-section">
            <div class="section-title">Conduta</div>
            <div class="content-box">
                <div class="content-text">{{ $consulta->conduta }}</div>
            </div>
        </div>
        @endif
        
        <!-- Exames Solicitados -->
        @php
            $examesSolicitados = $consulta->solicitacoesExames ?? collect();
            $examesComResultado = $examesSolicitados->filter(function($exame) {
                return !empty($exame->resultado) || !empty($exame->arquivo_resultado);
            });
        @endphp
        
        @if($examesSolicitados->count() > 0)
        <div class="info-section">
            <div class="section-title">Exames Solicitados</div>
            @foreach($examesSolicitados as $solicitacao)
                <div class="content-box" style="margin-top: 1mm;">
                    <div class="content-text">
                        <strong>{{ $solicitacao->exame->nome ?? 'Exame' }}</strong>
                        @if($solicitacao->exame->codigo)
                            <span style="color: #666;">({{ $solicitacao->exame->codigo }})</span>
                        @endif
                        @if($solicitacao->urgente)
                            <span style="color: #dc2626; font-weight: bold;"> - URGENTE</span>
                        @endif
                        @if($solicitacao->observacoes)
                            <br><span style="color: #666; font-size: 7px;">Obs: {{ $solicitacao->observacoes }}</span>
                        @endif
                        @if($solicitacao->status)
                            <br><span style="color: #666; font-size: 7px;">Status: {{ ucfirst(str_replace('_', ' ', $solicitacao->status)) }}</span>
                        @endif
                    </div>
                </div>
            @endforeach
        </div>
        @endif
        
        <!-- Resultados de Exames -->
        @if($examesComResultado->count() > 0)
        <div class="info-section">
            <div class="section-title">Resultados de Exames</div>
            @foreach($examesComResultado as $solicitacao)
                <div class="content-box" style="margin-top: 1mm;">
                    <div class="content-text">
                        <strong>{{ $solicitacao->exame->nome ?? 'Exame' }}</strong>
                        @if($solicitacao->exame->codigo)
                            <span style="color: #666;">({{ $solicitacao->exame->codigo }})</span>
                        @endif
                        @if($solicitacao->data_resultado)
                            <br><span style="color: #666; font-size: 7px;">Data do Resultado: {{ \Carbon\Carbon::parse($solicitacao->data_resultado)->format('d/m/Y') }}</span>
                        @endif
                        @if($solicitacao->resultado)
                            <div style="margin-top: 1mm; padding: 1mm; background: #f8f9fa; border-left: 3px solid #2c5530;">
                                <div style="font-size: 8px; line-height: 1.6; white-space: pre-wrap;">{{ $solicitacao->resultado }}</div>
                            </div>
                        @endif
                        @if($solicitacao->arquivo_resultado)
                            <div style="margin-top: 1mm; padding: 1mm; background: #e3f2fd; border-left: 3px solid #1976d2;">
                                <div style="font-size: 7px; color: #1976d2;">
                                    <strong>Arquivo de resultado anexado</strong>
                                    @if($solicitacao->nome_arquivo_resultado)
                                        <br>{{ $solicitacao->nome_arquivo_resultado }}
                                    @endif
                                </div>
                            </div>
                        @endif
                    </div>
                </div>
            @endforeach
        </div>
        @endif
        
        <!-- Prescrição Médica -->
        @if($consulta->prescricao)
        <div class="info-section">
            <div class="section-title">Prescrição Médica</div>
            <div class="content-box">
                <div class="content-text" style="font-family: 'Courier New', monospace; font-size: 8px; line-height: 1.8; white-space: pre-wrap;">{{ $consulta->prescricao }}</div>
            </div>
        </div>
        @endif
        
        <!-- Observações -->
        @if($consulta->observacoes)
        <div class="info-section">
            <div class="section-title">Observações</div>
            <div class="content-box">
                <div class="content-text">{{ $consulta->observacoes }}</div>
            </div>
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

