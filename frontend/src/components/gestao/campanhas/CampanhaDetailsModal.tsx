'use client'

import { useEffect, useState, useCallback } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { toast } from '@/components/ui/Toast'
import { formatDate } from '@/utils'
import { 
  X, Plus, Loader2, Calendar, Users, Target, CheckCircle, 
  Clock, Filter, Search, Trash2, User, MapPin, AlertCircle, Download, Eye, ExternalLink, XCircle, Video, Pill, FileCheck, ClipboardList, FlaskConical, Edit, ChevronRight, CheckCircle2, XCircle as XCircleIcon, Scissors, Activity, ChevronDown, ChevronUp, FileText
} from 'lucide-react'
import Select from '@/components/ui/Select'
import ConsultaDetailsModal from '@/components/gestao/atendimento/ConsultaDetailsModal'
import AnamneseForm from '@/components/gestao/atendimento/AnamneseForm'
import PrescricaoForm from '@/components/gestao/atendimento/PrescricaoForm'
import SolicitarExameModal from '@/components/gestao/atendimento/SolicitarExameModal'
import PacienteModal from '@/components/gestao/atendimento/PacienteModal'
import FormularioCirurgia from './FormularioCirurgia'
import CampanhaDocumentos from './CampanhaDocumentos'
import CampanhaCompartilhar from './CampanhaCompartilhar'
import { API_URL } from '@/config/api'
import CriarConsultaCampanhaModal from './CriarConsultaCampanhaModal'

interface CampanhaDetailsModalProps {
  campanhaId: number
  onClose: () => void
  onUpdate: () => void
}

interface Consulta {
  id: number
  paciente: { id: number; nome: string; nif: string }
  medico: { id: number; nome: string; especialidade?: string }
  hospital?: { id: number; nome: string }
  data_consulta: string
  hora_consulta?: string
  tipo_consulta: string
  status: string
  tempo_espera_dias?: number
  fase?: 'avaliacao' | 'exames_pre_operatorios' | 'cirurgia'
  status_avaliacao?: 'pendente' | 'apto' | 'nao_apto'
  status_exames?: 'pendente' | 'apto' | 'nao_apto'
  status_cirurgia?: 'pendente' | 'agendada' | 'em_andamento' | 'concluida' | 'cancelada'
  observacoes_avaliacao?: string
  observacoes_exames?: string
}

