'use client'

import { useEffect, useState } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { API_URL } from '@/config/api'
import { formatDate } from '@/utils'
import { X, Edit, User, Mail, Phone, MapPin, Calendar, FileText, Clock, ExternalLink, ChevronDown, ChevronUp, Eye } from 'lucide-react'
import ConsultaDetailsModal from './ConsultaDetailsModal'
import VerResultadoModal from '@/components/gestao/laboratorio/VerResultadoModal'

interface PacienteDetailsModalProps {
  pacienteId: number
  onClose: () => void
  onEdit: () => void
}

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
  consultas?: Consulta[]
  atendimentos?: Atendimento[]
}

interface Atendimento {
  id: number
  data_atendimento: string
  hora_atendimento: string
  tipo_atendimento: string
  status: string
  queixa_principal?: string
  historia_doenca_atual?: string
  historia_patologica_pregressa?: string
  historia_familiar?: string
  historia_social?: string
  diagnostico?: string
  prescricao?: string | any
  exame_fisico?: string
  pressao_arterial?: string
  frequencia_cardiaca?: string
  frequencia_respiratoria?: string
  temperatura?: string
  peso?: string
  altura?: string
  conduta?: string
  procedimentos?: string
  observacoes?: string
  solicitacoesExames?: Array<{
    id: number
    exame_id: number
    exame?: {
      id: number
      nome: string
      codigo?: string
    }
    observacoes?: string
    urgente?: boolean
  }>
  medico?: {
    id: number
    nome: string
    especialidade?: string
  }
  enfermeiro?: {
    id: number
    nome: string
  }
  hospital?: {
    id: number
    nome: string
  }
}

interface Consulta {
  id: number
  data_consulta: string
  hora_consulta: string
  tipo_consulta: string
  status: string
  observacoes?: string
  queixa_principal?: string
  diagnostico?: string
  prescricao?: string
  exame_fisico?: string
  pressao_arterial?: string
  frequencia_cardiaca?: string
  frequencia_respiratoria?: string
  temperatura?: string
  peso?: string
  altura?: string
  conduta?: string
  exames_complementares?: string
  medico?: {
    id: number
    nome: string
    especialidade?: string
  }
  sala?: {
    id: number
    nome?: string
    numero?: string
  }
  hospital?: {
    id: number
    nome: string
  }
}

