'use client'

import { useEffect, useState, useCallback } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { useRouter } from 'next/navigation'
import { 
  Plus, Loader2, Calendar, Users, Target, CheckCircle, XCircle, 
  Clock, Filter, Search, Edit, Trash2, Eye, AlertCircle, TrendingUp, FileText, 
  MoreVertical, ChevronDown, Download, Globe, EyeOff, ChevronLeft, ChevronRight
} from 'lucide-react'
import { toast } from '@/components/ui/Toast'
import { formatDate } from '@/utils'
import { API_URL } from '@/config/api'
import CampanhaModal from '@/components/gestao/campanhas/CampanhaModal'
import CampanhaDetailsModal from '@/components/gestao/campanhas/CampanhaDetailsModal'
import CampanhaPublicacaoModal from '@/components/gestao/campanhas/CampanhaPublicacaoModal'
import ConfirmDialog from '@/components/ui/ConfirmDialog'

interface Campanha {
  id: number
  nome: string
  tipo: 'consultas' | 'cirurgias'
  descricao?: string
  especialidade?: string
  hospital_id?: number
  hospital?: { id: number; nome: string; tipo: string }
  data_inicio: string
  data_fim: string
  status: 'planejada' | 'em_andamento' | 'concluida' | 'cancelada'
  meta_consultas?: number
  consultas_atendidas: number
  total_consultas?: number
  total_pendentes?: number
  total_atendidas?: number
  progresso?: number
  created_by?: number
  criador?: { id: number; name: string; email: string }
  created_at: string
  eh_compartilhada?: boolean
  publicado_no_portal?: boolean
}