export default function CampanhaDetailsModal({ campanhaId, onClose, onUpdate }: CampanhaDetailsModalProps) {
  const { token, user } = useAuth()
  const [loading, setLoading] = useState(true)
  const [loadingConsultas, setLoadingConsultas] = useState(false)
  const [campanha, setCampanha] = useState<any>(null)
  const [consultas, setConsultas] = useState<Consulta[]>([])
  const [showAdicionarConsultas, setShowAdicionarConsultas] = useState(false)
  const [consultasDisponiveis, setConsultasDisponiveis] = useState<Consulta[]>([])
  const [consultasSelecionadas, setConsultasSelecionadas] = useState<number[]>([])
  const [loadingDisponiveis, setLoadingDisponiveis] = useState(false)
  const [filtros, setFiltros] = useState({
    especialidade: '',
    data_inicio: '',
    data_fim: '',
    search: '',
  })
  const [currentPage, setCurrentPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [selectedConsulta, setSelectedConsulta] = useState<Consulta | null>(null)
  const [consultaCompleta, setConsultaCompleta] = useState<any>(null)
  const [loadingConsultaCompleta, setLoadingConsultaCompleta] = useState(false)
  const [showAnamnese, setShowAnamnese] = useState(false)
  const [anamneseConsulta, setAnamneseConsulta] = useState<Consulta | null>(null)
  const [showPrescricao, setShowPrescricao] = useState(false)
  const [prescricaoConsulta, setPrescricaoConsulta] = useState<Consulta | null>(null)
  const [showSolicitarExame, setShowSolicitarExame] = useState(false)
  const [exameConsulta, setExameConsulta] = useState<Consulta | null>(null)
  const [showCriarConsulta, setShowCriarConsulta] = useState(false)
  const [showPacienteModal, setShowPacienteModal] = useState(false)
  const [showCirurgiaForm, setShowCirurgiaForm] = useState(false)
  const [cirurgiaConsulta, setCirurgiaConsulta] = useState<Consulta | null>(null)
  const [searchConsultasCampanha, setSearchConsultasCampanha] = useState('')
  const [consultasCampanhaPage, setConsultasCampanhaPage] = useState(1)
  const consultasPorPagina = 10
  const [editingFase, setEditingFase] = useState<{ consultaId: number; fase: string } | null>(null)
  const [filtroFase, setFiltroFase] = useState('')
  const [filtroStatusFase, setFiltroStatusFase] = useState('')
  const [filtroStatus, setFiltroStatus] = useState('')
  const [filtroMedico, setFiltroMedico] = useState('')
  const [filtroEspecialidade, setFiltroEspecialidade] = useState('')
  const [filtroDataInicio, setFiltroDataInicio] = useState('')
  const [filtroDataFim, setFiltroDataFim] = useState('')
  const [faseFormData, setFaseFormData] = useState({
    fase: 'avaliacao' as 'avaliacao' | 'exames_pre_operatorios' | 'cirurgia',
    status_avaliacao: 'pendente' as 'pendente' | 'apto' | 'nao_apto',
    status_exames: 'pendente' as 'pendente' | 'apto' | 'nao_apto',
    status_cirurgia: 'pendente' as 'pendente' | 'agendada' | 'em_andamento' | 'concluida' | 'cancelada',
    observacoes_avaliacao: '',
    observacoes_exames: '',
  })
  const [removerConsultaConfirm, setRemoverConsultaConfirm] = useState<{ isOpen: boolean; consultaId: number | null }>({
    isOpen: false,
    consultaId: null
  })
  const [relatorioEstatisticas, setRelatorioEstatisticas] = useState<any>(null)
  const [expandedFase, setExpandedFase] = useState<string | null>(null)
  const [showObservacoes, setShowObservacoes] = useState<{ [key: string]: boolean }>({
    avaliacao: false,
    exames: false,
  })
  const [cirurgiaFormData, setCirurgiaFormData] = useState({
    procedimento: '',
    tecnica: '',
    anestesia: '',
    observacoes: '',
    data_inicio: '',
    hora_inicio: '',
    data_fim: '',
    hora_fim: '',
    medico_cirurgiao: '',
    anestesista: '',
  })
  const [posOperatorioFormData, setPosOperatorioFormData] = useState({
    observacoes: '',
    complicacoes: '',
    evolucao: '',
    pressao_arterial: '',
    frequencia_cardiaca: '',
    temperatura: '',
    data: '',
    hora: '',
  })
  const [mostrarTodasProvincias, setMostrarTodasProvincias] = useState(false)
  const [showProvinciaModal, setShowProvinciaModal] = useState(false)
  const [consultasSemProvincia, setConsultasSemProvincia] = useState<any[]>([])
  const [provincias, setProvincias] = useState<{ id: number; codigo: string; nome: string }[]>([])
  const [provinciasSelecionadas, setProvinciasSelecionadas] = useState<{ [consultaId: number]: string }>({})
  const [provinciasCollapseAberto, setProvinciasCollapseAberto] = useState(false)
  const [filtrosCirurgiaCollapseAberto, setFiltrosCirurgiaCollapseAberto] = useState(false)
  const [estatisticasCollapseAberto, setEstatisticasCollapseAberto] = useState(false)
  const [descricaoCollapseAberto, setDescricaoCollapseAberto] = useState(false)

  useEffect(() => {
    fetchCampanha()
    fetchRelatorio()
  }, [campanhaId])

  useEffect(() => {
    if (showProvinciaModal) {
      const fetchProvincias = async () => {
        try {
          const apiUrl = API_URL
          const response = await fetch(`${apiUrl}/provincias`)
          if (response.ok) {
            const data = await response.json()
            setProvincias(data.data || [])
          }
        } catch (error) {
          console.error('Erro ao buscar províncias:', error)
        }
      }
      fetchProvincias()
    }
  }, [showProvinciaModal])

  const fetchRelatorio = async () => {
    try {
      const apiUrl = API_URL
      const response = await fetch(`${apiUrl}/campanhas/${campanhaId}/relatorio`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (response.ok) {
        const data = await response.json()
        setRelatorioEstatisticas(data.estatisticas)
      }
    } catch (error) {
      console.error('Erro ao buscar relatório:', error)
    }
  }

  const fetchCampanha = async () => {
    try {
      setLoading(true)
      const apiUrl = API_URL
      const response = await fetch(`${apiUrl}/campanhas/${campanhaId}`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (response.ok) {
        const data = await response.json()
        setCampanha(data.data)
        setConsultas(data.data.consultas || [])
      }
    } catch (error) {
      console.error('Erro ao buscar campanha:', error)
      toast.error('Erro ao carregar campanha')
    } finally {
      setLoading(false)
    }
  }

  const fetchConsultasDisponiveis = useCallback(async () => {
    try {
      setLoadingDisponiveis(true)
      const params = new URLSearchParams()
      if (filtros.especialidade) params.append('especialidade', filtros.especialidade)
      if (filtros.data_inicio) params.append('data_inicio', filtros.data_inicio)
      if (filtros.data_fim) params.append('data_fim', filtros.data_fim)
      if (filtros.search) params.append('search', filtros.search)
      params.append('per_page', '50')
      params.append('page', currentPage.toString())

      const apiUrl = API_URL
      const url = `${apiUrl}/campanhas/${campanhaId}/consultas-disponiveis${params.toString() ? '?' + params.toString() : ''}`
      const response = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` },
      })

      if (response.ok) {
        const data = await response.json()
        setConsultasDisponiveis(data.data || [])
        setTotalPages(data.last_page || 1)
      }
    } catch (error) {
      console.error('Erro ao buscar consultas disponíveis:', error)
    } finally {
      setLoadingDisponiveis(false)
    }
  }, [campanhaId, token, filtros, currentPage])

  useEffect(() => {
    if (showAdicionarConsultas) {
      fetchConsultasDisponiveis()
    }
  }, [showAdicionarConsultas, fetchConsultasDisponiveis])

  const handleAdicionarConsultas = async (provinciasFornecidas?: { consulta_id: number; provincia_residencia: string }[]) => {
    if (consultasSelecionadas.length === 0) {
      toast.error('Selecione pelo menos uma consulta')
      return
    }

    try {
      setLoadingConsultas(true)
      const apiUrl = API_URL
      const bodyData: any = {
        consulta_ids: consultasSelecionadas,
      }
      
      // Se foram fornecidas províncias, adicionar ao body
      if (provinciasFornecidas && provinciasFornecidas.length > 0) {
        bodyData.provincias = provinciasFornecidas
      }
      
      const response = await fetch(`${apiUrl}/campanhas/${campanhaId}/adicionar-consultas`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(bodyData),
      })

      if (response.ok) {
        toast.success(`${consultasSelecionadas.length} consulta(s) adicionada(s) com sucesso!`)
        setConsultasSelecionadas([])
        setShowAdicionarConsultas(false)
        fetchCampanha()
        onUpdate()
      } else {
        const error = await response.json()
        
        // Se o erro indicar que precisa de província, mostrar modal
        if (error.requer_provincia && error.consultas_sem_provincia) {
          setConsultasSemProvincia(error.consultas_sem_provincia)
          setShowProvinciaModal(true)
        } else {
          toast.error(error.message || 'Erro ao adicionar consultas')
        }
      }
    } catch (error) {
      toast.error('Erro ao adicionar consultas')
    } finally {
      setLoadingConsultas(false)
    }
  }

  const handleRemoverConsulta = (consultaId: number) => {
    setRemoverConsultaConfirm({ isOpen: true, consultaId })
  }

  const confirmarRemoverConsulta = async () => {
    const consultaId = removerConsultaConfirm.consultaId
    if (!consultaId) return

    try {
      const apiUrl = API_URL
      const url = `${apiUrl}/campanhas/${campanhaId}/consultas/${consultaId}`

      const response = await fetch(url, {
        method: 'DELETE',
        headers: { 
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
      })

      if (response.ok) {
        const data = await response.json().catch(() => ({}))
        toast.success('Consulta removida da campanha!')
        setRemoverConsultaConfirm({ isOpen: false, consultaId: null })
        fetchCampanha()
        onUpdate()
      } else {
        // Tentar obter a mensagem de erro do backend
        try {
          const errorData = await response.json()
          toast.error(errorData.message || 'Erro ao remover consulta')
        } catch (parseError) {
          const text = await response.text().catch(() => 'Erro desconhecido')
          toast.error(`Erro ao remover consulta (${response.status})`)
        }
      }
    } catch (error) {
      toast.error('Erro ao remover consulta. Verifique sua conexão.')
    } finally {
      setRemoverConsultaConfirm({ isOpen: false, consultaId: null })
    }
  }

  const handleExportarConsultas = () => {
    if (consultas.length === 0) {
      toast.error('Não há consultas para exportar')
      return
    }

    // Criar CSV
    const headers = ['Paciente', 'NIF', 'Médico', 'Especialidade', 'Data', 'Hora', 'Status', 'Tipo Consulta']
    const rows = consultas.map(consulta => [
      consulta.paciente.nome,
      consulta.paciente.nif,
      consulta.medico.nome,
      consulta.medico.especialidade || '',
      formatDate(consulta.data_consulta),
      consulta.hora_consulta || '',
      consulta.status,
      consulta.tipo_consulta
    ])

    const csvContent = [
      headers.join(','),
      ...rows.map(row => row.map(cell => `"${cell}"`).join(','))
    ].join('\n')

    // Criar blob e download
    const blob = new Blob(['\ufeff' + csvContent], { type: 'text/csv;charset=utf-8;' })
    const link = document.createElement('a')
    const url = URL.createObjectURL(blob)
    link.setAttribute('href', url)
    link.setAttribute('download', `campanha_${campanha?.nome || 'consultas'}_${new Date().toISOString().split('T')[0]}.csv`)
    link.style.visibility = 'hidden'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    
    toast.success('Consultas exportadas com sucesso!')
  }

  const handleVerDetalhesConsulta = async (consulta: Consulta) => {
    setSelectedConsulta(consulta)
    setLoadingConsultaCompleta(true)
    try {
      const apiUrl = API_URL
      const response = await fetch(`${apiUrl}/consultas/${consulta.id}`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (response.ok) {
        const data = await response.json()
        setConsultaCompleta(data)
      } else {
        console.error('Erro ao buscar detalhes da consulta:', response.statusText)
        toast.error('Erro ao carregar detalhes da consulta')
        setSelectedConsulta(null)
      }
    } catch (error) {
      console.error('Erro ao buscar detalhes da consulta:', error)
      toast.error('Erro ao carregar detalhes da consulta')
      setSelectedConsulta(null)
    } finally {
      setLoadingConsultaCompleta(false)
    }
  }

  const handleStatusChange = async (consultaId: number, novoStatus: string) => {
    try {
      const apiUrl = API_URL
      const response = await fetch(`${apiUrl}/consultas/${consultaId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status: novoStatus }),
      })

      if (response.ok) {
        toast.success(`Consulta ${novoStatus === 'realizada' ? 'marcada como realizada' : 'atualizada'} com sucesso!`)
        fetchCampanha() // Atualizar lista de consultas
        onUpdate() // Atualizar página principal
      } else {
        const error = await response.json()
        toast.error(error.message || 'Erro ao atualizar status da consulta')
      }
    } catch (error) {
      console.error('Erro ao atualizar status:', error)
      toast.error('Erro ao atualizar status da consulta')
    }
  }

  const handleCampanhaStatusChange = async (novoStatus: string) => {
    try {
      const apiUrl = API_URL
      const response = await fetch(`${apiUrl}/campanhas/${campanhaId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status: novoStatus }),
      })

      if (response.ok) {
        const statusLabels: { [key: string]: string } = {
          'planejada': 'Planejada',
          'em_andamento': 'Em Andamento',
          'concluida': 'Concluída',
          'cancelada': 'Cancelada'
        }
        toast.success(`Status da campanha alterado para "${statusLabels[novoStatus] || novoStatus}" com sucesso!`)
        fetchCampanha()
        onUpdate()
      } else {
        const error = await response.json()
        toast.error(error.message || 'Erro ao atualizar status da campanha')
      }
    } catch (error) {
      console.error('Erro ao atualizar status da campanha:', error)
      toast.error('Erro ao atualizar status da campanha')
    }
  }

  const handleAtualizarFase = async (consultaId: number) => {
    try {
      const apiUrl = API_URL
      const response = await fetch(`${apiUrl}/campanhas/${campanhaId}/consultas/${consultaId}/fase`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(faseFormData),
      })

      if (response.ok) {
        toast.success('Fase e status atualizados com sucesso!')
        setEditingFase(null)
        fetchCampanha()
        onUpdate()
      } else {
        const error = await response.json()
        toast.error(error.message || 'Erro ao atualizar fase')
      }
    } catch (error) {
      console.error('Erro ao atualizar fase:', error)
      toast.error('Erro ao atualizar fase')
    }
  }

  const abrirEdicaoFase = (consulta: Consulta) => {
    setFaseFormData({
      fase: consulta.fase || 'avaliacao',
      status_avaliacao: consulta.status_avaliacao || 'pendente',
      status_exames: consulta.status_exames || 'pendente',
      status_cirurgia: consulta.status_cirurgia || 'pendente',
      observacoes_avaliacao: consulta.observacoes_avaliacao || '',
      observacoes_exames: consulta.observacoes_exames || '',
    })
    setEditingFase({ consultaId: consulta.id, fase: consulta.fase || 'avaliacao' })
    setExpandedFase(null)
    setShowObservacoes({ avaliacao: false, exames: false })
  }

  const getFaseLabel = (fase?: string) => {
    switch (fase) {
      case 'avaliacao': return 'Avaliação Médica'
      case 'exames_pre_operatorios': return 'Exames Pré-operatórios'
      case 'cirurgia': return 'Cirurgia'
      default: return '-'
    }
  }

  const getStatusFaseLabel = (status?: string) => {
    switch (status) {
      case 'pendente': return 'Pendente'
      case 'apto': return 'APTO'
      case 'nao_apto': return 'NÃO APTO'
      default: return '-'
    }
  }

  const getStatusFaseColor = (status?: string) => {
    switch (status) {
      case 'pendente': return 'bg-yellow-100 text-yellow-800'
      case 'apto': return 'bg-green-100 text-green-800'
      case 'nao_apto': return 'bg-red-100 text-red-800'
      default: return 'bg-gray-100 text-gray-800'
    }
  }

  const getStatusCirurgiaLabel = (status?: string) => {
    switch (status) {
      case 'pendente': return 'Aguardando'
      case 'agendada': return 'Agendada'
      case 'em_andamento': return 'Em Andamento'
      case 'concluida': return 'Concluída'
      case 'cancelada': return 'Cancelada'
      default: return 'Aguardando'
    }
  }

  const getStatusCirurgiaColor = (status?: string) => {
    switch (status) {
      case 'pendente': return 'bg-yellow-100 text-yellow-800'
      case 'agendada': return 'bg-blue-100 text-blue-800'
      case 'em_andamento': return 'bg-purple-100 text-purple-800'
      case 'concluida': return 'bg-green-100 text-green-800'
      case 'cancelada': return 'bg-red-100 text-red-800'
      default: return 'bg-yellow-100 text-yellow-800'
    }
  }


  const handleIniciarConsultaOnline = async (consultaId: number) => {
    try {
      const apiUrl = API_URL
      const response = await fetch(`${apiUrl}/consultas/${consultaId}/iniciar-online`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
      })

      if (response.ok) {
        const data = await response.json()
        toast.success('Consulta online iniciada!')
        fetchCampanha()
        onUpdate()
        
        // Abrir link da videoconferência se disponível
        if (data.sala_id || data.sala_videoconferencia) {
          const salaId = data.sala_id || data.sala_videoconferencia
          window.open(`https://meet.jit.si/${salaId}`, '_blank')
        }
      } else {
        const errorData = await response.json()
        toast.error(errorData.message || 'Erro ao iniciar consulta online')
      }
    } catch (error) {
      console.error('Erro ao iniciar consulta online:', error)
      toast.error('Erro ao iniciar consulta online')
    }
  }

  const toggleConsulta = (consultaId: number) => {
    setConsultasSelecionadas(prev =>
      prev.includes(consultaId)
        ? prev.filter(id => id !== consultaId)
        : [...prev, consultaId]
    )
  }

  const selecionarTodas = () => {
    if (consultasSelecionadas.length === consultasDisponiveis.length) {
      setConsultasSelecionadas([])
    } else {
      setConsultasSelecionadas(consultasDisponiveis.map(c => c.id))
    }
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'agendada': return 'bg-yellow-100 text-yellow-800'
      case 'confirmada': return 'bg-blue-100 text-blue-800'
      case 'realizada': return 'bg-green-100 text-green-800'
      case 'cancelada': return 'bg-red-100 text-red-800'
      default: return 'bg-gray-100 text-gray-800'
    }
  }

  // Obter lista única de médicos e especialidades para os filtros
  const medicosUnicos = Array.from(new Set(consultas.map(c => c.medico.nome))).sort()
  const especialidadesUnicas = Array.from(new Set(consultas.map(c => c.medico.especialidade).filter(Boolean))).sort()

  // Filtrar consultas da campanha baseado no termo de busca e filtros
  const consultasFiltradas = consultas.filter((consulta) => {
    // Médicos só veem consultas confirmadas nas campanhas
    if (user?.role === 'medico' && consulta.status !== 'confirmada') {
      return false
    }
    
    // Filtro de busca por texto
    if (searchConsultasCampanha.trim()) {
    const searchTerm = searchConsultasCampanha.toLowerCase()
      const matchSearch = (
      consulta.paciente.nome.toLowerCase().includes(searchTerm) ||
      consulta.paciente.nif.toLowerCase().includes(searchTerm) ||
      consulta.medico.nome.toLowerCase().includes(searchTerm) ||
      (consulta.medico.especialidade && consulta.medico.especialidade.toLowerCase().includes(searchTerm)) ||
      consulta.status.toLowerCase().includes(searchTerm) ||
      formatDate(consulta.data_consulta).toLowerCase().includes(searchTerm)
    )
      if (!matchSearch) return false
    }

    // Filtro por status da consulta
    if (filtroStatus) {
      if (consulta.status !== filtroStatus) return false
    }

    // Filtro por médico
    if (filtroMedico) {
      if (consulta.medico.nome !== filtroMedico) return false
    }

    // Filtro por especialidade
    if (filtroEspecialidade) {
      if (consulta.medico.especialidade !== filtroEspecialidade) return false
    }

    // Filtro por data início
    if (filtroDataInicio) {
      const dataConsulta = new Date(consulta.data_consulta)
      const dataInicio = new Date(filtroDataInicio)
      if (dataConsulta < dataInicio) return false
    }

    // Filtro por data fim
    if (filtroDataFim) {
      const dataConsulta = new Date(consulta.data_consulta)
      const dataFim = new Date(filtroDataFim)
      dataFim.setHours(23, 59, 59, 999) // Incluir o dia inteiro
      if (dataConsulta > dataFim) return false
    }

    // Filtro por fase (apenas para campanhas de cirurgia)
    if (campanha?.tipo === 'cirurgias' && filtroFase) {
      if (consulta.fase !== filtroFase) return false
    }

    // Filtro por status da fase (apenas para campanhas de cirurgia)
    if (campanha?.tipo === 'cirurgias' && filtroStatusFase) {
      // Status da Avaliação
      if (filtroStatusFase === 'apto_avaliacao' && consulta.status_avaliacao !== 'apto') return false
      if (filtroStatusFase === 'nao_apto_avaliacao' && consulta.status_avaliacao !== 'nao_apto') return false
      if (filtroStatusFase === 'pendente_avaliacao' && consulta.status_avaliacao !== 'pendente') return false
      
      // Status dos Exames
      if (filtroStatusFase === 'apto_exames' && consulta.status_exames !== 'apto') return false
      if (filtroStatusFase === 'nao_apto_exames' && consulta.status_exames !== 'nao_apto') return false
      if (filtroStatusFase === 'pendente_exames' && consulta.status_exames !== 'pendente') return false
      
      // Status da Cirurgia
      if (filtroStatusFase === 'agendada_cirurgia' && consulta.status_cirurgia !== 'agendada') return false
      if (filtroStatusFase === 'em_andamento_cirurgia' && consulta.status_cirurgia !== 'em_andamento') return false
      if (filtroStatusFase === 'concluida_cirurgia' && consulta.status_cirurgia !== 'concluida') return false
      if (filtroStatusFase === 'cancelada_cirurgia' && consulta.status_cirurgia !== 'cancelada') return false
      if (filtroStatusFase === 'pendente_cirurgia' && consulta.status_cirurgia !== 'pendente') return false
      
    }

    return true
  })

  // Calcular estatísticas por fase (apenas para campanhas de cirurgia)
  const estatisticasFase = campanha?.tipo === 'cirurgias' ? {
    avaliacao: {
      total: consultas.filter(c => c.fase === 'avaliacao').length,
      apto: consultas.filter(c => c.status_avaliacao === 'apto').length,
      nao_apto: consultas.filter(c => c.status_avaliacao === 'nao_apto').length,
      pendente: consultas.filter(c => c.status_avaliacao === 'pendente').length,
    },
    exames: {
      total: consultas.filter(c => c.fase === 'exames_pre_operatorios').length,
      apto: consultas.filter(c => c.status_exames === 'apto').length,
      nao_apto: consultas.filter(c => c.status_exames === 'nao_apto').length,
      pendente: consultas.filter(c => c.status_exames === 'pendente').length,
    },
    cirurgia: {
      total: consultas.filter(c => c.fase === 'cirurgia').length,
    }
  } : null

  // Calcular paginação das consultas filtradas
  const totalConsultasFiltradas = consultasFiltradas.length
  const totalPaginasConsultas = Math.ceil(totalConsultasFiltradas / consultasPorPagina)
  const inicioIndex = (consultasCampanhaPage - 1) * consultasPorPagina
  const fimIndex = inicioIndex + consultasPorPagina
  const consultasPaginadas = consultasFiltradas.slice(inicioIndex, fimIndex)

  // Resetar página quando a busca ou filtros mudarem
  useEffect(() => {
    setConsultasCampanhaPage(1)
  }, [searchConsultasCampanha, filtroFase, filtroStatusFase, filtroStatus, filtroMedico, filtroEspecialidade, filtroDataInicio, filtroDataFim])

  // Função para atualização rápida de status
  const handleAtualizacaoRapidaStatus = async (consultaId: number, tipo: 'avaliacao' | 'exames', status: 'apto' | 'nao_apto') => {
    if (status === 'nao_apto' && !confirm('Tem certeza que deseja marcar como NÃO APTO? Isso pode bloquear o avanço para a próxima fase.')) {
      return
    }

    try {
      const consulta = consultas.find(c => c.id === consultaId)
      if (!consulta) return

      const apiUrl = API_URL
      const updateData: any = {
        fase: consulta.fase,
        status_avaliacao: consulta.status_avaliacao,
        status_exames: consulta.status_exames,
      }

      if (tipo === 'avaliacao') {
        updateData.status_avaliacao = status
      } else {
        updateData.status_exames = status
      }

      const response = await fetch(`${apiUrl}/campanhas/${campanhaId}/consultas/${consultaId}/fase`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(updateData),
      })

      if (response.ok) {
        toast.success(`Status atualizado para ${status === 'apto' ? 'APTO' : 'NÃO APTO'}!`)
        fetchCampanha()
        onUpdate()
      } else {
        const error = await response.json()
        toast.error(error.message || 'Erro ao atualizar status')
      }
    } catch (error) {
      console.error('Erro ao atualizar status:', error)
      toast.error('Erro ao atualizar status')
    }
  }

  if (loading) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/70 backdrop-blur-sm">
        <div className="bg-white rounded-lg shadow-lg p-8 text-center border-t-4 border-green-600">
          <Loader2 className="w-8 h-8 animate-spin text-green-600 mx-auto" />
          <p className="mt-3 text-sm text-gray-600">Carregando...</p>
        </div>
      </div>
    )
  }

  if (!campanha) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/70 backdrop-blur-sm">
      <div className="bg-white rounded-lg shadow-lg max-w-[95%] w-full max-h-[90vh] overflow-y-auto border-t-4 border-green-600">
        {/* Header */}
        <div className="border-b border-gray-200 px-6 py-4 flex justify-between items-center sticky top-0 bg-white z-10">
          <div className="flex-1">
            <div className="flex items-center gap-3 mb-1 flex-wrap">
            <h2 className="text-lg font-semibold text-gray-900">{campanha.nome}</h2>
              <span className={`px-2 py-1 rounded text-xs font-medium ${
                campanha.tipo === 'cirurgias' 
                  ? 'bg-purple-100 text-purple-800' 
                  : 'bg-blue-100 text-blue-800'
              }`}>
                {campanha.tipo === 'cirurgias' ? 'Cirurgias' : 'Consultas'}
              </span>
              <span className={`px-2 py-1 rounded text-xs font-medium ${
                campanha.status === 'planejada' ? 'bg-gray-100 text-gray-800' :
                campanha.status === 'em_andamento' ? 'bg-blue-100 text-blue-800' :
                campanha.status === 'concluida' ? 'bg-green-100 text-green-800' :
                'bg-red-100 text-red-800'
              }`}>
                {campanha.status === 'planejada' ? 'Planejada' :
                 campanha.status === 'em_andamento' ? 'Em Andamento' :
                 campanha.status === 'concluida' ? 'Concluída' : 'Cancelada'}
              </span>
            </div>
            <p className="text-sm text-gray-500">
              {campanha.especialidade && `${campanha.especialidade} • `}
              {formatDate(campanha.data_inicio)} - {formatDate(campanha.data_fim)}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {user?.role !== 'medico' && (
              <Select
                value={campanha.status}
                onChange={async (e) => {
                  const novoStatus = e.target.value
                  if (novoStatus === 'cancelada' && !confirm('Tem certeza que deseja cancelar esta campanha?')) {
                    return
                  }
                  await handleCampanhaStatusChange(novoStatus)
                }}
                className="text-xs border-gray-300"
              >
                <option value="planejada">Planejada</option>
                <option value="em_andamento">Em Andamento</option>
                <option value="concluida">Concluída</option>
                <option value="cancelada">Cancelada</option>
              </Select>
            )}
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition-colors p-1"
          >
            <X className="w-5 h-5" />
          </button>
          </div>
        </div>

        <div className="p-6">
          {/* Estatísticas - Collapse */}
          <div className="bg-gradient-to-r from-green-50 to-emerald-50 border border-green-200 rounded-lg mb-6 overflow-hidden">
            <button
              onClick={() => setEstatisticasCollapseAberto(!estatisticasCollapseAberto)}
              className="w-full flex items-center justify-between p-4 hover:bg-green-100/50 transition-colors"
            >
              <div className="flex items-center gap-2">
                <Activity className="w-5 h-5 text-green-600" />
                <h3 className="text-base font-semibold text-gray-900">Estatísticas da Campanha</h3>
              </div>
              {estatisticasCollapseAberto ? (
                <ChevronUp className="w-5 h-5 text-green-600" />
              ) : (
                <ChevronDown className="w-5 h-5 text-green-600" />
              )}
            </button>
            
            {estatisticasCollapseAberto && (
              <div className="p-4 pt-0 border-t border-green-200">
                <div className={`grid grid-cols-1 md:grid-cols-4 gap-4 ${campanha.tipo === 'cirurgias' ? 'md:grid-cols-7' : ''}`}>
            <div className="bg-blue-50 rounded-lg p-4">
              <div className="flex items-center gap-2 mb-1">
                <Users className="w-4 h-4 text-blue-600" />
                <span className="text-xs text-blue-600 font-medium">Total de Consultas</span>
              </div>
              <p className="text-2xl font-bold text-blue-900">{campanha.total_consultas || 0}</p>
            </div>
            <div className="bg-yellow-50 rounded-lg p-4">
              <div className="flex items-center gap-2 mb-1">
                <Clock className="w-4 h-4 text-yellow-600" />
                <span className="text-xs text-yellow-600 font-medium">Pendentes</span>
              </div>
              <p className="text-2xl font-bold text-yellow-900">{campanha.total_pendentes || 0}</p>
            </div>
            <div className="bg-green-50 rounded-lg p-4">
              <div className="flex items-center gap-2 mb-1">
                <CheckCircle className="w-4 h-4 text-green-600" />
                <span className="text-xs text-green-600 font-medium">Atendidas</span>
              </div>
              <p className="text-2xl font-bold text-green-900">{campanha.total_atendidas || 0}</p>
            </div>
            {campanha.tipo === 'cirurgias' && estatisticasFase && (
              <>
                <div className="bg-purple-50 rounded-lg p-4">
                  <div className="flex items-center gap-2 mb-1">
                    <Target className="w-4 h-4 text-purple-600" />
                    <span className="text-xs text-purple-600 font-medium">Fase 1: Avaliação</span>
                  </div>
                  <p className="text-lg font-bold text-purple-900">{estatisticasFase.avaliacao.total}</p>
                  <div className="flex gap-1 mt-1 text-[10px]">
                    <span className="text-green-700">✓{estatisticasFase.avaliacao.apto}</span>
                    <span className="text-red-700">✗{estatisticasFase.avaliacao.nao_apto}</span>
                    <span className="text-yellow-700">⏳{estatisticasFase.avaliacao.pendente}</span>
                  </div>
                </div>
                <div className="bg-indigo-50 rounded-lg p-4">
                  <div className="flex items-center gap-2 mb-1">
                    <FlaskConical className="w-4 h-4 text-indigo-600" />
                    <span className="text-xs text-indigo-600 font-medium">Fase 2: Exames</span>
                  </div>
                  <p className="text-lg font-bold text-indigo-900">{estatisticasFase.exames.total}</p>
                  <div className="flex gap-1 mt-1 text-[10px]">
                    <span className="text-green-700">✓{estatisticasFase.exames.apto}</span>
                    <span className="text-red-700">✗{estatisticasFase.exames.nao_apto}</span>
                    <span className="text-yellow-700">⏳{estatisticasFase.exames.pendente}</span>
                  </div>
                </div>
                <div className="bg-pink-50 rounded-lg p-4">
                  <div className="flex items-center gap-2 mb-1">
                    <FileCheck className="w-4 h-4 text-pink-600" />
                    <span className="text-xs text-pink-600 font-medium">Fase 3: Cirurgia</span>
                  </div>
                  <p className="text-lg font-bold text-pink-900">{estatisticasFase.cirurgia.total}</p>
                </div>
              </>
            )}
            {campanha.meta_consultas && (
              <div className="bg-purple-50 rounded-lg p-4">
                <div className="flex items-center gap-2 mb-1">
                  <Target className="w-4 h-4 text-purple-600" />
                  <span className="text-xs text-purple-600 font-medium">Progresso</span>
                </div>
                <p className="text-2xl font-bold text-purple-900">
                  {campanha.progresso ? `${campanha.progresso}%` : '0%'}
                </p>
              </div>
                )}
                </div>
              </div>
            )}
          </div>

          {/* Descrição - Collapse */}
          {campanha.descricao && (
            <div className="bg-gray-50 border border-gray-200 rounded-lg mb-6 overflow-hidden">
              <button
                onClick={() => setDescricaoCollapseAberto(!descricaoCollapseAberto)}
                className="w-full flex items-center justify-between p-3 hover:bg-gray-100 transition-colors"
              >
                <div className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-gray-600" />
                  <h3 className="text-sm font-semibold text-gray-900">Descrição da Campanha</h3>
                </div>
                {descricaoCollapseAberto ? (
                  <ChevronUp className="w-4 h-4 text-gray-600" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-gray-600" />
                )}
              </button>
              {descricaoCollapseAberto && (
                <div className="px-3 pb-3 pt-0 border-t border-gray-200">
                  <p className="text-sm text-gray-700">{campanha.descricao}</p>
                </div>
              )}
            </div>
          )}

          {/* Estatísticas por Província */}
          {relatorioEstatisticas?.inscricoes_por_provincia && relatorioEstatisticas.inscricoes_por_provincia.length > 0 && (() => {
            const totalInscricoesComProvincia = relatorioEstatisticas.inscricoes_por_provincia.reduce((sum: number, item: any) => sum + item.total, 0)
            const provinciasParaMostrar = mostrarTodasProvincias 
              ? relatorioEstatisticas.inscricoes_por_provincia 
              : relatorioEstatisticas.inscricoes_por_provincia.slice(0, 10)
            const temMaisProvincias = relatorioEstatisticas.inscricoes_por_provincia.length > 10
            
            return (
              <div className="bg-gradient-to-br from-blue-50 to-indigo-50 rounded-lg border border-blue-200 mb-4 overflow-hidden">
                <button
                  onClick={() => setProvinciasCollapseAberto(!provinciasCollapseAberto)}
                  className="w-full flex items-center justify-between p-2.5 hover:bg-blue-100/50 transition-colors"
                >
                  <div className="flex items-center gap-1.5">
                    <MapPin className="w-4 h-4 text-blue-600" />
                    <h3 className="text-sm font-semibold text-gray-900">Inscrições por Província</h3>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="text-xs text-gray-600">
                      <span className="font-medium">{totalInscricoesComProvincia}</span>
                    </div>
                    {provinciasCollapseAberto ? (
                      <ChevronUp className="w-4 h-4 text-blue-600" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-blue-600" />
                    )}
                  </div>
                </button>
                
                {provinciasCollapseAberto && (
                  <div className="px-2.5 pb-2.5">
                    <div className="grid grid-cols-5 gap-2">
                      {provinciasParaMostrar.map((item: any, index: number) => {
                        const percentual = totalInscricoesComProvincia > 0 
                          ? (item.total / totalInscricoesComProvincia) * 100 
                          : 0
                        
                        return (
                          <div key={item.codigo || index} className="bg-white rounded p-1.5 border border-blue-100 hover:border-blue-300 transition-colors">
                            <div className="flex flex-col gap-1">
                              <div className="flex items-center justify-between">
                                <span className="text-[10px] font-medium text-gray-900 truncate flex-1 pr-1" title={item.nome || 'Não informado'}>
                                  {item.nome || 'Não informado'}
                                </span>
                                <span className="text-[10px] font-bold text-blue-600 flex-shrink-0">{item.total}</span>
                              </div>
                              <div className="w-full bg-gray-200 rounded-full h-1">
                                <div 
                                  className="bg-gradient-to-r from-blue-500 to-blue-600 h-1 rounded-full transition-all duration-500"
                                  style={{ width: `${percentual}%` }}
                                ></div>
                              </div>
                              <span className="text-[9px] text-gray-500 text-center">{percentual.toFixed(0)}%</span>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                    
                    {temMaisProvincias && (
                      <button
                        onClick={() => setMostrarTodasProvincias(!mostrarTodasProvincias)}
                        className="mt-2 w-full flex items-center justify-center gap-1.5 px-2 py-1 text-xs font-medium text-blue-600 hover:text-blue-700 hover:bg-blue-50 rounded transition-colors border border-blue-200"
                      >
                        {mostrarTodasProvincias ? (
                          <>
                            <ChevronUp className="w-3 h-3" />
                            Ver menos ({relatorioEstatisticas.inscricoes_por_provincia.length - 10} ocultas)
                          </>
                        ) : (
                          <>
                            <ChevronDown className="w-3 h-3" />
                            Ver todas ({relatorioEstatisticas.inscricoes_por_provincia.length})
                          </>
                        )}
                      </button>
                    )}
                  </div>
                )}
              </div>
            )
          })()}

          {/* Documentos e Compartilhamento */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-6">
            <CampanhaDocumentos 
              campanhaId={campanhaId} 
              readOnly={user?.role === 'medico'}
            />
            <CampanhaCompartilhar 
              campanhaId={campanhaId}
              campanhaHospitalId={campanha?.hospital_id}
              campanhaCreatedBy={campanha?.created_by}
              readOnly={user?.role === 'medico'}
            />
          </div>

          {/* Botão Adicionar Consultas */}
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-gray-900">
              Consultas da Campanha ({consultas.length})
            </h3>
            <div className="flex items-center gap-2">
              {consultas.length > 0 && (
                <button
                  onClick={handleExportarConsultas}
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors flex items-center gap-2 text-sm"
                  title="Exportar consultas"
                >
                  <Download className="w-4 h-4" />
                  Exportar
                </button>
              )}
              {user?.role !== 'medico' && (
                <>
                  <button
                    onClick={() => setShowPacienteModal(true)}
                    className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors flex items-center gap-2 text-sm"
                    title="Cadastrar novo paciente"
                  >
                    <User className="w-4 h-4" />
                    Novo Paciente
                  </button>
                  <button
                    onClick={() => setShowCriarConsulta(true)}
                    className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors flex items-center gap-2 text-sm"
                    title="Criar nova consulta diretamente na campanha"
                  >
                    <Plus className="w-4 h-4" />
                    Nova Consulta
                  </button>
                  {/* Apenas hospital criador ou admin_master pode adicionar consultas existentes */}
                  {(user?.isAdminMaster || (campanha?.hospital_id && user?.hospital_id === campanha?.hospital_id)) && (
                    <button
                      onClick={() => {
                        setShowAdicionarConsultas(true)
                        setConsultasSelecionadas([])
                        setFiltros({ especialidade: campanha.especialidade || '', data_inicio: '', data_fim: '', search: '' })
                        setCurrentPage(1)
                      }}
                      className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors flex items-center gap-2 text-sm"
                      title="Adicionar consultas existentes à campanha"
                    >
                      <Plus className="w-4 h-4" />
                      Adicionar Consultas
                    </button>
                  )}
                </>
              )}
            </div>
          </div>

          {/* Modal de Adicionar Consultas */}
          {showAdicionarConsultas && (
            <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-gray-900/70 backdrop-blur-sm">
              <div className="bg-white rounded-lg shadow-lg max-w-[90%] w-full max-h-[90vh] overflow-y-auto border-t-4 border-green-600">
                <div className="border-b border-gray-200 px-6 py-4 flex justify-between items-center sticky top-0 bg-white z-10">
                  <h3 className="text-lg font-semibold text-gray-900">Adicionar Consultas à Campanha</h3>
                  <button
                    onClick={() => {
                      setShowAdicionarConsultas(false)
                      setConsultasSelecionadas([])
                    }}
                    className="text-gray-400 hover:text-gray-600 transition-colors p-1"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="p-6">
                  {/* Filtros */}
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-3 mb-4">
                    <div>
                      <input
                        type="text"
                        placeholder="Buscar paciente..."
                        value={filtros.search}
                        onChange={(e) => setFiltros({ ...filtros, search: e.target.value })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-1 focus:ring-green-500 focus:border-green-500 outline-none text-sm"
                      />
                    </div>
                    <div>
                      <input
                        type="date"
                        placeholder="Data início"
                        value={filtros.data_inicio}
                        onChange={(e) => setFiltros({ ...filtros, data_inicio: e.target.value })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-1 focus:ring-green-500 focus:border-green-500 outline-none text-sm"
                      />
                    </div>
                    <div>
                      <input
                        type="date"
                        placeholder="Data fim"
                        value={filtros.data_fim}
                        onChange={(e) => setFiltros({ ...filtros, data_fim: e.target.value })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-1 focus:ring-green-500 focus:border-green-500 outline-none text-sm"
                      />
                    </div>
                    <div>
                      <Select
                        value={filtros.especialidade}
                        onChange={(e) => setFiltros({ ...filtros, especialidade: e.target.value })}
                      >
                        <option value="">Todas especialidades</option>
                        {/* Especialidades serão carregadas dinamicamente */}
                      </Select>
                    </div>
                  </div>

                  {/* Lista de Consultas Disponíveis */}
                  {loadingDisponiveis ? (
                    <div className="text-center py-12">
                      <Loader2 className="w-8 h-8 animate-spin text-green-600 mx-auto" />
                    </div>
                  ) : consultasDisponiveis.length === 0 ? (
                    <div className="text-center py-12 text-gray-500">
                      <AlertCircle className="w-12 h-12 mx-auto mb-3 text-gray-400" />
                      <p>Nenhuma consulta disponível encontrada</p>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-center justify-between mb-3">
                        <button
                          onClick={selecionarTodas}
                          className="text-sm text-green-600 hover:text-green-700 font-medium"
                        >
                          {consultasSelecionadas.length === consultasDisponiveis.length
                            ? 'Desselecionar todas'
                            : 'Selecionar todas'}
                        </button>
                        <span className="text-sm text-gray-600">
                          {consultasSelecionadas.length} selecionada(s)
                        </span>
                      </div>

                      <div className="border border-gray-200 rounded-lg overflow-hidden">
                        <div className="max-h-96 overflow-y-auto">
                          <table className="w-full">
                            <thead className="bg-gray-50 border-b border-gray-200 sticky top-0">
                              <tr>
                                <th className="px-4 py-2 text-left">
                                  <input
                                    type="checkbox"
                                    checked={consultasSelecionadas.length === consultasDisponiveis.length && consultasDisponiveis.length > 0}
                                    onChange={selecionarTodas}
                                    className="rounded border-gray-300 text-green-600 focus:ring-green-500"
                                  />
                                </th>
                                <th className="px-4 py-2 text-left text-xs font-medium text-gray-700 uppercase">PACIENTE</th>
                                <th className="px-4 py-2 text-left text-xs font-medium text-gray-700 uppercase">MÉDICO</th>
                                <th className="px-4 py-2 text-left text-xs font-medium text-gray-700 uppercase">DATA</th>
                                <th className="px-4 py-2 text-left text-xs font-medium text-gray-700 uppercase">TEMPO ESPERA</th>
                                <th className="px-4 py-2 text-left text-xs font-medium text-gray-700 uppercase">STATUS</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-200">
                              {consultasDisponiveis.map((consulta) => (
                                <tr
                                  key={consulta.id}
                                  className={`hover:bg-gray-50 ${consultasSelecionadas.includes(consulta.id) ? 'bg-green-50' : ''}`}
                                >
                                  <td className="px-4 py-3">
                                    <input
                                      type="checkbox"
                                      checked={consultasSelecionadas.includes(consulta.id)}
                                      onChange={() => toggleConsulta(consulta.id)}
                                      className="rounded border-gray-300 text-green-600 focus:ring-green-500"
                                    />
                                  </td>
                                  <td className="px-4 py-3">
                                    <div>
                                      <p className="text-sm font-medium text-gray-900">{consulta.paciente.nome}</p>
                                      <p className="text-xs text-gray-500">NIF: {consulta.paciente.nif}</p>
                                    </div>
                                  </td>
                                  <td className="px-4 py-3">
                                    <p className="text-sm text-gray-700">{consulta.medico.nome}</p>
                                    {consulta.medico.especialidade && (
                                      <p className="text-xs text-gray-500">{consulta.medico.especialidade}</p>
                                    )}
                                  </td>
                                  <td className="px-4 py-3">
                                    <p className="text-sm text-gray-700">{formatDate(consulta.data_consulta)}</p>
                                    {consulta.hora_consulta && (
                                      <p className="text-xs text-gray-500">{consulta.hora_consulta}</p>
                                    )}
                                  </td>
                                  <td className="px-4 py-3">
                                    <span className="text-sm text-gray-700">
                                      {consulta.tempo_espera_dias || 0} dias
                                    </span>
                                  </td>
                                  <td className="px-4 py-3">
                                    <span className={`px-2 py-1 rounded text-xs font-medium ${getStatusColor(consulta.status)}`}>
                                      {consulta.status.charAt(0).toUpperCase() + consulta.status.slice(1)}
                                    </span>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>

                      {/* Paginação */}
                      {totalPages > 1 && (
                        <div className="flex items-center justify-between mt-4">
                          <p className="text-sm text-gray-600">
                            Página {currentPage} de {totalPages}
                          </p>
                          <div className="flex gap-2">
                            <button
                              onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                              disabled={currentPage === 1}
                              className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50"
                            >
                              Anterior
                            </button>
                            <button
                              onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                              disabled={currentPage === totalPages}
                              className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50"
                            >
                              Próxima
                            </button>
                          </div>
                        </div>
                      )}

                      {/* Botões de Ação */}
                      <div className="flex items-center justify-end gap-3 mt-6 pt-4 border-t border-gray-200">
                        <button
                          onClick={() => {
                            setShowAdicionarConsultas(false)
                            setConsultasSelecionadas([])
                          }}
                          className="px-4 py-2 text-sm border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
                        >
                          Cancelar
                        </button>
                        <button
                          onClick={handleAdicionarConsultas}
                          disabled={loadingConsultas || consultasSelecionadas.length === 0}
                          className="px-4 py-2 text-sm bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors flex items-center gap-2 disabled:opacity-50"
                        >
                          {loadingConsultas ? (
                            <>
                              <Loader2 className="w-4 h-4 animate-spin" />
                              Adicionando...
                            </>
                          ) : (
                            <>
                              <Plus className="w-4 h-4" />
                              Adicionar {consultasSelecionadas.length > 0 && `(${consultasSelecionadas.length})`}
                            </>
                          )}
                        </button>
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Lista de Consultas da Campanha */}
          {consultas.length === 0 ? (
            <div className="text-center py-12 bg-gray-50 rounded-lg border border-gray-200">
              <Users className="w-12 h-12 text-gray-400 mx-auto mb-3" />
              <p className="text-gray-600 font-medium">Nenhuma consulta vinculada</p>
              <p className="text-sm text-gray-500 mt-2">Adicione consultas para começar a campanha</p>
            </div>
          ) : (
            <>
              {/* Campo de Busca e Filtros */}
              <div className="mb-4 space-y-3">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <input
                    type="text"
                    placeholder="Buscar por paciente, NIF, médico, especialidade, data ou status..."
                    value={searchConsultasCampanha}
                    onChange={(e) => setSearchConsultasCampanha(e.target.value)}
                    className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500 outline-none text-sm"
                  />
                  {searchConsultasCampanha && (
                    <button
                      onClick={() => setSearchConsultasCampanha('')}
                      className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
                
                {/* Filtros - Diferentes para campanhas de cirurgia */}
                {campanha?.tipo === 'cirurgias' ? (
                  <>
                    {/* Filtros específicos para campanhas de cirurgia - Collapse */}
                    <div className="bg-purple-50 border border-purple-200 rounded-lg overflow-hidden">
                      <button
                        onClick={() => setFiltrosCirurgiaCollapseAberto(!filtrosCirurgiaCollapseAberto)}
                        className="w-full flex items-center justify-between p-3 hover:bg-purple-100 transition-colors"
                      >
                        <div className="flex items-center gap-2">
                          <Scissors className="w-4 h-4 text-purple-600" />
                          <span className="text-sm font-semibold text-purple-900">Filtros de Cirurgia</span>
                        </div>
                        {filtrosCirurgiaCollapseAberto ? (
                          <ChevronUp className="w-4 h-4 text-purple-600" />
                        ) : (
                          <ChevronDown className="w-4 h-4 text-purple-600" />
                        )}
                      </button>
                      
                      {filtrosCirurgiaCollapseAberto && (
                        <div className="p-3 pt-0 border-t border-purple-200">
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                            <Select
                              value={filtroFase}
                              onChange={(e) => setFiltroFase(e.target.value)}
                              className="text-sm"
                            >
                              <option value="">Todas as fases</option>
                              <option value="avaliacao">Fase 1: Avaliação Médica</option>
                              <option value="exames_pre_operatorios">Fase 2: Exames Pré-operatórios</option>
                              <option value="cirurgia">Fase 3: Cirurgia</option>
                            </Select>
                            
                            <Select
                              value={filtroStatusFase}
                              onChange={(e) => setFiltroStatusFase(e.target.value)}
                              className="text-sm"
                            >
                              <option value="">Status da Fase</option>
                              <optgroup label="Avaliação">
                                <option value="apto_avaliacao">✓ APTO</option>
                                <option value="nao_apto_avaliacao">✗ NÃO APTO</option>
                                <option value="pendente_avaliacao">⏳ Pendente</option>
                              </optgroup>
                              <optgroup label="Exames">
                                <option value="apto_exames">✓ APTO</option>
                                <option value="nao_apto_exames">✗ NÃO APTO</option>
                                <option value="pendente_exames">⏳ Pendente</option>
                              </optgroup>
                              <optgroup label="Cirurgia">
                                <option value="agendada_cirurgia">📅 Agendada</option>
                                <option value="em_andamento_cirurgia">⚙️ Em Andamento</option>
                                <option value="concluida_cirurgia">✓ Concluída</option>
                                <option value="cancelada_cirurgia">✗ Cancelada</option>
                                <option value="pendente_cirurgia">⏳ Pendente</option>
                              </optgroup>
                            </Select>
                            
                            <Select
                              value={filtroMedico}
                              onChange={(e) => setFiltroMedico(e.target.value)}
                              className="text-sm"
                            >
                              <option value="">Todos os médicos</option>
                              {medicosUnicos.map(medico => (
                                <option key={medico} value={medico}>{medico}</option>
                              ))}
                            </Select>
                            
                            <Select
                              value={filtroEspecialidade}
                              onChange={(e) => setFiltroEspecialidade(e.target.value)}
                              className="text-sm"
                            >
                              <option value="">Todas as especialidades</option>
                              {especialidadesUnicas.map(esp => (
                                <option key={esp} value={esp}>{esp}</option>
                              ))}
                            </Select>
                          </div>
                          
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-2">
                            <input
                              type="date"
                              value={filtroDataInicio}
                              onChange={(e) => setFiltroDataInicio(e.target.value)}
                              placeholder="Data início"
                              className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-purple-500 outline-none text-sm"
                            />
                            <input
                              type="date"
                              value={filtroDataFim}
                              onChange={(e) => setFiltroDataFim(e.target.value)}
                              placeholder="Data fim"
                              className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-purple-500 outline-none text-sm"
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  </>
                ) : (
                  <>
                    {/* Filtros Gerais para campanhas de consultas */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                      <Select
                        value={filtroStatus}
                        onChange={(e) => setFiltroStatus(e.target.value)}
                        className="text-sm"
                      >
                        <option value="">Todos os status</option>
                        <option value="agendada">Agendada</option>
                        <option value="confirmada">Confirmada</option>
                        <option value="realizada">Realizada</option>
                        <option value="cancelada">Cancelada</option>
                      </Select>
                      
                      <Select
                        value={filtroMedico}
                        onChange={(e) => setFiltroMedico(e.target.value)}
                        className="text-sm"
                      >
                        <option value="">Todos os médicos</option>
                        {medicosUnicos.map(medico => (
                          <option key={medico} value={medico}>{medico}</option>
                        ))}
                      </Select>
                      
                      <Select
                        value={filtroEspecialidade}
                        onChange={(e) => setFiltroEspecialidade(e.target.value)}
                        className="text-sm"
                      >
                        <option value="">Todas as especialidades</option>
                        {especialidadesUnicas.map(esp => (
                          <option key={esp} value={esp}>{esp}</option>
                        ))}
                      </Select>
                      
                      <div className="flex gap-2">
                        <input
                          type="date"
                          value={filtroDataInicio}
                          onChange={(e) => setFiltroDataInicio(e.target.value)}
                          placeholder="Data início"
                          className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500 outline-none text-sm"
                        />
                        <input
                          type="date"
                          value={filtroDataFim}
                          onChange={(e) => setFiltroDataFim(e.target.value)}
                          placeholder="Data fim"
                          className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500 outline-none text-sm"
                        />
                      </div>
                    </div>
                  </>
                )}
                
                {/* Informações e botão limpar */}
                {(searchConsultasCampanha || filtroFase || filtroStatusFase || filtroStatus || filtroMedico || filtroEspecialidade || filtroDataInicio || filtroDataFim) && (
                  <div className={`flex items-center justify-between text-xs px-3 py-2 rounded-lg ${
                    campanha?.tipo === 'cirurgias' 
                      ? 'bg-purple-50 text-purple-700 border border-purple-200' 
                      : 'bg-gray-50 text-gray-500'
                  }`}>
                    <span>
                      Mostrando {consultasFiltradas.length} de {consultas.length} consulta(s)
                    </span>
                    <button
                      onClick={() => {
                        setSearchConsultasCampanha('')
                        setFiltroFase('')
                        setFiltroStatusFase('')
                        setFiltroStatus('')
                        setFiltroMedico('')
                        setFiltroEspecialidade('')
                        setFiltroDataInicio('')
                        setFiltroDataFim('')
                      }}
                      className={`underline font-medium ${
                        campanha?.tipo === 'cirurgias'
                          ? 'text-purple-600 hover:text-purple-800'
                          : 'text-blue-600 hover:text-blue-800'
                      }`}
                    >
                      Limpar todos os filtros
                    </button>
                  </div>
                )}
              </div>

              {consultasFiltradas.length === 0 ? (
                <div className="text-center py-8 bg-gray-50 rounded-lg border border-gray-200">
                  <Search className="w-8 h-8 text-gray-400 mx-auto mb-2" />
                  <p className="text-gray-600 font-medium">Nenhuma consulta encontrada</p>
                  <p className="text-sm text-gray-500 mt-1">Tente ajustar os termos de busca</p>
                </div>
              ) : (
                <div className="border border-gray-200 rounded-lg">
              <table className="w-full">
                <colgroup>
                  <col className="w-[14%]" />
                  <col className="w-[14%]" />
                  <col className="w-[8%]" />
                  <col className="w-[8%]" />
                  {campanha?.tipo === 'cirurgias' && <col className="w-[20%]" />}
                  <col className="w-[16%]" />
                  <col className="w-[20%]" />
                </colgroup>
                  <thead className="bg-gray-50 border-b border-gray-200">
                    <tr>
                      <th className="px-2 py-2 text-left text-xs font-medium text-gray-700 uppercase whitespace-nowrap">PACIENTE</th>
                      <th className="px-2 py-2 text-left text-xs font-medium text-gray-700 uppercase whitespace-nowrap">MÉDICO</th>
                      <th className="px-2 py-2 text-left text-xs font-medium text-gray-700 uppercase whitespace-nowrap">DATA</th>
                      <th className="px-2 py-2 text-left text-xs font-medium text-gray-700 uppercase whitespace-nowrap">STATUS</th>
                      {campanha?.tipo === 'cirurgias' && (
                        <th className="px-2 py-2 text-left text-xs font-medium text-gray-700 uppercase whitespace-nowrap">FASE / STATUS</th>
                      )}
                      <th className="px-2 py-2 text-left text-xs font-medium text-gray-700 uppercase whitespace-nowrap">CAMPANHA</th>
                      <th className="px-2 py-2 text-right text-xs font-medium text-gray-700 uppercase whitespace-nowrap">AÇÕES</th>
                    </tr>
                  </thead>
                <tbody className="divide-y divide-gray-200">
                  {consultasPaginadas.map((consulta) => (
                    <tr key={consulta.id} className="hover:bg-gray-50">
                      <td className="px-2 py-2">
                        <div className="flex items-center gap-1">
                          <span className="text-xs font-medium text-gray-900 whitespace-nowrap">{consulta.paciente.nome}</span>
                          <span className="text-xs text-gray-500 flex-shrink-0">•</span>
                          <span className="text-xs text-gray-500 whitespace-nowrap">NIF: {consulta.paciente.nif}</span>
                        </div>
                      </td>
                      <td className="px-2 py-2 whitespace-nowrap overflow-hidden">
                        <div className="flex items-center gap-1 min-w-0">
                          <span className="text-xs text-gray-700 truncate">{consulta.medico.nome}</span>
                          {consulta.medico.especialidade && (
                            <>
                              <span className="text-xs text-gray-500 flex-shrink-0">•</span>
                              <span className="text-xs text-gray-500 truncate">{consulta.medico.especialidade}</span>
                            </>
                          )}
                        </div>
                      </td>
                      <td className="px-2 py-2 whitespace-nowrap overflow-hidden">
                        <div className="flex items-center gap-1 min-w-0">
                          <span className="text-xs text-gray-700 truncate">{formatDate(consulta.data_consulta)}</span>
                          {consulta.hora_consulta && (
                            <>
                              <span className="text-xs text-gray-500 flex-shrink-0">•</span>
                              <span className="text-xs text-gray-500 truncate">{consulta.hora_consulta}</span>
                            </>
                          )}
                        </div>
                      </td>
                      <td className="px-2 py-2 whitespace-nowrap">
                        <span className={`px-1.5 py-0.5 rounded text-xs font-medium ${getStatusColor(consulta.status)}`}>
                          {consulta.status.charAt(0).toUpperCase() + consulta.status.slice(1)}
                        </span>
                      </td>
                      {campanha?.tipo === 'cirurgias' && (
                        <td className="px-2 py-2">
                          <div className="flex flex-col gap-1">
                            {/* Timeline Visual */}
                            <div className="flex items-center gap-1">
                              <div className={`w-2 h-2 rounded-full ${consulta.status_avaliacao === 'apto' ? 'bg-green-500' : consulta.status_avaliacao === 'nao_apto' ? 'bg-red-500' : 'bg-yellow-500'}`} title="Avaliação Médica"></div>
                              <div className={`flex-1 h-0.5 ${consulta.status_avaliacao === 'apto' ? 'bg-green-500' : 'bg-gray-300'}`}></div>
                              <div className={`w-2 h-2 rounded-full ${consulta.status_exames === 'apto' ? 'bg-green-500' : consulta.status_exames === 'nao_apto' ? 'bg-red-500' : consulta.status_avaliacao === 'apto' ? 'bg-yellow-500' : 'bg-gray-300'}`} title="Exames Pré-operatórios"></div>
                              <div className={`flex-1 h-0.5 ${consulta.status_exames === 'apto' ? 'bg-green-500' : 'bg-gray-300'}`}></div>
                              <div className={`w-2 h-2 rounded-full ${consulta.fase === 'cirurgia' && consulta.status_avaliacao === 'apto' && consulta.status_exames === 'apto' ? 'bg-green-500' : consulta.status_exames === 'apto' ? 'bg-yellow-500' : 'bg-gray-300'}`} title="Cirurgia"></div>
                            </div>
                            
                            {/* Fase Atual */}
                            <span className="text-xs text-gray-700 font-medium">{getFaseLabel(consulta.fase)}</span>
                            
                            {/* Status da Fase Atual */}
                            {consulta.fase === 'avaliacao' && (
                              <span className={`px-1.5 py-0.5 rounded text-[10px] font-medium w-fit ${getStatusFaseColor(consulta.status_avaliacao)}`}>
                                {getStatusFaseLabel(consulta.status_avaliacao)}
                              </span>
                            )}
                            {consulta.fase === 'exames_pre_operatorios' && (
                              <div className="flex flex-col gap-0.5">
                                <span className={`px-1.5 py-0.5 rounded text-[10px] font-medium w-fit ${getStatusFaseColor(consulta.status_avaliacao)}`}>
                                  Aval: {getStatusFaseLabel(consulta.status_avaliacao)}
                                </span>
                                <span className={`px-1.5 py-0.5 rounded text-[10px] font-medium w-fit ${getStatusFaseColor(consulta.status_exames)}`}>
                                  Exames: {getStatusFaseLabel(consulta.status_exames)}
                                </span>
                              </div>
                            )}
                            {consulta.fase === 'cirurgia' && (
                              <div className="flex flex-col gap-0.5">
                                <span className={`px-1.5 py-0.5 rounded text-[10px] font-medium w-fit ${getStatusFaseColor(consulta.status_avaliacao)}`}>
                                  ✓ Aval: {getStatusFaseLabel(consulta.status_avaliacao)}
                                </span>
                                <span className={`px-1.5 py-0.5 rounded text-[10px] font-medium w-fit ${getStatusFaseColor(consulta.status_exames)}`}>
                                  ✓ Exames: {getStatusFaseLabel(consulta.status_exames)}
                                </span>
                                <span className={`px-1.5 py-0.5 rounded text-[10px] font-medium w-fit ${getStatusCirurgiaColor(consulta.status_cirurgia)}`}>
                                  → Cirurgia: {getStatusCirurgiaLabel(consulta.status_cirurgia)}
                                </span>
                              </div>
                            )}
                          </div>
                        </td>
                      )}
                      <td className="px-2 py-2 whitespace-nowrap">
                        <div className="flex flex-col gap-1">
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium bg-orange-100 text-orange-700 w-fit">
                            <Target className="w-2.5 h-2.5 flex-shrink-0" />
                            <span className="whitespace-nowrap">Em Campanha</span>
                          </span>
                          {consulta.hospital_criador && (
                            <div className="flex items-center gap-1">
                              <MapPin className="w-3 h-3 text-gray-500 flex-shrink-0" />
                              <span className="text-[10px] text-gray-600 truncate" title={consulta.hospital_criador.nome}>
                                {consulta.hospital_criador.nome}
                              </span>
                            </div>
                          )}
                          {consulta.atendida_na_campanha && (
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-green-100 text-green-800 flex items-center gap-1 w-fit">
                              <CheckCircle className="w-2.5 h-2.5" />
                              Atendida
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-2 py-2 whitespace-nowrap">
                        <div className="flex items-center justify-end gap-0.5 flex-nowrap">
                            {/* Botão para gerenciar fase (apenas para campanhas de cirurgia) */}
                            {campanha?.tipo === 'cirurgias' && (
                              <button
                                onClick={() => abrirEdicaoFase(consulta)}
                                className="px-1.5 py-0.5 bg-purple-600 text-white rounded text-[10px] hover:bg-purple-700 transition-colors flex items-center gap-0.5"
                                title="Gerenciar fase e status"
                              >
                                <Target className="w-3 h-3" />
                                <span className="text-[10px]">Fase</span>
                              </button>
                            )}
                            {/* Ações de Status */}
                            {consulta.status !== 'realizada' && consulta.status !== 'cancelada' && (
                              <>
                                {/* Confirmar - Apenas atendentes */}
                                {consulta.status === 'agendada' && user?.role === 'atendente' && (
                                  <button
                                    onClick={() => handleStatusChange(consulta.id, 'confirmada')}
                                    className="px-1.5 py-0.5 bg-blue-600 text-white rounded text-[10px] hover:bg-blue-700 transition-colors flex items-center gap-0.5"
                                    title="Confirmar consulta"
                                  >
                                    <CheckCircle className="w-3 h-3" />
                                    <span className="text-[10px]">Confirmar</span>
                                  </button>
                                )}
                                {/* Marcar como Realizada */}
                                {consulta.status === 'confirmada' && (
                                  <button
                                    onClick={() => handleStatusChange(consulta.id, 'realizada')}
                                    className="px-1.5 py-0.5 bg-green-600 text-white rounded text-[10px] hover:bg-green-700 transition-colors flex items-center gap-0.5"
                                    title="Marcar como realizada"
                                  >
                                    <CheckCircle className="w-3 h-3" />
                                    <span className="text-[10px]">Realizada</span>
                                  </button>
                                )}
                                {/* Cancelar - Apenas atendentes */}
                                {(consulta.status === 'agendada' || consulta.status === 'confirmada') && user?.role === 'atendente' && (
                                  <button
                                    onClick={() => {
                                      if (confirm('Tem certeza que deseja cancelar esta consulta?')) {
                                        handleStatusChange(consulta.id, 'cancelada')
                                      }
                                    }}
                                    className="px-1.5 py-0.5 bg-red-600 text-white rounded text-[10px] hover:bg-red-700 transition-colors flex items-center gap-0.5"
                                    title="Cancelar consulta"
                                  >
                                    <XCircle className="w-3 h-3" />
                                    <span className="text-[10px]">Cancelar</span>
                                  </button>
                                )}
                                {/* Iniciar Vídeo */}
                                {consulta.consulta_online && (consulta.status === 'agendada' || consulta.status === 'confirmada') && !consulta.sala_videoconferencia && (
                                  <button
                                    onClick={() => handleIniciarConsultaOnline(consulta.id)}
                                    className="px-1.5 py-0.5 bg-purple-600 text-white rounded text-[10px] hover:bg-purple-700 transition-colors flex items-center gap-0.5"
                                    title="Iniciar videoconferência"
                                  >
                                    <Video className="w-3 h-3" />
                                    <span className="text-[10px]">Iniciar Vídeo</span>
                                  </button>
                                )}
                                {/* Acessar Vídeo */}
                                {consulta.sala_videoconferencia && consulta.consulta_online && (
                                  <button
                                    onClick={() => window.open(`https://meet.jit.si/${consulta.sala_videoconferencia}`, '_blank')}
                                    className="px-1.5 py-0.5 bg-indigo-600 text-white rounded text-[10px] hover:bg-indigo-700 transition-colors flex items-center gap-0.5"
                                    title="Acessar videoconferência"
                                  >
                                    <Video className="w-3 h-3" />
                                    <span className="text-[10px]">Acessar Vídeo</span>
                                  </button>
                                )}
                              </>
                            )}
                            {/* Anamnese - Para consultas confirmadas e realizadas */}
                            {(consulta.status === 'confirmada' || consulta.status === 'realizada') && (
                              <button
                                onClick={() => {
                                  setAnamneseConsulta(consulta)
                                  setShowAnamnese(true)
                                }}
                                className="px-1.5 py-0.5 bg-teal-600 text-white rounded text-[10px] hover:bg-teal-700 transition-colors flex items-center gap-0.5"
                                title="Anamnese"
                              >
                                <ClipboardList className="w-3 h-3" />
                                <span className="text-[10px]">Anamnese</span>
                              </button>
                            )}
                            {/* Prescrição - Para consultas não canceladas */}
                            {consulta.status !== 'cancelada' && (
                              <button
                                onClick={() => {
                                  setPrescricaoConsulta(consulta)
                                  setShowPrescricao(true)
                                }}
                                className="px-1.5 py-0.5 bg-cyan-600 text-white rounded text-[10px] hover:bg-cyan-700 transition-colors flex items-center gap-0.5"
                                title={consulta.prescricao ? 'Ver/Editar Prescrição' : 'Emitir Prescrição'}
                              >
                                <Pill className="w-3 h-3" />
                                <span className="text-[10px]">{consulta.prescricao ? 'Prescrição' : 'Prescrever'}</span>
                              </button>
                            )}
                            {/* Solicitar Exame - Para consultas não canceladas */}
                            {consulta.status !== 'cancelada' && (
                              <button
                                onClick={() => {
                                  setExameConsulta(consulta)
                                  setShowSolicitarExame(true)
                                }}
                                className="px-1.5 py-0.5 bg-amber-600 text-white rounded text-[10px] hover:bg-amber-700 transition-colors flex items-center gap-0.5"
                                title="Solicitar Exame"
                              >
                                <FlaskConical className="w-3 h-3" />
                                <span className="text-[10px]">Exame</span>
                              </button>
                            )}
                            {/* Ver Detalhes */}
                            <button
                              onClick={() => handleVerDetalhesConsulta(consulta)}
                              className="px-1.5 py-0.5 bg-blue-600 text-white rounded text-[10px] hover:bg-blue-700 transition-colors flex items-center gap-0.5"
                              title="Ver detalhes completos"
                            >
                              <Eye className="w-3 h-3" />
                              <span className="text-[10px]">Detalhes</span>
                            </button>
                            {/* Remover da Campanha - Apenas não-médicos */}
                            {user?.role !== 'medico' && (
                              <button
                                onClick={() => handleRemoverConsulta(consulta.id)}
                                className="px-1.5 py-0.5 bg-red-600 text-white rounded text-[10px] hover:bg-red-700 transition-colors flex items-center gap-0.5"
                                title="Remover da campanha"
                              >
                                <Trash2 className="w-3 h-3" />
                                <span className="text-[10px]">Remover</span>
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

              {/* Paginação das Consultas da Campanha */}
              {totalPaginasConsultas > 1 && (
                <div className="flex items-center justify-between mt-4 px-2">
                  <p className="text-sm text-gray-600">
                    Mostrando {inicioIndex + 1} - {Math.min(fimIndex, totalConsultasFiltradas)} de {totalConsultasFiltradas} consulta(s)
                  </p>
                  <div className="flex gap-2">
                    <button
                      onClick={() => setConsultasCampanhaPage(prev => Math.max(1, prev - 1))}
                      disabled={consultasCampanhaPage === 1}
                      className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    >
                      Anterior
                    </button>
                    <span className="px-3 py-1.5 text-sm text-gray-700">
                      Página {consultasCampanhaPage} de {totalPaginasConsultas}
                    </span>
                    <button
                      onClick={() => setConsultasCampanhaPage(prev => Math.min(totalPaginasConsultas, prev + 1))}
                      disabled={consultasCampanhaPage === totalPaginasConsultas}
                      className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    >
                      Próxima
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Modal de Anamnese */}
      {showAnamnese && anamneseConsulta && (
        <AnamneseForm
          consulta={anamneseConsulta}
          readOnly={anamneseConsulta.status === 'realizada'}
          onClose={() => {
            setShowAnamnese(false)
            setAnamneseConsulta(null)
          }}
          onSuccess={() => {
            setShowAnamnese(false)
            setAnamneseConsulta(null)
            fetchCampanha()
            onUpdate()
          }}
        />
      )}

      {/* Modal de Prescrição */}
      {showPrescricao && prescricaoConsulta && (
        <PrescricaoForm
          consulta={prescricaoConsulta}
          readOnly={prescricaoConsulta.status === 'realizada'}
          onClose={() => {
            setShowPrescricao(false)
            setPrescricaoConsulta(null)
          }}
          onSuccess={() => {
            setShowPrescricao(false)
            setPrescricaoConsulta(null)
            fetchCampanha()
            onUpdate()
          }}
        />
      )}

      {/* Modal de Solicitar Exame */}
      {showSolicitarExame && exameConsulta && (
        <SolicitarExameModal
          consulta={exameConsulta}
          readOnly={exameConsulta.status === 'realizada'}
          onClose={() => {
            setShowSolicitarExame(false)
            setExameConsulta(null)
          }}
          onSuccess={() => {
            setShowSolicitarExame(false)
            setExameConsulta(null)
            fetchCampanha()
            onUpdate()
          }}
        />
      )}

      {/* Modal de Criar Consulta */}
      {showPacienteModal && (
        <PacienteModal
          onClose={() => setShowPacienteModal(false)}
          onSuccess={() => {
            setShowPacienteModal(false)
            toast.success('Paciente cadastrado com sucesso!')
            // Não precisa atualizar a campanha, mas pode atualizar se necessário
          }}
        />
      )}

      {showCriarConsulta && (
        <CriarConsultaCampanhaModal
          campanhaId={campanhaId}
          campanhaEspecialidade={campanha?.especialidade}
          campanhaHospitalId={campanha?.hospital_id}
          onClose={() => setShowCriarConsulta(false)}
          onSuccess={() => {
            setShowCriarConsulta(false)
            fetchCampanha()
            onUpdate()
          }}
        />
      )}

      {/* Modal de Detalhes da Consulta */}
      {selectedConsulta && consultaCompleta && (
        <ConsultaDetailsModal
          consulta={consultaCompleta}
          onClose={() => {
            setSelectedConsulta(null)
            setConsultaCompleta(null)
            // Atualizar lista ao fechar
            fetchCampanha()
            onUpdate()
          }}
          onEdit={async () => {
            // Recarregar consulta após edição
            if (selectedConsulta) {
              await handleVerDetalhesConsulta(selectedConsulta)
            }
            // Atualizar lista de consultas da campanha
            fetchCampanha()
            onUpdate()
          }}
          onStatusChange={async (novoStatus: string) => {
            if (selectedConsulta) {
              await handleStatusChange(selectedConsulta.id, novoStatus)
              // Recarregar consulta completa após mudança de status
              await handleVerDetalhesConsulta(selectedConsulta)
            }
          }}
          onUpdate={async () => {
            // Atualizar lista de consultas da campanha após qualquer ação
            await fetchCampanha()
            onUpdate()
            // Recarregar consulta completa se estiver aberta
            if (selectedConsulta) {
              await handleVerDetalhesConsulta(selectedConsulta)
            }
          }}
        />
      )}

      {/* Modal de Formulário de Cirurgia */}
      {showCirurgiaForm && cirurgiaConsulta && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/70 backdrop-blur-sm">
          <FormularioCirurgia
            consulta={cirurgiaConsulta}
            campanhaId={campanhaId}
            onClose={() => {
              setShowCirurgiaForm(false)
              setCirurgiaConsulta(null)
            }}
            onSuccess={() => {
              setShowCirurgiaForm(false)
              setCirurgiaConsulta(null)
              fetchCampanha()
              onUpdate()
            }}
            onStatusUpdate={(status) => {
              // Atualizar o status no estado local se necessário
              if (status === 'concluida') {
                toast.success('Cirurgia concluída com sucesso!')
              }
            }}
          />
        </div>
      )}


      {/* Modal de Edição de Fase - Versão Otimizada (apenas para campanhas de cirurgia) */}
      {editingFase && campanha?.tipo === 'cirurgias' && (() => {
        const consultaAtual = consultas.find(c => c.id === editingFase.consultaId)

        const handleAcaoRapida = async (fase: 'avaliacao' | 'exames', status: 'apto' | 'nao_apto') => {
          if (status === 'nao_apto') {
            if (!confirm(`Tem certeza que deseja marcar como NÃO APTO? ${fase === 'avaliacao' ? 'Isso bloqueará o avanço para a próxima fase.' : 'Isso bloqueará o avanço para cirurgia.'}`)) {
              return
            }
          }
          
          // Se marcou como APTO nos exames e já estava APTO na avaliação, avança automaticamente para cirurgia
          const novaFase = (fase === 'exames' && status === 'apto' && faseFormData.status_avaliacao === 'apto' && faseFormData.fase === 'exames_pre_operatorios') 
            ? 'cirurgia' 
            : faseFormData.fase
          
          const newData = {
            ...faseFormData,
            [`status_${fase}`]: status,
            fase: novaFase,
          }
          setFaseFormData(newData)
          
          // Salvar automaticamente
          try {
            const apiUrl = API_URL
            const response = await fetch(`${apiUrl}/campanhas/${campanhaId}/consultas/${editingFase.consultaId}/fase`, {
              method: 'PUT',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${token}`,
              },
              body: JSON.stringify(newData),
            })

            if (response.ok) {
              if (fase === 'exames' && status === 'apto' && faseFormData.status_avaliacao === 'apto' && novaFase === 'cirurgia') {
                toast.success('Status APTO salvo! Avançando automaticamente para fase de Cirurgia...')
              } else {
                toast.success(`Status atualizado para ${status === 'apto' ? 'APTO' : 'NÃO APTO'}!`)
              }
              fetchCampanha()
              onUpdate()
            } else {
              const error = await response.json()
              toast.error(error.message || 'Erro ao atualizar status')
            }
          } catch (error) {
            console.error('Erro ao atualizar fase:', error)
            toast.error('Erro ao atualizar status')
          }
        }

        const getFaseStatus = (fase: 'avaliacao' | 'exames') => {
          return faseFormData[`status_${fase}`] || 'pendente'
        }

        const getFaseIcon = (fase: 'avaliacao' | 'exames') => {
          const status = getFaseStatus(fase)
          if (status === 'apto') return <CheckCircle2 className="w-5 h-5" />
          if (status === 'nao_apto') return <XCircleIcon className="w-5 h-5" />
          return <Clock className="w-5 h-5" />
        }

        const getFaseColor = (fase: 'avaliacao' | 'exames') => {
          const status = getFaseStatus(fase)
          if (status === 'apto') return 'bg-green-500'
          if (status === 'nao_apto') return 'bg-red-500'
          if (fase === 'exames' && faseFormData.status_avaliacao !== 'apto') return 'bg-gray-300'
          return 'bg-yellow-500'
        }

        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/70 backdrop-blur-sm">
            <div className="bg-white rounded-lg shadow-lg max-w-2xl w-full max-h-[90vh] overflow-y-auto border-t-4 border-green-600">
              {/* Header */}
              <div className="border-b border-gray-200 px-6 py-4 flex justify-between items-center sticky top-0 bg-white z-10">
                <div>
                  <h2 className="text-lg font-semibold text-gray-900">Gerenciar Fases</h2>
                  {consultaAtual && (
                    <p className="text-sm text-gray-500 mt-1">
                      {consultaAtual.paciente.nome} • NIF: {consultaAtual.paciente.nif}
                    </p>
                  )}
                </div>
                <button
                  onClick={() => {
                    setEditingFase(null)
                    setExpandedFase(null)
                    setShowObservacoes({ avaliacao: false, exames: false })
                  }}
                  className="text-gray-400 hover:text-gray-600 transition-colors p-1"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-6 space-y-4">
                {/* Timeline Compacta */}
                <div className="flex items-center justify-between bg-gradient-to-r from-purple-50 to-indigo-50 rounded-lg p-4">
                  {/* Fase 1 */}
                  <div 
                    className={`flex-1 text-center cursor-pointer transition-all ${expandedFase === 'avaliacao' ? 'scale-105' : ''}`}
                    onClick={() => setExpandedFase(expandedFase === 'avaliacao' ? null : 'avaliacao')}
                  >
                    <div className={`w-14 h-14 rounded-full mx-auto mb-2 flex items-center justify-center ${getFaseColor('avaliacao')} text-white shadow-lg`}>
                      {getFaseIcon('avaliacao')}
                    </div>
                    <p className="text-xs font-semibold text-gray-900">Avaliação</p>
                    <p className={`text-xs mt-1 px-2 py-0.5 rounded inline-block ${getStatusFaseColor(getFaseStatus('avaliacao'))}`}>
                      {getStatusFaseLabel(getFaseStatus('avaliacao'))}
                    </p>
                  </div>
                  
                  <ChevronRight className="w-5 h-5 text-gray-400 mx-1" />
                  
                  {/* Fase 2 */}
                  <div 
                    className={`flex-1 text-center cursor-pointer transition-all ${expandedFase === 'exames' ? 'scale-105' : ''} ${faseFormData.status_avaliacao !== 'apto' ? 'opacity-50' : ''}`}
                    onClick={() => faseFormData.status_avaliacao === 'apto' && setExpandedFase(expandedFase === 'exames' ? null : 'exames')}
                  >
                    <div className={`w-14 h-14 rounded-full mx-auto mb-2 flex items-center justify-center ${getFaseColor('exames')} text-white shadow-lg`}>
                      {getFaseIcon('exames')}
                    </div>
                    <p className="text-xs font-semibold text-gray-900">Exames</p>
                    <p className={`text-xs mt-1 px-2 py-0.5 rounded inline-block ${getStatusFaseColor(getFaseStatus('exames'))}`}>
                      {getStatusFaseLabel(getFaseStatus('exames'))}
                    </p>
                  </div>
                  
                  <ChevronRight className="w-5 h-5 text-gray-400 mx-1" />
                  
                  {/* Fase 3 */}
                  <div 
                    className={`flex-1 text-center cursor-pointer transition-all ${faseFormData.status_avaliacao === 'apto' && faseFormData.status_exames === 'apto' ? '' : 'opacity-50'}`}
                    onClick={() => {
                      if (faseFormData.status_avaliacao === 'apto' && faseFormData.status_exames === 'apto') {
                        setFaseFormData({ ...faseFormData, fase: 'cirurgia' })
                        setExpandedFase(null)
                      }
                    }}
                    title={faseFormData.status_avaliacao === 'apto' && faseFormData.status_exames === 'apto' ? 'Clique para avançar para Cirurgia' : 'Complete as fases anteriores como APTO'}
                  >
                    <div className={`w-14 h-14 rounded-full mx-auto mb-2 flex items-center justify-center ${faseFormData.fase === 'cirurgia' && faseFormData.status_avaliacao === 'apto' && faseFormData.status_exames === 'apto' ? 'bg-green-500' : faseFormData.status_exames === 'apto' ? 'bg-yellow-500' : 'bg-gray-300'} text-white shadow-lg`}>
                      {faseFormData.fase === 'cirurgia' && faseFormData.status_avaliacao === 'apto' && faseFormData.status_exames === 'apto' ? <CheckCircle2 className="w-5 h-5" /> : faseFormData.status_exames === 'apto' ? <Clock className="w-5 h-5" /> : <XCircleIcon className="w-5 h-5" />}
                    </div>
                    <p className="text-xs font-semibold text-gray-900">Cirurgia</p>
                    <p className={`text-xs mt-1 px-2 py-0.5 rounded inline-block ${faseFormData.fase === 'cirurgia' ? 'bg-blue-100 text-blue-800' : 'bg-gray-100 text-gray-600'}`}>
                      {faseFormData.fase === 'cirurgia' ? 'Agendada' : 'Aguardando'}
                    </p>
                  </div>
                </div>

                {/* Card da Fase Expandida */}
                {expandedFase && (
                  <div className="border-2 border-purple-200 rounded-lg p-5 bg-gradient-to-br from-purple-50 to-indigo-50">
                    {expandedFase === 'avaliacao' && (
                      <>
                        <div className="flex items-center gap-3 mb-4">
                          <Target className="w-5 h-5 text-purple-600" />
                          <h3 className="text-base font-bold text-gray-900">1. Avaliação Médica</h3>
                        </div>
                        
                        {getFaseStatus('avaliacao') === 'pendente' ? (
                          <div className="space-y-3">
                            <p className="text-sm text-gray-600 mb-4">Marque o paciente como APTO ou NÃO APTO:</p>
                            <div className="grid grid-cols-2 gap-3">
                              <button
                                onClick={() => handleAcaoRapida('avaliacao', 'apto')}
                                className="px-6 py-4 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-all transform hover:scale-105 shadow-lg flex items-center justify-center gap-2 font-semibold text-base"
                              >
                                <CheckCircle2 className="w-5 h-5" />
                                APTO
                              </button>
                              <button
                                onClick={() => handleAcaoRapida('avaliacao', 'nao_apto')}
                                className="px-6 py-4 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-all transform hover:scale-105 shadow-lg flex items-center justify-center gap-2 font-semibold text-base"
                              >
                                <XCircleIcon className="w-5 h-5" />
                                NÃO APTO
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="space-y-3">
                            <div className={`px-4 py-3 rounded-lg ${getFaseStatus('avaliacao') === 'apto' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'} flex items-center gap-2`}>
                              {getFaseIcon('avaliacao')}
                              <span className="font-semibold">Status: {getStatusFaseLabel(getFaseStatus('avaliacao'))}</span>
                            </div>
                            <button
                              onClick={() => setShowObservacoes({ ...showObservacoes, avaliacao: !showObservacoes.avaliacao })}
                              className="w-full px-4 py-2 text-sm border border-gray-300 rounded-lg hover:bg-white transition-colors flex items-center justify-between"
                            >
                              <span>{showObservacoes.avaliacao ? 'Ocultar' : 'Mostrar'} Observações</span>
                              <ChevronRight className={`w-4 h-4 transition-transform ${showObservacoes.avaliacao ? 'rotate-90' : ''}`} />
                            </button>
                            {showObservacoes.avaliacao && (
                              <textarea
                                value={faseFormData.observacoes_avaliacao}
                                onChange={(e) => setFaseFormData({ ...faseFormData, observacoes_avaliacao: e.target.value })}
                                rows={3}
                                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-purple-500 outline-none text-sm"
                                placeholder="Adicionar observações..."
                              />
                            )}
                          </div>
                        )}
                      </>
                    )}

                    {expandedFase === 'exames' && (
                      <>
                        {faseFormData.status_avaliacao !== 'apto' ? (
                          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                            <p className="text-sm text-yellow-800 flex items-center gap-2">
                              <AlertCircle className="w-5 h-5" />
                              Complete a Fase 1 (Avaliação Médica) como APTO para desbloquear esta fase.
                            </p>
                          </div>
                        ) : (
                          <>
                            <div className="flex items-center gap-3 mb-4">
                              <FlaskConical className="w-5 h-5 text-indigo-600" />
                              <h3 className="text-base font-bold text-gray-900">2. Exames Pré-operatórios</h3>
                            </div>
                            
                            {getFaseStatus('exames') === 'pendente' ? (
                              <div className="space-y-3">
                                <p className="text-sm text-gray-600 mb-4">Marque o paciente como APTO ou NÃO APTO:</p>
                                <div className="grid grid-cols-2 gap-3">
                                  <button
                                    onClick={() => handleAcaoRapida('exames', 'apto')}
                                    className="px-6 py-4 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-all transform hover:scale-105 shadow-lg flex items-center justify-center gap-2 font-semibold text-base"
                                  >
                                    <CheckCircle2 className="w-5 h-5" />
                                    APTO
                                  </button>
                                  <button
                                    onClick={() => handleAcaoRapida('exames', 'nao_apto')}
                                    className="px-6 py-4 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-all transform hover:scale-105 shadow-lg flex items-center justify-center gap-2 font-semibold text-base"
                                  >
                                    <XCircleIcon className="w-5 h-5" />
                                    NÃO APTO
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <div className="space-y-3">
                                <div className={`px-4 py-3 rounded-lg ${getFaseStatus('exames') === 'apto' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'} flex items-center gap-2`}>
                                  {getFaseIcon('exames')}
                                  <span className="font-semibold">Status: {getStatusFaseLabel(getFaseStatus('exames'))}</span>
                                </div>
                                <button
                                  onClick={() => setShowObservacoes({ ...showObservacoes, exames: !showObservacoes.exames })}
                                  className="w-full px-4 py-2 text-sm border border-gray-300 rounded-lg hover:bg-white transition-colors flex items-center justify-between"
                                >
                                  <span>{showObservacoes.exames ? 'Ocultar' : 'Mostrar'} Observações</span>
                                  <ChevronRight className={`w-4 h-4 transition-transform ${showObservacoes.exames ? 'rotate-90' : ''}`} />
                                </button>
                                {showObservacoes.exames && (
                                  <textarea
                                    value={faseFormData.observacoes_exames}
                                    onChange={(e) => setFaseFormData({ ...faseFormData, observacoes_exames: e.target.value })}
                                    rows={3}
                                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none text-sm"
                                    placeholder="Observações dos exames e avaliação de anestesia..."
                                  />
                                )}
                              </div>
                            )}
                          </>
                        )}
                      </>
                    )}

                    {expandedFase === 'cirurgia' && (
                      <>
                        {faseFormData.status_avaliacao !== 'apto' || faseFormData.status_exames !== 'apto' ? (
                          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                            <p className="text-sm text-yellow-800 flex items-center gap-2">
                              <AlertCircle className="w-5 h-5" />
                              Complete as fases anteriores (Avaliação e Exames) como APTO para desbloquear esta fase.
                            </p>
                          </div>
                        ) : (
                          <>
                            <div className="flex items-center gap-3 mb-4">
                              <Scissors className="w-5 h-5 text-pink-600" />
                              <h3 className="text-base font-bold text-gray-900">3. Cirurgia</h3>
                            </div>
                            
                            <div className="space-y-3">
                              <div className={`border rounded-lg p-4 ${
                                faseFormData.status_cirurgia === 'concluida' 
                                  ? 'bg-green-50 border-green-200' 
                                  : faseFormData.status_cirurgia === 'em_andamento'
                                  ? 'bg-blue-50 border-blue-200'
                                  : faseFormData.status_cirurgia === 'agendada'
                                  ? 'bg-purple-50 border-purple-200'
                                  : 'bg-yellow-50 border-yellow-200'
                              }`}>
                                <div className="flex items-center justify-between mb-2">
                                  <p className="text-sm font-semibold text-gray-900">
                                    Status da Cirurgia:
                                  </p>
                                  <span className={`px-2 py-1 rounded text-xs font-medium ${getStatusCirurgiaColor(faseFormData.status_cirurgia)}`}>
                                    {getStatusCirurgiaLabel(faseFormData.status_cirurgia)}
                                  </span>
                                </div>
                                <p className="text-xs text-gray-700">
                                  {faseFormData.status_cirurgia === 'pendente' 
                                    ? 'A cirurgia está aguardando agendamento. Preencha o formulário para registrar os detalhes.' 
                                    : faseFormData.status_cirurgia === 'agendada' 
                                    ? 'A cirurgia está agendada. Preencha o formulário para registrar os detalhes do procedimento.'
                                    : faseFormData.status_cirurgia === 'em_andamento'
                                    ? 'A cirurgia está em andamento. Atualize o status no formulário quando concluir.'
                                    : faseFormData.status_cirurgia === 'concluida'
                                    ? '✓ Cirurgia concluída com sucesso!'
                                    : 'Cirurgia cancelada.'}
                                </p>
                              </div>
                              
                              <p className="text-sm text-gray-600">
                                <strong>Para atualizar o status:</strong> Preencha o formulário de cirurgia e selecione o status apropriado (Agendada, Em Andamento, Concluída, etc.).
                              </p>
                            </div>
                          </>
                        )}
                      </>
                    )}
                  </div>
                )}

                {/* Ações Adicionais */}
                <div className="border-t border-gray-200 pt-4 space-y-3">
                  {faseFormData.fase === 'cirurgia' && faseFormData.status_avaliacao === 'apto' && faseFormData.status_exames === 'apto' && (
                    <button
                      type="button"
                      onClick={() => {
                        const consultaAtual = consultas.find(c => c.id === editingFase.consultaId)
                        if (consultaAtual) {
                          setCirurgiaConsulta(consultaAtual)
                          setShowCirurgiaForm(true)
                        }
                      }}
                      className="w-full px-4 py-3 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors flex items-center justify-center gap-2 font-semibold shadow-lg"
                    >
                      <Scissors className="w-5 h-5" />
                      Preencher Formulário de Cirurgia
                    </button>
                  )}

                </div>

                {/* Botões de Ação */}
                <div className="flex items-center justify-end gap-3 pt-4 border-t border-gray-200">
                  <button
                    onClick={() => {
                      setEditingFase(null)
                      setExpandedFase(null)
                      setShowObservacoes({ avaliacao: false, exames: false })
                    }}
                    className="px-5 py-2.5 text-sm border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors font-medium"
                  >
                    Fechar
                  </button>
                  <button
                    onClick={() => {
                      handleAtualizarFase(editingFase.consultaId)
                      setEditingFase(null)
                      setExpandedFase(null)
                      setShowObservacoes({ avaliacao: false, exames: false })
                    }}
                    className="px-5 py-2.5 text-sm bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors flex items-center gap-2 font-semibold shadow-lg"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    Salvar
                  </button>
                </div>
              </div>
            </div>
          </div>
        )
      })()}

      {/* Modal para solicitar províncias */}
      {showProvinciaModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/80 backdrop-blur-sm">
          <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-hidden">
            <div className="bg-gradient-to-r from-blue-600 to-blue-700 px-6 py-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <MapPin className="w-6 h-6 text-white" />
                <h2 className="text-xl font-bold text-white">Informar Província de Residência</h2>
              </div>
              <button
                onClick={() => {
                  setShowProvinciaModal(false)
                  setConsultasSemProvincia([])
                  setProvinciasSelecionadas({})
                }}
                className="text-white/80 hover:text-white transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto max-h-[calc(90vh-140px)]">
              <div className="mb-4 p-4 bg-amber-50 border border-amber-200 rounded-lg">
                <p className="text-sm text-amber-900">
                  <strong>Atenção:</strong> Algumas consultas não possuem província de residência cadastrada. 
                  Por favor, informe a província para cada paciente abaixo.
                </p>
              </div>

              <div className="space-y-4">
                {consultasSemProvincia.map((consulta) => (
                  <div key={consulta.consulta_id} className="border border-gray-200 rounded-lg p-4">
                    <div className="mb-3">
                      <p className="font-semibold text-gray-900">{consulta.paciente_nome}</p>
                      <p className="text-sm text-gray-600">NIF: {consulta.paciente_nif}</p>
                    </div>
                    <Select
                      label="Província de Residência *"
                      value={provinciasSelecionadas[consulta.consulta_id] || ''}
                      onChange={(e) => {
                        setProvinciasSelecionadas(prev => ({
                          ...prev,
                          [consulta.consulta_id]: e.target.value
                        }))
                      }}
                      icon={<MapPin className="w-4 h-4" />}
                      required
                    >
                      <option value="">Selecione a província</option>
                      {provincias.map((provincia) => (
                        <option key={provincia.id} value={provincia.codigo}>
                          {provincia.nome}
                        </option>
                      ))}
                    </Select>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-end gap-3 mt-6 pt-4 border-t border-gray-200">
                <button
                  onClick={() => {
                    setShowProvinciaModal(false)
                    setConsultasSemProvincia([])
                    setProvinciasSelecionadas({})
                  }}
                  className="px-5 py-2.5 text-sm border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors font-medium"
                >
                  Cancelar
                </button>
                <button
                  onClick={async () => {
                    // Verificar se todas as províncias foram selecionadas
                    const todasSelecionadas = consultasSemProvincia.every(
                      consulta => provinciasSelecionadas[consulta.consulta_id]
                    )
                    
                    if (!todasSelecionadas) {
                      toast.error('Por favor, selecione a província para todos os pacientes')
                      return
                    }

                    // Preparar array de províncias para enviar
                    const provinciasParaEnviar = consultasSemProvincia.map(consulta => ({
                      consulta_id: consulta.consulta_id,
                      provincia_residencia: provinciasSelecionadas[consulta.consulta_id]
                    }))

                    // Fechar modal e adicionar consultas com províncias
                    setShowProvinciaModal(false)
                    await handleAdicionarConsultas(provinciasParaEnviar)
                    setConsultasSemProvincia([])
                    setProvinciasSelecionadas({})
                  }}
                  className="px-5 py-2.5 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors flex items-center gap-2 font-semibold shadow-lg"
                >
                  <CheckCircle className="w-4 h-4" />
                  Confirmar e Adicionar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Confirmação para Remover Consulta */}
      {removerConsultaConfirm.isOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 max-w-md w-full mx-4 shadow-xl">
            <div className="flex items-center gap-3 mb-4">
              <div className="bg-red-100 p-2 rounded-full">
                <AlertCircle className="w-6 h-6 text-red-600" />
              </div>
              <h3 className="text-lg font-bold text-gray-900">Remover Consulta da Campanha</h3>
            </div>
            <p className="text-gray-600 mb-6">
              Tem certeza que deseja remover esta consulta da campanha? Esta ação irá desvincular a consulta da campanha, mas não excluirá a consulta.
            </p>
            <div className="flex items-center justify-end gap-3">
              <button
                onClick={() => setRemoverConsultaConfirm({ isOpen: false, consultaId: null })}
                className="px-4 py-2 text-sm border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors font-medium"
              >
                Cancelar
              </button>
              <button
                onClick={confirmarRemoverConsulta}
                className="px-4 py-2 text-sm bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors font-medium flex items-center gap-2"
              >
                <Trash2 className="w-4 h-4" />
                Remover
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

