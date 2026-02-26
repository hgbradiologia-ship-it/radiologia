'use client'

import { useState, useEffect } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { API_URL } from '@/config/api'
import { toast } from '@/components/ui/Toast'
import { Save, Loader2, Scissors, Plus, Trash2, Edit, X } from 'lucide-react'

interface Procedimento {
  id: string
  nome: string
  descricao: string
  data_hora: string
  profissional: string
  observacoes: string
}

interface ProcedimentosFormProps {
  consulta: any
  onClose: () => void
  onSuccess: () => void
  inline?: boolean
  readOnly?: boolean
}

export default function ProcedimentosForm({ consulta, onClose, onSuccess, inline = false, readOnly = false }: ProcedimentosFormProps) {
  const isReadOnly = readOnly || consulta?.status === 'finalizado' || consulta?.status === 'realizada'
  const { token, user } = useAuth()
  const [loading, setLoading] = useState(false)
  const [procedimentos, setProcedimentos] = useState<Procedimento[]>([])
  const [procedimentoEditando, setProcedimentoEditando] = useState<string | null>(null)
  
  // Formulário único para inserção
  const [formData, setFormData] = useState<Omit<Procedimento, 'id'>>({
    nome: '',
    descricao: '',
    data_hora: new Date().toISOString().slice(0, 16),
    profissional: user?.name || '',
    observacoes: '',
  })

  useEffect(() => {
    if (consulta?.procedimentos && consulta.procedimentos !== 'undefined' && consulta.procedimentos !== 'null') {
      try {
        if (typeof consulta.procedimentos !== 'string' || consulta.procedimentos.trim() === '') {
          return
        }
        const parsed = JSON.parse(consulta.procedimentos)
        if (Array.isArray(parsed)) {
          setProcedimentos(parsed)
        }
      } catch (error) {
        console.error('Erro ao fazer parse dos procedimentos:', error)
      }
    }
  }, [consulta])

  const resetForm = () => {
    setFormData({
      nome: '',
      descricao: '',
      data_hora: new Date().toISOString().slice(0, 16),
      profissional: user?.name || '',
      observacoes: '',
    })
    setProcedimentoEditando(null)
  }

  const handleAdicionarProcedimento = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!formData.nome.trim() || !formData.descricao.trim()) {
      toast.error('Preencha pelo menos o nome e a descrição do procedimento')
      return
    }

    setLoading(true)

    try {
      let novosProcedimentos: Procedimento[]
      
      if (procedimentoEditando) {
        // Editar procedimento existente
        novosProcedimentos = procedimentos.map(p => 
          p.id === procedimentoEditando 
            ? { ...p, ...formData }
            : p
        )
      } else {
        // Adicionar novo procedimento
        const novoProcedimento: Procedimento = {
          id: Date.now().toString(),
          ...formData,
        }
        novosProcedimentos = [...procedimentos, novoProcedimento]
      }

      // Salvar no backend
      const isAtendimento = consulta?.data_atendimento || consulta?.tipo_atendimento
      const endpoint = isAtendimento 
        ? `${API_URL}/atendimentos/${consulta.id}`
        : `${API_URL}/consultas/${consulta.id}`

      const response = await fetch(endpoint, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          procedimentos: JSON.stringify(novosProcedimentos),
          acao: 'procedimentos_atualizados',
        }),
      })

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.message || 'Erro ao salvar procedimento')
      }

      setProcedimentos(novosProcedimentos)
      resetForm()
      toast.success(procedimentoEditando ? 'Procedimento atualizado com sucesso!' : 'Procedimento adicionado com sucesso!')
      setTimeout(() => onSuccess(), 300)
    } catch (err: any) {
      toast.error(err.message || 'Erro ao salvar procedimento')
    } finally {
      setLoading(false)
    }
  }

  const handleEditarProcedimento = (procedimento: Procedimento) => {
    setFormData({
      nome: procedimento.nome,
      descricao: procedimento.descricao,
      data_hora: procedimento.data_hora,
      profissional: procedimento.profissional,
      observacoes: procedimento.observacoes,
    })
    setProcedimentoEditando(procedimento.id)
  }

  const handleCancelarEdicao = () => {
    resetForm()
  }

  const handleRemoverProcedimento = async (id: string) => {
    if (!confirm('Tem certeza que deseja excluir este procedimento?')) {
      return
    }

    setLoading(true)

    try {
      const novosProcedimentos = procedimentos.filter(p => p.id !== id)

      const isAtendimento = consulta?.data_atendimento || consulta?.tipo_atendimento
      const endpoint = isAtendimento 
        ? `${API_URL}/atendimentos/${consulta.id}`
        : `${API_URL}/consultas/${consulta.id}`

      const response = await fetch(endpoint, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          procedimentos: JSON.stringify(novosProcedimentos),
          acao: 'procedimentos_atualizados',
        }),
      })

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.message || 'Erro ao excluir procedimento')
      }

      setProcedimentos(novosProcedimentos)
      toast.success('Procedimento excluído com sucesso!')
      setTimeout(() => onSuccess(), 300)
    } catch (err: any) {
      toast.error(err.message || 'Erro ao excluir procedimento')
    } finally {
      setLoading(false)
    }
  }

  const content = (
    <div className={`${inline ? 'w-full h-full flex flex-col' : 'bg-white rounded-lg shadow-lg max-w-4xl w-full max-h-[90vh] border-t-4 border-red-600'} overflow-hidden flex flex-col`}>
      {!inline && (
        <div className="border-b border-gray-200 px-6 py-4 flex justify-between items-center">
          <div>
            <h2 className="text-lg font-semibold text-gray-900">Procedimentos Realizados</h2>
            <p className="text-sm text-gray-500 mt-0.5">
              {consulta.paciente?.nome} - {consulta.tipo_atendimento || consulta.tipo_consulta}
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

      <div className="flex-1 overflow-y-auto p-6 space-y-6">
        {/* Formulário único para inserção/edição */}
                {!isReadOnly && (
          <form onSubmit={handleAdicionarProcedimento} className="bg-gray-50 rounded-lg p-4 space-y-4 border border-gray-200">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-semibold text-gray-700">
                {procedimentoEditando ? 'Editar Procedimento' : 'Novo Procedimento'}
              </h3>
              {procedimentoEditando && (
                  <button
                    type="button"
                  onClick={handleCancelarEdicao}
                  className="text-gray-500 hover:text-gray-700 transition-colors"
                  >
                  <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Nome do Procedimento *
                  </label>
                  <input
                    type="text"
                  value={formData.nome}
                  onChange={(e) => setFormData({ ...formData, nome: e.target.value })}
                    required
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-red-500 focus:border-red-500"
                    placeholder="Ex: Curativo, Sutura, Imobilização..."
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Data e Hora *
                  </label>
                  <input
                    type="datetime-local"
                  value={formData.data_hora}
                  onChange={(e) => setFormData({ ...formData, data_hora: e.target.value })}
                    required
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-red-500 focus:border-red-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Descrição do Procedimento *
                </label>
                <textarea
                value={formData.descricao}
                onChange={(e) => setFormData({ ...formData, descricao: e.target.value })}
                  required
                  rows={3}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-red-500 focus:border-red-500"
                  placeholder="Descreva detalhadamente o procedimento realizado..."
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Profissional Responsável
                  </label>
                  <input
                    type="text"
                  value={formData.profissional}
                  onChange={(e) => setFormData({ ...formData, profissional: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-red-500 focus:border-red-500"
                    placeholder="Nome do profissional que realizou"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Observações
                  </label>
                  <input
                    type="text"
                  value={formData.observacoes}
                  onChange={(e) => setFormData({ ...formData, observacoes: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-red-500 focus:border-red-500"
                    placeholder="Observações adicionais"
                  />
              </div>
        </div>

            <div className="flex justify-end gap-3 pt-2">
              {procedimentoEditando && (
                <button
                  type="button"
                  onClick={handleCancelarEdicao}
                  className="px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-colors"
                >
                  Cancelar
                </button>
              )}
              <button
                type="submit"
                disabled={loading}
                className="inline-flex items-center gap-2 px-6 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors disabled:bg-gray-400 disabled:cursor-not-allowed"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Salvando...
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    {procedimentoEditando ? 'Atualizar' : 'Adicionar'}
                  </>
                )}
              </button>
            </div>
          </form>
        )}

        {/* Lista de procedimentos cadastrados */}
        <div className="space-y-3">
          <h3 className="text-sm font-semibold text-gray-700 flex items-center gap-2">
            <Scissors className="w-4 h-4" />
            Procedimentos Cadastrados ({procedimentos.length})
          </h3>

          {procedimentos.length === 0 ? (
            <div className="text-center py-8 text-gray-500 bg-gray-50 rounded-lg border border-gray-200">
              <Scissors className="w-12 h-12 mx-auto mb-3 text-gray-400" />
              <p>Nenhum procedimento registrado</p>
              {!isReadOnly && (
                <p className="text-sm mt-1">Preencha o formulário acima para adicionar um procedimento</p>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {procedimentos.map((procedimento, index) => (
                <div key={procedimento.id} className="bg-white border border-gray-200 rounded-lg p-4 hover:shadow-md transition-shadow">
                  <div className="flex justify-between items-start mb-3">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <span className="text-xs font-medium text-gray-500 bg-gray-100 px-2 py-1 rounded">
                          #{index + 1}
                        </span>
                        <h4 className="text-base font-semibold text-gray-900">{procedimento.nome}</h4>
                      </div>
                      <p className="text-sm text-gray-600 mb-2">{procedimento.descricao}</p>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs text-gray-500">
                        <div>
                          <span className="font-medium">Data/Hora:</span> {new Date(procedimento.data_hora).toLocaleString('pt-PT')}
                        </div>
                        {procedimento.profissional && (
                          <div>
                            <span className="font-medium">Profissional:</span> {procedimento.profissional}
                          </div>
                        )}
                        {procedimento.observacoes && (
                          <div className="md:col-span-2">
                            <span className="font-medium">Observações:</span> {procedimento.observacoes}
                          </div>
                        )}
                      </div>
                    </div>
                    {!isReadOnly && (
                      <div className="flex gap-2 ml-4">
                        <button
                          type="button"
                          onClick={() => handleEditarProcedimento(procedimento)}
                          className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                          title="Editar"
                        >
                          <Edit className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoverProcedimento(procedimento.id)}
                          className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                          title="Excluir"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {!inline && !isReadOnly && (
        <div className="border-t border-gray-200 px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-colors"
          >
            Fechar
          </button>
        </div>
      )}

      {isReadOnly && (
        <div className="border-t border-gray-200 px-6 py-4">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-colors"
            >
              Fechar
            </button>
          </div>
        )}
    </div>
  )

  if (inline) {
    return content
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center p-4">
      {content}
    </div>
  )
}
