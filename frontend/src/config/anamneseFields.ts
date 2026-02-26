// Configuração de campos de anamnese por especialidade médica

export interface AnamneseField {
  name: string
  label: string
  type: 'text' | 'textarea' | 'number' | 'select'
  placeholder?: string
  required?: boolean
  icon?: string
  options?: Array<{ value: string; label: string }>
  gridCols?: number // Para grid layout (1-3)
}

export interface AnamneseConfig {
  especialidade: string
  sections: Array<{
    title: string
    icon?: string
    fields: AnamneseField[]
  }>
}

// Campos comuns a todas as especialidades
const camposComuns: AnamneseField[] = [
  {
    name: 'queixa_principal',
    label: 'Queixa Principal',
    type: 'textarea',
    placeholder: 'Descreva a queixa principal do paciente...',
    required: true,
    icon: 'FileText',
  },
  {
    name: 'exame_fisico',
    label: 'Exame Físico',
    type: 'textarea',
    placeholder: 'Descreva o exame físico realizado...',
    icon: 'Activity',
  },
]

const sinaisVitaisComuns: AnamneseField[] = [
  {
    name: 'pressao_arterial',
    label: 'Pressão Arterial',
    type: 'text',
    placeholder: 'Ex: 120/80',
    icon: 'Heart',
    gridCols: 1,
  },
  {
    name: 'frequencia_cardiaca',
    label: 'FC (bpm)',
    type: 'text',
    placeholder: 'Ex: 72',
    icon: 'Heart',
    gridCols: 1,
  },
  {
    name: 'temperatura',
    label: 'Temperatura (°C)',
    type: 'text',
    placeholder: 'Ex: 36.5',
    icon: 'Thermometer',
    gridCols: 1,
  },
]