export default function PacienteDetailsModal({ pacienteId, onClose, onEdit }: PacienteDetailsModalProps) {
  const { token } = useAuth()
  const [paciente, setPaciente] = useState<Paciente | null>(null)
  const [loading, setLoading] = useState(true)
  const [selectedConsulta, setSelectedConsulta] = useState<Consulta | null>(null)
  const [consultaCompleta, setConsultaCompleta] = useState<any>(null)
  const [loadingConsulta, setLoadingConsulta] = useState(false)
  const [expandedItems, setExpandedItems] = useState<Set<string>>(new Set())
  const [showVerResultado, setShowVerResultado] = useState(false)
  const [solicitacaoResultado, setSolicitacaoResultado] = useState<any>(null)
  const [loadingResultado, setLoadingResultado] = useState(false)

  useEffect(() => {
    const fetchPaciente = async () => {
      try {
        setLoading(true)
        const response = await fetch(`${API_URL}/pacientes/${pacienteId}`, {
          headers: { Authorization: `Bearer ${token}` },
        })
        if (response.ok) {
          const data = await response.json()
          // Debug: verificar se os exames estão vindo
          if (data.atendimentos) {
            data.atendimentos.forEach((at: any, idx: number) => {
              const exames = at.solicitacoesExames || at.solicitacoes_exames
              if (exames && exames.length > 0) {
                console.log(`Atendimento ${idx + 1} (ID: ${at.id}) tem exames:`, exames)
                console.log(`Estrutura do primeiro exame:`, exames[0])
              }
            })
          }
          setPaciente(data)
        }
      } catch (error) {
        console.error('Erro ao buscar paciente:', error)
      } finally {
        setLoading(false)
      }
    }
    fetchPaciente()
  }, [pacienteId, token])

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

  const getStatusColor = (status: string) => {
    const colors: Record<string, string> = {
      agendada: 'bg-yellow-100 text-yellow-800',
      confirmada: 'bg-blue-100 text-blue-800',
      realizada: 'bg-green-100 text-green-800',
      cancelada: 'bg-red-100 text-red-800',
      em_andamento: 'bg-blue-100 text-blue-800',
      finalizado: 'bg-green-100 text-green-800',
    }
    return colors[status] || 'bg-gray-100 text-gray-800'
  }

  const handleVerResultado = async (exame: any, consultaId?: number, atendimentoId?: number) => {
    try {
      setLoadingResultado(true)
      const apiUrl = API_URL || 'http://localhost:8001/api'
      
      // Se não tem exame_id específico, buscar todos os exames da consulta/atendimento
      let url = `${apiUrl}/laboratorio?paciente_id=${pacienteId}`
      if (consultaId) {
        url += `&consulta_id=${consultaId}`
      }
      if (atendimentoId) {
        url += `&atendimento_id=${atendimentoId}`
      }
      if (exame.exame_id || exame.id) {
        url += `&exame_id=${exame.exame_id || exame.id}`
      }

      // Tentar primeiro rota admin, depois não-admin
      let response = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` },
      })
      
      if (response.status === 403) {
        url = url.replace('/admin/laboratorio', '/laboratorio')
        response = await fetch(url, {
          headers: { Authorization: `Bearer ${token}` },
        })
      }

      if (response.ok) {
        const data = await response.json()
        const solicitacoes = data.data || data || []
        
        // Se tem exame_id específico, buscar esse exame
        if (exame.exame_id || exame.id) {
          const solicitacao = solicitacoes.find((s: any) => 
            s.exame_id === (exame.exame_id || exame.id) &&
            (consultaId ? s.consulta_id === consultaId : true) &&
            (atendimentoId ? s.atendimento_id === atendimentoId : true)
          )
          
          if (solicitacao && (solicitacao.resultado || solicitacao.arquivo_resultado)) {
            setSolicitacaoResultado(solicitacao)
            setShowVerResultado(true)
          } else {
            alert('Resultado ainda não disponível para este exame.')
          }
        } else {
          // Se não tem exame_id, mostrar o primeiro resultado disponível ou lista
          const resultadoDisponivel = solicitacoes.find((s: any) => 
            (s.resultado || s.arquivo_resultado) &&
            (consultaId ? s.consulta_id === consultaId : true) &&
            (atendimentoId ? s.atendimento_id === atendimentoId : true)
          )
          
          if (resultadoDisponivel) {
            setSolicitacaoResultado(resultadoDisponivel)
            setShowVerResultado(true)
          } else if (solicitacoes.length > 0) {
            // Se há solicitações mas nenhuma com resultado, mostrar a primeira
            setSolicitacaoResultado(solicitacoes[0])
            setShowVerResultado(true)
          } else {
            alert('Nenhum resultado disponível para esta consulta/atendimento.')
          }
        }
      }
    } catch (error) {
      console.error('Erro ao buscar resultado:', error)
      alert('Erro ao buscar resultado do exame.')
    } finally {
      setLoadingResultado(false)
    }
  }

  const handleDownloadResultado = async (id: number) => {
    try {
      const apiUrl = API_URL || 'http://localhost:8001/api'
      
      // Tentar primeiro rota admin, depois não-admin
      let response = await fetch(`${apiUrl}/admin/laboratorio/${id}/download`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      
      if (response.status === 403) {
        response = await fetch(`${apiUrl}/laboratorio/${id}/download`, {
          headers: { Authorization: `Bearer ${token}` },
        })
      }

      if (response.ok) {
        const blob = await response.blob()
        const blobUrl = window.URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = blobUrl
        a.download = `resultado-exame-${id}.pdf`
        document.body.appendChild(a)
        a.click()
        document.body.removeChild(a)
        window.URL.revokeObjectURL(blobUrl)
      }
    } catch (error) {
      console.error('Erro ao baixar resultado:', error)
    }
  }

  const handleViewConsultaDetails = async (consulta: Consulta) => {
    try {
      setLoadingConsulta(true)
      setSelectedConsulta(consulta)
      
      // Buscar dados completos da consulta
      const response = await fetch(`${API_URL}/consultas/${consulta.id}`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      
      if (response.ok) {
        const data = await response.json()
        setConsultaCompleta(data)
      } else {
        console.error('Erro ao buscar detalhes da consulta')
        setSelectedConsulta(null)
      }
    } catch (error) {
      console.error('Erro ao buscar detalhes da consulta:', error)
      setSelectedConsulta(null)
    } finally {
      setLoadingConsulta(false)
    }
  }

  const handleCloseConsultaDetails = () => {
    setSelectedConsulta(null)
    setConsultaCompleta(null)
  }

  const toggleItem = (itemId: string) => {
    setExpandedItems(prev => {
      const newSet = new Set(prev)
      if (newSet.has(itemId)) {
        newSet.delete(itemId)
      } else {
        newSet.add(itemId)
      }
      return newSet
    })
  }

  const handleStatusChange = async (status: string) => {
    if (!selectedConsulta) return
    
    try {
      const response = await fetch(`${API_URL}/consultas/${selectedConsulta.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status }),
      })
      
      if (response.ok) {
        // Atualizar a consulta na lista local
        if (paciente && paciente.consultas) {
          const updatedConsultas = paciente.consultas.map(c =>
            c.id === selectedConsulta.id ? { ...c, status } : c
          )
          setPaciente({ ...paciente, consultas: updatedConsultas })
        }
        
        // Atualizar consulta completa
        if (consultaCompleta) {
          setConsultaCompleta({ ...consultaCompleta, status })
        }
      }
    } catch (error) {
      console.error('Erro ao atualizar status:', error)
    }
  }

  if (loading) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/70 backdrop-blur-sm">
        <div className="bg-white rounded-lg shadow-lg p-8 text-center border-t-4 border-green-600">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-2 border-green-600 border-t-transparent"></div>
          <p className="mt-3 text-sm text-gray-600">Carregando...</p>
        </div>
      </div>
    )
  }

  if (!paciente) return null

  const age = calculateAge(paciente.data_nascimento)

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/70 backdrop-blur-sm">
      <div className="bg-white rounded-xl shadow-2xl max-w-4xl w-full max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header - Compacto */}
        <div className="border-b border-gray-200 px-4 py-3 bg-gray-50">
          <div className="flex justify-between items-center">
            <div className="flex items-center gap-2">
              <User className="w-4 h-4 text-gray-600" />
              <div>
                <h2 className="text-base font-bold text-gray-900">{paciente.nome}</h2>
                <p className="text-xs text-gray-600">NIF: {paciente.nif}</p>
              </div>
              {paciente.ativo === false && (
                <span className="px-1.5 py-0.5 bg-gray-200 text-gray-700 rounded text-xs font-medium">Inativo</span>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={onEdit}
                className="px-2.5 py-1.5 text-xs bg-gray-900 text-white rounded hover:bg-gray-800 transition-colors flex items-center gap-1.5 font-medium"
              >
                <Edit className="w-3.5 h-3.5" />
                Editar
              </button>
              <button
                onClick={onClose}
                className="text-gray-400 hover:text-gray-600 transition-colors p-1.5 hover:bg-gray-200 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Conteúdo - Scrollável */}
        <div className="flex-1 overflow-y-auto p-4">
          {/* Informações do Paciente - Inline Compacto */}
          <div className="bg-white rounded-lg border border-gray-200 p-3 mb-4">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
              {paciente.data_nascimento && (
                <div className="flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-gray-500" />
                  <span className="text-gray-600">Nascimento: </span>
                  <span className="font-semibold text-gray-900">
                    {formatDate(paciente.data_nascimento)}
                    {age !== null && ` (${age} anos)`}
                  </span>
                </div>
              )}
              {paciente.email && (
                <>
                  <span className="text-gray-300">|</span>
                  <div className="flex items-center gap-1.5">
                    <Mail className="w-3.5 h-3.5 text-gray-500" />
                    <span className="text-gray-600">Email: </span>
                    <span className="font-semibold text-gray-900 truncate max-w-[200px]">{paciente.email}</span>
                  </div>
                </>
              )}
              {paciente.telefone && (
                <>
                  <span className="text-gray-300">|</span>
                  <div className="flex items-center gap-1.5">
                    <Phone className="w-3.5 h-3.5 text-gray-500" />
                    <span className="text-gray-600">Tel: </span>
                    <span className="font-semibold text-gray-900">{paciente.telefone}</span>
                  </div>
                </>
              )}
              {(paciente.cidade || paciente.estado) && (
                <>
                  <span className="text-gray-300">|</span>
                  <div className="flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-gray-500" />
                    <span className="text-gray-600">Local: </span>
                    <span className="font-semibold text-gray-900">
                      {paciente.cidade}
                      {paciente.estado && `, ${paciente.estado}`}
                    </span>
                  </div>
                </>
              )}
            </div>
          </div>

          {((paciente.consultas && paciente.consultas.length > 0) || (paciente.atendimentos && paciente.atendimentos.length > 0)) && (
            <div>
              <div className="mb-3">
                <h3 className="text-sm font-bold text-gray-900">
                  Histórico Completo
                </h3>
                <p className="text-xs text-gray-500 mt-0.5">
                  {paciente.consultas && paciente.consultas.length > 0 && `${paciente.consultas.length} consulta${paciente.consultas.length !== 1 ? 's' : ''}`}
                  {paciente.consultas && paciente.consultas.length > 0 && paciente.atendimentos && paciente.atendimentos.length > 0 && ' • '}
                  {paciente.atendimentos && paciente.atendimentos.length > 0 && `${paciente.atendimentos.length} atendimento${paciente.atendimentos.length !== 1 ? 's' : ''}`}
                </p>
              </div>
              <div className="space-y-3">
                {/* Combinar consultas e atendimentos e ordenar por data */}
                {[
                  ...(paciente.consultas || []).map(c => ({ ...c, tipo: 'consulta', data: c.data_consulta, hora: c.hora_consulta })),
                  ...(paciente.atendimentos || []).map(a => ({ ...a, tipo: 'atendimento', data: a.data_atendimento, hora: a.hora_atendimento }))
                ]
                  .sort((a, b) => {
                    const dateA = new Date(`${a.data} ${a.hora || '00:00:00'}`)
                    const dateB = new Date(`${b.data} ${b.hora || '00:00:00'}`)
                    return dateB.getTime() - dateA.getTime()
                  })
                  .map((item) => {
                    if (item.tipo === 'consulta') {
                      const consulta = item as Consulta & { tipo: string }
                      const itemId = `consulta-${consulta.id}`
                      const isExpanded = expandedItems.has(itemId)
                      return (
                  <div
                    key={consulta.id}
                    className="border border-gray-200 rounded overflow-hidden hover:border-gray-300 hover:shadow-sm transition-all bg-white"
                  >
                    {/* Cabeçalho da Consulta - Sempre visível */}
                    <button
                      onClick={() => toggleItem(itemId)}
                      className="w-full p-2.5 flex justify-between items-start hover:bg-gray-50 transition-colors text-left"
                    >
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <p className="text-sm font-semibold text-gray-900">{consulta.tipo_consulta}</p>
                          <span className={`px-2 py-0.5 rounded text-xs font-medium ${getStatusColor(consulta.status)}`}>
                            {consulta.status.charAt(0).toUpperCase() + consulta.status.slice(1)}
                          </span>
                        </div>
                        <div className="flex items-center gap-3 text-xs text-gray-600 mt-1">
                          <div className="flex items-center gap-1">
                            <Calendar className="w-3 h-3" />
                            <span>{formatDate(consulta.data_consulta, 'dd/MM/yyyy')}</span>
                          </div>
                          <div className="flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                          <span>{consulta.hora_consulta}</span>
                          </div>
                        </div>
                        {consulta.medico && (
                          <p className="text-xs text-gray-600 mt-1">
                            <span className="font-medium">Médico:</span> {consulta.medico.nome}
                            {consulta.medico.especialidade && ` - ${consulta.medico.especialidade}`}
                          </p>
                        )}
                        {consulta.hospital && (
                          <p className="text-xs text-gray-600">
                            <span className="font-medium">Hospital:</span> {consulta.hospital.nome}
                          </p>
                        )}
                        {consulta.sala && (
                          <p className="text-xs text-gray-600">
                            <span className="font-medium">Sala:</span> {consulta.sala.numero || consulta.sala.nome || 'N/A'}
                          </p>
                        )}
                      </div>
                      <div className="ml-4 flex-shrink-0">
                        {isExpanded ? (
                          <ChevronUp className="w-5 h-5 text-gray-400" />
                        ) : (
                          <ChevronDown className="w-5 h-5 text-gray-400" />
                        )}
                      </div>
                    </button>

                    {/* Informações Médicas Detalhadas - Colapsável */}
                    {isExpanded && (
                    <div className="px-2.5 pb-2.5 pt-2 space-y-2 border-t border-gray-100 bg-gray-50/50">
                      {consulta.queixa_principal && (
                        <div className="border-l-2 border-gray-400 bg-white rounded-r p-2">
                          <p className="text-xs font-semibold text-gray-700 mb-1 uppercase tracking-wide">Queixa Principal</p>
                          <p className="text-xs text-gray-900 leading-relaxed">{consulta.queixa_principal}</p>
                        </div>
                      )}
                      
                      {/* Sinais Vitais */}
                      {(consulta.pressao_arterial || consulta.frequencia_cardiaca || consulta.frequencia_respiratoria || consulta.temperatura || consulta.peso || consulta.altura) && (
                        <div className="border-l-2 border-gray-400 bg-white rounded-r p-2">
                          <p className="text-xs font-semibold text-gray-700 mb-1.5 uppercase tracking-wide">Sinais Vitais</p>
                          <div className="grid grid-cols-2 md:grid-cols-3 gap-2 text-xs text-gray-700">
                            {consulta.pressao_arterial && (
                              <div><span className="font-medium text-gray-900">PA:</span> {consulta.pressao_arterial}</div>
                            )}
                            {consulta.frequencia_cardiaca && (
                              <div><span className="font-medium text-gray-900">FC:</span> {consulta.frequencia_cardiaca} bpm</div>
                            )}
                            {consulta.frequencia_respiratoria && (
                              <div><span className="font-medium text-gray-900">FR:</span> {consulta.frequencia_respiratoria} rpm</div>
                            )}
                            {consulta.temperatura && (
                              <div><span className="font-medium text-gray-900">Temp:</span> {consulta.temperatura}°C</div>
                            )}
                            {consulta.peso && (
                              <div><span className="font-medium text-gray-900">Peso:</span> {consulta.peso} kg</div>
                            )}
                            {consulta.altura && (
                              <div><span className="font-medium text-gray-900">Altura:</span> {consulta.altura} cm</div>
                            )}
                          </div>
                        </div>
                      )}

                      {consulta.exame_fisico && (
                        <div className="border-l-2 border-gray-400 bg-white rounded-r p-2">
                          <p className="text-xs font-semibold text-gray-700 mb-1 uppercase tracking-wide">Exame Físico</p>
                          <p className="text-xs text-gray-900 leading-relaxed whitespace-pre-wrap">{consulta.exame_fisico}</p>
                        </div>
                      )}

                      {consulta.diagnostico && (
                        <div className="border-l-2 border-gray-400 bg-white rounded-r p-2">
                          <p className="text-xs font-semibold text-gray-700 mb-1 uppercase tracking-wide">Diagnóstico</p>
                          <p className="text-xs text-gray-900 leading-relaxed whitespace-pre-wrap">{consulta.diagnostico}</p>
                        </div>
                      )}

                      {consulta.prescricao && (
                        <div className="border-l-2 border-gray-400 bg-white rounded-r p-2">
                          <p className="text-xs font-semibold text-gray-700 mb-1 uppercase tracking-wide">Prescrição</p>
                          <p className="text-xs text-gray-900 leading-relaxed whitespace-pre-wrap">{consulta.prescricao}</p>
                        </div>
                      )}

                      {consulta.conduta && (
                        <div className="border-l-2 border-gray-400 bg-white rounded-r p-2">
                          <p className="text-xs font-semibold text-gray-700 mb-1 uppercase tracking-wide">Conduta</p>
                          <p className="text-xs text-gray-900 leading-relaxed whitespace-pre-wrap">{consulta.conduta}</p>
                        </div>
                      )}

                      {consulta.exames_complementares && (
                        <div className="border-l-2 border-gray-400 bg-white rounded-r p-2">
                          <div className="flex items-center justify-between mb-1.5">
                            <p className="text-xs font-semibold text-gray-700 uppercase tracking-wide">Exames Complementares</p>
                            <button
                              onClick={() => handleVerResultado({ exame_id: null }, consulta.id)}
                              disabled={loadingResultado}
                              className="p-1.5 text-gray-600 hover:bg-gray-100 rounded transition-colors"
                              title="Ver Resultados dos Exames"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                          </div>
                          <p className="text-sm text-gray-900 leading-relaxed whitespace-pre-wrap">{consulta.exames_complementares}</p>
                    </div>
                      )}

                    {consulta.observacoes && (
                        <div className="border-l-3 border-gray-400 bg-white rounded-r p-3">
                          <p className="text-xs font-semibold text-gray-700 mb-1.5 uppercase tracking-wide">Observações</p>
                          <p className="text-sm text-gray-900 leading-relaxed whitespace-pre-wrap">{consulta.observacoes}</p>
                      </div>
                    )}
                      <button
                        onClick={(e) => {
                          e.stopPropagation()
                          handleViewConsultaDetails(consulta)
                        }}
                        className="mt-2 text-xs text-gray-600 hover:text-gray-900 font-medium flex items-center gap-1.5 transition-colors"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        Ver detalhes completos
                      </button>
                    </div>
                    )}
                  </div>
                      )
                    } else {
                      const atendimento = item as Atendimento & { tipo: string }
                      const itemId = `atendimento-${atendimento.id}`
                      const isExpanded = expandedItems.has(itemId)
                      return (
                        <div
                          key={`atendimento-${atendimento.id}`}
                          className="border border-gray-200 rounded overflow-hidden hover:border-gray-300 hover:shadow-sm transition-all bg-white"
                        >
                          {/* Cabeçalho do Atendimento - Sempre visível */}
                          <button
                            onClick={() => toggleItem(itemId)}
                            className="w-full p-2.5 flex justify-between items-start hover:bg-gray-50 transition-colors text-left"
                          >
                            <div className="flex-1">
                              <div className="flex items-center gap-2 mb-1">
                                <span className="px-2.5 py-1 bg-gray-100 text-gray-700 rounded-md text-xs font-semibold uppercase tracking-wide">Atendimento</span>
                                <p className="text-sm font-semibold text-gray-900 capitalize">{atendimento.tipo_atendimento}</p>
                                <span className={`px-2.5 py-1 rounded-md text-xs font-medium ${getStatusColor(atendimento.status === 'em_andamento' ? 'confirmada' : atendimento.status === 'finalizado' ? 'realizada' : 'cancelada')}`}>
                                  {atendimento.status === 'em_andamento' ? 'Em Andamento' : atendimento.status === 'finalizado' ? 'Finalizado' : 'Cancelado'}
                                </span>
                              </div>
                              <div className="flex items-center gap-3 text-xs text-gray-600 mt-1">
                                <div className="flex items-center gap-1">
                                  <Calendar className="w-3 h-3" />
                                  <span>{formatDate(atendimento.data_atendimento, 'dd/MM/yyyy')}</span>
                                </div>
                                <div className="flex items-center gap-1">
                                  <Clock className="w-3 h-3" />
                                  <span>{atendimento.hora_atendimento?.substring(0, 5) || ''}</span>
                                </div>
                              </div>
                              {atendimento.medico && (
                                <p className="text-xs text-gray-600 mt-1">
                                  <span className="font-medium">Médico:</span> {atendimento.medico.nome}
                                  {atendimento.medico.especialidade && ` - ${atendimento.medico.especialidade}`}
                                </p>
                              )}
                              {atendimento.enfermeiro && (
                                <p className="text-xs text-gray-600">
                                  <span className="font-medium">Enfermeiro:</span> {atendimento.enfermeiro.nome}
                                </p>
                              )}
                              {atendimento.hospital && (
                                <p className="text-xs text-gray-600">
                                  <span className="font-medium">Hospital:</span> {atendimento.hospital.nome}
                                </p>
                              )}
                            </div>
                            <div className="ml-4 flex-shrink-0">
                              {isExpanded ? (
                                <ChevronUp className="w-5 h-5 text-gray-400" />
                              ) : (
                                <ChevronDown className="w-5 h-5 text-gray-400" />
                              )}
                            </div>
                          </button>

                          {/* Informações Médicas Detalhadas - Colapsável */}
                          {isExpanded && (
                          <div className="px-2.5 pb-2.5 pt-2 space-y-2 border-t border-gray-100 bg-gray-50/50">
                            {atendimento.queixa_principal && (
                              <div className="border-l-3 border-gray-400 bg-white rounded-r p-3">
                                <p className="text-xs font-semibold text-gray-700 mb-1.5 uppercase tracking-wide">Queixa Principal</p>
                                <p className="text-sm text-gray-900 leading-relaxed whitespace-pre-wrap">{atendimento.queixa_principal}</p>
                              </div>
                            )}

                            {atendimento.historia_doenca_atual && (
                              <div className="border-l-3 border-gray-400 bg-white rounded-r p-3">
                                <p className="text-xs font-semibold text-gray-700 mb-1.5 uppercase tracking-wide">História da Doença Atual</p>
                                <p className="text-sm text-gray-900 leading-relaxed whitespace-pre-wrap">{atendimento.historia_doenca_atual}</p>
                              </div>
                            )}

                            {atendimento.historia_patologica_pregressa && (
                              <div className="border-l-3 border-gray-400 bg-white rounded-r p-3">
                                <p className="text-xs font-semibold text-gray-700 mb-1.5 uppercase tracking-wide">História Patológica Pregressa</p>
                                <p className="text-sm text-gray-900 leading-relaxed whitespace-pre-wrap">{atendimento.historia_patologica_pregressa}</p>
                              </div>
                            )}

                            {atendimento.historia_familiar && (
                              <div className="border-l-3 border-gray-400 bg-white rounded-r p-3">
                                <p className="text-xs font-semibold text-gray-700 mb-1.5 uppercase tracking-wide">História Familiar</p>
                                <p className="text-sm text-gray-900 leading-relaxed whitespace-pre-wrap">{atendimento.historia_familiar}</p>
                              </div>
                            )}

                            {atendimento.historia_social && (
                              <div className="border-l-3 border-gray-400 bg-white rounded-r p-3">
                                <p className="text-xs font-semibold text-gray-700 mb-1.5 uppercase tracking-wide">História Social</p>
                                <p className="text-sm text-gray-900 leading-relaxed whitespace-pre-wrap">{atendimento.historia_social}</p>
                              </div>
                            )}
                            
                            {(atendimento.pressao_arterial || atendimento.frequencia_cardiaca || atendimento.frequencia_respiratoria || atendimento.temperatura || atendimento.peso || atendimento.altura) && (
                              <div className="border-l-3 border-gray-400 bg-white rounded-r p-3">
                                <p className="text-xs font-semibold text-gray-700 mb-2 uppercase tracking-wide">Sinais Vitais</p>
                                <div className="grid grid-cols-2 md:grid-cols-3 gap-3 text-sm text-gray-700">
                                  {atendimento.pressao_arterial && (
                                    <div><span className="font-medium text-gray-900">PA:</span> {atendimento.pressao_arterial}</div>
                                  )}
                                  {atendimento.frequencia_cardiaca && (
                                    <div><span className="font-medium text-gray-900">FC:</span> {atendimento.frequencia_cardiaca} bpm</div>
                                  )}
                                  {atendimento.frequencia_respiratoria && (
                                    <div><span className="font-medium text-gray-900">FR:</span> {atendimento.frequencia_respiratoria} rpm</div>
                                  )}
                                  {atendimento.temperatura && (
                                    <div><span className="font-medium text-gray-900">Temp:</span> {atendimento.temperatura}</div>
                                  )}
                                  {atendimento.peso && (
                                    <div><span className="font-medium text-gray-900">Peso:</span> {atendimento.peso} kg</div>
                                  )}
                                  {atendimento.altura && (
                                    <div><span className="font-medium text-gray-900">Altura:</span> {atendimento.altura} cm</div>
                                  )}
                                </div>
                              </div>
                            )}

                            {atendimento.exame_fisico && (
                              <div className="border-l-3 border-gray-400 bg-white rounded-r p-3">
                                <p className="text-xs font-semibold text-gray-700 mb-1.5 uppercase tracking-wide">Exame Físico</p>
                                <p className="text-sm text-gray-900 leading-relaxed whitespace-pre-wrap">{atendimento.exame_fisico}</p>
                              </div>
                            )}

                            {atendimento.diagnostico && (
                              <div className="border-l-3 border-gray-400 bg-white rounded-r p-3">
                                <p className="text-xs font-semibold text-gray-700 mb-1.5 uppercase tracking-wide">Diagnóstico</p>
                                <p className="text-sm text-gray-900 leading-relaxed whitespace-pre-wrap">{atendimento.diagnostico}</p>
                              </div>
                            )}

                            {atendimento.prescricao && (
                              <div className="border-l-3 border-gray-400 bg-white rounded-r p-3">
                                <p className="text-xs font-semibold text-gray-700 mb-1.5 uppercase tracking-wide">Prescrição</p>
                                <div className="text-sm text-gray-900 leading-relaxed">
                                  {typeof atendimento.prescricao === 'string' ? (
                                    <p className="whitespace-pre-wrap">{atendimento.prescricao}</p>
                                  ) : Array.isArray(atendimento.prescricao) ? (
                                    <ul className="list-disc list-inside space-y-1">
                                      {atendimento.prescricao.map((item: any, idx: number) => (
                                        <li key={idx}>
                                          {typeof item === 'string' ? item : (
                                            <>
                                              {item.medicamento && <strong>{item.medicamento}</strong>}
                                              {item.dosagem && ` - ${item.dosagem}`}
                                              {item.posologia && ` - ${item.posologia}`}
                                              {item.observacoes && ` (${item.observacoes})`}
                                            </>
                                          )}
                                        </li>
                                      ))}
                                    </ul>
                                  ) : (
                                    <pre className="text-xs">{JSON.stringify(atendimento.prescricao, null, 2)}</pre>
                                  )}
                                </div>
                              </div>
                            )}

                            {(() => {
                              // Filtrar apenas exames deste atendimento específico (garantir isolamento)
                              const todosExames = atendimento.solicitacoesExames || atendimento.solicitacoes_exames || []
                              const exames = Array.isArray(todosExames) 
                                ? todosExames.filter((exame: any) => exame.atendimento_id === atendimento.id)
                                : []
                              const temExames = exames.length > 0
                              if (!temExames) return null
                              
                              return (
                                <div className="border-l-3 border-gray-400 bg-white rounded-r p-3">
                                  <p className="text-xs font-semibold text-gray-700 mb-2 uppercase tracking-wide">Exames Solicitados ({exames.length})</p>
                                  <div className="space-y-2">
                                    {exames.map((exame: any, idx: number) => {
                                      const nomeExame = exame.exame?.nome || exame.nome || `Exame ID: ${exame.exame_id || exame.id || idx}`
                                      const codigoExame = exame.exame?.codigo || exame.codigo
                                      const isUrgente = exame.urgente === true || exame.urgente === 1 || exame.urgente === '1'
                                      
                                      return (
                                        <div key={exame.id || `exame-${idx}`} className="flex items-start justify-between p-2 bg-gray-50 rounded border border-gray-200">
                                          <div className="flex-1">
                                            <div className="flex items-center gap-2 flex-wrap">
                                              <span className="text-sm font-medium text-gray-900">{nomeExame}</span>
                                              {codigoExame && (
                                                <span className="text-xs text-gray-500">({codigoExame})</span>
                                              )}
                                              {isUrgente && (
                                                <span className="px-2 py-0.5 bg-red-50 text-red-700 border border-red-200 rounded text-xs font-medium">URGENTE</span>
                                              )}
                                            </div>
                                            {exame.observacoes && (
                                              <p className="text-xs text-gray-600 mt-1">Obs: {exame.observacoes}</p>
                                            )}
                                          </div>
                                          <button
                                            onClick={() => handleVerResultado(exame, undefined, atendimento.id)}
                                            disabled={loadingResultado}
                                            className="ml-3 p-1.5 text-gray-600 hover:bg-gray-200 rounded transition-colors flex-shrink-0"
                                            title="Ver Resultado"
                                          >
                                            <Eye className="w-4 h-4" />
                                          </button>
                                        </div>
                                      )
                                    })}
                                  </div>
                                </div>
                              )
                            })()}

                            {atendimento.conduta && (
                              <div className="border-l-3 border-gray-400 bg-white rounded-r p-3">
                                <p className="text-xs font-semibold text-gray-700 mb-1.5 uppercase tracking-wide">Conduta</p>
                                <p className="text-sm text-gray-900 leading-relaxed whitespace-pre-wrap">{atendimento.conduta}</p>
                              </div>
                            )}

                            {atendimento.procedimentos && (
                              <div className="border-l-3 border-gray-400 bg-white rounded-r p-3">
                                <p className="text-xs font-semibold text-gray-700 mb-2 uppercase tracking-wide">Procedimentos</p>
                                <div className="text-xs text-gray-900">
                                  {typeof atendimento.procedimentos === 'string' ? (
                                    (() => {
                                      try {
                                        const procedimentos = JSON.parse(atendimento.procedimentos)
                                        if (Array.isArray(procedimentos)) {
                                          return (
                                            <div className="space-y-2">
                                              {procedimentos.map((proc: any, idx: number) => (
                                                <div key={proc.id || idx} className="border-l-2 border-gray-300 pl-2">
                                                  <div className="font-medium">{proc.nome || `Procedimento ${idx + 1}`}</div>
                                                  {proc.descricao && (
                                                    <div className="text-gray-700 mt-0.5">{proc.descricao}</div>
                                                  )}
                                                  {proc.data_hora && (
                                                    <div className="text-gray-600 mt-0.5 text-xs">
                                                      Data/Hora: {new Date(proc.data_hora).toLocaleString('pt-BR', {
                                                        day: '2-digit',
                                                        month: '2-digit',
                                                        year: 'numeric',
                                                        hour: '2-digit',
                                                        minute: '2-digit'
                                                      })}
                                                    </div>
                                                  )}
                                                  {proc.profissional && (
                                                    <div className="text-gray-600 mt-0.5 text-xs">
                                                      Profissional: {proc.profissional}
                                                    </div>
                                                  )}
                                                  {proc.observacoes && (
                                                    <div className="text-gray-700 mt-0.5 italic">
                                                      Obs: {proc.observacoes}
                                                    </div>
                                                  )}
                                                </div>
                                              ))}
                                            </div>
                                          )
                                        }
                                        return <p className="whitespace-pre-wrap">{atendimento.procedimentos}</p>
                                      } catch {
                                        return <p className="whitespace-pre-wrap">{atendimento.procedimentos}</p>
                                      }
                                    })()
                                  ) : Array.isArray(atendimento.procedimentos) ? (
                                    <div className="space-y-2">
                                      {atendimento.procedimentos.map((proc: any, idx: number) => (
                                        <div key={proc.id || idx} className="border-l-2 border-gray-300 pl-2">
                                          <div className="font-medium">{proc.nome || `Procedimento ${idx + 1}`}</div>
                                          {proc.descricao && (
                                            <div className="text-gray-700 mt-0.5">{proc.descricao}</div>
                                          )}
                                          {proc.data_hora && (
                                            <div className="text-gray-600 mt-0.5 text-xs">
                                              Data/Hora: {new Date(proc.data_hora).toLocaleString('pt-BR', {
                                                day: '2-digit',
                                                month: '2-digit',
                                                year: 'numeric',
                                                hour: '2-digit',
                                                minute: '2-digit'
                                              })}
                                            </div>
                                          )}
                                          {proc.profissional && (
                                            <div className="text-gray-600 mt-0.5 text-xs">
                                              Profissional: {proc.profissional}
                                            </div>
                                          )}
                                          {proc.observacoes && (
                                            <div className="text-gray-700 mt-0.5 italic">
                                              Obs: {proc.observacoes}
                      </div>
                    )}
                  </div>
                ))}
                                    </div>
                                  ) : (
                                    <p className="whitespace-pre-wrap">{String(atendimento.procedimentos)}</p>
                                  )}
                                </div>
                              </div>
                            )}

                            {atendimento.observacoes && (
                              <div className="bg-gray-50 rounded p-2">
                                <p className="text-xs font-semibold text-gray-700 mb-1">Observações:</p>
                                <p className="text-xs text-gray-700 whitespace-pre-wrap">{atendimento.observacoes}</p>
                              </div>
                            )}
                          </div>
                          )}
                        </div>
                      )
                    }
                  })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Modal de Detalhes da Consulta */}
      {selectedConsulta && consultaCompleta && (
        <ConsultaDetailsModal
          consulta={consultaCompleta}
          onClose={handleCloseConsultaDetails}
          onEdit={() => {}}
          onStatusChange={handleStatusChange}
        />
      )}

      {/* Modal de Ver Resultado */}
      {showVerResultado && solicitacaoResultado && (
        <VerResultadoModal
          solicitacao={solicitacaoResultado}
          onClose={() => {
            setShowVerResultado(false)
            setSolicitacaoResultado(null)
          }}
          onDownload={handleDownloadResultado}
        />
      )}
    </div>
  )
}

