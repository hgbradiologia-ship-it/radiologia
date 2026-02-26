'use client'

import { useState, useEffect } from 'react'
import { Loader2, Download, TrendingUp, Users, Calendar, Monitor, Building2 } from 'lucide-react'
import { API_URL } from '@/config/api'
import { useAuth } from '@/hooks/useAuth'

interface ProdutividadeMedicosProps {
  dataInicio: string
  dataFim: string
}

export default function ProdutividadeMedicos({ dataInicio, dataFim }: ProdutividadeMedicosProps) {
  const { token } = useAuth()
  const [loading, setLoading] = useState(true)
  const [data, setData] = useState<any>(null)
  const [error, setError] = useState<string | null>(null)
  const [searchTerm, setSearchTerm] = useState('')

  useEffect(() => {
    fetchProdutividade()
  }, [dataInicio, dataFim])

  const fetchProdutividade = async () => {
    try {
      setLoading(true)
      setError(null)
      
      const params = new URLSearchParams()
      if (dataInicio) params.append('data_inicio', dataInicio)
      if (dataFim) params.append('data_fim', dataFim)

      const response = await fetch(
        `${API_URL}/produtividade/medicos?${params}`,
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
      console.log('Dados de produtividade recebidos:', result)
      console.log('Total de médicos:', result.produtividade?.length || 0)
      console.log('Total de consultas:', result.estatisticas?.total_consultas || 0)
      setData(result)
    } catch (err: any) {
      console.error('Erro ao carregar produtividade:', err)
      setError(err.message || 'Erro ao carregar produtividade')
    } finally {
      setLoading(false)
    }
  }

  const gerarPDF = () => {
    const params = new URLSearchParams()
    if (dataInicio) params.append('data_inicio', dataInicio)
    if (dataFim) params.append('data_fim', dataFim)

    window.open(
      `${API_URL}/produtividade/medicos/pdf?${params}`,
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
      </div>
    )
  }

  const filteredProdutividade = data.produtividade?.filter((medico: any) =>
    medico.medico_nome?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    medico.especialidade?.toLowerCase().includes(searchTerm.toLowerCase())
  ) || []

  if (filteredProdutividade.length === 0 && data.produtividade?.length === 0) {
    return (
      <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-6 text-center">
        <p className="text-yellow-800 mb-2">Nenhum dado de produtividade encontrado para o período selecionado.</p>
        <p className="text-sm text-yellow-700">
          Período: {dataInicio} até {dataFim}
        </p>
        <p className="text-sm text-yellow-700 mt-2">
          Verifique se há consultas realizadas neste período ou ajuste o filtro de datas.
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header com Estatísticas */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-blue-50 rounded-lg p-4 border border-blue-200">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-blue-600 mb-1">Total de Consultas</p>
              <p className="text-2xl font-bold text-blue-900">
                {data.estatisticas?.total_consultas?.toLocaleString('pt-BR') || 0}
              </p>
            </div>
            <Calendar className="w-8 h-8 text-blue-600" />
          </div>
        </div>

        <div className="bg-green-50 rounded-lg p-4 border border-green-200">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-green-600 mb-1">Total de Médicos</p>
              <p className="text-2xl font-bold text-green-900">
                {data.estatisticas?.total_medicos || 0}
              </p>
            </div>
            <Users className="w-8 h-8 text-green-600" />
          </div>
        </div>

        <div className="bg-purple-50 rounded-lg p-4 border border-purple-200">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-purple-600 mb-1">Média por Médico</p>
              <p className="text-2xl font-bold text-purple-900">
                {data.estatisticas?.media_consultas_por_medico?.toFixed(1) || 0}
              </p>
            </div>
            <TrendingUp className="w-8 h-8 text-purple-600" />
          </div>
        </div>

        <div className="bg-orange-50 rounded-lg p-4 border border-orange-200">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-orange-600 mb-1">Pacientes Únicos</p>
              <p className="text-2xl font-bold text-orange-900">
                {data.estatisticas?.total_pacientes_unicos?.toLocaleString('pt-BR') || 0}
              </p>
            </div>
            <Users className="w-8 h-8 text-orange-600" />
          </div>
        </div>
      </div>

      {/* Controles */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex-1 w-full sm:w-auto">
          <input
            type="text"
            placeholder="Buscar médico ou especialidade..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
          />
        </div>
        <button
          onClick={gerarPDF}
          className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
        >
          <Download className="w-4 h-4" />
          Gerar PDF
        </button>
      </div>

      {/* Mensagem quando não há resultados após filtro */}
      {filteredProdutividade.length === 0 && data.produtividade?.length > 0 && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 text-center">
          <p className="text-blue-800">
            Nenhum médico encontrado com o termo de busca&nbsp;
            &quot;{searchTerm}&quot;
          </p>
        </div>
      )}

      {/* Tabela */}
      {filteredProdutividade.length > 0 && (
      <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">#</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Médico</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Nº Ordem</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Especialidade</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Hospital</th>
                <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Total</th>
                <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Por Mês</th>
                <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Por Dia</th>
                <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Pacientes</th>
                <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Online</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {filteredProdutividade.length > 0 ? (
                filteredProdutividade.map((medico: any, index: number) => (
                  <tr key={medico.medico_id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-900">
                      {index + 1}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="text-sm font-medium text-gray-900">{medico.medico_nome}</div>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-500">
                      {medico.crm || '-'}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-500">
                      {medico.especialidade || '-'}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-500">
                      {medico.hospital_nome || '-'}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-900 text-right font-semibold">
                      {medico.total_consultas?.toLocaleString('pt-BR')}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-500 text-right">
                      {medico.consultas_por_mes?.toFixed(1)}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-500 text-right">
                      {medico.consultas_por_dia?.toFixed(2)}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-500 text-right">
                      {medico.pacientes_unicos}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-500 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Monitor className="w-4 h-4 text-blue-500" />
                        <span>{medico.consultas_online || 0}</span>
                        <span className="text-xs text-gray-400">({medico.percentual_online || 0}%)</span>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={10} className="px-4 py-8 text-center text-gray-500">
                    Nenhum dado encontrado
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
      )}

      {/* Informações do Período */}
      {data.periodo && (
        <div className="bg-gray-50 rounded-lg p-4 text-sm text-gray-600">
          <p>
            Período: {new Date(data.periodo.data_inicio).toLocaleDateString('pt-BR')} a{' '}
            {new Date(data.periodo.data_fim).toLocaleDateString('pt-BR')} ({data.periodo.dias} dias)
          </p>
        </div>
      )}
    </div>
  )
}

