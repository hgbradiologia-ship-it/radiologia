'use client'

import { useState, useEffect, useCallback } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { API_URL } from '@/config/api'
import { formatDate } from '@/utils'
import { toast } from '@/components/ui/Toast'
import { useRouter } from 'next/navigation'
import { 
  Plus, Search, Calendar, Clock, User, ClipboardCheck, Eye, 
  CheckCircle, XCircle, ClipboardList, Activity, 
  Heart, Thermometer, AlertTriangle, ArrowRight, Trash2, ChevronRight, Edit, FileText
} from 'lucide-react'
import Select from '@/components/ui/Select'
import ConfirmDialog from '@/components/ui/ConfirmDialog'

interface Triagem {
  id: number
  paciente_id: number
  usuario_id: number
  hospital_id: number
  data_triagem: string
  hora_triagem: string
  queixa_principal?: string
  pressao_arterial?: string
  frequencia_cardiaca?: string
  frequencia_respiratoria?: string
  temperatura?: string
  saturacao_oxigenio?: string
  nivel_prioridade: 'vermelho' | 'laranja' | 'amarelo' | 'verde' | 'azul'
  observacoes?: string
  status: 'em_andamento' | 'concluida'
  destino?: 'ambulatorio' | 'urgencia'
  atendimento_id?: number
  consulta_id?: number
  paciente?: {
    id: number
    nome: string
    nif: string
    email?: string
    telefone?: string
  }
  usuario?: {
    id: number
    name: string
    email?: string
  }
  hospital?: {
    id: number
    nome: string
  }
}