// Configurações por especialidade
export const anamneseConfigs: AnamneseConfig[] = [
  {
    especialidade: 'Pediatria',
    sections: [
      {
        title: 'Anamnese',
        icon: 'FileText',
        fields: [
          ...camposComuns,
          {
            name: 'historia_doenca_atual',
            label: 'História da Doença Atual',
            type: 'textarea',
            placeholder: 'Descreva a evolução da doença...',
          },
          {
            name: 'historia_patologica_pregressa',
            label: 'História Patológica Pregressa',
            type: 'textarea',
            placeholder: 'Doenças anteriores, cirurgias, alergias...',
          },
          {
            name: 'historia_familiar',
            label: 'História Familiar',
            type: 'textarea',
            placeholder: 'Doenças hereditárias, condições familiares...',
          },
        ],
      },
      {
        title: 'Exame Físico e Sinais Vitais',
        icon: 'Activity',
        fields: [
          {
            name: 'peso',
            label: 'Peso (kg)',
            type: 'text',
            placeholder: 'Ex: 15.5',
            icon: 'Activity',
            gridCols: 1,
          },
          {
            name: 'altura',
            label: 'Altura (cm)',
            type: 'text',
            placeholder: 'Ex: 95',
            icon: 'Activity',
            gridCols: 1,
          },
          {
            name: 'perimetro_cefalico',
            label: 'Perímetro Cefálico (cm)',
            type: 'text',
            placeholder: 'Ex: 48',
            icon: 'Activity',
            gridCols: 1,
          },
          ...sinaisVitaisComuns,
          {
            name: 'frequencia_respiratoria',
            label: 'FR (rpm)',
            type: 'text',
            placeholder: 'Ex: 20',
            icon: 'Activity',
            gridCols: 1,
          },
        ],
      },
      {
        title: 'Desenvolvimento',
        icon: 'Baby',
        fields: [
          {
            name: 'desenvolvimento_psicomotor',
            label: 'Desenvolvimento Psicomotor',
            type: 'textarea',
            placeholder: 'Avaliação do desenvolvimento...',
          },
          {
            name: 'alimentacao',
            label: 'Alimentação',
            type: 'textarea',
            placeholder: 'Tipo de alimentação, apetite...',
          },
          {
            name: 'vacinas',
            label: 'Situação Vacinal',
            type: 'textarea',
            placeholder: 'Vacinas em dia, pendências...',
          },
        ],
      },
      {
        title: 'Diagnóstico',
        icon: 'FileText',
        fields: [
          {
            name: 'diagnostico',
            label: 'Diagnóstico',
            type: 'textarea',
            placeholder: 'Descreva o diagnóstico...',
          },
        ],
      },
    ],
  },
  {
    especialidade: 'Oftalmologia',
    sections: [
      {
        title: 'Anamnese',
        icon: 'FileText',
        fields: [
          ...camposComuns,
          {
            name: 'historia_doenca_atual',
            label: 'História da Doença Atual',
            type: 'textarea',
            placeholder: 'Descreva a evolução da doença...',
          },
        ],
      },
      {
        title: 'Exame Oftalmológico',
        icon: 'Eye',
        fields: [
          {
            name: 'acuidade_visual_od',
            label: 'Acuidade Visual OD',
            type: 'text',
            placeholder: 'Ex: 20/20',
            gridCols: 1,
          },
          {
            name: 'acuidade_visual_oe',
            label: 'Acuidade Visual OE',
            type: 'text',
            placeholder: 'Ex: 20/20',
            gridCols: 1,
          },
          {
            name: 'pressao_intraocular_od',
            label: 'Pressão Intraocular OD (mmHg)',
            type: 'text',
            placeholder: 'Ex: 15',
            gridCols: 1,
          },
          {
            name: 'pressao_intraocular_oe',
            label: 'Pressão Intraocular OE (mmHg)',
            type: 'text',
            placeholder: 'Ex: 15',
            gridCols: 1,
          },
          {
            name: 'refracao_od',
            label: 'Refração OD',
            type: 'text',
            placeholder: 'Ex: -2.50',
            gridCols: 1,
          },
          {
            name: 'refracao_oe',
            label: 'Refração OE',
            type: 'text',
            placeholder: 'Ex: -2.50',
            gridCols: 1,
          },
          {
            name: 'exame_fundoscopia',
            label: 'Fundoscopia',
            type: 'textarea',
            placeholder: 'Descrição do exame de fundo de olho...',
          },
          {
            name: 'biomicroscopia',
            label: 'Biomicroscopia',
            type: 'textarea',
            placeholder: 'Descrição da biomicroscopia...',
          },
        ],
      },
      {
        title: 'Sinais Vitais',
        icon: 'Activity',
        fields: sinaisVitaisComuns,
      },
      {
        title: 'Diagnóstico',
        icon: 'FileText',
        fields: [
          {
            name: 'diagnostico',
            label: 'Diagnóstico',
            type: 'textarea',
            placeholder: 'Descreva o diagnóstico...',
          },
        ],
      },
    ],
  },
  {
    especialidade: 'Cardiologia',
    sections: [
      {
        title: 'Anamnese',
        icon: 'FileText',
        fields: [
          ...camposComuns,
          {
            name: 'historia_doenca_atual',
            label: 'História da Doença Atual',
            type: 'textarea',
            placeholder: 'Descreva a evolução da doença...',
          },
          {
            name: 'historia_patologica_pregressa',
            label: 'História Patológica Pregressa',
            type: 'textarea',
            placeholder: 'Doenças anteriores, cirurgias, alergias...',
          },
          {
            name: 'historia_familiar',
            label: 'História Familiar',
            type: 'textarea',
            placeholder: 'Doenças cardiovasculares na família...',
          },
          {
            name: 'fatores_risco',
            label: 'Fatores de Risco',
            type: 'textarea',
            placeholder: 'Hipertensão, diabetes, tabagismo, sedentarismo...',
          },
        ],
      },
      {
        title: 'Exame Físico e Sinais Vitais',
        icon: 'Activity',
        fields: [
          {
            name: 'peso',
            label: 'Peso (kg)',
            type: 'text',
            placeholder: 'Ex: 75',
            gridCols: 1,
          },
          {
            name: 'altura',
            label: 'Altura (cm)',
            type: 'text',
            placeholder: 'Ex: 170',
            gridCols: 1,
          },
          ...sinaisVitaisComuns,
          {
            name: 'frequencia_respiratoria',
            label: 'FR (rpm)',
            type: 'text',
            placeholder: 'Ex: 18',
            gridCols: 1,
          },
          {
            name: 'saturacao_oxigenio',
            label: 'Saturação O₂ (%)',
            type: 'text',
            placeholder: 'Ex: 98',
            gridCols: 1,
          },
        ],
      },
      {
        title: 'Exame Cardiovascular',
        icon: 'Heart',
        fields: [
          {
            name: 'ritmo_cardiaco',
            label: 'Ritmo Cardíaco',
            type: 'select',
            options: [
              { value: 'regular', label: 'Regular' },
              { value: 'irregular', label: 'Irregular' },
              { value: 'arritmia', label: 'Arritmia' },
            ],
            gridCols: 1,
          },
          {
            name: 'sopros',
            label: 'Sopros Cardíacos',
            type: 'textarea',
            placeholder: 'Descrição de sopros auscultados...',
          },
          {
            name: 'edema',
            label: 'Edema',
            type: 'select',
            options: [
              { value: 'ausente', label: 'Ausente' },
              { value: 'leve', label: 'Leve' },
              { value: 'moderado', label: 'Moderado' },
              { value: 'grave', label: 'Grave' },
            ],
            gridCols: 1,
          },
          {
            name: 'pulso_periferico',
            label: 'Pulso Periférico',
            type: 'textarea',
            placeholder: 'Avaliação do pulso periférico...',
          },
        ],
      },
      {
        title: 'Diagnóstico',
        icon: 'FileText',
        fields: [
          {
            name: 'diagnostico',
            label: 'Diagnóstico',
            type: 'textarea',
            placeholder: 'Descreva o diagnóstico...',
          },
        ],
      },
    ],
  },
  {
    especialidade: 'Ortopedia e Traumatologia',
    sections: [
      {
        title: 'Anamnese',
        icon: 'FileText',
        fields: [
          ...camposComuns,
          {
            name: 'historia_doenca_atual',
            label: 'História da Doença Atual',
            type: 'textarea',
            placeholder: 'Descreva a evolução da doença/lesão...',
          },
          {
            name: 'mecanismo_lesao',
            label: 'Mecanismo da Lesão',
            type: 'textarea',
            placeholder: 'Como ocorreu a lesão...',
          },
        ],
      },
      {
        title: 'Exame Físico e Sinais Vitais',
        icon: 'Activity',
        fields: [
          {
            name: 'peso',
            label: 'Peso (kg)',
            type: 'text',
            placeholder: 'Ex: 70',
            gridCols: 1,
          },
          {
            name: 'altura',
            label: 'Altura (cm)',
            type: 'text',
            placeholder: 'Ex: 175',
            gridCols: 1,
          },
          ...sinaisVitaisComuns,
        ],
      },
      {
        title: 'Exame Ortopédico',
        icon: 'Bone',
        fields: [
          {
            name: 'regiao_afetada',
            label: 'Região Afetada',
            type: 'text',
            placeholder: 'Ex: Joelho direito',
            required: true,
          },
          {
            name: 'deformidade',
            label: 'Deformidade',
            type: 'select',
            options: [
              { value: 'ausente', label: 'Ausente' },
              { value: 'presente', label: 'Presente' },
            ],
            gridCols: 1,
          },
          {
            name: 'edema',
            label: 'Edema',
            type: 'select',
            options: [
              { value: 'ausente', label: 'Ausente' },
              { value: 'leve', label: 'Leve' },
              { value: 'moderado', label: 'Moderado' },
              { value: 'grave', label: 'Grave' },
            ],
            gridCols: 1,
          },
          {
            name: 'amplitude_movimento',
            label: 'Amplitude de Movimento',
            type: 'textarea',
            placeholder: 'Descrição da amplitude de movimento...',
          },
          {
            name: 'forca_muscular',
            label: 'Força Muscular',
            type: 'select',
            options: [
              { value: '0', label: '0 - Paralisia total' },
              { value: '1', label: '1 - Contração mínima' },
              { value: '2', label: '2 - Movimento sem gravidade' },
              { value: '3', label: '3 - Movimento contra gravidade' },
              { value: '4', label: '4 - Movimento contra resistência leve' },
              { value: '5', label: '5 - Força normal' },
            ],
            gridCols: 1,
          },
          {
            name: 'sensibilidade',
            label: 'Sensibilidade',
            type: 'select',
            options: [
              { value: 'normal', label: 'Normal' },
              { value: 'diminuida', label: 'Diminuída' },
              { value: 'ausente', label: 'Ausente' },
            ],
            gridCols: 1,
          },
        ],
      },
      {
        title: 'Diagnóstico',
        icon: 'FileText',
        fields: [
          {
            name: 'diagnostico',
            label: 'Diagnóstico',
            type: 'textarea',
            placeholder: 'Descreva o diagnóstico...',
          },
        ],
      },
    ],
  },
  {
    especialidade: 'Ginecologia',
    sections: [
      {
        title: 'Anamnese',
        icon: 'FileText',
        fields: [
          ...camposComuns,
          {
            name: 'historia_doenca_atual',
            label: 'História da Doença Atual',
            type: 'textarea',
            placeholder: 'Descreva a evolução da doença...',
          },
          {
            name: 'menarca',
            label: 'Menarca',
            type: 'text',
            placeholder: 'Ex: 12 anos',
            gridCols: 1,
          },
          {
            name: 'ciclo_menstrual',
            label: 'Ciclo Menstrual',
            type: 'textarea',
            placeholder: 'Duração, regularidade, quantidade...',
          },
          {
            name: 'gestacoes',
            label: 'Gestações',
            type: 'text',
            placeholder: 'Ex: G2P2A0',
            gridCols: 1,
          },
          {
            name: 'partos',
            label: 'Partos',
            type: 'text',
            placeholder: 'Ex: 2',
            gridCols: 1,
          },
          {
            name: 'abortos',
            label: 'Abortos',
            type: 'text',
            placeholder: 'Ex: 0',
            gridCols: 1,
          },
          {
            name: 'metodo_contraceptivo',
            label: 'Método Contraceptivo',
            type: 'text',
            placeholder: 'Ex: Pílula, DIU, preservativo...',
          },
        ],
      },
      {
        title: 'Exame Físico e Sinais Vitais',
        icon: 'Activity',
        fields: [
          {
            name: 'peso',
            label: 'Peso (kg)',
            type: 'text',
            placeholder: 'Ex: 65',
            gridCols: 1,
          },
          {
            name: 'altura',
            label: 'Altura (cm)',
            type: 'text',
            placeholder: 'Ex: 165',
            gridCols: 1,
          },
          ...sinaisVitaisComuns,
        ],
      },
      {
        title: 'Exame Ginecológico',
        icon: 'Activity',
        fields: [
          {
            name: 'exame_pelvico',
            label: 'Exame Pélvico',
            type: 'textarea',
            placeholder: 'Descrição do exame pélvico...',
          },
          {
            name: 'exame_mamas',
            label: 'Exame das Mamas',
            type: 'textarea',
            placeholder: 'Descrição do exame das mamas...',
          },
          {
            name: 'citologia',
            label: 'Citologia',
            type: 'text',
            placeholder: 'Ex: Normal, ASCUS, LSIL...',
            gridCols: 1,
          },
        ],
      },
      {
        title: 'Diagnóstico',
        icon: 'FileText',
        fields: [
          {
            name: 'diagnostico',
            label: 'Diagnóstico',
            type: 'textarea',
            placeholder: 'Descreva o diagnóstico...',
          },
        ],
      },
    ],
  },
  {
    especialidade: 'Medicina Interna',
    sections: [
      {
        title: 'Anamnese',
        icon: 'FileText',
        fields: [
          ...camposComuns,
          {
            name: 'historia_doenca_atual',
            label: 'História da Doença Atual',
            type: 'textarea',
            placeholder: 'Descreva a evolução da doença...',
          },
          {
            name: 'historia_patologica_pregressa',
            label: 'História Patológica Pregressa',
            type: 'textarea',
            placeholder: 'Doenças anteriores, cirurgias, alergias, medicações...',
          },
          {
            name: 'historia_familiar',
            label: 'História Familiar',
            type: 'textarea',
            placeholder: 'Doenças hereditárias, condições familiares...',
          },
          {
            name: 'historia_social',
            label: 'História Social',
            type: 'textarea',
            placeholder: 'Tabagismo, etilismo, atividade física, ocupação...',
          },
        ],
      },
      {
        title: 'Exame Físico e Sinais Vitais',
        icon: 'Activity',
        fields: [
          {
            name: 'peso',
            label: 'Peso (kg)',
            type: 'text',
            placeholder: 'Ex: 70',
            gridCols: 1,
          },
          {
            name: 'altura',
            label: 'Altura (cm)',
            type: 'text',
            placeholder: 'Ex: 170',
            gridCols: 1,
          },
          ...sinaisVitaisComuns,
          {
            name: 'frequencia_respiratoria',
            label: 'FR (rpm)',
            type: 'text',
            placeholder: 'Ex: 18',
            gridCols: 1,
          },
        ],
      },
      {
        title: 'Exame Físico Detalhado',
        icon: 'Stethoscope',
        fields: [
          {
            name: 'exame_cardiovascular',
            label: 'Exame Cardiovascular',
            type: 'textarea',
            placeholder: 'Ritmo, sopros, pulso...',
          },
          {
            name: 'exame_respiratorio',
            label: 'Exame Respiratório',
            type: 'textarea',
            placeholder: 'Ausculta pulmonar, percussão...',
          },
          {
            name: 'exame_abdomen',
            label: 'Exame do Abdómen',
            type: 'textarea',
            placeholder: 'Inspeção, palpação, percussão, ausculta...',
          },
          {
            name: 'exame_neurologico',
            label: 'Exame Neurológico',
            type: 'textarea',
            placeholder: 'Consciência, reflexos, força muscular...',
          },
        ],
      },
      {
        title: 'Diagnóstico',
        icon: 'FileText',
        fields: [
          {
            name: 'diagnostico',
            label: 'Diagnóstico',
            type: 'textarea',
            placeholder: 'Descreva o diagnóstico...',
          },
        ],
      },
    ],
  },
  {
    especialidade: 'Cirurgia Geral',
    sections: [
      {
        title: 'Anamnese',
        icon: 'FileText',
        fields: [
          ...camposComuns,
          {
            name: 'historia_doenca_atual',
            label: 'História da Doença Atual',
            type: 'textarea',
            placeholder: 'Descreva a evolução da doença...',
          },
          {
            name: 'historia_cirurgica',
            label: 'História Cirúrgica',
            type: 'textarea',
            placeholder: 'Cirurgias anteriores, complicações...',
          },
          {
            name: 'historia_patologica_pregressa',
            label: 'História Patológica Pregressa',
            type: 'textarea',
            placeholder: 'Doenças anteriores, alergias...',
          },
        ],
      },
      {
        title: 'Exame Físico e Sinais Vitais',
        icon: 'Activity',
        fields: [
          {
            name: 'peso',
            label: 'Peso (kg)',
            type: 'text',
            placeholder: 'Ex: 75',
            gridCols: 1,
          },
          {
            name: 'altura',
            label: 'Altura (cm)',
            type: 'text',
            placeholder: 'Ex: 175',
            gridCols: 1,
          },
          ...sinaisVitaisComuns,
          {
            name: 'frequencia_respiratoria',
            label: 'FR (rpm)',
            type: 'text',
            placeholder: 'Ex: 18',
            gridCols: 1,
          },
        ],
      },
      {
        title: 'Exame Cirúrgico',
        icon: 'Activity',
        fields: [
          {
            name: 'exame_abdomen',
            label: 'Exame do Abdómen',
            type: 'textarea',
            placeholder: 'Inspeção, palpação, percussão, ausculta...',
          },
          {
            name: 'sinais_peritoneais',
            label: 'Sinais Peritoneais',
            type: 'select',
            options: [
              { value: 'ausentes', label: 'Ausentes' },
              { value: 'presentes', label: 'Presentes' },
            ],
            gridCols: 1,
          },
          {
            name: 'massa_palpavel',
            label: 'Massa Palpável',
            type: 'select',
            options: [
              { value: 'nao', label: 'Não' },
              { value: 'sim', label: 'Sim' },
            ],
            gridCols: 1,
          },
          {
            name: 'descricao_massa',
            label: 'Descrição da Massa (se presente)',
            type: 'textarea',
            placeholder: 'Localização, tamanho, consistência...',
          },
        ],
      },
      {
        title: 'Avaliação Pré-Operatória',
        icon: 'FileText',
        fields: [
          {
            name: 'risco_cirurgico',
            label: 'Risco Cirúrgico',
            type: 'select',
            options: [
              { value: 'baixo', label: 'Baixo' },
              { value: 'moderado', label: 'Moderado' },
              { value: 'alto', label: 'Alto' },
            ],
            gridCols: 1,
          },
          {
            name: 'asa_score',
            label: 'ASA Score',
            type: 'select',
            options: [
              { value: '1', label: 'ASA I - Normal' },
              { value: '2', label: 'ASA II - Leve' },
              { value: '3', label: 'ASA III - Moderado' },
              { value: '4', label: 'ASA IV - Grave' },
              { value: '5', label: 'ASA V - Moribundo' },
            ],
            gridCols: 1,
          },
        ],
      },
      {
        title: 'Diagnóstico',
        icon: 'FileText',
        fields: [
          {
            name: 'diagnostico',
            label: 'Diagnóstico',
            type: 'textarea',
            placeholder: 'Descreva o diagnóstico...',
          },
        ],
      },
    ],
  },
  {
    especialidade: 'Otorrinolaringologia',
    sections: [
      {
        title: 'Anamnese',
        icon: 'FileText',
        fields: [
          ...camposComuns,
          {
            name: 'historia_doenca_atual',
            label: 'História da Doença Atual',
            type: 'textarea',
            placeholder: 'Descreva a evolução da doença...',
          },
          {
            name: 'sintomas_ouvido',
            label: 'Sintomas do Ouvido',
            type: 'textarea',
            placeholder: 'Dor, zumbido, secreção, perda auditiva...',
          },
          {
            name: 'sintomas_nariz',
            label: 'Sintomas do Nariz',
            type: 'textarea',
            placeholder: 'Obstrução, rinorreia, epistaxe, perda olfativa...',
          },
          {
            name: 'sintomas_garganta',
            label: 'Sintomas da Garganta',
            type: 'textarea',
            placeholder: 'Dor, disfagia, rouquidão, tosse...',
          },
        ],
      },
      {
        title: 'Exame Físico e Sinais Vitais',
        icon: 'Activity',
        fields: [
          {
            name: 'peso',
            label: 'Peso (kg)',
            type: 'text',
            placeholder: 'Ex: 70',
            gridCols: 1,
          },
          {
            name: 'altura',
            label: 'Altura (cm)',
            type: 'text',
            placeholder: 'Ex: 175',
            gridCols: 1,
          },
          ...sinaisVitaisComuns,
        ],
      },
      {
        title: 'Exame ORL',
        icon: 'Activity',
        fields: [
          {
            name: 'exame_ouvido',
            label: 'Exame do Ouvido',
            type: 'textarea',
            placeholder: 'Otodoscopia, membrana timpânica...',
          },
          {
            name: 'exame_nariz',
            label: 'Exame do Nariz',
            type: 'textarea',
            placeholder: 'Rinoscopia anterior, septo nasal...',
          },
          {
            name: 'exame_garganta',
            label: 'Exame da Garganta',
            type: 'textarea',
            placeholder: 'Orofaringe, laringe...',
          },
          {
            name: 'exame_pescoco',
            label: 'Exame do Pescoço',
            type: 'textarea',
            placeholder: 'Palpação de gânglios, tireoide...',
          },
          {
            name: 'teste_auditivo',
            label: 'Teste Auditivo',
            type: 'textarea',
            placeholder: 'Resultados dos testes auditivos...',
          },
        ],
      },
      {
        title: 'Diagnóstico',
        icon: 'FileText',
        fields: [
          {
            name: 'diagnostico',
            label: 'Diagnóstico',
            type: 'textarea',
            placeholder: 'Descreva o diagnóstico...',
          },
        ],
      },
    ],
  },
  {
    especialidade: 'Estomatologia',
    sections: [
      {
        title: 'Anamnese',
        icon: 'FileText',
        fields: [
          ...camposComuns,
          {
            name: 'historia_doenca_atual',
            label: 'História da Doença Atual',
            type: 'textarea',
            placeholder: 'Descreva a evolução da doença...',
          },
          {
            name: 'historia_odontologica',
            label: 'História Odontológica',
            type: 'textarea',
            placeholder: 'Tratamentos anteriores, extrações, próteses...',
          },
          {
            name: 'habitos_parafuncionais',
            label: 'Hábitos Parafuncionais',
            type: 'textarea',
            placeholder: 'Bruxismo, roer unhas, morder objetos...',
          },
        ],
      },
      {
        title: 'Exame Físico e Sinais Vitais',
        icon: 'Activity',
        fields: [
          {
            name: 'peso',
            label: 'Peso (kg)',
            type: 'text',
            placeholder: 'Ex: 70',
            gridCols: 1,
          },
          {
            name: 'altura',
            label: 'Altura (cm)',
            type: 'text',
            placeholder: 'Ex: 175',
            gridCols: 1,
          },
          ...sinaisVitaisComuns,
        ],
      },
      {
        title: 'Exame Estomatológico',
        icon: 'Activity',
        fields: [
          {
            name: 'exame_intraoral',
            label: 'Exame Intraoral',
            type: 'textarea',
            placeholder: 'Mucosa, gengiva, língua, palato...',
          },
          {
            name: 'exame_dentario',
            label: 'Exame Dentário',
            type: 'textarea',
            placeholder: 'Cáries, restaurações, próteses...',
          },
          {
            name: 'oclusao',
            label: 'Oclusão',
            type: 'select',
            options: [
              { value: 'normal', label: 'Normal' },
              { value: 'classe1', label: 'Classe I' },
              { value: 'classe2', label: 'Classe II' },
              { value: 'classe3', label: 'Classe III' },
            ],
            gridCols: 1,
          },
          {
            name: 'exame_extraoral',
            label: 'Exame Extraoral',
            type: 'textarea',
            placeholder: 'ATM, glândulas salivares, linfonodos...',
          },
        ],
      },
      {
        title: 'Diagnóstico',
        icon: 'FileText',
        fields: [
          {
            name: 'diagnostico',
            label: 'Diagnóstico',
            type: 'textarea',
            placeholder: 'Descreva o diagnóstico...',
          },
        ],
      },
    ],
  },
  {
    especialidade: 'Neurocirurgia',
    sections: [
      {
        title: 'Anamnese',
        icon: 'FileText',
        fields: [
          ...camposComuns,
          {
            name: 'historia_doenca_atual',
            label: 'História da Doença Atual',
            type: 'textarea',
            placeholder: 'Descreva a evolução da doença...',
          },
          {
            name: 'sintomas_neurologicos',
            label: 'Sintomas Neurológicos',
            type: 'textarea',
            placeholder: 'Cefaleia, convulsões, déficit motor, alteração de consciência...',
          },
          {
            name: 'historia_cirurgica_neuro',
            label: 'História Cirúrgica Neurológica',
            type: 'textarea',
            placeholder: 'Cirurgias neurológicas anteriores...',
          },
        ],
      },
      {
        title: 'Exame Físico e Sinais Vitais',
        icon: 'Activity',
        fields: [
          {
            name: 'peso',
            label: 'Peso (kg)',
            type: 'text',
            placeholder: 'Ex: 75',
            gridCols: 1,
          },
          {
            name: 'altura',
            label: 'Altura (cm)',
            type: 'text',
            placeholder: 'Ex: 175',
            gridCols: 1,
          },
          ...sinaisVitaisComuns,
          {
            name: 'frequencia_respiratoria',
            label: 'FR (rpm)',
            type: 'text',
            placeholder: 'Ex: 18',
            gridCols: 1,
          },
        ],
      },
      {
        title: 'Exame Neurológico',
        icon: 'Brain',
        fields: [
          {
            name: 'nivel_consciencia',
            label: 'Nível de Consciência',
            type: 'select',
            options: [
              { value: 'lucido', label: 'Lúcido' },
              { value: 'obnubilado', label: 'Obnubilado' },
              { value: 'estupor', label: 'Estupor' },
              { value: 'coma', label: 'Coma' },
            ],
            gridCols: 1,
          },
          {
            name: 'glasgow',
            label: 'Escala de Glasgow',
            type: 'text',
            placeholder: 'Ex: 15',
            gridCols: 1,
          },
          {
            name: 'exame_motor',
            label: 'Exame Motor',
            type: 'textarea',
            placeholder: 'Força muscular, tônus, coordenação...',
          },
          {
            name: 'exame_sensorial',
            label: 'Exame Sensorial',
            type: 'textarea',
            placeholder: 'Sensibilidade tátil, dolorosa, térmica...',
          },
          {
            name: 'reflexos',
            label: 'Reflexos',
            type: 'textarea',
            placeholder: 'Reflexos profundos, superficiais...',
          },
          {
            name: 'pares_cranianos',
            label: 'Pares Cranianos',
            type: 'textarea',
            placeholder: 'Avaliação dos pares cranianos...',
          },
        ],
      },
      {
        title: 'Diagnóstico',
        icon: 'FileText',
        fields: [
          {
            name: 'diagnostico',
            label: 'Diagnóstico',
            type: 'textarea',
            placeholder: 'Descreva o diagnóstico...',
          },
        ],
      },
    ],
  },
  {
    especialidade: 'Urologia',
    sections: [
      {
        title: 'Anamnese',
        icon: 'FileText',
        fields: [
          ...camposComuns,
          {
            name: 'historia_doenca_atual',
            label: 'História da Doença Atual',
            type: 'textarea',
            placeholder: 'Descreva a evolução da doença...',
          },
          {
            name: 'sintomas_urinarios',
            label: 'Sintomas Urinários',
            type: 'textarea',
            placeholder: 'Disúria, polaciúria, hematúria, urgência miccional...',
          },
          {
            name: 'sintomas_genitais',
            label: 'Sintomas Genitais',
            type: 'textarea',
            placeholder: 'Dor, secreção, alterações sexuais...',
          },
        ],
      },
      {
        title: 'Exame Físico e Sinais Vitais',
        icon: 'Activity',
        fields: [
          {
            name: 'peso',
            label: 'Peso (kg)',
            type: 'text',
            placeholder: 'Ex: 75',
            gridCols: 1,
          },
          {
            name: 'altura',
            label: 'Altura (cm)',
            type: 'text',
            placeholder: 'Ex: 175',
            gridCols: 1,
          },
          ...sinaisVitaisComuns,
        ],
      },
      {
        title: 'Exame Urológico',
        icon: 'Activity',
        fields: [
          {
            name: 'exame_genital',
            label: 'Exame Genital',
            type: 'textarea',
            placeholder: 'Inspeção e palpação dos genitais...',
          },
          {
            name: 'exame_retal',
            label: 'Exame Retal',
            type: 'textarea',
            placeholder: 'Tacto retal, próstata...',
          },
          {
            name: 'exame_abdomen',
            label: 'Exame do Abdómen',
            type: 'textarea',
            placeholder: 'Palpação de rins, bexiga...',
          },
          {
            name: 'exame_urinario',
            label: 'Exame Urinário',
            type: 'textarea',
            placeholder: 'Cor, aspecto, sedimento...',
          },
        ],
      },
      {
        title: 'Diagnóstico',
        icon: 'FileText',
        fields: [
          {
            name: 'diagnostico',
            label: 'Diagnóstico',
            type: 'textarea',
            placeholder: 'Descreva o diagnóstico...',
          },
        ],
      },
    ],
  },
  {
    especialidade: 'Dermatologia',
    sections: [
      {
        title: 'Anamnese',
        icon: 'FileText',
        fields: [
          ...camposComuns,
          {
            name: 'historia_doenca_atual',
            label: 'História da Doença Atual',
            type: 'textarea',
            placeholder: 'Descreva a evolução da doença...',
          },
          {
            name: 'historia_familiar_dermatologica',
            label: 'História Familiar Dermatológica',
            type: 'textarea',
            placeholder: 'Doenças de pele na família...',
          },
          {
            name: 'exposicao_solar',
            label: 'Exposição Solar',
            type: 'textarea',
            placeholder: 'Histórico de exposição solar, uso de protetor...',
          },
          {
            name: 'uso_medicamentos',
            label: 'Uso de Medicamentos',
            type: 'textarea',
            placeholder: 'Medicamentos tópicos ou sistêmicos...',
          },
        ],
      },
      {
        title: 'Exame Físico e Sinais Vitais',
        icon: 'Activity',
        fields: [
          {
            name: 'peso',
            label: 'Peso (kg)',
            type: 'text',
            placeholder: 'Ex: 70',
            gridCols: 1,
          },
          {
            name: 'altura',
            label: 'Altura (cm)',
            type: 'text',
            placeholder: 'Ex: 175',
            gridCols: 1,
          },
          ...sinaisVitaisComuns,
        ],
      },
      {
        title: 'Exame Dermatológico',
        icon: 'Activity',
        fields: [
          {
            name: 'localizacao_lesao',
            label: 'Localização da Lesão',
            type: 'textarea',
            placeholder: 'Regiões afetadas...',
            required: true,
          },
          {
            name: 'tipo_lesao',
            label: 'Tipo de Lesão',
            type: 'textarea',
            placeholder: 'Mácula, pápula, vesícula, pústula, nódulo...',
          },
          {
            name: 'cor_lesao',
            label: 'Cor da Lesão',
            type: 'text',
            placeholder: 'Ex: Vermelha, marrom, branca...',
            gridCols: 1,
          },
          {
            name: 'tamanho_lesao',
            label: 'Tamanho da Lesão',
            type: 'text',
            placeholder: 'Ex: 2x3 cm',
            gridCols: 1,
          },
          {
            name: 'distribuicao_lesao',
            label: 'Distribuição',
            type: 'select',
            options: [
              { value: 'localizada', label: 'Localizada' },
              { value: 'generalizada', label: 'Generalizada' },
              { value: 'simetrica', label: 'Simétrica' },
              { value: 'assimetrica', label: 'Assimétrica' },
            ],
            gridCols: 1,
          },
          {
            name: 'exame_unhas',
            label: 'Exame das Unhas',
            type: 'textarea',
            placeholder: 'Alterações ungueais...',
          },
          {
            name: 'exame_cabelos',
            label: 'Exame dos Cabelos',
            type: 'textarea',
            placeholder: 'Alterações capilares...',
          },
        ],
      },
      {
        title: 'Diagnóstico',
        icon: 'FileText',
        fields: [
          {
            name: 'diagnostico',
            label: 'Diagnóstico',
            type: 'textarea',
            placeholder: 'Descreva o diagnóstico...',
          },
        ],
      },
    ],
  },
  {
    especialidade: 'Psiquiatria',
    sections: [
      {
        title: 'Anamnese',
        icon: 'FileText',
        fields: [
          ...camposComuns,
          {
            name: 'historia_doenca_atual',
            label: 'História da Doença Atual',
            type: 'textarea',
            placeholder: 'Descreva a evolução da doença...',
          },
          {
            name: 'historia_psiquiatrica',
            label: 'História Psiquiátrica',
            type: 'textarea',
            placeholder: 'Tratamentos anteriores, internações...',
          },
          {
            name: 'historia_familiar_psiquiatrica',
            label: 'História Familiar Psiquiátrica',
            type: 'textarea',
            placeholder: 'Doenças mentais na família...',
          },
          {
            name: 'uso_substancias',
            label: 'Uso de Substâncias',
            type: 'textarea',
            placeholder: 'Álcool, tabaco, drogas ilícitas...',
          },
        ],
      },
      {
        title: 'Exame Físico e Sinais Vitais',
        icon: 'Activity',
        fields: [
          {
            name: 'peso',
            label: 'Peso (kg)',
            type: 'text',
            placeholder: 'Ex: 70',
            gridCols: 1,
          },
          {
            name: 'altura',
            label: 'Altura (cm)',
            type: 'text',
            placeholder: 'Ex: 175',
            gridCols: 1,
          },
          ...sinaisVitaisComuns,
        ],
      },
      {
        title: 'Exame do Estado Mental',
        icon: 'Brain',
        fields: [
          {
            name: 'aparencia_geral',
            label: 'Aparência Geral',
            type: 'textarea',
            placeholder: 'Aspecto, higiene, vestimenta...',
          },
          {
            name: 'comportamento',
            label: 'Comportamento',
            type: 'textarea',
            placeholder: 'Postura, movimentos, agitação...',
          },
          {
            name: 'humor_afeto',
            label: 'Humor e Afeto',
            type: 'textarea',
            placeholder: 'Estado emocional, expressão...',
          },
          {
            name: 'pensamento',
            label: 'Pensamento',
            type: 'textarea',
            placeholder: 'Forma e conteúdo do pensamento...',
          },
          {
            name: 'percepcao',
            label: 'Percepção',
            type: 'textarea',
            placeholder: 'Alucinações, ilusões...',
          },
          {
            name: 'cognicao',
            label: 'Cognição',
            type: 'textarea',
            placeholder: 'Orientação, memória, atenção...',
          },
          {
            name: 'insight',
            label: 'Insight',
            type: 'select',
            options: [
              { value: 'ausente', label: 'Ausente' },
              { value: 'parcial', label: 'Parcial' },
              { value: 'presente', label: 'Presente' },
            ],
            gridCols: 1,
          },
        ],
      },
      {
        title: 'Diagnóstico',
        icon: 'FileText',
        fields: [
          {
            name: 'diagnostico',
            label: 'Diagnóstico',
            type: 'textarea',
            placeholder: 'Descreva o diagnóstico...',
          },
        ],
      },
    ],
  },
  {
    especialidade: 'Obstetrícia',
    sections: [
      {
        title: 'Anamnese',
        icon: 'FileText',
        fields: [
          ...camposComuns,
          {
            name: 'dum',
            label: 'DUM (Data da Última Menstruação)',
            type: 'text',
            placeholder: 'Ex: 01/01/2024',
            gridCols: 1,
          },
          {
            name: 'ig',
            label: 'IG (Idade Gestacional)',
            type: 'text',
            placeholder: 'Ex: 32 semanas',
            gridCols: 1,
          },
          {
            name: 'gestacoes',
            label: 'Gestações',
            type: 'text',
            placeholder: 'Ex: G3',
            gridCols: 1,
          },
          {
            name: 'partos',
            label: 'Partos',
            type: 'text',
            placeholder: 'Ex: P2',
            gridCols: 1,
          },
          {
            name: 'abortos',
            label: 'Abortos',
            type: 'text',
            placeholder: 'Ex: A1',
            gridCols: 1,
          },
          {
            name: 'historia_gestacional',
            label: 'História Gestacional',
            type: 'textarea',
            placeholder: 'Complicações em gestações anteriores...',
          },
        ],
      },
      {
        title: 'Exame Físico e Sinais Vitais',
        icon: 'Activity',
        fields: [
          {
            name: 'peso',
            label: 'Peso (kg)',
            type: 'text',
            placeholder: 'Ex: 70',
            gridCols: 1,
          },
          {
            name: 'altura',
            label: 'Altura (cm)',
            type: 'text',
            placeholder: 'Ex: 165',
            gridCols: 1,
          },
          ...sinaisVitaisComuns,
        ],
      },
      {
        title: 'Exame Obstétrico',
        icon: 'Baby',
        fields: [
          {
            name: 'altura_uterina',
            label: 'Altura Uterina (cm)',
            type: 'text',
            placeholder: 'Ex: 32',
            gridCols: 1,
          },
          {
            name: 'apresentacao',
            label: 'Apresentação',
            type: 'select',
            options: [
              { value: 'cefalica', label: 'Cefálica' },
              { value: 'pelvica', label: 'Pélvica' },
              { value: 'transversa', label: 'Transversa' },
            ],
            gridCols: 1,
          },
          {
            name: 'batimentos_cardiacos_fetais',
            label: 'BFC (bpm)',
            type: 'text',
            placeholder: 'Ex: 140',
            gridCols: 1,
          },
          {
            name: 'movimentos_fetais',
            label: 'Movimentos Fetais',
            type: 'select',
            options: [
              { value: 'presentes', label: 'Presentes' },
              { value: 'diminuidos', label: 'Diminuídos' },
              { value: 'ausentes', label: 'Ausentes' },
            ],
            gridCols: 1,
          },
          {
            name: 'exame_pelvico',
            label: 'Exame Pélvico',
            type: 'textarea',
            placeholder: 'Colo uterino, dilatação, apagamento...',
          },
        ],
      },
      {
        title: 'Diagnóstico',
        icon: 'FileText',
        fields: [
          {
            name: 'diagnostico',
            label: 'Diagnóstico',
            type: 'textarea',
            placeholder: 'Descreva o diagnóstico...',
          },
        ],
      },
    ],
  },
  {
    especialidade: 'Pneumologia',
    sections: [
      {
        title: 'Anamnese',
        icon: 'FileText',
        fields: [
          ...camposComuns,
          {
            name: 'historia_doenca_atual',
            label: 'História da Doença Atual',
            type: 'textarea',
            placeholder: 'Descreva a evolução da doença...',
          },
          {
            name: 'sintomas_respiratorios',
            label: 'Sintomas Respiratórios',
            type: 'textarea',
            placeholder: 'Tosse, expectoração, dispneia, dor torácica...',
          },
          {
            name: 'historia_tabagismo',
            label: 'História de Tabagismo',
            type: 'textarea',
            placeholder: 'Anos de tabagismo, maços/dia, tempo sem fumar...',
          },
          {
            name: 'exposicao_ocupacional',
            label: 'Exposição Ocupacional',
            type: 'textarea',
            placeholder: 'Poeiras, gases, produtos químicos...',
          },
        ],
      },
      {
        title: 'Exame Físico e Sinais Vitais',
        icon: 'Activity',
        fields: [
          {
            name: 'peso',
            label: 'Peso (kg)',
            type: 'text',
            placeholder: 'Ex: 70',
            gridCols: 1,
          },
          {
            name: 'altura',
            label: 'Altura (cm)',
            type: 'text',
            placeholder: 'Ex: 175',
            gridCols: 1,
          },
          ...sinaisVitaisComuns,
          {
            name: 'frequencia_respiratoria',
            label: 'FR (rpm)',
            type: 'text',
            placeholder: 'Ex: 18',
            gridCols: 1,
          },
          {
            name: 'saturacao_oxigenio',
            label: 'Saturação O₂ (%)',
            type: 'text',
            placeholder: 'Ex: 98',
            gridCols: 1,
          },
        ],
      },
      {
        title: 'Exame Respiratório',
        icon: 'Activity',
        fields: [
          {
            name: 'inspecao_torax',
            label: 'Inspeção do Tórax',
            type: 'textarea',
            placeholder: 'Forma, simetria, movimentos respiratórios...',
          },
          {
            name: 'palpacao_torax',
            label: 'Palpação do Tórax',
            type: 'textarea',
            placeholder: 'Fremito vocal, expansibilidade...',
          },
          {
            name: 'percussao_torax',
            label: 'Percussão do Tórax',
            type: 'textarea',
            placeholder: 'Som pulmonar, macicez, hiperressonância...',
          },
          {
            name: 'ausculta_pulmonar',
            label: 'Ausculta Pulmonar',
            type: 'textarea',
            placeholder: 'Murmúrio vesicular, ruídos adventícios...',
          },
        ],
      },
      {
        title: 'Diagnóstico',
        icon: 'FileText',
        fields: [
          {
            name: 'diagnostico',
            label: 'Diagnóstico',
            type: 'textarea',
            placeholder: 'Descreva o diagnóstico...',
          },
        ],
      },
    ],
  },
  {
    especialidade: 'Gastroenterologia',
    sections: [
      {
        title: 'Anamnese',
        icon: 'FileText',
        fields: [
          ...camposComuns,
          {
            name: 'historia_doenca_atual',
            label: 'História da Doença Atual',
            type: 'textarea',
            placeholder: 'Descreva a evolução da doença...',
          },
          {
            name: 'sintomas_digestivos',
            label: 'Sintomas Digestivos',
            type: 'textarea',
            placeholder: 'Náusea, vômito, dor abdominal, alteração do hábito intestinal...',
          },
          {
            name: 'habito_intestinal',
            label: 'Hábito Intestinal',
            type: 'textarea',
            placeholder: 'Frequência, consistência, cor das fezes...',
          },
          {
            name: 'historia_alimentar',
            label: 'História Alimentar',
            type: 'textarea',
            placeholder: 'Dieta, intolerâncias, alergias alimentares...',
          },
        ],
      },
      {
        title: 'Exame Físico e Sinais Vitais',
        icon: 'Activity',
        fields: [
          {
            name: 'peso',
            label: 'Peso (kg)',
            type: 'text',
            placeholder: 'Ex: 70',
            gridCols: 1,
          },
          {
            name: 'altura',
            label: 'Altura (cm)',
            type: 'text',
            placeholder: 'Ex: 175',
            gridCols: 1,
          },
          ...sinaisVitaisComuns,
        ],
      },
      {
        title: 'Exame Abdominal',
        icon: 'Activity',
        fields: [
          {
            name: 'inspecao_abdomen',
            label: 'Inspeção do Abdómen',
            type: 'textarea',
            placeholder: 'Forma, cicatrizes, distensão...',
          },
          {
            name: 'ausculta_abdomen',
            label: 'Ausculta do Abdómen',
            type: 'textarea',
            placeholder: 'Ruídos hidroaéreos...',
          },
          {
            name: 'percussao_abdomen',
            label: 'Percussão do Abdómen',
            type: 'textarea',
            placeholder: 'Timpanismo, macicez...',
          },
          {
            name: 'palpacao_abdomen',
            label: 'Palpação do Abdómen',
            type: 'textarea',
            placeholder: 'Dor, massas, organomegalias...',
          },
        ],
      },
      {
        title: 'Diagnóstico',
        icon: 'FileText',
        fields: [
          {
            name: 'diagnostico',
            label: 'Diagnóstico',
            type: 'textarea',
            placeholder: 'Descreva o diagnóstico...',
          },
        ],
      },
    ],
  },
  {
    especialidade: 'Endocrinologia',
    sections: [
      {
        title: 'Anamnese',
        icon: 'FileText',
        fields: [
          ...camposComuns,
          {
            name: 'historia_doenca_atual',
            label: 'História da Doença Atual',
            type: 'textarea',
            placeholder: 'Descreva a evolução da doença...',
          },
          {
            name: 'sintomas_endocrinos',
            label: 'Sintomas Endocrinos',
            type: 'textarea',
            placeholder: 'Polifagia, polidipsia, poliúria, alterações de peso...',
          },
          {
            name: 'historia_familiar_endocrina',
            label: 'História Familiar Endocrina',
            type: 'textarea',
            placeholder: 'Diabetes, doenças da tireoide na família...',
          },
        ],
      },
      {
        title: 'Exame Físico e Sinais Vitais',
        icon: 'Activity',
        fields: [
          {
            name: 'peso',
            label: 'Peso (kg)',
            type: 'text',
            placeholder: 'Ex: 70',
            gridCols: 1,
          },
          {
            name: 'altura',
            label: 'Altura (cm)',
            type: 'text',
            placeholder: 'Ex: 175',
            gridCols: 1,
          },
          ...sinaisVitaisComuns,
        ],
      },
      {
        title: 'Exame Endocrinológico',
        icon: 'Activity',
        fields: [
          {
            name: 'exame_tireoide',
            label: 'Exame da Tireoide',
            type: 'textarea',
            placeholder: 'Palpação, tamanho, consistência...',
          },
          {
            name: 'exame_pele',
            label: 'Exame da Pele',
            type: 'textarea',
            placeholder: 'Pigmentação, textura, cicatrização...',
          },
          {
            name: 'distribuicao_gorduras',
            label: 'Distribuição de Gorduras',
            type: 'textarea',
            placeholder: 'Padrão de distribuição de gordura...',
          },
          {
            name: 'sinais_vitais_especificos',
            label: 'Sinais Vitais Específicos',
            type: 'textarea',
            placeholder: 'Tremores, sudorese, alterações...',
          },
        ],
      },
      {
        title: 'Diagnóstico',
        icon: 'FileText',
        fields: [
          {
            name: 'diagnostico',
            label: 'Diagnóstico',
            type: 'textarea',
            placeholder: 'Descreva o diagnóstico...',
          },
        ],
      },
    ],
  },
  {
    especialidade: 'Nefrologia',
    sections: [
      {
        title: 'Anamnese',
        icon: 'FileText',
        fields: [
          ...camposComuns,
          {
            name: 'historia_doenca_atual',
            label: 'História da Doença Atual',
            type: 'textarea',
            placeholder: 'Descreva a evolução da doença...',
          },
          {
            name: 'sintomas_renais',
            label: 'Sintomas Renais',
            type: 'textarea',
            placeholder: 'Edema, alteração do volume urinário, hematúria...',
          },
          {
            name: 'historia_renal',
            label: 'História Renal',
            type: 'textarea',
            placeholder: 'Infecções urinárias, cálculos, doenças renais...',
          },
        ],
      },
      {
        title: 'Exame Físico e Sinais Vitais',
        icon: 'Activity',
        fields: [
          {
            name: 'peso',
            label: 'Peso (kg)',
            type: 'text',
            placeholder: 'Ex: 70',
            gridCols: 1,
          },
          {
            name: 'altura',
            label: 'Altura (cm)',
            type: 'text',
            placeholder: 'Ex: 175',
            gridCols: 1,
          },
          ...sinaisVitaisComuns,
        ],
      },
      {
        title: 'Exame Nefrológico',
        icon: 'Activity',
        fields: [
          {
            name: 'edema',
            label: 'Edema',
            type: 'select',
            options: [
              { value: 'ausente', label: 'Ausente' },
              { value: 'leve', label: 'Leve' },
              { value: 'moderado', label: 'Moderado' },
              { value: 'grave', label: 'Grave' },
            ],
            gridCols: 1,
          },
          {
            name: 'localizacao_edema',
            label: 'Localização do Edema',
            type: 'textarea',
            placeholder: 'Pernas, face, generalizado...',
          },
          {
            name: 'exame_abdomen',
            label: 'Exame do Abdómen',
            type: 'textarea',
            placeholder: 'Palpação de rins, bexiga...',
          },
          {
            name: 'exame_urinario',
            label: 'Exame Urinário',
            type: 'textarea',
            placeholder: 'Cor, aspecto, sedimento...',
          },
        ],
      },
      {
        title: 'Diagnóstico',
        icon: 'FileText',
        fields: [
          {
            name: 'diagnostico',
            label: 'Diagnóstico',
            type: 'textarea',
            placeholder: 'Descreva o diagnóstico...',
          },
        ],
      },
    ],
  },
  {
    especialidade: 'Hematologia',
    sections: [
      {
        title: 'Anamnese',
        icon: 'FileText',
        fields: [
          ...camposComuns,
          {
            name: 'historia_doenca_atual',
            label: 'História da Doença Atual',
            type: 'textarea',
            placeholder: 'Descreva a evolução da doença...',
          },
          {
            name: 'sintomas_hematologicos',
            label: 'Sintomas Hematológicos',
            type: 'textarea',
            placeholder: 'Fadiga, palidez, sangramentos, febre...',
          },
          {
            name: 'historia_familiar_hematologica',
            label: 'História Familiar Hematológica',
            type: 'textarea',
            placeholder: 'Anemias, distúrbios hemorrágicos na família...',
          },
        ],
      },
      {
        title: 'Exame Físico e Sinais Vitais',
        icon: 'Activity',
        fields: [
          {
            name: 'peso',
            label: 'Peso (kg)',
            type: 'text',
            placeholder: 'Ex: 70',
            gridCols: 1,
          },
          {
            name: 'altura',
            label: 'Altura (cm)',
            type: 'text',
            placeholder: 'Ex: 175',
            gridCols: 1,
          },
          ...sinaisVitaisComuns,
        ],
      },
      {
        title: 'Exame Hematológico',
        icon: 'Activity',
        fields: [
          {
            name: 'exame_palidez',
            label: 'Palidez',
            type: 'select',
            options: [
              { value: 'ausente', label: 'Ausente' },
              { value: 'leve', label: 'Leve' },
              { value: 'moderada', label: 'Moderada' },
              { value: 'grave', label: 'Grave' },
            ],
            gridCols: 1,
          },
          {
            name: 'exame_linfonodos',
            label: 'Exame de Linfonodos',
            type: 'textarea',
            placeholder: 'Linfonodos palpáveis, localização...',
          },
          {
            name: 'exame_hepatosplenomegalia',
            label: 'Hepatosplenomegalia',
            type: 'textarea',
            placeholder: 'Aumento de fígado e/ou baço...',
          },
          {
            name: 'sinais_sangramento',
            label: 'Sinais de Sangramento',
            type: 'textarea',
            placeholder: 'Equimoses, petéquias, sangramentos...',
          },
        ],
      },
      {
        title: 'Diagnóstico',
        icon: 'FileText',
        fields: [
          {
            name: 'diagnostico',
            label: 'Diagnóstico',
            type: 'textarea',
            placeholder: 'Descreva o diagnóstico...',
          },
        ],
      },
    ],
  },
  {
    especialidade: 'Reumatologia',
    sections: [
      {
        title: 'Anamnese',
        icon: 'FileText',
        fields: [
          ...camposComuns,
          {
            name: 'historia_doenca_atual',
            label: 'História da Doença Atual',
            type: 'textarea',
            placeholder: 'Descreva a evolução da doença...',
          },
          {
            name: 'sintomas_reumaticos',
            label: 'Sintomas Reumáticos',
            type: 'textarea',
            placeholder: 'Dor articular, rigidez matinal, inchaço...',
          },
          {
            name: 'historia_familiar_reumatica',
            label: 'História Familiar Reumática',
            type: 'textarea',
            placeholder: 'Doenças reumáticas na família...',
          },
        ],
      },
      {
        title: 'Exame Físico e Sinais Vitais',
        icon: 'Activity',
        fields: [
          {
            name: 'peso',
            label: 'Peso (kg)',
            type: 'text',
            placeholder: 'Ex: 70',
            gridCols: 1,
          },
          {
            name: 'altura',
            label: 'Altura (cm)',
            type: 'text',
            placeholder: 'Ex: 175',
            gridCols: 1,
          },
          ...sinaisVitaisComuns,
        ],
      },
      {
        title: 'Exame Reumatológico',
        icon: 'Bone',
        fields: [
          {
            name: 'articulacoes_afetadas',
            label: 'Articulações Afetadas',
            type: 'textarea',
            placeholder: 'Liste as articulações com alterações...',
            required: true,
          },
          {
            name: 'dor_articular',
            label: 'Dor Articular',
            type: 'select',
            options: [
              { value: 'ausente', label: 'Ausente' },
              { value: 'leve', label: 'Leve' },
              { value: 'moderada', label: 'Moderada' },
              { value: 'grave', label: 'Grave' },
            ],
            gridCols: 1,
          },
          {
            name: 'edema_articular',
            label: 'Edema Articular',
            type: 'select',
            options: [
              { value: 'ausente', label: 'Ausente' },
              { value: 'presente', label: 'Presente' },
            ],
            gridCols: 1,
          },
          {
            name: 'rigidez_matinal',
            label: 'Rigidez Matinal',
            type: 'text',
            placeholder: 'Ex: 30 minutos',
            gridCols: 1,
          },
          {
            name: 'limitacao_movimento',
            label: 'Limitação de Movimento',
            type: 'textarea',
            placeholder: 'Articulações com limitação...',
          },
        ],
      },
      {
        title: 'Diagnóstico',
        icon: 'FileText',
        fields: [
          {
            name: 'diagnostico',
            label: 'Diagnóstico',
            type: 'textarea',
            placeholder: 'Descreva o diagnóstico...',
          },
        ],
      },
    ],
  },
  // Configuração padrão para especialidades não especificadas
  {
    especialidade: 'default',
    sections: [
      {
        title: 'Anamnese',
        icon: 'FileText',
        fields: [
          ...camposComuns,
          {
            name: 'historia_doenca_atual',
            label: 'História da Doença Atual',
            type: 'textarea',
            placeholder: 'Descreva a evolução da doença...',
          },
          {
            name: 'historia_patologica_pregressa',
            label: 'História Patológica Pregressa',
            type: 'textarea',
            placeholder: 'Doenças anteriores, cirurgias, alergias...',
          },
        ],
      },
      {
        title: 'Exame Físico e Sinais Vitais',
        icon: 'Activity',
        fields: [
          {
            name: 'peso',
            label: 'Peso (kg)',
            type: 'text',
            placeholder: 'Ex: 70',
            gridCols: 1,
          },
          {
            name: 'altura',
            label: 'Altura (cm)',
            type: 'text',
            placeholder: 'Ex: 170',
            gridCols: 1,
          },
          ...sinaisVitaisComuns,
          {
            name: 'frequencia_respiratoria',
            label: 'FR (rpm)',
            type: 'text',
            placeholder: 'Ex: 18',
            gridCols: 1,
          },
        ],
      },
      {
        title: 'Diagnóstico',
        icon: 'FileText',
        fields: [
          {
            name: 'diagnostico',
            label: 'Diagnóstico',
            type: 'textarea',
            placeholder: 'Descreva o diagnóstico...',
          },
        ],
      },
    ],
  },
]

/**
 * Obtém a configuração de campos de anamnese para uma especialidade
 */
export function getAnamneseConfig(especialidade: string | undefined | null): AnamneseConfig {
  if (!especialidade) {
    return anamneseConfigs.find(c => c.especialidade === 'default') || anamneseConfigs[anamneseConfigs.length - 1]
  }

  // Buscar configuração exata
  const config = anamneseConfigs.find(
    c => c.especialidade.toLowerCase() === especialidade.toLowerCase()
  )

  if (config) {
    return config
  }

  // Buscar por correspondência parcial (ex: "Ortopedia" encontra "Ortopedia e Traumatologia")
  const partialMatch = anamneseConfigs.find(
    c => especialidade.toLowerCase().includes(c.especialidade.toLowerCase()) ||
         c.especialidade.toLowerCase().includes(especialidade.toLowerCase())
  )

  return partialMatch || anamneseConfigs.find(c => c.especialidade === 'default') || anamneseConfigs[anamneseConfigs.length - 1]
}