export default function CampanhasPage() {
  const { user, token, loading: authLoading } = useAuth()
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [campanhas, setCampanhas] = useState<Campanha[]>([])
  const [currentPage, setCurrentPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [perPage] = useState(15)
  const [total, setTotal] = useState(0)
  const [from, setFrom] = useState(0)
  const [to, setTo] = useState(0)
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [tipoFilter, setTipoFilter] = useState('')
  const [showModal, setShowModal] = useState(false)
  const [editingCampanha, setEditingCampanha] = useState<Campanha | null>(null)
  const [viewingCampanha, setViewingCampanha] = useState<Campanha | null>(null)
  const [showDetails, setShowDetails] = useState(false)
  const [showPublicacaoModal, setShowPublicacaoModal] = useState(false)
  const [publicacaoCampanha, setPublicacaoCampanha] = useState<Campanha | null>(null)
  const [deleteConfirm, setDeleteConfirm] = useState<{ isOpen: boolean; id: number | null }>({
    isOpen: false,
    id: null
  })
  const [statusDropdown, setStatusDropdown] = useState<number | null>(null)

  useEffect(() => {
    if (!authLoading && !user) {
      router.push('/gestao/login')
    }
    // Médicos, admins, gestores e atendentes podem acessar campanhas
    if (user && !['admin', 'admin_master', 'gestor', 'atendente', 'medico'].includes(user.role || '')) {
      router.push('/gestao/dashboard')
    }
  }, [user, authLoading, router])

  const fetchCampanhas = useCallback(async () => {
    if (!token) return
    
    try {
      setLoading(true)
      const params = new URLSearchParams()
      if (searchTerm) params.append('search', searchTerm)
      if (statusFilter) params.append('status', statusFilter)
      if (tipoFilter) params.append('tipo', tipoFilter)
      params.append('per_page', '15')
      params.append('page', currentPage.toString())

      const apiUrl = API_URL
      const url = `${apiUrl}/campanhas${params.toString() ? '?' + params.toString() : ''}`
      const response = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` },
      })

      if (response.ok) {
        const data = await response.json()
        
        
        // Verificar se é um objeto de paginação do Laravel
        const campanhasList = data.data || (Array.isArray(data) ? data : [])
        
        
        // Garantir que temos os dados de paginação
        const lastPage = data.last_page || (data.total ? Math.ceil(data.total / perPage) : 1)
        const totalCount = data.total || campanhasList.length
        const fromValue = data.from !== undefined ? data.from : ((currentPage - 1) * perPage + 1)
        const toValue = data.to !== undefined ? data.to : Math.min(currentPage * perPage, totalCount)
        
        const campanhasArray = Array.isArray(campanhasList) ? campanhasList : []
        
        setCampanhas(campanhasArray)
        setTotalPages(Math.max(1, lastPage))
        setTotal(totalCount)
        setFrom(fromValue)
        setTo(toValue)
      } else {
        const errorData = await response.json().catch(() => ({}))
        console.error('Erro ao carregar campanhas:', {
          status: response.status,
          statusText: response.statusText,
          error: errorData,
        })
        toast.error('Erro ao carregar campanhas')
      }
    } catch (error) {
      console.error('Erro ao buscar campanhas:', error)
      toast.error('Erro ao carregar campanhas')
    } finally {
      setLoading(false)
    }
  }, [token, searchTerm, statusFilter, tipoFilter, currentPage, perPage])

  useEffect(() => {
    if (token && user) {
      fetchCampanhas()
    }
  }, [token, user, fetchCampanhas])

  useEffect(() => {
    setCurrentPage(1)
  }, [searchTerm, statusFilter, tipoFilter])

  // Fechar dropdown ao clicar fora
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as HTMLElement
      if (!target.closest('.relative')) {
        setStatusDropdown(null)
      }
    }
    
    if (statusDropdown !== null) {
      document.addEventListener('mousedown', handleClickOutside)
      return () => document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [statusDropdown])

  const handleDelete = async () => {
    if (!deleteConfirm.id) return

    try {
      const apiUrl = API_URL
      const response = await fetch(`${apiUrl}/campanhas/${deleteConfirm.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      })

      if (response.ok) {
        toast.success('Campanha excluída com sucesso!')
        fetchCampanhas()
      } else {
        // Tentar obter a mensagem de erro detalhada do backend
        try {
          const errorData = await response.json()
          toast.error(errorData.message || 'Erro ao excluir campanha')
        } catch {
          // Se não conseguir parsear o JSON, usar mensagem genérica
          toast.error(`Erro ao excluir campanha (${response.status})`)
        }
      }
    } catch (error: any) {
      // Capturar mensagem de erro se disponível
      const errorMessage = error?.message || 'Erro ao excluir campanha'
      toast.error(errorMessage)
    } finally {
      setDeleteConfirm({ isOpen: false, id: null })
    }
  }

  const handleStatusChange = async (campanhaId: number, novoStatus: string) => {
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
        toast.success(`Status alterado para "${getStatusLabel(novoStatus)}" com sucesso!`)
        fetchCampanhas()
      } else {
        const error = await response.json()
        toast.error(error.message || 'Erro ao atualizar status')
      }
    } catch (error) {
      console.error('Erro ao atualizar status:', error)
      toast.error('Erro ao atualizar status')
    }
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'planejada': return 'bg-gray-100 text-gray-800'
      case 'em_andamento': return 'bg-blue-100 text-blue-800'
      case 'concluida': return 'bg-green-100 text-green-800'
      case 'cancelada': return 'bg-red-100 text-red-800'
      default: return 'bg-gray-100 text-gray-800'
    }
  }

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'planejada': return 'Planejada'
      case 'em_andamento': return 'Em Andamento'
      case 'concluida': return 'Concluída'
      case 'cancelada': return 'Cancelada'
      default: return status
    }
  }

  const exportarParaCSV = async () => {
    try {
      // Buscar todas as campanhas (sem paginação) para exportação
      const params = new URLSearchParams()
      if (searchTerm) params.append('search', searchTerm)
      if (statusFilter) params.append('status', statusFilter)
      if (tipoFilter) params.append('tipo', tipoFilter)
      params.append('per_page', '10000') // Buscar todas

      const apiUrl = API_URL
      const url = `${apiUrl}/campanhas${params.toString() ? '?' + params.toString() : ''}`
      const response = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` },
      })

      if (!response.ok) {
        toast.error('Erro ao buscar campanhas para exportação')
        return
      }

      const data = await response.json()
      const todasCampanhas = data.data || data || []

      // Preparar dados para exportação
      const dadosExportacao = todasCampanhas.map((campanha: Campanha) => ({
        'Nome': campanha.nome || '-',
        'Tipo': campanha.tipo === 'consultas' ? 'Campanha de Consultas' : 'Campanha de Cirurgias',
        'Descrição': campanha.descricao || '-',
        'Especialidade': campanha.especialidade || '-',
        'Hospital': campanha.hospital?.nome || '-',
        'Data Início': formatDate(campanha.data_inicio, 'dd/MM/yyyy'),
        'Data Fim': formatDate(campanha.data_fim, 'dd/MM/yyyy'),
        'Status': getStatusLabel(campanha.status),
        'Meta Consultas': campanha.meta_consultas || '-',
        'Total Consultas': campanha.total_consultas || 0,
        'Pendentes': campanha.total_pendentes || 0,
        'Atendidas': campanha.total_atendidas || 0,
        'Progresso (%)': campanha.progresso ? `${campanha.progresso}%` : '-',
        'Compartilhada': campanha.eh_compartilhada ? 'Sim' : 'Não',
        'Criador': campanha.criador?.name || '-',
        'Data de Criação': formatDate(campanha.created_at, 'dd/MM/yyyy'),
      }))

      // Gerar nome do arquivo
      const dataAtual = new Date().toISOString().split('T')[0]
      const nomeArquivo = `Campanhas_${dataAtual}.csv`

      // Usar utilitário de exportação CSV
      const { exportToCSV } = await import('@/utils/csv')
      await exportToCSV(dadosExportacao, nomeArquivo, {
        title: 'Relatório de Campanhas',
        dateRange: `Gerado em ${formatDate(new Date().toISOString(), 'dd/MM/yyyy HH:mm')}`
      })
      
      toast.success(`Exportação realizada com sucesso! ${todasCampanhas.length} campanha(s) exportada(s).`)
    } catch (error) {
      console.error('Erro ao exportar para CSV:', error)
      toast.error('Erro ao exportar para CSV')
    }
  }

  if (authLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gray-50">
        <Loader2 className="w-8 h-8 animate-spin text-green-600" />
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Campanhas de Atendimento</h1>
              <p className="text-gray-600 mt-1">Gerencie campanhas para atender consultas pendentes</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={exportarParaCSV}
                disabled={campanhas.length === 0}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-2 ${
                  campanhas.length === 0
                    ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                    : 'bg-blue-600 text-white hover:bg-blue-700'
                }`}
                title="Exportar campanhas para CSV"
              >
                <Download className="w-4 h-4" />
                Exportar CSV
              </button>
              <button
                onClick={() => {
                  setEditingCampanha(null)
                  setShowModal(true)
                }}
                className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors flex items-center gap-2"
              >
                <Plus className="w-4 h-4" />
                Nova Campanha
              </button>
            </div>
          </div>
        </div>

        {/* Toolbar */}
        <div className="bg-white rounded-lg border-2 border-gray-200 p-2.5 shadow-sm mb-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-2">
            <div className="lg:col-span-3">
              <div className="relative">
                <Search className="absolute left-2 top-1/2 transform -translate-y-1/2 text-gray-400 w-3.5 h-3.5" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Buscar campanha..."
                  className="w-full pl-8 pr-3 py-1.5 border border-gray-300 rounded-lg focus:ring-1 focus:ring-green-500 focus:border-green-500 outline-none text-sm"
                />
              </div>
            </div>
            <div className="lg:col-span-9 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="w-full px-2 py-1.5 border border-gray-300 rounded-lg focus:ring-1 focus:ring-green-500 focus:border-green-500 outline-none text-sm"
              >
                <option value="">Todos os status</option>
                <option value="planejada">Planejada</option>
                <option value="em_andamento">Em Andamento</option>
                <option value="concluida">Concluída</option>
                <option value="cancelada">Cancelada</option>
              </select>
              <select
                value={tipoFilter}
                onChange={(e) => setTipoFilter(e.target.value)}
                className="w-full px-2 py-1.5 border border-gray-300 rounded-lg focus:ring-1 focus:ring-green-500 focus:border-green-500 outline-none text-sm"
              >
                <option value="">Todos os tipos</option>
                <option value="consultas">Consultas</option>
                <option value="cirurgias">Cirurgias</option>
              </select>
            </div>
          </div>
        </div>

        {/* Lista de Campanhas */}
        {loading ? (
          <div className="text-center py-12">
            <Loader2 className="w-8 h-8 animate-spin text-green-600 mx-auto" />
            <p className="mt-2 text-sm text-gray-600">Carregando campanhas...</p>
          </div>
        ) : campanhas.length === 0 ? (
          <div className="bg-white rounded-lg border border-gray-200 p-12 text-center">
            <Target className="w-12 h-12 text-gray-400 mx-auto mb-4" />
            <p className="text-gray-600 font-medium">Nenhuma campanha encontrada</p>
            <p className="text-sm text-gray-500 mt-2">
              {searchTerm || statusFilter || tipoFilter
                ? 'Tente ajustar os filtros de busca'
                : 'Crie sua primeira campanha para começar'}
            </p>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
              {campanhas.map((campanha) => (
                <div
                  key={campanha.id}
                  className="bg-white rounded-lg border border-gray-200 p-4 hover:shadow-md transition-shadow"
                >
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <h3 className="text-base font-semibold text-gray-900">{campanha.nome}</h3>
                        {campanha.eh_compartilhada && (
                          <span className="px-2 py-0.5 rounded text-xs font-medium bg-orange-100 text-orange-800 flex items-center gap-1" title="Campanha compartilhada com este hospital">
                            <Users className="w-3 h-3" />
                            Compartilhada
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 flex-wrap mt-1">
                        <span className={`px-1.5 py-0.5 rounded text-xs font-medium ${
                          campanha.tipo === 'cirurgias' 
                            ? 'bg-purple-100 text-purple-800' 
                            : 'bg-blue-100 text-blue-800'
                        }`}>
                          {campanha.tipo === 'cirurgias' ? 'Cirurgias' : 'Consultas'}
                        </span>
                        <span className={`px-1.5 py-0.5 rounded text-xs font-medium ${getStatusColor(campanha.status)}`}>
                          {getStatusLabel(campanha.status)}
                        </span>
                        {campanha.publicado_no_portal && (
                          <span className="px-1.5 py-0.5 rounded text-xs font-medium bg-green-100 text-green-800 flex items-center gap-1" title="Publicada no portal">
                            <Globe className="w-3 h-3" />
                            Portal
                          </span>
                        )}
                        {user?.role !== 'medico' && (
                          <div className="relative">
                            <button
                              onClick={(e) => {
                                e.stopPropagation()
                                setStatusDropdown(statusDropdown === campanha.id ? null : campanha.id)
                              }}
                              className="text-xs text-gray-500 hover:text-gray-700 flex items-center gap-1 px-2 py-1 rounded hover:bg-gray-100 transition-colors"
                              title="Alterar status"
                            >
                              <ChevronDown className={`w-3 h-3 transition-transform ${statusDropdown === campanha.id ? 'rotate-180' : ''}`} />
                            </button>
                            {statusDropdown === campanha.id && (
                              <div className="absolute left-0 top-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg z-50 min-w-[160px]">
                                <div className="py-1">
                                  {campanha.status !== 'planejada' && (
                                    <button
                                      onClick={(e) => {
                                        e.stopPropagation()
                                        handleStatusChange(campanha.id, 'planejada')
                                        setStatusDropdown(null)
                                      }}
                                      className="w-full px-3 py-2 text-left text-xs text-gray-700 hover:bg-gray-50 flex items-center gap-2"
                                    >
                                      <span className="w-2 h-2 rounded-full bg-gray-400"></span>
                                      Planejada
                                    </button>
                                  )}
                                  {campanha.status !== 'em_andamento' && (
                                    <button
                                      onClick={(e) => {
                                        e.stopPropagation()
                                        handleStatusChange(campanha.id, 'em_andamento')
                                        setStatusDropdown(null)
                                      }}
                                      className="w-full px-3 py-2 text-left text-xs text-gray-700 hover:bg-blue-50 flex items-center gap-2"
                                    >
                                      <span className="w-2 h-2 rounded-full bg-blue-500"></span>
                                      Em Andamento
                                    </button>
                                  )}
                                  {campanha.status !== 'concluida' && (
                                    <button
                                      onClick={(e) => {
                                        e.stopPropagation()
                                        handleStatusChange(campanha.id, 'concluida')
                                        setStatusDropdown(null)
                                      }}
                                      className="w-full px-3 py-2 text-left text-xs text-gray-700 hover:bg-green-50 flex items-center gap-2"
                                    >
                                      <span className="w-2 h-2 rounded-full bg-green-500"></span>
                                      Concluída
                                    </button>
                                  )}
                                  {campanha.status !== 'cancelada' && (
                                    <button
                                      onClick={(e) => {
                                        e.stopPropagation()
                                        if (confirm('Tem certeza que deseja cancelar esta campanha?')) {
                                          handleStatusChange(campanha.id, 'cancelada')
                                          setStatusDropdown(null)
                                        }
                                      }}
                                      className="w-full px-3 py-2 text-left text-xs text-red-600 hover:bg-red-50 flex items-center gap-2"
                                    >
                                      <span className="w-2 h-2 rounded-full bg-red-500"></span>
                                      Cancelada
                                    </button>
                                  )}
                                </div>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      {user?.role !== 'medico' && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation()
                            setPublicacaoCampanha(campanha)
                            setShowPublicacaoModal(true)
                          }}
                          className={`p-1.5 rounded transition-colors ${
                            campanha.publicado_no_portal
                              ? 'text-green-600 hover:text-green-700 hover:bg-green-50'
                              : 'text-gray-400 hover:text-gray-600 hover:bg-gray-50'
                          }`}
                          title="Gerenciar publicação no portal"
                        >
                          {campanha.publicado_no_portal ? (
                            <Globe className="w-4 h-4" />
                          ) : (
                            <EyeOff className="w-4 h-4" />
                          )}
                        </button>
                      )}
                      <button
                        onClick={() => {
                          setViewingCampanha(campanha)
                          setShowDetails(true)
                        }}
                        className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded transition-colors"
                        title="Ver detalhes"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                      <button
                        onClick={async () => {
                          try {
                            const apiUrl = API_URL
                            const response = await fetch(`${apiUrl}/campanhas/${campanha.id}/relatorio`, {
                              headers: { Authorization: `Bearer ${token}` },
                            })
                            if (response.ok) {
                              const data = await response.json()
                              // Criar relatório em texto
                              const relatorio = `
RELATÓRIO DE CAMPANHA
${campanha.nome}

Período: ${formatDate(campanha.data_inicio)} - ${formatDate(campanha.data_fim)}
Status: ${getStatusLabel(campanha.status)}

ESTATÍSTICAS:
- Total de Consultas: ${data.estatisticas.total_consultas}
- Consultas Atendidas: ${data.estatisticas.consultas_atendidas}
- Consultas Pendentes: ${data.estatisticas.consultas_pendentes}
- Consultas Canceladas: ${data.estatisticas.consultas_canceladas}
- Tempo Médio de Espera: ${data.estatisticas.tempo_medio_espera_dias} dias
- Taxa de Sucesso: ${data.estatisticas.taxa_sucesso}%
${data.estatisticas.progresso_meta ? `- Progresso da Meta: ${data.estatisticas.progresso_meta}%` : ''}
                              `.trim()
                              
                              // Download como arquivo de texto
                              const blob = new Blob([relatorio], { type: 'text/plain;charset=utf-8' })
                              const link = document.createElement('a')
                              const url = URL.createObjectURL(blob)
                              link.setAttribute('href', url)
                              link.setAttribute('download', `relatorio_campanha_${campanha.nome.replace(/\s+/g, '_')}_${new Date().toISOString().split('T')[0]}.txt`)
                              link.style.visibility = 'hidden'
                              document.body.appendChild(link)
                              link.click()
                              document.body.removeChild(link)
                              toast.success('Relatório exportado com sucesso!')
                            }
                          } catch (error) {
                            console.error('Erro ao exportar relatório:', error)
                            toast.error('Erro ao exportar relatório')
                          }
                        }}
                        className="p-1.5 text-gray-400 hover:text-purple-600 hover:bg-purple-50 rounded transition-colors"
                        title="Exportar relatório"
                      >
                        <FileText className="w-4 h-4" />
                      </button>
                      {user?.role !== 'medico' && (
                        <>
                          <button
                            onClick={() => {
                              setEditingCampanha(campanha)
                              setShowModal(true)
                            }}
                            className="p-1.5 text-gray-400 hover:text-green-600 hover:bg-green-50 rounded transition-colors"
                            title="Editar"
                          >
                            <Edit className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => setDeleteConfirm({ isOpen: true, id: campanha.id })}
                            className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded transition-colors"
                            title="Excluir"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {campanha.descricao && (
                    <p className="text-xs text-gray-600 mb-2 line-clamp-2">{campanha.descricao}</p>
                  )}

                  <div className="space-y-1.5 mb-3">
                    {campanha.especialidade && (
                      <div className="flex items-center gap-1.5 text-xs text-gray-600">
                        <Filter className="w-3 h-3" />
                        <span>{campanha.especialidade}</span>
                      </div>
                    )}
                    <div className="flex items-center gap-1.5 text-xs text-gray-600">
                      <Calendar className="w-3 h-3" />
                      <span>{formatDate(campanha.data_inicio)} - {formatDate(campanha.data_fim)}</span>
                    </div>
                    {campanha.hospital && (
                      <div className="flex items-center gap-1.5 text-xs text-gray-600">
                        <Users className="w-3 h-3" />
                        <span>{campanha.hospital.nome}</span>
                      </div>
                    )}
                  </div>

                  <div className="border-t border-gray-200 pt-2">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs text-gray-500">Consultas</span>
                      <span className="text-xs font-medium text-gray-700">
                        {campanha.total_atendidas || 0} / {campanha.total_consultas || 0}
                      </span>
                    </div>
                    {campanha.meta_consultas && (
                      <div className="w-full bg-gray-200 rounded-full h-2">
                        <div
                          className="bg-green-600 h-2 rounded-full transition-all"
                          style={{ width: `${Math.min((campanha.total_atendidas || 0) / campanha.meta_consultas * 100, 100)}%` }}
                        ></div>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* Paginação */}
            {(totalPages > 1 || (total > 0 && campanhas.length >= perPage)) && (
              <div className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-white rounded-lg border border-gray-200 px-4 py-3">
                <p className="text-sm text-gray-600">
                  Mostrando <span className="font-medium text-gray-900">{from || 0}</span> a{' '}
                  <span className="font-medium text-gray-900">{to || 0}</span> de{' '}
                  <span className="font-medium text-gray-900">{total || 0}</span> campanha{total !== 1 ? 's' : ''}
                </p>
                
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                    disabled={currentPage === 1}
                    className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center gap-2"
                  >
                    <ChevronLeft className="w-4 h-4" />
                    Anterior
                  </button>
                  
                  <div className="flex items-center gap-1">
                    {(() => {
                      const pages: (number | string)[] = []
                      const totalPagesCount = totalPages
                      const current = currentPage
                      
                      if (totalPagesCount <= 7) {
                        for (let i = 1; i <= totalPagesCount; i++) {
                          pages.push(i)
                        }
                      } else {
                        pages.push(1)
                        
                        if (current <= 4) {
                          for (let i = 2; i <= 5; i++) {
                            pages.push(i)
                          }
                          pages.push('...')
                          pages.push(totalPagesCount)
                        } else if (current >= totalPagesCount - 3) {
                          pages.push('...')
                          for (let i = totalPagesCount - 4; i <= totalPagesCount; i++) {
                            pages.push(i)
                          }
                        } else {
                          pages.push('...')
                          for (let i = current - 1; i <= current + 1; i++) {
                            pages.push(i)
                          }
                          pages.push('...')
                          pages.push(totalPagesCount)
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
                            className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                              currentPage === page
                                ? 'bg-green-600 text-white'
                                : 'border border-gray-300 text-gray-700 hover:bg-gray-50'
                            }`}
                          >
                            {page}
                          </button>
                        )
                      })
                    })()}
                  </div>
                  
                  <button
                    onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                    disabled={currentPage === totalPages}
                    className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center gap-2"
                  >
                    Próxima
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Modals */}
      {showModal && (
        <CampanhaModal
          campanha={editingCampanha}
          onClose={() => {
            setShowModal(false)
            setEditingCampanha(null)
          }}
          onSuccess={() => {
            fetchCampanhas()
            setShowModal(false)
            setEditingCampanha(null)
          }}
        />
      )}

      {showDetails && viewingCampanha && (
        <CampanhaDetailsModal
          campanhaId={viewingCampanha.id}
          onClose={() => {
            setShowDetails(false)
            setViewingCampanha(null)
          }}
          onUpdate={fetchCampanhas}
        />
      )}

      {showPublicacaoModal && publicacaoCampanha && (
        <CampanhaPublicacaoModal
          campanha={publicacaoCampanha}
          onClose={() => {
            setShowPublicacaoModal(false)
            setPublicacaoCampanha(null)
          }}
          onSuccess={() => {
            fetchCampanhas()
            setShowPublicacaoModal(false)
            setPublicacaoCampanha(null)
          }}
        />
      )}

      <ConfirmDialog
        isOpen={deleteConfirm.isOpen}
        title="Excluir Campanha"
        message="Tem certeza que deseja excluir esta campanha? Esta ação não pode ser desfeita."
        onConfirm={handleDelete}
        onCancel={() => setDeleteConfirm({ isOpen: false, id: null })}
        confirmText="Excluir"
        cancelText="Cancelar"
        variant="danger"
      />
    </div>
  )
}

