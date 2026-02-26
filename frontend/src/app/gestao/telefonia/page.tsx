'use client'

import { useState, useEffect } from 'react'
import { Phone, PhoneCall, PhoneOff, Clock, Users, TrendingUp, Play } from 'lucide-react'
import { useAuth } from '@/hooks/useAuth'
import { API_URL } from '@/config/api'
import { useRouter } from 'next/navigation'

interface Chamada {
  id: number
  paciente?: {
    id: number
    nome: string
    telefone: string
  }
  consulta?: {
    id: number
    data_consulta: string
  }
  from_number: string
  to_number: string
  direction: 'inbound' | 'outbound'
  status: string
  duration_seconds?: number
  tipo: string
  resultado?: string
  recording_url?: string
  created_at: string
  status_formatado?: string
  duracao_formatada?: string
  tem_gravacao?: boolean
}

interface Estatisticas {
  total: number
  atendidas: number
  nao_atendidas: number
  ocupadas: number
  taxa_atendimento: number
  duracao_media_formatada: string
}

export default function TelefoniaPage() {
  const { user, loading: authLoading } = useAuth()
  const router = useRouter()
  const [chamadas, setChamadas] = useState<Chamada[]>([])
  const [estatisticas, setEstatisticas] = useState<Estatisticas | null>(null)
  const [loading, setLoading] = useState(true)
  const [fazendoChamada, setFazendoChamada] = useState(false)
  const [mostrarModal, setMostrarModal] = useState(false)
  const [filtros, setFiltros] = useState({
    status: '',
    direction: '',
    tipo: '',
    data_inicio: '',
    data_fim: '',
  })

  const [formChamada, setFormChamada] = useState({
    to: '',
    paciente_id: null as number | null,
    consulta_id: null as number | null,
    tipo: 'geral',
    observacoes: '',
    mensagem: '',
  })

  useEffect(() => {
    if (!authLoading && !user) {
      router.push('/gestao/login')
      return
    }

    if (user && (user.role === 'admin' || user.role === 'admin_master' || user.role === 'atendente' || user.role === 'gestor' || user.role === 'medico' || user.role === 'enfermeiro')) {
      carregarChamadas()
      carregarEstatisticas()
    } else {
      router.push('/gestao')
    }
  }, [user, authLoading, router, filtros])

  const carregarChamadas = async () => {
    try {
      setLoading(true)
      const token = localStorage.getItem('token')
      const params = new URLSearchParams()
      
      if (filtros.status) params.append('status', filtros.status)
      if (filtros.direction) params.append('direction', filtros.direction)
      if (filtros.tipo) params.append('tipo', filtros.tipo)
      if (filtros.data_inicio) params.append('data_inicio', filtros.data_inicio)
      if (filtros.data_fim) params.append('data_fim', filtros.data_fim)

      const response = await fetch(`${API_URL || 'http://localhost:8001/api'}/yeastar?${params}`, {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      })

      if (response.ok) {
        const data = await response.json()
        setChamadas(data.data || [])
      }
    } catch (error) {
      console.error('Erro ao carregar chamadas:', error)
    } finally {
      setLoading(false)
    }
  }

  const carregarEstatisticas = async () => {
    try {
      const token = localStorage.getItem('token')
      const response = await fetch(`${API_URL || 'http://localhost:8001/api'}/yeastar/estatisticas`, {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      })

      if (response.ok) {
        const data = await response.json()
        setEstatisticas(data)
      }
    } catch (error) {
      console.error('Erro ao carregar estatísticas:', error)
    }
  }

  const fazerChamada = async () => {
    if (!formChamada.to) {
      alert('Por favor, informe o número de telefone')
      return
    }
    if (!formChamada.mensagem || formChamada.mensagem.trim() === '') {
      alert('Por favor, informe a mensagem que será reproduzida')
      return
    }

    // Processar múltiplos números (separados por vírgula, ponto e vírgula, ou quebra de linha)
    const numerosTexto = formChamada.to.trim()
    const numerosArray = numerosTexto
      .split(/[,\n;]/)
      .map(num => num.trim())
      .filter(num => num.length > 0)

    if (numerosArray.length === 0) {
      alert('Por favor, informe pelo menos um número de telefone válido')
      return
    }

    try {
      setFazendoChamada(true)
      const token = localStorage.getItem('token')
      
      // Se houver múltiplos números, usar endpoint de múltiplas chamadas
      const url = numerosArray.length > 1 
        ? `${API_URL || 'http://localhost:8001/api'}/yeastar/fazer-chamada-multipla`
        : `${API_URL || 'http://localhost:8001/api'}/yeastar/fazer-chamada`
      
      const payload = numerosArray.length > 1
        ? {
            numeros: numerosArray,
            mensagem: formChamada.mensagem,
            tipo: formChamada.tipo,
            observacoes: formChamada.observacoes,
            paciente_id: formChamada.paciente_id,
            consulta_id: formChamada.consulta_id,
          }
        : {
            ...formChamada,
            to: numerosArray[0],
          }
      
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      })

      // Verificar tipo de conteúdo da resposta
      const contentType = response.headers.get('content-type') || ''
      
      if (response.ok) {
        // Se for texto puro, usar texto diretamente
        if (contentType.includes('text/plain')) {
          const mensagemTexto = await response.text()
          console.log('📊 Resposta (texto):', mensagemTexto)
          
          // Chamada iniciada com sucesso
          setMostrarModal(false)
          setFormChamada({
            to: '',
            paciente_id: null,
            consulta_id: null,
            tipo: 'geral',
            observacoes: '',
            mensagem: '',
          })
          
          // Recarregar lista de chamadas e estatísticas
          carregarChamadas()
          carregarEstatisticas()
          
          // Mostrar mensagem de sucesso
          alert('Chamada iniciada com sucesso!')
          return
        }
        
        // Se for JSON, processar normalmente (pode ser resposta de múltiplas chamadas)
        const data = await response.json()
        console.log('📊 Resposta (JSON):', data)
        
        // Verificar se tem mensagem_preview (sucesso) ou é resposta de múltiplas chamadas
        if (data.mensagem_preview || (data.sucessos !== undefined)) {
          // Chamada(s) iniciada(s) com sucesso
          setMostrarModal(false)
          setFormChamada({
            to: '',
            paciente_id: null,
            consulta_id: null,
            tipo: 'geral',
            observacoes: '',
            mensagem: '',
          })
          
          // Recarregar lista de chamadas e estatísticas
          carregarChamadas()
          carregarEstatisticas()
          
          // Mostrar mensagem de sucesso (adaptada para múltiplas chamadas)
          if (data.sucessos !== undefined) {
            alert(`Chamadas processadas: ${data.sucessos} sucesso(s), ${data.erros} erro(s)`)
          } else {
            alert('Chamada iniciada com sucesso!')
          }
        } else {
          // Tratar erro de forma clara (pode ser resposta de múltiplas chamadas com erros)
          if (data.resultados && Array.isArray(data.resultados)) {
            const sucessos = data.resultados.filter((r: any) => r.success).length
            const erros = data.resultados.length - sucessos
            alert(`Chamadas processadas: ${sucessos} sucesso(s), ${erros} erro(s)`)
          } else {
            const mensagemErro = data.message || data.error || 'Erro desconhecido ao fazer chamada'
            alert('Erro ao fazer chamada:\n' + mensagemErro)
          }
        }
      } else {
        // Erro HTTP
        const text = await response.text()
        let errorData
        try {
          errorData = JSON.parse(text)
        } catch {
          errorData = { error: text || 'Erro desconhecido' }
        }
        const mensagemErro = errorData.message || errorData.error || 'Erro ao fazer chamada'
        alert('Erro ao fazer chamada:\n' + mensagemErro)
      }
    } catch (error: any) {
      console.error('Erro ao fazer chamada:', error)
      const mensagemErro = error.message || 'Erro ao conectar com o servidor'
      alert('Erro ao fazer chamada:\n' + mensagemErro)
    } finally {
      setFazendoChamada(false)
    }
  }

  if (authLoading || loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-green-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Carregando...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-6 flex justify-between items-center">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Telefonia - Yeastar</h1>
            <p className="text-gray-600 mt-1">Gerencie chamadas telefônicas via Yeastar</p>
          </div>
          <button
            onClick={() => setMostrarModal(true)}
            className="bg-green-600 text-white px-6 py-3 rounded-lg hover:bg-green-700 flex items-center gap-2"
          >
            <Phone className="w-5 h-5" />
            Fazer Chamada
          </button>
        </div>

        {/* Estatísticas */}
        {estatisticas && (
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
            <div className="bg-white p-6 rounded-lg shadow">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-gray-600 text-sm">Total de Chamadas</p>
                  <p className="text-2xl font-bold text-gray-900">{estatisticas.total}</p>
                </div>
                <Phone className="w-8 h-8 text-blue-500" />
              </div>
            </div>
            <div className="bg-white p-6 rounded-lg shadow">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-gray-600 text-sm">Taxa de Atendimento</p>
                  <p className="text-2xl font-bold text-green-600">{estatisticas.taxa_atendimento}%</p>
                </div>
                <TrendingUp className="w-8 h-8 text-green-500" />
              </div>
            </div>
            <div className="bg-white p-6 rounded-lg shadow">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-gray-600 text-sm">Atendidas</p>
                  <p className="text-2xl font-bold text-gray-900">{estatisticas.atendidas}</p>
                </div>
                <PhoneCall className="w-8 h-8 text-green-500" />
              </div>
            </div>
            <div className="bg-white p-6 rounded-lg shadow">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-gray-600 text-sm">Duração Média</p>
                  <p className="text-2xl font-bold text-gray-900">{estatisticas.duracao_media_formatada}</p>
                </div>
                <Clock className="w-8 h-8 text-purple-500" />
              </div>
            </div>
          </div>
        )}

        {/* Filtros */}
        <div className="bg-white p-4 rounded-lg shadow mb-6">
          <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
            <select
              value={filtros.status}
              onChange={(e) => setFiltros({ ...filtros, status: e.target.value })}
              className="border rounded-lg px-3 py-2"
            >
              <option value="">Todos os Status</option>
              <option value="completed">Concluída</option>
              <option value="in-progress">Em Andamento</option>
              <option value="failed">Falhou</option>
              <option value="busy">Ocupada</option>
              <option value="no-answer">Sem Resposta</option>
            </select>
            <select
              value={filtros.direction}
              onChange={(e) => setFiltros({ ...filtros, direction: e.target.value })}
              className="border rounded-lg px-3 py-2"
            >
              <option value="">Todas as Direções</option>
              <option value="inbound">Recebidas</option>
              <option value="outbound">Realizadas</option>
            </select>
            <select
              value={filtros.tipo}
              onChange={(e) => setFiltros({ ...filtros, tipo: e.target.value })}
              className="border rounded-lg px-3 py-2"
            >
              <option value="">Todos os Tipos</option>
              <option value="agendamento">Agendamento</option>
              <option value="lembrete">Lembrete</option>
              <option value="atendimento">Atendimento</option>
              <option value="geral">Geral</option>
            </select>
            <input
              type="date"
              value={filtros.data_inicio}
              onChange={(e) => setFiltros({ ...filtros, data_inicio: e.target.value })}
              className="border rounded-lg px-3 py-2"
              placeholder="Data Início"
            />
            <input
              type="date"
              value={filtros.data_fim}
              onChange={(e) => setFiltros({ ...filtros, data_fim: e.target.value })}
              className="border rounded-lg px-3 py-2"
              placeholder="Data Fim"
            />
          </div>
        </div>

        {/* Tabela de Chamadas */}
        <div className="bg-white rounded-lg shadow overflow-hidden">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Data/Hora</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Paciente</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Número</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Direção</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Duração</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Tipo</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Ações</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {chamadas.map((chamada) => (
                <tr key={chamada.id}>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    {new Date(chamada.created_at).toLocaleString('pt-BR')}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    {chamada.paciente?.nome || '-'}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    {chamada.direction === 'outbound' ? chamada.to_number : chamada.from_number}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className={`px-2 py-1 text-xs rounded-full ${
                      chamada.direction === 'outbound' 
                        ? 'bg-blue-100 text-blue-800' 
                        : 'bg-green-100 text-green-800'
                    }`}>
                      {chamada.direction === 'outbound' ? 'Saída' : 'Entrada'}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className={`px-2 py-1 text-xs rounded-full ${
                      chamada.status === 'completed' ? 'bg-green-100 text-green-800' :
                      chamada.status === 'in-progress' ? 'bg-yellow-100 text-yellow-800' :
                      chamada.status === 'failed' || chamada.status === 'busy' ? 'bg-red-100 text-red-800' :
                      'bg-gray-100 text-gray-800'
                    }`}>
                      {chamada.status_formatado || chamada.status}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    {chamada.duracao_formatada || '-'}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    {chamada.tipo}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm">
                    {chamada.tem_gravacao && chamada.recording_url && (
                      <a
                        href={chamada.recording_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-blue-600 hover:text-blue-800"
                      >
                        <Play className="w-4 h-4 inline" />
                      </a>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {chamadas.length === 0 && (
            <div className="text-center py-12 text-gray-500">
              Nenhuma chamada encontrada
            </div>
          )}
        </div>

        {/* Modal Fazer Chamada */}
        {mostrarModal && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg p-6 max-w-md w-full">
              <h2 className="text-xl font-bold mb-4">Fazer Chamada</h2>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium mb-1">
                    Número(s) de Telefone <span className="text-gray-500 text-xs">(um por linha ou separados por vírgula)</span>
                  </label>
                  <textarea
                    value={formChamada.to}
                    onChange={(e) => setFormChamada({ ...formChamada, to: e.target.value })}
                    className="w-full border rounded-lg px-3 py-2"
                    rows={4}
                    placeholder={`+244 900 000 000
923456789
924567890`}
                    required
                  />
                  <p className="text-xs text-gray-500 mt-1">
                    Digite um ou mais números, um por linha ou separados por vírgula. Ex: +244 900 000 000, 923456789
                  </p>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Tipo</label>
                  <select
                    value={formChamada.tipo}
                    onChange={(e) => setFormChamada({ ...formChamada, tipo: e.target.value })}
                    className="w-full border rounded-lg px-3 py-2"
                  >
                    <option value="geral">Geral</option>
                    <option value="agendamento">Agendamento</option>
                    <option value="lembrete">Lembrete</option>
                    <option value="atendimento">Atendimento</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Mensagem para TTS <span className="text-red-500">*</span></label>
                  <textarea
                    value={formChamada.mensagem}
                    onChange={(e) => setFormChamada({ ...formChamada, mensagem: e.target.value })}
                    className="w-full border rounded-lg px-3 py-2"
                    rows={4}
                    placeholder="Digite a mensagem que será reproduzida automaticamente quando o destinatário atender."
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Observações</label>
                  <textarea
                    value={formChamada.observacoes}
                    onChange={(e) => setFormChamada({ ...formChamada, observacoes: e.target.value })}
                    className="w-full border rounded-lg px-3 py-2"
                    rows={2}
                    placeholder="Observações internas (não será reproduzida)"
                  />
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={fazerChamada}
                    disabled={fazendoChamada}
                    className="flex-1 bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 disabled:opacity-50"
                  >
                    {fazendoChamada ? 'Ligando...' : 'Ligar'}
                  </button>
                  <button
                    onClick={() => setMostrarModal(false)}
                    className="px-4 py-2 border rounded-lg hover:bg-gray-50"
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
