'use client'

import { useEffect, useState } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { useRouter } from 'next/navigation'
import { 
  BarChart3, TrendingUp, AlertTriangle, MapPin, Clock, 
  Users, Activity, Target, Loader2, Calendar, FileText,
  ChevronRight, Lightbulb, CheckCircle, XCircle, Plus, Scissors, Download, FileDown, FlaskConical
} from 'lucide-react'
import { toast } from '@/components/ui/Toast'
import { API_URL } from '@/config/api'

interface DashboardData {
  periodo: string
  data_inicio: string
  data_fim: string
  resumo: {
    total_consultas: number
    agendadas: number
    confirmadas: number
    realizadas: number
    canceladas: number
  }
  por_especialidade: Record<string, number>
  tendencia_mensal: Record<string, any>
  taxa_cancelamento: number
  tempo_medio_espera: number
}

interface DemandaEspecialidade {
  periodo: {
    meses: number
    data_inicio: string
    data_fim: string
  }
  total_consultas_pendentes: number
  por_especialidade: Array<{
    especialidade: string
    total_pendentes: number
    agendadas: number
    confirmadas: number
    tempo_medio_espera_dias: number
    nivel_prioridade: string
  }>
  especialidades_criticas: Array<any>
  recomendacoes: Array<any>
}

interface SugestaoCampanha {
  tipo: string
  prioridade: string
  titulo: string
  descricao: string
  especialidade?: string
  acoes_sugeridas: string[]
  impacto_esperado: string
  investimento_estimado: string
}

