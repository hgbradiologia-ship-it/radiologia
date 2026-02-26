'use client'

import { useEffect, useState } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { useRouter } from 'next/navigation'
import { API_URL } from '@/config/api'
import { 
  Calendar, Clock, CheckCircle, Activity, 
  BarChart3, TrendingUp, Building2, Loader2, ChevronLeft, ChevronRight, Search
} from 'lucide-react'

export default function DashboardPage() {
  const { user, loading } = useAuth()
  const router = useRouter()
  const [dashboardData, setDashboardData] = useState<any>(null)
  const [consultasStats, setConsultasStats] = useState({
    totalConsultas: 0,
    consultasHoje: 0,
    consultasPendentes: 0,
    consultasRealizadas: 0,
  })
  const [selectedHospitalIndex, setSelectedHospitalIndex] = useState(0)
  const [scrollPosition, setScrollPosition] = useState(0)
  const [activeTab, setActiveTab] = useState<'status' | 'meses' | 'detalhado'>('status')
  const [searchTerm, setSearchTerm] = useState('')
  const [currentPage, setCurrentPage] = useState(1)
  const itemsPerPage = 10

  // Redirecionar médicos para seu dashboard específico
  useEffect(() => {
    if (!loading && user?.role === 'medico') {
      router.push('/gestao/medico/dashboard')
    }
  }, [user, loading, router])

  useEffect(() => {
    if (!loading && !user) {
      router.push('/gestao/login')
    } else if (user && user.role === 'medico') {
      router.push('/gestao/medico/dashboard')
    }
  }, [user, loading, router])

  useEffect(() => {
    if (user && (user.role === 'admin' || user.role === 'admin_master' || user.role === 'gestor' || user.role === 'atendente')) {
      fetchDashboardData()
      fetchConsultasStats()
    }
  }, [user])

  // Calcular valores antes dos returns condicionais para manter hooks na mesma ordem
  const isAdminMaster = user?.role === 'admin_master'
  const isAdmin = user?.role === 'admin'
  const isGestor = user?.role === 'gestor'
  const isAtendente = user?.role === 'atendente'
  
  // Apenas admin_master pode ver dados de todos os hospitais (dados_por_hospital)
  // Admin normal, gestor e atendente veem apenas dados do seu hospital
  let dadosPorHospital = isAdminMaster ? (dashboardData?.dados_por_hospital || []) : []
  const dadosHospitalGestor = dashboardData?.dados_hospital_gestor

  // Dados para exibir:
  // - Admin_master: vê todos os hospitais (dados_por_hospital)
  // - Admin normal, gestor, atendente: veem apenas dados do seu hospital
  const todosDadosParaExibir = isAdminMaster 
    ? dadosPorHospital 
    : (dadosHospitalGestor ? [dadosHospitalGestor] : [])
  
  // Filtrar por termo de busca
  const dadosFiltrados = searchTerm
    ? todosDadosParaExibir.filter((d: any) =>
        d.hospital.nome.toLowerCase().includes(searchTerm.toLowerCase()) ||
        d.hospital.tipo.toLowerCase().includes(searchTerm.toLowerCase())
      )
    : todosDadosParaExibir
  
  // Paginação
  const totalPages = Math.ceil(dadosFiltrados.length / itemsPerPage)
  const startIndex = (currentPage - 1) * itemsPerPage
  const endIndex = startIndex + itemsPerPage
  const dadosParaExibir = dadosFiltrados.slice(startIndex, endIndex)
  
  // Resetar página quando o termo de busca mudar
  useEffect(() => {
    setCurrentPage(1)
  }, [searchTerm])
  
  // Calcular estatísticas totais a partir dos dados dos hospitais (todos, não apenas os paginados)
  const consultasStatsAtualizadas = todosDadosParaExibir.length > 0 ? {
    totalConsultas: todosDadosParaExibir.reduce((sum: number, d: any) => 
      sum + (d.consultas.por_status?.agendada || 0) + 
      (d.consultas.por_status?.confirmada || 0) + 
      (d.consultas.por_status?.realizada || 0) + 
      (d.consultas.por_status?.cancelada || 0), 0
    ),
    consultasHoje: todosDadosParaExibir.reduce((sum: number, d: any) => sum + (d.consultas.hoje || 0), 0),
    consultasPendentes: todosDadosParaExibir.reduce((sum: number, d: any) => 
      sum + (d.consultas.por_status?.agendada || 0) + (d.consultas.por_status?.confirmada || 0), 0
    ),
    consultasRealizadas: todosDadosParaExibir.reduce((sum: number, d: any) => 
      sum + (d.consultas.por_status?.realizada || 0), 0
    ),
  } : consultasStats

  // Atualizar posição do scroll quando o container mudar (deve estar antes dos returns)
  useEffect(() => {
    // Aguardar renderização do DOM
    let container: HTMLElement | null = null
    let handleScroll: (() => void) | null = null
    
    const timeoutId = setTimeout(() => {
      container = document.getElementById('hospitais-container')
      if (!container) return
      
      handleScroll = () => {
        if (container) {
          setScrollPosition(container.scrollLeft)
        }
      }
      
      container.addEventListener('scroll', handleScroll)
    }, 100)
    
    // Cleanup
    return () => {
      clearTimeout(timeoutId)
      if (container && handleScroll) {
        container.removeEventListener('scroll', handleScroll)
      }
    }
  }, [dashboardData, dadosParaExibir.length])

  const fetchDashboardData = async () => {
    try {
      const token = localStorage.getItem('token')
      if (!token) return
      
      // Admin e admin_master usam /admin/dashboard, gestor e atendente usam /dashboard
      const endpoint = (user?.role === 'admin' || user?.role === 'admin_master')
        ? `${API_URL}/admin/dashboard`
        : `${API_URL}/dashboard`
      
      const response = await fetch(endpoint, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      })
      
      if (response.status === 403) {
        console.error('Acesso negado')
        return
      }
      
      if (response.ok) {
        const data = await response.json()
        setDashboardData(data)
      } else {
        console.error('Erro ao buscar estatísticas:', response.status)
      }
    } catch (error) {
      console.error('Erro ao buscar estatísticas:', error)
    }
  }

  const fetchConsultasStats = async () => {
    try {
      const response = await fetch(`${API_URL}/consultas?per_page=1000`, {
        headers: {
          Authorization: `Bearer ${localStorage.getItem('token')}`,
        },
      })
      const data = await response.json()
      
      const hoje = new Date().toISOString().split('T')[0]
      const consultasHoje = data.data?.filter((c: any) => c.data_consulta === hoje).length || 0
      const consultasPendentes = data.data?.filter((c: any) => c.status === 'agendada' || c.status === 'confirmada').length || 0
      const consultasRealizadas = data.data?.filter((c: any) => c.status === 'realizada').length || 0

      setConsultasStats({
        totalConsultas: data.data?.length || 0,
        consultasHoje,
        consultasPendentes,
        consultasRealizadas,
      })
    } catch (error) {
      console.error('Erro ao buscar estatísticas de consultas:', error)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <Loader2 className="w-8 h-8 animate-spin text-green-600 mx-auto mb-4" />
          <p className="text-gray-600">Carregando...</p>
        </div>
      </div>
    )
  }

  if (!user) {
    return null
  }

  const consultasCards = [
    {
      title: 'Total',
      value: consultasStatsAtualizadas.totalConsultas,
      icon: Calendar,
      bgColor: 'bg-green-50',
      iconColor: 'text-green-600',
    },
    {
      title: 'Hoje',
      value: consultasStatsAtualizadas.consultasHoje,
      icon: Clock,
      bgColor: 'bg-blue-50',
      iconColor: 'text-blue-600',
    },
    {
      title: 'Pendentes',
      value: consultasStatsAtualizadas.consultasPendentes,
      icon: Activity,
      bgColor: 'bg-orange-50',
      iconColor: 'text-orange-600',
    },
    {
      title: 'Realizadas',
      value: consultasStatsAtualizadas.consultasRealizadas,
      icon: CheckCircle,
      bgColor: 'bg-green-50',
      iconColor: 'text-green-600',
    },
  ]

  // Cores para gráficos comparativos (paleta profissional)
  const cores = [
    { bg: '#3b82f6', light: '#dbeafe', text: '#1e40af' }, // blue
    { bg: '#10b981', light: '#d1fae5', text: '#065f46' }, // green
    { bg: '#f59e0b', light: '#fef3c7', text: '#92400e' }, // amber
    { bg: '#ef4444', light: '#fee2e2', text: '#991b1b' }, // red
    { bg: '#8b5cf6', light: '#ede9fe', text: '#5b21b6' }, // purple
    { bg: '#ec4899', light: '#fce7f3', text: '#9f1239' }, // pink
    { bg: '#06b6d4', light: '#cffafe', text: '#164e63' }, // cyan
    { bg: '#84cc16', light: '#f7fee7', text: '#365314' }, // lime
  ]


  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white rounded-lg border border-gray-200 p-4">
      <div>
          <h1 className="text-2xl font-bold text-gray-900">Dashboard - Consultas</h1>
          <p className="text-gray-600 mt-0.5 text-sm">Bem-vindo, {user?.name}</p>
          {isGestor && dadosHospitalGestor && (
            <p className="text-sm text-blue-600 mt-1">
              Hospital: {dadosHospitalGestor.hospital.nome}
            </p>
          )}
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {consultasCards.map((stat, index) => {
          const Icon = stat.icon
          return (
            <div
              key={index}
              className="bg-white rounded-lg border border-gray-200 p-3 hover:border-green-500 transition-colors shadow-sm"
            >
              <div className="flex items-center justify-between mb-2">
                <div className={`${stat.bgColor} rounded-lg p-2`}>
                  <Icon className={`w-4 h-4 ${stat.iconColor}`} />
                </div>
              </div>
              <div className="text-xl font-semibold text-gray-900 mb-1">{stat.value}</div>
              <div className="text-xs text-gray-600">{stat.title}</div>
            </div>
          )
        })}
      </div>

      {/* Gráficos Comparativos por Hospital (Admin) ou Gráfico do Hospital (Gestor) */}
      {dadosParaExibir.length > 0 && (
        <>
          {/* Tabs para organizar gráficos quando houver muitos hospitais */}
          {isAdminMaster && dadosParaExibir.length > 3 && (
            <div className="bg-white rounded-lg border border-gray-200 p-1 shadow-sm">
              <div className="flex gap-1">
                <button
                  onClick={() => setActiveTab('status')}
                  className={`flex-1 px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                    activeTab === 'status'
                      ? 'bg-green-600 text-white'
                      : 'text-gray-600 hover:bg-gray-100'
                  }`}
                >
                  Por Status
                </button>
                <button
                  onClick={() => setActiveTab('meses')}
                  className={`flex-1 px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                    activeTab === 'meses'
                      ? 'bg-green-600 text-white'
                      : 'text-gray-600 hover:bg-gray-100'
                  }`}
                >
                  Por Mês
                </button>
                <button
                  onClick={() => setActiveTab('detalhado')}
                  className={`flex-1 px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                    activeTab === 'detalhado'
                      ? 'bg-green-600 text-white'
                      : 'text-gray-600 hover:bg-gray-100'
                  }`}
                >
                  Detalhado
                </button>
              </div>
            </div>
          )}

          {/* Gráfico Comparativo: Consultas por Status - Tabela com Gráficos */}
          {isAdminMaster && todosDadosParaExibir.length > 0 && (activeTab === 'status' || todosDadosParaExibir.length <= 3) && (
            <div className="bg-white rounded-lg border border-gray-200 p-4 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                  <BarChart3 className="w-5 h-5 text-green-600" />
                  Consultas por Status - Comparativo entre Hospitais
                  <span className="text-sm font-normal text-gray-500 ml-2">
                    ({dadosFiltrados.length} de {todosDadosParaExibir.length} hospitais)
                  </span>
                </h2>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <input
                    type="text"
                    placeholder="Buscar hospital..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-10 pr-4 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-green-500 w-64"
                  />
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full min-w-[800px]">
                  <thead>
                    <tr className="border-b border-gray-200">
                      <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700 sticky left-0 bg-white z-10">
                        Hospital
                      </th>
                      <th className="text-center py-3 px-4 text-sm font-semibold text-gray-700">Agendadas</th>
                      <th className="text-center py-3 px-4 text-sm font-semibold text-gray-700">Confirmadas</th>
                      <th className="text-center py-3 px-4 text-sm font-semibold text-gray-700">Realizadas</th>
                      <th className="text-center py-3 px-4 text-sm font-semibold text-gray-700">Canceladas</th>
                      <th className="text-center py-3 px-4 text-sm font-semibold text-gray-700">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dadosParaExibir.map((dado: any, idx: number) => {
                      const agendada = dado.consultas.por_status?.agendada || 0
                      const confirmada = dado.consultas.por_status?.confirmada || 0
                      const realizada = dado.consultas.por_status?.realizada || 0
                      const cancelada = dado.consultas.por_status?.cancelada || 0
                      const total = agendada + confirmada + realizada + cancelada
                      const maxTotal = Math.max(...dadosParaExibir.map((d: any) => 
                        (d.consultas.por_status?.agendada || 0) + 
                        (d.consultas.por_status?.confirmada || 0) + 
                        (d.consultas.por_status?.realizada || 0) + 
                        (d.consultas.por_status?.cancelada || 0)
                      ), 1)
                      
                      return (
                        <tr key={idx} className="border-b border-gray-100 hover:bg-gray-50">
                          <td className="py-3 px-4 sticky left-0 bg-white z-10">
                            <div className="flex items-center gap-2">
                              <div
                                className="w-3 h-3 rounded-full flex-shrink-0"
                                style={{ backgroundColor: cores[idx % cores.length].bg }}
                              />
                              <div>
                                <div className="text-sm font-medium text-gray-900">{dado.hospital.nome}</div>
                                <div className="text-xs text-gray-500">
                                  {dado.hospital.tipo === 'central' ? 'Central' : 'Municipal'}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-2">
                              <div className="flex-1 bg-gray-100 rounded-full h-6 overflow-hidden">
                                <div
                                  className="h-full bg-yellow-500 flex items-center justify-end pr-2"
                                  style={{ width: `${maxTotal > 0 ? (agendada / maxTotal) * 100 : 0}%` }}
                                >
                                  {agendada > 0 && (agendada / maxTotal) * 100 > 15 && (
                                    <span className="text-xs font-medium text-white">{agendada}</span>
                                  )}
                                </div>
                              </div>
                              <span className="text-sm font-semibold text-gray-900 w-12 text-right">{agendada}</span>
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-2">
                              <div className="flex-1 bg-gray-100 rounded-full h-6 overflow-hidden">
                                <div
                                  className="h-full bg-blue-500 flex items-center justify-end pr-2"
                                  style={{ width: `${maxTotal > 0 ? (confirmada / maxTotal) * 100 : 0}%` }}
                                >
                                  {confirmada > 0 && (confirmada / maxTotal) * 100 > 15 && (
                                    <span className="text-xs font-medium text-white">{confirmada}</span>
                                  )}
                                </div>
                              </div>
                              <span className="text-sm font-semibold text-gray-900 w-12 text-right">{confirmada}</span>
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-2">
                              <div className="flex-1 bg-gray-100 rounded-full h-6 overflow-hidden">
                                <div
                                  className="h-full bg-green-500 flex items-center justify-end pr-2"
                                  style={{ width: `${maxTotal > 0 ? (realizada / maxTotal) * 100 : 0}%` }}
                                >
                                  {realizada > 0 && (realizada / maxTotal) * 100 > 15 && (
                                    <span className="text-xs font-medium text-white">{realizada}</span>
                                  )}
              </div>
            </div>
                              <span className="text-sm font-semibold text-gray-900 w-12 text-right">{realizada}</span>
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-2">
                              <div className="flex-1 bg-gray-100 rounded-full h-6 overflow-hidden">
                                <div
                                  className="h-full bg-red-500 flex items-center justify-end pr-2"
                                  style={{ width: `${maxTotal > 0 ? (cancelada / maxTotal) * 100 : 0}%` }}
                                >
                                  {cancelada > 0 && (cancelada / maxTotal) * 100 > 15 && (
                                    <span className="text-xs font-medium text-white">{cancelada}</span>
                                  )}
                </div>
              </div>
                              <span className="text-sm font-semibold text-gray-900 w-12 text-right">{cancelada}</span>
                            </div>
                          </td>
                          <td className="py-3 px-4 text-center">
                            <span className="text-sm font-bold text-gray-900">{total}</span>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
              
              {/* Paginação */}
              {totalPages > 1 && (
                <div className="flex items-center justify-between mt-4 pt-4 border-t border-gray-200">
                  <div className="text-sm text-gray-600">
                    Mostrando {startIndex + 1} a {Math.min(endIndex, dadosFiltrados.length)} de {dadosFiltrados.length} hospitais
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                      disabled={currentPage === 1}
                      className="px-3 py-1.5 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1"
                    >
                      <ChevronLeft className="w-4 h-4" />
                      Anterior
                    </button>
                    <div className="flex items-center gap-1">
                      {Array.from({ length: totalPages }, (_, i) => i + 1)
                        .filter(page => {
                          // Mostrar primeira, última, atual e adjacentes
                          return page === 1 || 
                                 page === totalPages || 
                                 (page >= currentPage - 1 && page <= currentPage + 1)
                        })
                        .map((page, idx, arr) => {
                          // Adicionar "..." quando necessário
                          const prevPage = arr[idx - 1]
                          const showEllipsis = prevPage && page - prevPage > 1
                          
                          return (
                            <div key={page} className="flex items-center gap-1">
                              {showEllipsis && <span className="px-2 text-gray-500">...</span>}
                              <button
                                onClick={() => setCurrentPage(page)}
                                className={`px-3 py-1.5 rounded-lg text-sm font-medium ${
                                  currentPage === page
                                    ? 'bg-green-600 text-white'
                                    : 'border border-gray-300 text-gray-700 hover:bg-gray-50'
                                }`}
                              >
                                {page}
                              </button>
                            </div>
                          )
                        })}
                    </div>
                    <button
                      onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                      disabled={currentPage === totalPages}
                      className="px-3 py-1.5 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1"
                    >
                      Próxima
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Gráfico: Consultas dos Últimos 6 Meses - Comparativo Melhorado */}
          {isAdminMaster && dadosParaExibir.length > 1 && (activeTab === 'meses' || dadosParaExibir.length <= 3) && (
            <div className="bg-white rounded-lg border border-gray-200 p-4 shadow-sm">
              <h2 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-purple-600" />
                Consultas dos Últimos 6 Meses - Comparativo
              </h2>
              
              {/* Container com scroll horizontal se necessário */}
              <div className="relative">
                {dadosParaExibir.length > 3 && (
                  <>
                    <button
                      onClick={() => {
                        const container = document.getElementById('meses-container')
                        if (container) {
                          container.scrollBy({ left: -200, behavior: 'smooth' })
                        }
                      }}
                      className="absolute left-0 top-1/2 -translate-y-1/2 z-10 p-2 bg-white rounded-full shadow-lg border border-gray-200 hover:bg-gray-50"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => {
                        const container = document.getElementById('meses-container')
                        if (container) {
                          container.scrollBy({ left: 200, behavior: 'smooth' })
                        }
                      }}
                      className="absolute right-0 top-1/2 -translate-y-1/2 z-10 p-2 bg-white rounded-full shadow-lg border border-gray-200 hover:bg-gray-50"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </>
                )}
                
                <div 
                  id="meses-container"
                  className={`flex items-end justify-between gap-2 h-72 ${dadosParaExibir.length > 3 ? 'overflow-x-auto pb-4 scroll-smooth' : ''}`}
                  style={{ scrollbarWidth: 'thin', scrollBehavior: 'smooth' }}
                >
                  {(dadosParaExibir[0]?.consultas?.ultimos_meses || dashboardData?.consultas?.ultimos_meses || []).map((mes: any, mesIndex: number) => {
                    const maxValue = Math.max(
                      ...dadosParaExibir.map((d: any) => 
                        d.consultas.ultimos_meses?.[mesIndex]?.total || 0
                      ),
                      1
                    )
                    
                    return (
                      <div key={mesIndex} className="flex-1 min-w-[60px] flex flex-col items-center justify-end gap-2">
                        <div className="w-full flex items-end justify-center gap-0.5" style={{ height: '240px' }}>
                          {dadosParaExibir.map((dado: any, hospIndex: number) => {
                            const valor = dado.consultas.ultimos_meses?.[mesIndex]?.total || 0
                            const percentage = maxValue > 0 ? (valor / maxValue) * 100 : 0
                            const cor = cores[hospIndex % cores.length]
                            
                            return (
                              <div
                                key={hospIndex}
                                className="flex items-end group relative"
                                style={{ height: '100%', width: `${100 / dadosParaExibir.length}%`, maxWidth: '20px' }}
                              >
                                <div
                                  className="w-full rounded-t transition-all duration-500 hover:opacity-90 cursor-pointer shadow-md"
                                  style={{
                                    height: `${percentage}%`,
                                    backgroundColor: cor.bg,
                                    minHeight: valor > 0 ? '4px' : '0',
                                  }}
                                  title={`${dado.hospital.nome}: ${valor} consultas em ${mes.mes}`}
                                >
                                  {/* Tooltip on hover */}
                                  <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 hidden group-hover:block bg-gray-900 text-white text-xs rounded px-2 py-1 whitespace-nowrap z-20">
                                    {dado.hospital.nome}: {valor}
                                    <div className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-gray-900"></div>
                                  </div>
                                </div>
                              </div>
                            )
                          })}
                        </div>
                        <div className="text-xs text-gray-600 text-center transform -rotate-45 origin-center whitespace-nowrap" style={{ width: '60px', marginTop: '8px' }}>
                          {mes.mes}
                        </div>
                        <div className="text-xs font-medium text-gray-900">
                          {dadosParaExibir.reduce((sum: number, d: any) => 
                            sum + (d.consultas.ultimos_meses?.[mesIndex]?.total || 0), 0
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
              
              {/* Legenda */}
              <div className="flex flex-wrap gap-3 mt-4 pt-4 border-t border-gray-200">
                {dadosParaExibir.map((dado: any, idx: number) => {
                  const cor = cores[idx % cores.length]
                  return (
                    <div key={idx} className="flex items-center gap-2">
                      <div
                        className="w-4 h-4 rounded shadow-sm"
                        style={{ backgroundColor: cor.bg }}
                      />
                      <span className="text-xs text-gray-700 font-medium">{dado.hospital.nome}</span>
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {/* Gráfico Individual: Consultas dos Últimos 6 Meses (Gestor ou Admin com um hospital) */}
          {(!isAdminMaster || dadosParaExibir.length === 1) && dadosParaExibir[0]?.consultas?.ultimos_meses && (
            <div className="bg-white rounded-lg border border-gray-200 p-4 shadow-sm">
              <h2 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-purple-600" />
                Consultas dos Últimos 6 Meses
                {isGestor && dadosHospitalGestor && (
                  <span className="text-sm font-normal text-gray-600">
                    - {dadosHospitalGestor.hospital.nome}
                  </span>
                )}
              </h2>
              <div className="flex items-end justify-between gap-2 h-72">
                {dadosParaExibir[0].consultas.ultimos_meses.map((item: any, index: number) => {
                  const maxValue = Math.max(
                    ...dadosParaExibir[0].consultas.ultimos_meses.map((m: any) => m.total),
                    1
                  )
                  const percentage = maxValue > 0 ? (item.total / maxValue) * 100 : 0
                  return (
                    <div key={index} className="flex-1 flex flex-col items-center justify-end gap-2 group">
                      <div className="relative w-full flex items-end justify-center" style={{ height: '240px' }}>
                        <div
                          className="w-full bg-gradient-to-t from-green-500 via-green-400 to-green-300 rounded-t-lg transition-all duration-500 hover:from-green-600 hover:via-green-500 hover:to-green-400 shadow-md cursor-pointer"
                          style={{ height: `${percentage}%`, minHeight: item.total > 0 ? '4px' : '0' }}
                          title={`${item.mes}: ${item.total} consultas`}
                        >
                          {/* Tooltip */}
                          <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 hidden group-hover:block bg-gray-900 text-white text-xs rounded px-2 py-1 whitespace-nowrap z-20">
                            {item.mes}: {item.total} consultas
                            <div className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-gray-900"></div>
                          </div>
                        </div>
                      </div>
                      <div className="text-xs text-gray-600 text-center transform -rotate-45 origin-center whitespace-nowrap" style={{ width: '60px', marginTop: '8px' }}>
                        {item.mes}
                      </div>
                      <div className="text-xs font-semibold text-gray-900">{item.total}</div>
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {/* Gráfico: Consultas por Status (Individual por Hospital) - Design em Grid */}
          {isAdminMaster && dadosParaExibir.length > 1 && (activeTab === 'detalhado' || dadosParaExibir.length <= 3) ? (
            <div className="bg-white rounded-lg border border-gray-200 p-4 shadow-sm">
              <h2 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
                <BarChart3 className="w-5 h-5 text-blue-600" />
                Consultas por Status - Detalhado por Hospital
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {dadosParaExibir.map((dado: any, hospIndex: number) => {
                  const cor = cores[hospIndex % cores.length]
                  return (
                    <div key={hospIndex} className="border border-gray-200 rounded-lg p-3 bg-gray-50">
                      <h3 className="text-sm font-semibold text-gray-900 mb-3 flex items-center gap-2">
                        <div
                          className="w-3 h-3 rounded-full"
                          style={{ backgroundColor: cor.bg }}
                        />
                        {dado.hospital.nome}
                        <span className="text-xs font-normal text-gray-500">
                          ({dado.hospital.tipo === 'central' ? 'Central' : 'Municipal'})
                        </span>
                      </h3>
                      <div className="space-y-2">
                        {Object.entries(dado.consultas.por_status || {}).map(([status, total]: [string, any]) => {
                  const statusLabels: { [key: string]: string } = {
                    agendada: 'Agendadas',
                    confirmada: 'Confirmadas',
                    realizada: 'Realizadas',
                    cancelada: 'Canceladas',
                  }
                          const statusColors: { [key: string]: { bg: string; light: string; text: string } } = {
                            agendada: { bg: '#fbbf24', light: '#fef3c7', text: '#92400e' },
                            confirmada: { bg: '#3b82f6', light: '#dbeafe', text: '#1e40af' },
                            realizada: { bg: '#10b981', light: '#d1fae5', text: '#065f46' },
                            cancelada: { bg: '#ef4444', light: '#fee2e2', text: '#991b1b' },
                          }
                          
                          const maxValue = Math.max(...Object.values(dado.consultas.por_status || {}), 1)
                          const percentage = maxValue > 0 ? (total / maxValue) * 100 : 0

                  return (
                            <div key={status} className="space-y-1">
                              <div className="flex items-center justify-between text-xs">
                                <span className="font-medium text-gray-700">{statusLabels[status] || status}</span>
                                <span className="text-gray-600 font-semibold">{total}</span>
                              </div>
                              <div className="w-full bg-gray-200 rounded-full h-3 overflow-hidden shadow-inner">
                                <div
                                  className="h-full rounded-full transition-all duration-500"
                                  style={{
                                    width: `${percentage}%`,
                                    backgroundColor: statusColors[status]?.bg || cor.bg,
                                  }}
                                />
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          ) : (
            // Para gestor ou admin com um hospital, mostrar gráfico individual
            dadosParaExibir.map((dado: any, hospIndex: number) => (
              <div key={hospIndex} className="bg-white rounded-lg border border-gray-200 p-4 shadow-sm">
                <h2 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
                  <BarChart3 className="w-5 h-5 text-blue-600" />
                  Consultas por Status
                  {isAdminMaster && (
                    <span className="text-sm font-normal text-gray-600">- {dado.hospital.nome}</span>
                  )}
                </h2>
                <div className="space-y-3">
                  {Object.entries(dado.consultas.por_status || {}).map(([status, total]: [string, any]) => {
                    const statusLabels: { [key: string]: string } = {
                      agendada: 'Agendadas',
                      confirmada: 'Confirmadas',
                      realizada: 'Realizadas',
                      cancelada: 'Canceladas',
                    }
                    const statusColors: { [key: string]: { bg: string; light: string; text: string } } = {
                      agendada: { bg: '#fbbf24', light: '#fef3c7', text: '#92400e' },
                      confirmada: { bg: '#3b82f6', light: '#dbeafe', text: '#1e40af' },
                      realizada: { bg: '#10b981', light: '#d1fae5', text: '#065f46' },
                      cancelada: { bg: '#ef4444', light: '#fee2e2', text: '#991b1b' },
                    }
                    
                    const maxValue = Math.max(...Object.values(dado.consultas.por_status || {}), 1)
                    const percentage = maxValue > 0 ? (total / maxValue) * 100 : 0

                    return (
                      <div key={status} className="space-y-1">
                        <div className="flex items-center justify-between text-sm">
                          <span className="font-semibold text-gray-700 flex items-center gap-2">
                            <div 
                              className="w-3 h-3 rounded-full" 
                              style={{ backgroundColor: statusColors[status]?.bg || '#6b7280' }}
                            />
                            {statusLabels[status] || status}
                          </span>
                          <span className="text-gray-600 font-semibold">{total}</span>
                        </div>
                        <div className="w-full bg-gray-200 rounded-full h-4 overflow-hidden shadow-inner">
                          <div
                            className="h-full rounded-full transition-all duration-500 flex items-center justify-end pr-2"
                            style={{
                              width: `${percentage}%`,
                              backgroundColor: statusColors[status]?.bg || '#6b7280',
                            }}
                          >
                            {total > 0 && percentage > 20 && (
                              <span className="text-xs font-medium text-white">{total}</span>
                            )}
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            ))
          )}
        </>
      )}

      {/* Mensagem quando não há dados */}
      {dadosParaExibir.length === 0 && (
        <div className="bg-white rounded-lg border border-gray-200 p-8 text-center shadow-sm">
          <Building2 className="w-12 h-12 mx-auto mb-3 text-gray-400" />
          <p className="text-sm text-gray-600">
            {isGestor 
              ? 'Nenhum dado disponível para o seu hospital'
              : 'Nenhum dado disponível'}
          </p>
        </div>
      )}
    </div>
  )
}
