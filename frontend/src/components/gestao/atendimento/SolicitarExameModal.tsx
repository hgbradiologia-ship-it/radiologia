'use client'

import { useState, useEffect } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { FlaskConical, X, Loader2, AlertCircle, Search, Clock, CheckCircle, ChevronDown, ChevronUp, Edit, Trash2 } from 'lucide-react'
import { toast } from '@/components/ui/Toast'
import Select from '@/components/ui/Select'
import { API_URL } from '@/config/api'
import { formatDate } from '@/utils'

interface Consulta {
  id: number
  paciente_id: number
  medico_id: number
  paciente?: {
    id: number
    nome: string
    nif: string
  }
  medico?: {
    id: number
    nome: string
  }
}

interface SolicitarExameModalProps {
  consulta: Consulta
  onClose: () => void
  onSuccess: () => void
  inline?: boolean
  readOnly?: boolean // Modo apenas visualização
}

export default function SolicitarExameModal({ consulta, onClose, onSuccess, inline = false, readOnly = false }: SolicitarExameModalProps) {
  // Se a consulta está realizada, modo apenas visualização
  const isReadOnly = readOnly || consulta?.status === 'realizada'
  const { token, user } = useAuth()
  const [exames, setExames] = useState<any[]>([])
  const [examesFiltrados, setExamesFiltrados] = useState<any[]>([])
  const [searchTerm, setSearchTerm] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [examesSelecionados, setExamesSelecionados] = useState<number[]>([])
  const [historicoSolicitacoes, setHistoricoSolicitacoes] = useState<any[]>([])
  const [loadingHistorico, setLoadingHistorico] = useState(true)
  const [historicoAberto, setHistoricoAberto] = useState(false)
  const [formData, setFormData] = useState({
    observacoes: '',
    urgente: false,
  })

  useEffect(() => {
    fetchExames()
    fetchHistorico()
  }, [consulta.id])

  useEffect(() => {
    // Só mostrar exames quando houver busca
    if (searchTerm.trim() === '') {
      setExamesFiltrados([])
    } else {
      const termo = searchTerm.toLowerCase()
      const filtrados = exames.filter(
        (exame) =>
          exame.nome.toLowerCase().includes(termo) ||
          exame.codigo?.toLowerCase().includes(termo) ||
          exame.descricao?.toLowerCase().includes(termo)
      )
      setExamesFiltrados(filtrados)
    }
  }, [searchTerm, exames])

  const fetchExames = async () => {
    try {
      setLoading(true)
      const response = await fetch(`${API_URL}/exames`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (response.ok) {
        const data = await response.json()
        const examesAtivos = (data.data || data || []).filter(
          (e: any) => e.ativo && e.tipo === 'laboratorio'
        )
        setExames(examesAtivos)
        setExamesFiltrados(examesAtivos)
      } else {
        toast.error('Erro ao carregar exames')
      }
    } catch (error) {
      toast.error('Erro ao carregar exames')
    } finally {
      setLoading(false)
    }
  }

  const fetchHistorico = async () => {
    try {
      setLoadingHistorico(true)
      
      // Detectar se é atendimento ou consulta
      const isAtendimento = consulta?.data_atendimento || consulta?.tipo_atendimento
      
      // Construir URL com o parâmetro correto
      const param = isAtendimento ? 'atendimento_id' : 'consulta_id'
      const url = `${API_URL}/laboratorio?${param}=${consulta.id}`
      
      const response = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` },
      })
      
      if (response.ok) {
        const data = await response.json()
        const solicitacoes = data.data || data || []
        
        // Filtrar novamente no frontend para garantir isolamento
        const solicitacoesFiltradas = solicitacoes.filter((s: any) => {
          if (isAtendimento) {
            return s.atendimento_id === consulta.id && !s.consulta_id
          } else {
            return s.consulta_id === consulta.id && !s.atendimento_id
          }
        })
        
        setHistoricoSolicitacoes(solicitacoesFiltradas)
      }
    } catch (error) {
      // Erro ao buscar histórico (silencioso)
    } finally {
      setLoadingHistorico(false)
    }
  }

  const handleToggleExame = (exameId: number) => {
    setExamesSelecionados((prev) => {
      if (prev.includes(exameId)) {
        return prev.filter((id) => id !== exameId)
      } else {
        return [...prev, exameId]
      }
    })
  }

  const handleDeleteExame = async (id: number) => {
    try {
      const response = await fetch(`${API_URL}/laboratorio/${id}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      })

      if (response.ok) {
        toast.success('Exame excluído com sucesso!')
        await fetchHistorico()
        onSuccess()
      } else {
        const errorData = await response.json()
        toast.error(errorData.message || 'Erro ao excluir exame')
      }
    } catch (error) {
      toast.error('Erro ao excluir exame')
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (examesSelecionados.length === 0) {
      toast.error('Selecione pelo menos um exame')
      return
    }

    // Verificar se consulta.id existe
    if (!consulta?.id) {
      toast.error('Erro: ID da consulta não encontrado')
      return
    }

    setSaving(true)

    try {
      // Detectar se é atendimento (tem data_atendimento) ou consulta
      const isAtendimento = consulta?.data_atendimento || consulta?.tipo_atendimento
      
      // Se houver múltiplos exames, usar formato bulk
      if (examesSelecionados.length > 1) {
        const bulkData: any = {
          paciente_id: consulta.paciente_id || consulta.paciente?.id,
          medico_solicitante_id: consulta.medico_id || consulta.medico?.id,
          data_solicitacao: new Date().toISOString().split('T')[0],
          data_prevista_realizacao: null,
          observacoes: formData.observacoes,
          urgente: formData.urgente,
          exames: examesSelecionados, // Array de IDs dos exames
        }
        
        // Adicionar consulta_id ou atendimento_id conforme o caso
        if (isAtendimento) {
          bulkData.atendimento_id = consulta.id
        } else {
          bulkData.consulta_id = consulta.id
        }

        const response = await fetch(`${API_URL}/laboratorio`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(bulkData),
        })

        if (response.ok) {
          const result = await response.json()
          toast.success(`${examesSelecionados.length} exame(s) solicitado(s) em massa com sucesso!`)
          // Atualizar histórico após sucesso
          await fetchHistorico()
          onSuccess()
          onClose()
        } else {
          const errorData = await response.json()
          toast.error(errorData.message || 'Erro ao solicitar exames em massa')
        }
      } else {
        // Se for apenas um exame, usar formato normal
        const solicitacao: any = {
          paciente_id: consulta.paciente_id || consulta.paciente?.id,
          exame_id: examesSelecionados[0],
          medico_solicitante_id: consulta.medico_id || consulta.medico?.id,
          data_solicitacao: new Date().toISOString().split('T')[0],
          data_prevista_realizacao: null,
          observacoes: formData.observacoes,
          urgente: formData.urgente,
          status: 'solicitado',
        }
        
        // Adicionar consulta_id ou atendimento_id conforme o caso
        if (isAtendimento) {
          solicitacao.atendimento_id = consulta.id
        } else {
          solicitacao.consulta_id = consulta.id
        }

        const response = await fetch(`${API_URL}/laboratorio`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(solicitacao),
        })

        if (response.ok) {
          toast.success('Exame solicitado com sucesso!')
          
          // Registrar histórico se for atendimento
          if (isAtendimento) {
            try {
              await fetch(`${API_URL}/atendimentos/${consulta.id}/acao`, {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify({
                  acao: 'exame_solicitado',
                  descricao: 'Exame solicitado',
                  dados: { exame_id: examesSelecionados[0] },
                }),
              })
            } catch (error) {
              // Erro ao registrar histórico (silencioso)
            }
          }
          
          // Atualizar histórico após sucesso
          await fetchHistorico()
          onSuccess()
          onClose()
        } else {
          const errorData = await response.json()
          toast.error(errorData.message || 'Erro ao solicitar exame')
        }
      }
    } catch (error) {
      toast.error('Erro ao solicitar exames')
    } finally {
      setSaving(false)
    }
  }

  const content = (
    <div className={`${inline ? 'w-full h-full' : 'bg-white rounded-lg max-w-2xl w-full max-h-[90vh] border-t-4 border-green-600'} overflow-y-auto`}>
      {!inline && (
        <div className="p-6 border-b border-gray-200 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <FlaskConical className="w-6 h-6 text-blue-600" />
            <h2 className="text-xl font-bold text-gray-900">
              {isReadOnly ? 'Histórico de Exames Solicitados' : 'Solicitar Exames Laboratoriais'}
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      )}

      <form onSubmit={handleSubmit} className={`${inline ? 'p-4' : 'p-6'} space-y-4`}>

          {/* Histórico de Exames Solicitados - Colapsável */}
          {historicoSolicitacoes.length > 0 && (
            <div className="bg-gray-50 border border-gray-200 rounded-lg mb-4">
              <button
                type="button"
                onClick={() => setHistoricoAberto(!historicoAberto)}
                className="w-full flex items-center justify-between p-3 hover:bg-gray-100 transition-colors rounded-lg"
              >
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-gray-600" />
                  <h3 className="text-sm font-semibold text-gray-900">
                    Histórico ({historicoSolicitacoes.length})
                  </h3>
                </div>
                {historicoAberto ? (
                  <ChevronUp className="w-4 h-4 text-gray-600" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-gray-600" />
                )}
              </button>
              {historicoAberto && (
                <div className="px-3 pb-3">
                  {loadingHistorico ? (
                    <div className="flex items-center justify-center py-2">
                      <Loader2 className="w-4 h-4 animate-spin text-gray-400" />
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-48 overflow-y-auto">
                      {historicoSolicitacoes.map((solicitacao) => (
                        <div
                          key={solicitacao.id}
                          className="flex items-start justify-between bg-white border border-gray-200 rounded p-2 text-xs"
                        >
                          <div className="flex-1">
                            <div className="flex items-center gap-2">
                              <span className="font-medium text-gray-900">
                                {solicitacao.exame?.nome || 'Exame'}
                              </span>
                              {solicitacao.urgente && (
                                <span className="px-1.5 py-0.5 rounded text-xs font-medium bg-red-100 text-red-800 flex items-center gap-1">
                                  <AlertCircle className="w-2.5 h-2.5" />
                                  Urgente
                                </span>
                              )}
                            </div>
                            <div className="text-gray-500 mt-0.5">
                              {formatDate(solicitacao.data_solicitacao, 'dd/MM/yyyy')} •{' '}
                              <span className="capitalize">{solicitacao.status}</span>
                            </div>
                          </div>
                          <div className="ml-2 flex items-center gap-1">
                            {solicitacao.status === 'concluido' ? (
                              <CheckCircle className="w-4 h-4 text-green-600" />
                            ) : (
                              <Clock className="w-4 h-4 text-yellow-600" />
                            )}
                            {!isReadOnly && solicitacao.status !== 'concluido' && (user?.role === 'admin' || user?.role === 'admin_master') && (
                              <>
                                <button
                                  onClick={() => {
                                    // Editar exame - abrir modal de edição ou permitir editar observações/urgente
                                    toast.info('Funcionalidade de edição em desenvolvimento')
                                  }}
                                  className="p-1 text-blue-600 hover:bg-blue-50 rounded transition-colors"
                                  title="Editar"
                                >
                                  <Edit className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={() => {
                                    if (window.confirm('Tem certeza que deseja excluir este exame solicitado? Esta ação não pode ser desfeita.')) {
                                      handleDeleteExame(solicitacao.id)
                                    }
                                  }}
                                  className="p-1 text-red-600 hover:bg-red-50 rounded transition-colors"
                                  title="Excluir"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Busca e Seleção de Exames */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Exames *
            </label>
            {loading ? (
              <div className="flex items-center justify-center py-4">
                <Loader2 className="w-5 h-5 animate-spin text-gray-400" />
              </div>
            ) : (
              <>
                {/* Campo de Busca */}
                <div className="mb-3">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
                    <input
                      type="text"
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      placeholder="Buscar exame..."
                      className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm"
                    />
                  </div>
                </div>
                <div className="border border-gray-300 rounded-lg max-h-64 overflow-y-auto">
                  {examesFiltrados.length === 0 ? (
                    <div className="p-4 text-center text-gray-500 text-sm">
                      {searchTerm ? 'Nenhum exame encontrado' : 'Digite para buscar exames...'}
                    </div>
                  ) : (
                    <div className="divide-y divide-gray-200">
                      {examesFiltrados.map((exame) => {
                        const isSelected = examesSelecionados.includes(exame.id)
                        const jaSolicitado = historicoSolicitacoes.some(
                          (s) => s.exame_id === exame.id
                        )
                        return (
                          <div
                            key={exame.id}
                            className={`p-2 cursor-pointer transition-colors ${
                              isSelected
                                ? 'bg-blue-50 border-l-4 border-blue-600'
                                : jaSolicitado
                                ? 'bg-yellow-50 border-l-4 border-yellow-400'
                                : 'hover:bg-gray-50'
                            }`}
                            onClick={() => handleToggleExame(exame.id)}
                          >
                            <div className="flex items-center gap-2">
                              <input
                                type="checkbox"
                                checked={isSelected}
                                onChange={() => handleToggleExame(exame.id)}
                                className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                                onClick={(e) => e.stopPropagation()}
                              />
                              <div className="flex-1 min-w-0">
                                <span className="font-medium text-gray-900 text-sm">{exame.nome}</span>
                                {exame.codigo && (
                                  <span className="text-xs text-gray-500 ml-1">({exame.codigo})</span>
                                )}
                                {jaSolicitado && (
                                  <span className="text-xs text-yellow-700 font-medium ml-2">• Já solicitado</span>
                                )}
                              </div>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>
                {examesSelecionados.length > 0 && (
                  <div className="mt-2 text-xs text-gray-600">
                    {examesSelecionados.length} selecionado(s)
                  </div>
                )}
              </>
            )}
          </div>

          {/* Urgente e Observações - Simplificado */}
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="urgente"
                checked={formData.urgente}
                onChange={(e) => setFormData({ ...formData, urgente: e.target.checked })}
                className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
              />
              <label htmlFor="urgente" className="text-sm text-gray-700">
                Urgente
              </label>
            </div>
            <textarea
              value={formData.observacoes}
              onChange={(e) => setFormData({ ...formData, observacoes: e.target.value })}
              rows={2}
              placeholder="Observações (opcional)..."
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm"
            />
          </div>

        {/* Botões */}
        <div className="flex justify-end gap-2 pt-4 border-t border-gray-200">
          {!inline && (
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-colors text-sm"
            >
              Cancelar
            </button>
          )}
          <button
            type="submit"
            disabled={saving || examesSelecionados.length === 0}
            className="px-4 py-1.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 text-sm"
          >
            {saving ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Solicitando...
              </>
            ) : (
              <>
                <FlaskConical className="w-4 h-4" />
                Solicitar {examesSelecionados.length > 0 ? `(${examesSelecionados.length})` : ''}
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  )

  return (
    <>
      {inline ? content : (
        <div className="fixed inset-0 bg-gray-900/70 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          {content}
        </div>
      )}
    </>
  )
}

