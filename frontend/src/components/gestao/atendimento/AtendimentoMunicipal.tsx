'use client'

import { useState, useEffect, useCallback } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { API_URL } from '@/config/api'
import { formatDate, formatDateTime } from '@/utils'
import { toast } from '@/components/ui/Toast'
import { 
  Plus, Search, Calendar, Clock, User, Stethoscope, Eye, 
  Filter, CheckCircle, XCircle, ClipboardList, FlaskConical, 
  Pill, FileText, Building2, ChevronLeft, ChevronRight, 
  Loader2, AlertCircle, Activity, Heart, Thermometer, Edit, Trash2, Download
} from 'lucide-react'
import AnamneseForm from './AnamneseForm'
import PrescricaoForm from './PrescricaoForm'
import SolicitarExameModal from './SolicitarExameModal'
import PacienteDetailsModal from './PacienteDetailsModal'
import Select from '@/components/ui/Select'
import ConfirmDialog from '@/components/ui/ConfirmDialog'

interface Atendimento {
  id: number
  paciente_id: number
  medico_id?: number
  enfermeiro_id?: number
  hospital_id: number
  usuario_id?: number
  data_atendimento: string
  hora_atendimento: string
  tipo_atendimento: 'ambulatorial' | 'emergencia' | 'urgencia' | 'rotina'
  status: 'em_andamento' | 'finalizado' | 'cancelado'
  queixa_principal?: string
  historia_doenca_atual?: string
  historia_patologica_pregressa?: string
  historia_familiar?: string
  historia_social?: string
  exame_fisico?: string
  pressao_arterial?: string
  frequencia_cardiaca?: string
  frequencia_respiratoria?: string
  temperatura?: string
  peso?: string
  altura?: string
  diagnostico?: string
  conduta?: string
  prescricao?: any
  procedimentos?: string
  observacoes?: string
  paciente?: {
    id: number
    nome: string
    nif: string
    email?: string
    telefone?: string
  }
  medico?: {
    id: number
    nome: string
    especialidade?: string
  }
  enfermeiro?: {
    id: number
    nome: string
    registro?: string
  }
  hospital?: {
    id: number
    nome: string
    tipo?: string
  }
}

