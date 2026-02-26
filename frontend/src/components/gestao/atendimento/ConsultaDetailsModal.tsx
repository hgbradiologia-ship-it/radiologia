'use client'

import React, { useState, useEffect } from 'react'
import { 
  X, Edit, Calendar, Clock, User, Stethoscope, FileText, CheckCircle, XCircle, History, 
  ChevronDown, ChevronUp, Download, Pill, FileCheck, ClipboardList, Receipt, Building2, 
  Video, Globe, MapPin, Phone, Mail, ArrowRightLeft, FlaskConical, Activity, Heart, 
  Thermometer, Scale, Ruler, Eye, FileSearch, AlertCircle, AlertTriangle, Brain, Users, Briefcase, Ban, CreditCard
} from 'lucide-react'
import { API_URL } from '@/config/api'
import { formatDate } from '@/utils'
import { useAuth } from '@/hooks/useAuth'
import PrescricaoForm from './PrescricaoForm'
import VideoconferenciaModal from './VideoconferenciaModal'
import TransferirVagaModal from './TransferirVagaModal'
import VerResultadoModal from '@/components/gestao/laboratorio/VerResultadoModal'
import { toast } from '@/components/ui/Toast'

interface ConsultaDetailsModalProps {
  consulta: any
  onClose: () => void
  onEdit: () => void
  onStatusChange: (status: string) => void
  onUpdate?: () => void // Callback opcional para atualizar dados externos
}

