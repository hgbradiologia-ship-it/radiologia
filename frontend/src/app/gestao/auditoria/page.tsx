'use client'

import { useState, useEffect } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { useRouter } from 'next/navigation'
import { formatDate, formatDateTime } from '@/utils'
import { API_URL } from '@/config/api'
import { toast } from '@/components/ui/Toast'
import {
  Search,
  Filter,
  Calendar,
  User,
  FileText,
  AlertCircle,
  CheckCircle,
  XCircle,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Eye,
  Download,
  RefreshCw,
  Activity,
  Building2,
} from 'lucide-react'
import Select from '@/components/ui/Select'
import ConfirmDialog from '@/components/ui/ConfirmDialog'

interface AuditLog {
  id: number
  usuario_id?: number
  ip_address?: string
  user_agent?: string
  auditable_type?: string
  auditable_id?: number
  event: string
  model: string
  action: string
  old_values?: any
  new_values?: any
  changes?: any
  url?: string
  method?: string
  request_data?: any
  hospital_id?: number
  status: 'success' | 'error' | 'warning'
  description?: string
  error_message?: string
  created_at: string
  usuario?: {
    id: number
    name: string
    email: string
  }
  hospital?: {
    id: number
    nome: string
  }
}

export default function AuditoriaPage() {
  const { user, token, loading: authLoading } = useAuth()
  const router = useRouter()
  const [logs, setLogs] = useState<AuditLog[]>([])
  const [loading, setLoading] = useState(true)
  const [paginaAtual, setPaginaAtual] = useState(1)
  const [totalPaginas, setTotalPaginas] = useState(1)
  const [totalRegistros, setTotalRegistros] = useState(0)
  const [itensPorPagina, setItensPorPagina] = useState(50)
  const [from, setFrom] = useState(0)
  const [to, setTo] = useState(0)
  const [search, setSearch] = useState('')
  const [filtros, setFiltros] = useState({
    model: '',
    event: '',
    status: '',
    usuario_id: '',
    hospital_id: '',
    data_inicio: '',
    data_fim: '',
  })
  const [selectedLog, setSelectedLog] = useState<AuditLog | null>(null)
  const [showDetails, setShowDetails] = useState(false)
  const [estatisticas, setEstatisticas] = useState<any>(null)

  const modelos = [
    { value: '', label: 'Todos os Modelos' },
    { value: 'Consulta', label: 'Consulta' },
    { value: 'Paciente', label: 'Paciente' },
    { value: 'Medico', label: 'Médico' },
    { value: 'Atendimento', label: 'Atendimento' },
    { value: 'User', label: 'Usuário' },
    { value: 'Hospital', label: 'Hospital' },
    { value: 'Exame', label: 'Exame' },
    { value: 'SolicitacaoExameLaboratorio', label: 'Solicitação de Exame' },
    { value: 'MedicoHorario', label: 'Horário do Médico' },
  ]

  const eventos = [
    { value: '', label: 'Todos os Eventos' },
    { value: 'created', label: 'Criado' },
    { value: 'updated', label: 'Atualizado' },
    { value: 'deleted', label: 'Excluído' },
    { value: 'viewed', label: 'Visualizado' },
    { value: 'error', label: 'Erro' },
  ]

  const statusOptions = [
    { value: '', label: 'Todos os Status' },
    { value: 'success', label: 'Sucesso' },
    { value: 'error', label: 'Erro' },
    { value: 'warning', label: 'Aviso' },
  ]

  useEffect(() => {
    if (!authLoading && !user) {
      router.push('/gestao/login')
      return
    }
    
    // Apenas admins podem acessar auditoria
    if (user && user.role !== 'admin' && user.role !== 'admin_master') {
      router.push('/gestao/dashboard')
      return
    }
    
    if (token && user && (user.role === 'admin' || user.role === 'admin_master')) {
      fetchLogs()
      fetchEstatisticas()
    }
  }, [token, paginaAtual, filtros, itensPorPagina, user, authLoading, router])
  
  if (authLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="w-8 h-8 border-4 border-green-600 border-t-transparent rounded-full animate-spin"></div>
      </div>
    )
  }
  
  if (!user || (user.role !== 'admin' && user.role !== 'admin_master')) {
    return null
  }

  const fetchLogs = async () => {
    try {
      setLoading(true)
      const params = new URLSearchParams({
        page: paginaAtual.toString(),
        per_page: itensPorPagina.toString(),
        ...Object.fromEntries(
          Object.entries(filtros).filter(([_, v]) => v !== '')
        ),
      })

      if (search) {
        params.append('search', search)
      }

      const response = await fetch(
        `${API_URL}/auditoria?${params}`,
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      )

      if (response.ok) {
        const data = await response.json()
        setLogs(data.data || [])
        setTotalPaginas(data.last_page || 1)
        setTotalRegistros(data.total || 0)
        setFrom(data.from || 0)
        setTo(data.to || 0)
      } else {
        toast.error('Erro ao carregar logs de auditoria')
      }
    } catch (error) {
      toast.error('Erro ao carregar logs de auditoria')
    } finally {
      setLoading(false)
    }
  }

  const fetchEstatisticas = async () => {
    try {
      const params = new URLSearchParams()
      if (filtros.data_inicio) {
        params.append('data_inicio', filtros.data_inicio)
      }
      if (filtros.data_fim) {
        params.append('data_fim', filtros.data_fim)
      }

      const response = await fetch(
        `${API_URL}/auditoria/estatisticas?${params}`,
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      )

      if (response.ok) {
        const data = await response.json()
        setEstatisticas(data.data)
      }
    } catch (error) {
      // Silenciar erro de estatísticas
    }
  }

  const handleFilterChange = (key: string, value: string) => {
    setFiltros((prev) => ({ ...prev, [key]: value }))
    setPaginaAtual(1)
  }

  const handleItensPorPaginaChange = (value: string) => {
    setItensPorPagina(Number(value))
    setPaginaAtual(1)
  }

  const goToPage = (page: number) => {
    if (page >= 1 && page <= totalPaginas) {
      setPaginaAtual(page)
    }
  }

  const getPageNumbers = () => {
    const pages: (number | string)[] = []
    const maxPagesToShow = 7
    
    if (totalPaginas <= maxPagesToShow) {
      // Mostrar todas as páginas se forem poucas
      for (let i = 1; i <= totalPaginas; i++) {
        pages.push(i)
      }
    } else {
      // Sempre mostrar primeira página
      pages.push(1)
      
      if (paginaAtual > 3) {
        pages.push('...')
      }
      
      // Mostrar páginas ao redor da página atual
      const start = Math.max(2, paginaAtual - 1)
      const end = Math.min(totalPaginas - 1, paginaAtual + 1)
      
      for (let i = start; i <= end; i++) {
        pages.push(i)
      }
      
      if (paginaAtual < totalPaginas - 2) {
        pages.push('...')
      }
      
      // Sempre mostrar última página
      pages.push(totalPaginas)
    }
    
    return pages
  }

  const getStatusBadge = (status: string) => {
    const configs = {
      success: {
        icon: CheckCircle,
        className: 'bg-green-100 text-green-800',
        label: 'Sucesso',
      },
      error: {
        icon: XCircle,
        className: 'bg-red-100 text-red-800',
        label: 'Erro',
      },
      warning: {
        icon: AlertCircle,
        className: 'bg-yellow-100 text-yellow-800',
        label: 'Aviso',
      },
    }

    const config = configs[status as keyof typeof configs] || configs.success
    const Icon = config.icon

    return (
      <span
        className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium ${config.className}`}
      >
        <Icon className="w-3 h-3" />
        {config.label}
      </span>
    )
  }

  const getEventBadge = (event: string) => {
    const configs: Record<string, { label: string; className: string }> = {
      created: { label: 'Criado', className: 'bg-blue-100 text-blue-800' },
      updated: { label: 'Atualizado', className: 'bg-yellow-100 text-yellow-800' },
      deleted: { label: 'Excluído', className: 'bg-red-100 text-red-800' },
      viewed: { label: 'Visualizado', className: 'bg-gray-100 text-gray-800' },
      error: { label: 'Erro', className: 'bg-red-100 text-red-800' },
    }

    const config = configs[event] || { label: event, className: 'bg-gray-100 text-gray-800' }

    return (
      <span
        className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${config.className}`}
      >
        {config.label}
      </span>
    )
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Auditoria do Sistema</h1>
          <p className="text-sm text-gray-600 mt-1">
            Registro de todas as ações realizadas no sistema
          </p>
        </div>
        <button
          onClick={() => {
            fetchLogs()
            fetchEstatisticas()
          }}
          className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
        >
          <RefreshCw className="w-4 h-4" />
          Atualizar
        </button>
      </div>

      {/* Estatísticas */}
      {estatisticas && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="bg-white p-4 rounded-lg shadow">
            <div className="text-sm text-gray-600">Total de Registros</div>
            <div className="text-2xl font-bold text-gray-900">{estatisticas.total || 0}</div>
          </div>
          <div className="bg-white p-4 rounded-lg shadow">
            <div className="text-sm text-gray-600">Sucessos</div>
            <div className="text-2xl font-bold text-green-600">
              {estatisticas.por_status?.success || 0}
            </div>
          </div>
          <div className="bg-white p-4 rounded-lg shadow">
            <div className="text-sm text-gray-600">Erros</div>
            <div className="text-2xl font-bold text-red-600">
              {estatisticas.por_status?.error || 0}
            </div>
          </div>
          <div className="bg-white p-4 rounded-lg shadow">
            <div className="text-sm text-gray-600">Avisos</div>
            <div className="text-2xl font-bold text-yellow-600">
              {estatisticas.por_status?.warning || 0}
            </div>
          </div>
        </div>
      )}

      {/* Filtros */}
      <div className="bg-white p-4 rounded-lg shadow">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Buscar
            </label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyPress={(e) => {
                  if (e.key === 'Enter') {
                    setPaginaAtual(1)
                    fetchLogs()
                  }
                }}
                placeholder="Buscar por ação, descrição..."
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Modelo
            </label>
            <Select
              value={filtros.model}
              onChange={(value) => handleFilterChange('model', value)}
              options={modelos}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Evento
            </label>
            <Select
              value={filtros.event}
              onChange={(value) => handleFilterChange('event', value)}
              options={eventos}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Status
            </label>
            <Select
              value={filtros.status}
              onChange={(value) => handleFilterChange('status', value)}
              options={statusOptions}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Data Início
            </label>
            <input
              type="date"
              value={filtros.data_inicio}
              onChange={(e) => handleFilterChange('data_inicio', e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Data Fim
            </label>
            <input
              type="date"
              value={filtros.data_fim}
              onChange={(e) => handleFilterChange('data_fim', e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>
        </div>
      </div>

      {/* Tabela de Logs */}
      <div className="bg-white rounded-lg shadow overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Data/Hora
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Usuário
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Ação
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Modelo
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Evento
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Status
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Ações
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-6 py-4 text-center text-gray-500">
                    Carregando...
                  </td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-4 text-center text-gray-500">
                    Nenhum registro encontrado
                  </td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr key={log.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      {formatDateTime(log.created_at)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      <div>
                        <div className="font-medium">
                          {log.usuario?.name || 'Sistema'}
                        </div>
                        {log.usuario?.email && (
                          <div className="text-xs text-gray-500">{log.usuario.email}</div>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-900">
                      <div className="max-w-xs truncate" title={log.action}>
                        {log.action}
                      </div>
                      {log.description && (
                        <div className="text-xs text-gray-500 mt-1 truncate" title={log.description}>
                          {log.description}
                        </div>
                      )}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      {log.model}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      {getEventBadge(log.event)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      {getStatusBadge(log.status)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm">
                      <button
                        onClick={() => {
                          setSelectedLog(log)
                          setShowDetails(true)
                        }}
                        className="text-blue-600 hover:text-blue-800 flex items-center gap-1"
                      >
                        <Eye className="w-4 h-4" />
                        Detalhes
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Paginação Melhorada */}
        {totalRegistros > 0 && (
          <div className="bg-gray-50 px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-gray-200">
            {/* Informações e seleção de itens por página */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
              <div className="text-sm text-gray-700">
                {totalRegistros > 0 ? (
                  <>
                    Mostrando <span className="font-medium">{from || ((paginaAtual - 1) * itensPorPagina + 1)}</span> a{' '}
                    <span className="font-medium">{to || Math.min(paginaAtual * itensPorPagina, totalRegistros)}</span> de{' '}
                    <span className="font-medium">{totalRegistros}</span> registros
                  </>
                ) : (
                  'Nenhum registro encontrado'
                )}
              </div>
              
              {/* Seleção de itens por página */}
              <div className="flex items-center gap-2">
                <label className="text-sm text-gray-700 whitespace-nowrap">
                  Itens por página:
                </label>
                <select
                  value={itensPorPagina}
                  onChange={(e) => handleItensPorPaginaChange(e.target.value)}
                  className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white"
                >
                  <option value="10">10</option>
                  <option value="25">25</option>
                  <option value="50">50</option>
                  <option value="100">100</option>
                  <option value="200">200</option>
                </select>
              </div>
            </div>

            {/* Controles de navegação */}
            {totalPaginas > 1 && (
              <div className="flex items-center gap-2">
                {/* Botão Primeira Página */}
                <button
                  onClick={() => goToPage(1)}
                  disabled={paginaAtual === 1}
                  className="p-2 border border-gray-300 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-100 transition-colors"
                  title="Primeira página"
                >
                  <ChevronsLeft className="w-4 h-4" />
                </button>

                {/* Botão Página Anterior */}
                <button
                  onClick={() => goToPage(paginaAtual - 1)}
                  disabled={paginaAtual === 1}
                  className="p-2 border border-gray-300 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-100 transition-colors"
                  title="Página anterior"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>

                {/* Números das páginas */}
                <div className="flex items-center gap-1">
                  {getPageNumbers().map((page, index) => {
                    if (page === '...') {
                      return (
                        <span key={`ellipsis-${index}`} className="px-2 text-gray-500">
                          ...
                        </span>
                      )
                    }
                    
                    const pageNum = page as number
                    const isActive = pageNum === paginaAtual
                    
                    return (
                      <button
                        key={pageNum}
                        onClick={() => goToPage(pageNum)}
                        className={`min-w-[2.5rem] px-3 py-1.5 text-sm font-medium rounded-lg transition-colors ${
                          isActive
                            ? 'bg-blue-600 text-white hover:bg-blue-700'
                            : 'border border-gray-300 text-gray-700 hover:bg-gray-100'
                        }`}
                      >
                        {pageNum}
                      </button>
                    )
                  })}
                </div>

                {/* Botão Próxima Página */}
                <button
                  onClick={() => goToPage(paginaAtual + 1)}
                  disabled={paginaAtual === totalPaginas}
                  className="p-2 border border-gray-300 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-100 transition-colors"
                  title="Próxima página"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>

                {/* Botão Última Página */}
                <button
                  onClick={() => goToPage(totalPaginas)}
                  disabled={paginaAtual === totalPaginas}
                  className="p-2 border border-gray-300 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-100 transition-colors"
                  title="Última página"
                >
                  <ChevronsRight className="w-4 h-4" />
                </button>

                {/* Informação de página atual */}
                <div className="ml-2 text-sm text-gray-600 hidden sm:block">
                  Página {paginaAtual} de {totalPaginas}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Modal de Detalhes */}
      {showDetails && selectedLog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/70 backdrop-blur-sm">
          <div className="bg-white rounded-lg shadow-xl max-w-4xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-gray-200">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-bold text-gray-900">Detalhes do Log</h2>
                <button
                  onClick={() => setShowDetails(false)}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <XCircle className="w-6 h-6" />
                </button>
              </div>
            </div>
            <div className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700">Data/Hora</label>
                  <p className="mt-1 text-sm text-gray-900">{formatDateTime(selectedLog.created_at)}</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">Status</label>
                  <p className="mt-1">{getStatusBadge(selectedLog.status)}</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">Usuário</label>
                  <p className="mt-1 text-sm text-gray-900">
                    {selectedLog.usuario?.name || 'Sistema'} ({selectedLog.usuario?.email || 'N/A'})
                  </p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">IP Address</label>
                  <p className="mt-1 text-sm text-gray-900">{selectedLog.ip_address || 'N/A'}</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">Ação</label>
                  <p className="mt-1 text-sm text-gray-900">{selectedLog.action}</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">Modelo</label>
                  <p className="mt-1 text-sm text-gray-900">{selectedLog.model}</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">Evento</label>
                  <p className="mt-1">{getEventBadge(selectedLog.event)}</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">Método HTTP</label>
                  <p className="mt-1 text-sm text-gray-900">{selectedLog.method || 'N/A'}</p>
                </div>
                {selectedLog.hospital && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Hospital</label>
                    <p className="mt-1 text-sm text-gray-900">{selectedLog.hospital.nome}</p>
                  </div>
                )}
                {selectedLog.url && (
                  <div className="col-span-2">
                    <label className="block text-sm font-medium text-gray-700">URL</label>
                    <p className="mt-1 text-sm text-gray-900 break-all">{selectedLog.url}</p>
                  </div>
                )}
                {selectedLog.description && (
                  <div className="col-span-2">
                    <label className="block text-sm font-medium text-gray-700">Descrição</label>
                    <p className="mt-1 text-sm text-gray-900">{selectedLog.description}</p>
                  </div>
                )}
                {selectedLog.error_message && (
                  <div className="col-span-2">
                    <label className="block text-sm font-medium text-gray-700 text-red-600">
                      Mensagem de Erro
                    </label>
                    <p className="mt-1 text-sm text-red-600">{selectedLog.error_message}</p>
                  </div>
                )}
              </div>

              {selectedLog.changes && Object.keys(selectedLog.changes).length > 0 && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Alterações
                  </label>
                  <div className="bg-gray-50 rounded-lg p-4 max-h-64 overflow-y-auto">
                    <pre className="text-xs text-gray-800">
                      {JSON.stringify(selectedLog.changes, null, 2)}
                    </pre>
                  </div>
                </div>
              )}

              {selectedLog.old_values && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Valores Anteriores
                  </label>
                  <div className="bg-gray-50 rounded-lg p-4 max-h-64 overflow-y-auto">
                    <pre className="text-xs text-gray-800">
                      {JSON.stringify(selectedLog.old_values, null, 2)}
                    </pre>
                  </div>
                </div>
              )}

              {selectedLog.new_values && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Valores Novos
                  </label>
                  <div className="bg-gray-50 rounded-lg p-4 max-h-64 overflow-y-auto">
                    <pre className="text-xs text-gray-800">
                      {JSON.stringify(selectedLog.new_values, null, 2)}
                    </pre>
                  </div>
                </div>
              )}
            </div>
            <div className="p-6 border-t border-gray-200 flex justify-end">
              <button
                onClick={() => setShowDetails(false)}
                className="px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-colors"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

