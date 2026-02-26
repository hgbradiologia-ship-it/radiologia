'use client'

import { useState, useEffect } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { X, Loader2, Calendar, Info, ArrowRight, AlertCircle } from 'lucide-react'
import { API_URL } from '@/config/api'
import { toast } from '@/components/ui/Toast'
import { formatDate } from '@/utils'

// Função auxiliar para formatar apenas a hora (se existir)
const formatTime = (time: string | null | undefined): string => {
  if (!time) return ''
  // Se já estiver no formato HH:mm ou HH:mm:ss, retornar apenas HH:mm
  if (/^\d{2}:\d{2}/.test(time)) {
    return time.substring(0, 5) // Retorna apenas HH:mm
  }
  // Tentar parsear se for uma data completa
  try {
    const date = new Date(time)
    return date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
  } catch {
    return time
  }
}

interface Consulta {
  id: number
  paciente_id: number
  medico_id: number
  data_consulta: string
  hora_consulta: string
  tipo_consulta: string
  status: string
  paciente?: {
    id: number
    nome: string
    nif: string
  }
  medico?: {
    id: number
    nome: string
    especialidade?: string
  }
  hospital?: {
    id: number
    nome: string
  }
}

interface TransferirConsultasMassaModalProps {
  consultas: Consulta[]
  onClose: () => void
  onSuccess: () => void
}

type ModoTransferencia = 'mesma_data' | 'manter_intervalo' | 'periodo'