export default function ConsultaDetailsModal({ consulta, onClose, onEdit, onStatusChange, onUpdate }: ConsultaDetailsModalProps) {
  const { token, user } = useAuth()
  const [historicoConsultas, setHistoricoConsultas] = useState<any[]>([])
  const [loadingHistorico, setLoadingHistorico] = useState(false)
  const [showHistorico, setShowHistorico] = useState(false)
  const [historicoDetalhes, setHistoricoDetalhes] = useState<any | null>(null)
  const [showHistoricoDetalhes, setShowHistoricoDetalhes] = useState(false)
  const [secoesExpandidas, setSecoesExpandidas] = useState<Set<string>>(new Set(['basicas']))
  const [showAtestadoModal, setShowAtestadoModal] = useState(false)
  const [showPrescricao, setShowPrescricao] = useState(false)
  const [showVideoconferencia, setShowVideoconferencia] = useState(false)
  const [videoconferenciaData, setVideoconferenciaData] = useState<{ salaId: string; nomeUsuario: string; consultaId: number } | null>(null)
  const [showTransferirVaga, setShowTransferirVaga] = useState(false)
  const [expandedSections, setExpandedSections] = useState<Set<string>>(() => {
    const defaultSections = new Set(['basico', 'paciente', 'medico'])
    return defaultSections
  })
  const [showVerResultado, setShowVerResultado] = useState(false)
  const [solicitacaoResultado, setSolicitacaoResultado] = useState<any>(null)

  const [atestadoData, setAtestadoData] = useState({
    tipo_atestado: 'saude',
    dias_afastamento: '',
    cid: '',
    observacoes: '',
  })

  const getStatusBadge = (status: string) => {
    const statusMap: Record<string, { bg: string; text: string; border: string }> = {
      agendada: { bg: 'bg-gray-100', text: 'text-gray-700', border: 'border-gray-300' },
      confirmada: { bg: 'bg-gray-100', text: 'text-gray-700', border: 'border-gray-300' },
      realizada: { bg: 'bg-gray-100', text: 'text-gray-700', border: 'border-gray-300' },
      cancelada: { bg: 'bg-gray-100', text: 'text-gray-700', border: 'border-gray-300' },
    }
    const style = statusMap[status] || { bg: 'bg-gray-100', text: 'text-gray-700', border: 'border-gray-300' }
    const statusLabel = status.charAt(0).toUpperCase() + status.slice(1)

    return (
      <span className={`px-3 py-1.5 rounded-md text-xs font-semibold border ${style.bg} ${style.text} ${style.border}`}>
        {statusLabel}
      </span>
    )
  }

  const toggleSection = (section: string) => {
    const newExpanded = new Set(expandedSections)
    if (newExpanded.has(section)) {
      newExpanded.delete(section)
    } else {
      newExpanded.add(section)
    }
    setExpandedSections(newExpanded)
  }

  const handleVerResultado = async (exame: any) => {
    try {
      const apiUrl = API_URL || 'http://localhost:8001/api'
      
      // Buscar exames da consulta específica
      let url = `${apiUrl}/laboratorio?consulta_id=${consulta.id}`
      if (exame.exame_id || exame.id) {
        url += `&exame_id=${exame.exame_id || exame.id}`
      }

      // Tentar primeiro rota não-admin, depois admin
      let response = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` },
      })
      
      if (response.status === 403) {
        url = url.replace('/laboratorio', '/admin/laboratorio')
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
            s.consulta_id === consulta.id
          )
          
          if (solicitacao) {
            setSolicitacaoResultado(solicitacao)
            setShowVerResultado(true)
          } else {
            toast.error('Resultado ainda não disponível para este exame.')
          }
        } else {
          // Se não tem exame_id, mostrar o primeiro resultado disponível
          const resultadoDisponivel = solicitacoes.find((s: any) => 
            (s.resultado || s.arquivo_resultado) &&
            s.consulta_id === consulta.id
          )
          
          if (resultadoDisponivel) {
            setSolicitacaoResultado(resultadoDisponivel)
            setShowVerResultado(true)
          } else if (solicitacoes.length > 0) {
            setSolicitacaoResultado(solicitacoes[0])
            setShowVerResultado(true)
          } else {
            toast.error('Nenhum resultado disponível para esta consulta.')
          }
        }
      }
    } catch (error) {
      console.error('Erro ao buscar resultado:', error)
      toast.error('Erro ao buscar resultado do exame.')
    }
  }

  const handleIniciarConsultaOnline = async (consultaId: number) => {
    try {
      const response = await fetch(`${API_URL}/consultas/${consultaId}/iniciar-online`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
      })

      if (response.ok) {
        const data = await response.json()
        toast.success('Consulta online iniciada!')
        
        // Abrir modal de videoconferência
        setVideoconferenciaData({
          salaId: data.sala_id || '',
          nomeUsuario: consulta?.medico?.nome || 'Médico',
          consultaId: consultaId
        })
        setShowVideoconferencia(true)
        // Chamar callback de atualização se disponível
        if (onUpdate) {
          onUpdate()
        }
      } else {
        const errorData = await response.json()
        toast.error(errorData.message || 'Erro ao iniciar consulta online')
      }
    } catch (error) {
      toast.error('Erro ao iniciar consulta online')
    }
  }

  useEffect(() => {
    const fetchHistoricoConsultas = async () => {
      if (!consulta?.paciente_id || !token) return
      
      try {
        setLoadingHistorico(true)
        // Buscar histórico completo (consultas, atendimentos e banco de urgência)
        const response = await fetch(
          `${API_URL}/consultas/paciente/${consulta.paciente_id}/historico-completo`,
          {
            headers: { Authorization: `Bearer ${token}` },
          }
        )

        if (response.ok) {
          const data = await response.json()
          const historicoCompleto = data.data || []
          
          // Mostrar sempre o histórico completo (apenas excluir a consulta atual para evitar duplicação)
          const consultaId = consulta.id
          
          const historicoFiltrado = historicoCompleto.filter((item: any) => {
            // Se for a mesma consulta, excluir para evitar duplicação
            if (item.tipo === 'consulta' && item.id === consultaId) {
              return false
            }
            return true
          })
          
          setHistoricoConsultas(historicoFiltrado)
        }
      } catch (error) {
        console.error('Erro ao buscar histórico de consultas:', error)
      } finally {
        setLoadingHistorico(false)
      }
    }

    fetchHistoricoConsultas()
  }, [consulta?.paciente_id, consulta?.status, consulta?.id, consulta?.data_consulta, token])

  return (
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/70 backdrop-blur-sm" 
      onClick={onClose}
    >
      <div 
        className="bg-white rounded-2xl shadow-2xl max-w-6xl w-full max-h-[95vh] overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Profissional */}
        <div className="bg-gradient-to-r from-gray-50 to-white px-6 py-5 flex justify-between items-start border-b border-gray-200">
          <div className="flex-1">
            <div className="flex items-center gap-3 mb-2">
              <div className="w-12 h-12 bg-gradient-to-br from-gray-700 to-gray-900 rounded-full flex items-center justify-center">
                <Calendar className="w-6 h-6 text-white" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-gray-900">Detalhes da Consulta</h2>
                <p className="text-sm text-gray-600 mt-0.5">{consulta.tipo_consulta || 'Consulta Geral'}</p>
              </div>
            </div>
            <div className="flex items-center gap-3 mt-3">
              {getStatusBadge(consulta.status)}
              {consulta.consulta_online && (
                <span className="px-2.5 py-1 bg-gray-100 text-gray-700 rounded-md text-xs font-medium flex items-center gap-1.5">
                  <Video className="w-3.5 h-3.5" />
                  Vídeo
                </span>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2">
            {consulta.status !== 'realizada' && consulta.status !== 'cancelada' && (
              <>
                <button
                  onClick={onEdit}
                  className="px-4 py-2 bg-gray-900 text-white rounded-lg text-sm font-medium flex items-center gap-2 hover:bg-gray-800 transition-all"
                >
                  <Edit className="w-4 h-4" />
                  Editar
                </button>
                {user?.role !== 'medico' && (
                  <button
                    onClick={() => setShowTransferirVaga(true)}
                    className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg text-sm font-medium flex items-center gap-2 hover:bg-gray-200 transition-all"
                    title="Transferir Vaga"
                  >
                    <ArrowRightLeft className="w-4 h-4" />
                    Transferir
                  </button>
                )}
              </>
            )}
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg p-2 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Content - Scrollable */}
        <div className="overflow-y-auto flex-1 bg-gray-50">
          <div className="p-6 space-y-5">
          {/* Ações Rápidas - Barra Superior */}
          <div className="bg-white rounded-xl p-4 border border-gray-200 shadow-sm">
            <div className="flex items-center justify-between flex-wrap gap-3">
              <div className="flex items-center gap-2">
                {/* Botão de Iniciar Vídeo - Na seção de Status */}
                {consulta.consulta_online && (consulta.status === 'agendada' || consulta.status === 'confirmada') && !consulta.sala_videoconferencia && (
                  <button
                    onClick={() => handleIniciarConsultaOnline(consulta.id)}
                    className="px-3 py-1.5 bg-gray-900 text-white rounded-lg hover:bg-gray-800 text-sm font-medium flex items-center gap-1.5 transition-colors"
                  >
                    <Video className="w-4 h-4" />
                    Iniciar Vídeo
                  </button>
                )}
                {/* Botão de Acessar Vídeo - Na seção de Status */}
                {consulta.sala_videoconferencia && consulta.consulta_online && consulta.status !== 'realizada' && consulta.status !== 'cancelada' && (
                  <button
                    onClick={() => {
                      setVideoconferenciaData({
                        salaId: consulta.sala_videoconferencia || '',
                        nomeUsuario: consulta.medico?.nome || 'Médico',
                        consultaId: consulta.id
                      })
                      setShowVideoconferencia(true)
                    }}
                    className="px-3 py-1.5 bg-gray-900 text-white rounded-lg hover:bg-gray-800 text-sm font-medium flex items-center gap-1.5 transition-colors"
                  >
                    <Video className="w-4 h-4" />
                    Acessar Vídeo
                  </button>
                )}
                {/* Botões de Status - Apenas atendentes podem confirmar/cancelar */}
              {consulta.status !== 'realizada' && consulta.status !== 'cancelada' && (
                  <>
                    {/* Apenas atendentes podem confirmar consultas agendadas */}
                    {consulta.status === 'agendada' && user?.role === 'atendente' && (
                    <button
                      onClick={() => onStatusChange('confirmada')}
                        className="px-3 py-1.5 bg-gray-900 text-white rounded-lg hover:bg-gray-800 text-sm font-medium flex items-center gap-1.5 transition-colors"
                    >
                      <CheckCircle className="w-4 h-4" />
                      Confirmar
                    </button>
                  )}
                    {/* Médicos e outros podem marcar como realizada */}
                  {consulta.status === 'confirmada' && (
                    <button
                      onClick={() => {
                        onStatusChange('realizada')
                      }}
                        className="px-4 py-2 bg-gray-900 text-white rounded-lg hover:bg-gray-800 text-sm font-medium flex items-center gap-2 transition-colors"
                      style={{ minWidth: '180px' }}
                    >
                      <CheckCircle className="w-5 h-5" />
                      Marcar como Realizada
                    </button>
                  )}
                    {/* Apenas atendentes podem cancelar */}
                    {(consulta.status === 'agendada' || consulta.status === 'confirmada') && user?.role === 'atendente' && (
                    <button
                      onClick={() => onStatusChange('cancelada')}
                        className="px-3 py-1.5 bg-gray-700 text-white rounded-lg hover:bg-gray-600 text-sm font-medium flex items-center gap-1.5 transition-colors"
                    >
                      <XCircle className="w-4 h-4" />
                      Cancelar
                    </button>
                    )}
                  </>
                  )}
                </div>
            </div>
          </div>

          {/* Informações Principais - Tudo Inline */}
          <div className="bg-white rounded-lg border border-gray-200 p-3">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
              {/* Data e Horário */}
              <div className="flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-gray-500" />
                <span className="text-gray-600">Data: </span>
                <span className="font-semibold text-gray-900">{formatDate(consulta.data_consulta, 'dd/MM/yyyy')}</span>
              </div>
              {consulta.hora_consulta && (
                <>
                  <span className="text-gray-300">|</span>
                  <div className="flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-gray-500" />
                    <span className="text-gray-600">Horário: </span>
                    <span className="font-semibold text-gray-900">{consulta.hora_consulta}</span>
                  </div>
                </>
              )}
              {consulta.sala && (
                <>
                  <span className="text-gray-300">|</span>
                  <div className="flex items-center gap-1.5">
                    <Building2 className="w-3.5 h-3.5 text-gray-500" />
                    <span className="text-gray-600">Sala: </span>
                    <span className="font-semibold text-gray-900">{consulta.sala.numero || consulta.sala.nome || 'N/A'}</span>
                  </div>
                </>
              )}
              
              {/* Separador */}
              {consulta.paciente && (
                <>
                  <span className="text-gray-300">|</span>
                  <div className="flex items-center gap-1.5">
                    <User className="w-3.5 h-3.5 text-gray-500" />
                    <span className="text-gray-600">Paciente: </span>
                    <span className="font-semibold text-gray-900">{consulta.paciente.nome}</span>
                    <span className="text-gray-500">({consulta.paciente.nif})</span>
                  </div>
                </>
              )}

              {/* Separador */}
              {consulta.medico && (
                <>
                  <span className="text-gray-300">|</span>
                  <div className="flex items-center gap-1.5">
                    <Stethoscope className="w-3.5 h-3.5 text-gray-500" />
                    <span className="text-gray-600">Médico: </span>
                    <span className="font-semibold text-gray-900">{consulta.medico.nome}</span>
                    {consulta.medico.especialidade && (
                      <span className="text-gray-500">({consulta.medico.especialidade})</span>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Hospital e Origem - Inline */}
          {(consulta.hospital || consulta.hospitalDestino || consulta.origem) && (
            <div className="bg-white rounded-lg border border-gray-200 p-3">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
                <MapPin className="w-3 h-3 text-gray-500 flex-shrink-0" />
                {consulta.hospital && consulta.hospital.nome !== 'Portal' && (
                  <div className="flex items-center gap-1">
                    <span className="text-gray-600">Hospital: </span>
                    <span className="font-medium text-gray-900">{consulta.hospital.nome}</span>
                  </div>
                )}
                {consulta.hospitalDestino && (
                  <div className="flex items-center gap-1">
                    <span className="text-gray-600">Destino: </span>
                    <span className="font-medium text-gray-900">{consulta.hospitalDestino.nome}</span>
                  </div>
                )}
                {consulta.origem && (
                  <div className="flex items-center gap-1">
                    <span className="text-gray-600">Origem: </span>
                    <span className="font-medium text-gray-900">{consulta.origem}</span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Seção de RUPE - Informações de Pagamento - Compacta */}
          {(consulta.rupe_gerado || consulta.numero_rupe) && (
            <div className="bg-white rounded-lg border border-gray-200 p-3">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
                <CreditCard className="w-3.5 h-3.5 text-green-600 flex-shrink-0" />
                <span className="text-gray-600 mr-1">RUPE:</span>
                
                {consulta.numero_rupe && (
                  <div className="flex items-center gap-1">
                    <span className="text-gray-600">Nº: </span>
                    <span className="font-semibold text-gray-900">{consulta.numero_rupe}</span>
                  </div>
                )}
                
                {consulta.numero_dc && (
                  <>
                    <span className="text-gray-300">|</span>
                    <div className="flex items-center gap-1">
                      <span className="text-gray-600">DC: </span>
                      <span className="font-semibold text-gray-900">{consulta.numero_dc}</span>
                    </div>
                  </>
                )}
                
                {consulta.valor_rupe && (
                  <>
                    <span className="text-gray-300">|</span>
                    <div className="flex items-center gap-1">
                      <span className="text-gray-600">Valor: </span>
                      <span className="font-semibold text-green-600">{Number(consulta.valor_rupe).toLocaleString('pt-AO', { style: 'currency', currency: 'AOA' })}</span>
                    </div>
                  </>
                )}
                
                {consulta.estado_rupe && (
                  <>
                    <span className="text-gray-300">|</span>
                    <span className={`px-2 py-0.5 rounded text-xs font-semibold ${
                      consulta.estado_rupe === 'P' ? 'bg-green-100 text-green-700 border border-green-300' :
                      consulta.estado_rupe === 'E' ? 'bg-yellow-100 text-yellow-700 border border-yellow-300' :
                      consulta.estado_rupe === 'C' ? 'bg-red-100 text-red-700 border border-red-300' :
                      'bg-gray-100 text-gray-700 border border-gray-300'
                    }`}>
                      {consulta.estado_rupe_descricao || 
                        (consulta.estado_rupe === 'P' ? 'PAGA' :
                         consulta.estado_rupe === 'E' ? 'EMITIDA' :
                         consulta.estado_rupe === 'C' ? 'CANCELADA' :
                         consulta.estado_rupe === 'A' ? 'ANULADA' : consulta.estado_rupe)}
                    </span>
                  </>
                )}
                
                {consulta.data_vencimento_rupe && (
                  <>
                    <span className="text-gray-300">|</span>
                    <div className="flex items-center gap-1">
                      <Calendar className="w-3 h-3 text-gray-500" />
                      <span className="text-gray-600">Venc: </span>
                      <span className="font-medium text-gray-900">{formatDate(consulta.data_vencimento_rupe, 'dd/MM/yyyy')}</span>
                    </div>
                  </>
                )}
              </div>
            </div>
          )}

          {/* Seção de Anamnese - Colapsável */}
          {(consulta.queixa_principal || consulta.historia_doenca_atual || consulta.historia_patologica_pregressa || consulta.historia_familiar || consulta.historia_social || consulta.exame_fisico) && (
            <div className="bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden">
              <button
                onClick={() => toggleSection('anamnese')}
                className="w-full bg-gray-50 px-5 py-4 flex items-center justify-between hover:bg-gray-100 transition-colors border-b border-gray-200"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-gray-100 rounded-lg flex items-center justify-center">
                    <FileText className="w-5 h-5 text-gray-600" />
                  </div>
                  <h3 className="text-base font-bold text-gray-900">Anamnese e Exame Físico</h3>
                </div>
                {expandedSections.has('anamnese') ? (
                  <ChevronUp className="w-5 h-5 text-gray-600" />
                ) : (
                  <ChevronDown className="w-5 h-5 text-gray-600" />
                )}
              </button>
              
              {expandedSections.has('anamnese') && (
                <div className="p-5 space-y-3 bg-gray-50/50">
                  {consulta.queixa_principal && (
                    <div className="border-l-3 border-gray-400 bg-white rounded-r p-3">
                      <div className="flex items-center gap-2 mb-1.5">
                        <AlertCircle className="w-4 h-4 text-gray-600" />
                        <p className="text-xs font-semibold text-gray-700 uppercase tracking-wide">Queixa Principal</p>
                      </div>
                      <p className="text-sm text-gray-900 leading-relaxed whitespace-pre-wrap">{consulta.queixa_principal}</p>
                    </div>
                  )}
                  
                  {consulta.historia_doenca_atual && (
                    <div className="border-l-3 border-gray-400 bg-white rounded-r p-3">
                      <div className="flex items-center gap-2 mb-1.5">
                        <Clock className="w-4 h-4 text-gray-600" />
                        <p className="text-xs font-semibold text-gray-700 uppercase tracking-wide">História da Doença Atual</p>
                      </div>
                      <p className="text-sm text-gray-900 leading-relaxed whitespace-pre-wrap">{consulta.historia_doenca_atual}</p>
                    </div>
                  )}
                  
                  {consulta.historia_patologica_pregressa && (
                    <div className="border-l-3 border-gray-400 bg-white rounded-r p-3">
                      <div className="flex items-center gap-2 mb-1.5">
                        <History className="w-4 h-4 text-gray-600" />
                        <p className="text-xs font-semibold text-gray-700 uppercase tracking-wide">História Patológica Pregressa</p>
                      </div>
                      <p className="text-sm text-gray-900 leading-relaxed whitespace-pre-wrap">{consulta.historia_patologica_pregressa}</p>
                    </div>
                  )}
                  
                  {consulta.historia_familiar && (
                    <div className="border-l-3 border-gray-400 bg-white rounded-r p-3">
                      <div className="flex items-center gap-2 mb-1.5">
                        <Users className="w-4 h-4 text-gray-600" />
                        <p className="text-xs font-semibold text-gray-700 uppercase tracking-wide">História Familiar</p>
                      </div>
                      <p className="text-sm text-gray-900 leading-relaxed whitespace-pre-wrap">{consulta.historia_familiar}</p>
                    </div>
                  )}
                  
                  {consulta.historia_social && (
                    <div className="border-l-3 border-gray-400 bg-white rounded-r p-3">
                      <div className="flex items-center gap-2 mb-1.5">
                        <Briefcase className="w-4 h-4 text-gray-600" />
                        <p className="text-xs font-semibold text-gray-700 uppercase tracking-wide">História Social</p>
                      </div>
                      <p className="text-sm text-gray-900 leading-relaxed whitespace-pre-wrap">{consulta.historia_social}</p>
                    </div>
                  )}
                  
                  {consulta.exame_fisico && (
                    <div className="border-l-3 border-gray-400 bg-white rounded-r p-3">
                      <div className="flex items-center gap-2 mb-1.5">
                        <Eye className="w-4 h-4 text-gray-600" />
                        <p className="text-xs font-semibold text-gray-700 uppercase tracking-wide">Exame Físico</p>
                      </div>
                      <p className="text-sm text-gray-900 leading-relaxed whitespace-pre-wrap">{consulta.exame_fisico}</p>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Sinais Vitais - Compacto */}
          {(consulta.pressao_arterial || consulta.frequencia_cardiaca || consulta.frequencia_respiratoria || consulta.temperatura || consulta.peso || consulta.altura) && (
            <div className="bg-white rounded-lg border border-gray-200 p-3">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
                <Activity className="w-3.5 h-3.5 text-gray-500 flex-shrink-0" />
                <span className="text-gray-600 mr-1">Sinais Vitais:</span>
                
                {consulta.pressao_arterial && (
                  <div className="flex items-center gap-1">
                    <Heart className="w-3 h-3 text-gray-500" />
                    <span className="text-gray-600">PA: </span>
                    <span className="font-semibold text-gray-900">{consulta.pressao_arterial}</span>
                  </div>
                )}
                {consulta.frequencia_cardiaca && (
                  <>
                    <span className="text-gray-300">|</span>
                    <div className="flex items-center gap-1">
                      <Heart className="w-3 h-3 text-gray-500" />
                      <span className="text-gray-600">FC: </span>
                      <span className="font-semibold text-gray-900">{consulta.frequencia_cardiaca} bpm</span>
                    </div>
                  </>
                )}
                {consulta.frequencia_respiratoria && (
                  <>
                    <span className="text-gray-300">|</span>
                    <div className="flex items-center gap-1">
                      <Activity className="w-3 h-3 text-gray-500" />
                      <span className="text-gray-600">FR: </span>
                      <span className="font-semibold text-gray-900">{consulta.frequencia_respiratoria} rpm</span>
                    </div>
                  </>
                )}
                {consulta.temperatura && (
                  <>
                    <span className="text-gray-300">|</span>
                    <div className="flex items-center gap-1">
                      <Thermometer className="w-3 h-3 text-gray-500" />
                      <span className="text-gray-600">Temp: </span>
                      <span className="font-semibold text-gray-900">{consulta.temperatura} °C</span>
                    </div>
                  </>
                )}
                {consulta.peso && (
                  <>
                    <span className="text-gray-300">|</span>
                    <div className="flex items-center gap-1">
                      <Scale className="w-3 h-3 text-gray-500" />
                      <span className="text-gray-600">Peso: </span>
                      <span className="font-semibold text-gray-900">{consulta.peso} kg</span>
                    </div>
                  </>
                )}
                {consulta.altura && (
                  <>
                    <span className="text-gray-300">|</span>
                    <div className="flex items-center gap-1">
                      <Ruler className="w-3 h-3 text-gray-500" />
                      <span className="text-gray-600">Altura: </span>
                      <span className="font-semibold text-gray-900">{consulta.altura} cm</span>
                    </div>
                  </>
                )}
              </div>
            </div>
          )}

          {/* Diagnóstico e Conduta */}
          {(consulta.diagnostico || consulta.conduta || consulta.exames_complementares || consulta.observacoes || (consulta.solicitacoesExames && consulta.solicitacoesExames.length > 0)) && (
            <div className="bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden">
              <button
                onClick={() => toggleSection('diagnostico')}
                className="w-full bg-gray-50 px-5 py-4 flex items-center justify-between hover:bg-gray-100 transition-colors border-b border-gray-200"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-gray-100 rounded-lg flex items-center justify-center">
                    <Brain className="w-5 h-5 text-gray-600" />
                  </div>
                  <h3 className="text-base font-bold text-gray-900">Diagnóstico e Conduta</h3>
                </div>
                {expandedSections.has('diagnostico') ? (
                  <ChevronUp className="w-5 h-5 text-gray-600" />
                ) : (
                  <ChevronDown className="w-5 h-5 text-gray-600" />
                )}
              </button>
              
              {expandedSections.has('diagnostico') && (
                <div className="p-5 space-y-3 bg-gray-50/50">
                  {consulta.diagnostico && (
                    <div className="border-l-3 border-gray-400 bg-white rounded-r p-3">
                      <div className="flex items-center gap-2 mb-1.5">
                        <FileSearch className="w-4 h-4 text-gray-600" />
                        <p className="text-xs font-semibold text-gray-700 uppercase tracking-wide">Diagnóstico</p>
                      </div>
                      <p className="text-sm text-gray-900 leading-relaxed whitespace-pre-wrap">{consulta.diagnostico}</p>
                    </div>
                  )}
                  
                  {consulta.conduta && (
                    <div className="border-l-3 border-gray-400 bg-white rounded-r p-3">
                      <div className="flex items-center gap-2 mb-1.5">
                        <Stethoscope className="w-4 h-4 text-gray-600" />
                        <p className="text-xs font-semibold text-gray-700 uppercase tracking-wide">Conduta</p>
                      </div>
                      <p className="text-sm text-gray-900 leading-relaxed whitespace-pre-wrap">{consulta.conduta}</p>
                    </div>
                  )}
                  
                  {consulta.exames_complementares && (
                    <div className="border-l-3 border-gray-400 bg-white rounded-r p-3">
                      <div className="flex items-center gap-2 mb-1.5">
                        <FlaskConical className="w-4 h-4 text-gray-600" />
                        <p className="text-xs font-semibold text-gray-700 uppercase tracking-wide">Exames Complementares</p>
                      </div>
                      <p className="text-sm text-gray-900 leading-relaxed whitespace-pre-wrap">{consulta.exames_complementares}</p>
                    </div>
                  )}
                  
                  {/* Exames Solicitados - Cada consulta com seus próprios exames */}
                  {(() => {
                    // Filtrar apenas exames desta consulta específica (garantir isolamento)
                    const examesFiltrados = (consulta.solicitacoesExames || []).filter(
                      (exame: any) => exame.consulta_id === consulta.id
                    )
                    
                    if (examesFiltrados.length === 0) return null
                    
                    return (
                      <div className="border-l-3 border-gray-400 bg-white rounded-r p-3">
                        <div className="flex items-center gap-2 mb-2">
                          <FlaskConical className="w-4 h-4 text-gray-600" />
                          <p className="text-xs font-semibold text-gray-700 uppercase tracking-wide">Exames Solicitados ({examesFiltrados.length})</p>
                        </div>
                        <div className="space-y-2">
                          {examesFiltrados.map((exame: any, idx: number) => {
                          const nomeExame = exame.exame?.nome || exame.nome || `Exame ID: ${exame.exame_id || exame.id || idx}`
                          const codigoExame = exame.exame?.codigo || exame.codigo
                          const isUrgente = exame.urgente === true || exame.urgente === 1 || exame.urgente === '1'
                          
                          return (
                            <div key={exame.id || `exame-${idx}`} className="bg-gray-50 rounded border border-gray-200 p-2">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-sm font-medium text-gray-900">{nomeExame}</span>
                                {codigoExame && (
                                  <span className="text-xs text-gray-500 bg-gray-100 px-2 py-0.5 rounded">({codigoExame})</span>
                                )}
                                {isUrgente && (
                                  <span className="px-2 py-0.5 bg-red-50 text-red-700 border border-red-200 rounded text-xs font-medium">URGENTE</span>
                                )}
                                <button
                                  onClick={() => handleVerResultado(exame)}
                                  className="ml-auto p-1.5 text-gray-600 hover:bg-gray-200 rounded transition-colors flex items-center gap-1"
                                  title="Ver Resultado"
                                >
                                  <Eye className="w-4 h-4" />
                                  <span className="text-xs">Ver Resultado</span>
                                </button>
                              </div>
                              {exame.observacoes && (
                                <p className="text-xs text-gray-600 mt-1.5 pl-1">{exame.observacoes}</p>
                              )}
                            </div>
                          )
                          })}
                        </div>
                      </div>
                    )
                  })()}
                  
                  {consulta.observacoes && (
                    <div className="border-l-3 border-gray-400 bg-white rounded-r p-3">
                      <div className="flex items-center gap-2 mb-1.5">
                        <FileText className="w-4 h-4 text-gray-600" />
                        <p className="text-xs font-semibold text-gray-700 uppercase tracking-wide">Observações</p>
                      </div>
                      <p className="text-sm text-gray-900 leading-relaxed whitespace-pre-wrap">{consulta.observacoes}</p>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Documentos - Botões Compactos Inline */}
          <div className="bg-white rounded-lg border border-gray-200 p-3">
            <div className="flex flex-wrap items-center gap-2">
              <FileText className="w-3.5 h-3.5 text-gray-500 flex-shrink-0" />
              <span className="text-xs text-gray-600 mr-1">Documentos:</span>
                <button
                  onClick={async () => {
                    try {
                      const apiUrl = API_URL || 'http://localhost:8001/api'
                      const url = `${apiUrl}/consultas/${consulta.id}/recibo/autenticado`
                      const response = await fetch(url, {
                        method: 'GET',
                        headers: { 'Authorization': `Bearer ${token}` },
                      })
                      if (response.ok) {
                        const blob = await response.blob()
                        const blobUrl = window.URL.createObjectURL(blob)
                        window.open(blobUrl, '_blank')
                        setTimeout(() => window.URL.revokeObjectURL(blobUrl), 100)
                      }
                    } catch (error) {
                      console.error('Erro ao gerar recibo:', error)
                    }
                  }}
                  className="px-2.5 py-1.5 bg-gray-50 hover:bg-gray-100 border border-gray-200 rounded text-xs font-medium text-gray-700 flex items-center gap-1.5 transition-colors"
                  title="Recibo de Marcação"
                >
                  <Receipt className="w-3 h-3" />
                  Recibo
                </button>
              
                {consulta.prescricao ? (
                  <button
                    onClick={async () => {
                      try {
                        const apiUrl = API_URL || 'http://localhost:8001/api'
                        const url = `${apiUrl}/consultas/${consulta.id}/prescricao/autenticado`
                        const response = await fetch(url, {
                          method: 'GET',
                          headers: { 'Authorization': `Bearer ${token}` },
                        })
                        if (response.ok) {
                          const blob = await response.blob()
                          const blobUrl = window.URL.createObjectURL(blob)
                          window.open(blobUrl, '_blank')
                          setTimeout(() => window.URL.revokeObjectURL(blobUrl), 100)
                        }
                      } catch (error) {
                        console.error('Erro ao gerar prescrição:', error)
                      }
                    }}
                    className="px-2.5 py-1.5 bg-gray-50 hover:bg-gray-100 border border-gray-200 rounded text-xs font-medium text-gray-700 flex items-center gap-1.5 transition-colors"
                    title="Visualizar Prescrição PDF"
                  >
                    <Pill className="w-3 h-3" />
                    Prescrição
                  </button>
                ) : (user?.role === 'medico' || user?.role === 'admin' || user?.role === 'admin_master') && consulta.status === 'confirmada' ? (
                  <button
                    onClick={() => setShowPrescricao(true)}
                    className="px-2.5 py-1.5 bg-gray-50 hover:bg-gray-100 border border-gray-200 rounded text-xs font-medium text-gray-700 flex items-center gap-1.5 transition-colors"
                    title="Emitir Prescrição Médica"
                  >
                    <Pill className="w-3 h-3" />
                    Emitir Prescrição
                  </button>
                ) : null}
                
                {consulta.status !== 'cancelada' && (
                  <button
                    onClick={() => setShowAtestadoModal(true)}
                    className="px-2.5 py-1.5 bg-gray-50 hover:bg-gray-100 border border-gray-200 rounded text-xs font-medium text-gray-700 flex items-center gap-1.5 transition-colors"
                    title="Atestado Médico"
                  >
                    <FileCheck className="w-3 h-3" />
                    Atestado
                  </button>
                )}
              
              {/* Gerar PDF da Consulta - Apenas para consultas realizadas */}
              {consulta.status === 'realizada' ? (
                <button
                  onClick={async () => {
                    try {
                      const apiUrl = API_URL || 'http://localhost:8001/api'
                      const url = `${apiUrl}/consultas/${consulta.id}/relatorio`
                      const response = await fetch(url, {
                        method: 'GET',
                        headers: { 'Authorization': `Bearer ${token}` },
                      })
                      if (response.ok) {
                        const blob = await response.blob()
                        const blobUrl = window.URL.createObjectURL(blob)
                        window.open(blobUrl, '_blank')
                        setTimeout(() => window.URL.revokeObjectURL(blobUrl), 100)
                        toast.success('PDF da consulta gerado!')
                      } else {
                        const errorData = await response.json().catch(() => ({ message: 'Erro ao gerar PDF da consulta' }))
                        toast.error(errorData.message || 'Erro ao gerar PDF da consulta')
                      }
                    } catch (error) {
                      console.error('Erro ao gerar PDF da consulta:', error)
                      toast.error('Erro ao gerar PDF da consulta')
                    }
                  }}
                  className="px-2.5 py-1.5 bg-purple-50 hover:bg-purple-100 border border-purple-200 rounded text-xs font-medium text-purple-700 flex items-center gap-1.5 transition-colors"
                  title="Gerar PDF Completo da Consulta"
                >
                  <FileText className="w-3 h-3" />
                  PDF Consulta
                </button>
              ) : (
                <button
                  onClick={() => toast.info('PDF disponível apenas para consultas realizadas')}
                  className="px-2.5 py-1.5 bg-gray-50 hover:bg-gray-100 border border-gray-200 rounded text-xs font-medium text-gray-400 flex items-center gap-1.5 transition-colors cursor-not-allowed"
                  title="PDF disponível apenas para consultas realizadas"
                  disabled
                >
                  <ClipboardList className="w-3 h-3" />
                  Relatório
                </button>
              )}
              
              <button
                onClick={async () => {
                  try {
                    const apiUrl = API_URL || 'http://localhost:8001/api'
                    const url = `${apiUrl}/consultas/${consulta.id}/comprovante`
                    const response = await fetch(url, {
                      method: 'GET',
                      headers: { 'Authorization': `Bearer ${token}` },
                    })
                    if (response.ok) {
                      const blob = await response.blob()
                      const blobUrl = window.URL.createObjectURL(blob)
                      window.open(blobUrl, '_blank')
                      setTimeout(() => window.URL.revokeObjectURL(blobUrl), 100)
                    }
                  } catch (error) {
                    console.error('Erro ao gerar comprovante:', error)
                  }
                }}
                className="px-2.5 py-1.5 bg-gray-50 hover:bg-gray-100 border border-gray-200 rounded text-xs font-medium text-gray-700 flex items-center gap-1.5 transition-colors"
                title="Comprovante de Atendimento"
              >
                <Receipt className="w-3 h-3" />
                Comprovante
              </button>
              
              {consulta.status === 'realizada' && (
                <button
                  onClick={async () => {
                    try {
                      const apiUrl = API_URL || 'http://localhost:8001/api'
                      const url = `${apiUrl}/consultas/${consulta.id}/requisicao-exames/autenticado`
                      const response = await fetch(url, {
                        method: 'GET',
                        headers: { 'Authorization': `Bearer ${token}` },
                      })
                      if (response.ok) {
                        const blob = await response.blob()
                        const blobUrl = window.URL.createObjectURL(blob)
                        window.open(blobUrl, '_blank')
                        setTimeout(() => window.URL.revokeObjectURL(blobUrl), 100)
                      } else {
                        const errorData = await response.json().catch(() => ({ message: 'Erro ao gerar requisição' }))
                        toast.error(errorData.message || 'Nenhum exame foi solicitado nesta consulta')
                      }
                    } catch (error) {
                      console.error('Erro ao gerar requisição de exames:', error)
                      toast.error('Erro ao gerar requisição de exames')
                    }
                  }}
                  className="px-2.5 py-1.5 bg-gray-50 hover:bg-gray-100 border border-gray-200 rounded text-xs font-medium text-gray-700 flex items-center gap-1.5 transition-colors"
                  title="Requisição de Exames"
                >
                  <FlaskConical className="w-3 h-3" />
                  Requisição Exames
                </button>
              )}
            </div>
          </div>
          
          {/* Modal de Atestado */}
          {showAtestadoModal && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/70 backdrop-blur-sm">
              <div className="bg-white rounded-lg shadow-lg max-w-md w-full p-4 border-t-4 border-green-600">
                <h3 className="text-base font-semibold text-gray-900 mb-3">Gerar Atestado Médico</h3>
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Tipo de Atestado</label>
                    <select
                      value={atestadoData.tipo_atestado}
                      onChange={(e) => setAtestadoData({ ...atestadoData, tipo_atestado: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-1 focus:ring-green-500 focus:border-green-500 outline-none text-sm"
                    >
                      <option value="saude">Atestado de Saúde</option>
                      <option value="doenca">Atestado de Doença</option>
                      <option value="comparecimento">Atestado de Comparecimento</option>
                    </select>
                  </div>
                  
                  {atestadoData.tipo_atestado === 'doenca' && (
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Dias de Afastamento</label>
                      <input
                        type="number"
                        value={atestadoData.dias_afastamento}
                        onChange={(e) => setAtestadoData({ ...atestadoData, dias_afastamento: e.target.value })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-1 focus:ring-green-500 focus:border-green-500 outline-none text-sm"
                        min="0"
                      />
                    </div>
                  )}
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">CID (Opcional)</label>
                    <input
                      type="text"
                      value={atestadoData.cid}
                      onChange={(e) => setAtestadoData({ ...atestadoData, cid: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-1 focus:ring-green-500 focus:border-green-500 outline-none text-sm"
                      placeholder="Ex: A00.0"
                    />
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Observações (Opcional)</label>
                    <textarea
                      value={atestadoData.observacoes}
                      onChange={(e) => setAtestadoData({ ...atestadoData, observacoes: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-1 focus:ring-green-500 focus:border-green-500 outline-none text-sm"
                      rows={3}
                      placeholder="Observações adicionais..."
                    />
                  </div>
                </div>
                
                <div className="flex gap-2 mt-6">
                  <button
                    onClick={async () => {
                      try {
                        const apiUrl = API_URL || 'http://localhost:8001/api'
                        const url = `${apiUrl}/consultas/${consulta.id}/atestado`
                        
                        // Preparar dados para envio
                        const dataToSend: any = {
                          tipo_atestado: atestadoData.tipo_atestado,
                        }
                        
                        // Adicionar dias_afastamento apenas se não estiver vazio
                        if (atestadoData.dias_afastamento && atestadoData.dias_afastamento.trim() !== '') {
                          dataToSend.dias_afastamento = atestadoData.dias_afastamento
                        }
                        
                        // Adicionar CID apenas se não estiver vazio
                        if (atestadoData.cid && atestadoData.cid.trim() !== '') {
                          dataToSend.cid = atestadoData.cid.trim()
                        }
                        
                        // Adicionar observações apenas se não estiver vazio
                        if (atestadoData.observacoes && atestadoData.observacoes.trim() !== '') {
                          dataToSend.observacoes = atestadoData.observacoes.trim()
                        }
                        
                        const response = await fetch(url, {
                          method: 'POST',
                          headers: {
                            'Authorization': `Bearer ${token}`,
                            'Content-Type': 'application/json',
                          },
                          body: JSON.stringify(dataToSend),
                        })
                        
                        if (response.ok) {
                          const blob = await response.blob()
                          const blobUrl = window.URL.createObjectURL(blob)
                          window.open(blobUrl, '_blank')
                          setTimeout(() => window.URL.revokeObjectURL(blobUrl), 100)
                          setShowAtestadoModal(false)
                          setAtestadoData({
                            tipo_atestado: 'saude',
                            dias_afastamento: '',
                            cid: '',
                            observacoes: '',
                          })
                          // Chamar callback de atualização se disponível
                          if (onUpdate) {
                            onUpdate()
                          }
                          toast.success('Atestado gerado com sucesso!')
                        } else {
                          const errorData = await response.json().catch(() => ({ message: 'Erro ao gerar atestado' }))
                          console.error('Erro ao gerar atestado:', errorData)
                        }
                      } catch (error) {
                        console.error('Erro ao gerar atestado:', error)
                      }
                    }}
                    className="flex-1 px-4 py-2 bg-gray-900 text-white rounded-lg hover:bg-gray-800 transition-colors text-sm font-medium"
                  >
                    Gerar Atestado
                  </button>
                  <button
                    onClick={() => {
                      setShowAtestadoModal(false)
                      setAtestadoData({
                        tipo_atestado: 'saude',
                        dias_afastamento: '',
                        cid: '',
                        observacoes: '',
                      })
                    }}
                    className="px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition-colors text-sm font-medium"
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Histórico de Consultas - Compacto */}
          {consulta.paciente_id && (
            <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
              <button
                onClick={() => setShowHistorico(!showHistorico)}
                className="w-full bg-gray-50 hover:bg-gray-100 px-3 py-2 flex items-center justify-between transition-colors"
              >
                <div className="flex items-center gap-2">
                  <History className="w-3.5 h-3.5 text-gray-600" />
                  <span className="text-xs font-medium text-gray-700">
                    Histórico Completo
                  </span>
                  {historicoConsultas.length > 0 && (
                    <span className="text-xs text-gray-500">({historicoConsultas.length})</span>
                  )}
                </div>
                {showHistorico ? (
                  <ChevronUp className="w-3.5 h-3.5 text-gray-600" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5 text-gray-600" />
                )}
              </button>

              {showHistorico && (
                <div className="p-3">
                  {loadingHistorico ? (
                    <div className="text-center py-4">
                      <div className="inline-block animate-spin rounded-full h-4 w-4 border-2 border-gray-400 border-t-transparent"></div>
                      <p className="text-xs text-gray-600 mt-2">Carregando...</p>
                    </div>
                  ) : historicoConsultas.length === 0 ? (
                    <div className="text-center py-4">
                      <p className="text-xs text-gray-600">Nenhum registro anterior encontrado.</p>
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-96 overflow-y-auto">
                      {historicoConsultas.map((item: any) => {
                        const isConsulta = item.tipo === 'consulta'
                        const isAtendimento = item.tipo === 'atendimento'
                        const isBancoUrgencia = item.tipo === 'banco_urgencia'
                        
                        const bgColor = isConsulta 
                          ? 'bg-amber-50 border-amber-200'
                          : isAtendimento
                          ? 'bg-blue-50 border-blue-200'
                          : 'bg-red-50 border-red-200'
                        
                        const IconComponent = isConsulta 
                          ? Calendar 
                          : isAtendimento
                          ? Activity
                          : AlertTriangle
                        
                        const tipoLabel = isConsulta 
                          ? 'Consulta'
                          : isAtendimento
                          ? 'Atendimento'
                          : 'Banco de Urgência'
                        
                        return (
                          <div
                            key={`${item.tipo}-${item.id}`}
                            className={`${bgColor} rounded border p-2.5 hover:shadow-sm transition-shadow`}
                          >
                            <div className="flex items-center justify-between gap-2 mb-1.5">
                              <div className="flex items-center gap-1.5 flex-1 min-w-0">
                                <IconComponent className="w-3 h-3 text-gray-600 flex-shrink-0" />
                                <span className="text-xs font-semibold text-gray-900 truncate">
                                  {formatDate(item.data, 'dd/MM/yyyy')} - {item.hora || '00:00'}
                                </span>
                              </div>
                              <div className="flex items-center gap-1.5 flex-shrink-0">
                                <span className="px-1.5 py-0.5 bg-white text-gray-700 rounded text-xs font-medium border border-gray-300">
                                  {tipoLabel}
                                </span>
                                <span className="px-1.5 py-0.5 bg-gray-100 text-gray-700 rounded text-xs font-medium border border-gray-300">
                                  {item.status || 'N/A'}
                                </span>
                              </div>
                            </div>
                            
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                              {(item.tipo_consulta || item.tipo_atendimento) && (
                                <div className="flex items-center gap-1">
                                  <FileText className="w-3 h-3 text-gray-500" />
                                  <span className="text-gray-600">Tipo: </span>
                                  <span className="font-medium text-gray-900">{item.tipo_consulta || item.tipo_atendimento}</span>
                                </div>
                              )}
                              {item.medico && (
                                <div className="flex items-center gap-1">
                                  <Stethoscope className="w-3 h-3 text-gray-500" />
                                  <span className="text-gray-600">Médico: </span>
                                  <span className="font-medium text-gray-900 truncate max-w-[150px]">{item.medico}</span>
                                </div>
                              )}
                              {item.hospital && (
                                <div className="flex items-center gap-1">
                                  <Building2 className="w-3 h-3 text-gray-500" />
                                  <span className="text-gray-600">Hospital: </span>
                                  <span className="font-medium text-gray-900 truncate max-w-[150px]">{item.hospital}</span>
                                </div>
                              )}
                            </div>
                            
                            <div className="mt-2 pt-2 border-t border-gray-200">
                              <button
                                onClick={() => {
                                  setHistoricoDetalhes(item)
                                  setShowHistoricoDetalhes(true)
                                  setSecoesExpandidas(new Set(['basicas']))
                                }}
                                className="w-full flex items-center justify-center gap-1.5 px-2 py-1 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded text-xs font-medium transition-colors"
                              >
                                <Eye className="w-3 h-3" />
                                Ver Detalhes
                              </button>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
          </div>
        </div>
      </div>

      {/* Modal de Prescrição */}
      {showPrescricao && (
        <PrescricaoForm
          consulta={consulta}
          readOnly={consulta.status === 'realizada'}
          onClose={() => {
            setShowPrescricao(false)
          }}
          onSuccess={() => {
            setShowPrescricao(false)
            // Chamar callback de atualização se disponível
            if (onUpdate) {
              onUpdate()
            } else {
              // Fallback: recarregar página
              window.location.reload()
            }
          }}
        />
      )}

      {/* Modal de Videoconferência */}
      {showVideoconferencia && videoconferenciaData && (
        <VideoconferenciaModal
          isOpen={showVideoconferencia}
          onClose={() => {
            setShowVideoconferencia(false)
            setVideoconferenciaData(null)
          }}
          salaId={videoconferenciaData.salaId}
          nomeUsuario={videoconferenciaData.nomeUsuario}
          isMedico={true}
        />
      )}

      {/* Modal de Transferir Vaga */}
      {showTransferirVaga && (
        <TransferirVagaModal
          consulta={consulta}
          onClose={() => {
            setShowTransferirVaga(false)
          }}
          onSuccess={() => {
            setShowTransferirVaga(false)
            // Chamar callback de atualização se disponível
            if (onUpdate) {
              onUpdate()
            }
            toast.success('Vaga transferida com sucesso!')
          }}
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
        />
      )}

      {/* Modal de Detalhes do Histórico */}
      {showHistoricoDetalhes && historicoDetalhes && (
        <div 
          className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-gray-900/70 backdrop-blur-sm"
          onClick={() => setShowHistoricoDetalhes(false)}
        >
          <div 
            className="bg-white rounded-lg shadow-xl max-w-4xl w-full max-h-[90vh] overflow-hidden flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="bg-gray-50 border-b border-gray-200 px-4 py-3 flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-gray-900">
                  {historicoDetalhes.tipo === 'consulta' ? 'Consulta' : historicoDetalhes.tipo === 'atendimento' ? 'Atendimento' : 'Banco de Urgência'}
                </h2>
                <p className="text-xs text-gray-600 mt-0.5">
                  {formatDate(historicoDetalhes.data, 'dd/MM/yyyy')} - {historicoDetalhes.hora || '00:00'}
                </p>
              </div>
              <button
                onClick={() => setShowHistoricoDetalhes(false)}
                className="text-gray-600 hover:bg-gray-200 rounded p-1.5 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Content */}
            <div className="flex-1 overflow-y-auto p-6">
              {historicoDetalhes.detalhes && (
                <div className="space-y-3">
                  {/* Função auxiliar para renderizar seção colapsável */}
                  {(() => {
                    const toggleSecao = (secao: string) => {
                      setSecoesExpandidas(prev => {
                        const novo = new Set(prev)
                        if (novo.has(secao)) {
                          novo.delete(secao)
                        } else {
                          novo.add(secao)
                        }
                        return novo
                      })
                    }

                    const SecaoColapsavel = ({ id, titulo, icon: Icon, children, defaultOpen = false }: any) => {
                      const isOpen = secoesExpandidas.has(id)
                      const temConteudo = children !== null && children !== undefined
                      
                      if (!temConteudo) return null

                      return (
                        <div className="bg-white border border-gray-200 rounded-lg overflow-hidden">
                          <button
                            onClick={() => toggleSecao(id)}
                            className="w-full px-4 py-3 flex items-center justify-between hover:bg-gray-50 transition-colors"
                          >
                            <div className="flex items-center gap-2">
                              <Icon className="w-5 h-5 text-gray-600" />
                              <h3 className="text-base font-semibold text-gray-900">{titulo}</h3>
                            </div>
                            {isOpen ? (
                              <ChevronUp className="w-5 h-5 text-gray-600" />
                            ) : (
                              <ChevronDown className="w-5 h-5 text-gray-600" />
                            )}
                          </button>
                          {isOpen && (
                            <div className="px-4 pb-4 border-t border-gray-200">
                              {children}
                            </div>
                          )}
                        </div>
                      )
                    }

                    return (
                      <>
                        {/* Informações Básicas - Sempre visível */}
                        <div className="bg-gray-50 rounded-lg p-4">
                          <h3 className="text-base font-semibold text-gray-900 mb-3 flex items-center gap-2">
                            <FileText className="w-5 h-5" />
                            Informações Básicas
                          </h3>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
                            {historicoDetalhes.detalhes.status && (
                              <div>
                                <span className="text-gray-600">Status: </span>
                                <span className="font-semibold text-gray-900">{historicoDetalhes.detalhes.status}</span>
                              </div>
                            )}
                            {(historicoDetalhes.detalhes.tipo_consulta || historicoDetalhes.detalhes.tipo_atendimento) && (
                              <div>
                                <span className="text-gray-600">Tipo: </span>
                                <span className="font-semibold text-gray-900">
                                  {historicoDetalhes.detalhes.tipo_consulta || historicoDetalhes.detalhes.tipo_atendimento}
                                </span>
                              </div>
                            )}
                            {historicoDetalhes.medico && (
                              <div>
                                <span className="text-gray-600">Médico: </span>
                                <span className="font-semibold text-gray-900">{historicoDetalhes.medico}</span>
                              </div>
                            )}
                            {historicoDetalhes.hospital && (
                              <div>
                                <span className="text-gray-600">Hospital: </span>
                                <span className="font-semibold text-gray-900">{historicoDetalhes.hospital}</span>
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Anamnese - Consultas */}
                        {historicoDetalhes.tipo === 'consulta' && (
                          <SecaoColapsavel
                            id="anamnese"
                            titulo="Anamnese"
                            icon={ClipboardList}
                          >
                            <div className="space-y-3 text-sm pt-3">
                              {historicoDetalhes.detalhes.queixa_principal && (
                                <div>
                                  <span className="font-semibold text-gray-700">Queixa Principal: </span>
                                  <p className="text-gray-900 mt-1">{historicoDetalhes.detalhes.queixa_principal}</p>
                                </div>
                              )}
                              {historicoDetalhes.detalhes.historia_doenca_atual && (
                                <div>
                                  <span className="font-semibold text-gray-700">História da Doença Atual: </span>
                                  <p className="text-gray-900 mt-1">{historicoDetalhes.detalhes.historia_doenca_atual}</p>
                                </div>
                              )}
                              {historicoDetalhes.detalhes.historia_patologica_pregressa && (
                                <div>
                                  <span className="font-semibold text-gray-700">História Patológica Pregressa: </span>
                                  <p className="text-gray-900 mt-1">{historicoDetalhes.detalhes.historia_patologica_pregressa}</p>
                                </div>
                              )}
                              {historicoDetalhes.detalhes.historia_familiar && (
                                <div>
                                  <span className="font-semibold text-gray-700">História Familiar: </span>
                                  <p className="text-gray-900 mt-1">{historicoDetalhes.detalhes.historia_familiar}</p>
                                </div>
                              )}
                              {historicoDetalhes.detalhes.historia_social && (
                                <div>
                                  <span className="font-semibold text-gray-700">História Social: </span>
                                  <p className="text-gray-900 mt-1">{historicoDetalhes.detalhes.historia_social}</p>
                                </div>
                              )}
                            </div>
                          </SecaoColapsavel>
                        )}

                        {/* Exame Físico */}
                        <SecaoColapsavel
                          id="exame-fisico"
                          titulo="Exame Físico"
                          icon={Heart}
                        >
                          <div className="pt-3">
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm mb-3">
                              {historicoDetalhes.detalhes.pressao_arterial && (
                                <div>
                                  <span className="text-gray-600">Pressão Arterial: </span>
                                  <span className="font-semibold text-gray-900">{historicoDetalhes.detalhes.pressao_arterial}</span>
                                </div>
                              )}
                              {historicoDetalhes.detalhes.frequencia_cardiaca && (
                                <div>
                                  <span className="text-gray-600">FC: </span>
                                  <span className="font-semibold text-gray-900">{historicoDetalhes.detalhes.frequencia_cardiaca}</span>
                                </div>
                              )}
                              {historicoDetalhes.detalhes.temperatura && (
                                <div>
                                  <span className="text-gray-600">Temperatura: </span>
                                  <span className="font-semibold text-gray-900">{historicoDetalhes.detalhes.temperatura}</span>
                                </div>
                              )}
                              {historicoDetalhes.detalhes.peso && (
                                <div>
                                  <span className="text-gray-600">Peso: </span>
                                  <span className="font-semibold text-gray-900">{historicoDetalhes.detalhes.peso}</span>
                                </div>
                              )}
                              {historicoDetalhes.detalhes.altura && (
                                <div>
                                  <span className="text-gray-600">Altura: </span>
                                  <span className="font-semibold text-gray-900">{historicoDetalhes.detalhes.altura}</span>
                                </div>
                              )}
                            </div>
                            {historicoDetalhes.detalhes.exame_fisico && (
                              <div>
                                <span className="font-semibold text-gray-700 text-sm">Exame Físico: </span>
                                <p className="text-gray-900 mt-1 text-sm">{historicoDetalhes.detalhes.exame_fisico}</p>
                              </div>
                            )}
                          </div>
                        </SecaoColapsavel>

                        {/* Diagnóstico e Conduta */}
                        <SecaoColapsavel
                          id="diagnostico"
                          titulo="Diagnóstico e Conduta"
                          icon={FileSearch}
                        >
                          <div className="space-y-3 text-sm pt-3">
                            {historicoDetalhes.detalhes.diagnostico && (
                              <div>
                                <span className="font-semibold text-gray-700">Diagnóstico: </span>
                                <p className="text-gray-900 mt-1">{historicoDetalhes.detalhes.diagnostico}</p>
                              </div>
                            )}
                            {historicoDetalhes.detalhes.conduta && (
                              <div>
                                <span className="font-semibold text-gray-700">Conduta: </span>
                                <p className="text-gray-900 mt-1">{historicoDetalhes.detalhes.conduta}</p>
                              </div>
                            )}
                            {!historicoDetalhes.detalhes.diagnostico && !historicoDetalhes.detalhes.conduta && (
                              <p className="text-gray-500 text-xs">Nenhum diagnóstico ou conduta registados.</p>
                            )}
                          </div>
                        </SecaoColapsavel>

                        {/* Prescrição */}
                        <SecaoColapsavel
                          id="prescricao"
                          titulo="Prescrição"
                          icon={Pill}
                        >
                          <div className="text-sm pt-3">
                            {historicoDetalhes.detalhes.prescricao && typeof historicoDetalhes.detalhes.prescricao === 'string' ? (
                              <pre className="whitespace-pre-wrap text-gray-900 bg-gray-50 p-3 rounded text-xs">{historicoDetalhes.detalhes.prescricao}</pre>
                            ) : historicoDetalhes.detalhes.prescricao && typeof historicoDetalhes.detalhes.prescricao === 'object' ? (
                              <pre className="whitespace-pre-wrap text-gray-900 bg-gray-50 p-3 rounded text-xs">{JSON.stringify(historicoDetalhes.detalhes.prescricao, null, 2)}</pre>
                            ) : (
                              <p className="text-gray-500 text-xs">Nenhuma prescrição registada.</p>
                            )}
                          </div>
                        </SecaoColapsavel>

                        {/* Exames Solicitados */}
                        {historicoDetalhes.tipo === 'consulta' && (
                          <SecaoColapsavel
                            id="exames"
                            titulo="Exames Solicitados"
                            icon={FlaskConical}
                          >
                            <div className="space-y-2 pt-3">
                              {(() => {
                                const lista = historicoDetalhes.detalhes?.solicitacoes_exames ?? historicoDetalhes.detalhes?.solicitacoesExames ?? []
                                const exames = Array.isArray(lista) ? lista : []
                                if (exames.length === 0) {
                                  return <p className="text-gray-500 text-xs">Nenhum exame solicitado.</p>
                                }
                                return exames.map((exame: any, idx: number) => {
                                const statusExame = exame.status || 'solicitado_medico'
                                
                                // Função para obter badge de status do exame
                                const getStatusExameBadge = (status: string) => {
                                  const statusConfig: Record<string, { icon: any; color: string; bgColor: string; label: string }> = {
                                    solicitado_medico: {
                                      icon: Clock,
                                      color: 'text-yellow-700',
                                      bgColor: 'bg-yellow-50',
                                      label: 'Pendente Triagem'
                                    },
                                    aceite_laboratorio: {
                                      icon: CheckCircle,
                                      color: 'text-green-700',
                                      bgColor: 'bg-green-50',
                                      label: 'Aceito'
                                    },
                                    agendado_laboratorio: {
                                      icon: Calendar,
                                      color: 'text-blue-700',
                                      bgColor: 'bg-blue-50',
                                      label: 'Agendado'
                                    },
                                    nao_realizado_indisponibilidade: {
                                      icon: Ban,
                                      color: 'text-red-700',
                                      bgColor: 'bg-red-50',
                                      label: 'Recusado'
                                    },
                                    em_processamento: {
                                      icon: FlaskConical,
                                      color: 'text-purple-700',
                                      bgColor: 'bg-purple-50',
                                      label: 'Em Processamento'
                                    },
                                    concluido: {
                                      icon: CheckCircle,
                                      color: 'text-green-700',
                                      bgColor: 'bg-green-50',
                                      label: 'Concluído'
                                    },
                                    cancelado_apos_aceite: {
                                      icon: XCircle,
                                      color: 'text-gray-700',
                                      bgColor: 'bg-gray-50',
                                      label: 'Cancelado'
                                    },
                                    solicitado: {
                                      icon: Clock,
                                      color: 'text-yellow-700',
                                      bgColor: 'bg-yellow-50',
                                      label: 'Solicitado'
                                    },
                                    agendado: {
                                      icon: Calendar,
                                      color: 'text-blue-700',
                                      bgColor: 'bg-blue-50',
                                      label: 'Agendado'
                                    },
                                    em_andamento: {
                                      icon: FlaskConical,
                                      color: 'text-purple-700',
                                      bgColor: 'bg-purple-50',
                                      label: 'Em Andamento'
                                    },
                                    cancelado: {
                                      icon: XCircle,
                                      color: 'text-gray-700',
                                      bgColor: 'bg-gray-50',
                                      label: 'Cancelado'
                                    },
                                  }
                                  
                                  const config = statusConfig[status] || {
                                    icon: AlertCircle,
                                    color: 'text-gray-700',
                                    bgColor: 'bg-gray-50',
                                    label: status
                                  }
                                  
                                  const Icon = config.icon
                                  return (
                                    <span className={`px-2 py-1 rounded text-xs font-medium flex items-center gap-1 ${config.bgColor} ${config.color}`}>
                                      <Icon className="w-3 h-3" />
                                      {config.label}
                                    </span>
                                  )
                                }
                                
                                return (
                                  <div key={idx} className="bg-gray-50 p-3 rounded text-sm border border-gray-200">
                                    <div className="flex items-center justify-between mb-2">
                                      <span className="font-semibold text-gray-900">{exame.exame?.nome || exame.nome || 'Exame'}</span>
                                      {getStatusExameBadge(statusExame)}
                                    </div>
                                    {exame.observacoes && (
                                      <p className="text-gray-600 mt-1 text-xs">{exame.observacoes}</p>
                                    )}
                                    {statusExame === 'agendado_laboratorio' && exame.data_agendamento_laboratorio && (
                                      <div className="mt-2 flex items-center gap-2 text-xs text-gray-600">
                                        <Calendar className="w-3 h-3" />
                                        <span>Agendado para: {formatDate(exame.data_agendamento_laboratorio, 'dd/MM/yyyy')}</span>
                                        {exame.turno_agendamento && (
                                          <span className="capitalize">({exame.turno_agendamento})</span>
                                        )}
                                      </div>
                                    )}
                                    {statusExame === 'nao_realizado_indisponibilidade' && exame.motivo_recusa && (
                                      <div className="mt-2 p-2 bg-red-50 border border-red-200 rounded text-xs text-red-700">
                                        <div className="flex items-start gap-2">
                                          <Ban className="w-3 h-3 mt-0.5 flex-shrink-0" />
                                          <div>
                                            <span className="font-semibold">Motivo da recusa:</span>
                                            <p className="mt-1">{exame.motivo_recusa}</p>
                                          </div>
                                        </div>
                                      </div>
                                    )}
                                    {(exame.resultado || exame.arquivo_resultado) && (
                                      <div className="mt-2 flex items-center gap-2 text-xs text-green-700">
                                        <CheckCircle className="w-3 h-3" />
                                        <span>Resultado disponível</span>
                                      </div>
                                    )}
                                  </div>
                                )
                              })
                            })()}
                            </div>
                          </SecaoColapsavel>
                        )}

                        {/* Procedimentos - Atendimentos */}
                        {(historicoDetalhes.tipo === 'atendimento' || historicoDetalhes.tipo === 'banco_urgencia') && (
                          <SecaoColapsavel
                            id="procedimentos"
                            titulo="Procedimentos"
                            icon={Briefcase}
                          >
                            <div className="text-sm pt-3">
                              {(() => {
                                let procedimentos: any[] = []
                                
                                // Tentar obter os procedimentos de diferentes formas
                                const procedimentosRaw = historicoDetalhes.detalhes?.procedimentos
                                
                                if (!procedimentosRaw || procedimentosRaw === 'null' || procedimentosRaw === 'undefined') {
                                  return <p className="text-xs text-gray-500">Nenhum procedimento registrado.</p>
                                }
                                
                                // Se for string, tentar fazer parse
                                if (typeof procedimentosRaw === 'string') {
                                  // Se a string estiver vazia ou for apenas espaços
                                  if (procedimentosRaw.trim() === '' || procedimentosRaw.trim() === 'null' || procedimentosRaw.trim() === 'undefined') {
                                    return <p className="text-xs text-gray-500">Nenhum procedimento registrado.</p>
                                  }
                                  
                                  try {
                                    const parsed = JSON.parse(procedimentosRaw.trim())
                                    if (Array.isArray(parsed)) {
                                      procedimentos = parsed
                                    } else if (parsed && typeof parsed === 'object') {
                                      // Se parseou mas não é array, pode ser um objeto único
                                      procedimentos = [parsed]
                                    } else {
                                      return <pre className="whitespace-pre-wrap text-gray-900 bg-gray-50 p-3 rounded text-xs">{procedimentosRaw}</pre>
                                    }
                                  } catch (e) {
                                    // Se falhar o parse, tentar ver se é um array literal
                                    console.error('Erro ao fazer parse dos procedimentos:', e, procedimentosRaw)
                                    return <pre className="whitespace-pre-wrap text-gray-900 bg-gray-50 p-3 rounded text-xs">{procedimentosRaw}</pre>
                                  }
                                } 
                                // Se já for array, usar diretamente
                                else if (Array.isArray(procedimentosRaw)) {
                                  procedimentos = procedimentosRaw
                                } 
                                // Se for objeto único, converter para array
                                else if (procedimentosRaw && typeof procedimentosRaw === 'object') {
                                  procedimentos = [procedimentosRaw]
                                }
                                // Caso contrário, tentar converter
                                else {
                                  try {
                                    const stringified = JSON.stringify(procedimentosRaw)
                                    const parsed = JSON.parse(stringified)
                                    if (Array.isArray(parsed)) {
                                      procedimentos = parsed
                                    } else if (parsed && typeof parsed === 'object') {
                                      procedimentos = [parsed]
                                    } else {
                                      return <pre className="whitespace-pre-wrap text-gray-900 bg-gray-50 p-3 rounded text-xs">{JSON.stringify(procedimentosRaw, null, 2)}</pre>
                                    }
                                  } catch {
                                    return <pre className="whitespace-pre-wrap text-gray-900 bg-gray-50 p-3 rounded text-xs">{JSON.stringify(procedimentosRaw, null, 2)}</pre>
                                  }
                                }
                                
                                // Renderizar os procedimentos formatados
                                if (procedimentos.length === 0) {
                                  return <p className="text-xs text-gray-500">Nenhum procedimento registrado.</p>
                                }
                                
                                return (
                                  <div className="space-y-2">
                                    {procedimentos.map((proc: any, idx: number) => {
                                      // Garantir que proc é um objeto válido
                                      if (!proc || typeof proc !== 'object') {
                                        return null
                                      }
                                      
                                      return (
                                        <div key={proc.id || idx} className="border-l-2 border-gray-300 bg-gray-50 p-3 rounded text-xs">
                                          <div className="font-medium text-gray-900">{proc.nome || `Procedimento ${idx + 1}`}</div>
                                          {proc.descricao && (
                                            <div className="text-gray-700 mt-1">{proc.descricao}</div>
                                          )}
                                          {proc.data_hora && (
                                            <div className="text-gray-600 mt-1">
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
                                            <div className="text-gray-600 mt-1">
                                              Profissional: {proc.profissional}
                                            </div>
                                          )}
                                          {proc.observacoes && (
                                            <div className="text-gray-700 mt-1 italic">
                                              Obs: {proc.observacoes}
                                            </div>
                                          )}
                                        </div>
                                      )
                                    })}
                                  </div>
                                )
                              })()}
                            </div>
                          </SecaoColapsavel>
                        )}

                        {/* Observações */}
                        <SecaoColapsavel
                          id="observacoes"
                          titulo="Observações"
                          icon={FileText}
                        >
                          <p className="text-sm text-gray-900 pt-3">{historicoDetalhes.detalhes.observacoes ?? 'Nenhuma observação registada.'}</p>
                        </SecaoColapsavel>
                      </>
                    )
                  })()}
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="bg-gray-50 px-6 py-4 border-t border-gray-200 flex justify-end">
              <button
                onClick={() => setShowHistoricoDetalhes(false)}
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

