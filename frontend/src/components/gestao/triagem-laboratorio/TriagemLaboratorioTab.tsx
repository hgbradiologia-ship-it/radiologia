'use client'

import React, { useState, useEffect, useCallback } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { API_URL } from '@/config/api'
import { formatDate } from '@/utils'
import { toast } from '@/components/ui/Toast'
import { 
  Search, Filter, CheckCircle, Calendar, XCircle, Clock, AlertCircle, 
  User, FlaskConical, Stethoscope, Building2, ChevronLeft, ChevronRight,
  Loader2, Users, CheckCircle2, CalendarDays, Ban, Eye, FileText, Download,
  ChevronDown, ChevronUp, Plus
} from 'lucide-react'
import Select from '@/components/ui/Select'
import ConfirmDialog from '@/components/ui/ConfirmDialog'
import AgendarExameModal from './AgendarExameModal'
import RecusarExameModal from './RecusarExameModal'
import SolicitarExameTriagemModal from './SolicitarExameTriagemModal'

interface SolicitacaoExame {
  id: number
  paciente_id: number
  exame_id: number
  medico_solicitante_id?: number
  data_solicitacao: string
  status: string
  urgente: boolean
  observacoes?: string
  paciente?: {
    id: number
    nome: string
    nif: string
    telefone?: string
  }
  exame?: {
    id: number
    nome: string
    codigo?: string
    valor?: number
  }
  medico_solicitante?: {
    id: number
    nome: string
    especialidade?: string
  }
  consulta?: {
    id: number
    data_consulta: string
  }
  atendimento?: {
    id: number
    data_atendimento: string
  }
  hospital?: {
    id: number
    nome: string
  }
  bulk_group_id?: string
  numero_rupe?: string
  numero_dc?: string
  valor_rupe?: number
  codigo_imposto_rupe?: string
  data_vencimento_rupe?: string
  rupe_gerado?: boolean
  estado_rupe?: string
  data_geracao_rupe?: string
}

