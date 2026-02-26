'use client'

import { useState, useEffect } from 'react'
import { Loader2, TrendingUp, Users, Stethoscope, Activity, Download } from 'lucide-react'
import { API_URL } from '@/config/api'
import { useAuth } from '@/hooks/useAuth'

interface DashboardProdutividadeProps {
  dataInicio: string
  dataFim: string
}

export default function DashboardProdutividade({ dataInicio, dataFim }: DashboardProdutividadeProps) {
  const { token } = useAuth()
  const [loading, setLoading] = useState(true)
  const [data, setData] = useState<any>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    fetchDashboard()
  }, [dataInicio, dataFim])

  const fetchDashboard = async () => {
    try {
      setLoading(true)
      setError(null)
      
      const params = new URLSearchParams()
      if (dataInicio) params.append('data_inicio', dataInicio)
      if (dataFim) params.append('data_fim', dataFim)

      const response = await fetch(
        `${API_URL}/produtividade/dashboard?${params}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      )

      if (!response.ok) {
        throw new Error('Erro ao carregar dados')
      }

      const result = await response.json()
      setData(result)
    } catch (err: any) {
      setError(err.message || 'Erro ao carregar dashboard')
    } finally {
      setLoading(false)
    }
  }

  const gerarPDF = (tipo: 'medicos' | 'enfermeiros') => {
    const params = new URLSearchParams()
    if (dataInicio) params.append('data_inicio', dataInicio)
    if (dataFim) params.append('data_fim', dataFim)

    window.open(
      `${API_URL}/produtividade/${tipo}/pdf?${params}`,
      '_blank'
    )
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="w-8 h-8 animate-spin text-green-600" />
      </div>
    )
  }

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-lg p-4">
        <p className="text-red-800">{error}</p>
      </div>
    )
  }

  if (!data) {
    return (
      <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-6 text-center">
        <p className="text-yellow-800">Nenhum dado disponível para o período selecionado.</p>
        <p className="text-sm text-yellow-700 mt-2">
          Período: {dataInicio} até {dataFim}
        </p>
      </div>
    )
  }

  const statsCards = [
    {
      title: 'Total de Consultas',
      value: data.resumo?.total_consultas || 0,
      icon: Stethoscope,
      bgColor: 'bg-blue-50',
      iconColor: 'text-blue-600',
    },
    {
      title: 'Total de Atendimentos',
      value: data.resumo?.total_atendimentos || 0,
      icon: Users,
      bgColor: 'bg-green-50',
      iconColor: 'text-green-600',
    },
    {
      title: 'Total de Atividades',
      value: data.resumo?.total_atividades || 0,
      icon: Activity,
      bgColor: 'bg-purple-50',
      iconColor: 'text-purple-600',
    },
  ]

  return (
    <div className="space-y-6">
      {/* Cards de Estatísticas */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {statsCards.map((card, index) => {
          const Icon = card.icon
          return (
            <div
              key={index}
              className={`${card.bgColor} rounded-lg p-6 border border-gray-200`}
            >
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600 mb-1">{card.title}</p>
                  <p className="text-3xl font-bold text-gray-900">
                    {card.value.toLocaleString('pt-BR')}
                  </p>
                </div>
                <Icon className={`w-10 h-10 ${card.iconColor}`} />
              </div>
            </div>
          )
        })}
      </div>

      {/* Top 5 Médicos e Enfermeiros */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Top 5 Médicos */}
        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
              <Stethoscope className="w-5 h-5 text-blue-600" />
              Top 5 Médicos
            </h3>
            <button
              onClick={() => gerarPDF('medicos')}
              className="flex items-center gap-2 px-3 py-1.5 text-sm text-gray-600 hover:text-gray-900 hover:bg-gray-50 rounded-lg transition-colors"
            >
              <Download className="w-4 h-4" />
              PDF
            </button>
          </div>
          {data.rankings?.top_5_medicos?.length > 0 ? (
            <div className="space-y-3">
              {data.rankings.top_5_medicos.map((medico: any, index: number) => (
                <div
                  key={medico.medico_id}
                  className="flex items-center justify-between p-3 bg-gray-50 rounded-lg"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex items-center justify-center w-8 h-8 rounded-full bg-blue-100 text-blue-600 font-bold text-sm">
                      {index + 1}
                    </div>
                    <div>
                      <p className="font-medium text-gray-900">{medico.medico_nome}</p>
                      <p className="text-sm text-gray-500">{medico.especialidade || 'N/A'}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold text-gray-900">
                      {medico.total_consultas} consultas
                    </p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-gray-500 text-center py-4">Nenhum dado disponível</p>
          )}
        </div>

        {/* Top 5 Enfermeiros */}
        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
              <Users className="w-5 h-5 text-green-600" />
              Top 5 Enfermeiros
            </h3>
            <button
              onClick={() => gerarPDF('enfermeiros')}
              className="flex items-center gap-2 px-3 py-1.5 text-sm text-gray-600 hover:text-gray-900 hover:bg-gray-50 rounded-lg transition-colors"
            >
              <Download className="w-4 h-4" />
              PDF
            </button>
          </div>
          {data.rankings?.top_5_enfermeiros?.length > 0 ? (
            <div className="space-y-3">
              {data.rankings.top_5_enfermeiros.map((enfermeiro: any, index: number) => (
                <div
                  key={enfermeiro.enfermeiro_id}
                  className="flex items-center justify-between p-3 bg-gray-50 rounded-lg"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex items-center justify-center w-8 h-8 rounded-full bg-green-100 text-green-600 font-bold text-sm">
                      {index + 1}
                    </div>
                    <div>
                      <p className="font-medium text-gray-900">{enfermeiro.enfermeiro_nome}</p>
                      <p className="text-sm text-gray-500">{enfermeiro.especialidade || 'N/A'}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold text-gray-900">
                      {enfermeiro.total_atendimentos} atendimentos
                    </p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-gray-500 text-center py-4">Nenhum dado disponível</p>
          )}
        </div>
      </div>

      {/* Gráficos */}
      {(data.graficos?.consultas_por_dia?.length > 0 || data.graficos?.atendimentos_por_dia?.length > 0) && (
        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Atividades por Dia</h3>
          <div className="space-y-4">
            {data.graficos.consultas_por_dia?.length > 0 && (
              <div>
                <h4 className="text-sm font-medium text-gray-700 mb-2">Consultas</h4>
                <div className="flex items-end gap-1 h-32">
                  {data.graficos.consultas_por_dia.map((item: any, index: number) => {
                    const maxValue = Math.max(
                      ...data.graficos.consultas_por_dia.map((i: any) => i.total),
                      ...(data.graficos.atendimentos_por_dia?.map((i: any) => i.total) || [0])
                    )
                    const height = maxValue > 0 ? (item.total / maxValue) * 100 : 0
                    return (
                      <div key={index} className="flex-1 flex flex-col items-center">
                        <div
                          className="w-full bg-blue-500 rounded-t transition-all hover:bg-blue-600"
                          style={{ height: `${height}%` }}
                          title={`${item.data}: ${item.total} consultas`}
                        />
                        <span className="text-xs text-gray-500 mt-1 truncate w-full text-center">
                          {new Date(item.data).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}
                        </span>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}
            
            {data.graficos.atendimentos_por_dia?.length > 0 && (
              <div>
                <h4 className="text-sm font-medium text-gray-700 mb-2">Atendimentos</h4>
                <div className="flex items-end gap-1 h-32">
                  {data.graficos.atendimentos_por_dia.map((item: any, index: number) => {
                    const maxValue = Math.max(
                      ...data.graficos.consultas_por_dia?.map((i: any) => i.total) || [0],
                      ...data.graficos.atendimentos_por_dia.map((i: any) => i.total)
                    )
                    const height = maxValue > 0 ? (item.total / maxValue) * 100 : 0
                    return (
                      <div key={index} className="flex-1 flex flex-col items-center">
                        <div
                          className="w-full bg-green-500 rounded-t transition-all hover:bg-green-600"
                          style={{ height: `${height}%` }}
                          title={`${item.data}: ${item.total} atendimentos`}
                        />
                        <span className="text-xs text-gray-500 mt-1 truncate w-full text-center">
                          {new Date(item.data).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}
                        </span>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

