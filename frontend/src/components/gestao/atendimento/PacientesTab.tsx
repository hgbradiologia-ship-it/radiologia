'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { API_URL } from '@/config/api'
import { formatDate } from '@/utils'
import { toast } from '@/components/ui/Toast'
import { Plus, Search, User, Mail, Phone, MapPin, Calendar, Edit, Trash2, Eye, ChevronUp, ChevronDown, FileText, MapPin as MapPinIcon, ChevronLeft, ChevronRight, Download } from 'lucide-react'
import PacienteModal from './PacienteModal'
import PacienteDetailsModal from './PacienteDetailsModal'
import ConfirmDialog from '@/components/ui/ConfirmDialog'
import Select from '@/components/ui/Select'

interface Paciente {
  id: number
  nome: string
  nif: string
  email?: string
  telefone?: string
  data_nascimento?: string
  endereco?: string
  cidade?: string
  estado?: string
  ativo?: boolean
  created_at?: string
  consultas_count?: number
}

export default function PacientesTab() {
  const { token, user } = useAuth()
  // Garantir que pacientes seja sempre inicializado como array vazio
  const [pacientes, setPacientes] = useState<Paciente[]>(() => [])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [filters, setFilters] = useState({
    estado: '',
    ativo: '',
    idade_min: '',
    idade_max: '',
  })
  const [sortBy, setSortBy] = useState<{ field: string; direction: 'asc' | 'desc' }>({
    field: 'nome',
    direction: 'asc',
  })
  const [showModal, setShowModal] = useState(false)
  const [showDetails, setShowDetails] = useState(false)
  const [editingPaciente, setEditingPaciente] = useState<Paciente | null>(null)
  const [viewingPaciente, setViewingPaciente] = useState<Paciente | null>(null)
  const [deleteConfirm, setDeleteConfirm] = useState<{ isOpen: boolean; id: number | null }>({
    isOpen: false,
    id: null,
  })
  const [currentPage, setCurrentPage] = useState(1)
  const [pagination, setPagination] = useState({
    current_page: 1,
    last_page: 1,
    per_page: 15,
    total: 0,
    from: 0,
    to: 0,
  })

  const fetchPacientes = useCallback(async () => {
    try {
      setLoading(true)
      const params = new URLSearchParams()
      if (searchTerm) params.append('search', searchTerm)
      if (filters.estado) params.append('estado', filters.estado)
      if (filters.ativo !== '') params.append('ativo', filters.ativo)
      if (filters.idade_min) params.append('idade_min', filters.idade_min)
      if (filters.idade_max) params.append('idade_max', filters.idade_max)
      params.append('per_page', '15')
      params.append('page', currentPage.toString())
      params.append('sort_field', sortBy.field)
      params.append('sort_direction', sortBy.direction)

      const url = `${API_URL}/pacientes${params.toString() ? '?' + params.toString() : ''}`
      const response = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` },
      })

      if (!response.ok) {
        // Em caso de erro na resposta, garantir que pacientes seja um array vazio
        setPacientes([])
        if (response.status === 401) {
          toast.error('Não autorizado. Por favor, faça login novamente.')
        } else {
          toast.error('Erro ao carregar pacientes')
        }
        return
      }

      const data = await response.json()
      
      // Garantir que data.data seja sempre um array válido
      let pacientesData: Paciente[] = []
      
      if (data && typeof data === 'object') {
        if (Array.isArray(data.data)) {
          pacientesData = data.data
        } else if (Array.isArray(data)) {
          pacientesData = data
        }
      }
      
      // Garantir que pacientesData seja sempre um array
      if (!Array.isArray(pacientesData)) {
        pacientesData = []
      }
      
      setPacientes(pacientesData)
      
      if (data && typeof data === 'object' && data.current_page !== undefined) {
        setPagination({
          current_page: data.current_page || 1,
          last_page: data.last_page || 1,
          per_page: data.per_page || 15,
          total: data.total || 0,
          from: data.from || 0,
          to: data.to || 0,
        })
      }
    } catch (error) {
      console.error('Erro ao carregar pacientes:', error)
      // Garantir que pacientes seja sempre um array, mesmo em caso de erro
      setPacientes([])
      toast.error('Erro ao carregar pacientes')
    } finally {
      setLoading(false)
    }
  }, [token, searchTerm, filters, currentPage, sortBy])

  // Resetar para primeira página quando filtros ou ordenação mudarem
  useEffect(() => {
    if (currentPage !== 1) {
      setCurrentPage(1)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchTerm, filters.estado, filters.ativo, filters.idade_min, filters.idade_max, sortBy.field, sortBy.direction])

  useEffect(() => {
    if (token) {
      fetchPacientes()
    } else {
      // Se não houver token, garantir que pacientes seja um array vazio
      setPacientes([])
      setLoading(false)
    }
  }, [fetchPacientes, token])

  const calculateAge = (dataNascimento?: string) => {
    if (!dataNascimento) return null
    const today = new Date()
    const birth = new Date(dataNascimento)
    let age = today.getFullYear() - birth.getFullYear()
    const monthDiff = today.getMonth() - birth.getMonth()
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birth.getDate())) {
      age--
    }
    return age
  }

  const handleSort = (field: string) => {
    setSortBy({
      field,
      direction: sortBy.field === field && sortBy.direction === 'asc' ? 'desc' : 'asc',
    })
  }

  const SortIcon = ({ field }: { field: string }) => {
    if (sortBy.field !== field) return null
    return sortBy.direction === 'asc' ? (
      <ChevronUp className="w-4 h-4" />
    ) : (
      <ChevronDown className="w-4 h-4" />
    )
  }

  const handleDelete = async () => {
    if (!deleteConfirm.id) return

    try {
      const response = await fetch(`${API_URL}/pacientes/${deleteConfirm.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      })

      if (response.ok) {
        toast.success('Paciente excluído com sucesso!')
        fetchPacientes()
      } else {
        toast.error('Erro ao excluir paciente')
      }
    } catch (error) {
      toast.error('Erro ao excluir paciente')
    } finally {
      setDeleteConfirm({ isOpen: false, id: null })
    }
  }

  const exportarParaCSV = async () => {
    try {
      // Buscar todos os pacientes (sem paginação) para exportação
      const params = new URLSearchParams()
      if (searchTerm) params.append('search', searchTerm)
      if (filters.estado) params.append('estado', filters.estado)
      if (filters.ativo !== '') params.append('ativo', filters.ativo)
      if (filters.idade_min) params.append('idade_min', filters.idade_min)
      if (filters.idade_max) params.append('idade_max', filters.idade_max)
      params.append('per_page', '10000') // Buscar todos
      params.append('sort_field', sortBy.field)
      params.append('sort_direction', sortBy.direction)

      const url = `${API_URL}/pacientes${params.toString() ? '?' + params.toString() : ''}`
      const response = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` },
      })

      if (!response.ok) {
        toast.error('Erro ao buscar pacientes para exportação')
        return
      }

      const data = await response.json()
      const todosPacientes = data.data || []

      // Preparar dados para exportação
      const dadosExportacao = todosPacientes.map((paciente: Paciente) => ({
        'Nome': paciente.nome || '-',
        'NIF': paciente.nif || '-',
        'Telefone': paciente.telefone || '-',
        'Data de Nascimento': paciente.data_nascimento ? formatDate(paciente.data_nascimento, 'dd/MM/yyyy') : '-',
        'Idade': paciente.data_nascimento ? calculateAge(paciente.data_nascimento) || '-' : '-',
        'Endereço': paciente.endereco || '-',
        'Cidade': paciente.cidade || '-',
        'Estado': paciente.estado || '-',
        'Status': paciente.ativo ? 'Ativo' : 'Inativo',
        'Total Consultas': paciente.consultas_count || 0,
        'Data de Cadastro': paciente.created_at ? formatDate(paciente.created_at, 'dd/MM/yyyy') : '-',
      }))

      // Gerar nome do arquivo
      const dataAtual = new Date().toISOString().split('T')[0]
      const nomeArquivo = `Pacientes_${dataAtual}.csv`

      // Usar utilitário de exportação CSV
      const { exportToCSV } = await import('@/utils/csv')
      await exportToCSV(dadosExportacao, nomeArquivo, {
        title: 'Relatório de Pacientes',
        dateRange: `Gerado em ${formatDate(new Date().toISOString(), 'dd/MM/yyyy HH:mm')}`
      })
      
      toast.success(`Exportação realizada com sucesso! ${todosPacientes.length} paciente(s) exportado(s).`)
    } catch (error) {
      console.error('Erro ao exportar para CSV:', error)
      toast.error('Erro ao exportar para CSV')
    }
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="bg-white rounded-lg border border-gray-200 p-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Pacientes</h1>
            <p className="text-gray-600 mt-1">Gerencie o cadastro de pacientes</p>
          </div>
          <button
            onClick={exportarParaCSV}
            disabled={pacientes.length === 0}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-2 ${
              pacientes.length === 0
                ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                : 'bg-green-600 text-white hover:bg-green-700'
            }`}
            title="Exportar pacientes para CSV"
          >
            <Download className="w-4 h-4" />
            Exportar CSV
          </button>
        </div>
      </div>

      {/* Toolbar */}
      <div className="bg-white rounded-lg border-2 border-gray-200 p-2.5 shadow-sm">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-2">
          {/* Campo de Busca - Reduzido para dar mais espaço aos filtros */}
          <div className="lg:col-span-3">
            <div className="relative">
              <Search className="absolute left-2 top-1/2 transform -translate-y-1/2 text-gray-400 w-3.5 h-3.5" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Buscar por nome, NIF ou email..."
                className="w-full pl-8 pr-3 py-1.5 border border-gray-300 rounded-lg focus:ring-1 focus:ring-green-500 focus:border-green-500 outline-none text-sm"
              />
            </div>
          </div>
          
          {/* Filtros - Todos na mesma linha */}
          <div className="lg:col-span-9 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
            <Select
              value={filters.estado}
              onChange={(e) => setFilters({ ...filters, estado: e.target.value })}
              icon={<MapPinIcon className="w-3.5 h-3.5" />}
            >
              <option value="">Todos os estados</option>
              <option value="LU">Luanda</option>
              <option value="HU">Huambo</option>
              <option value="BI">Bié</option>
              <option value="BE">Benguela</option>
              <option value="CU">Cunene</option>
              <option value="CN">Cuando Cubango</option>
              <option value="CC">Cuanza Norte</option>
              <option value="CS">Cuanza Sul</option>
              <option value="ML">Malanje</option>
              <option value="UI">Uíge</option>
              <option value="ZA">Zaire</option>
              <option value="CB">Cabinda</option>
              <option value="LN">Lunda Norte</option>
              <option value="LS">Lunda Sul</option>
              <option value="HG">Huíla</option>
              <option value="NM">Namibe</option>
            </Select>
            
            <Select
              value={filters.ativo}
              onChange={(e) => setFilters({ ...filters, ativo: e.target.value })}
            >
              <option value="">Todos os status</option>
              <option value="true">Ativo</option>
              <option value="false">Inativo</option>
            </Select>
            
            <input
              type="number"
              value={filters.idade_min}
              onChange={(e) => setFilters({ ...filters, idade_min: e.target.value })}
              placeholder="Idade mín."
              min="0"
              max="150"
              className="w-full px-2 py-1.5 border border-gray-300 rounded-lg focus:ring-1 focus:ring-green-500 focus:border-green-500 outline-none text-sm"
            />
            
            <input
              type="number"
              value={filters.idade_max}
              onChange={(e) => setFilters({ ...filters, idade_max: e.target.value })}
              placeholder="Idade máx."
              min="0"
              max="150"
              className="w-full px-2 py-1.5 border border-gray-300 rounded-lg focus:ring-1 focus:ring-green-500 focus:border-green-500 outline-none text-sm"
            />
            
            <button
              onClick={() => {
                setEditingPaciente(null)
                setShowModal(true)
              }}
              className="px-3 py-1.5 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors text-sm font-medium flex items-center justify-center gap-1 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Novo
            </button>
          </div>
        </div>
      </div>

      {/* Patients Table */}
      <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
      {loading ? (
        <div className="text-center py-8">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-2 border-green-600 border-t-transparent"></div>
          <p className="mt-2 text-sm text-gray-600">Carregando...</p>
        </div>
      ) : pacientes.length === 0 ? (
        <div className="bg-gray-50 rounded-lg p-8 text-center border border-gray-200">
          <User className="w-12 h-12 mx-auto mb-3 text-gray-400" />
          <p className="text-sm text-gray-600">
            {searchTerm || filters.estado
              ? 'Nenhum paciente encontrado'
              : 'Nenhum paciente cadastrado'}
          </p>
        </div>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full table-auto">
              <thead className="bg-gradient-to-r from-gray-50 to-gray-100 border-b-2 border-gray-200">
                <tr>
                  <th className="px-3 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
                    <button
                      onClick={() => handleSort('nome')}
                      className="flex items-center gap-1 hover:text-gray-900 transition-colors"
                    >
                      NOME
                      <SortIcon field="nome" />
                    </button>
                  </th>
                  <th className="px-3 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
                    <button
                      onClick={() => handleSort('nif')}
                      className="flex items-center gap-1 hover:text-gray-900 transition-colors"
                    >
                      NIF
                      <SortIcon field="nif" />
                    </button>
                  </th>
                  <th className="px-3 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">TELEFONE</th>
                  <th className="px-3 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">IDADE</th>
                  <th className="px-3 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">LOCALIZAÇÃO</th>
                  <th className="px-3 py-3 text-center text-xs font-semibold text-gray-700 uppercase tracking-wider">CONSULTAS</th>
                  <th className="px-3 py-3 text-right text-xs font-semibold text-gray-700 uppercase tracking-wider">AÇÕES</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {(() => {
                  // Garantir que pacientes seja sempre um array válido
                  const pacientesArray = Array.isArray(pacientes) ? pacientes : []
                  
                  if (pacientesArray.length === 0) {
                    return (
                      <tr>
                        <td colSpan={7} className="px-3 py-8 text-center text-sm text-gray-500">
                          {loading ? 'Carregando pacientes...' : 'Nenhum paciente encontrado'}
                        </td>
                      </tr>
                    )
                  }
                  
                  return pacientesArray.map((paciente) => {
                  const age = calculateAge(paciente.data_nascimento)
                  return (
                    <tr
                      key={paciente.id}
                      className="hover:bg-gray-50 transition-colors"
                    >
                      <td className="px-3 py-3 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${paciente.ativo !== false ? 'bg-green-100' : 'bg-gray-200'}`}>
                            <User className={`w-4 h-4 ${paciente.ativo !== false ? 'text-green-600' : 'text-gray-500'}`} />
                          </div>
                          <span className="text-sm font-medium text-gray-900">{paciente.nome}</span>
                          {paciente.ativo === false && (
                            <span className="text-xs text-gray-500">(Inativo)</span>
                          )}
                        </div>
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        <span className="text-sm text-gray-700">{paciente.nif}</span>
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        {paciente.telefone ? (
                          <div className="flex items-center gap-1.5 text-sm text-gray-600">
                            <Phone className="w-3.5 h-3.5 text-gray-400" />
                            <span>{paciente.telefone}</span>
                          </div>
                        ) : (
                          <span className="text-xs text-gray-400">-</span>
                        )}
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        {paciente.data_nascimento && age !== null ? (
                          <span className="text-sm text-gray-700">{age} anos</span>
                        ) : (
                          <span className="text-xs text-gray-400">-</span>
                        )}
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        {(paciente.cidade || paciente.estado) ? (
                          <div className="flex items-center gap-1.5 text-sm text-gray-700">
                            <MapPin className="w-3.5 h-3.5 text-gray-400" />
                            <span>
                              {paciente.cidade}
                              {paciente.estado && `, ${paciente.estado}`}
                            </span>
                          </div>
                        ) : (
                          <span className="text-xs text-gray-400">-</span>
                        )}
                      </td>
                      <td className="px-3 py-3 text-center whitespace-nowrap">
                        <div className="flex items-center justify-center gap-1">
                          <FileText className="w-3.5 h-3.5 text-gray-400" />
                          <span className="text-sm font-medium text-gray-700">
                            {paciente.consultas_count || 0}
                          </span>
                        </div>
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => {
                              setViewingPaciente(paciente)
                              setShowDetails(true)
                            }}
                            className="px-3 py-1.5 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors flex items-center gap-1.5"
                            title="Ver detalhes"
                          >
                            <Eye className="w-4 h-4" />
                            Detalhes
                          </button>
                          <button
                            onClick={() => {
                              setEditingPaciente(paciente)
                              setShowModal(true)
                            }}
                            className="p-1.5 text-gray-600 hover:text-green-600 hover:bg-green-50 rounded transition-colors"
                            title="Editar"
                          >
                            <Edit className="w-4 h-4" />
                          </button>
                          {/* Botão de deletar - apenas para admin_master */}
                          {user?.role === 'admin_master' && (
                            <button
                              onClick={() => setDeleteConfirm({ isOpen: true, id: paciente.id })}
                              className="p-1.5 text-gray-600 hover:text-red-600 hover:bg-red-50 rounded transition-colors"
                              title="Excluir"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })
                })()}
              </tbody>
            </table>
          </div>
          
          {/* Pagination and Summary */}
          <div className="bg-gray-50 px-4 py-3 border-t border-gray-200">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <p className="text-xs text-gray-600">
                Mostrando <span className="font-medium text-gray-900">{pagination.from || 0}</span> a{' '}
                <span className="font-medium text-gray-900">{pagination.to || 0}</span> de{' '}
                <span className="font-medium text-gray-900">{pagination.total || 0}</span> paciente{pagination.total !== 1 ? 's' : ''}
              </p>
              
              {pagination.last_page > 1 && (
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                    disabled={currentPage === 1 || loading}
                    className="px-3 py-1.5 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1 transition-colors"
                  >
                    <ChevronLeft className="w-4 h-4" />
                    Anterior
                  </button>
                  
                  <div className="flex items-center gap-1">
                    {(() => {
                      const pages: (number | string)[] = []
                      const totalPages = pagination.last_page
                      const current = currentPage
                      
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
                              currentPage === page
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
                    disabled={currentPage === pagination.last_page || loading}
                    className="px-3 py-1.5 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1 transition-colors"
                  >
                    Próxima
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          </div>
        </>
      )}
      </div>

      {/* Modals */}
      {showModal && (
        <PacienteModal
          paciente={editingPaciente}
          onClose={() => {
            setShowModal(false)
            setEditingPaciente(null)
          }}
          onSuccess={() => {
            setShowModal(false)
            setEditingPaciente(null)
            fetchPacientes()
          }}
        />
      )}

      {showDetails && viewingPaciente && (
        <PacienteDetailsModal
          pacienteId={viewingPaciente.id}
          onClose={() => {
            setShowDetails(false)
            setViewingPaciente(null)
          }}
          onEdit={() => {
            setShowDetails(false)
            setEditingPaciente(viewingPaciente)
            setShowModal(true)
          }}
        />
      )}

      {/* Delete Confirm */}
      <ConfirmDialog
        isOpen={deleteConfirm.isOpen}
        title="Confirmar Exclusão"
        message="Tem certeza que deseja excluir este paciente? Esta ação não pode ser desfeita e o paciente pode ter consultas associadas."
        confirmText="Excluir"
        cancelText="Cancelar"
        type="danger"
        onConfirm={handleDelete}
        onCancel={() => setDeleteConfirm({ isOpen: false, id: null })}
      />
    </div>
  )
}

