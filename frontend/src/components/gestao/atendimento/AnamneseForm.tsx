'use client'

import { useState, useEffect, useMemo } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { API_URL } from '@/config/api'
import { toast } from '@/components/ui/Toast'
import { Save, Loader, FileText, Heart, Activity, Thermometer, Eye, Baby, Bone, Brain, Stethoscope, Scissors, Radio, User } from 'lucide-react'
import { getAnamneseConfig, AnamneseField, AnamneseConfig } from '@/config/anamneseFields'

// Mapeamento de ícones
const iconMap: Record<string, any> = {
  FileText,
  Heart,
  Activity,
  Thermometer,
  Eye,
  Baby,
  Bone,
  Brain,
  Stethoscope,
  Scissors,
  Radio,
  User,
}

interface AnamneseFormProps {
  consulta: any
  onClose: () => void
  onSuccess: (consultaAtualizada?: any) => void
  inline?: boolean
  readOnly?: boolean // Modo apenas visualização
}

export default function AnamneseForm({ consulta, onClose, onSuccess, inline = false, readOnly = false }: AnamneseFormProps) {
  // Se a consulta está realizada, modo apenas visualização
  const isReadOnly = readOnly || consulta?.status === 'realizada'
  const { token } = useAuth()
  const [loading, setLoading] = useState(false)

  // Obter especialidade da consulta
  const especialidade = consulta?.medico?.especialidade || consulta?.especialidade || null
  
  // Obter configuração baseada na especialidade
  const config: AnamneseConfig = useMemo(() => {
    return getAnamneseConfig(especialidade)
  }, [especialidade])

  // Inicializar formData com todos os campos possíveis da configuração
  const initializeFormData = useMemo(() => {
    const initialData: Record<string, any> = {}
    
    config.sections.forEach(section => {
      section.fields.forEach(field => {
        initialData[field.name] = consulta?.[field.name] || ''
      })
    })
    
    return initialData
  }, [consulta, config])

  const [formData, setFormData] = useState<Record<string, any>>(initializeFormData)
  const [loadingHistorico, setLoadingHistorico] = useState(false)

  // Buscar dados históricos do paciente
  useEffect(() => {
    const buscarHistoricoPaciente = async () => {
      if (!consulta?.paciente_id || isReadOnly) return
      
      setLoadingHistorico(true)
      try {
        const response = await fetch(
          `${API_URL}/pacientes/${consulta.paciente_id}`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        )

        if (response.ok) {
          const paciente = await response.json()
          
          // Se o paciente tem histórico salvo e a consulta atual não tem esses dados,
          // pré-preencher com os dados do paciente
          if (paciente) {
            setFormData(prev => {
              const updated = { ...prev }
              
              // Campos históricos gerais que devem vir do paciente se não estiverem na consulta
              const camposHistoricosGerais = [
                'historia_patologica_pregressa',
                'historia_familiar',
                'historia_social',
                'alergias',
                'medicacoes_uso_continuo',
                'cirurgias_anteriores',
                'doencas_cronicas',
              ]
              
              // Campos históricos específicos por especialidade
              const camposHistoricosEspecificos = [
                // Ginecologia/Obstetrícia
                'menarca',
                'gestacoes',
                'partos',
                'abortos',
                'historia_gestacional',
                // Cardiologia
                'fatores_risco_cardiovascular',
                // Dermatologia
                'exposicao_solar',
                // Psiquiatria
                'historia_psiquiatrica',
                'uso_substancias',
                // Pneumologia
                'historia_tabagismo',
                'exposicao_ocupacional',
                // Gastroenterologia
                'historia_alimentar',
                // Nefrologia
                'historia_renal',
              ]
              
              const camposHistoricos = [...camposHistoricosGerais, ...camposHistoricosEspecificos]
              
              camposHistoricos.forEach(campo => {
                // Se a consulta não tem o campo preenchido mas o paciente tem, usar do paciente
                if (!updated[campo] && paciente[campo]) {
                  updated[campo] = paciente[campo]
                }
              })
              
              // Mapeamentos específicos entre campos da consulta e do paciente
              // Cardiologia: fatores_risco (consulta) <-> fatores_risco_cardiovascular (paciente)
              if (!updated['fatores_risco'] && paciente['fatores_risco_cardiovascular']) {
                updated['fatores_risco'] = paciente['fatores_risco_cardiovascular']
              }
              // Se a consulta tem fatores_risco mas o paciente não tem fatores_risco_cardiovascular,
              // também mapear na busca inversa
              if (updated['fatores_risco'] && !paciente['fatores_risco_cardiovascular']) {
                // Isso será salvo quando salvar a consulta
              }
              
              return updated
            })
          }
        }
      } catch (err) {
        // Silenciosamente falhar - não é crítico se não conseguir buscar histórico
        console.warn('Erro ao buscar histórico do paciente:', err)
      } finally {
        setLoadingHistorico(false)
      }
    }

    buscarHistoricoPaciente()
  }, [consulta?.paciente_id, token, isReadOnly])

  useEffect(() => {
    if (consulta) {
      console.log('Carregando dados da consulta no AnamneseForm:', {
        consulta_id: consulta.id,
        queixa_principal: consulta.queixa_principal,
        historia_doenca_atual: consulta.historia_doenca_atual,
        exame_fisico: consulta.exame_fisico,
        diagnostico: consulta.diagnostico,
        conduta: consulta.conduta,
        prescricao: consulta.prescricao,
      })
      
      setFormData(prev => {
        const newFormData: Record<string, any> = {}
        
        // Primeiro, incluir todos os campos comuns de anamnese
        const camposComunsAnamnese = [
          'queixa_principal', 'historia_doenca_atual', 'historia_patologica_pregressa',
          'historia_familiar', 'historia_social', 'exame_fisico',
          'pressao_arterial', 'frequencia_cardiaca', 'frequencia_respiratoria',
          'temperatura', 'peso', 'altura', 'diagnostico', 'conduta',
          'prescricao', 'exames_complementares', 'observacoes'
        ]
        
        camposComunsAnamnese.forEach(campo => {
          // Se o campo existe na consulta (mesmo que seja null), usar o valor da consulta
          // Se não existe, usar valor anterior ou string vazia
          if (campo in consulta) {
            const valor = consulta[campo]
            // Se o valor é null ou undefined, usar string vazia para exibição
            // Se tem valor, usar o valor
            newFormData[campo] = valor !== null && valor !== undefined ? valor : ''
          } else {
            newFormData[campo] = prev[campo] || ''
          }
        })
        
        // Depois, incluir campos da configuração específica da especialidade
        config.sections.forEach(section => {
          section.fields.forEach(field => {
            // Se o campo ainda não foi adicionado, adicionar agora
            if (!(field.name in newFormData)) {
              // Se o campo existe na consulta (mesmo que seja null), usar o valor da consulta
              // Se não existe, usar valor anterior ou string vazia
              if (field.name in consulta) {
                const valor = consulta[field.name]
                newFormData[field.name] = valor !== null && valor !== undefined ? valor : ''
              } else {
                newFormData[field.name] = prev[field.name] || ''
              }
            }
          })
        })
        
        return newFormData
      })
    }
  }, [consulta, config])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)

    try {
      // Detectar se é atendimento (tem data_atendimento) ou consulta
      const isAtendimento = consulta?.data_atendimento || consulta?.tipo_atendimento
      const endpoint = isAtendimento 
        ? `${API_URL}/atendimentos/${consulta.id}`
        : `${API_URL}/consultas/${consulta.id}`

      // Preparar dados para envio - converter strings vazias para null
      const dadosParaEnvio: Record<string, any> = {
        acao: 'anamnese_atualizada',
      }
      
      // Campos comuns que sempre devem ser incluídos, independentemente da especialidade
      const camposComunsAnamnese = [
        'queixa_principal', 'historia_doenca_atual', 'historia_patologica_pregressa',
        'historia_familiar', 'historia_social', 'exame_fisico',
        'pressao_arterial', 'frequencia_cardiaca', 'frequencia_respiratoria',
        'temperatura', 'peso', 'altura', 'diagnostico', 'conduta',
        'prescricao', 'exames_complementares', 'observacoes'
      ]
      
      // Primeiro, incluir TODOS os campos comuns de anamnese
      camposComunsAnamnese.forEach(campo => {
        const value = formData[campo]
        // Se for string vazia, null, undefined, ou apenas espaços, converter para null
        if (value === null || value === undefined || value === '' || (typeof value === 'string' && value.trim() === '')) {
          dadosParaEnvio[campo] = null
        } else if (typeof value === 'string' && value.toLowerCase() === 'null') {
          // Se alguém digitou "null" como string, também converter para null real
          dadosParaEnvio[campo] = null
        } else {
          dadosParaEnvio[campo] = value
        }
      })
      
      // Depois, incluir TODOS os campos da configuração específica da especialidade
      // Isso garante que campos específicos também sejam incluídos
      config.sections.forEach(section => {
        section.fields.forEach(field => {
          // Se o campo ainda não foi adicionado, adicionar agora
          if (!(field.name in dadosParaEnvio)) {
            const value = formData[field.name]
            // Se for string vazia, null, undefined, ou apenas espaços, converter para null
            if (value === null || value === undefined || value === '' || (typeof value === 'string' && value.trim() === '')) {
              dadosParaEnvio[field.name] = null
            } else if (typeof value === 'string' && value.toLowerCase() === 'null') {
              // Se alguém digitou "null" como string, também converter para null real
              dadosParaEnvio[field.name] = null
            } else {
              dadosParaEnvio[field.name] = value
            }
          }
        })
      })
      
      // Por fim, incluir outros campos que possam estar no formData mas não na configuração
      Object.keys(formData).forEach(key => {
        // Se o campo ainda não foi adicionado, adicionar agora
        if (!(key in dadosParaEnvio)) {
          const value = formData[key]
          if (value === null || value === undefined || value === '' || (typeof value === 'string' && value.trim() === '')) {
            dadosParaEnvio[key] = null
          } else {
            dadosParaEnvio[key] = value
          }
        }
      })

      // Log detalhado para debug - mostrar valores reais dos campos principais
      console.log('Enviando anamnese - Dados completos:', {
        consulta_id: consulta.id,
        total_campos: Object.keys(dadosParaEnvio).length,
        queixa_principal: dadosParaEnvio.queixa_principal ?? 'NULL',
        historia_doenca_atual: dadosParaEnvio.historia_doenca_atual ?? 'NULL',
        exame_fisico: dadosParaEnvio.exame_fisico ?? 'NULL',
        diagnostico: dadosParaEnvio.diagnostico ?? 'NULL',
        conduta: dadosParaEnvio.conduta ?? 'NULL',
        prescricao: dadosParaEnvio.prescricao ?? 'NULL',
        // Verificar tipos reais
        tipos: {
          queixa_principal: typeof dadosParaEnvio.queixa_principal,
          historia_doenca_atual: typeof dadosParaEnvio.historia_doenca_atual,
          exame_fisico: typeof dadosParaEnvio.exame_fisico,
          diagnostico: typeof dadosParaEnvio.diagnostico,
          conduta: typeof dadosParaEnvio.conduta,
        },
        // Verificar valores null explicitamente
        valores_null: {
          queixa_principal: dadosParaEnvio.queixa_principal === null,
          historia_doenca_atual: dadosParaEnvio.historia_doenca_atual === null,
          exame_fisico: dadosParaEnvio.exame_fisico === null,
          diagnostico: dadosParaEnvio.diagnostico === null,
          conduta: dadosParaEnvio.conduta === null,
        },
        formData_completo: formData, // Mostrar todos os dados do formulário
      })
      
      // Log do JSON que será enviado
      console.log('JSON que será enviado:', JSON.stringify(dadosParaEnvio))

      // Garantir que todos os campos de anamnese sejam enviados, mesmo que sejam null
      // JSON.stringify() por padrão não omite null, mas vamos garantir
      const bodyJson = JSON.stringify(dadosParaEnvio, (key, value) => {
        // Manter null como null (não converter para undefined)
        if (value === null) {
          return null
        }
        return value
      })
      
      console.log('Body JSON que será enviado:', bodyJson)
      
      const response = await fetch(endpoint, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: bodyJson,
      })

      if (!response.ok) {
        const data = await response.json()
        console.error('Erro ao salvar anamnese:', data)
        throw new Error(data.message || 'Erro ao salvar anamnese')
      }

      const responseData = await response.json()
      console.log('Anamnese salva com sucesso:', responseData)
      
      // Verificar se os dados foram realmente salvos
      if (responseData.data) {
        const consultaSalva = responseData.data
        
        // Função auxiliar para verificar se campo foi salvo
        // Um campo foi salvo se:
        // 1. Tem valor (string não vazia) OU
        // 2. É explicitamente null (foi definido como null no banco)
        const campoFoiSalvo = (valor: any) => {
          if (valor === null) return 'salvo (null)'
          if (valor === undefined) return 'não salvo (undefined)'
          if (typeof valor === 'string' && valor.trim() === '') return 'salvo (string vazia)'
          return `salvo (${valor.length} chars)`
        }
        
        console.log('Dados salvos na consulta:', {
          queixa_principal: campoFoiSalvo(consultaSalva.queixa_principal),
          historia_doenca_atual: campoFoiSalvo(consultaSalva.historia_doenca_atual),
          exame_fisico: campoFoiSalvo(consultaSalva.exame_fisico),
          diagnostico: campoFoiSalvo(consultaSalva.diagnostico),
          conduta: campoFoiSalvo(consultaSalva.conduta),
          prescricao: campoFoiSalvo(consultaSalva.prescricao),
          // Valores reais
          valores_reais: {
            queixa_principal: consultaSalva.queixa_principal,
            historia_doenca_atual: consultaSalva.historia_doenca_atual,
            exame_fisico: consultaSalva.exame_fisico,
            diagnostico: consultaSalva.diagnostico,
            conduta: consultaSalva.conduta,
            prescricao: consultaSalva.prescricao,
          },
        })
        
        // Atualizar formData com os dados retornados da API
        // Isso garante que quando o formulário for reaberto, os dados salvos sejam exibidos
        setFormData(prev => {
          const updatedFormData: Record<string, any> = { ...prev }
          
          // Atualizar todos os campos da configuração com os dados retornados
          config.sections.forEach(section => {
            section.fields.forEach(field => {
              const valorSalvo = consultaSalva[field.name]
              // Se o valor foi salvo (mesmo que seja null), usar o valor salvo
              // Se não foi salvo (undefined), manter o valor anterior
              if (valorSalvo !== undefined) {
                updatedFormData[field.name] = valorSalvo !== null ? valorSalvo : ''
              }
            })
          })
          
          // Também atualizar campos comuns que podem não estar na configuração
          const camposComunsAnamnese = [
            'queixa_principal', 'historia_doenca_atual', 'historia_patologica_pregressa',
            'historia_familiar', 'historia_social', 'exame_fisico',
            'pressao_arterial', 'frequencia_cardiaca', 'frequencia_respiratoria',
            'temperatura', 'peso', 'altura', 'diagnostico', 'conduta',
            'prescricao', 'exames_complementares', 'observacoes'
          ]
          
          camposComunsAnamnese.forEach(campo => {
            const valorSalvo = consultaSalva[campo]
            if (valorSalvo !== undefined) {
              updatedFormData[campo] = valorSalvo !== null ? valorSalvo : ''
            }
          })
          
          return updatedFormData
        })
      }
      
      toast.success('Anamnese salva com sucesso!')
      
      // Passar a consulta atualizada para o callback
      setTimeout(() => {
        if (responseData.data) {
          onSuccess(responseData.data)
        } else {
          onSuccess()
        }
      }, 500)
    } catch (err: any) {
      console.error('Erro ao salvar anamnese:', err)
      toast.error(err.message || 'Erro ao salvar anamnese')
    } finally {
      setLoading(false)
    }
  }

  // Renderizar um campo individual
  const renderField = (field: AnamneseField) => {
    const IconComponent = field.icon ? iconMap[field.icon] : FileText
    const value = formData[field.name] || ''
    const gridCols = field.gridCols || 1

    const commonProps = {
      value,
      onChange: (e: any) => !isReadOnly && setFormData({ ...formData, [field.name]: e.target.value }),
      disabled: isReadOnly,
      readOnly: isReadOnly,
      placeholder: field.placeholder,
      required: field.required && !isReadOnly,
      className: `w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-1 focus:ring-green-500 focus:border-green-500 outline-none text-sm ${isReadOnly ? 'bg-gray-50 cursor-not-allowed' : ''}`,
    }

    const label = (
      <label className="block text-sm font-medium text-gray-700 mb-1 flex items-center gap-1">
        {IconComponent && <IconComponent className="w-4 h-4 text-gray-500" />}
        {field.label}
        {field.required && <span className="text-red-500">*</span>}
      </label>
    )

    let fieldElement

    switch (field.type) {
      case 'textarea':
        fieldElement = (
          <textarea
            {...commonProps}
            rows={3}
            className={`${commonProps.className} resize-none`}
          />
        )
        break
      case 'select':
        fieldElement = (
          <select {...commonProps}>
            <option value="">Selecione...</option>
            {field.options?.map(opt => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        )
        break
      case 'number':
        fieldElement = (
          <input
            {...commonProps}
            type="number"
            step="any"
          />
        )
        break
      default:
        fieldElement = (
          <input
            {...commonProps}
            type="text"
          />
        )
    }

    // Se o campo tem gridCols, ele será renderizado dentro do grid
    // Não precisa retornar wrapper aqui, o grid já está no componente pai
    return (
      <div key={field.name} className={field.gridCols === 2 ? 'md:col-span-2' : field.gridCols === 3 ? 'md:col-span-3' : ''}>
        {label}
        {fieldElement}
      </div>
    )
  }

  const content = (
    <div className={`${inline ? 'w-full h-full' : 'bg-white rounded-lg shadow-lg max-w-4xl w-full max-h-[90vh] border-t-4 border-green-600'} overflow-y-auto`}>
      {/* Header */}
      {!inline && (
        <div className="border-b border-gray-200 px-6 py-4 flex justify-between items-center sticky top-0 bg-white z-10">
          <div>
            <h2 className="text-lg font-semibold text-gray-900">Ficha de Anamnese</h2>
            <p className="text-sm text-gray-500 mt-0.5">
              {consulta.paciente?.nome} - {consulta.tipo_consulta}
              {especialidade && (
                <span className="ml-2 px-2 py-0.5 bg-green-100 text-green-700 rounded text-xs">
                  {especialidade}
                </span>
              )}
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition-colors"
          >
            ×
          </button>
        </div>
      )}

      {/* Form */}
      <form onSubmit={handleSubmit} className={`${inline ? 'p-4' : 'p-6'} space-y-6`}>
        {config.sections.map((section, sectionIndex) => {
          const SectionIcon = section.icon ? iconMap[section.icon] : FileText
          
          // Agrupar campos: os que têm gridCols vão para o grid, os outros ficam fora
          const fieldsInGrid: AnamneseField[] = []
          const fieldsOutGrid: AnamneseField[] = []
          
          section.fields.forEach(field => {
            if (field.gridCols && field.gridCols >= 1) {
              fieldsInGrid.push(field)
            } else {
              fieldsOutGrid.push(field)
            }
          })

          return (
            <div key={sectionIndex} className="space-y-4">
              {/* Título da seção */}
              <div className="flex items-center gap-2 mb-3">
                {SectionIcon && <SectionIcon className="w-5 h-5 text-green-600" />}
                <h3 className="text-base font-semibold text-gray-900">{section.title}</h3>
              </div>

              {/* Campos fora do grid (textareas e campos sem gridCols) */}
              {fieldsOutGrid.map(field => renderField(field))}

              {/* Campos em grid */}
              {fieldsInGrid.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {fieldsInGrid.map(field => renderField(field))}
                </div>
              )}
            </div>
          )
        })}

        {/* Actions */}
        <div className="flex gap-2 justify-end pt-4 border-t border-gray-200">
          {!inline && (
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors text-sm font-medium"
            >
              {isReadOnly ? 'Fechar' : 'Cancelar'}
            </button>
          )}
          {!isReadOnly && (
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 transition-colors text-sm font-medium flex items-center gap-2"
            >
              {loading ? (
                <>
                  <Loader className="w-4 h-4 animate-spin" />
                  Salvando...
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  Salvar Anamnese
                </>
              )}
            </button>
          )}
        </div>
      </form>
    </div>
  )

  if (inline) {
    return content
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/70 backdrop-blur-sm">
      {content}
    </div>
  )
}