export default function TriagemMunicipal() {
  const { token, user } = useAuth()
  const router = useRouter()
  const [triagens, setTriagens] = useState<Triagem[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [filters, setFilters] = useState({
    data: '',
    nivel_prioridade: '',
  })
  const [pacientes, setPacientes] = useState<any[]>([])
  const [pacientesFiltrados, setPacientesFiltrados] = useState<any[]>([])
  const [buscaPaciente, setBuscaPaciente] = useState('')
  const [showModal, setShowModal] = useState(false)
  const [showConcluirModal, setShowConcluirModal] = useState(false)
  const [showEditarModal, setShowEditarModal] = useState(false)
  const [showVerModal, setShowVerModal] = useState(false)
  const [triagemSelecionada, setTriagemSelecionada] = useState<Triagem | null>(null)
  const [triagemEditando, setTriagemEditando] = useState<Triagem | null>(null)
  const [triagemVisualizando, setTriagemVisualizando] = useState<Triagem | null>(null)
  const [abaLista, setAbaLista] = useState<'em_andamento' | 'concluidas'>('em_andamento')
  const [deleteConfirm, setDeleteConfirm] = useState<{ isOpen: boolean; id: number | null }>({
    isOpen: false,
    id: null,
  })
  const [formData, setFormData] = useState({
    paciente_id: '',
    data_triagem: new Date().toISOString().split('T')[0],
    hora_triagem: new Date().toTimeString().slice(0, 5),
    queixa_principal: '',
    pressao_arterial: '',
    frequencia_cardiaca: '',
    frequencia_respiratoria: '',
    temperatura: '',
    saturacao_oxigenio: '',
    nivel_prioridade: 'verde' as const,
    observacoes: '',
  })
  const [formConcluir, setFormConcluir] = useState({
    destino: 'ambulatorio' as 'ambulatorio' | 'urgencia',
  })

  useEffect(() => {
    const fetchPacientes = async () => {
      try {
        const response = await fetch(`${API_URL}/pacientes?per_page=1000`, {
          headers: { Authorization: `Bearer ${token}` },
        })
        if (response.ok) {
          const data = await response.json()
          const pacientesList = Array.isArray(data) ? data : (data.data || [])
          setPacientes(pacientesList)
          setPacientesFiltrados(pacientesList)
        }
      } catch (error) {
        console.error('Erro ao buscar pacientes:', error)
      }
    }

    if (token) {
      fetchPacientes()
    }
  }, [token])

  useEffect(() => {
    if (buscaPaciente.trim() === '') {
      setPacientesFiltrados(pacientes)
    } else {
      const termo = buscaPaciente.toLowerCase()
      const filtrados = pacientes.filter(
        (paciente) =>
          paciente.nome?.toLowerCase().includes(termo) ||
          paciente.nif?.toLowerCase().includes(termo) ||
          paciente.email?.toLowerCase().includes(termo) ||
          paciente.telefone?.includes(termo)
      )
      setPacientesFiltrados(filtrados)
    }
  }, [buscaPaciente, pacientes])

  const fetchTriagens = useCallback(async () => {
    try {
      setLoading(true)
      const params = new URLSearchParams()
      if (searchTerm) params.append('search', searchTerm)
      if (filters.data) params.append('data', filters.data)
      if (filters.nivel_prioridade) params.append('nivel_prioridade', filters.nivel_prioridade)
      params.append('per_page', '1000')

      const response = await fetch(`${API_URL}/triagens?${params}`, {
        headers: { Authorization: `Bearer ${token}` },
      })

      if (response.ok) {
        const data = await response.json()
        const triagensList = Array.isArray(data) ? data : (data.data || [])
        setTriagens(triagensList)
      }
    } catch (error) {
      console.error('Erro ao buscar triagens:', error)
      toast.error('Erro ao buscar triagens')
    } finally {
      setLoading(false)
    }
  }, [token, searchTerm, filters])

  useEffect(() => {
    if (token) {
      fetchTriagens()
    }
  }, [token, fetchTriagens])

  const gerarPDFListagem = async () => {
    try {
      if (!token) {
        toast.error('Token de autenticação não encontrado')
        return
      }

      const apiUrl = API_URL || 'http://localhost:8001/api'
      const params = new URLSearchParams()
      
      // Aplicar filtros atuais
      if (abaLista === 'em_andamento') {
        params.append('status', 'em_andamento')
      } else if (abaLista === 'concluidas') {
        params.append('status', 'concluida')
      }
      
      if (filters.data) {
        params.append('data', filters.data)
      }
      
      if (filters.nivel_prioridade) {
        params.append('nivel_prioridade', filters.nivel_prioridade)
      }

      const url = `${apiUrl}/triagens/listagem/pdf?${params.toString()}`
      
      const response = await fetch(url, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      })
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ message: 'Erro ao gerar PDF' }))
        throw new Error(errorData.message || 'Erro ao gerar PDF')
      }

      const blob = await response.blob()
      const urlBlob = window.URL.createObjectURL(blob)
      window.open(urlBlob, '_blank')
      setTimeout(() => window.URL.revokeObjectURL(urlBlob), 1000)
      
      toast.success('PDF gerado com sucesso!')
    } catch (error: any) {
      console.error('Erro ao gerar PDF:', error)
      toast.error(error.message || 'Erro ao gerar PDF')
    }
  }

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!formData.paciente_id) {
      toast.error('Selecione um paciente')
      return
    }

    try {
      // Criar triagem apenas com paciente (dados mínimos)
      const response = await fetch(`${API_URL}/triagens`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          paciente_id: parseInt(formData.paciente_id),
          data_triagem: formData.data_triagem,
          hora_triagem: formData.hora_triagem,
          nivel_prioridade: 'verde', // Padrão inicial
        }),
      })

      if (response.ok) {
        const data = await response.json()
        toast.success('Triagem criada com sucesso!')
        setShowModal(false)
        setFormData({
          paciente_id: '',
          data_triagem: new Date().toISOString().split('T')[0],
          hora_triagem: new Date().toTimeString().slice(0, 5),
          queixa_principal: '',
          pressao_arterial: '',
          frequencia_cardiaca: '',
          frequencia_respiratoria: '',
          temperatura: '',
          saturacao_oxigenio: '',
          nivel_prioridade: 'verde',
          observacoes: '',
        })
        setBuscaPaciente('')
        fetchTriagens()
        
        // Abrir modal de edição para preencher dados
        if (data.data) {
          setTriagemEditando(data.data)
          setShowEditarModal(true)
        }
      } else {
        const errorData = await response.json()
        toast.error(errorData.message || 'Erro ao criar triagem')
      }
    } catch (error) {
      console.error('Erro ao criar triagem:', error)
      toast.error('Erro ao criar triagem')
    }
  }

  const handleUpdateTriagem = async () => {
    if (!triagemEditando) return

    try {
      const response = await fetch(`${API_URL}/triagens/${triagemEditando.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          queixa_principal: formData.queixa_principal || undefined,
          pressao_arterial: formData.pressao_arterial || undefined,
          frequencia_cardiaca: formData.frequencia_cardiaca || undefined,
          frequencia_respiratoria: formData.frequencia_respiratoria || undefined,
          temperatura: formData.temperatura || undefined,
          saturacao_oxigenio: formData.saturacao_oxigenio || undefined,
          nivel_prioridade: formData.nivel_prioridade,
          observacoes: formData.observacoes || undefined,
        }),
      })

      if (response.ok) {
        toast.success('Dados da triagem atualizados com sucesso!')
        setShowEditarModal(false)
        setTriagemEditando(null)
        setFormData({
          paciente_id: '',
          data_triagem: new Date().toISOString().split('T')[0],
          hora_triagem: new Date().toTimeString().slice(0, 5),
          queixa_principal: '',
          pressao_arterial: '',
          frequencia_cardiaca: '',
          frequencia_respiratoria: '',
          temperatura: '',
          saturacao_oxigenio: '',
          nivel_prioridade: 'verde',
          observacoes: '',
        })
        fetchTriagens()
      } else {
        const errorData = await response.json()
        toast.error(errorData.message || 'Erro ao atualizar triagem')
      }
    } catch (error) {
      console.error('Erro ao atualizar triagem:', error)
      toast.error('Erro ao atualizar triagem')
    }
  }

  const handleConcluir = async () => {
    if (!triagemSelecionada) return

    try {
      const response = await fetch(`${API_URL}/triagens/${triagemSelecionada.id}/concluir`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          destino: formConcluir.destino,
        }),
      })

      if (response.ok) {
        const data = await response.json()
        toast.success('Triagem concluída com sucesso!')
        setShowConcluirModal(false)
        setTriagemSelecionada(null)
        fetchTriagens()
        
        // Redirecionar conforme destino
        if (formConcluir.destino === 'ambulatorio' && data.atendimento_id) {
          router.push(`/gestao/atendimento`)
        } else if (formConcluir.destino === 'urgencia' && data.atendimento_id) {
          router.push(`/gestao/banco-urgencia`)
        }
      } else {
        const errorData = await response.json()
        toast.error(errorData.message || 'Erro ao concluir triagem')
      }
    } catch (error) {
      console.error('Erro ao concluir triagem:', error)
      toast.error('Erro ao concluir triagem')
    }
  }

  const handleDelete = async () => {
    if (!deleteConfirm.id) return

    try {
      const response = await fetch(`${API_URL}/triagens/${deleteConfirm.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      })

      if (response.ok) {
        toast.success('Triagem excluída com sucesso!')
        setDeleteConfirm({ isOpen: false, id: null })
        fetchTriagens()
      } else {
        toast.error('Erro ao excluir triagem')
      }
    } catch (error) {
      toast.error('Erro ao excluir triagem')
    }
  }

  const getPrioridadeBadge = (prioridade: string) => {
    const configs: { [key: string]: { label: string; bg: string; text: string } } = {
      vermelho: { label: 'Vermelho', bg: 'bg-red-100', text: 'text-red-800' },
      laranja: { label: 'Laranja', bg: 'bg-orange-100', text: 'text-orange-800' },
      amarelo: { label: 'Amarelo', bg: 'bg-yellow-100', text: 'text-yellow-800' },
      verde: { label: 'Verde', bg: 'bg-green-100', text: 'text-green-800' },
      azul: { label: 'Azul', bg: 'bg-blue-100', text: 'text-blue-800' },
    }
    const config = configs[prioridade] || { label: prioridade, bg: 'bg-gray-100', text: 'text-gray-800' }
    return (
      <span className={`px-2 py-1 rounded-full text-xs font-medium ${config.bg} ${config.text}`}>
        {config.label}
      </span>
    )
  }

  const getStatusBadge = (status: string) => {
    if (status === 'concluida') {
      return (
        <span className="px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800">
          Concluída
        </span>
      )
    }
    return (
      <span className="px-2 py-1 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800">
        Em Andamento
      </span>
    )
  }

  const stats = {
    total: triagens.length,
    em_andamento: triagens.filter(t => t.status === 'em_andamento').length,
    concluidas: triagens.filter(t => t.status === 'concluida').length,
  }

  const triagensFiltradas = triagens.filter((triagem) => {
    if (abaLista === 'em_andamento' && triagem.status !== 'em_andamento') return false
    if (abaLista === 'concluidas' && triagem.status !== 'concluida') return false
    
    if (filters.data && triagem.data_triagem !== filters.data) return false
    if (filters.nivel_prioridade && triagem.nivel_prioridade !== filters.nivel_prioridade) return false
    if (searchTerm) {
      const term = searchTerm.toLowerCase()
      return (
        triagem.paciente?.nome?.toLowerCase().includes(term) ||
        triagem.paciente?.nif?.toLowerCase().includes(term)
      )
    }
    return true
  })

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-3">
              <ClipboardCheck className="w-7 h-7 text-green-600" />
              Triagem
            </h1>
            <p className="text-sm text-gray-600 mt-1">
              Módulo de triagem para hospitais municipais
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={gerarPDFListagem}
              disabled={triagensFiltradas.length === 0}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg transition-colors ${
                triagensFiltradas.length === 0
                  ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                  : 'bg-red-600 text-white hover:bg-red-700'
              }`}
              title="Gerar PDF de listagem de triagens"
            >
              <FileText className="w-4 h-4" />
              PDF Listagem
            </button>
            <button
              onClick={() => setShowModal(true)}
              className="inline-flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
            >
              <Plus className="w-4 h-4" />
              Nova Triagem
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="border-b border-gray-200 mb-4">
          <div className="flex gap-2">
            <button
              onClick={() => setAbaLista('em_andamento')}
              className={`px-6 py-3 font-medium text-sm transition-colors border-b-2 ${
                abaLista === 'em_andamento'
                  ? 'text-green-600 border-green-600 bg-green-50'
                  : 'text-gray-600 border-transparent hover:text-gray-900 hover:border-gray-300'
              }`}
            >
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4" />
                Em Andamento ({stats.em_andamento})
              </div>
            </button>
            <button
              onClick={() => setAbaLista('concluidas')}
              className={`px-6 py-3 font-medium text-sm transition-colors border-b-2 ${
                abaLista === 'concluidas'
                  ? 'text-green-600 border-green-600 bg-green-50'
                  : 'text-gray-600 border-transparent hover:text-gray-900 hover:border-gray-300'
              }`}
            >
              <div className="flex items-center gap-2">
                <CheckCircle className="w-4 h-4" />
                Concluídas ({stats.concluidas})
              </div>
            </button>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-blue-50 rounded-lg p-4 border border-blue-200">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-blue-600 font-medium">Total</p>
                <p className="text-2xl font-bold text-blue-900">{stats.total}</p>
              </div>
              <ClipboardList className="w-8 h-8 text-blue-600" />
            </div>
          </div>
          <div className="bg-yellow-50 rounded-lg p-4 border border-yellow-200">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-yellow-600 font-medium">Em Andamento</p>
                <p className="text-2xl font-bold text-yellow-900">{stats.em_andamento}</p>
              </div>
              <Clock className="w-8 h-8 text-yellow-600" />
            </div>
          </div>
          <div className="bg-green-50 rounded-lg p-4 border border-green-200">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-green-600 font-medium">Concluídas</p>
                <p className="text-2xl font-bold text-green-900">{stats.concluidas}</p>
              </div>
              <CheckCircle className="w-8 h-8 text-green-600" />
            </div>
          </div>
        </div>
      </div>

      {/* Filtros */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder="Buscar por paciente ou NIF..."
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-green-500 focus:border-green-500"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          <Select
            value={filters.nivel_prioridade}
            onChange={(e) => setFilters({ ...filters, nivel_prioridade: e.target.value })}
            className="w-full"
          >
            <option value="">Todas as prioridades</option>
            <option value="vermelho">Vermelho</option>
            <option value="laranja">Laranja</option>
            <option value="amarelo">Amarelo</option>
            <option value="verde">Verde</option>
            <option value="azul">Azul</option>
          </Select>
          <input
            type="date"
            value={filters.data}
            onChange={(e) => setFilters({ ...filters, data: e.target.value })}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-green-500 focus:border-green-500"
          />
        </div>
      </div>

      {/* Lista de Triagens */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200">
        {loading ? (
          <div className="p-8 text-center">
            <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-green-600"></div>
            <p className="mt-2 text-gray-600">Carregando triagens...</p>
          </div>
        ) : triagensFiltradas.length === 0 ? (
          <div className="p-8 text-center text-gray-500">
            <ClipboardCheck className="w-12 h-12 mx-auto mb-4 text-gray-400" />
            <p>Nenhuma triagem encontrada</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    PACIENTE
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    DATA/HORA
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    PRIORIDADE
                  </th>
                  <th className="px-3 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    SINAIS VITAIS
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    STATUS
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    DESTINO
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    AÇÕES
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {triagensFiltradas.map((triagem) => (
                  <tr key={triagem.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm font-medium text-gray-900">
                        {triagem.paciente?.nome || 'N/A'}
                      </div>
                      <div className="text-sm text-gray-500">
                        NIF: {triagem.paciente?.nif || 'N/A'}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm text-gray-900">
                        {formatDate(triagem.data_triagem)}
                      </div>
                      <div className="text-sm text-gray-500">
                        {triagem.hora_triagem?.substring(0, 5) || ''}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      {getPrioridadeBadge(triagem.nivel_prioridade)}
                    </td>
                    <td className="px-3 py-4 whitespace-nowrap">
                      <button
                        onClick={(e) => {
                          e.stopPropagation()
                          const sinaisVitais = []
                          if (triagem.pressao_arterial) {
                            sinaisVitais.push(`PA: ${triagem.pressao_arterial}`)
                          }
                          if (triagem.temperatura) {
                            sinaisVitais.push(`Temp: ${triagem.temperatura}°C`)
                          }
                          if (triagem.frequencia_cardiaca) {
                            sinaisVitais.push(`FC: ${triagem.frequencia_cardiaca}`)
                          }
                          if (triagem.frequencia_respiratoria) {
                            sinaisVitais.push(`FR: ${triagem.frequencia_respiratoria}`)
                          }
                          if (triagem.saturacao_oxigenio) {
                            sinaisVitais.push(`SpO2: ${triagem.saturacao_oxigenio}%`)
                          }
                          
                          if (sinaisVitais.length > 0) {
                            const mensagem = `Sinais Vitais - ${triagem.paciente?.nome || 'Paciente'}\n${sinaisVitais.join('\n')}`
                            toast.info(mensagem, 6000)
                          } else {
                            toast.info('Nenhum sinal vital registrado para esta triagem')
                          }
                        }}
                        className="text-blue-600 hover:text-blue-800 text-xs font-medium flex items-center gap-1"
                        title="Ver sinais vitais"
                      >
                        <Eye className="w-3 h-3" />
                        Ver
                      </button>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      {getStatusBadge(triagem.status)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      {triagem.destino ? (
                        <span className="text-sm text-gray-900 capitalize">
                          {triagem.destino === 'ambulatorio' ? 'Ambulatório' : 'Urgência'}
                        </span>
                      ) : (
                        <span className="text-sm text-gray-400">-</span>
                      )}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                      <div className="flex items-center gap-2">
                        {triagem.status === 'em_andamento' && (
                          <>
                            <button
                              onClick={() => {
                                setTriagemEditando(triagem)
                                // Formatar data para YYYY-MM-DD se for string
                                const dataFormatada = typeof triagem.data_triagem === 'string' 
                                  ? triagem.data_triagem.split('T')[0]
                                  : triagem.data_triagem
                                setFormData({
                                  paciente_id: triagem.paciente_id?.toString() || '',
                                  data_triagem: dataFormatada || new Date().toISOString().split('T')[0],
                                  hora_triagem: triagem.hora_triagem?.substring(0, 5) || new Date().toTimeString().slice(0, 5),
                                  queixa_principal: triagem.queixa_principal || '',
                                  pressao_arterial: triagem.pressao_arterial || '',
                                  frequencia_cardiaca: triagem.frequencia_cardiaca || '',
                                  frequencia_respiratoria: triagem.frequencia_respiratoria || '',
                                  temperatura: triagem.temperatura || '',
                                  saturacao_oxigenio: triagem.saturacao_oxigenio || '',
                                  nivel_prioridade: triagem.nivel_prioridade || 'verde',
                                  observacoes: triagem.observacoes || '',
                                })
                                setShowEditarModal(true)
                              }}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                            >
                              <Edit className="w-4 h-4" />
                              Preencher Dados
                            </button>
                            <button
                              onClick={() => {
                                setTriagemSelecionada(triagem)
                                setShowConcluirModal(true)
                              }}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
                            >
                              <CheckCircle className="w-4 h-4" />
                              Concluir
                            </button>
                            <button
                              onClick={() => setDeleteConfirm({ isOpen: true, id: triagem.id })}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                              Excluir
                            </button>
                          </>
                        )}
                        {triagem.status === 'concluida' && (
                          <button
                            onClick={() => {
                              setTriagemVisualizando(triagem)
                              setShowVerModal(true)
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-colors"
                          >
                            <Eye className="w-4 h-4" />
                            Ver
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal de Nova Triagem */}
      {showModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-md">
            <div className="border-b border-gray-200 px-6 py-4 flex justify-between items-center">
              <h2 className="text-xl font-bold text-gray-900">Nova Triagem</h2>
              <button
                onClick={() => {
                  setShowModal(false)
                  setFormData({
                    paciente_id: '',
                    data_triagem: new Date().toISOString().split('T')[0],
                    hora_triagem: new Date().toTimeString().slice(0, 5),
                    queixa_principal: '',
                    pressao_arterial: '',
                    frequencia_cardiaca: '',
                    frequencia_respiratoria: '',
                    temperatura: '',
                    saturacao_oxigenio: '',
                    nivel_prioridade: 'verde',
                    observacoes: '',
                  })
                  setBuscaPaciente('')
                }}
                className="text-gray-400 hover:text-gray-600 transition-colors text-2xl"
              >
                ×
              </button>
            </div>
            <form onSubmit={handleCreate} className="p-6 space-y-4">
              {/* Campo principal: Paciente */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Paciente *
                </label>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <input
                    type="text"
                    placeholder="Digite nome, NIF ou telefone..."
                    className="w-full pl-10 pr-4 py-3 border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500 text-base"
                    value={buscaPaciente}
                    onChange={(e) => setBuscaPaciente(e.target.value)}
                    autoFocus
                  />
                </div>
                {buscaPaciente && (
                  <div className="mt-2 max-h-48 overflow-y-auto border border-gray-200 rounded-lg shadow-lg bg-white">
                    {pacientesFiltrados.length === 0 ? (
                      <div className="p-3 text-sm text-gray-500 text-center">
                        Nenhum paciente encontrado
                      </div>
                    ) : (
                      pacientesFiltrados.slice(0, 10).map((paciente) => (
                        <button
                          key={paciente.id}
                          type="button"
                          onClick={() => {
                            setFormData({ ...formData, paciente_id: paciente.id.toString() })
                            setBuscaPaciente(`${paciente.nome} - ${paciente.nif}`)
                          }}
                          className={`w-full text-left px-4 py-2 hover:bg-green-50 transition-colors ${
                            formData.paciente_id === paciente.id.toString() ? 'bg-green-100' : ''
                          }`}
                        >
                          <div className="font-medium text-gray-900">{paciente.nome}</div>
                          <div className="text-sm text-gray-500">
                            NIF: {paciente.nif}
                            {paciente.telefone && ` • Tel: ${paciente.telefone}`}
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>

              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <p className="text-sm text-blue-800">
                  <strong>Nota:</strong> Após criar a triagem, você poderá preencher a queixa principal e os sinais vitais.
                </p>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-gray-200">
                <button
                  type="button"
                  onClick={() => {
                    setShowModal(false)
                    setFormData({
                      paciente_id: '',
                      data_triagem: new Date().toISOString().split('T')[0],
                      hora_triagem: new Date().toTimeString().slice(0, 5),
                      queixa_principal: '',
                      pressao_arterial: '',
                      frequencia_cardiaca: '',
                      frequencia_respiratoria: '',
                      temperatura: '',
                      saturacao_oxigenio: '',
                      nivel_prioridade: 'verde',
                      observacoes: '',
                    })
                    setBuscaPaciente('')
                  }}
                  className="px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={!formData.paciente_id}
                  className="px-6 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors disabled:bg-gray-300 disabled:cursor-not-allowed font-medium"
                >
                  Abrir Triagem
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal de Concluir Triagem */}
      {showConcluirModal && triagemSelecionada && (
        <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-md">
            <div className="border-b border-gray-200 px-6 py-4 flex justify-between items-center">
              <h2 className="text-xl font-bold text-gray-900">Concluir Triagem</h2>
              <button
                onClick={() => {
                  setShowConcluirModal(false)
                  setTriagemSelecionada(null)
                }}
                className="text-gray-400 hover:text-gray-600 transition-colors text-2xl"
              >
                ×
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <p className="text-sm text-blue-800">
                  <strong>Paciente:</strong> {triagemSelecionada.paciente?.nome}
                </p>
                <p className="text-sm text-blue-800 mt-1">
                  <strong>Prioridade:</strong> {getPrioridadeBadge(triagemSelecionada.nivel_prioridade)}
                </p>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Destino *
                </label>
                <Select
                  value={formConcluir.destino}
                  onChange={(e) => setFormConcluir({ destino: e.target.value as 'ambulatorio' | 'urgencia' })}
                  className="w-full"
                >
                  <option value="ambulatorio">Atendimento Ambulatorial</option>
                  <option value="urgencia">Banco de Urgência</option>
                </Select>
                <p className="text-xs text-gray-500 mt-2">
                  {formConcluir.destino === 'ambulatorio' 
                    ? 'O paciente será direcionado para o módulo de atendimento ambulatorial.'
                    : 'O paciente será direcionado para o banco de urgência (consultas).'}
                </p>
              </div>
              <div className="flex justify-end gap-3 pt-4 border-t border-gray-200">
                <button
                  type="button"
                  onClick={() => {
                    setShowConcluirModal(false)
                    setTriagemSelecionada(null)
                  }}
                  className="px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-colors"
                >
                  Cancelar
                </button>
                <button
                  onClick={handleConcluir}
                  className="px-6 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors font-medium"
                >
                  Concluir e Direcionar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Ver Triagem (Dados Completos) */}
      {showVerModal && triagemVisualizando && (
        <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-3xl max-h-[90vh] overflow-y-auto">
            <div className="border-b border-gray-200 px-6 py-4 flex justify-between items-center sticky top-0 bg-white">
              <div>
                <h2 className="text-xl font-bold text-gray-900">Dados da Triagem</h2>
                <p className="text-sm text-gray-600 mt-1">
                  Status: {getStatusBadge(triagemVisualizando.status)}
                </p>
              </div>
              <button
                onClick={() => {
                  setShowVerModal(false)
                  setTriagemVisualizando(null)
                }}
                className="text-gray-400 hover:text-gray-600 transition-colors text-2xl"
              >
                ×
              </button>
            </div>
            <div className="p-6 space-y-6">
              {/* Informações do Paciente */}
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <h3 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
                  <User className="w-5 h-5 text-blue-600" />
                  Informações do Paciente
                </h3>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <span className="text-gray-600">Nome:</span>
                    <span className="ml-2 font-medium text-gray-900">{triagemVisualizando.paciente?.nome || 'N/A'}</span>
                  </div>
                  <div>
                    <span className="text-gray-600">NIF:</span>
                    <span className="ml-2 font-medium text-gray-900">{triagemVisualizando.paciente?.nif || 'N/A'}</span>
                  </div>
                  <div>
                    <span className="text-gray-600">Data da Triagem:</span>
                    <span className="ml-2 font-medium text-gray-900">
                      {formatDate(triagemVisualizando.data_triagem)} às {triagemVisualizando.hora_triagem?.substring(0, 5) || 'N/A'}
                    </span>
                  </div>
                  <div>
                    <span className="text-gray-600">Destino:</span>
                    <span className="ml-2 font-medium text-gray-900 capitalize">
                      {triagemVisualizando.destino === 'ambulatorio' ? 'Atendimento Ambulatorial' : 
                       triagemVisualizando.destino === 'urgencia' ? 'Banco de Urgência' : 'N/A'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Queixa Principal */}
              {triagemVisualizando.queixa_principal && (
                <div>
                  <h3 className="font-semibold text-gray-900 mb-2 flex items-center gap-2">
                    <ClipboardList className="w-5 h-5 text-green-600" />
                    Queixa Principal
                  </h3>
                  <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                    <p className="text-gray-900 whitespace-pre-wrap">{triagemVisualizando.queixa_principal}</p>
                  </div>
                </div>
              )}

              {/* Sinais Vitais */}
              {(triagemVisualizando.pressao_arterial || 
                triagemVisualizando.temperatura || 
                triagemVisualizando.frequencia_cardiaca || 
                triagemVisualizando.frequencia_respiratoria || 
                triagemVisualizando.saturacao_oxigenio) && (
                <div>
                  <h3 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
                    <Activity className="w-5 h-5 text-green-600" />
                    Sinais Vitais
                  </h3>
                  <div className="grid grid-cols-2 gap-4">
                    {triagemVisualizando.pressao_arterial && (
                      <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                        <div className="flex items-center gap-2 mb-1">
                          <Heart className="w-4 h-4 text-red-500" />
                          <span className="text-sm font-medium text-gray-700">Pressão Arterial</span>
                        </div>
                        <p className="text-lg font-semibold text-gray-900">{triagemVisualizando.pressao_arterial}</p>
                      </div>
                    )}
                    {triagemVisualizando.temperatura && (
                      <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                        <div className="flex items-center gap-2 mb-1">
                          <Thermometer className="w-4 h-4 text-orange-500" />
                          <span className="text-sm font-medium text-gray-700">Temperatura</span>
                        </div>
                        <p className="text-lg font-semibold text-gray-900">{triagemVisualizando.temperatura} °C</p>
                      </div>
                    )}
                    {triagemVisualizando.frequencia_cardiaca && (
                      <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                        <div className="flex items-center gap-2 mb-1">
                          <Activity className="w-4 h-4 text-green-500" />
                          <span className="text-sm font-medium text-gray-700">Frequência Cardíaca</span>
                        </div>
                        <p className="text-lg font-semibold text-gray-900">{triagemVisualizando.frequencia_cardiaca} bpm</p>
                      </div>
                    )}
                    {triagemVisualizando.frequencia_respiratoria && (
                      <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                        <div className="flex items-center gap-2 mb-1">
                          <Activity className="w-4 h-4 text-blue-500" />
                          <span className="text-sm font-medium text-gray-700">Frequência Respiratória</span>
                        </div>
                        <p className="text-lg font-semibold text-gray-900">{triagemVisualizando.frequencia_respiratoria} rpm</p>
                      </div>
                    )}
                    {triagemVisualizando.saturacao_oxigenio && (
                      <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                        <div className="flex items-center gap-2 mb-1">
                          <Activity className="w-4 h-4 text-purple-500" />
                          <span className="text-sm font-medium text-gray-700">Saturação de Oxigênio</span>
                        </div>
                        <p className="text-lg font-semibold text-gray-900">{triagemVisualizando.saturacao_oxigenio} %</p>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Nível de Prioridade */}
              <div>
                <h3 className="font-semibold text-gray-900 mb-2 flex items-center gap-2">
                  <AlertTriangle className="w-5 h-5 text-yellow-600" />
                  Nível de Prioridade
                </h3>
                <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                  {getPrioridadeBadge(triagemVisualizando.nivel_prioridade)}
                </div>
              </div>

              {/* Observações */}
              {triagemVisualizando.observacoes && (
                <div>
                  <h3 className="font-semibold text-gray-900 mb-2 flex items-center gap-2">
                    <ClipboardCheck className="w-5 h-5 text-gray-600" />
                    Observações
                  </h3>
                  <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                    <p className="text-gray-900 whitespace-pre-wrap">{triagemVisualizando.observacoes}</p>
                  </div>
                </div>
              )}

              {/* Botão de Fechar */}
              <div className="flex justify-end pt-4 border-t border-gray-200">
                <button
                  onClick={() => {
                    setShowVerModal(false)
                    setTriagemVisualizando(null)
                  }}
                  className="px-6 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-colors font-medium"
                >
                  Fechar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Ver Triagem (Dados Completos) */}
      {showVerModal && triagemVisualizando && (
        <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-3xl max-h-[90vh] overflow-y-auto">
            <div className="border-b border-gray-200 px-6 py-4 flex justify-between items-center sticky top-0 bg-white">
              <div>
                <h2 className="text-xl font-bold text-gray-900">Dados da Triagem</h2>
                <p className="text-sm text-gray-600 mt-1">
                  Status: {getStatusBadge(triagemVisualizando.status)}
                </p>
              </div>
              <button
                onClick={() => {
                  setShowVerModal(false)
                  setTriagemVisualizando(null)
                }}
                className="text-gray-400 hover:text-gray-600 transition-colors text-2xl"
              >
                ×
              </button>
            </div>
            <div className="p-6 space-y-6">
              {/* Informações do Paciente */}
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <h3 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
                  <User className="w-5 h-5 text-blue-600" />
                  Informações do Paciente
                </h3>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <span className="text-gray-600">Nome:</span>
                    <span className="ml-2 font-medium text-gray-900">{triagemVisualizando.paciente?.nome || 'N/A'}</span>
                  </div>
                  <div>
                    <span className="text-gray-600">NIF:</span>
                    <span className="ml-2 font-medium text-gray-900">{triagemVisualizando.paciente?.nif || 'N/A'}</span>
                  </div>
                  <div>
                    <span className="text-gray-600">Data da Triagem:</span>
                    <span className="ml-2 font-medium text-gray-900">
                      {formatDate(triagemVisualizando.data_triagem)} às {triagemVisualizando.hora_triagem?.substring(0, 5) || 'N/A'}
                    </span>
                  </div>
                  <div>
                    <span className="text-gray-600">Destino:</span>
                    <span className="ml-2 font-medium text-gray-900 capitalize">
                      {triagemVisualizando.destino === 'ambulatorio' ? 'Atendimento Ambulatorial' : 
                       triagemVisualizando.destino === 'urgencia' ? 'Banco de Urgência' : 'N/A'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Queixa Principal */}
              {triagemVisualizando.queixa_principal && (
                <div>
                  <h3 className="font-semibold text-gray-900 mb-2 flex items-center gap-2">
                    <ClipboardList className="w-5 h-5 text-green-600" />
                    Queixa Principal
                  </h3>
                  <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                    <p className="text-gray-900 whitespace-pre-wrap">{triagemVisualizando.queixa_principal}</p>
                  </div>
                </div>
              )}

              {/* Sinais Vitais */}
              {(triagemVisualizando.pressao_arterial || 
                triagemVisualizando.temperatura || 
                triagemVisualizando.frequencia_cardiaca || 
                triagemVisualizando.frequencia_respiratoria || 
                triagemVisualizando.saturacao_oxigenio) && (
                <div>
                  <h3 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
                    <Activity className="w-5 h-5 text-green-600" />
                    Sinais Vitais
                  </h3>
                  <div className="grid grid-cols-2 gap-4">
                    {triagemVisualizando.pressao_arterial && (
                      <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                        <div className="flex items-center gap-2 mb-1">
                          <Heart className="w-4 h-4 text-red-500" />
                          <span className="text-sm font-medium text-gray-700">Pressão Arterial</span>
                        </div>
                        <p className="text-lg font-semibold text-gray-900">{triagemVisualizando.pressao_arterial}</p>
                      </div>
                    )}
                    {triagemVisualizando.temperatura && (
                      <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                        <div className="flex items-center gap-2 mb-1">
                          <Thermometer className="w-4 h-4 text-orange-500" />
                          <span className="text-sm font-medium text-gray-700">Temperatura</span>
                        </div>
                        <p className="text-lg font-semibold text-gray-900">{triagemVisualizando.temperatura} °C</p>
                      </div>
                    )}
                    {triagemVisualizando.frequencia_cardiaca && (
                      <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                        <div className="flex items-center gap-2 mb-1">
                          <Activity className="w-4 h-4 text-green-500" />
                          <span className="text-sm font-medium text-gray-700">Frequência Cardíaca</span>
                        </div>
                        <p className="text-lg font-semibold text-gray-900">{triagemVisualizando.frequencia_cardiaca} bpm</p>
                      </div>
                    )}
                    {triagemVisualizando.frequencia_respiratoria && (
                      <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                        <div className="flex items-center gap-2 mb-1">
                          <Activity className="w-4 h-4 text-blue-500" />
                          <span className="text-sm font-medium text-gray-700">Frequência Respiratória</span>
                        </div>
                        <p className="text-lg font-semibold text-gray-900">{triagemVisualizando.frequencia_respiratoria} rpm</p>
                      </div>
                    )}
                    {triagemVisualizando.saturacao_oxigenio && (
                      <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                        <div className="flex items-center gap-2 mb-1">
                          <Activity className="w-4 h-4 text-purple-500" />
                          <span className="text-sm font-medium text-gray-700">Saturação de Oxigênio</span>
                        </div>
                        <p className="text-lg font-semibold text-gray-900">{triagemVisualizando.saturacao_oxigenio} %</p>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Nível de Prioridade */}
              <div>
                <h3 className="font-semibold text-gray-900 mb-2 flex items-center gap-2">
                  <AlertTriangle className="w-5 h-5 text-yellow-600" />
                  Nível de Prioridade
                </h3>
                <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                  {getPrioridadeBadge(triagemVisualizando.nivel_prioridade)}
                </div>
              </div>

              {/* Observações */}
              {triagemVisualizando.observacoes && (
                <div>
                  <h3 className="font-semibold text-gray-900 mb-2 flex items-center gap-2">
                    <ClipboardCheck className="w-5 h-5 text-gray-600" />
                    Observações
                  </h3>
                  <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                    <p className="text-gray-900 whitespace-pre-wrap">{triagemVisualizando.observacoes}</p>
                  </div>
                </div>
              )}

              {/* Botão de Fechar */}
              <div className="flex justify-end pt-4 border-t border-gray-200">
                <button
                  onClick={() => {
                    setShowVerModal(false)
                    setTriagemVisualizando(null)
                  }}
                  className="px-6 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-colors font-medium"
                >
                  Fechar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Editar Triagem (Preencher Dados) */}
      {showEditarModal && triagemEditando && (
        <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="border-b border-gray-200 px-6 py-4 flex justify-between items-center sticky top-0 bg-white">
              <div>
                <h2 className="text-xl font-bold text-gray-900">Preencher Dados da Triagem</h2>
                <p className="text-sm text-gray-600 mt-1">
                  Paciente: {triagemEditando.paciente?.nome}
                </p>
              </div>
              <button
                onClick={() => {
                  setShowEditarModal(false)
                  setTriagemEditando(null)
                  setFormData({
                    paciente_id: '',
                    data_triagem: new Date().toISOString().split('T')[0],
                    hora_triagem: new Date().toTimeString().slice(0, 5),
                    queixa_principal: '',
                    pressao_arterial: '',
                    frequencia_cardiaca: '',
                    frequencia_respiratoria: '',
                    temperatura: '',
                    saturacao_oxigenio: '',
                    nivel_prioridade: 'verde',
                    observacoes: '',
                  })
                }}
                className="text-gray-400 hover:text-gray-600 transition-colors text-2xl"
              >
                ×
              </button>
            </div>
            <div className="p-6 space-y-4">
              {/* Queixa Principal */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Queixa Principal *
                </label>
                <textarea
                  value={formData.queixa_principal}
                  onChange={(e) => setFormData({ ...formData, queixa_principal: e.target.value })}
                  rows={3}
                  className="w-full px-4 py-2 border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
                  placeholder="Descreva a queixa principal do paciente..."
                  required
                />
              </div>

              {/* Sinais Vitais */}
              <div className="space-y-4">
                <div className="flex items-center gap-2 text-sm font-medium text-gray-700">
                  <Activity className="w-4 h-4 text-green-600" />
                  <span>Sinais Vitais</span>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Pressão Arterial
                    </label>
                    <input
                      type="text"
                      value={formData.pressao_arterial}
                      onChange={(e) => setFormData({ ...formData, pressao_arterial: e.target.value })}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-green-500 focus:border-green-500"
                      placeholder="Ex: 120/80"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Temperatura (°C)
                    </label>
                    <input
                      type="text"
                      value={formData.temperatura}
                      onChange={(e) => setFormData({ ...formData, temperatura: e.target.value })}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-green-500 focus:border-green-500"
                      placeholder="Ex: 36.5"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Frequência Cardíaca (bpm)
                    </label>
                    <input
                      type="text"
                      value={formData.frequencia_cardiaca}
                      onChange={(e) => setFormData({ ...formData, frequencia_cardiaca: e.target.value })}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-green-500 focus:border-green-500"
                      placeholder="Ex: 72"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Frequência Respiratória (rpm)
                    </label>
                    <input
                      type="text"
                      value={formData.frequencia_respiratoria}
                      onChange={(e) => setFormData({ ...formData, frequencia_respiratoria: e.target.value })}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-green-500 focus:border-green-500"
                      placeholder="Ex: 16"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Saturação de Oxigênio (%)
                  </label>
                  <input
                    type="text"
                    value={formData.saturacao_oxigenio}
                    onChange={(e) => setFormData({ ...formData, saturacao_oxigenio: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-green-500 focus:border-green-500"
                    placeholder="Ex: 98"
                  />
                </div>
              </div>

              {/* Nível de Prioridade */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Nível de Prioridade *
                </label>
                <Select
                  value={formData.nivel_prioridade}
                  onChange={(e) => setFormData({ ...formData, nivel_prioridade: e.target.value as any })}
                  className="w-full"
                  required
                >
                  <option value="verde">Verde - Não urgente</option>
                  <option value="amarelo">Amarelo - Pouco urgente</option>
                  <option value="laranja">Laranja - Urgente</option>
                  <option value="vermelho">Vermelho - Muito urgente</option>
                  <option value="azul">Azul - Não urgente (atendimento rápido)</option>
                </Select>
              </div>

              {/* Observações */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Observações
                </label>
                <textarea
                  value={formData.observacoes}
                  onChange={(e) => setFormData({ ...formData, observacoes: e.target.value })}
                  rows={3}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-green-500 focus:border-green-500"
                  placeholder="Observações adicionais..."
                />
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-gray-200">
                <button
                  type="button"
                  onClick={() => {
                    setShowEditarModal(false)
                    setTriagemEditando(null)
                    setFormData({
                      paciente_id: '',
                      data_triagem: new Date().toISOString().split('T')[0],
                      hora_triagem: new Date().toTimeString().slice(0, 5),
                      queixa_principal: '',
                      pressao_arterial: '',
                      frequencia_cardiaca: '',
                      frequencia_respiratoria: '',
                      temperatura: '',
                      saturacao_oxigenio: '',
                      nivel_prioridade: 'verde',
                      observacoes: '',
                    })
                  }}
                  className="px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-colors"
                >
                  Cancelar
                </button>
                <button
                  onClick={handleUpdateTriagem}
                  disabled={!formData.queixa_principal || formData.queixa_principal.trim() === ''}
                  className="px-6 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors disabled:bg-gray-300 disabled:cursor-not-allowed font-medium"
                >
                  Salvar Dados
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Dialog */}
      <ConfirmDialog
        isOpen={deleteConfirm.isOpen}
        onClose={() => setDeleteConfirm({ isOpen: false, id: null })}
        onConfirm={handleDelete}
        title="Excluir Triagem"
        message="Tem certeza que deseja excluir esta triagem? Esta ação não pode ser desfeita."
      />
    </div>
  )
}

