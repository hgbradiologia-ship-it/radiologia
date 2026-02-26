'use client'

import { useState, useEffect } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { FlaskConical, X, Loader2, Search, Plus, User } from 'lucide-react'
import { API_URL } from '@/config/api'
import { toast } from '@/components/ui/Toast'
import Select from '@/components/ui/Select'

interface Paciente {
  id: number
  nome: string
  nif: string
  telefone?: string
}

interface SolicitarExameTriagemModalProps {
  onClose: () => void
  onSuccess: () => void
}

export default function SolicitarExameTriagemModal({ onClose, onSuccess }: SolicitarExameTriagemModalProps) {
  const { token, user } = useAuth()
  const [pacientes, setPacientes] = useState<Paciente[]>([])
  const [pacientesFiltrados, setPacientesFiltrados] = useState<Paciente[]>([])
  const [pacienteSelecionado, setPacienteSelecionado] = useState<Paciente | null>(null)
  const [searchPaciente, setSearchPaciente] = useState('')
  const [exames, setExames] = useState<any[]>([])
  const [examesFiltrados, setExamesFiltrados] = useState<any[]>([])
  const [searchTerm, setSearchTerm] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [examesSelecionados, setExamesSelecionados] = useState<number[]>([])
  const [formData, setFormData] = useState({
    urgente: false,
  })

  useEffect(() => {
    fetchPacientes()
    fetchExames()
  }, [])

  useEffect(() => {
    // Filtrar pacientes quando houver busca
    if (searchPaciente.trim() === '') {
      setPacientesFiltrados([])
    } else {
      const termo = searchPaciente.toLowerCase()
      const filtrados = pacientes.filter(
        (paciente) =>
          paciente.nome.toLowerCase().includes(termo) ||
          paciente.nif.toLowerCase().includes(termo) ||
          paciente.telefone?.toLowerCase().includes(termo)
      )
      setPacientesFiltrados(filtrados)
    }
  }, [searchPaciente, pacientes])

  useEffect(() => {
    // Filtrar exames quando houver busca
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

  const fetchPacientes = async () => {
    try {
      const response = await fetch(`${API_URL}/pacientes`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (response.ok) {
        const data = await response.json()
        setPacientes(data.data || data || [])
      }
    } catch (error) {
      // Silencioso
    }
  }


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
      } else {
        toast.error('Erro ao carregar exames')
      }
    } catch (error) {
      toast.error('Erro ao carregar exames')
    } finally {
      setLoading(false)
    }
  }

  const toggleExame = (exameId: number) => {
    setExamesSelecionados(prev => {
      if (prev.includes(exameId)) {
        return prev.filter(id => id !== exameId)
      } else {
        return [...prev, exameId]
      }
    })
  }

  const handleSelecionarPaciente = (paciente: Paciente) => {
    setPacienteSelecionado(paciente)
    setSearchPaciente('')
    setPacientesFiltrados([])
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!pacienteSelecionado) {
      toast.error('Selecione um paciente')
      return
    }

    if (examesSelecionados.length === 0) {
      toast.error('Selecione pelo menos um exame')
      return
    }

    setSaving(true)

    try {
      if (examesSelecionados.length > 1) {
        // Criar em massa
        const bulkData: any = {
          paciente_id: pacienteSelecionado.id,
          medico_solicitante_id: user?.medico_id || null,
          data_solicitacao: new Date().toISOString().split('T')[0],
          urgente: formData.urgente,
          exames: examesSelecionados,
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
          toast.success(`${examesSelecionados.length} exame(s) solicitado(s) com sucesso!`)
          onSuccess()
          onClose()
        } else {
          const errorData = await response.json()
          toast.error(errorData.message || 'Erro ao solicitar exames em massa')
        }
      } else {
        // Criar individual
        const solicitacao: any = {
          paciente_id: pacienteSelecionado.id,
          exame_id: examesSelecionados[0],
          medico_solicitante_id: user?.medico_id || null,
          data_solicitacao: new Date().toISOString().split('T')[0],
          urgente: formData.urgente,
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

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg max-w-xl w-full border-t-4 border-green-600 overflow-hidden">
        <div className="p-4 border-b border-gray-200 flex items-center justify-between">
          <h2 className="text-lg font-bold text-gray-900">
            Nova Solicitação
          </h2>
          <button
            onClick={onClose}
            className="p-1 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 space-y-3">
          {/* Pesquisa de Paciente */}
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">
              Paciente <span className="text-red-500">*</span>
            </label>
            {pacienteSelecionado ? (
              <div className="flex items-center justify-between p-2 bg-green-50 border border-green-200 rounded-lg">
                <div className="flex items-center gap-2">
                  <User className="w-4 h-4 text-green-600" />
                  <div>
                    <div className="text-sm font-medium text-gray-900">{pacienteSelecionado.nome}</div>
                    <div className="text-xs text-gray-500">NIF: {pacienteSelecionado.nif}</div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setPacienteSelecionado(null)
                    setSearchPaciente('')
                  }}
                  className="text-xs text-gray-500 hover:text-gray-700"
                >
                  Alterar
                </button>
              </div>
            ) : (
              <>
                <div className="relative">
                  <Search className="absolute left-2 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <input
                    type="text"
                    value={searchPaciente}
                    onChange={(e) => setSearchPaciente(e.target.value)}
                    placeholder="Nome, NIF ou telefone do paciente..."
                    className="w-full pl-8 pr-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
                  />
                </div>
                {/* Lista de Pacientes Filtrados */}
                {searchPaciente && pacientesFiltrados.length > 0 && (
                  <div className="mt-1 border border-gray-200 rounded-lg max-h-40 overflow-y-auto">
                    {pacientesFiltrados.map((paciente) => (
                      <div
                        key={paciente.id}
                        onClick={() => handleSelecionarPaciente(paciente)}
                        className="p-2 border-b border-gray-100 cursor-pointer hover:bg-gray-50 transition-colors text-sm"
                      >
                        <div className="font-medium text-gray-900">{paciente.nome}</div>
                        <div className="text-xs text-gray-500">NIF: {paciente.nif}</div>
                      </div>
                    ))}
                  </div>
                )}
                {searchPaciente && pacientesFiltrados.length === 0 && (
                  <div className="mt-1 p-2 text-xs text-gray-500 text-center border border-gray-200 rounded-lg">
                    Nenhum paciente encontrado
                  </div>
                )}
              </>
            )}
          </div>

          {/* Busca de Exames */}
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">
              Buscar Exames
            </label>
            <div className="relative">
              <Search className="absolute left-2 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Nome ou código do exame..."
                className="w-full pl-8 pr-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
              />
            </div>
          </div>

          {/* Lista de Exames */}
          {searchTerm && examesFiltrados.length > 0 && (
            <div className="border border-gray-200 rounded-lg max-h-48 overflow-y-auto">
              {examesFiltrados.map((exame) => (
                <div
                  key={exame.id}
                  onClick={() => toggleExame(exame.id)}
                  className={`p-2 border-b border-gray-100 cursor-pointer hover:bg-gray-50 transition-colors text-sm ${
                    examesSelecionados.includes(exame.id) ? 'bg-green-50' : ''
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-medium">{exame.nome}</span>
                    {examesSelecionados.includes(exame.id) && (
                      <span className="text-green-600 text-xs">✓</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Exames Selecionados - Compacto */}
          {examesSelecionados.length > 0 && (
            <div className="bg-green-50 border border-green-200 rounded-lg p-2">
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-medium text-green-900">
                  {examesSelecionados.length} selecionado(s)
                </span>
                <button
                  type="button"
                  onClick={() => setExamesSelecionados([])}
                  className="text-xs text-green-700 hover:text-green-900"
                >
                  Limpar
                </button>
              </div>
              <div className="text-xs text-gray-700 space-y-0.5">
                {examesSelecionados.slice(0, 3).map((exameId) => {
                  const exame = exames.find((e) => e.id === exameId)
                  return exame ? <div key={exameId}>• {exame.nome}</div> : null
                })}
                {examesSelecionados.length > 3 && (
                  <div className="text-gray-500">+ {examesSelecionados.length - 3} mais</div>
                )}
              </div>
            </div>
          )}

          {/* Urgente */}
          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="urgente"
              checked={formData.urgente}
              onChange={(e) => setFormData({ ...formData, urgente: e.target.checked })}
              className="w-4 h-4 text-green-600 border-gray-300 rounded focus:ring-green-500"
            />
            <label htmlFor="urgente" className="text-sm text-gray-700">
              Urgente
            </label>
          </div>

          {/* Botões */}
          <div className="flex justify-end gap-2 pt-3 border-t border-gray-200">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving || examesSelecionados.length === 0 || !pacienteSelecionado}
              className="px-3 py-1.5 text-sm bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center gap-2"
            >
              {saving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Salvando...
                </>
              ) : (
                <>
                  <Plus className="w-4 h-4" />
                  Solicitar
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