export default function RelatoriosPage() {
  const { user, token, loading: authLoading } = useAuth()
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [activeTab, setActiveTab] = useState<'dashboard' | 'demanda' | 'campanhas' | 'tempo-espera' | 'produtividade' | 'campanhas-cirurgia' | 'laboratorio' | 'especialidades-hospital'>('dashboard')
  const [periodo, setPeriodo] = useState('3meses')
  const [dataInicio, setDataInicio] = useState('')
  const [dataFim, setDataFim] = useState('')
  const [usarPeriodoPersonalizado, setUsarPeriodoPersonalizado] = useState(false)
  const [anoSelecionado, setAnoSelecionado] = useState('')
  const [usarAnoEspecifico, setUsarAnoEspecifico] = useState(false)
  const [hospitalFiltro, setHospitalFiltro] = useState('')
  const [hospitais, setHospitais] = useState<Array<{ id: number; nome: string; tipo: string }>>([])
  const [dashboardData, setDashboardData] = useState<DashboardData | null>(null)
  const [demandaData, setDemandaData] = useState<DemandaEspecialidade | null>(null)
  const [sugestoes, setSugestoes] = useState<SugestaoCampanha[]>([])

  // Calcular datas padrão quando período muda
  useEffect(() => {
    if (usarAnoEspecifico && anoSelecionado) {
      // Quando um ano é selecionado, definir período como o ano inteiro
      const inicioAno = `${anoSelecionado}-01-01`
      const fimAno = `${anoSelecionado}-12-31`
      setDataInicio(inicioAno)
      setDataFim(fimAno)
    } else if (!usarPeriodoPersonalizado && !usarAnoEspecifico) {
      const hoje = new Date()
      const fim = hoje.toISOString().split('T')[0]
      let inicio = new Date()
      
      switch (periodo) {
        case '1mes':
          inicio.setMonth(inicio.getMonth() - 1)
          break
        case '3meses':
          inicio.setMonth(inicio.getMonth() - 3)
          break
        case '6meses':
          inicio.setMonth(inicio.getMonth() - 6)
          break
        case '12meses':
          inicio.setMonth(inicio.getMonth() - 12)
          break
        default:
          inicio.setMonth(inicio.getMonth() - 3)
      }
      
      setDataInicio(inicio.toISOString().split('T')[0])
      setDataFim(fim)
    }
  }, [periodo, usarPeriodoPersonalizado, usarAnoEspecifico, anoSelecionado])
  
  // Inicializar datas na primeira renderização
  useEffect(() => {
    if (!dataInicio || !dataFim) {
      const hoje = new Date()
      const fim = hoje.toISOString().split('T')[0]
      let inicio = new Date()
      inicio.setMonth(inicio.getMonth() - 3)
      setDataInicio(inicio.toISOString().split('T')[0])
      setDataFim(fim)
    }
  }, [])

  useEffect(() => {
    if (!authLoading && !user) {
      router.push('/gestao/login')
    }
  }, [user, authLoading, router])

  useEffect(() => {
    if (token && user) {
      // Buscar hospitais se for admin_master
      if (user.role === 'admin_master') {
        fetchHospitais()
      }
      fetchDashboard()
      if (activeTab === 'demanda') fetchDemanda()
      if (activeTab === 'campanhas') fetchSugestoes()
    }
  }, [token, user, periodo, activeTab, dataInicio, dataFim, usarPeriodoPersonalizado, usarAnoEspecifico, anoSelecionado, hospitalFiltro])

  const fetchHospitais = async () => {
    if (!token) return
    try {
      const response = await fetch(`${API_URL}/admin/hospitais`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (response.ok) {
        const data = await response.json()
        setHospitais(data)
      }
    } catch (error) {
      console.error('Erro ao buscar hospitais:', error)
    }
  }

  const fetchDashboard = async () => {
    try {
      setLoading(true)
      let url = `${API_URL}/analytics/dashboard`
      const params = new URLSearchParams()
      
      if ((usarPeriodoPersonalizado || usarAnoEspecifico) && dataInicio && dataFim) {
        params.append('data_inicio', dataInicio)
        params.append('data_fim', dataFim)
      } else {
        params.append('periodo', periodo)
      }
      
      // Adicionar filtro de hospital se for admin_master
      if (user?.role === 'admin_master' && hospitalFiltro) {
        params.append('hospital_id', hospitalFiltro)
      }
      
      if (params.toString()) {
        url += '?' + params.toString()
      }
      
      const response = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (response.ok) {
        const data = await response.json()
        setDashboardData(data)
      } else {
        const errorData = await response.json().catch(() => ({ message: 'Erro ao buscar dados' }))
        console.error('Erro na resposta:', errorData)
        toast.error(errorData.message || 'Erro ao buscar dados do dashboard')
      }
    } catch (error) {
      console.error('Erro ao buscar dashboard:', error)
      toast.error('Erro ao conectar com o servidor')
    } finally {
      setLoading(false)
    }
  }

  const fetchDemanda = async () => {
    try {
      setLoading(true)
      let url = `${API_URL}/analytics/demanda-especialidade`
      const params = new URLSearchParams()
      
      if (usarPeriodoPersonalizado && dataInicio && dataFim) {
        const inicio = new Date(dataInicio)
        const fim = new Date(dataFim)
        const meses = Math.ceil((fim.getTime() - inicio.getTime()) / (1000 * 60 * 60 * 24 * 30))
        params.append('data_inicio', dataInicio)
        params.append('data_fim', dataFim)
        params.append('meses', meses.toString())
      } else {
        params.append('meses', '3')
      }
      
      // Adicionar filtro de hospital se for admin_master
      if (user?.role === 'admin_master' && hospitalFiltro) {
        params.append('hospital_id', hospitalFiltro)
      }
      
      if (params.toString()) {
        url += '?' + params.toString()
      }
      
      const response = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (response.ok) {
        const data = await response.json()
        setDemandaData(data)
      } else {
        const errorData = await response.json().catch(() => ({ message: 'Erro ao buscar dados' }))
        console.error('Erro na resposta:', errorData)
        toast.error(errorData.message || 'Erro ao buscar dados de demanda')
      }
    } catch (error) {
      console.error('Erro ao buscar demanda:', error)
      toast.error('Erro ao conectar com o servidor')
    } finally {
      setLoading(false)
    }
  }

  const fetchSugestoes = async () => {
    try {
      setLoading(true)
      let url = `${API_URL}/analytics/sugestoes-campanhas`
      const params = new URLSearchParams()
      
      if (usarPeriodoPersonalizado && dataInicio && dataFim) {
        const inicio = new Date(dataInicio)
        const fim = new Date(dataFim)
        const meses = Math.ceil((fim.getTime() - inicio.getTime()) / (1000 * 60 * 60 * 24 * 30))
        params.append('data_inicio', dataInicio)
        params.append('data_fim', dataFim)
        params.append('meses', meses.toString())
      } else {
        params.append('meses', '3')
      }
      
      // Adicionar filtro de hospital se for admin_master
      if (user?.role === 'admin_master' && hospitalFiltro) {
        params.append('hospital_id', hospitalFiltro)
      }
      
      if (params.toString()) {
        url += '?' + params.toString()
      }
      
      const response = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (response.ok) {
        const data = await response.json()
        setSugestoes(data.sugestoes || [])
      } else {
        const errorData = await response.json().catch(() => ({ message: 'Erro ao buscar dados' }))
        console.error('Erro na resposta:', errorData)
        toast.error(errorData.message || 'Erro ao buscar sugestões')
      }
    } catch (error) {
      console.error('Erro ao buscar sugestões:', error)
      toast.error('Erro ao conectar com o servidor')
    } finally {
      setLoading(false)
    }
  }

  if (authLoading || loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="w-8 h-8 animate-spin text-green-600" />
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 via-white to-gray-50">
      <div className="max-w-[95rem] mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-gradient-to-br from-green-500 to-green-600 rounded-xl flex items-center justify-center shadow-lg">
              <BarChart3 className="w-6 h-6 text-white" />
            </div>
            <div>
                <h1 className="text-3xl font-bold text-gray-900">Relatórios e Analytics</h1>
                <p className="text-gray-600 mt-1">Análises avançadas para tomada de decisão</p>
            </div>
          </div>
            <div className="flex items-center gap-3 flex-wrap">
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="periodo-personalizado"
                  checked={usarPeriodoPersonalizado}
                  onChange={(e) => {
                    setUsarPeriodoPersonalizado(e.target.checked)
                    setUsarAnoEspecifico(false) // Desativar ano específico quando ativar período personalizado
                    if (!e.target.checked) {
                      // Resetar para período padrão
                      const hoje = new Date()
                      const fim = hoje.toISOString().split('T')[0]
                      let inicio = new Date()
                      switch (periodo) {
                        case '1mes': inicio.setMonth(inicio.getMonth() - 1); break
                        case '3meses': inicio.setMonth(inicio.getMonth() - 3); break
                        case '6meses': inicio.setMonth(inicio.getMonth() - 6); break
                        case '12meses': inicio.setMonth(inicio.getMonth() - 12); break
                      }
                      setDataInicio(inicio.toISOString().split('T')[0])
                      setDataFim(fim)
                    }
                  }}
                  className="h-4 w-4 text-green-600 focus:ring-green-500 border-gray-300 rounded"
                />
                <label htmlFor="periodo-personalizado" className="text-sm text-gray-700">
                  Período personalizado
                </label>
        </div>

              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="ano-especifico"
                  checked={usarAnoEspecifico}
                  onChange={(e) => {
                    setUsarAnoEspecifico(e.target.checked)
                    setUsarPeriodoPersonalizado(false) // Desativar período personalizado quando ativar ano específico
                    if (!e.target.checked) {
                      setAnoSelecionado('')
                      // Resetar para período padrão
                      const hoje = new Date()
                      const fim = hoje.toISOString().split('T')[0]
                      let inicio = new Date()
                      switch (periodo) {
                        case '1mes': inicio.setMonth(inicio.getMonth() - 1); break
                        case '3meses': inicio.setMonth(inicio.getMonth() - 3); break
                        case '6meses': inicio.setMonth(inicio.getMonth() - 6); break
                        case '12meses': inicio.setMonth(inicio.getMonth() - 12); break
                      }
                      setDataInicio(inicio.toISOString().split('T')[0])
                      setDataFim(fim)
                    }
                  }}
                  className="h-4 w-4 text-green-600 focus:ring-green-500 border-gray-300 rounded"
                />
                <label htmlFor="ano-especifico" className="text-sm text-gray-700">
                  Ano específico
                </label>
              </div>
              
              {usarAnoEspecifico ? (
                <select
                  value={anoSelecionado}
                  onChange={(e) => {
                    setAnoSelecionado(e.target.value)
                    if (e.target.value) {
                      const inicioAno = `${e.target.value}-01-01`
                      const fimAno = `${e.target.value}-12-31`
                      setDataInicio(inicioAno)
                      setDataFim(fimAno)
                    }
                  }}
                  className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500 outline-none text-sm"
                >
                  <option value="">Selecione o ano</option>
                  {Array.from({ length: 30 }, (_, i) => {
                    const ano = new Date().getFullYear() + 10 - i
                    return (
                      <option key={ano} value={ano.toString()}>
                        {ano}
                      </option>
                    )
                  })}
                </select>
              ) : usarPeriodoPersonalizado ? (
                <div className="flex items-center gap-2">
                  <input
                    type="date"
                    value={dataInicio}
                    onChange={(e) => setDataInicio(e.target.value)}
                    className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500 outline-none text-sm"
                  />
                  <span className="text-gray-500">até</span>
                  <input
                    type="date"
                    value={dataFim}
                    onChange={(e) => setDataFim(e.target.value)}
                    className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500 outline-none text-sm"
                  />
                </div>
              ) : (
                <select
                  value={periodo}
                  onChange={(e) => setPeriodo(e.target.value)}
                  className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500 outline-none text-sm"
                >
                  <option value="1mes">Último mês</option>
                  <option value="3meses">Últimos 3 meses</option>
                  <option value="6meses">Últimos 6 meses</option>
                  <option value="12meses">Últimos 12 meses</option>
                </select>
              )}
              
              {/* Filtro de hospital - apenas para admin_master */}
              {user?.role === 'admin_master' && (
                <select
                  value={hospitalFiltro}
                  onChange={(e) => setHospitalFiltro(e.target.value)}
                  className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500 outline-none text-sm min-w-[200px]"
                >
                  <option value="">Todos os hospitais</option>
                  {hospitais.map((hospital) => (
                    <option key={hospital.id} value={hospital.id.toString()}>
                      {hospital.nome} ({hospital.tipo})
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>

          {/* Tabs */}
          <div className="flex gap-2 border-b border-gray-200">
            {[
              { id: 'dashboard', label: 'Dashboard', icon: BarChart3 },
              { id: 'demanda', label: 'Demanda por Especialidade', icon: TrendingUp },
              { id: 'campanhas', label: 'Sugestões de Campanhas', icon: Lightbulb },
              { id: 'tempo-espera', label: 'Tempo de Espera', icon: Clock },
              { id: 'produtividade', label: 'Produtividade', icon: Activity },
              { id: 'campanhas-cirurgia', label: 'Campanhas de Cirurgia', icon: Target },
              { id: 'laboratorio', label: 'Laboratório', icon: FlaskConical },
              { id: 'especialidades-hospital', label: 'Especialidades por Hospital', icon: FileText },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`px-4 py-2 flex items-center gap-2 text-sm font-medium border-b-2 transition-colors ${
                  activeTab === tab.id
                    ? 'border-green-600 text-green-600'
                    : 'border-transparent text-gray-600 hover:text-gray-900'
                }`}
              >
                <tab.icon className="w-4 h-4" />
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Content */}
        <div className="mt-6">
          {activeTab === 'dashboard' && <DashboardView data={dashboardData} token={token} />}
          {activeTab === 'demanda' && <DemandaView data={demandaData} token={token} />}
          {activeTab === 'campanhas' && <CampanhasView sugestoes={sugestoes} token={token} user={user} />}
          {activeTab === 'tempo-espera' && (
            <TempoEsperaView 
              periodo={periodo} 
              token={token}
              dataInicio={(usarPeriodoPersonalizado || usarAnoEspecifico) ? dataInicio : ''}
              dataFim={(usarPeriodoPersonalizado || usarAnoEspecifico) ? dataFim : ''}
              usarPeriodoPersonalizado={usarPeriodoPersonalizado || usarAnoEspecifico}
              hospitalFiltro={hospitalFiltro}
              user={user}
            />
          )}
          {activeTab === 'produtividade' && (
            <ProdutividadeView 
              periodo={periodo} 
              token={token}
              dataInicio={(usarPeriodoPersonalizado || usarAnoEspecifico) ? dataInicio : ''}
              dataFim={(usarPeriodoPersonalizado || usarAnoEspecifico) ? dataFim : ''}
              usarPeriodoPersonalizado={usarPeriodoPersonalizado || usarAnoEspecifico}
              hospitalFiltro={hospitalFiltro}
              user={user}
            />
          )}
          {activeTab === 'campanhas-cirurgia' && (
            <CampanhasCirurgiaView 
              token={token}
              dataInicio={(usarPeriodoPersonalizado || usarAnoEspecifico) ? dataInicio : ''}
              dataFim={(usarPeriodoPersonalizado || usarAnoEspecifico) ? dataFim : ''}
              usarPeriodoPersonalizado={usarPeriodoPersonalizado || usarAnoEspecifico}
              hospitalFiltro={hospitalFiltro}
              user={user}
            />
          )}
          {activeTab === 'laboratorio' && (
            <LaboratorioView 
              token={token}
              dataInicio={(usarPeriodoPersonalizado || usarAnoEspecifico) ? dataInicio : ''}
              dataFim={(usarPeriodoPersonalizado || usarAnoEspecifico) ? dataFim : ''}
              usarPeriodoPersonalizado={usarPeriodoPersonalizado || usarAnoEspecifico}
              hospitalFiltro={hospitalFiltro}
              user={user}
            />
          )}
          {activeTab === 'especialidades-hospital' && (
            <EspecialidadesHospitalView 
              token={token}
              dataInicio={(usarPeriodoPersonalizado || usarAnoEspecifico) ? dataInicio : ''}
              dataFim={(usarPeriodoPersonalizado || usarAnoEspecifico) ? dataFim : ''}
              usarPeriodoPersonalizado={usarPeriodoPersonalizado || usarAnoEspecifico}
              hospitalFiltro={hospitalFiltro}
              user={user}
              hospitais={hospitais}
            />
          )}
        </div>
      </div>
    </div>
  )
}

function DashboardView({ data, token }: { data: DashboardData | null; token: string | null }) {
  const exportarParaCSV = async () => {
    if (!data) return
    
    try {
      const dadosExportacao = [
        // Resumo
        { 'Métrica': 'Total de Consultas', 'Valor': data.resumo.total_consultas },
        { 'Métrica': 'Agendadas', 'Valor': data.resumo.agendadas },
        { 'Métrica': 'Confirmadas', 'Valor': data.resumo.confirmadas },
        { 'Métrica': 'Realizadas', 'Valor': data.resumo.realizadas },
        { 'Métrica': 'Canceladas', 'Valor': data.resumo.canceladas },
        { 'Métrica': 'Taxa de Cancelamento (%)', 'Valor': data.taxa_cancelamento },
        { 'Métrica': 'Tempo Médio de Espera (dias)', 'Valor': data.tempo_medio_espera },
        {},
        // Top Especialidades
        { 'Especialidade': 'Especialidade', 'Total Consultas': 'Total Consultas' },
        ...Object.entries(data.por_especialidade)
          .slice(0, 10)
          .map(([especialidade, count]) => ({
            'Especialidade': especialidade,
            'Total Consultas': count
          }))
      ]

      const dataAtual = new Date().toISOString().split('T')[0]
      const nomeArquivo = `Dashboard_Relatorio_${dataAtual}.csv`

      const { exportToCSV } = await import('@/utils/csv')
      await exportToCSV(dadosExportacao, nomeArquivo, {
        title: `Dashboard - ${data.data_inicio} a ${data.data_fim}`,
        dateRange: `Gerado em ${new Date().toLocaleDateString('pt-BR')}`
      })
      
      toast.success('Relatório exportado com sucesso!')
    } catch (error) {
      console.error('Erro ao exportar:', error)
      toast.error('Erro ao exportar relatório')
    }
  }

  if (!data) return <div className="text-center py-12 text-gray-500">Carregando dados...</div>
  
  // Verificar se há dados
  if (data.resumo.total_consultas === 0) {
    return (
      <div className="bg-white rounded-lg border border-gray-200 p-12 text-center">
        <BarChart3 className="w-16 h-16 text-gray-400 mx-auto mb-4" />
        <h3 className="text-lg font-semibold text-gray-900 mb-2">Nenhum dado encontrado</h3>
        <p className="text-gray-600 mb-4">
          Não há consultas no período selecionado ({data.data_inicio} a {data.data_fim})
        </p>
        <p className="text-sm text-gray-500">
          Tente selecionar um período diferente ou verifique se há consultas cadastradas no sistema.
        </p>
      </div>
    )
  }

  const exportarParaPDF = async () => {
    if (!data || !token) return
    
    try {
      const params = new URLSearchParams()
      if (data.data_inicio && data.data_fim) {
        params.append('data_inicio', data.data_inicio)
        params.append('data_fim', data.data_fim)
      } else {
        params.append('periodo', '3meses')
      }
      
      const url = `${API_URL}/analytics/dashboard/pdf?${params.toString()}`
      
      const response = await fetch(url, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      })
      
      if (!response.ok) {
        throw new Error('Erro ao gerar PDF')
      }
      
      const blob = await response.blob()
      const pdfUrl = window.URL.createObjectURL(blob)
      window.open(pdfUrl, '_blank')
      setTimeout(() => window.URL.revokeObjectURL(pdfUrl), 1000)
    } catch (error) {
      console.error('Erro ao exportar PDF:', error)
      toast.error('Erro ao exportar PDF')
    }
  }

  return (
    <div className="space-y-6">
      {/* Botões de Exportação */}
      <div className="flex justify-end gap-2">
        <button
          onClick={exportarParaPDF}
          className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors flex items-center gap-2 text-sm"
        >
          <FileDown className="w-4 h-4" />
          Exportar PDF
        </button>
        <button
          onClick={exportarParaCSV}
          className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors flex items-center gap-2 text-sm"
        >
          <Download className="w-4 h-4" />
          Exportar CSV
        </button>
      </div>
      {/* Cards de Resumo */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
        <StatCard
          title="Total de Consultas"
          value={data.resumo.total_consultas}
          icon={Calendar}
          color="blue"
        />
        <StatCard
          title="Agendadas"
          value={data.resumo.agendadas}
            icon={Calendar}
          color="yellow"
        />
        <StatCard
          title="Confirmadas"
          value={data.resumo.confirmadas}
          icon={CheckCircle}
          color="blue"
        />
        <StatCard
          title="Realizadas"
          value={data.resumo.realizadas}
          icon={CheckCircle}
          color="green"
        />
        <StatCard
          title="Canceladas"
          value={data.resumo.canceladas}
          icon={XCircle}
          color="red"
        />
      </div>

      {/* Métricas Importantes */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <MetricCard
          title="Taxa de Cancelamento"
          value={`${data.taxa_cancelamento}%`}
          description="Percentual de consultas canceladas"
          color={data.taxa_cancelamento > 15 ? 'red' : 'green'}
        />
        <MetricCard
          title="Tempo Médio de Espera"
          value={`${data.tempo_medio_espera} dias`}
          description="Tempo médio entre agendamento e consulta"
          color={data.tempo_medio_espera > 30 ? 'red' : data.tempo_medio_espera > 15 ? 'yellow' : 'green'}
        />
      </div>

      {/* Top Especialidades */}
      <div className="bg-white rounded-lg border border-gray-200 p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Top 10 Especialidades</h3>
        <div className="space-y-2">
          {Object.entries(data.por_especialidade)
            .slice(0, 10)
            .map(([especialidade, count], index) => (
              <div key={especialidade} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                <div className="flex items-center gap-3">
                  <span className="w-8 h-8 bg-green-100 text-green-700 rounded-full flex items-center justify-center text-sm font-semibold">
                    {index + 1}
                  </span>
                  <span className="text-sm font-medium text-gray-900">{especialidade}</span>
                </div>
                <span className="text-sm font-semibold text-gray-700">{count} consultas</span>
              </div>
            ))}
        </div>
      </div>
    </div>
  )
}

function DemandaView({ data, token }: { data: DemandaEspecialidade | null; token: string | null }) {
  const exportarParaCSV = async () => {
    if (!data) return
    
    try {
      const dadosExportacao = [
        // Resumo
        { 'Métrica': 'Total de Consultas Pendentes', 'Valor': data.total_consultas_pendentes },
        { 'Métrica': 'Especialidades Críticas', 'Valor': data.especialidades_criticas.length },
        { 'Métrica': 'Período Início', 'Valor': new Date(data.periodo.data_inicio).toLocaleDateString('pt-BR') },
        { 'Métrica': 'Período Fim', 'Valor': new Date(data.periodo.data_fim).toLocaleDateString('pt-BR') },
        {},
        // Especialidades
        { 
          'Especialidade': 'Especialidade', 
          'Total Pendentes': 'Total Pendentes',
          'Agendadas': 'Agendadas',
          'Confirmadas': 'Confirmadas',
          'Tempo Médio Espera (dias)': 'Tempo Médio Espera (dias)',
          'Nível Prioridade': 'Nível Prioridade'
        },
        ...data.por_especialidade.map(esp => ({
          'Especialidade': esp.especialidade,
          'Total Pendentes': esp.total_pendentes,
          'Agendadas': esp.agendadas,
          'Confirmadas': esp.confirmadas,
          'Tempo Médio Espera (dias)': esp.tempo_medio_espera_dias,
          'Nível Prioridade': esp.nivel_prioridade
        }))
      ]

      const dataAtual = new Date().toISOString().split('T')[0]
      const nomeArquivo = `Demanda_Especialidade_${dataAtual}.csv`

      const { exportToCSV } = await import('@/utils/csv')
      await exportToCSV(dadosExportacao, nomeArquivo, {
        title: `Demanda por Especialidade - ${new Date(data.periodo.data_inicio).toLocaleDateString('pt-BR')} a ${new Date(data.periodo.data_fim).toLocaleDateString('pt-BR')}`,
        dateRange: `Gerado em ${new Date().toLocaleDateString('pt-BR')}`
      })
      
      toast.success('Relatório exportado com sucesso!')
    } catch (error) {
      console.error('Erro ao exportar:', error)
      toast.error('Erro ao exportar relatório')
    }
  }

  if (!data) return <div className="text-center py-12 text-gray-500">Carregando dados...</div>

  const getPriorityColor = (prioridade: string) => {
    switch (prioridade) {
      case 'critico': return 'bg-red-100 text-red-800 border-red-300'
      case 'alto': return 'bg-orange-100 text-orange-800 border-orange-300'
      case 'medio': return 'bg-yellow-100 text-yellow-800 border-yellow-300'
      default: return 'bg-green-100 text-green-800 border-green-300'
    }
  }

  const exportarParaPDF = async () => {
    if (!data || !token) return
    
    try {
      const params = new URLSearchParams()
      if (data.periodo.data_inicio && data.periodo.data_fim) {
        params.append('data_inicio', data.periodo.data_inicio)
        params.append('data_fim', data.periodo.data_fim)
      } else {
        params.append('meses', '3')
      }
      
      const url = `${API_URL}/analytics/demanda-especialidade/pdf?${params.toString()}`
      
      const response = await fetch(url, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      })
      
      if (!response.ok) {
        throw new Error('Erro ao gerar PDF')
      }
      
      const blob = await response.blob()
      const pdfUrl = window.URL.createObjectURL(blob)
      window.open(pdfUrl, '_blank')
      setTimeout(() => window.URL.revokeObjectURL(pdfUrl), 1000)
    } catch (error) {
      console.error('Erro ao exportar PDF:', error)
      toast.error('Erro ao exportar PDF')
    }
  }

  return (
    <div className="space-y-6">
      {/* Botões de Exportação */}
      <div className="flex justify-end gap-2">
        <button
          onClick={exportarParaPDF}
          className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors flex items-center gap-2 text-sm"
        >
          <FileDown className="w-4 h-4" />
          Exportar PDF
        </button>
        <button
          onClick={exportarParaCSV}
          className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors flex items-center gap-2 text-sm"
        >
          <Download className="w-4 h-4" />
          Exportar CSV
        </button>
          </div>

      {/* Resumo */}
      <div className="bg-white rounded-lg border border-gray-200 p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Resumo da Demanda</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="p-4 bg-blue-50 rounded-lg">
            <p className="text-sm text-gray-600 mb-1">Total de Consultas Pendentes</p>
            <p className="text-2xl font-bold text-blue-900">{data.total_consultas_pendentes}</p>
          </div>
          <div className="p-4 bg-orange-50 rounded-lg">
            <p className="text-sm text-gray-600 mb-1">Especialidades com Alta Demanda</p>
            <p className="text-2xl font-bold text-orange-900">{data.especialidades_criticas.length}</p>
          </div>
          <div className="p-4 bg-purple-50 rounded-lg">
            <p className="text-sm text-gray-600 mb-1">Período Analisado</p>
            <p className="text-sm font-semibold text-purple-900">
              {new Date(data.periodo.data_inicio).toLocaleDateString('pt-BR')} - {new Date(data.periodo.data_fim).toLocaleDateString('pt-BR')}
            </p>
          </div>
        </div>
      </div>

      {/* Especialidades Críticas */}
      {data.especialidades_criticas.length > 0 && (
        <div className="bg-red-50 border-2 border-red-200 rounded-lg p-6">
          <div className="flex items-center gap-2 mb-4">
            <AlertTriangle className="w-5 h-5 text-red-600" />
            <h3 className="text-lg font-semibold text-red-900">Especialidades Críticas</h3>
              </div>
          <div className="space-y-3">
            {data.especialidades_criticas.map((esp, index) => (
              <div key={index} className="bg-white rounded-lg p-4 border border-red-200">
                <div className="flex items-center justify-between mb-2">
                  <h4 className="font-semibold text-gray-900">{esp.especialidade}</h4>
                  <span className={`px-3 py-1 rounded-full text-xs font-medium border ${getPriorityColor(esp.nivel_prioridade)}`}>
                    {esp.nivel_prioridade.toUpperCase()}
                  </span>
              </div>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-3">
                  <div>
                    <p className="text-xs text-gray-600">Total Pendentes</p>
                    <p className="text-lg font-semibold text-gray-900">{esp.total_pendentes}</p>
            </div>
                  <div>
                    <p className="text-xs text-gray-600">Agendadas</p>
                    <p className="text-lg font-semibold text-gray-900">{esp.agendadas}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-600">Confirmadas</p>
                    <p className="text-lg font-semibold text-gray-900">{esp.confirmadas}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-600">Tempo Médio de Espera</p>
                    <p className="text-lg font-semibold text-red-600">{esp.tempo_medio_espera_dias} dias</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Todas as Especialidades */}
      <div className="bg-white rounded-lg border border-gray-200 p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Demanda por Especialidade</h3>
        <div className="space-y-3">
          {data.por_especialidade.map((esp, index) => (
            <div key={index} className="border border-gray-200 rounded-lg p-4 hover:border-green-300 transition-colors">
              <div className="flex items-center justify-between mb-2">
                <h4 className="font-semibold text-gray-900">{esp.especialidade}</h4>
                <span className={`px-3 py-1 rounded-full text-xs font-medium border ${getPriorityColor(esp.nivel_prioridade)}`}>
                  {esp.nivel_prioridade.toUpperCase()}
                </span>
            </div>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div>
                  <p className="text-xs text-gray-600">Total Pendentes</p>
                  <p className="text-lg font-semibold text-gray-900">{esp.total_pendentes}</p>
            </div>
                <div>
                  <p className="text-xs text-gray-600">Tempo Médio de Espera</p>
                  <p className="text-lg font-semibold text-gray-900">{esp.tempo_medio_espera_dias} dias</p>
          </div>
                <div>
                  <p className="text-xs text-gray-600">Agendadas</p>
                  <p className="text-sm font-medium text-gray-700">{esp.agendadas}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-600">Confirmadas</p>
                  <p className="text-sm font-medium text-gray-700">{esp.confirmadas}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function CampanhasView({ sugestoes, token, user }: { sugestoes: SugestaoCampanha[], token: string | null, user: any }) {
  const router = useRouter()
  
  const handleCriarCampanha = async (sugestao: SugestaoCampanha) => {
    try {
      // Preparar dados da campanha baseado na sugestão
      const hoje = new Date()
      const dataFim = new Date()
      dataFim.setMonth(dataFim.getMonth() + 3) // 3 meses a partir de hoje
      
      const campanhaData = {
        nome: sugestao.titulo,
        descricao: sugestao.descricao + '\n\nAções sugeridas:\n' + sugestao.acoes_sugeridas.join('\n'),
        especialidade: sugestao.especialidade || '',
        data_inicio: hoje.toISOString().split('T')[0],
        data_fim: dataFim.toISOString().split('T')[0],
        meta_consultas: sugestao.tipo === 'campanha_atendimento_rapido' ? 50 : null,
      }
      
      // Criar campanha via API
      const response = await fetch(`${API_URL}/campanhas`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(campanhaData),
      })
      
      if (response.ok) {
        const data = await response.json()
        toast.success('Campanha criada com sucesso!')
        // Redirecionar para a página de campanhas
        router.push(`/gestao/campanhas?campanha=${data.data.id}`)
      } else {
        const error = await response.json()
        toast.error(error.message || 'Erro ao criar campanha')
      }
    } catch (error) {
      console.error('Erro ao criar campanha:', error)
      toast.error('Erro ao criar campanha')
    }
  }
  if (sugestoes.length === 0) {
    return (
      <div className="bg-white rounded-lg border border-gray-200 p-12">
        <div className="text-center mb-6">
          <Lightbulb className="w-12 h-12 text-gray-400 mx-auto mb-4" />
          <p className="text-gray-600 font-medium">Nenhuma sugestão de campanha no momento.</p>
        </div>
        <div className="bg-blue-50 rounded-lg p-6 border border-blue-200">
          <h4 className="text-sm font-semibold text-blue-900 mb-3">Como funciona o sistema de sugestões?</h4>
          <div className="space-y-3 text-sm text-blue-800">
            <div className="flex items-start gap-2">
              <span className="font-semibold">•</span>
              <p><strong>Análise de Especialidades Críticas:</strong> O sistema identifica especialidades com 50 ou mais consultas pendentes e tempo médio de espera igual ou superior a 30 dias.</p>
            </div>
            <div className="flex items-start gap-2">
              <span className="font-semibold">•</span>
              <p><strong>Análise de Cancelamentos:</strong> O sistema verifica se a taxa de cancelamento está acima de 15% e sugere ações para reduzi-la.</p>
            </div>
            <div className="flex items-start gap-2">
              <span className="font-semibold">•</span>
              <p><strong>Geração Automática:</strong> As sugestões são geradas automaticamente quando os critérios são atendidos, baseadas nos dados do período selecionado.</p>
            </div>
            <div className="mt-4 pt-3 border-t border-blue-200">
              <p className="text-xs text-blue-700">
                <strong>Dica:</strong> Se não há sugestões, significa que os indicadores estão dentro dos parâmetros normais. Continue monitorando os dados regularmente.
              </p>
            </div>
          </div>
        </div>
      </div>
    )
  }

  const getPriorityColor = (prioridade: string) => {
    switch (prioridade) {
      case 'alta': return 'bg-red-100 text-red-800 border-red-300'
      case 'media': return 'bg-yellow-100 text-yellow-800 border-yellow-300'
      default: return 'bg-blue-100 text-blue-800 border-blue-300'
    }
  }

  const getInvestimentoColor = (investimento: string) => {
    switch (investimento.toLowerCase()) {
      case 'baixo': return 'text-green-600'
      case 'medio': return 'text-yellow-600'
      case 'alto': return 'text-red-600'
      default: return 'text-gray-600'
    }
  }

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-lg border border-gray-200 p-6">
        <div className="flex items-center gap-2 mb-4">
          <Lightbulb className="w-5 h-5 text-yellow-600" />
          <h3 className="text-lg font-semibold text-gray-900">
            {sugestoes.length} Sugestão{sugestoes.length !== 1 ? 'ões' : ''} de Campanha{sugestoes.length !== 1 ? 's' : ''}
          </h3>
        </div>
        <p className="text-sm text-gray-600">
          Baseadas em análise de dados dos últimos 3 meses
        </p>
      </div>

      {sugestoes.map((sugestao, index) => (
        <div key={index} className="bg-white rounded-lg border-2 border-gray-200 p-6 hover:border-green-300 transition-colors">
          <div className="flex items-start justify-between mb-4">
            <div className="flex-1">
              <div className="flex items-center gap-3 mb-2">
                <h4 className="text-xl font-semibold text-gray-900">{sugestao.titulo}</h4>
                <span className={`px-3 py-1 rounded-full text-xs font-medium border ${getPriorityColor(sugestao.prioridade)}`}>
                  Prioridade {sugestao.prioridade.toUpperCase()}
                </span>
              </div>
              <p className="text-gray-700 mb-4">{sugestao.descricao}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
            <div className="bg-blue-50 rounded-lg p-4">
              <p className="text-sm font-semibold text-blue-900 mb-2">Impacto Esperado</p>
              <p className="text-sm text-blue-800">{sugestao.impacto_esperado}</p>
            </div>
            <div className="bg-green-50 rounded-lg p-4">
              <p className="text-sm font-semibold text-green-900 mb-2">Investimento Estimado</p>
              <p className={`text-sm font-semibold ${getInvestimentoColor(sugestao.investimento_estimado)}`}>
                {sugestao.investimento_estimado}
              </p>
            </div>
          </div>

          <div className="bg-gray-50 rounded-lg p-4 mb-4">
            <p className="text-sm font-semibold text-gray-900 mb-3">Ações Sugeridas:</p>
            <ul className="space-y-2">
              {sugestao.acoes_sugeridas.map((acao, idx) => (
                <li key={idx} className="flex items-start gap-2 text-sm text-gray-700">
                  <ChevronRight className="w-4 h-4 text-green-600 mt-0.5 flex-shrink-0" />
                  <span>{acao}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="flex items-center justify-end pt-4 border-t border-gray-200">
            <button
              onClick={() => handleCriarCampanha(sugestao)}
              className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors flex items-center gap-2 text-sm font-medium"
            >
              <Plus className="w-4 h-4" />
              Criar Campanha
            </button>
          </div>
        </div>
      ))}
            </div>
  )
}

function TempoEsperaView({ 
  periodo, 
  token, 
  dataInicio, 
  dataFim, 
  usarPeriodoPersonalizado,
  hospitalFiltro,
  user
}: { 
  periodo: string
  token: string | null
  dataInicio: string
  dataFim: string
  usarPeriodoPersonalizado: boolean
  hospitalFiltro: string
  user: any
}) {
  const [data, setData] = useState<any>(null)
  const [loading, setLoading] = useState(true)

  const exportarParaCSV = async () => {
    if (!data) return
    
    try {
      const dadosExportacao = [
        // Estatísticas
        { 'Métrica': 'Tempo Médio (dias)', 'Valor': data.estatisticas.tempo_medio },
        { 'Métrica': 'Tempo Mediano (dias)', 'Valor': data.estatisticas.tempo_mediano },
        { 'Métrica': 'Tempo Máximo (dias)', 'Valor': data.estatisticas.tempo_maximo },
        { 'Métrica': 'Tempo Mínimo (dias)', 'Valor': data.estatisticas.tempo_minimo },
        {},
        // Distribuição
        { 'Faixa de Tempo': 'Faixa de Tempo', 'Quantidade de Consultas': 'Quantidade de Consultas' },
        ...Object.entries(data.distribuicao).map(([faixa, count]) => ({
          'Faixa de Tempo': faixa,
          'Quantidade de Consultas': count
        }))
      ]

      const dataAtual = new Date().toISOString().split('T')[0]
      const nomeArquivo = `Tempo_Espera_${dataAtual}.csv`

      const { exportToCSV } = await import('@/utils/csv')
      await exportToCSV(dadosExportacao, nomeArquivo, {
        title: 'Relatório de Tempo de Espera',
        dateRange: `Gerado em ${new Date().toLocaleDateString('pt-BR')}`
      })
      
      toast.success('Relatório exportado com sucesso!')
    } catch (error) {
      console.error('Erro ao exportar:', error)
      toast.error('Erro ao exportar relatório')
    }
  }

  useEffect(() => {
    if (token) {
      let url = `${API_URL}/analytics/tempo-espera`
      const params = new URLSearchParams()
      
      if (usarPeriodoPersonalizado && dataInicio && dataFim) {
        const inicio = new Date(dataInicio)
        const fim = new Date(dataFim)
        const meses = Math.ceil((fim.getTime() - inicio.getTime()) / (1000 * 60 * 60 * 24 * 30))
        params.append('data_inicio', dataInicio)
        params.append('data_fim', dataFim)
        params.append('meses', meses.toString())
      } else {
        params.append('meses', '3')
      }
      
      // Adicionar filtro de hospital se for admin_master
      if (user?.role === 'admin_master' && hospitalFiltro) {
        params.append('hospital_id', hospitalFiltro)
      }
      
      if (params.toString()) {
        url += '?' + params.toString()
      }
      
      fetch(url, {
        headers: { Authorization: `Bearer ${token}` },
      })
        .then(res => res.json())
        .then(data => {
          setData(data)
          setLoading(false)
        })
        .catch(() => setLoading(false))
    }
  }, [token, dataInicio, dataFim, usarPeriodoPersonalizado, hospitalFiltro, user])

  if (loading) return <div className="text-center py-12 text-gray-500">Carregando...</div>
  if (!data) return <div className="text-center py-12 text-gray-500">Erro ao carregar dados</div>

  const exportarParaPDF = async () => {
    if (!data || !token) return
    
    try {
      const params = new URLSearchParams()
      if (dataInicio && dataFim) {
        params.append('data_inicio', dataInicio)
        params.append('data_fim', dataFim)
      } else {
        params.append('meses', '3')
      }
      
      const url = `${API_URL}/analytics/tempo-espera/pdf?${params.toString()}`
      
      const response = await fetch(url, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      })
      
      if (!response.ok) {
        throw new Error('Erro ao gerar PDF')
      }
      
      const blob = await response.blob()
      const pdfUrl = window.URL.createObjectURL(blob)
      window.open(pdfUrl, '_blank')
      setTimeout(() => window.URL.revokeObjectURL(pdfUrl), 1000)
    } catch (error) {
      console.error('Erro ao exportar PDF:', error)
      toast.error('Erro ao exportar PDF')
    }
  }

  return (
    <div className="space-y-6">
      {/* Botões de Exportação */}
      <div className="flex justify-end gap-2">
        <button
          onClick={exportarParaPDF}
          className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors flex items-center gap-2 text-sm"
        >
          <FileDown className="w-4 h-4" />
          Exportar PDF
        </button>
        <button
          onClick={exportarParaCSV}
          className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors flex items-center gap-2 text-sm"
        >
          <Download className="w-4 h-4" />
          Exportar CSV
        </button>
            </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <MetricCard title="Tempo Médio" value={`${data.estatisticas.tempo_medio} dias`} description="Tempo médio de espera" color="blue" />
        <MetricCard title="Tempo Mediano" value={`${data.estatisticas.tempo_mediano} dias`} description="Tempo mediano de espera" color="blue" />
        <MetricCard title="Tempo Máximo" value={`${data.estatisticas.tempo_maximo} dias`} description="Maior tempo de espera" color="red" />
        <MetricCard title="Tempo Mínimo" value={`${data.estatisticas.tempo_minimo} dias`} description="Menor tempo de espera" color="green" />
            </div>

      <div className="bg-white rounded-lg border border-gray-200 p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Distribuição por Faixas</h3>
        <div className="space-y-3">
          {Object.entries(data.distribuicao).map(([faixa, count]) => (
            <div key={faixa} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
              <span className="text-sm font-medium text-gray-900">{faixa}</span>
              <span className="text-sm font-semibold text-gray-700">{count as number} consultas</span>
            </div>
          ))}
            </div>
      </div>
    </div>
  )
}

function ProdutividadeView({ 
  periodo, 
  token, 
  dataInicio, 
  dataFim, 
  usarPeriodoPersonalizado,
  hospitalFiltro,
  user
}: { 
  periodo: string
  token: string | null
  dataInicio: string
  dataFim: string
  usarPeriodoPersonalizado: boolean
  hospitalFiltro: string
  user: any
}) {
  const [data, setData] = useState<any>(null)
  const [loading, setLoading] = useState(true)

  const exportarParaCSV = async () => {
    if (!data) return
    
    try {
      const dadosExportacao = [
        // Estatísticas Gerais
        { 'Métrica': 'Total de Consultas Realizadas', 'Valor': data.estatisticas.total_consultas_realizadas },
        { 'Métrica': 'Média por Médico', 'Valor': data.estatisticas.media_consultas_por_medico },
        {},
        // Produtividade por Médico
        { 
          'Médico': 'Médico', 
          'Especialidade': 'Especialidade',
          'Total Consultas': 'Total Consultas',
          'Consultas por Mês': 'Consultas por Mês',
          'Pacientes Únicos': 'Pacientes Únicos'
        },
        ...data.produtividade_medicos.map((medico: any) => ({
          'Médico': medico.medico_nome,
          'Especialidade': medico.especialidade,
          'Total Consultas': medico.total_consultas,
          'Consultas por Mês': medico.consultas_por_mes,
          'Pacientes Únicos': medico.pacientes_unicos
        }))
      ]

      const dataAtual = new Date().toISOString().split('T')[0]
      const nomeArquivo = `Produtividade_${dataAtual}.csv`

      const { exportToCSV } = await import('@/utils/csv')
      await exportToCSV(dadosExportacao, nomeArquivo, {
        title: 'Relatório de Produtividade',
        dateRange: `Gerado em ${new Date().toLocaleDateString('pt-BR')}`
      })
      
      toast.success('Relatório exportado com sucesso!')
    } catch (error) {
      console.error('Erro ao exportar:', error)
      toast.error('Erro ao exportar relatório')
    }
  }

  useEffect(() => {
    if (token) {
      let url = `${API_URL}/analytics/produtividade`
      const params = new URLSearchParams()
      
      if (usarPeriodoPersonalizado && dataInicio && dataFim) {
        const inicio = new Date(dataInicio)
        const fim = new Date(dataFim)
        const meses = Math.ceil((fim.getTime() - inicio.getTime()) / (1000 * 60 * 60 * 24 * 30))
        params.append('data_inicio', dataInicio)
        params.append('data_fim', dataFim)
        params.append('meses', meses.toString())
      } else {
        params.append('meses', '3')
      }
      
      // Adicionar filtro de hospital se for admin_master
      if (user?.role === 'admin_master' && hospitalFiltro) {
        params.append('hospital_id', hospitalFiltro)
      }
      
      if (params.toString()) {
        url += '?' + params.toString()
      }
      
      fetch(url, {
        headers: { Authorization: `Bearer ${token}` },
      })
        .then(res => res.json())
        .then(data => {
          setData(data)
          setLoading(false)
        })
        .catch(() => setLoading(false))
    }
  }, [token, dataInicio, dataFim, usarPeriodoPersonalizado, hospitalFiltro, user])

  if (loading) return <div className="text-center py-12 text-gray-500">Carregando...</div>
  if (!data) return <div className="text-center py-12 text-gray-500">Erro ao carregar dados</div>

  const exportarParaPDF = async () => {
    if (!data || !token) return
    
    try {
      const params = new URLSearchParams()
      if (dataInicio && dataFim) {
        params.append('data_inicio', dataInicio)
        params.append('data_fim', dataFim)
      } else {
        params.append('meses', '3')
      }
      
      const url = `${API_URL}/analytics/produtividade/pdf?${params.toString()}`
      
      const response = await fetch(url, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      })
      
      if (!response.ok) {
        throw new Error('Erro ao gerar PDF')
      }
      
      const blob = await response.blob()
      const pdfUrl = window.URL.createObjectURL(blob)
      window.open(pdfUrl, '_blank')
      setTimeout(() => window.URL.revokeObjectURL(pdfUrl), 1000)
    } catch (error) {
      console.error('Erro ao exportar PDF:', error)
      toast.error('Erro ao exportar PDF')
    }
  }

  return (
    <div className="space-y-6">
      {/* Botões de Exportação */}
      <div className="flex justify-end gap-2">
        <button
          onClick={exportarParaPDF}
          className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors flex items-center gap-2 text-sm"
        >
          <FileDown className="w-4 h-4" />
          Exportar PDF
        </button>
        <button
          onClick={exportarParaCSV}
          className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors flex items-center gap-2 text-sm"
        >
          <Download className="w-4 h-4" />
          Exportar CSV
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <MetricCard title="Total de Consultas Realizadas" value={data.estatisticas.total_consultas_realizadas} description="No período analisado" color="green" />
        <MetricCard title="Média por Médico" value={`${data.estatisticas.media_consultas_por_medico} consultas`} description="Média de consultas por médico" color="blue" />
      </div>

      <div className="bg-white rounded-lg border border-gray-200 p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Produtividade por Médico</h3>
        <div className="space-y-3">
          {data.produtividade_medicos.slice(0, 10).map((medico: any, index: number) => (
            <div key={medico.medico_id} className="border border-gray-200 rounded-lg p-4">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-3">
                  <span className="w-8 h-8 bg-green-100 text-green-700 rounded-full flex items-center justify-center text-sm font-semibold">
                    {index + 1}
                  </span>
                  <div>
                    <p className="font-semibold text-gray-900">{medico.medico_nome}</p>
                    <p className="text-sm text-gray-600">{medico.especialidade}</p>
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-4 mt-3">
                <div>
                  <p className="text-xs text-gray-600">Total de Consultas</p>
                  <p className="text-lg font-semibold text-gray-900">{medico.total_consultas}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-600">Consultas por Mês</p>
                  <p className="text-lg font-semibold text-gray-900">{medico.consultas_por_mes}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-600">Pacientes Únicos</p>
                  <p className="text-lg font-semibold text-gray-900">{medico.pacientes_unicos}</p>
                </div>
              </div>
            </div>
          ))}
            </div>
            </div>
            </div>
  )
}

// Componentes auxiliares
function StatCard({ title, value, icon: Icon, color }: { title: string; value: number; icon: any; color: string }) {
  const colorClasses = {
    blue: 'bg-blue-100 text-blue-600',
    yellow: 'bg-yellow-100 text-yellow-600',
    green: 'bg-green-100 text-green-600',
    red: 'bg-red-100 text-red-600',
  }

  return (
    <div className="bg-white rounded-lg border border-gray-200 p-4">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs text-gray-600 mb-1">{title}</p>
          <p className="text-2xl font-bold text-gray-900">{value}</p>
        </div>
        <div className={`w-12 h-12 rounded-lg flex items-center justify-center ${colorClasses[color as keyof typeof colorClasses]}`}>
          <Icon className="w-6 h-6" />
        </div>
      </div>
    </div>
  )
}

function MetricCard({ title, value, description, color }: { title: string; value: string | number; description: string; color: string }) {
  const colorClasses = {
    blue: 'border-blue-200 bg-blue-50',
    green: 'border-green-200 bg-green-50',
    yellow: 'border-yellow-200 bg-yellow-50',
    red: 'border-red-200 bg-red-50',
  }

  return (
    <div className={`bg-white rounded-lg border-2 p-6 ${colorClasses[color as keyof typeof colorClasses]}`}>
      <p className="text-sm font-semibold text-gray-700 mb-1">{title}</p>
      <p className="text-3xl font-bold text-gray-900 mb-2">{value}</p>
      <p className="text-xs text-gray-600">{description}</p>
    </div>
  )
}

function CampanhasCirurgiaView({ 
  token, 
  dataInicio, 
  dataFim, 
  usarPeriodoPersonalizado,
  hospitalFiltro,
  user
}: { 
  token: string | null
  dataInicio: string
  dataFim: string
  usarPeriodoPersonalizado: boolean
  hospitalFiltro: string
  user: any
}) {
  const [tipoRelatorio, setTipoRelatorio] = useState<'aptos' | 'nao_aptos' | 'complicacoes' | 'sucessos'>('aptos')
  const [data, setData] = useState<any>(null)
  const [loading, setLoading] = useState(true)

  const exportarParaCSV = async () => {
    if (!data) return
    
    try {
      const dadosExportacao = [
        // Estatísticas
        { 'Métrica': 'Total', 'Valor': data.total },
        { 'Métrica': 'Campanhas Diferentes', 'Valor': Object.keys(data.estatisticas.por_campanha || {}).length },
        { 'Métrica': 'Especialidades Diferentes', 'Valor': Object.keys(data.estatisticas.por_especialidade || {}).length },
        { 'Métrica': 'Fases Diferentes', 'Valor': Object.keys(data.estatisticas.por_fase || {}).length },
        {},
        // Consultas
        { 
          'Paciente': 'Paciente',
          'NIF': 'NIF',
          'Campanha': 'Campanha',
          'Data Consulta': 'Data Consulta',
          'Médico': 'Médico',
          'Especialidade': 'Especialidade',
          'Fase': 'Fase',
          'Status Avaliação': 'Status Avaliação',
          'Status Exames': 'Status Exames',
          'Complicações': 'Complicações',
          'Evolução': 'Evolução'
        },
        ...data.consultas.map((consulta: any) => ({
          'Paciente': consulta.paciente.nome,
          'NIF': consulta.paciente.nif,
          'Campanha': consulta.campanha,
          'Data Consulta': new Date(consulta.data_consulta).toLocaleDateString('pt-BR'),
          'Médico': consulta.medico.nome,
          'Especialidade': consulta.medico.especialidade,
          'Fase': consulta.fase === 'avaliacao' ? 'Avaliação' : 
                 consulta.fase === 'exames_pre_operatorios' ? 'Exames' :
                 consulta.fase === 'cirurgia' ? 'Cirurgia' :
                 consulta.fase === 'pos_operatorio' ? 'Pós-operatório' : consulta.fase,
          'Status Avaliação': consulta.status_avaliacao === 'apto' ? 'APTO' :
                             consulta.status_avaliacao === 'nao_apto' ? 'NÃO APTO' : 'Pendente',
          'Status Exames': consulta.status_exames === 'apto' ? 'APTO' :
                          consulta.status_exames === 'nao_apto' ? 'NÃO APTO' : 'Pendente',
          'Complicações': consulta.pos_operatorio_complicacoes || '-',
          'Evolução': consulta.pos_operatorio_evolucao || '-'
        }))
      ]

      const dataAtual = new Date().toISOString().split('T')[0]
      const tipoLabel = tipoRelatorio === 'aptos' ? 'Aptos' :
                       tipoRelatorio === 'nao_aptos' ? 'NaoAptos' :
                       tipoRelatorio === 'complicacoes' ? 'Complicacoes' : 'Sucessos'
      const nomeArquivo = `Campanhas_Cirurgia_${tipoLabel}_${dataAtual}.csv`

      const { exportToCSV } = await import('@/utils/csv')
      await exportToCSV(dadosExportacao, nomeArquivo, {
        title: `Relatório de Campanhas de Cirurgia - ${getTipoLabel(tipoRelatorio)}`,
        dateRange: `Gerado em ${new Date().toLocaleDateString('pt-BR')}`
      })
      
      toast.success('Relatório exportado com sucesso!')
    } catch (error) {
      console.error('Erro ao exportar:', error)
      toast.error('Erro ao exportar relatório')
    }
  }

  useEffect(() => {
    if (token) {
      let url = `${API_URL}/analytics/campanhas-cirurgia`
      const params = new URLSearchParams()
      
      params.append('tipo', tipoRelatorio)
      
      if (usarPeriodoPersonalizado && dataInicio && dataFim) {
        params.append('data_inicio', dataInicio)
        params.append('data_fim', dataFim)
      }
      
      if (user?.role === 'admin_master' && hospitalFiltro) {
        params.append('hospital_id', hospitalFiltro)
      }
      
      if (params.toString()) {
        url += '?' + params.toString()
      }
      
      setLoading(true)
      fetch(url, {
        headers: { Authorization: `Bearer ${token}` },
      })
        .then(res => res.json())
        .then(data => {
          setData(data)
          setLoading(false)
        })
        .catch(() => setLoading(false))
    }
  }, [token, dataInicio, dataFim, usarPeriodoPersonalizado, hospitalFiltro, user, tipoRelatorio])

  const getTipoLabel = (tipo: string) => {
    switch (tipo) {
      case 'aptos': return 'Pacientes APTOS'
      case 'nao_aptos': return 'Pacientes NÃO APTOS'
      case 'complicacoes': return 'Complicações Pós-operatórias'
      case 'sucessos': return 'Sucessos (Alta Médica)'
      default: return tipo
    }
  }

  const getTipoColor = (tipo: string) => {
    switch (tipo) {
      case 'aptos': return 'green'
      case 'nao_aptos': return 'red'
      case 'complicacoes': return 'red'
      case 'sucessos': return 'green'
      default: return 'blue'
    }
  }

  if (loading) return <div className="text-center py-12 text-gray-500">Carregando...</div>
  if (!data) return <div className="text-center py-12 text-gray-500">Erro ao carregar dados</div>

  const exportarParaPDF = async () => {
    if (!data || !token) return
    
    try {
      const params = new URLSearchParams()
      params.append('tipo', tipoRelatorio)
      if (dataInicio && dataFim) {
        params.append('data_inicio', dataInicio)
        params.append('data_fim', dataFim)
      }
      
      const url = `${API_URL}/analytics/campanhas-cirurgia/pdf?${params.toString()}`
      
      const response = await fetch(url, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      })
      
      if (!response.ok) {
        throw new Error('Erro ao gerar PDF')
      }
      
      const blob = await response.blob()
      const pdfUrl = window.URL.createObjectURL(blob)
      window.open(pdfUrl, '_blank')
      setTimeout(() => window.URL.revokeObjectURL(pdfUrl), 1000)
    } catch (error) {
      console.error('Erro ao exportar PDF:', error)
      toast.error('Erro ao exportar PDF')
    }
  }

  return (
    <div className="space-y-6">
      {/* Botões de Exportação */}
      <div className="flex justify-end gap-2">
        <button
          onClick={exportarParaPDF}
          className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors flex items-center gap-2 text-sm"
        >
          <FileDown className="w-4 h-4" />
          Exportar PDF
        </button>
        <button
          onClick={exportarParaCSV}
          className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors flex items-center gap-2 text-sm"
        >
          <Download className="w-4 h-4" />
          Exportar CSV
        </button>
            </div>

      {/* Seletor de Tipo de Relatório */}
      <div className="bg-white rounded-lg border border-gray-200 p-4">
        <div className="flex items-center gap-2 mb-4">
          <Scissors className="w-5 h-5 text-purple-600" />
          <h3 className="text-lg font-semibold text-gray-900">Tipo de Relatório</h3>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {(['aptos', 'nao_aptos', 'complicacoes', 'sucessos'] as const).map((tipo) => (
          <button
              key={tipo}
              onClick={() => setTipoRelatorio(tipo)}
              className={`px-4 py-3 rounded-lg border-2 transition-colors text-sm font-medium ${
                tipoRelatorio === tipo
                  ? `border-${getTipoColor(tipo)}-500 bg-${getTipoColor(tipo)}-50 text-${getTipoColor(tipo)}-700`
                  : 'border-gray-200 bg-white text-gray-700 hover:border-gray-300'
              }`}
            >
              {getTipoLabel(tipo)}
            </button>
          ))}
        </div>
      </div>

      {/* Estatísticas */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <MetricCard 
          title="Total" 
          value={data.total} 
          description={getTipoLabel(tipoRelatorio)} 
          color={getTipoColor(tipoRelatorio)} 
        />
        <MetricCard 
          title="Por Campanha" 
          value={Object.keys(data.estatisticas.por_campanha || {}).length} 
          description="Campanhas diferentes" 
          color="blue" 
        />
        <MetricCard 
          title="Por Especialidade" 
          value={Object.keys(data.estatisticas.por_especialidade || {}).length} 
          description="Especialidades diferentes" 
          color="blue" 
        />
        <MetricCard 
          title="Por Fase" 
          value={Object.keys(data.estatisticas.por_fase || {}).length} 
          description="Fases diferentes" 
          color="blue" 
        />
      </div>

      {/* Lista de Consultas */}
      <div className="bg-white rounded-lg border border-gray-200 p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">
          {getTipoLabel(tipoRelatorio)} ({data.total})
        </h3>
        {data.consultas.length === 0 ? (
          <div className="text-center py-12 text-gray-500">
            <Scissors className="w-12 h-12 text-gray-400 mx-auto mb-4" />
            <p>Nenhum registro encontrado para este tipo de relatório.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {data.consultas.map((consulta: any) => (
              <div key={consulta.id} className="border border-gray-200 rounded-lg p-4 hover:border-gray-300 transition-colors">
                <div className="flex items-start justify-between mb-2">
                  <div>
                    <h4 className="font-semibold text-gray-900">{consulta.paciente.nome}</h4>
                    <p className="text-sm text-gray-600">NIF: {consulta.paciente.nif}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-medium text-gray-900">{consulta.campanha}</p>
                    <p className="text-xs text-gray-500">{new Date(consulta.data_consulta).toLocaleDateString('pt-BR')}</p>
                  </div>
                </div>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-3">
                  <div>
                    <p className="text-xs text-gray-600">Médico</p>
                    <p className="text-sm font-medium text-gray-900">{consulta.medico.nome}</p>
                    <p className="text-xs text-gray-500">{consulta.medico.especialidade}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-600">Fase</p>
                    <p className="text-sm font-medium text-gray-900">
                      {consulta.fase === 'avaliacao' ? 'Avaliação' : 
                       consulta.fase === 'exames_pre_operatorios' ? 'Exames' :
                       consulta.fase === 'cirurgia' ? 'Cirurgia' :
                       consulta.fase === 'pos_operatorio' ? 'Pós-operatório' : consulta.fase}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-600">Status Avaliação</p>
                    <p className={`text-sm font-medium ${
                      consulta.status_avaliacao === 'apto' ? 'text-green-600' :
                      consulta.status_avaliacao === 'nao_apto' ? 'text-red-600' :
                      'text-yellow-600'
                    }`}>
                      {consulta.status_avaliacao === 'apto' ? '✓ APTO' :
                       consulta.status_avaliacao === 'nao_apto' ? '✗ NÃO APTO' :
                       '⏳ Pendente'}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-600">Status Exames</p>
                    <p className={`text-sm font-medium ${
                      consulta.status_exames === 'apto' ? 'text-green-600' :
                      consulta.status_exames === 'nao_apto' ? 'text-red-600' :
                      'text-yellow-600'
                    }`}>
                      {consulta.status_exames === 'apto' ? '✓ APTO' :
                       consulta.status_exames === 'nao_apto' ? '✗ NÃO APTO' :
                       '⏳ Pendente'}
                    </p>
                  </div>
                </div>
                {consulta.pos_operatorio_complicacoes && (
                  <div className="mt-3 p-3 bg-red-50 border border-red-200 rounded-lg">
                    <p className="text-xs font-semibold text-red-900 mb-1">Complicações:</p>
                    <p className="text-sm text-red-800">{consulta.pos_operatorio_complicacoes}</p>
                  </div>
                )}
                {consulta.pos_operatorio_evolucao && (
                  <div className="mt-3 p-3 bg-green-50 border border-green-200 rounded-lg">
                    <p className="text-xs font-semibold text-green-900 mb-1">Evolução:</p>
                    <p className="text-sm text-green-800">{consulta.pos_operatorio_evolucao}</p>
        </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

function LaboratorioView({ 
  token, 
  dataInicio, 
  dataFim, 
  usarPeriodoPersonalizado,
  hospitalFiltro,
  user
}: { 
  token: string | null
  dataInicio: string
  dataFim: string
  usarPeriodoPersonalizado: boolean
  hospitalFiltro: string
  user: any
}) {
  const [tipoRelatorio, setTipoRelatorio] = useState<'por-status' | 'por-periodo' | 'recusados' | 'taxa-realizacao'>('por-status')
  const [data, setData] = useState<any>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (token) {
      let url = `${API_URL}/relatorio-laboratorio/${tipoRelatorio}`
      const params = new URLSearchParams()
      
      if (usarPeriodoPersonalizado && dataInicio && dataFim) {
        params.append('data_inicio', dataInicio)
        params.append('data_fim', dataFim)
      }
      
      if (user?.role === 'admin_master' && hospitalFiltro) {
        params.append('hospital_id', hospitalFiltro)
      }
      
      if (tipoRelatorio === 'por-periodo') {
        const meses = usarPeriodoPersonalizado && dataInicio && dataFim
          ? Math.ceil((new Date(dataFim).getTime() - new Date(dataInicio).getTime()) / (1000 * 60 * 60 * 24 * 30))
          : 6
        params.append('meses', meses.toString())
      }
      
      if (params.toString()) {
        url += '?' + params.toString()
      }
      
      setLoading(true)
      fetch(url, {
        headers: { Authorization: `Bearer ${token}` },
      })
        .then(res => res.json())
        .then(data => {
          setData(data)
          setLoading(false)
        })
        .catch(() => setLoading(false))
    }
  }, [token, dataInicio, dataFim, usarPeriodoPersonalizado, hospitalFiltro, user, tipoRelatorio])

  if (loading) return <div className="text-center py-12 text-gray-500">Carregando...</div>
  if (!data) return <div className="text-center py-12 text-gray-500">Erro ao carregar dados</div>

  const getStatusColor = (status: string) => {
    const colors: Record<string, string> = {
      'solicitado_medico': 'yellow',
      'aceite_laboratorio': 'blue',
      'agendado_laboratorio': 'blue',
      'nao_realizado_indisponibilidade': 'red',
      'em_processamento': 'purple',
      'concluido': 'green',
      'cancelado_apos_aceite': 'red',
    }
    return colors[status] || 'gray'
  }

  return (
    <div className="space-y-6">
      {/* Seletor de Tipo de Relatório */}
      <div className="bg-white rounded-lg border border-gray-200 p-4">
        <div className="flex items-center gap-2 mb-4">
          <FlaskConical className="w-5 h-5 text-purple-600" />
          <h3 className="text-lg font-semibold text-gray-900">Tipo de Relatório</h3>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {([
            { id: 'por-status', label: 'Por Status' },
            { id: 'por-periodo', label: 'Por Período' },
            { id: 'recusados', label: 'Recusados' },
            { id: 'taxa-realizacao', label: 'Taxa de Realização' },
          ] as const).map((tipo) => (
            <button
              key={tipo.id}
              onClick={() => setTipoRelatorio(tipo.id)}
              className={`px-4 py-3 rounded-lg border-2 transition-colors text-sm font-medium ${
                tipoRelatorio === tipo.id
                  ? 'border-purple-500 bg-purple-50 text-purple-700'
                  : 'border-gray-200 bg-white text-gray-700 hover:border-gray-300'
              }`}
            >
              {tipo.label}
            </button>
          ))}
        </div>
      </div>

      {/* Relatório por Status */}
      {tipoRelatorio === 'por-status' && data.data && (
        <div className="space-y-4">
          <div className="bg-white rounded-lg border border-gray-200 p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Exames por Status</h3>
            <div className="space-y-3">
              {data.data.map((item: any) => (
                <div key={item.status} className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                  <div className="flex items-center gap-3">
                    <span className={`w-3 h-3 rounded-full bg-${getStatusColor(item.status)}-500`}></span>
                    <span className="text-sm font-medium text-gray-900">{item.label}</span>
                  </div>
                  <span className="text-lg font-semibold text-gray-700">{item.total}</span>
                </div>
              ))}
            </div>
            <div className="mt-4 pt-4 border-t border-gray-200">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-gray-900">Total</span>
                <span className="text-xl font-bold text-gray-900">{data.total}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Relatório por Período */}
      {tipoRelatorio === 'por-periodo' && data.data && (
        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Exames por Período (Mensal)</h3>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-200">
                  <th className="text-left py-2 px-3 text-sm font-semibold text-gray-700">Mês</th>
                  <th className="text-center py-2 px-3 text-sm font-semibold text-gray-700">Solicitado</th>
                  <th className="text-center py-2 px-3 text-sm font-semibold text-gray-700">Aceito</th>
                  <th className="text-center py-2 px-3 text-sm font-semibold text-gray-700">Agendado</th>
                  <th className="text-center py-2 px-3 text-sm font-semibold text-gray-700">Em Processamento</th>
                  <th className="text-center py-2 px-3 text-sm font-semibold text-gray-700">Concluído</th>
                  <th className="text-center py-2 px-3 text-sm font-semibold text-gray-700">Recusado</th>
                  <th className="text-center py-2 px-3 text-sm font-semibold text-gray-700">Total</th>
                </tr>
              </thead>
              <tbody>
                {data.data.map((periodo: any, index: number) => (
                  <tr key={index} className="border-b border-gray-100">
                    <td className="py-2 px-3 text-sm text-gray-900">{periodo.mes_label}</td>
                    <td className="py-2 px-3 text-sm text-center text-gray-700">{periodo.solicitado_medico}</td>
                    <td className="py-2 px-3 text-sm text-center text-blue-600 font-medium">{periodo.aceite_laboratorio}</td>
                    <td className="py-2 px-3 text-sm text-center text-blue-600 font-medium">{periodo.agendado_laboratorio}</td>
                    <td className="py-2 px-3 text-sm text-center text-purple-600 font-medium">{periodo.em_processamento}</td>
                    <td className="py-2 px-3 text-sm text-center text-green-600 font-medium">{periodo.concluido}</td>
                    <td className="py-2 px-3 text-sm text-center text-red-600 font-medium">{periodo.nao_realizado_indisponibilidade}</td>
                    <td className="py-2 px-3 text-sm text-center font-semibold text-gray-900">{periodo.total}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Relatório de Recusados */}
      {tipoRelatorio === 'recusados' && data.data && (
        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Exames Recusados</h3>
          <div className="space-y-3">
            {data.data.map((item: any) => (
              <div key={item.id} className="border border-gray-200 rounded-lg p-4">
                <div className="flex items-start justify-between mb-2">
                  <div>
                    <p className="font-semibold text-gray-900">{item.paciente?.nome}</p>
                    <p className="text-sm text-gray-600">{item.exame?.nome}</p>
                  </div>
                  <span className="px-2 py-1 bg-red-100 text-red-800 rounded text-xs font-medium">
                    Recusado
                  </span>
                </div>
                <div className="mt-2 p-3 bg-red-50 rounded">
                  <p className="text-xs font-semibold text-red-900 mb-1">Motivo da Recusa:</p>
                  <p className="text-sm text-red-800">{item.motivo_recusa}</p>
                </div>
                <div className="mt-2 text-xs text-gray-500">
                  Data: {new Date(item.data_solicitacao).toLocaleDateString('pt-BR')}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Taxa de Realização */}
      {tipoRelatorio === 'taxa-realizacao' && data.totais && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <MetricCard 
              title="Taxa de Aceitação" 
              value={`${data.taxas.aceitacao}%`} 
              description="(Aceitos + Agendados) / Solicitados" 
              color="blue" 
            />
            <MetricCard 
              title="Taxa de Realização" 
              value={`${data.taxas.realizacao}%`} 
              description="Concluídos / (Aceitos + Agendados)" 
              color="green" 
            />
            <MetricCard 
              title="Taxa de Recusa" 
              value={`${data.taxas.recusa}%`} 
              description="Recusados / Solicitados" 
              color="red" 
            />
          </div>
          <div className="bg-white rounded-lg border border-gray-200 p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Totais</h3>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
              <div className="p-4 bg-gray-50 rounded-lg">
                <p className="text-sm text-gray-600 mb-1">Solicitados</p>
                <p className="text-2xl font-bold text-gray-900">{data.totais.solicitado}</p>
              </div>
              <div className="p-4 bg-blue-50 rounded-lg">
                <p className="text-sm text-gray-600 mb-1">Aceitos</p>
                <p className="text-2xl font-bold text-blue-900">{data.totais.aceite}</p>
              </div>
              <div className="p-4 bg-blue-50 rounded-lg">
                <p className="text-sm text-gray-600 mb-1">Agendados</p>
                <p className="text-2xl font-bold text-blue-900">{data.totais.agendado}</p>
              </div>
              <div className="p-4 bg-green-50 rounded-lg">
                <p className="text-sm text-gray-600 mb-1">Concluídos</p>
                <p className="text-2xl font-bold text-green-900">{data.totais.concluido}</p>
              </div>
              <div className="p-4 bg-red-50 rounded-lg">
                <p className="text-sm text-gray-600 mb-1">Recusados</p>
                <p className="text-2xl font-bold text-red-900">{data.totais.recusado}</p>
              </div>
              <div className="p-4 bg-gray-50 rounded-lg">
                <p className="text-sm text-gray-600 mb-1">Total Geral</p>
                <p className="text-2xl font-bold text-gray-900">{data.totais.geral}</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function EspecialidadesHospitalView({ 
  token, 
  dataInicio, 
  dataFim, 
  usarPeriodoPersonalizado,
  hospitalFiltro,
  user,
  hospitais
}: { 
  token: string | null
  dataInicio: string
  dataFim: string
  usarPeriodoPersonalizado: boolean
  hospitalFiltro: string
  user: any
  hospitais: Array<{ id: number; nome: string; tipo: string }>
}) {
  const gerarRelatorioPDF = async () => {
    if (!token) {
      toast.error('Token de autenticação não encontrado')
      return
    }

    try {
      const params = new URLSearchParams()
      
      if (usarPeriodoPersonalizado && dataInicio && dataFim) {
        params.append('data_inicio', dataInicio)
        params.append('data_fim', dataFim)
      }
      
      if (user?.role === 'admin_master' && hospitalFiltro) {
        params.append('hospital_id', hospitalFiltro)
      }
      
      const url = `${API_URL}/relatorio-especialidades?${params.toString()}`
      
      const response = await fetch(url, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Accept': 'application/pdf'
        }
      })
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ message: 'Erro ao gerar PDF' }))
        throw new Error(errorData.message || 'Erro ao gerar relatório')
      }
      
      const blob = await response.blob()
      const pdfUrl = window.URL.createObjectURL(blob)
      window.open(pdfUrl, '_blank')
      setTimeout(() => window.URL.revokeObjectURL(pdfUrl), 1000)
      
      toast.success('Relatório gerado com sucesso!')
    } catch (error: any) {
      console.error('Erro ao gerar relatório:', error)
      toast.error(error.message || 'Erro ao gerar relatório PDF')
    }
  }

  return (
    <div className="space-y-6">
      {/* Informações */}
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-6">
        <div className="flex items-start gap-3">
          <FileText className="w-6 h-6 text-blue-600 mt-1 flex-shrink-0" />
          <div className="flex-1">
            <h3 className="text-lg font-semibold text-blue-900 mb-2">
              Relatório de Especialidades por Hospital
            </h3>
            <p className="text-sm text-blue-800 mb-3">
              Este relatório lista todas as especialidades por hospital, com estatísticas de:
            </p>
            <ul className="list-disc list-inside text-sm text-blue-800 space-y-1 mb-4">
              <li><strong>Agendados:</strong> Total de consultas com status &quot;agendada&quot;</li>
              <li><strong>Confirmados:</strong> Total de consultas com status &quot;confirmada&quot;</li>
              <li><strong>Realizados:</strong> Total de consultas com status &quot;realizada&quot;</li>
              <li><strong>Total Atendidos:</strong> Total de consultas (exceto canceladas)</li>
            </ul>
            {usarPeriodoPersonalizado && dataInicio && dataFim ? (
              <p className="text-sm font-medium text-blue-900">
                Período: {new Date(dataInicio).toLocaleDateString('pt-BR')} a {new Date(dataFim).toLocaleDateString('pt-BR')}
              </p>
            ) : (
              <p className="text-sm text-blue-700">
                O relatório incluirá todas as consultas do sistema.
              </p>
            )}
            {user?.role === 'admin_master' && hospitalFiltro && (
              <p className="text-sm font-medium text-blue-900 mt-2">
                Hospital filtrado: {hospitais.find(h => h.id.toString() === hospitalFiltro)?.nome || 'Todos'}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Botão de Geração */}
      <div className="flex justify-center">
        <button
          onClick={gerarRelatorioPDF}
          className="px-8 py-4 bg-gradient-to-r from-green-600 to-green-700 text-white rounded-xl font-bold text-lg shadow-lg hover:shadow-xl transition-all duration-300 transform hover:scale-105 flex items-center gap-3"
        >
          <FileDown className="w-6 h-6" />
          Gerar Relatório PDF
        </button>
      </div>

      {/* Instruções */}
      <div className="bg-gray-50 border border-gray-200 rounded-lg p-6">
        <h4 className="text-sm font-semibold text-gray-900 mb-3">Como usar:</h4>
        <ol className="list-decimal list-inside space-y-2 text-sm text-gray-700">
          <li>Selecione o período desejado usando os filtros acima</li>
          {user?.role === 'admin_master' && (
            <li>Opcionalmente, selecione um hospital específico no filtro de hospital</li>
          )}
          <li>Clique em &quot;Gerar Relatório PDF&quot;</li>
          <li>O PDF será aberto em uma nova aba e também será baixado automaticamente</li>
          <li>O relatório será gerado em formato paisagem (landscape) A4</li>
        </ol>
      </div>
    </div>
  )
}