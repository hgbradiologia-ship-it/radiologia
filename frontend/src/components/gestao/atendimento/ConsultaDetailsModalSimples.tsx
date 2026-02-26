'use client'

import { useState } from 'react'
import { X, Calendar, Clock, User, Stethoscope, Building2, FileText, Eye, FlaskConical, MapPin, Phone, Mail, Target, CheckCircle, AlertCircle, Brain, Search } from 'lucide-react'
import { API_URL } from '@/config/api'
import { formatDate } from '@/utils'
import { useAuth } from '@/hooks/useAuth'
import VerResultadoModal from '@/components/gestao/laboratorio/VerResultadoModal'

interface ConsultaDetailsModalSimplesProps {
  consulta: any
  onClose: () => void
}

export default function ConsultaDetailsModalSimples({ consulta, onClose }: ConsultaDetailsModalSimplesProps) {
  const { token } = useAuth()
  const [showVerResultado, setShowVerResultado] = useState(false)
  const [solicitacaoResultado, setSolicitacaoResultado] = useState<any>(null)

  const handleVerResultado = async (exame: any) => {
    try {
      const apiUrl = API_URL || 'http://localhost:8001/api'
      let url = `${apiUrl}/laboratorio?consulta_id=${consulta.id}`
      if (exame.exame_id || exame.id) {
        url += `&exame_id=${exame.exame_id || exame.id}`
      }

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
        const solicitacao = solicitacoes.find((s: any) => 
          s.exame_id === (exame.exame_id || exame.id) &&
          s.consulta_id === consulta.id
        )
        
        if (solicitacao && (solicitacao.resultado || solicitacao.arquivo_resultado)) {
          setSolicitacaoResultado(solicitacao)
          setShowVerResultado(true)
        }
      }
    } catch (error) {
      console.error('Erro ao buscar resultado:', error)
    }
  }

  const getStatusLabel = (status: string) => {
    const labels: Record<string, string> = {
      agendada: 'Agendada',
      confirmada: 'Confirmada',
      realizada: 'Realizada',
      cancelada: 'Cancelada',
    }
    return labels[status] || status
  }

  const examesFiltrados = (consulta.solicitacoesExames || []).filter(
    (exame: any) => exame.consulta_id === consulta.id
  )

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/70 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full max-h-[92vh] overflow-hidden flex flex-col">
        {/* Header Moderno */}
        <div className="relative px-8 py-6 bg-gradient-to-br from-gray-900 via-gray-800 to-gray-900 text-white overflow-hidden">
          <div className="absolute inset-0 opacity-5">
            <div className="absolute inset-0 bg-white" style={{
              backgroundImage: 'repeating-linear-gradient(45deg, transparent, transparent 10px, rgba(255,255,255,0.05) 10px, rgba(255,255,255,0.05) 20px)'
            }}></div>
          </div>
          <div className="relative flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 bg-white/10 backdrop-blur-sm rounded-2xl flex items-center justify-center border border-white/20 shadow-lg">
                <Calendar className="w-8 h-8 text-white" />
              </div>
              <div>
                <h2 className="text-2xl font-bold text-white mb-1">Detalhes da Consulta</h2>
                <p className="text-gray-300 text-sm">{consulta.tipo_consulta || 'Consulta Geral'}</p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="w-10 h-10 flex items-center justify-center bg-white/10 hover:bg-white/20 rounded-xl transition-colors backdrop-blur-sm border border-white/20"
            >
              <X className="w-5 h-5 text-white" />
            </button>
          </div>
        </div>

        {/* Conteúdo - Scrollável */}
        <div className="flex-1 overflow-y-auto bg-gray-50">
          <div className="p-8 space-y-6">
            {/* Card: Informações Principais */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-gradient-to-br from-blue-50 to-blue-100 rounded-xl flex items-center justify-center">
                    <Calendar className="w-6 h-6 text-blue-600" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Data</p>
                    <p className="text-lg font-bold text-gray-900">{formatDate(consulta.data_consulta, 'dd/MM/yyyy')}</p>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-gradient-to-br from-purple-50 to-purple-100 rounded-xl flex items-center justify-center">
                    <Clock className="w-6 h-6 text-purple-600" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Hora</p>
                    <p className="text-lg font-bold text-gray-900">{consulta.hora_consulta || 'Não definido'}</p>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-gradient-to-br from-green-50 to-green-100 rounded-xl flex items-center justify-center">
                    <CheckCircle className="w-6 h-6 text-green-600" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Status</p>
                    <span className="inline-flex items-center px-3 py-1.5 bg-gray-100 text-gray-700 rounded-lg text-sm font-semibold">
                      {getStatusLabel(consulta.status)}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Grid: Paciente e Profissional */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Card: Paciente */}
              {consulta.paciente && (
                <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                  <div className="bg-gradient-to-r from-blue-50 to-blue-100 px-6 py-4 border-b border-blue-200">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-blue-600 rounded-lg flex items-center justify-center">
                        <User className="w-5 h-5 text-white" />
                      </div>
                      <h3 className="text-base font-bold text-gray-900">Paciente</h3>
                    </div>
                  </div>
                  <div className="p-6">
                    <h4 className="text-xl font-bold text-gray-900 mb-4">{consulta.paciente.nome}</h4>
                    <div className="space-y-3">
                      <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg">
                        <FileText className="w-4 h-4 text-gray-500" />
                        <div>
                          <p className="text-xs text-gray-500 font-medium">NIF</p>
                          <p className="text-sm font-semibold text-gray-900">{consulta.paciente.nif}</p>
                        </div>
                      </div>
                      {consulta.paciente.email && (
                        <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg">
                          <Mail className="w-4 h-4 text-gray-500" />
                          <div className="flex-1 min-w-0">
                            <p className="text-xs text-gray-500 font-medium">Email</p>
                            <p className="text-sm font-semibold text-gray-900 truncate">{consulta.paciente.email}</p>
                          </div>
                        </div>
                      )}
                      {consulta.paciente.telefone && (
                        <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg">
                          <Phone className="w-4 h-4 text-gray-500" />
                          <div>
                            <p className="text-xs text-gray-500 font-medium">Telefone</p>
                            <p className="text-sm font-semibold text-gray-900">{consulta.paciente.telefone}</p>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Card: Profissional */}
              {consulta.medico && (
                <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                  <div className="bg-gradient-to-r from-purple-50 to-purple-100 px-6 py-4 border-b border-purple-200">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-purple-600 rounded-lg flex items-center justify-center">
                        <Stethoscope className="w-5 h-5 text-white" />
                      </div>
                      <h3 className="text-base font-bold text-gray-900">Profissional</h3>
                    </div>
                  </div>
                  <div className="p-6">
                    <h4 className="text-xl font-bold text-gray-900 mb-4">{consulta.medico.nome}</h4>
                    <div className="space-y-3">
                      {consulta.medico.especialidade && (
                        <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg">
                          <FileText className="w-4 h-4 text-gray-500" />
                          <div>
                            <p className="text-xs text-gray-500 font-medium">Especialidade</p>
                            <p className="text-sm font-semibold text-gray-900">{consulta.medico.especialidade}</p>
                          </div>
                        </div>
                      )}
                      {consulta.medico.crm && (
                        <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg">
                          <FileText className="w-4 h-4 text-gray-500" />
                          <div>
                            <p className="text-xs text-gray-500 font-medium">Nº Ordem</p>
                            <p className="text-sm font-semibold text-gray-900">{consulta.medico.crm}</p>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Card: Localização e Campanha */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Localização */}
              {(consulta.hospital || consulta.sala) && (
                <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                  <div className="bg-gradient-to-r from-green-50 to-green-100 px-6 py-4 border-b border-green-200">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-green-600 rounded-lg flex items-center justify-center">
                        <MapPin className="w-5 h-5 text-white" />
                      </div>
                      <h3 className="text-base font-bold text-gray-900">Localização</h3>
                    </div>
                  </div>
                  <div className="p-6 space-y-3">
                    {consulta.hospital && (
                      <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg">
                        <Building2 className="w-4 h-4 text-gray-500" />
                        <div className="flex-1 min-w-0">
                          <p className="text-xs text-gray-500 font-medium">Hospital</p>
                          <p className="text-sm font-semibold text-gray-900 truncate">{consulta.hospital.nome}</p>
                        </div>
                      </div>
                    )}
                    {consulta.sala && (
                      <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg">
                        <FileText className="w-4 h-4 text-gray-500" />
                        <div>
                          <p className="text-xs text-gray-500 font-medium">Sala</p>
                          <p className="text-sm font-semibold text-gray-900">{consulta.sala.numero || consulta.sala.nome || 'N/A'}</p>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Campanha */}
              {consulta.campanhas && consulta.campanhas.length > 0 && (
                <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                  <div className="bg-gradient-to-r from-amber-50 to-amber-100 px-6 py-4 border-b border-amber-200">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-amber-600 rounded-lg flex items-center justify-center">
                        <Target className="w-5 h-5 text-white" />
                      </div>
                      <h3 className="text-base font-bold text-gray-900">Campanha</h3>
                    </div>
                  </div>
                  <div className="p-6">
                    {consulta.campanhas.map((campanha: any) => (
                      <div key={campanha.id} className="space-y-2">
                        <h4 className="text-lg font-bold text-gray-900">{campanha.nome}</h4>
                        <div className="flex flex-wrap gap-3 text-sm">
                          {campanha.tipo && (
                            <span className="px-3 py-1.5 bg-gray-100 text-gray-700 rounded-lg font-medium">
                              Tipo: {campanha.tipo}
                            </span>
                          )}
                          {campanha.especialidade && (
                            <span className="px-3 py-1.5 bg-gray-100 text-gray-700 rounded-lg font-medium">
                              {campanha.especialidade}
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Informações Médicas */}
            {(consulta.queixa_principal || consulta.diagnostico || consulta.conduta) && (
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                <div className="bg-gradient-to-r from-red-50 to-red-100 px-6 py-4 border-b border-red-200">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-red-600 rounded-lg flex items-center justify-center">
                      <Brain className="w-5 h-5 text-white" />
                    </div>
                    <h3 className="text-base font-bold text-gray-900">Informações Médicas</h3>
                  </div>
                </div>
                <div className="p-6 space-y-4">
                  {consulta.queixa_principal && (
                    <div className="border-l-4 border-blue-500 bg-blue-50/50 rounded-r-lg p-4">
                      <div className="flex items-center gap-2 mb-2">
                        <AlertCircle className="w-4 h-4 text-blue-600" />
                        <h4 className="text-sm font-bold text-gray-900 uppercase tracking-wide">Queixa Principal</h4>
                      </div>
                      <p className="text-sm text-gray-700 leading-relaxed whitespace-pre-wrap">{consulta.queixa_principal}</p>
                    </div>
                  )}

                  {consulta.diagnostico && (
                    <div className="border-l-4 border-red-500 bg-red-50/50 rounded-r-lg p-4">
                      <div className="flex items-center gap-2 mb-2">
                        <Search className="w-4 h-4 text-red-600" />
                        <h4 className="text-sm font-bold text-gray-900 uppercase tracking-wide">Diagnóstico</h4>
                      </div>
                      <p className="text-sm text-gray-700 leading-relaxed whitespace-pre-wrap">{consulta.diagnostico}</p>
                    </div>
                  )}

                  {consulta.conduta && (
                    <div className="border-l-4 border-green-500 bg-green-50/50 rounded-r-lg p-4">
                      <div className="flex items-center gap-2 mb-2">
                        <Stethoscope className="w-4 h-4 text-green-600" />
                        <h4 className="text-sm font-bold text-gray-900 uppercase tracking-wide">Conduta</h4>
                      </div>
                      <p className="text-sm text-gray-700 leading-relaxed whitespace-pre-wrap">{consulta.conduta}</p>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Exames Solicitados */}
            {examesFiltrados.length > 0 && (
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                <div className="bg-gradient-to-r from-indigo-50 to-indigo-100 px-6 py-4 border-b border-indigo-200">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-indigo-600 rounded-lg flex items-center justify-center">
                      <FlaskConical className="w-5 h-5 text-white" />
                    </div>
                    <h3 className="text-base font-bold text-gray-900">Exames Solicitados</h3>
                    <span className="ml-auto px-3 py-1 bg-indigo-600 text-white rounded-lg text-xs font-bold">
                      {examesFiltrados.length}
                    </span>
                  </div>
                </div>
                <div className="p-6">
                  <div className="grid grid-cols-1 gap-3">
                    {examesFiltrados.map((exame: any, idx: number) => {
                      const nomeExame = exame.exame?.nome || exame.nome || `Exame ID: ${exame.exame_id || exame.id || idx}`
                      const codigoExame = exame.exame?.codigo || exame.codigo
                      const isUrgente = exame.urgente === true || exame.urgente === 1 || exame.urgente === '1'
                      
                      return (
                        <div key={exame.id || `exame-${idx}`} className="group flex items-center justify-between p-4 bg-gradient-to-r from-gray-50 to-white rounded-xl border border-gray-200 hover:border-indigo-300 hover:shadow-md transition-all">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-3 flex-wrap mb-2">
                              <span className="text-base font-bold text-gray-900">{nomeExame}</span>
                              {codigoExame && (
                                <span className="px-2.5 py-1 bg-gray-200 text-gray-700 rounded-lg text-xs font-semibold">
                                  {codigoExame}
                                </span>
                              )}
                              {isUrgente && (
                                <span className="px-3 py-1 bg-red-100 text-red-700 border border-red-300 rounded-lg text-xs font-bold animate-pulse">
                                  URGENTE
                                </span>
                              )}
                            </div>
                            {exame.observacoes && (
                              <p className="text-xs text-gray-600 mt-2 pl-3 border-l-2 border-gray-300 italic">
                                {exame.observacoes}
                              </p>
                            )}
                          </div>
                          <button
                            onClick={() => handleVerResultado(exame)}
                            className="ml-4 p-3 bg-indigo-50 hover:bg-indigo-100 text-indigo-600 rounded-xl transition-colors flex-shrink-0 group-hover:scale-110 transform transition-transform"
                            title="Ver Resultado"
                          >
                            <Eye className="w-5 h-5" />
                          </button>
                        </div>
                      )
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* Observações */}
            {consulta.observacoes && (
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                <div className="bg-gradient-to-r from-gray-50 to-gray-100 px-6 py-4 border-b border-gray-200">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-gray-600 rounded-lg flex items-center justify-center">
                      <FileText className="w-5 h-5 text-white" />
                    </div>
                    <h3 className="text-base font-bold text-gray-900">Observações</h3>
                  </div>
                </div>
                <div className="p-6">
                  <p className="text-sm text-gray-700 leading-relaxed whitespace-pre-wrap">{consulta.observacoes}</p>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer Moderno */}
        <div className="px-8 py-5 border-t border-gray-200 bg-white flex justify-end">
          <button
            onClick={onClose}
            className="px-8 py-3 bg-gradient-to-r from-gray-900 to-gray-800 text-white rounded-xl hover:from-gray-800 hover:to-gray-700 transition-all text-sm font-bold shadow-lg hover:shadow-xl transform hover:-translate-y-0.5"
          >
            Fechar
          </button>
        </div>
      </div>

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
    </div>
  )
}
