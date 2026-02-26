'use client'

import { useState, useEffect, useRef } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { API_URL } from '@/config/api'
import { toast } from '@/components/ui/Toast'
import { Save, X, Pill, Loader2, Search, Plus, Trash2, Check } from 'lucide-react'

interface Medicamento {
  id: number
  nome: string
  principio_ativo?: string
  apresentacao?: string
  descricao?: string
}

interface ItemPrescricao {
  id: string
  medicamento?: Medicamento
  medicamento_nome?: string
  dosagem: string
  posologia: string
  dias: string
  instrucoes: string
}

interface PrescricaoFormProps {
  consulta: any
  onClose: () => void
  onSuccess: () => void
  inline?: boolean
  readOnly?: boolean // Modo apenas visualização
}

export default function PrescricaoForm({ consulta, onClose, onSuccess, inline = false, readOnly = false }: PrescricaoFormProps) {
  // Se a consulta está realizada, modo apenas visualização
  const isReadOnly = readOnly || consulta?.status === 'realizada'
  const { token } = useAuth()
  const [loading, setLoading] = useState(false)
  const [searching, setSearching] = useState(false)
  const [medicamentos, setMedicamentos] = useState<Medicamento[]>([])
  const [showSearchResults, setShowSearchResults] = useState(false)
  const [itensPrescricao, setItensPrescricao] = useState<ItemPrescricao[]>([])
  const [instrucoesGerais, setInstrucoesGerais] = useState('')
  const [formularioAtual, setFormularioAtual] = useState<ItemPrescricao>({
    id: '',
    medicamento_nome: '',
    dosagem: '',
    posologia: '',
    dias: '',
    instrucoes: '',
  })
  const searchRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    // Carregar prescrição existente se houver
    if (consulta?.prescricao && consulta.prescricao !== 'undefined' && consulta.prescricao !== 'null') {
      try {
        // Verificar se é uma string válida antes de fazer parse
        if (typeof consulta.prescricao !== 'string' || consulta.prescricao.trim() === '') {
          return
        }
        const parsed = JSON.parse(consulta.prescricao)
        if (Array.isArray(parsed)) {
          setItensPrescricao(parsed)
        } else if (parsed && typeof parsed === 'object') {
          // Formato antigo (texto simples)
          setItensPrescricao([{
            id: '1',
            medicamento_nome: '',
            dosagem: '',
            posologia: '',
            dias: '',
            instrucoes: typeof parsed === 'string' ? parsed : consulta.prescricao,
          }])
        }
      } catch (error) {
        console.error('Erro ao fazer parse da prescrição:', error)
        // Se não for JSON, tratar como texto simples
        setItensPrescricao([{
          id: '1',
          medicamento_nome: '',
          dosagem: '',
          posologia: '',
          dias: '',
          instrucoes: consulta.prescricao,
        }])
      }
    }
  }, [consulta])

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(event.target as Node)) {
        setShowSearchResults(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const buscarMedicamentos = async (termo: string) => {
    if (termo.length < 2) {
      setMedicamentos([])
      setShowSearchResults(false)
      return
    }

    setSearching(true)
    try {
      const response = await fetch(
        `${API_URL}/medicamentos?search=${encodeURIComponent(termo)}`,
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      )
      if (response.ok) {
        const data = await response.json()
        setMedicamentos(data.data || [])
        setShowSearchResults(true)
      }
    } catch (error) {
      console.error('Erro ao buscar medicamentos:', error)
    } finally {
      setSearching(false)
    }
  }

  const selecionarMedicamento = (medicamento: Medicamento) => {
    setFormularioAtual({
      id: '',
      medicamento,
      medicamento_nome: medicamento.nome,
      dosagem: '',
      posologia: '',
      dias: '',
      instrucoes: '',
    })
    setShowSearchResults(false)
    setMedicamentos([])
    // Focar no campo de dosagem
    setTimeout(() => {
      const dosagemInput = document.querySelector('input[placeholder*="500mg"]') as HTMLInputElement
      dosagemInput?.focus()
    }, 100)
  }


  const adicionarNaLista = () => {
    if (!formularioAtual.medicamento_nome?.trim()) {
      toast.error('Informe o nome do medicamento')
      return
    }

    // Usar o campo de instruções como prescrição completa se preenchido
    const prescricaoCompleta = formularioAtual.instrucoes || ''

    const novoItem: ItemPrescricao = {
      id: Date.now().toString(),
      medicamento: formularioAtual.medicamento,
      medicamento_nome: formularioAtual.medicamento_nome,
      dosagem: '',
      posologia: '',
      dias: '',
      instrucoes: prescricaoCompleta,
    }

    setItensPrescricao([...itensPrescricao, novoItem])
    
    // Limpar formulário e focar no campo de medicamento
    setFormularioAtual({
      id: '',
      medicamento_nome: '',
      dosagem: '',
      posologia: '',
      dias: '',
      instrucoes: '',
    })
    setMedicamentos([])
    setShowSearchResults(false)
    
    // Focar no campo de medicamento
    setTimeout(() => {
      const medicamentoInput = document.querySelector('input[placeholder*="medicamento"]') as HTMLInputElement
      medicamentoInput?.focus()
    }, 100)
    
    toast.success('Medicamento adicionado!')
  }

  const removerItem = (id: string) => {
    setItensPrescricao(itensPrescricao.filter(item => item.id !== id))
  }

  const formatarPrescricao = (): string => {
    return JSON.stringify(itensPrescricao)
  }

  const formatarPrescricaoTexto = (): string => {
    const itens = itensPrescricao
      .map((item, index) => {
        const partes = []
        if (item.medicamento_nome) partes.push(item.medicamento_nome)
        if (item.dosagem) partes.push(item.dosagem)
        if (item.posologia) partes.push(item.posologia)
        if (item.dias) partes.push(`por ${item.dias} dias`)
        if (item.instrucoes) partes.push(`- ${item.instrucoes}`)
        return `${index + 1}. ${partes.join(' - ')}`
      })
      .join('\n')
    
    if (instrucoesGerais.trim()) {
      return itens + (itens ? '\n\n' : '') + 'Instruções Gerais:\n' + instrucoesGerais.trim()
    }
    
    return itens
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (itensPrescricao.length === 0) {
      toast.error('Adicione pelo menos um medicamento ou instrução')
      return
    }

    setLoading(true)

    try {
      // Salvar como JSON para estrutura e também como texto formatado
      const prescricaoJson = formatarPrescricao()
      const prescricaoTexto = formatarPrescricaoTexto()

      // Detectar se é atendimento (tem data_atendimento) ou consulta
      const isAtendimento = consulta?.data_atendimento || consulta?.tipo_atendimento
      const endpoint = isAtendimento 
        ? `${API_URL}/atendimentos/${consulta.id}`
        : `${API_URL}/consultas/${consulta.id}`

      const prescricaoExistente = consulta?.prescricao && consulta.prescricao !== 'undefined' && consulta.prescricao !== 'null'
      const acao = prescricaoExistente ? 'prescricao_atualizada' : 'prescricao_criada'

      const response = await fetch(endpoint, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          prescricao: prescricaoTexto, // Salvar texto formatado para compatibilidade com PDF
          acao: acao,
        }),
      })

      if (response.ok) {
        toast.success('Prescrição salva com sucesso!')
        onSuccess()
      } else {
        const errorData = await response.json()
        toast.error(errorData.message || 'Erro ao salvar prescrição')
      }
    } catch (error) {
      console.error('Erro ao salvar prescrição:', error)
      toast.error('Erro ao salvar prescrição')
    } finally {
      setLoading(false)
    }
  }

  const content = (
    <div className={`${inline ? 'w-full h-full' : 'bg-white rounded-lg shadow-lg max-w-4xl w-full max-h-[90vh] border-t-4 border-green-600'} overflow-hidden flex flex-col`}>
      {!inline && (
        <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between z-10">
          <div className="flex items-center gap-3">
            <div className="bg-blue-100 rounded-lg p-2">
              <Pill className="w-5 h-5 text-blue-600" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-gray-900">
                {isReadOnly ? 'Prescrição Médica - Visualização' : 'Prescrição Médica'}
              </h2>
              <p className="text-sm text-gray-500">
                {consulta?.paciente?.nome} - {consulta?.tipo_consulta}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition-colors p-1"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      )}

      <div className={`flex-1 overflow-y-auto ${inline ? 'p-4' : 'p-6'}`}>
          {/* Formulário Simplificado */}
          {!isReadOnly && (
          <div className="mb-6 p-4 bg-gray-50 border border-gray-200 rounded-lg">
            <div className="space-y-3">
              {/* Medicamento */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Medicamento *
                </label>
                <div className="relative" ref={searchRef}>
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <input
                    type="text"
                    value={formularioAtual.medicamento_nome}
                    onChange={(e) => {
                      setFormularioAtual({ ...formularioAtual, medicamento_nome: e.target.value })
                      if (e.target.value.length >= 2) {
                        buscarMedicamentos(e.target.value)
                      } else {
                        setMedicamentos([])
                        setShowSearchResults(false)
                      }
                    }}
                    placeholder="Digite o nome do medicamento"
                    className="w-full pl-10 pr-4 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                  />
                  {searching && (
                    <Loader2 className="absolute right-3 top-1/2 transform -translate-y-1/2 w-4 h-4 animate-spin text-gray-400" />
                  )}
                  
                  {/* Resultados da Busca */}
                  {showSearchResults && medicamentos.length > 0 && (
                    <div className="absolute z-50 w-full mt-1 bg-white border border-gray-300 rounded-lg shadow-lg max-h-60 overflow-y-auto">
                      {medicamentos.map((medicamento) => (
                        <div
                          key={medicamento.id}
                          onClick={() => selecionarMedicamento(medicamento)}
                          className="p-3 hover:bg-blue-50 cursor-pointer border-b border-gray-100 last:border-b-0"
                        >
                          <div className="font-medium text-sm text-gray-900">{medicamento.nome}</div>
                          {medicamento.principio_ativo && (
                            <div className="text-xs text-gray-500 mt-0.5">
                              {medicamento.principio_ativo}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Prescrição - Campo único simplificado */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Prescrição *
                </label>
                <textarea
                  value={formularioAtual.instrucoes}
                  onChange={(e) => {
                    setFormularioAtual({
                      ...formularioAtual,
                      instrucoes: e.target.value,
                    })
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && e.ctrlKey) {
                      e.preventDefault()
                      adicionarNaLista()
                    }
                  }}
                  placeholder="Ex: 500mg - 1 comprimido de 8/8h por 7 dias. Tomar após as refeições"
                  rows={3}
                  className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none resize-none"
                />
                <p className="text-xs text-gray-500 mt-1">Dica: Pressione Ctrl+Enter para adicionar rapidamente</p>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setFormularioAtual({
                      id: '',
                      medicamento_nome: '',
                      dosagem: '',
                      posologia: '',
                      dias: '',
                      instrucoes: '',
                    })
                  }}
                  className="px-3 py-1.5 text-sm text-gray-600 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
                >
                  Limpar
                </button>
                <button
                  type="button"
                  onClick={adicionarNaLista}
                  disabled={!formularioAtual.medicamento_nome?.trim()}
                  className="px-4 py-1.5 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Plus className="w-4 h-4" />
                  Adicionar
                </button>
              </div>
            </div>
          </div>
          )}

          {/* Lista de Itens da Prescrição - Simplificada */}
          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-gray-900 mb-3">
              {isReadOnly ? 'Prescrição' : 'Medicamentos Prescritos'}
            </h3>
            {itensPrescricao.length === 0 ? (
              <div className="text-center py-6 text-gray-500 border border-gray-200 rounded-lg bg-gray-50">
                <Pill className="w-8 h-8 mx-auto mb-2 text-gray-300" />
                <p className="text-sm">Nenhum medicamento adicionado</p>
              </div>
            ) : (
              itensPrescricao.map((item, index) => (
                <div
                  key={item.id}
                  className="border border-gray-200 rounded-lg p-3 bg-white hover:bg-gray-50 transition-colors"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1">
                      <div className="flex items-start gap-2">
                        <span className="text-xs font-medium text-gray-500 bg-gray-100 px-1.5 py-0.5 rounded flex-shrink-0 mt-0.5">
                          {index + 1}
                        </span>
                        <div className="flex-1 min-w-0">
                          <p className="font-medium text-gray-900 text-sm">
                            {item.medicamento?.nome || item.medicamento_nome || 'Medicamento'}
                          </p>
                          <p className="text-sm text-gray-600 mt-1">
                            {[
                              item.dosagem,
                              item.posologia,
                              item.dias ? `${item.dias} dias` : '',
                              item.instrucoes
                            ].filter(Boolean).join(' • ')}
                          </p>
                        </div>
                      </div>
                    </div>
                    {!isReadOnly && (
                      <button
                        type="button"
                        onClick={() => removerItem(item.id)}
                        className="p-1 text-red-600 hover:text-red-700 hover:bg-red-50 rounded transition-colors flex-shrink-0"
                        title="Remover"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

      <div className="border-t border-gray-200 px-6 py-4 bg-gray-50">
        <div className="flex justify-end gap-3">
          {!inline && (
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-white transition-colors text-sm font-medium"
            >
              {isReadOnly ? 'Fechar' : 'Cancelar'}
            </button>
          )}
          {!isReadOnly && (
            <button
              type="submit"
              onClick={handleSubmit}
              disabled={loading || itensPrescricao.length === 0}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm font-medium flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Salvando...
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  Salvar Prescrição
                </>
              )}
            </button>
          )}
        </div>
      </div>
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