export default function TriagemLaboratorioTab() {
  const { token, user } = useAuth()
  const [solicitacoes, setSolicitacoes] = useState<SolicitacaoExame[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [filters, setFilters] = useState({
    urgente: '',
    data_solicitacao: '',
    paciente_id: '',
  })
  const [currentPage, setCurrentPage] = useState(1)
  const [pagination, setPagination] = useState({
    current_page: 1,
    last_page: 1,
    per_page: 15,
    total: 0,
  })
  const [estatisticas, setEstatisticas] = useState({
    solicitado_medico: 0,
    aceite_laboratorio: 0,
    agendado_laboratorio: 0,
    nao_realizado_indisponibilidade: 0,
    em_processamento: 0,
    concluido: 0,
    total: 0,
  })
  const [examesSelecionados, setExamesSelecionados] = useState<Set<number>>(new Set())
  const [showAgendarModal, setShowAgendarModal] = useState(false)
  const [showRecusarModal, setShowRecusarModal] = useState(false)
  const [showSolicitarModal, setShowSolicitarModal] = useState(false)
  const [solicitacaoAcao, setSolicitacaoAcao] = useState<SolicitacaoExame | null>(null)
  const [solicitacoesAcaoMassa, setSolicitacoesAcaoMassa] = useState<SolicitacaoExame[]>([])
  const [abaAtiva, setAbaAtiva] = useState<'todos' | 'pendentes' | 'aceitos' | 'agendados' | 'recusados'>('pendentes')
  const [gruposExpandidos, setGruposExpandidos] = useState<Set<string>>(new Set())
  const [cardsEstatisticasExpandidos, setCardsEstatisticasExpandidos] = useState(false)

  const fetchSolicitacoes = useCallback(async () => {
    try {
      setLoading(true)
      const params = new URLSearchParams()
      params.append('per_page', '15')
      params.append('page', currentPage.toString())
      
      if (searchTerm) {
        params.append('search', searchTerm)
      }
      if (filters.urgente) {
        params.append('urgente', filters.urgente)
      }
      if (filters.data_solicitacao) {
        params.append('data_solicitacao', filters.data_solicitacao)
      }
      if (filters.paciente_id) {
        params.append('paciente_id', filters.paciente_id)
      }

      // Adicionar filtro de status baseado na aba ativa
      if (abaAtiva === 'pendentes') {
        params.append('status', 'solicitado_medico')
      } else if (abaAtiva === 'aceitos') {
        params.append('status', 'aceite_laboratorio')
      } else if (abaAtiva === 'agendados') {
        params.append('status', 'agendado_laboratorio')
      } else if (abaAtiva === 'recusados') {
        params.append('status', 'nao_realizado_indisponibilidade')
      }
      // Se for 'todos', não adiciona filtro de status

      const url = `${API_URL}/triagem-laboratorio?${params.toString()}`

      const response = await fetch(url, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      })

      if (response.ok) {
        const data = await response.json()
        const solicitacoesList = data.data || []
        setSolicitacoes(solicitacoesList)
        const currentPageFromBackend = data.current_page || 1
        setPagination({
          current_page: currentPageFromBackend,
          last_page: data.last_page || 1,
          per_page: data.per_page || 15,
          total: data.total || 0,
        })
        // Sincronizar currentPage com a resposta do backend
        setCurrentPage(currentPageFromBackend)
        // Garantir que todos os grupos começam colapsados
        setGruposExpandidos(new Set())
      } else {
        toast.error('Erro ao carregar exames para triagem')
      }
    } catch (error) {
      toast.error('Erro ao carregar exames para triagem')
    } finally {
      setLoading(false)
    }
  }, [token, currentPage, searchTerm, filters, abaAtiva])

  const fetchEstatisticas = useCallback(async () => {
    try {
      const response = await fetch(`${API_URL}/triagem-laboratorio/estatisticas`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      })

      if (response.ok) {
        const data = await response.json()
        setEstatisticas(data)
      }
    } catch (error) {
      // Silencioso: estatísticas são opcionais
    }
  }, [token])

  useEffect(() => {
    fetchSolicitacoes()
    fetchEstatisticas()
  }, [fetchSolicitacoes, fetchEstatisticas])

  const handleAceitar = async (id: number) => {
    try {
      const response = await fetch(`${API_URL}/triagem-laboratorio/${id}/aceitar`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
      })

      if (response.ok) {
        const data = await response.json()
        let mensagem = data.message || 'Exame aceito com sucesso!'
        
        // Se RUPE foi gerado, adicionar informação na mensagem
        if (data.rupe && data.rupe.success && data.rupe.numero_rupe) {
          mensagem += ` RUPE: ${data.rupe.numero_rupe}`
        }
        
        toast.success(mensagem)
        fetchSolicitacoes()
        fetchEstatisticas()
        setExamesSelecionados(new Set())
      } else {
        const errorData = await response.json()
        toast.error(errorData.message || 'Erro ao aceitar exame')
      }
    } catch (error) {
      toast.error('Erro ao aceitar exame')
    }
  }

  const handleAceitarMassa = async () => {
    if (examesSelecionados.size === 0) {
      toast.error('Selecione pelo menos um exame')
      return
    }

    try {
      const response = await fetch(`${API_URL}/triagem-laboratorio/massa`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          solicitacao_ids: Array.from(examesSelecionados),
          acao: 'aceitar',
        }),
      })

      if (response.ok) {
        const data = await response.json()
        let mensagem = data.message || 'Exames aceitos com sucesso!'
        
        // Se RUPE foi gerado, adicionar informação na mensagem
        if (data.rupe && data.rupe.success && data.rupe.numero_rupe) {
          mensagem += ` RUPE: ${data.rupe.numero_rupe}`
        }
        
        toast.success(mensagem)
        fetchSolicitacoes()
        fetchEstatisticas()
        setExamesSelecionados(new Set())
      } else {
        const errorData = await response.json()
        toast.error(errorData.message || 'Erro ao aceitar exames')
      }
    } catch (error) {
      toast.error('Erro ao aceitar exames')
    }
  }

  const handleAgendar = (solicitacao: SolicitacaoExame) => {
    setSolicitacaoAcao(solicitacao)
    setSolicitacoesAcaoMassa([])
    setShowAgendarModal(true)
  }

  const handleAgendarMassa = () => {
    if (examesSelecionados.size === 0) {
      toast.error('Selecione pelo menos um exame')
      return
    }

    const selecionadas = solicitacoes.filter(s => examesSelecionados.has(s.id))
    setSolicitacoesAcaoMassa(selecionadas)
    setSolicitacaoAcao(null)
    setShowAgendarModal(true)
  }

  const handleRecusar = (solicitacao: SolicitacaoExame) => {
    setSolicitacaoAcao(solicitacao)
    setSolicitacoesAcaoMassa([])
    setShowRecusarModal(true)
  }

  const handleRecusarMassa = () => {
    if (examesSelecionados.size === 0) {
      toast.error('Selecione pelo menos um exame')
      return
    }

    const selecionadas = solicitacoes.filter(s => examesSelecionados.has(s.id))
    setSolicitacoesAcaoMassa(selecionadas)
    setSolicitacaoAcao(null)
    setShowRecusarModal(true)
  }

  const handleImprimirRequisicao = async (solicitacaoId: number) => {
    try {
      const apiUrl = API_URL || 'http://localhost:8001/api'
      const url = `${apiUrl}/solicitacoes-exames/${solicitacaoId}/requisicao`
      
      // Usar fetch com autenticação para obter o PDF
      const response = await fetch(url, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      })
      
      if (response.ok) {
        // Se a resposta for PDF, criar blob e abrir
        const blob = await response.blob()
        const blobUrl = window.URL.createObjectURL(blob)
        window.open(blobUrl, '_blank')
        // Limpar o blob URL após um tempo
        setTimeout(() => window.URL.revokeObjectURL(blobUrl), 100)
        toast.success('Requisição gerada com sucesso!')
      } else {
        const errorData = await response.json().catch(() => ({ message: 'Erro ao gerar requisição' }))
        toast.error(errorData.message || 'Erro ao imprimir requisição')
      }
    } catch (error) {
      toast.error('Erro ao imprimir requisição')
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
      if (abaAtiva !== 'todos' && abaAtiva !== 'pendentes') {
        const statusMap: Record<string, string> = {
          'aceitos': 'aceite_laboratorio',
          'agendados': 'agendado_laboratorio',
          'recusados': 'nao_realizado_indisponibilidade'
        }
        if (statusMap[abaAtiva]) {
          params.append('status', statusMap[abaAtiva])
        }
      } else if (abaAtiva === 'pendentes') {
        params.append('status', 'solicitado_medico')
      }
      
      if (filters.urgente) {
        params.append('urgente', filters.urgente)
      }
      
      if (filters.data_solicitacao) {
        params.append('data_solicitacao', filters.data_solicitacao)
      }
      
      if (searchTerm) {
        params.append('search', searchTerm)
      }

      const url = `${apiUrl}/triagem-laboratorio/listagem/pdf?${params.toString()}`
      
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
      const pdfUrl = window.URL.createObjectURL(blob)
      window.open(pdfUrl, '_blank')
      setTimeout(() => window.URL.revokeObjectURL(pdfUrl), 1000)
      
      toast.success('PDF gerado com sucesso!')
    } catch (error: any) {
      toast.error(error.message || 'Erro ao gerar PDF')
    }
  }

  const handleImprimirRequisicaoMassa = async () => {
    if (examesSelecionados.size === 0) {
      toast.error('Selecione pelo menos um exame')
      return
    }

    try {
      const apiUrl = API_URL || 'http://localhost:8001/api'
      const url = `${apiUrl}/solicitacoes-exames/requisicao-massa`
      
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          ids: Array.from(examesSelecionados),
        }),
      })

      if (response.ok) {
        // Criar blob e abrir em nova aba
        const blob = await response.blob()
        const urlBlob = window.URL.createObjectURL(blob)
        window.open(urlBlob, '_blank')
        // Limpar URL após um tempo
        setTimeout(() => window.URL.revokeObjectURL(urlBlob), 100)
        toast.success('Requisições geradas com sucesso!')
      } else {
        const errorData = await response.json().catch(() => ({ message: 'Erro ao gerar requisições' }))
        toast.error(errorData.message || 'Erro ao imprimir requisições')
      }
    } catch (error) {
      toast.error('Erro ao imprimir requisições')
    }
  }

  const toggleSelecao = (id: number) => {
    const novoSet = new Set(examesSelecionados)
    if (novoSet.has(id)) {
      novoSet.delete(id)
    } else {
      novoSet.add(id)
    }
    setExamesSelecionados(novoSet)
  }

  const toggleSelecionarTodos = () => {
    if (examesSelecionados.size === solicitacoes.length) {
      setExamesSelecionados(new Set())
    } else {
      setExamesSelecionados(new Set(solicitacoes.map(s => s.id)))
    }
  }

  const solicitacoesFiltradas = solicitacoes.filter(solicitacao => {
    // Filtro por termo de busca (o backend também faz isso, mas mantemos aqui para busca instantânea)
    if (searchTerm) {
      const termo = searchTerm.toLowerCase()
      const matchSearch = (
        solicitacao.paciente?.nome?.toLowerCase().includes(termo) ||
        solicitacao.paciente?.nif?.toLowerCase().includes(termo) ||
        solicitacao.exame?.nome?.toLowerCase().includes(termo) ||
        solicitacao.exame?.codigo?.toLowerCase().includes(termo) ||
        solicitacao.medico_solicitante?.nome?.toLowerCase().includes(termo)
      )
      if (!matchSearch) return false
    }
    
    // O backend já filtra por status, então não precisamos filtrar novamente aqui
    // Apenas retornar true para todos os itens que passaram pelo filtro de busca
    return true
  })

  // Agrupar solicitações por bulk_group_id (apenas na aba aceitos)
  const agruparSolicitacoes = (solicitacoes: SolicitacaoExame[]) => {
    if (abaAtiva !== 'aceitos') {
      // Se não for aba aceitos, retornar como array simples
      return solicitacoes.map(s => ({ tipo: 'item', item: s, grupo: null }))
    }

    const grupos: Record<string, SolicitacaoExame[]> = {}
    const semGrupo: SolicitacaoExame[] = []

    solicitacoes.forEach(solicitacao => {
      if (solicitacao.bulk_group_id) {
        if (!grupos[solicitacao.bulk_group_id]) {
          grupos[solicitacao.bulk_group_id] = []
        }
        grupos[solicitacao.bulk_group_id].push(solicitacao)
      } else {
        semGrupo.push(solicitacao)
      }
    })

    const resultado: Array<{ tipo: 'grupo' | 'item', grupo?: { id: string, items: SolicitacaoExame[] }, item?: SolicitacaoExame }> = []

    // Adicionar grupos (com mais de 1 item)
    Object.entries(grupos).forEach(([groupId, items]) => {
      if (items.length > 1) {
        resultado.push({ tipo: 'grupo', grupo: { id: groupId, items } })
      } else {
        // Se só tem 1 item no grupo, tratar como item individual
        semGrupo.push(...items)
      }
    })

    // Adicionar itens sem grupo
    semGrupo.forEach(item => {
      resultado.push({ tipo: 'item', item })
    })

    return resultado
  }

  const solicitacoesAgrupadas = agruparSolicitacoes(solicitacoesFiltradas)

  const getStatusBadge = (status: string) => {
    const statusConfig: Record<string, { icon: any; color: string; bgColor: string; label: string }> = {
      solicitado_medico: {
        icon: Clock,
        color: 'text-yellow-700',
        bgColor: 'bg-yellow-50',
        label: 'Pendente Triagem'
      },
      aceite_laboratorio: {
        icon: CheckCircle,
        color: 'text-green-700',
        bgColor: 'bg-green-50',
        label: 'Aceito'
      },
      agendado_laboratorio: {
        icon: Calendar,
        color: 'text-blue-700',
        bgColor: 'bg-blue-50',
        label: 'Agendado'
      },
      nao_realizado_indisponibilidade: {
        icon: Ban,
        color: 'text-red-700',
        bgColor: 'bg-red-50',
        label: 'Recusado'
      },
      em_processamento: {
        icon: FlaskConical,
        color: 'text-purple-700',
        bgColor: 'bg-purple-50',
        label: 'Em Processamento'
      },
      concluido: {
        icon: CheckCircle2,
        color: 'text-green-700',
        bgColor: 'bg-green-50',
        label: 'Concluído'
      },
    }

    const config = statusConfig[status] || {
      icon: AlertCircle,
      color: 'text-gray-700',
      bgColor: 'bg-gray-50',
      label: status
    }

    const Icon = config.icon
    return (
      <span className={`px-1.5 py-0.5 rounded text-[10px] font-medium flex items-center gap-1 ${config.bgColor} ${config.color}`}>
        <Icon className="w-2.5 h-2.5" />
        {config.label}
      </span>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white rounded-lg shadow">
        <button
          onClick={() => setCardsEstatisticasExpandidos(!cardsEstatisticasExpandidos)}
          className="w-full px-6 py-3 flex items-center justify-between hover:bg-gray-50 transition-colors"
        >
          <span className="text-sm font-medium text-gray-700">Estatísticas</span>
          {cardsEstatisticasExpandidos ? (
            <ChevronUp className="w-4 h-4 text-gray-500" />
          ) : (
            <ChevronDown className="w-4 h-4 text-gray-500" />
          )}
        </button>
        {cardsEstatisticasExpandidos && (
          <div className="p-6 pt-0">
            {/* Estatísticas */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="bg-yellow-50 rounded-lg p-4 border border-yellow-200">
                <div className="flex items-center gap-2">
                  <Clock className="w-5 h-5 text-yellow-600" />
                  <div>
                    <p className="text-xs text-yellow-700 font-medium">Pendentes</p>
                    <p className="text-2xl font-bold text-yellow-900">{estatisticas.solicitado_medico}</p>
                  </div>
                </div>
              </div>
              <div className="bg-green-50 rounded-lg p-4 border border-green-200">
                <div className="flex items-center gap-2">
                  <CheckCircle className="w-5 h-5 text-green-600" />
                  <div>
                    <p className="text-xs text-green-700 font-medium">Aceitos</p>
                    <p className="text-2xl font-bold text-green-900">{estatisticas.aceite_laboratorio}</p>
                  </div>
                </div>
              </div>
              <div className="bg-blue-50 rounded-lg p-4 border border-blue-200">
                <div className="flex items-center gap-2">
                  <Calendar className="w-5 h-5 text-blue-600" />
                  <div>
                    <p className="text-xs text-blue-700 font-medium">Agendados</p>
                    <p className="text-2xl font-bold text-blue-900">{estatisticas.agendado_laboratorio}</p>
                  </div>
                </div>
              </div>
              <div className="bg-red-50 rounded-lg p-4 border border-red-200">
                <div className="flex items-center gap-2">
                  <Ban className="w-5 h-5 text-red-600" />
                  <div>
                    <p className="text-xs text-red-700 font-medium">Recusados</p>
                    <p className="text-2xl font-bold text-red-900">{estatisticas.nao_realizado_indisponibilidade}</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Abas de Status */}
      <div className="bg-white rounded-lg shadow">
        <div className="border-b border-gray-200 flex items-center justify-between">
          <nav className="flex -mb-px">
            <button
              onClick={() => {
                setAbaAtiva('pendentes')
                setCurrentPage(1)
                setGruposExpandidos(new Set())
              }}
              className={`px-6 py-4 text-sm font-medium border-b-2 transition-colors ${
                abaAtiva === 'pendentes'
                  ? 'border-yellow-500 text-yellow-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4" />
                Pendentes
                {estatisticas.solicitado_medico > 0 && (
                  <span className={`px-2 py-0.5 rounded-full text-xs ${
                    abaAtiva === 'pendentes'
                      ? 'bg-yellow-100 text-yellow-800'
                      : 'bg-gray-100 text-gray-600'
                  }`}>
                    {estatisticas.solicitado_medico}
                  </span>
                )}
              </div>
            </button>
            <button
              onClick={() => {
                setAbaAtiva('aceitos')
                setCurrentPage(1)
                setGruposExpandidos(new Set())
              }}
              className={`px-6 py-4 text-sm font-medium border-b-2 transition-colors ${
                abaAtiva === 'aceitos'
                  ? 'border-green-500 text-green-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              <div className="flex items-center gap-2">
                <CheckCircle className="w-4 h-4" />
                Aceitos
                {estatisticas.aceite_laboratorio > 0 && (
                  <span className={`px-2 py-0.5 rounded-full text-xs ${
                    abaAtiva === 'aceitos'
                      ? 'bg-green-100 text-green-800'
                      : 'bg-gray-100 text-gray-600'
                  }`}>
                    {estatisticas.aceite_laboratorio}
                  </span>
                )}
              </div>
            </button>
            <button
              onClick={() => {
                setAbaAtiva('agendados')
                setCurrentPage(1)
                setGruposExpandidos(new Set())
              }}
              className={`px-6 py-4 text-sm font-medium border-b-2 transition-colors ${
                abaAtiva === 'agendados'
                  ? 'border-blue-500 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4" />
                Agendados
                {estatisticas.agendado_laboratorio > 0 && (
                  <span className={`px-2 py-0.5 rounded-full text-xs ${
                    abaAtiva === 'agendados'
                      ? 'bg-blue-100 text-blue-800'
                      : 'bg-gray-100 text-gray-600'
                  }`}>
                    {estatisticas.agendado_laboratorio}
                  </span>
                )}
              </div>
            </button>
            <button
              onClick={() => {
                setAbaAtiva('recusados')
                setCurrentPage(1)
                setGruposExpandidos(new Set())
              }}
              className={`px-6 py-4 text-sm font-medium border-b-2 transition-colors ${
                abaAtiva === 'recusados'
                  ? 'border-red-500 text-red-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              <div className="flex items-center gap-2">
                <Ban className="w-4 h-4" />
                Recusados
                {estatisticas.nao_realizado_indisponibilidade > 0 && (
                  <span className={`px-2 py-0.5 rounded-full text-xs ${
                    abaAtiva === 'recusados'
                      ? 'bg-red-100 text-red-800'
                      : 'bg-gray-100 text-gray-600'
                  }`}>
                    {estatisticas.nao_realizado_indisponibilidade}
                  </span>
                )}
              </div>
            </button>
            <button
              onClick={() => {
                setAbaAtiva('todos')
                setCurrentPage(1)
                setGruposExpandidos(new Set())
              }}
              className={`px-6 py-4 text-sm font-medium border-b-2 transition-colors ${
                abaAtiva === 'todos'
                  ? 'border-gray-500 text-gray-700'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4" />
                Todos
              </div>
            </button>
          </nav>
          <div className="flex items-center gap-2 px-4">
            <button
              onClick={() => setShowSolicitarModal(true)}
              className="px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-2 bg-green-600 text-white hover:bg-green-700"
              title="Solicitar novo exame"
            >
              <Plus className="w-4 h-4" />
              Nova Solicitação
            </button>
            <button
              onClick={gerarPDFListagem}
              disabled={solicitacoes.length === 0}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-2 ${
                solicitacoes.length === 0
                  ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                  : 'bg-red-600 text-white hover:bg-red-700'
              }`}
              title="Gerar PDF de listagem de triagem"
            >
              <FileText className="w-4 h-4" />
              PDF Listagem
            </button>
          </div>
        </div>
      </div>

      {/* Filtros e Ações */}
      <div className="bg-white rounded-lg shadow p-3">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">Buscar</label>
            <div className="relative">
              <Search className="absolute left-2 top-1/2 transform -translate-y-1/2 text-gray-400 w-3.5 h-3.5" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Paciente, exame, médico..."
                className="w-full pl-8 pr-3 py-1.5 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">Urgente</label>
            <Select
              value={filters.urgente}
              onChange={(e) => setFilters({ ...filters, urgente: e.target.value })}
              options={[
                { value: '', label: 'Todos' },
                { value: 'true', label: 'Sim' },
                { value: 'false', label: 'Não' },
              ]}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">Data Solicitação</label>
            <input
              type="date"
              value={filters.data_solicitacao}
              onChange={(e) => setFilters({ ...filters, data_solicitacao: e.target.value })}
              className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
            />
          </div>
          <div className="flex items-end gap-2">
            <button
              onClick={() => {
                setSearchTerm('')
                setFilters({ urgente: '', data_solicitacao: '', paciente_id: '' })
              }}
              className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-colors"
            >
              Limpar
            </button>
          </div>
        </div>
        {/* Ações em Massa */}
        {examesSelecionados.size > 0 && (
          <div className="mt-3 p-3 bg-blue-50 rounded-lg border border-blue-200">
                <div className="flex items-center justify-between">
                  <p className="text-sm text-blue-700">
                    <strong>{examesSelecionados.size}</strong> exame(s) selecionado(s)
                  </p>
                  <div className="flex gap-2">
                    <button
                      onClick={handleImprimirRequisicaoMassa}
                      className="px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-colors text-sm font-medium flex items-center gap-2"
                    >
                      <FileText className="w-4 h-4" />
                      Imprimir Requisições
                    </button>
                    <button
                      onClick={handleAceitarMassa}
                      className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors text-sm font-medium flex items-center gap-2"
                    >
                      <CheckCircle className="w-4 h-4" />
                      Aceitar Selecionados
                    </button>
                    <button
                      onClick={handleAgendarMassa}
                      className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm font-medium flex items-center gap-2"
                    >
                      <CalendarDays className="w-4 h-4" />
                      Agendar Selecionados
                    </button>
                    <button
                      onClick={handleRecusarMassa}
                      className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors text-sm font-medium flex items-center gap-2"
                    >
                      <Ban className="w-4 h-4" />
                      Recusar Selecionados
                    </button>
                  </div>
                </div>
              </div>
            )}
      </div>

      {/* Tabela */}
      <div className="bg-white rounded-lg shadow overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-8 h-8 animate-spin text-green-600" />
          </div>
        ) : solicitacoesFiltradas.length === 0 ? (
          <div className="text-center py-12">
            <AlertCircle className="w-12 h-12 text-gray-400 mx-auto mb-4" />
            <p className="text-gray-600">
              {abaAtiva === 'pendentes' && 'Nenhum exame pendente de triagem encontrado'}
              {abaAtiva === 'aceitos' && 'Nenhum exame aceito encontrado'}
              {abaAtiva === 'agendados' && 'Nenhum exame agendado encontrado'}
              {abaAtiva === 'recusados' && 'Nenhum exame recusado encontrado'}
              {abaAtiva === 'todos' && 'Nenhum exame encontrado'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full divide-y divide-gray-200 table-auto">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-2 py-2 text-left w-10">
                    <input
                      type="checkbox"
                      checked={examesSelecionados.size === solicitacoesFiltradas.length && solicitacoesFiltradas.length > 0}
                      onChange={toggleSelecionarTodos}
                      className="rounded border-gray-300 text-green-600 focus:ring-green-500"
                    />
                  </th>
                  <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-24">
                    REQUISIÇÃO
                  </th>
                  <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-48">
                    PACIENTE
                  </th>
                  <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-48">
                    EXAME
                  </th>
                  <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-40">
                    MÉDICO
                  </th>
                  <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-32">
                    DATA
                  </th>
                  <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-36">
                    STATUS
                  </th>
                  <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-32">
                    RUPE
                  </th>
                  <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-24">
                    URGENTE
                  </th>
                  <th className="px-3 py-2 text-right text-xs font-medium text-gray-500 uppercase tracking-wider w-40">
                    AÇÕES
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {solicitacoesAgrupadas.map((item, index) => {
                  if (item.tipo === 'grupo' && item.grupo) {
                    // Renderizar cabeçalho do grupo
                    const grupo = item.grupo
                    const primeiroItem = grupo.items[0]
                    // Calcular valor total: quando um grupo é aceito, todos os itens recebem o mesmo valor_rupe (total do grupo)
                    // Então usamos o valor_rupe do primeiro item como total
                    // Se não tiver RUPE, tentar somar valores dos exames individuais (se disponível)
                    const totalValor = primeiroItem.valor_rupe 
                      ? primeiroItem.valor_rupe // Se tem RUPE, o valor_rupe já é o total do grupo
                      : grupo.items.reduce((sum, s) => sum + ((s.exame as any)?.valor || 0), 0) // Caso contrário, tentar somar valores dos exames
                    const rupeComum = grupo.items.find(s => s.numero_rupe)?.numero_rupe
                    const estadoRupeComum = grupo.items.find(s => s.estado_rupe)?.estado_rupe
                    
                    return (
                      <React.Fragment key={`grupo-${grupo.id}`}>
                        {/* Cabeçalho do grupo */}
                        <tr 
                          className="bg-blue-50 border-t-2 border-blue-200 cursor-pointer hover:bg-blue-100 transition-colors" 
                          onClick={() => {
                            const novosExpandidos = new Set(gruposExpandidos)
                            if (gruposExpandidos.has(grupo.id)) {
                              novosExpandidos.delete(grupo.id)
                            } else {
                              novosExpandidos.add(grupo.id)
                            }
                            setGruposExpandidos(novosExpandidos)
                          }}
                        >
                          <td colSpan={10} className="px-4 py-3">
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-3">
                                {gruposExpandidos.has(grupo.id) ? (
                                  <ChevronUp className="w-4 h-4 text-blue-600" />
                                ) : (
                                  <ChevronDown className="w-4 h-4 text-blue-600" />
                                )}
                                <Users className="w-4 h-4 text-blue-600" />
                                <div className="min-w-0">
                                  <p className="text-sm font-semibold text-blue-900 truncate">
                                    Grupo de {grupo.items.length} exame(s) - {primeiroItem.paciente?.nome}
                                  </p>
                                  <p className="text-xs text-blue-700 whitespace-nowrap flex items-center gap-1">
                                    <span>{formatDate(primeiroItem.data_solicitacao, 'dd/MM/yyyy')}</span>
                                    {primeiroItem.medico_solicitante?.nome && (
                                      <>
                                        <span>•</span>
                                        <span>Médico: {primeiroItem.medico_solicitante.nome}</span>
                                      </>
                                    )}
                                  </p>
                                </div>
                              </div>
                              <div className="flex items-center gap-4 flex-shrink-0">
                                {rupeComum && (
                                  <div className="text-right whitespace-nowrap">
                                    <div className="flex items-center gap-2">
                                      <p className="text-xs font-medium text-blue-900">RUPE: {rupeComum}</p>
                                      {estadoRupeComum && (
                                        <span className={`text-[10px] px-1.5 py-0.5 rounded ${
                                          estadoRupeComum === 'P' ? 'bg-green-100 text-green-800' :
                                          estadoRupeComum === 'E' ? 'bg-yellow-100 text-yellow-800' :
                                          'bg-gray-100 text-gray-800'
                                        }`}>
                                          {estadoRupeComum === 'P' ? 'PAGA' :
                                           estadoRupeComum === 'E' ? 'EMITIDA' :
                                           estadoRupeComum}
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                )}
                                {totalValor > 0 && (
                                  <div className="text-right whitespace-nowrap">
                                    <p className="text-xs font-medium text-blue-900">
                                      Valor Total: {new Intl.NumberFormat('pt-AO', { style: 'currency', currency: 'AOA', minimumFractionDigits: 0 }).format(totalValor)}
                                    </p>
                                  </div>
                                )}
                              </div>
                            </div>
                          </td>
                        </tr>
                        {/* Itens do grupo - só mostra se expandido */}
                        {gruposExpandidos.has(grupo.id) && grupo.items.map((solicitacao, idx) => (
                          <tr key={solicitacao.id} className={`hover:bg-gray-50 ${idx < grupo.items.length - 1 ? 'border-l-4 border-blue-300' : ''}`}>
                            <td className="px-2 py-3 pl-6">
                              <input
                                type="checkbox"
                                checked={examesSelecionados.has(solicitacao.id)}
                                onChange={() => toggleSelecao(solicitacao.id)}
                                className="rounded border-gray-300 text-green-600 focus:ring-green-500"
                              />
                            </td>
                            <td className="px-3 py-3">
                              {/* Coluna vazia - paciente já está no cabeçalho do grupo */}
                            </td>
                            <td className="px-3 py-3">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <FlaskConical className="w-3.5 h-3.5 text-gray-400 flex-shrink-0" />
                                <div className="min-w-0">
                                  <p className="text-xs font-medium text-gray-900 truncate">{solicitacao.exame?.nome}</p>
                                  {solicitacao.exame?.codigo && (
                                    <p className="text-[10px] text-gray-500 truncate">{solicitacao.exame.codigo}</p>
                                  )}
                                </div>
                              </div>
                            </td>
                            <td className="px-3 py-3">
                              {solicitacao.medico_solicitante ? (
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <Stethoscope className="w-3.5 h-3.5 text-gray-400 flex-shrink-0" />
                                  <div className="min-w-0">
                                    <p className="text-xs text-gray-900 truncate">{solicitacao.medico_solicitante.nome}</p>
                                    {solicitacao.medico_solicitante.especialidade && (
                                      <p className="text-[10px] text-gray-500 truncate">{solicitacao.medico_solicitante.especialidade}</p>
                                    )}
                                  </div>
                                </div>
                              ) : (
                                <span className="text-xs text-gray-400">-</span>
                              )}
                            </td>
                            <td className="px-3 py-3">
                              <div className="flex items-center gap-1.5">
                                <Calendar className="w-3.5 h-3.5 text-gray-400 flex-shrink-0" />
                                <span className="text-xs text-gray-900">
                                  {formatDate(solicitacao.data_solicitacao, 'dd/MM/yyyy')}
                                </span>
                              </div>
                            </td>
                            <td className="px-3 py-3">
                              {getStatusBadge(solicitacao.status)}
                            </td>
                            <td className="px-3 py-3">
                              {/* RUPE removido - só mostra no cabeçalho do grupo */}
                              <span className="text-xs text-gray-400">-</span>
                            </td>
                            <td className="px-3 py-3">
                              {solicitacao.urgente ? (
                                <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-red-100 text-red-800 flex items-center gap-1 w-fit">
                                  <AlertCircle className="w-2.5 h-2.5" />
                                  Urgente
                                </span>
                              ) : (
                                <span className="text-xs text-gray-500">-</span>
                              )}
                            </td>
                            <td className="px-3 py-3 text-right">
                              <div className="flex items-center justify-end gap-1">
                                <button
                                  onClick={() => handleImprimirRequisicao(solicitacao.id)}
                                  className="p-1.5 text-gray-600 hover:bg-gray-50 rounded transition-colors"
                                  title="Imprimir Requisição"
                                >
                                  <FileText className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </React.Fragment>
                    )
                  } else if (item.tipo === 'item' && item.item) {
                    // Renderizar item individual
                    const solicitacao = item.item
                    return (
                      <tr key={solicitacao.id} className="hover:bg-gray-50">
                        <td className="px-2 py-3">
                          <input
                            type="checkbox"
                            checked={examesSelecionados.has(solicitacao.id)}
                            onChange={() => toggleSelecao(solicitacao.id)}
                            className="rounded border-gray-300 text-green-600 focus:ring-green-500"
                          />
                        </td>
                        <td className="px-3 py-3">
                          <span className="text-xs font-medium text-gray-900">#{solicitacao.id}</span>
                        </td>
                        <td className="px-3 py-3">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <User className="w-3.5 h-3.5 text-gray-400 flex-shrink-0" />
                            <div className="min-w-0">
                              <p className="text-xs font-medium text-gray-900 truncate">{solicitacao.paciente?.nome}</p>
                              <p className="text-[10px] text-gray-500 truncate">NIF: {solicitacao.paciente?.nif}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-3">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <FlaskConical className="w-3.5 h-3.5 text-gray-400 flex-shrink-0" />
                            <div className="min-w-0">
                              <p className="text-xs font-medium text-gray-900 truncate">{solicitacao.exame?.nome}</p>
                              {solicitacao.exame?.codigo && (
                                <p className="text-[10px] text-gray-500 truncate">{solicitacao.exame.codigo}</p>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-3">
                          {solicitacao.medico_solicitante ? (
                            <div className="flex items-center gap-1.5 min-w-0">
                              <Stethoscope className="w-3.5 h-3.5 text-gray-400 flex-shrink-0" />
                              <div className="min-w-0">
                                <p className="text-xs text-gray-900 truncate">{solicitacao.medico_solicitante.nome}</p>
                                {solicitacao.medico_solicitante.especialidade && (
                                  <p className="text-[10px] text-gray-500 truncate">{solicitacao.medico_solicitante.especialidade}</p>
                                )}
                              </div>
                            </div>
                          ) : (
                            <span className="text-xs text-gray-400">-</span>
                          )}
                        </td>
                        <td className="px-3 py-3">
                          <div className="flex items-center gap-1.5">
                            <Calendar className="w-3.5 h-3.5 text-gray-400 flex-shrink-0" />
                            <span className="text-xs text-gray-900">
                              {formatDate(solicitacao.data_solicitacao, 'dd/MM/yyyy')}
                            </span>
                          </div>
                        </td>
                        <td className="px-3 py-3">
                          {getStatusBadge(solicitacao.status)}
                        </td>
                            <td className="px-3 py-3">
                              {/* RUPE removido - só mostra no cabeçalho do grupo */}
                              <span className="text-xs text-gray-400">-</span>
                            </td>
                        <td className="px-3 py-3">
                          {solicitacao.urgente ? (
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-red-100 text-red-800 flex items-center gap-1 w-fit">
                              <AlertCircle className="w-2.5 h-2.5" />
                              Urgente
                            </span>
                          ) : (
                            <span className="text-xs text-gray-500">-</span>
                          )}
                        </td>
                        <td className="px-3 py-3 text-right">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              onClick={() => handleImprimirRequisicao(solicitacao.id)}
                              className="p-1.5 text-gray-600 hover:bg-gray-50 rounded transition-colors"
                              title="Imprimir Requisição"
                            >
                              <FileText className="w-3.5 h-3.5" />
                            </button>
                            {abaAtiva === 'pendentes' && (
                              <>
                                <button
                                  onClick={() => handleAceitar(solicitacao.id)}
                                  className="p-1.5 text-green-600 hover:bg-green-50 rounded transition-colors"
                                  title="Aceitar Exame"
                                >
                                  <CheckCircle className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={() => handleAgendar(solicitacao)}
                                  className="p-1.5 text-blue-600 hover:bg-blue-50 rounded transition-colors"
                                  title="Agendar Exame"
                                >
                                  <CalendarDays className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={() => handleRecusar(solicitacao)}
                                  className="p-1.5 text-red-600 hover:bg-red-50 rounded transition-colors"
                                  title="Recusar Exame"
                                >
                                  <Ban className="w-3.5 h-3.5" />
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    )
                  }
                  return null
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Paginação */}
        {pagination.last_page > 1 && (
          <div className="bg-gray-50 px-4 py-3 border-t border-gray-200">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
              <p className="text-xs text-gray-600">
                Mostrando <span className="font-medium text-gray-900">{((pagination.current_page - 1) * pagination.per_page) + 1}</span> a{' '}
                <span className="font-medium text-gray-900">{Math.min(pagination.current_page * pagination.per_page, pagination.total)}</span> de{' '}
                <span className="font-medium text-gray-900">{pagination.total}</span> exame{pagination.total !== 1 ? 's' : ''}
              </p>
              
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                  disabled={pagination.current_page === 1 || loading}
                  className="px-3 py-1.5 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1 transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" />
                  Anterior
                </button>
                
                <div className="flex items-center gap-1">
                  {(() => {
                    const pages: (number | string)[] = []
                    const totalPages = pagination.last_page
                    const current = pagination.current_page
                    
                    if (totalPages <= 7) {
                      // Mostrar todas as páginas se houver 7 ou menos
                      for (let i = 1; i <= totalPages; i++) {
                        pages.push(i)
                      }
                    } else {
                      // Sempre mostrar primeira página
                      pages.push(1)
                      
                      if (current <= 4) {
                        // Perto do início
                        for (let i = 2; i <= 5; i++) {
                          pages.push(i)
                        }
                        pages.push('...')
                        pages.push(totalPages)
                      } else if (current >= totalPages - 3) {
                        // Perto do fim
                        pages.push('...')
                        for (let i = totalPages - 4; i <= totalPages; i++) {
                          pages.push(i)
                        }
                      } else {
                        // No meio
                        pages.push('...')
                        for (let i = current - 1; i <= current + 1; i++) {
                          pages.push(i)
                        }
                        pages.push('...')
                        pages.push(totalPages)
                      }
                    }
                    
                    return pages.map((page, idx) => {
                      if (page === '...') {
                        return (
                          <span key={`ellipsis-${idx}`} className="px-2 text-gray-500">
                            ...
                          </span>
                        )
                      }
                      
                      return (
                        <button
                          key={page}
                          onClick={() => setCurrentPage(page as number)}
                          disabled={loading}
                          className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                            pagination.current_page === page
                              ? 'bg-green-600 text-white'
                              : 'border border-gray-300 text-gray-700 hover:bg-gray-50'
                          } disabled:opacity-50 disabled:cursor-not-allowed`}
                        >
                          {page}
                        </button>
                      )
                    })
                  })()}
                </div>
                
                <button
                  onClick={() => setCurrentPage(prev => Math.min(pagination.last_page, prev + 1))}
                  disabled={pagination.current_page === pagination.last_page || loading}
                  className="px-3 py-1.5 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1 transition-colors"
                >
                  Próxima
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Modais */}
      {showAgendarModal && (
        <AgendarExameModal
          solicitacao={solicitacaoAcao || undefined}
          solicitacoes={solicitacoesAcaoMassa.length > 0 ? solicitacoesAcaoMassa : undefined}
          onClose={() => {
            setShowAgendarModal(false)
            setSolicitacaoAcao(null)
            setSolicitacoesAcaoMassa([])
          }}
          onSuccess={() => {
            fetchSolicitacoes()
            fetchEstatisticas()
            setExamesSelecionados(new Set())
          }}
        />
      )}

      {showRecusarModal && (
        <RecusarExameModal
          solicitacao={solicitacaoAcao || undefined}
          solicitacoes={solicitacoesAcaoMassa.length > 0 ? solicitacoesAcaoMassa : undefined}
          onClose={() => {
            setShowRecusarModal(false)
            setSolicitacaoAcao(null)
            setSolicitacoesAcaoMassa([])
          }}
          onSuccess={() => {
            fetchSolicitacoes()
            fetchEstatisticas()
            setExamesSelecionados(new Set())
          }}
        />
      )}

      {/* Modal de Solicitar Exame */}
      {showSolicitarModal && (
        <SolicitarExameTriagemModal
          onClose={() => setShowSolicitarModal(false)}
          onSuccess={() => {
            fetchSolicitacoes()
            fetchEstatisticas()
            setShowSolicitarModal(false)
          }}
        />
      )}
    </div>
  )
}

