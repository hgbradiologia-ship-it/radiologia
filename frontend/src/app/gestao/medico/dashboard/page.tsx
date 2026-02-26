'use client'

import { useEffect, useState } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { useRouter } from 'next/navigation'
import { API_URL } from '@/config/api'
import { Calendar, Clock, Users, FileText, Loader2, BarChart3, TrendingUp, Activity } from 'lucide-react'
import { formatDate } from '@/utils'
import { toast } from '@/components/ui/Toast'

interface Consulta {
  id: number
  paciente_id: number
  medico_id: number
  data_consulta: string
  hora_consulta: string
  tipo_consulta: string
  status: 'agendada' | 'confirmada' | 'realizada' | 'cancelada'
  agendada_online?: boolean
  consulta_online?: boolean
}

export default function MedicoDashboardPage() {
  const { user, token, loading: authLoading } = useAuth()
  const router = useRouter()
  const [consultas, setConsultas] = useState<Consulta[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!authLoading && !user) {
      router.push('/gestao/login')
    } else if (user && user.role !== 'medico') {
      router.push('/gestao/dashboard')
    }
  }, [user, authLoading, router])

  const fetchConsultas = async () => {
    try {
      setLoading(true)
      // Buscar o médico_id do usuário logado
      const meResponse = await fetch(`${API_URL}/me`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      
      if (!meResponse.ok) {
        throw new Error('Erro ao buscar dados do médico')
      }

      const meData = await meResponse.json()
      const medicoId = meData.medico_id || meData.medico?.id

      if (!medicoId) {
        toast.error('Usuário não está vinculado a um médico')
        return
      }

      // Buscar TODAS as consultas do médico (sem paginação para estatísticas)
      const params = new URLSearchParams()
      params.append('medico_id', medicoId.toString())
      params.append('per_page', '1000') // Buscar muitas consultas para estatísticas
      
      const response = await fetch(`${API_URL}/consultas?${params.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
      })

      if (response.ok) {
        const data = await response.json()
        setConsultas(data.data || data || [])
      } else {
        throw new Error('Erro ao carregar consultas')
      }
    } catch (error) {
      console.error('Erro ao buscar consultas:', error)
      toast.error('Erro ao carregar consultas')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (token && user?.role === 'medico') {
      fetchConsultas()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, user])

  // Calcular estatísticas
  const hoje = new Date().toISOString().split('T')[0]
  const mesAtual = new Date()
  mesAtual.setDate(1)
  mesAtual.setHours(0, 0, 0, 0)

  const stats = {
    total: consultas.length,
    hoje: consultas.filter(c => c.data_consulta === hoje).length,
    mesAtual: consultas.filter(c => {
      const dataConsulta = new Date(c.data_consulta)
      return dataConsulta >= mesAtual
    }).length,
    agendadas: consultas.filter(c => c.status === 'agendada').length,
    confirmadas: consultas.filter(c => c.status === 'confirmada').length,
    realizadas: consultas.filter(c => c.status === 'realizada').length,
    canceladas: consultas.filter(c => c.status === 'cancelada').length,
  }

  // Consultas por status (para gráfico)
  const consultasPorStatus = [
    { status: 'Agendadas', count: stats.agendadas, color: '#fbbf24' },
    { status: 'Confirmadas', count: stats.confirmadas, color: '#3b82f6' },
    { status: 'Realizadas', count: stats.realizadas, color: '#10b981' },
    { status: 'Canceladas', count: stats.canceladas, color: '#ef4444' },
  ]

  // Consultas dos últimos 6 meses
  const consultasUltimosMeses = []
  for (let i = 5; i >= 0; i--) {
    const mes = new Date()
    mes.setMonth(mes.getMonth() - i)
    mes.setDate(1)
    mes.setHours(0, 0, 0, 0)
    
    const proximoMes = new Date(mes)
    proximoMes.setMonth(proximoMes.getMonth() + 1)
    
    const count = consultas.filter(c => {
      const dataConsulta = new Date(c.data_consulta)
      return dataConsulta >= mes && dataConsulta < proximoMes
    }).length

    consultasUltimosMeses.push({
      mes: mes.toLocaleDateString('pt-BR', { month: 'short', year: 'numeric' }),
      count,
    })
  }

  // Consultas por tipo
  const consultasPorTipo = consultas.reduce((acc: any, consulta) => {
    const tipo = consulta.tipo_consulta || 'Outros'
    acc[tipo] = (acc[tipo] || 0) + 1
    return acc
  }, {})

  const consultasPorTipoArray = Object.entries(consultasPorTipo)
    .map(([tipo, count]) => ({ tipo, count: count as number }))
    .sort((a, b) => b.count - a.count)

  // Calcular altura máxima para gráficos
  const maxStatus = Math.max(...consultasPorStatus.map(s => s.count), 1)
  const maxMeses = Math.max(...consultasUltimosMeses.map(m => m.count), 1)
  const maxTipo = Math.max(...consultasPorTipoArray.map(t => t.count), 1)

  if (authLoading || loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="w-8 h-8 animate-spin text-green-600" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white rounded-lg border border-gray-200 p-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Dashboard - Minhas Consultas</h1>
          <p className="text-gray-600 mt-0.5 text-sm">Bem-vindo, {user?.name}</p>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="bg-white border border-gray-200 rounded-lg p-3">
          <div className="text-xs text-gray-500 mb-1">Total de Consultas</div>
          <div className="text-2xl font-semibold text-gray-900">{stats.total}</div>
        </div>
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
          <div className="text-xs text-blue-700 mb-1">Hoje</div>
          <div className="text-2xl font-semibold text-blue-900">{stats.hoje}</div>
        </div>
        <div className="bg-green-50 border border-green-200 rounded-lg p-3">
          <div className="text-xs text-green-700 mb-1">Este Mês</div>
          <div className="text-2xl font-semibold text-green-900">{stats.mesAtual}</div>
        </div>
        <div className="bg-purple-50 border border-purple-200 rounded-lg p-3">
          <div className="text-xs text-purple-700 mb-1">Realizadas</div>
          <div className="text-2xl font-semibold text-purple-900">{stats.realizadas}</div>
        </div>
      </div>

      {/* Gráficos */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Gráfico de Consultas por Status */}
        <div className="bg-white rounded-lg border border-gray-200 p-4">
          <h2 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-green-600" />
            Consultas por Status
            </h2>
          <div className="space-y-3">
            {consultasPorStatus.map((item) => {
              const percentage = maxStatus > 0 ? (item.count / maxStatus) * 100 : 0
              return (
                <div key={item.status} className="space-y-1">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium text-gray-700">{item.status}</span>
                    <span className="text-gray-600">{item.count}</span>
          </div>
                  <div className="w-full bg-gray-200 rounded-full h-4 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${percentage}%`,
                        backgroundColor: item.color,
                      }}
                    />
                    </div>
                  </div>
              )
            })}
                  </div>
                </div>
                
        {/* Gráfico de Consultas por Tipo */}
        <div className="bg-white rounded-lg border border-gray-200 p-4">
          <h2 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
            <Activity className="w-5 h-5 text-blue-600" />
            Consultas por Tipo
          </h2>
          <div className="space-y-3">
            {consultasPorTipoArray.slice(0, 5).map((item) => {
              const percentage = maxTipo > 0 ? (item.count / maxTipo) * 100 : 0
              return (
                <div key={item.tipo} className="space-y-1">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium text-gray-700 truncate flex-1">{item.tipo}</span>
                    <span className="text-gray-600 ml-2">{item.count}</span>
        </div>
                  <div className="w-full bg-gray-200 rounded-full h-4 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-blue-500 to-blue-600 transition-all duration-500"
                      style={{ width: `${percentage}%` }}
                    />
                    </div>
                  </div>
              )
            })}
            {consultasPorTipoArray.length === 0 && (
              <p className="text-sm text-gray-500 text-center py-4">Nenhuma consulta encontrada</p>
                    )}
                  </div>
                </div>
      </div>

      {/* Gráfico de Consultas dos Últimos 6 Meses */}
      <div className="bg-white rounded-lg border border-gray-200 p-4">
        <h2 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
          <TrendingUp className="w-5 h-5 text-purple-600" />
          Consultas dos Últimos 6 Meses
        </h2>
        <div className="flex items-end justify-between gap-2 h-64">
          {consultasUltimosMeses.map((item, index) => {
            const percentage = maxMeses > 0 ? (item.count / maxMeses) * 100 : 0
            return (
              <div key={index} className="flex-1 flex flex-col items-center justify-end gap-2">
                <div className="relative w-full flex items-end justify-center" style={{ height: '200px' }}>
                  <div
                    className="w-full bg-gradient-to-t from-green-500 to-green-600 rounded-t transition-all duration-500 hover:from-green-600 hover:to-green-700"
                    style={{ height: `${percentage}%`, minHeight: item.count > 0 ? '4px' : '0' }}
                    title={`${item.mes}: ${item.count} consultas`}
                  />
              </div>
                <div className="text-xs text-gray-600 text-center transform -rotate-45 origin-center whitespace-nowrap" style={{ width: '60px', marginTop: '8px' }}>
                  {item.mes}
                </div>
                <div className="text-xs font-medium text-gray-900">{item.count}</div>
              </div>
            )
          })}
        </div>
              </div>
              
      {/* Tabela de Resumo */}
      <div className="bg-white rounded-lg border border-gray-200 p-4">
        <h2 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
          <FileText className="w-5 h-5 text-indigo-600" />
          Resumo Detalhado
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200">
                <th className="text-left py-2 px-3 font-medium text-gray-700">Métrica</th>
                <th className="text-right py-2 px-3 font-medium text-gray-700">Quantidade</th>
                <th className="text-right py-2 px-3 font-medium text-gray-700">Percentual</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-gray-100">
                <td className="py-2 px-3 text-gray-700">Total de Consultas</td>
                <td className="py-2 px-3 text-right font-medium text-gray-900">{stats.total}</td>
                <td className="py-2 px-3 text-right text-gray-600">100%</td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className="py-2 px-3 text-gray-700">Consultas Agendadas</td>
                <td className="py-2 px-3 text-right font-medium text-gray-900">{stats.agendadas}</td>
                <td className="py-2 px-3 text-right text-gray-600">
                  {stats.total > 0 ? ((stats.agendadas / stats.total) * 100).toFixed(1) : 0}%
                </td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className="py-2 px-3 text-gray-700">Consultas Confirmadas</td>
                <td className="py-2 px-3 text-right font-medium text-gray-900">{stats.confirmadas}</td>
                <td className="py-2 px-3 text-right text-gray-600">
                  {stats.total > 0 ? ((stats.confirmadas / stats.total) * 100).toFixed(1) : 0}%
                </td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className="py-2 px-3 text-gray-700">Consultas Realizadas</td>
                <td className="py-2 px-3 text-right font-medium text-green-600">{stats.realizadas}</td>
                <td className="py-2 px-3 text-right text-gray-600">
                  {stats.total > 0 ? ((stats.realizadas / stats.total) * 100).toFixed(1) : 0}%
                </td>
              </tr>
              <tr>
                <td className="py-2 px-3 text-gray-700">Consultas Canceladas</td>
                <td className="py-2 px-3 text-right font-medium text-red-600">{stats.canceladas}</td>
                <td className="py-2 px-3 text-right text-gray-600">
                  {stats.total > 0 ? ((stats.canceladas / stats.total) * 100).toFixed(1) : 0}%
                </td>
              </tr>
            </tbody>
          </table>
              </div>
            </div>
    </div>
  )
}