export default function AtendimentoMunicipal() {
  const { token, user } = useAuth()
  const [atendimentos, setAtendimentos] = useState<Atendimento[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [filters, setFilters] = useState({
    data: '',
    medico_id: '',
  })
  const [medicos, setMedicos] = useState<any[]>([])
  const [enfermeiros, setEnfermeiros] = useState<any[]>([])
  const [pacientes, setPacientes] = useState<any[]>([])
  const [pacientesFiltrados, setPacientesFiltrados] = useState<any[]>([])
  const [buscaPaciente, setBuscaPaciente] = useState('')
  const [showModal, setShowModal] = useState(false)
  const [showAnamnese, setShowAnamnese] = useState(false)
  const [showPrescricao, setShowPrescricao] = useState(false)
  const [showExames, setShowExames] = useState(false)
  const [editingAtendimento, setEditingAtendimento] = useState<Atendimento | null>(null)
  const [anamneseAtendimento, setAnamneseAtendimento] = useState<Atendimento | null>(null)
  const [prescricaoAtendimento, setPrescricaoAtendimento] = useState<Atendimento | null>(null)
  const [exameAtendimento, setExameAtendimento] = useState<Atendimento | null>(null)
  const [abaAtiva, setAbaAtiva] = useState<'anamnese' | 'prescricao' | 'exames' | null>(null)
  const [atendimentoAtivo, setAtendimentoAtivo] = useState<Atendimento | null>(null)
  const [abaLista, setAbaLista] = useState<'abertos' | 'concluidos'>('abertos')
  const [deleteConfirm, setDeleteConfirm] = useState<{ isOpen: boolean; id: number | null }>({
    isOpen: false,
    id: null,
  })
  const [showJustificativoModal, setShowJustificativoModal] = useState(false)
  const [justificativoData, setJustificativoData] = useState({
    tipo_justificativo: 'saude',
    dias_afastamento: '',
    cid: '',
    observacoes: '',
  })
  const [showRelatorioModal, setShowRelatorioModal] = useState(false)
  const [relatorioFiltros, setRelatorioFiltros] = useState({
    data_inicio: new Date(new Date().setDate(new Date().getDate() - 30)).toISOString().split('T')[0],
    data_fim: new Date().toISOString().split('T')[0],
    status: '',
    medico_id: '',
    enfermeiro_id: '',
    idade_minima: '',
    idade_maxima: '',
  })
  const [showPacienteDetails, setShowPacienteDetails] = useState(false)
  const [viewingPacienteId, setViewingPacienteId] = useState<number | null>(null)
  const [formData, setFormData] = useState({
    paciente_id: '',
    medico_id: '',
    enfermeiro_id: '',
    data_atendimento: new Date().toISOString().split('T')[0],
    hora_atendimento: new Date().toTimeString().slice(0, 5),
    tipo_atendimento: 'ambulatorial',
    queixa_principal: '',
  })

  useEffect(() => {
    const fetchMedicos = async () => {
      try {
        const response = await fetch(`${API_URL}/medicos?hospital_id=${user?.hospital_id}`, {
          headers: { Authorization: `Bearer ${token}` },
        })
        if (response.ok) {
          const data = await response.json()
          const medicosList = Array.isArray(data) ? data : (data.data || [])
          setMedicos(medicosList)
        }
      } catch (error) {
        console.error('Erro ao buscar médicos:', error)
      }
    }

    const fetchEnfermeiros = async () => {
      try {
        const response = await fetch(`${API_URL}/enfermeiros?hospital_id=${user?.hospital_id}`, {
          headers: { Authorization: `Bearer ${token}` },
        })
        if (response.ok) {
          const data = await response.json()
          const enfermeirosList = Array.isArray(data) ? data : (data.data || [])
          setEnfermeiros(enfermeirosList)
        }
      } catch (error) {
        console.error('Erro ao buscar enfermeiros:', error)
      }
    }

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

    if (token && user?.hospital_id) {
      fetchMedicos()
      fetchEnfermeiros()
      fetchPacientes()
    }
  }, [token, user?.hospital_id])

  const fetchAtendimentos = useCallback(async () => {
    try {
      setLoading(true)
      const params = new URLSearchParams()
      // Sempre filtrar por tipo ambulatorial
      params.append('tipo_atendimento', 'ambulatorial')
      if (searchTerm) params.append('search', searchTerm)
      // Status é filtrado pelas abas, não precisa enviar na query
      if (filters.data) params.append('data', filters.data)
      if (filters.medico_id) params.append('medico_id', filters.medico_id)
      params.append('per_page', '1000')

      const url = `${API_URL}/atendimentos${params.toString() ? '?' + params.toString() : ''}`
      const response = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` },
      })

      if (response.ok) {
        const data = await response.json()
        const atendimentosData = data.data || data || []
        setAtendimentos(atendimentosData)
      } else {
        toast.error('Erro ao carregar atendimentos')
      }
    } catch (error) {
      console.error('Erro ao buscar atendimentos:', error)
      toast.error('Erro ao carregar atendimentos')
    } finally {
      setLoading(false)
    }
  }, [token, searchTerm, filters])

  useEffect(() => {
    fetchAtendimentos()
  }, [fetchAtendimentos])

  // Filtrar pacientes quando busca mudar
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

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!formData.paciente_id) {
      toast.error('Selecione um paciente')
      return
    }

    // Médico/enfermeiro não é obrigatório no início

    try {
      const response = await fetch(`${API_URL}/atendimentos`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          paciente_id: parseInt(formData.paciente_id),
          medico_id: formData.medico_id ? parseInt(formData.medico_id) : null,
          enfermeiro_id: formData.enfermeiro_id ? parseInt(formData.enfermeiro_id) : null,
          data_atendimento: formData.data_atendimento,
          hora_atendimento: formData.hora_atendimento,
          tipo_atendimento: 'ambulatorial',
          queixa_principal: formData.queixa_principal,
        }),
      })

      if (response.ok) {
        const data = await response.json()
        toast.success('Atendimento criado com sucesso!')
        setShowModal(false)
        setFormData({
          paciente_id: '',
          medico_id: '',
          enfermeiro_id: '',
          data_atendimento: new Date().toISOString().split('T')[0],
          hora_atendimento: new Date().toTimeString().slice(0, 5),
          tipo_atendimento: 'ambulatorial',
          queixa_principal: '',
        })
        setBuscaPaciente('')
        fetchAtendimentos()
        // Abrir modal de atendimento
        if (data.data) {
          handleIniciarAtendimento(data.data)
        }
      } else {
        const errorData = await response.json()
        toast.error(errorData.message || 'Erro ao criar atendimento')
      }
    } catch (error) {
      console.error('Erro ao criar atendimento:', error)
      toast.error('Erro ao criar atendimento')
    }
  }

  const gerarPDFListagem = async () => {
    try {
      if (!token) {
        toast.error('Token de autenticação não encontrado')
        return
      }

      const apiUrl = API_URL || 'http://localhost:8001/api'
      const params = new URLSearchParams()
      
      // Aplicar filtros atuais
      if (abaLista === 'abertos') {
        params.append('status', 'em_andamento')
      } else if (abaLista === 'concluidos') {
        params.append('status', 'finalizado')
      }
      
      if (filters.data) {
        params.append('data', filters.data)
      }
      
      if (filters.medico_id) {
        params.append('medico_id', filters.medico_id)
      }
      
      // Tipo de atendimento ambulatorial
      params.append('tipo_atendimento', 'ambulatorial')

      const url = `${apiUrl}/atendimentos/listagem/pdf?${params.toString()}`
      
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

  const handleIniciarAtendimento = (atendimento: Atendimento) => {
    setAtendimentoAtivo(atendimento)
    setAbaAtiva('anamnese')
  }

  const handleFinalizarAtendimento = async () => {
    if (!atendimentoAtivo) return

    try {
      const response = await fetch(`${API_URL}/atendimentos/${atendimentoAtivo.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ 
          status: 'finalizado',
          acao: 'finalizado',
        }),
      })

      if (response.ok) {
        toast.success('Atendimento finalizado com sucesso!')
        setAtendimentoAtivo(null)
        setAbaAtiva(null)
        fetchAtendimentos()
      } else {
        toast.error('Erro ao finalizar atendimento')
      }
    } catch (error) {
      toast.error('Erro ao finalizar atendimento')
    }
  }

  const handleDelete = async () => {
    if (!deleteConfirm.id) return

    try {
      const response = await fetch(`${API_URL}/atendimentos/${deleteConfirm.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      })

      if (response.ok) {
        toast.success('Atendimento excluído com sucesso!')
        fetchAtendimentos()
      } else {
        toast.error('Erro ao excluir atendimento')
      }
    } catch (error) {
      toast.error('Erro ao excluir atendimento')
    } finally {
      setDeleteConfirm({ isOpen: false, id: null })
    }
  }

  const getStatusBadge = (status: string) => {
    const statusConfig = {
      em_andamento: { icon: Clock, color: 'text-blue-700', bgColor: 'bg-blue-50', borderColor: 'border-blue-200', label: 'Em Andamento' },
      finalizado: { icon: CheckCircle, color: 'text-green-700', bgColor: 'bg-green-50', borderColor: 'border-green-200', label: 'Finalizado' },
      cancelado: { icon: XCircle, color: 'text-red-700', bgColor: 'bg-red-50', borderColor: 'border-red-200', label: 'Cancelado' },
    }
    
    const config = statusConfig[status as keyof typeof statusConfig] || { 
      icon: AlertCircle, 
      color: 'text-gray-700', 
      bgColor: 'bg-gray-50', 
      borderColor: 'border-gray-200',
      label: status 
    }
    const Icon = config.icon

    return (
      <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${config.bgColor} ${config.color} border ${config.borderColor}`}>
        <Icon className="w-3 h-3" />
        {config.label}
      </span>
    )
  }

  const getTipoBadge = (tipo: string) => {
    const tipoConfig = {
      ambulatorial: { color: 'text-blue-700', bgColor: 'bg-blue-50', label: 'Ambulatorial' },
      emergencia: { color: 'text-red-700', bgColor: 'bg-red-50', label: 'Emergência' },
      urgencia: { color: 'text-orange-700', bgColor: 'bg-orange-50', label: 'Urgência' },
      rotina: { color: 'text-green-700', bgColor: 'bg-green-50', label: 'Rotina' },
    }
    
    const config = tipoConfig[tipo as keyof typeof tipoConfig] || { 
      color: 'text-gray-700', 
      bgColor: 'bg-gray-50', 
      label: tipo 
    }

    return (
      <span className={`inline-flex items-center px-2 py-1 rounded text-xs font-medium ${config.bgColor} ${config.color}`}>
        {config.label}
      </span>
    )
  }

  const stats = {
    total: atendimentos.length,
    em_andamento: atendimentos.filter(a => a.status === 'em_andamento').length,
    finalizados: atendimentos.filter(a => a.status === 'finalizado').length,
    hoje: atendimentos.filter(a => {
      const hoje = new Date().toISOString().split('T')[0]
      return a.data_atendimento === hoje
    }).length,
  }

  const atendimentosFiltrados = atendimentos.filter((atendimento) => {
    // Filtrar por aba (abertos ou concluídos)
    if (abaLista === 'abertos' && atendimento.status !== 'em_andamento') return false
    if (abaLista === 'concluidos' && atendimento.status !== 'finalizado') return false
    
    // Sempre filtrar por tipo ambulatorial
    if (atendimento.tipo_atendimento !== 'ambulatorial') return false
    
    if (filters.medico_id && atendimento.medico_id?.toString() !== filters.medico_id) return false
    if (filters.data && atendimento.data_atendimento !== filters.data) return false
    if (searchTerm) {
      const term = searchTerm.toLowerCase()
      return (
        atendimento.paciente?.nome?.toLowerCase().includes(term) ||
        atendimento.paciente?.nif?.toLowerCase().includes(term) ||
        atendimento.medico?.nome?.toLowerCase().includes(term) ||
        atendimento.enfermeiro?.nome?.toLowerCase().includes(term)
      )
    }
    return true
  })

  // Converter atendimento para formato de consulta para os componentes existentes
  const atendimentoToConsulta = (atendimento: Atendimento) => {
    return {
      id: atendimento.id,
      paciente_id: atendimento.paciente_id,
      medico_id: atendimento.medico_id,
      data_atendimento: atendimento.data_atendimento, // Adicionar para detectar que é atendimento
      tipo_atendimento: atendimento.tipo_atendimento, // Adicionar para detectar que é atendimento
      data_consulta: atendimento.data_atendimento,
      hora_consulta: atendimento.hora_atendimento,
      tipo_consulta: atendimento.tipo_atendimento,
      status: atendimento.status === 'em_andamento' ? 'confirmada' : atendimento.status === 'finalizado' ? 'realizada' : 'cancelada',
      queixa_principal: atendimento.queixa_principal,
      historia_doenca_atual: atendimento.historia_doenca_atual,
      historia_patologica_pregressa: atendimento.historia_patologica_pregressa,
      historia_familiar: atendimento.historia_familiar,
      historia_social: atendimento.historia_social,
      exame_fisico: atendimento.exame_fisico,
      pressao_arterial: atendimento.pressao_arterial,
      frequencia_cardiaca: atendimento.frequencia_cardiaca,
      frequencia_respiratoria: atendimento.frequencia_respiratoria,
      temperatura: atendimento.temperatura,
      peso: atendimento.peso,
      altura: atendimento.altura,
      diagnostico: atendimento.diagnostico,
      conduta: atendimento.conduta,
      prescricao: atendimento.prescricao,
      procedimentos: atendimento.procedimentos,
      observacoes: atendimento.observacoes,
      paciente: atendimento.paciente,
      medico: atendimento.medico,
      enfermeiro: atendimento.enfermeiro,
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-3">
        <div className="flex items-center justify-between mb-2">
          <div>
            <h1 className="text-lg font-bold text-gray-900 flex items-center gap-2">
              <Activity className="w-5 h-5 text-green-600" />
              Atendimento Ambulatorial
            </h1>
          </div>
          <button
            onClick={() => setShowModal(true)}
            className="inline-flex items-center gap-2 px-3 py-1.5 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors text-sm"
          >
            <Plus className="w-4 h-4" />
            Novo Atendimento
          </button>
        </div>

        {/* Tabs */}
        <div className="border-b border-gray-200 mb-2">
          <div className="flex gap-2">
            <button
              onClick={() => setAbaLista('abertos')}
              className={`px-4 py-2 font-medium text-xs transition-colors border-b-2 ${
                abaLista === 'abertos'
                  ? 'text-green-600 border-green-600 bg-green-50'
                  : 'text-gray-600 border-transparent hover:text-gray-900 hover:border-gray-300'
              }`}
            >
              <div className="flex items-center gap-1.5">
                <Activity className="w-3.5 h-3.5" />
                Abertos ({stats.em_andamento})
              </div>
            </button>
            <button
              onClick={() => setAbaLista('concluidos')}
              className={`px-4 py-2 font-medium text-xs transition-colors border-b-2 ${
                abaLista === 'concluidos'
                  ? 'text-green-600 border-green-600 bg-green-50'
                  : 'text-gray-600 border-transparent hover:text-gray-900 hover:border-gray-300'
              }`}
            >
              <div className="flex items-center gap-1.5">
                <CheckCircle className="w-3.5 h-3.5" />
                Concluídos ({stats.finalizados})
              </div>
            </button>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
          <div className="bg-blue-50 rounded-lg p-2 border border-blue-200">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-blue-600 font-medium">Total</p>
                <p className="text-lg font-bold text-blue-900">{stats.total}</p>
              </div>
              <ClipboardList className="w-5 h-5 text-blue-600" />
            </div>
          </div>
          <div className="bg-yellow-50 rounded-lg p-2 border border-yellow-200">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-yellow-600 font-medium">Em Andamento</p>
                <p className="text-lg font-bold text-yellow-900">{stats.em_andamento}</p>
              </div>
              <Clock className="w-5 h-5 text-yellow-600" />
            </div>
          </div>
          <div className="bg-green-50 rounded-lg p-2 border border-green-200">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-green-600 font-medium">Finalizados</p>
                <p className="text-lg font-bold text-green-900">{stats.finalizados}</p>
              </div>
              <CheckCircle className="w-5 h-5 text-green-600" />
            </div>
          </div>
        </div>
      </div>

      {/* Filtros */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-semibold text-gray-700">Filtros de Busca</h3>
          <div className="flex items-center gap-2">
            <button
              onClick={gerarPDFListagem}
              disabled={atendimentosFiltrados.length === 0}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg transition-colors text-sm ${
                atendimentosFiltrados.length === 0
                  ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                  : 'bg-red-600 text-white hover:bg-red-700'
              }`}
              title="Gerar PDF de listagem de atendimentos"
            >
              <FileText className="w-4 h-4" />
              PDF Listagem
            </button>
            <button
              onClick={() => setShowRelatorioModal(true)}
              className="inline-flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors text-sm"
            >
              <FileText className="w-4 h-4" />
              Gerar Relatório
            </button>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder="Buscar por paciente, NIF ou profissional..."
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-green-500 focus:border-green-500"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          <Select
            value={filters.medico_id}
            onChange={(e) => setFilters({ ...filters, medico_id: e.target.value })}
            className="w-full"
          >
            <option value="">Todos os médicos</option>
            {medicos.map((medico) => (
              <option key={medico.id} value={medico.id.toString()}>
                {medico.nome} - {medico.especialidade}
              </option>
            ))}
          </Select>
          <input
            type="date"
            value={filters.data}
            onChange={(e) => setFilters({ ...filters, data: e.target.value })}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-green-500 focus:border-green-500"
          />
        </div>
      </div>

      {/* Lista de Atendimentos */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200">
        {loading ? (
          <div className="flex justify-center items-center h-64">
            <Loader2 className="w-8 h-8 animate-spin text-green-600" />
          </div>
        ) : atendimentosFiltrados.length === 0 ? (
          <div className="text-center py-12 text-gray-500">
            <ClipboardList className="w-12 h-12 mx-auto mb-4 text-gray-400" />
            <p>Nenhum atendimento encontrado</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    PACIENTE
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    PROFISSIONAL
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    DATA/HORA
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    TIPO
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    STATUS
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    AÇÕES
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {atendimentosFiltrados.map((atendimento) => (
                  <tr key={atendimento.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center">
                        <div>
                          <div className="text-sm font-medium text-gray-900">
                            {atendimento.paciente?.nome || 'N/A'}
                          </div>
                          <div className="text-sm text-gray-500">
                            NIF: {atendimento.paciente?.nif || 'N/A'}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm text-gray-900">
                        {atendimento.medico?.nome || atendimento.enfermeiro?.nome || 'N/A'}
                      </div>
                      <div className="text-sm text-gray-500">
                        {atendimento.medico ? 'Médico' : atendimento.enfermeiro ? 'Enfermeiro' : ''}
                        {atendimento.medico?.especialidade && ` - ${atendimento.medico.especialidade}`}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm text-gray-900">
                        {formatDate(atendimento.data_atendimento)}
                      </div>
                      <div className="text-sm text-gray-500">
                        {atendimento.hora_atendimento?.substring(0, 5) || ''}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      {getTipoBadge(atendimento.tipo_atendimento)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      {getStatusBadge(atendimento.status)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => {
                            setViewingPacienteId(atendimento.paciente_id)
                            setShowPacienteDetails(true)
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                          title="Ver detalhes do paciente"
                        >
                          <Eye className="w-4 h-4" />
                          Detalhes
                        </button>
                        {atendimento.status === 'em_andamento' && (
                          <button
                            onClick={() => handleIniciarAtendimento(atendimento)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
                          >
                            <Activity className="w-4 h-4" />
                            Continuar
                          </button>
                        )}
                        {/* Excluir - Apenas admin pode excluir atendimentos finalizados */}
                        {user && (user.role === 'admin' || user.role === 'admin_master') && atendimento.status === 'finalizado' && (
                          <button
                            onClick={() => setDeleteConfirm({ isOpen: true, id: atendimento.id })}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                            Excluir
                          </button>
                        )}
                        {atendimento.status === 'finalizado' && (
                          <button
                            onClick={() => handleIniciarAtendimento(atendimento)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors"
                          >
                            <Eye className="w-4 h-4" />
                            Visualizar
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

      {/* Modal de Novo Atendimento - Versão Rápida */}
      {showModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-md">
            <div className="border-b border-gray-200 px-6 py-4 flex justify-between items-center">
              <h2 className="text-xl font-bold text-gray-900">Novo Atendimento</h2>
              <button
                onClick={() => {
                  setShowModal(false)
                  setFormData({
                    paciente_id: '',
                    medico_id: '',
                    enfermeiro_id: '',
                    data_atendimento: new Date().toISOString().split('T')[0],
                    hora_atendimento: new Date().toTimeString().slice(0, 5),
                    tipo_atendimento: 'ambulatorial',
                    queixa_principal: '',
                  })
                  setBuscaPaciente('')
                }}
                className="text-gray-400 hover:text-gray-600 transition-colors text-2xl"
              >
                ×
              </button>
            </div>
            <form onSubmit={handleCreate} className="p-6 space-y-4">
              {/* Campo principal: Paciente com busca rápida */}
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
                    onKeyDown={(e) => {
                      // Se pressionar Enter e houver apenas um resultado, selecionar automaticamente
                      if (e.key === 'Enter' && pacientesFiltrados.length === 1) {
                        e.preventDefault()
                        setFormData({ ...formData, paciente_id: pacientesFiltrados[0].id.toString() })
                        setBuscaPaciente(`${pacientesFiltrados[0].nome} - ${pacientesFiltrados[0].nif}`)
                      }
                    }}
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

              {/* Campos opcionais colapsáveis */}
              <details className="group">
                <summary className="cursor-pointer text-sm text-gray-600 hover:text-gray-900 flex items-center gap-2">
                  <span>Opções avançadas</span>
                  <ChevronRight className="w-4 h-4 group-open:rotate-90 transition-transform" />
                </summary>
                <div className="mt-4 space-y-4 pt-4 border-t border-gray-200">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Médico
                      </label>
                      <Select
                        value={formData.medico_id}
                        onChange={(e) => setFormData({ ...formData, medico_id: e.target.value, enfermeiro_id: '' })}
                        className="w-full"
                      >
                        <option value="">Opcional</option>
                        {medicos.map((medico) => (
                          <option key={medico.id} value={medico.id.toString()}>
                            {medico.nome}
                          </option>
                        ))}
                      </Select>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Enfermeiro
                      </label>
                      <Select
                        value={formData.enfermeiro_id}
                        onChange={(e) => setFormData({ ...formData, enfermeiro_id: e.target.value, medico_id: '' })}
                        className="w-full"
                      >
                        <option value="">Opcional</option>
                        {enfermeiros.map((enfermeiro) => (
                          <option key={enfermeiro.id} value={enfermeiro.id.toString()}>
                            {enfermeiro.nome}
                          </option>
                        ))}
                      </Select>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Data
                      </label>
                      <input
                        type="date"
                        value={formData.data_atendimento}
                        onChange={(e) => setFormData({ ...formData, data_atendimento: e.target.value })}
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-green-500 focus:border-green-500"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Hora
                      </label>
                      <input
                        type="time"
                        value={formData.hora_atendimento}
                        onChange={(e) => setFormData({ ...formData, hora_atendimento: e.target.value })}
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-green-500 focus:border-green-500"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Queixa Principal
                    </label>
                    <textarea
                      value={formData.queixa_principal}
                      onChange={(e) => setFormData({ ...formData, queixa_principal: e.target.value })}
                      rows={2}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-green-500 focus:border-green-500"
                      placeholder="Opcional..."
                    />
                  </div>
                </div>
              </details>

              <div className="flex justify-end gap-3 pt-4 border-t border-gray-200">
                <button
                  type="button"
                  onClick={() => {
                    setShowModal(false)
                    setFormData({
                      paciente_id: '',
                      medico_id: '',
                      enfermeiro_id: '',
                      data_atendimento: new Date().toISOString().split('T')[0],
                      hora_atendimento: new Date().toTimeString().slice(0, 5),
                      tipo_atendimento: 'ambulatorial',
                      queixa_principal: '',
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
                  Criar Atendimento
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal de Atendimento Ambulatorial */}
      {atendimentoAtivo && (
        <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-6xl max-h-[90vh] flex flex-col">
            {/* Header */}
            <div className="border-b border-gray-200 px-6 py-4 flex justify-between items-center">
              <div>
                <h2 className="text-xl font-bold text-gray-900">Atendimento Ambulatorial</h2>
                <p className="text-sm text-gray-600 mt-1">
                  {atendimentoAtivo.paciente?.nome} - {atendimentoAtivo.medico?.nome || atendimentoAtivo.enfermeiro?.nome}
                </p>
              </div>
              <button
                onClick={() => {
                  setAtendimentoAtivo(null)
                  setAbaAtiva(null)
                }}
                className="text-gray-400 hover:text-gray-600 transition-colors text-2xl"
              >
                ×
              </button>
            </div>

            {/* Tabs */}
            <div className="border-b border-gray-200 px-6">
              <div className="flex gap-2">
                <button
                  onClick={() => setAbaAtiva('anamnese')}
                  className={`px-4 py-2 font-medium text-sm transition-colors ${
                    abaAtiva === 'anamnese'
                      ? 'text-green-600 border-b-2 border-green-600'
                      : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <FileText className="w-4 h-4" />
                    Anamnese
                  </div>
                </button>
                <button
                  onClick={() => setAbaAtiva('prescricao')}
                  className={`px-4 py-2 font-medium text-sm transition-colors ${
                    abaAtiva === 'prescricao'
                      ? 'text-green-600 border-b-2 border-green-600'
                      : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <Pill className="w-4 h-4" />
                    Prescrição
                  </div>
                </button>
                <button
                  onClick={() => setAbaAtiva('exames')}
                  className={`px-4 py-2 font-medium text-sm transition-colors ${
                    abaAtiva === 'exames'
                      ? 'text-green-600 border-b-2 border-green-600'
                      : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <FlaskConical className="w-4 h-4" />
                    Exames
                  </div>
                </button>
              </div>
            </div>

            {/* Content */}
            <div className="flex-1 overflow-y-auto p-6">
              {abaAtiva === 'anamnese' && (
                <AnamneseForm
                  consulta={atendimentoToConsulta(atendimentoAtivo)}
                  onClose={() => {}}
                  onSuccess={async () => {
                    await fetchAtendimentos()
                    const updated = atendimentos.find(a => a.id === atendimentoAtivo.id)
                    if (updated) {
                      setAtendimentoAtivo(updated)
                    }
                    setAbaAtiva('prescricao')
                  }}
                  inline={true}
                />
              )}
              {abaAtiva === 'prescricao' && (
                <PrescricaoForm
                  consulta={atendimentoToConsulta(atendimentoAtivo)}
                  onClose={() => {}}
                  onSuccess={async () => {
                    await fetchAtendimentos()
                    const updated = atendimentos.find(a => a.id === atendimentoAtivo.id)
                    if (updated) {
                      setAtendimentoAtivo(updated)
                    }
                    setAbaAtiva('exames')
                  }}
                  inline={true}
                />
              )}
              {abaAtiva === 'exames' && (
                <SolicitarExameModal
                  consulta={atendimentoToConsulta(atendimentoAtivo)}
                  onClose={() => {}}
                  onSuccess={async () => {
                    await fetchAtendimentos()
                    const updated = atendimentos.find(a => a.id === atendimentoAtivo.id)
                    if (updated) {
                      setAtendimentoAtivo(updated)
                    }
                  }}
                  inline={true}
                />
              )}
            </div>

            {/* Footer */}
            <div className="border-t border-gray-200 px-6 py-4 flex justify-between items-center">
              <div className="flex gap-2">
                <button
                  onClick={async () => {
                    try {
                      const apiUrl = API_URL || 'http://localhost:8001/api'
                      const url = `${apiUrl}/atendimentos/${atendimentoAtivo.id}/receita`
                      const response = await fetch(url, {
                        method: 'GET',
                        headers: { 'Authorization': `Bearer ${token}` },
                      })
                      if (response.ok) {
                        const blob = await response.blob()
                        const blobUrl = window.URL.createObjectURL(blob)
                        window.open(blobUrl, '_blank')
                        setTimeout(() => window.URL.revokeObjectURL(blobUrl), 100)
                      } else {
                        const errorData = await response.json().catch(() => ({ message: 'Erro ao gerar receita' }))
                        toast.error(errorData.message || 'Erro ao gerar receita')
                      }
                    } catch (error) {
                      console.error('Erro ao gerar receita:', error)
                      toast.error('Erro ao gerar receita')
                    }
                  }}
                  className="inline-flex items-center gap-2 px-3 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm"
                  title="Gerar Receita Médica"
                >
                  <FileText className="w-4 h-4" />
                  Receita
                </button>
                <button
                  onClick={async () => {
                    try {
                      const apiUrl = API_URL || 'http://localhost:8001/api'
                      const url = `${apiUrl}/atendimentos/${atendimentoAtivo.id}/solicitacao-exames`
                      const response = await fetch(url, {
                        method: 'GET',
                        headers: { 'Authorization': `Bearer ${token}` },
                      })
                      if (response.ok) {
                        const blob = await response.blob()
                        const blobUrl = window.URL.createObjectURL(blob)
                        window.open(blobUrl, '_blank')
                        setTimeout(() => window.URL.revokeObjectURL(blobUrl), 100)
                      } else {
                        const errorData = await response.json().catch(() => ({ message: 'Erro ao gerar solicitação de exames' }))
                        toast.error(errorData.message || 'Erro ao gerar solicitação de exames')
                      }
                    } catch (error) {
                      console.error('Erro ao gerar solicitação de exames:', error)
                      toast.error('Erro ao gerar solicitação de exames')
                    }
                  }}
                  className="inline-flex items-center gap-2 px-3 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors text-sm"
                  title="Gerar Solicitação de Exames"
                >
                  <FlaskConical className="w-4 h-4" />
                  Exames
                </button>
                <button
                  onClick={async () => {
                    try {
                      const apiUrl = API_URL || 'http://localhost:8001/api'
                      const url = `${apiUrl}/atendimentos/${atendimentoAtivo.id}/comprovante`
                      const response = await fetch(url, {
                        method: 'GET',
                        headers: { 'Authorization': `Bearer ${token}` },
                      })
                      if (response.ok) {
                        const blob = await response.blob()
                        const blobUrl = window.URL.createObjectURL(blob)
                        window.open(blobUrl, '_blank')
                        setTimeout(() => window.URL.revokeObjectURL(blobUrl), 100)
                      } else {
                        const errorData = await response.json().catch(() => ({ message: 'Erro ao gerar comprovante' }))
                        toast.error(errorData.message || 'Erro ao gerar comprovante')
                      }
                    } catch (error) {
                      console.error('Erro ao gerar comprovante:', error)
                      toast.error('Erro ao gerar comprovante')
                    }
                  }}
                  className="inline-flex items-center gap-2 px-3 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-colors text-sm"
                  title="Gerar Comprovante"
                >
                  <Download className="w-4 h-4" />
                  Comprovante
                </button>
                <button
                  onClick={() => setShowJustificativoModal(true)}
                  className="inline-flex items-center gap-2 px-3 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors text-sm"
                  title="Gerar Justificativo"
                >
                  <FileText className="w-4 h-4" />
                  Justificativo
                </button>
              </div>
              <div className="flex gap-3">
                <button
                  onClick={() => {
                    setAtendimentoAtivo(null)
                    setAbaAtiva(null)
                  }}
                  className="px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-colors"
                >
                  Cancelar
                </button>
                <button
                  onClick={handleFinalizarAtendimento}
                  className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
                >
                  Finalizar Atendimento
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Justificativo */}
      {showJustificativoModal && atendimentoAtivo && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full mx-4 max-h-[90vh] overflow-y-auto">
            <div className="p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Gerar Justificativo de Atendimento</h3>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Tipo de Justificativo</label>
                  <select
                    value={justificativoData.tipo_justificativo}
                    onChange={(e) => setJustificativoData({ ...justificativoData, tipo_justificativo: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
                  >
                    <option value="saude">Justificativo de Saúde</option>
                    <option value="doenca">Justificativo de Doença</option>
                    <option value="comparecimento">Justificativo de Comparecimento</option>
                  </select>
                </div>
                {justificativoData.tipo_justificativo === 'doenca' && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Dias de Afastamento *</label>
                    <input
                      type="number"
                      min="1"
                      max="365"
                      value={justificativoData.dias_afastamento}
                      onChange={(e) => setJustificativoData({ ...justificativoData, dias_afastamento: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
                      placeholder="Ex: 5"
                    />
                  </div>
                )}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">CID (Opcional)</label>
                  <input
                    type="text"
                    maxLength={20}
                    value={justificativoData.cid}
                    onChange={(e) => setJustificativoData({ ...justificativoData, cid: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
                    placeholder="Ex: A00.0"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Observações (Opcional)</label>
                  <textarea
                    value={justificativoData.observacoes}
                    onChange={(e) => setJustificativoData({ ...justificativoData, observacoes: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
                    rows={3}
                    maxLength={500}
                    placeholder="Observações adicionais..."
                  />
                </div>
              </div>
              <div className="flex gap-3 mt-6">
                <button
                  onClick={async () => {
                    try {
                      const apiUrl = API_URL || 'http://localhost:8001/api'
                      const url = `${apiUrl}/atendimentos/${atendimentoAtivo.id}/justificativo`
                      const dataToSend: any = {
                        tipo_justificativo: justificativoData.tipo_justificativo,
                      }
                      if (justificativoData.dias_afastamento && justificativoData.dias_afastamento.trim() !== '') {
                        dataToSend.dias_afastamento = justificativoData.dias_afastamento
                      }
                      if (justificativoData.cid && justificativoData.cid.trim() !== '') {
                        dataToSend.cid = justificativoData.cid.trim()
                      }
                      if (justificativoData.observacoes && justificativoData.observacoes.trim() !== '') {
                        dataToSend.observacoes = justificativoData.observacoes.trim()
                      }
                      const response = await fetch(url, {
                        method: 'POST',
                        headers: {
                          'Authorization': `Bearer ${token}`,
                          'Content-Type': 'application/json',
                        },
                        body: JSON.stringify(dataToSend),
                      })
                      if (response.ok) {
                        const blob = await response.blob()
                        const blobUrl = window.URL.createObjectURL(blob)
                        window.open(blobUrl, '_blank')
                        setTimeout(() => window.URL.revokeObjectURL(blobUrl), 100)
                        setShowJustificativoModal(false)
                        setJustificativoData({
                          tipo_justificativo: 'saude',
                          dias_afastamento: '',
                          cid: '',
                          observacoes: '',
                        })
                        toast.success('Justificativo gerado!')
                      } else {
                        const errorData = await response.json().catch(() => ({ message: 'Erro ao gerar justificativo' }))
                        toast.error(errorData.message || 'Erro ao gerar justificativo')
                      }
                    } catch (error) {
                      console.error('Erro ao gerar justificativo:', error)
                      toast.error('Erro ao gerar justificativo')
                    }
                  }}
                  className="flex-1 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
                >
                  Gerar Justificativo
                </button>
                <button
                  onClick={() => {
                    setShowJustificativoModal(false)
                    setJustificativoData({
                      tipo_justificativo: 'saude',
                      dias_afastamento: '',
                      cid: '',
                      observacoes: '',
                    })
                  }}
                  className="px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-colors"
                >
                  Cancelar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Relatório */}
      {showRelatorioModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full mx-4 max-h-[90vh] overflow-y-auto">
            <div className="p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Gerar Relatório de Atendimentos</h3>
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Data Início *</label>
                    <input
                      type="date"
                      value={relatorioFiltros.data_inicio}
                      onChange={(e) => setRelatorioFiltros({ ...relatorioFiltros, data_inicio: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Data Fim *</label>
                    <input
                      type="date"
                      value={relatorioFiltros.data_fim}
                      onChange={(e) => setRelatorioFiltros({ ...relatorioFiltros, data_fim: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Status</label>
                    <select
                      value={relatorioFiltros.status}
                      onChange={(e) => setRelatorioFiltros({ ...relatorioFiltros, status: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
                    >
                      <option value="">Todos</option>
                      <option value="em_andamento">Em Andamento</option>
                      <option value="finalizado">Finalizado</option>
                      <option value="cancelado">Cancelado</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Médico (Opcional)</label>
                    <select
                      value={relatorioFiltros.medico_id}
                      onChange={(e) => setRelatorioFiltros({ ...relatorioFiltros, medico_id: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
                    >
                      <option value="">Todos os médicos</option>
                      {medicos.map((medico) => (
                        <option key={medico.id} value={medico.id}>
                          {medico.nome} {medico.especialidade ? `- ${medico.especialidade}` : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Enfermeiro (Opcional)</label>
                    <select
                      value={relatorioFiltros.enfermeiro_id}
                      onChange={(e) => setRelatorioFiltros({ ...relatorioFiltros, enfermeiro_id: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
                    >
                      <option value="">Todos os enfermeiros</option>
                      {enfermeiros.map((enfermeiro) => (
                        <option key={enfermeiro.id} value={enfermeiro.id}>
                          {enfermeiro.nome}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="border-t border-gray-200 pt-4">
                  <label className="block text-sm font-semibold text-gray-700 mb-3">Faixa Etária (Opcional)</label>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Idade Mínima</label>
                      <input
                        type="number"
                        min="0"
                        max="150"
                        value={relatorioFiltros.idade_minima}
                        onChange={(e) => setRelatorioFiltros({ ...relatorioFiltros, idade_minima: e.target.value })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
                        placeholder="Ex: 18"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Idade Máxima</label>
                      <input
                        type="number"
                        min="0"
                        max="150"
                        value={relatorioFiltros.idade_maxima}
                        onChange={(e) => setRelatorioFiltros({ ...relatorioFiltros, idade_maxima: e.target.value })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
                        placeholder="Ex: 65"
                      />
                    </div>
                  </div>
                  <p className="text-xs text-gray-500 mt-2">Deixe em branco para não filtrar por idade</p>
                </div>
              </div>
              <div className="flex gap-3 mt-6">
                <button
                  onClick={async () => {
                    try {
                      const apiUrl = API_URL || 'http://localhost:8001/api'
                      const url = `${apiUrl}/atendimentos/relatorio`
                      const dataToSend: any = {
                        data_inicio: relatorioFiltros.data_inicio,
                        data_fim: relatorioFiltros.data_fim,
                        tipo_atendimento: 'ambulatorial', // Sempre ambulatorial neste módulo
                      }
                      if (relatorioFiltros.status) {
                        dataToSend.status = relatorioFiltros.status
                      }
                      if (relatorioFiltros.medico_id) {
                        dataToSend.medico_id = parseInt(relatorioFiltros.medico_id)
                      }
                      if (relatorioFiltros.enfermeiro_id) {
                        dataToSend.enfermeiro_id = parseInt(relatorioFiltros.enfermeiro_id)
                      }
                      if (relatorioFiltros.idade_minima && relatorioFiltros.idade_minima.trim() !== '') {
                        dataToSend.idade_minima = parseInt(relatorioFiltros.idade_minima)
                      }
                      if (relatorioFiltros.idade_maxima && relatorioFiltros.idade_maxima.trim() !== '') {
                        dataToSend.idade_maxima = parseInt(relatorioFiltros.idade_maxima)
                      }
                      const response = await fetch(url, {
                        method: 'POST',
                        headers: {
                          'Authorization': `Bearer ${token}`,
                          'Content-Type': 'application/json',
                        },
                        body: JSON.stringify(dataToSend),
                      })
                      if (response.ok) {
                        const blob = await response.blob()
                        const blobUrl = window.URL.createObjectURL(blob)
                        window.open(blobUrl, '_blank')
                        setTimeout(() => window.URL.revokeObjectURL(blobUrl), 100)
                        setShowRelatorioModal(false)
                        toast.success('Relatório gerado com sucesso!')
                      } else {
                        const errorData = await response.json().catch(() => ({ message: 'Erro ao gerar relatório' }))
                        toast.error(errorData.message || 'Erro ao gerar relatório')
                      }
                    } catch (error) {
                      console.error('Erro ao gerar relatório:', error)
                      toast.error('Erro ao gerar relatório')
                    }
                  }}
                  className="flex-1 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
                >
                  Gerar Relatório PDF
                </button>
                <button
                  onClick={() => {
                    setShowRelatorioModal(false)
                    setRelatorioFiltros({
                      data_inicio: new Date(new Date().setDate(new Date().getDate() - 30)).toISOString().split('T')[0],
                      data_fim: new Date().toISOString().split('T')[0],
                      status: '',
                      medico_id: '',
                      enfermeiro_id: '',
                      idade_minima: '',
                      idade_maxima: '',
                    })
                  }}
                  className="px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-colors"
                >
                  Cancelar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Detalhes do Paciente */}
      {showPacienteDetails && viewingPacienteId && (
        <PacienteDetailsModal
          pacienteId={viewingPacienteId}
          onClose={() => {
            setShowPacienteDetails(false)
            setViewingPacienteId(null)
          }}
          onEdit={() => {
            setShowPacienteDetails(false)
            setViewingPacienteId(null)
            // Opcional: abrir modal de edição do paciente
          }}
        />
      )}

      {/* Confirm Dialog */}
      <ConfirmDialog
        isOpen={deleteConfirm.isOpen}
        onClose={() => setDeleteConfirm({ isOpen: false, id: null })}
        onConfirm={handleDelete}
        title="Excluir Atendimento"
        message="Tem certeza que deseja excluir este atendimento? Esta ação não pode ser desfeita."
      />
    </div>
  )
}