export default function TransferirConsultasMassaModal({
  consultas,
  onClose,
  onSuccess,
}: TransferirConsultasMassaModalProps) {
  const { token } = useAuth()
  const [loading, setLoading] = useState(false)
  const [loadingMedicos, setLoadingMedicos] = useState(false)
  const [modo, setModo] = useState<ModoTransferencia>('mesma_data')
  const [novaData, setNovaData] = useState('')
  const [intervaloDias, setIntervaloDias] = useState('')
  const [dataFim, setDataFim] = useState('')
  const [observacoes, setObservacoes] = useState('')
  const [medicoDestinoId, setMedicoDestinoId] = useState<string>('')
  const [medicosDisponiveis, setMedicosDisponiveis] = useState<any[]>([])

  // Calcular data mínima (hoje)
  const hoje = new Date().toISOString().split('T')[0]

  // Obter especialidade e hospital das consultas selecionadas
  const especialidade = consultas.length > 0 && consultas[0].medico?.especialidade
    ? consultas[0].medico.especialidade
    : null

  // Identificar o hospital das consultas (hospital_destino_id ou hospital_id)
  const hospitalId = consultas.length > 0
    ? (consultas[0].hospital_destino_id || consultas[0].hospital_id || null)
    : null

  // Validar que todas as consultas são do mesmo hospital
  const hospitaisUnicos = new Set(
    consultas.map(c => c.hospital_destino_id || c.hospital_id).filter(Boolean)
  )

  // Buscar médicos da mesma especialidade e hospital
  useEffect(() => {
    const fetchMedicos = async () => {
      if (!especialidade || !token || !hospitalId) return

      // Validar que todas as consultas são do mesmo hospital
      if (hospitaisUnicos.size > 1) {
        console.warn('Consultas de hospitais diferentes detectadas')
        setMedicosDisponiveis([])
        return
      }

      try {
        setLoadingMedicos(true)
        // Buscar médicos filtrados por especialidade E hospital
        const url = `${API_URL}/medicos?especialidade=${encodeURIComponent(especialidade)}&hospital_id=${hospitalId}`
        const response = await fetch(url, {
          headers: { Authorization: `Bearer ${token}` },
        })

        if (response.ok) {
          const result = await response.json()
          // A API retorna { success: true, data: [...], message: '...' }
          const medicosList = result.data || result || []
          // Filtrar apenas médicos da mesma especialidade (dupla verificação)
          const medicosFiltrados = Array.isArray(medicosList) 
            ? medicosList.filter((m: any) => m.especialidade === especialidade)
            : []
          setMedicosDisponiveis(medicosFiltrados)
        } else {
          console.error('Erro ao buscar médicos:', response.status)
        }
      } catch (error) {
        console.error('Erro ao buscar médicos:', error)
      } finally {
        setLoadingMedicos(false)
      }
    }

    fetchMedicos()
  }, [especialidade, hospitalId, token, hospitaisUnicos.size])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!novaData) {
      toast.error('Por favor, selecione a nova data')
      return
    }

    if (modo === 'periodo' && !dataFim) {
      toast.error('Por favor, selecione a data final do período')
      return
    }

    if (modo === 'periodo' && dataFim <= novaData) {
      toast.error('A data final deve ser posterior à data inicial')
      return
    }

    setLoading(true)

    try {
      const payload: any = {
        ids: consultas.map((c) => c.id),
        nova_data: novaData,
        modo_transferencia: modo,
        observacoes: observacoes || 'Transferência em massa',
      }

      // Horário não é mais usado - as consultas mantêm seus horários originais

      if (modo === 'manter_intervalo' && intervaloDias) {
        payload.intervalo_dias = parseInt(intervaloDias)
      }

      if (modo === 'periodo' && dataFim) {
        payload.data_fim = dataFim
      }

      if (medicoDestinoId) {
        payload.medico_destino_id = parseInt(medicoDestinoId)
      }

      const response = await fetch(`${API_URL}/consultas/transferir-massa`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      })

      const data = await response.json()

      if (response.ok) {
        if (data.erros && data.erros.length > 0) {
          toast.warning(
            `${data.transferidas} consulta(s) transferida(s) com sucesso, mas ${data.erros_count} erro(s) ocorreram.`,
            { duration: 8000 }
          )
          console.warn('Erros na transferência:', data.erros)
        } else {
          toast.success(`${data.transferidas} consulta(s) transferida(s) com sucesso!`)
        }
        onSuccess()
        onClose()
      } else {
        const errorMessage =
          data.message || data.error || 'Erro ao transferir consultas. Por favor, tente novamente.'
        toast.error(errorMessage)
      }
    } catch (error: any) {
      console.error('Erro ao transferir consultas:', error)
      toast.error('Erro ao transferir consultas. Por favor, tente novamente.')
    } finally {
      setLoading(false)
    }
  }

  // Calcular intervalo médio entre consultas
  const calcularIntervaloMedio = () => {
    if (consultas.length < 2) return null

    const datas = consultas
      .map((c) => new Date(c.data_consulta).getTime())
      .sort((a, b) => a - b)

    const intervalos = []
    for (let i = 1; i < datas.length; i++) {
      const diff = datas[i] - datas[i - 1]
      const dias = Math.round(diff / (1000 * 60 * 60 * 24))
      intervalos.push(dias)
    }

    const media = intervalos.reduce((a, b) => a + b, 0) / intervalos.length
    return Math.round(media)
  }

  const intervaloMedio = calcularIntervaloMedio()

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-2xl max-h-[90vh] flex flex-col">
        <div className="sticky top-0 bg-white border-b border-gray-200 px-4 py-3 flex items-center justify-between z-10">
          <h2 className="text-lg font-bold text-gray-900">Transferir {consultas.length} Consulta(s)</h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition-colors"
            disabled={loading}
          >
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* Informações das consultas selecionadas */}
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
            <div className="flex items-start gap-2">
              <Info className="text-blue-600 mt-0.5 flex-shrink-0" size={18} />
              <div className="flex-1 min-w-0">
                <div className="text-sm text-blue-800">
                  <p className="font-medium mb-1">
                    <strong>{consultas.length}</strong> consulta(s) •{' '}
                    {(() => {
                      const especialidades = consultas
                        .map((c) => c.medico?.especialidade)
                        .filter((esp) => esp)
                        .filter((value, index, self) => self.indexOf(value) === index)
                      return especialidades.length > 0 ? especialidades.join(', ') : 'Sem especialidade'
                    })()}
                  </p>
                  {consultas.length <= 3 && (
                    <ul className="list-disc list-inside mt-1 text-xs space-y-0.5">
                      {consultas.map((consulta) => (
                        <li key={consulta.id} className="truncate">
                          {consulta.paciente?.nome || 'Paciente'} - {formatDate(consulta.data_consulta)}
                          {consulta.hora_consulta && ` ${formatTime(consulta.hora_consulta)}`}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Modo de transferência */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">
              Modo de Transferência <span className="text-red-500">*</span>
            </label>
            <div className="space-y-1.5">
              <label className="flex items-center gap-2 p-2 border border-gray-300 rounded-lg cursor-pointer hover:bg-gray-50">
                <input
                  type="radio"
                  name="modo"
                  value="mesma_data"
                  checked={modo === 'mesma_data'}
                  onChange={(e) => setModo(e.target.value as ModoTransferencia)}
                  className="w-4 h-4 text-blue-600"
                />
                <div className="flex-1">
                  <div className="font-medium text-sm">Mesma Data</div>
                  <div className="text-xs text-gray-500">Todas para a mesma data</div>
                </div>
              </label>

              <label className="flex items-center gap-2 p-2 border border-gray-300 rounded-lg cursor-pointer hover:bg-gray-50">
                <input
                  type="radio"
                  name="modo"
                  value="manter_intervalo"
                  checked={modo === 'manter_intervalo'}
                  onChange={(e) => setModo(e.target.value as ModoTransferencia)}
                  className="w-4 h-4 text-blue-600"
                />
                <div className="flex-1">
                  <div className="font-medium text-sm">Manter Intervalo</div>
                  <div className="text-xs text-gray-500">
                    {intervaloMedio ? `Intervalo médio: ${intervaloMedio} dias` : 'Preserva intervalo original'}
                  </div>
                </div>
              </label>

              <label className="flex items-center gap-2 p-2 border border-gray-300 rounded-lg cursor-pointer hover:bg-gray-50">
                <input
                  type="radio"
                  name="modo"
                  value="periodo"
                  checked={modo === 'periodo'}
                  onChange={(e) => setModo(e.target.value as ModoTransferencia)}
                  className="w-4 h-4 text-blue-600"
                />
                <div className="flex-1">
                  <div className="font-medium text-sm">Distribuir em Período</div>
                  <div className="text-xs text-gray-500">Distribui uniformemente</div>
                </div>
              </label>
            </div>
          </div>

          {/* Nova data */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">
              Nova Data <span className="text-red-500">*</span>
            </label>
            <input
              type="date"
              value={novaData}
              onChange={(e) => setNovaData(e.target.value)}
              min={hoje}
              required
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
            <p className="mt-1 text-xs text-gray-500">
              Horários originais serão preservados
            </p>
          </div>

          {/* Médico Destino (Opcional) */}
          {especialidade && hospitalId && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">
                Médico Destino <span className="text-gray-500 font-normal text-xs">(Opcional)</span>
              </label>
              {loadingMedicos ? (
                <div className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg bg-gray-50 flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin text-gray-400" />
                  <span className="text-xs text-gray-500">Carregando...</span>
                </div>
              ) : (
                <select
                  value={medicoDestinoId}
                  onChange={(e) => setMedicoDestinoId(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white"
                  disabled={hospitaisUnicos.size > 1}
                >
                  <option value="">Manter médicos originais</option>
                  {medicosDisponiveis.map((medico) => (
                    <option key={medico.id} value={medico.id}>
                      {medico.crm ? `N ordem: ${medico.crm} - ` : ''}{medico.nome}
                    </option>
                  ))}
                </select>
              )}
              {hospitaisUnicos.size > 1 && (
                <p className="mt-1 text-xs text-red-600 font-medium">
                  ⚠️ Hospitais diferentes detectados
                </p>
              )}
            </div>
          )}

          {modo === 'manter_intervalo' && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">
                Intervalo (dias) <span className="text-gray-500 font-normal text-xs">(Opcional)</span>
              </label>
              <input
                type="number"
                value={intervaloDias}
                onChange={(e) => setIntervaloDias(e.target.value)}
                min="1"
                placeholder={intervaloMedio ? `Padrão: ${intervaloMedio} dias` : 'Ex: 7, 15, 30'}
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
              <p className="mt-1 text-xs text-gray-500">
                Vazio = manter intervalo original
              </p>
            </div>
          )}

          {modo === 'periodo' && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">
                Data Final <span className="text-red-500">*</span>
              </label>
              <input
                type="date"
                value={dataFim}
                onChange={(e) => setDataFim(e.target.value)}
                min={novaData || hoje}
                required
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
              <p className="mt-1 text-xs text-gray-500">
                Distribuição uniforme entre as datas
              </p>
            </div>
          )}

          {/* Observações */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">
              Observações <span className="text-gray-500 font-normal text-xs">(Opcional)</span>
            </label>
            <textarea
              value={observacoes}
              onChange={(e) => setObservacoes(e.target.value)}
              rows={2}
              placeholder="Motivo da transferência..."
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 resize-none"
            />
          </div>

          {/* Avisos */}
          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-2.5">
            <div className="flex items-start gap-2">
              <AlertCircle className="text-yellow-600 mt-0.5 flex-shrink-0" size={16} />
              <div className="text-xs text-yellow-800">
                <p className="font-semibold mb-1">Atenção:</p>
                <ul className="list-disc list-inside space-y-0.5">
                  <li>Horários originais preservados</li>
                  <li>Transferência flexível (sem validar disponibilidade)</li>
                  <li>Notificação SMS automática</li>
                </ul>
              </div>
            </div>
          </div>

          {/* Botões */}
          <div className="flex gap-2 justify-end pt-3 border-t border-gray-200 sticky bottom-0 bg-white pb-2">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="px-3 py-1.5 text-sm text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-3 py-1.5 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
            >
              {loading ? (
                <>
                  <Loader2 className="animate-spin" size={16} />
                  Transferindo...
                </>
              ) : (
                <>
                  <ArrowRight size={16} />
                  Transferir
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

