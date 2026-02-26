'use client'

import { useState, useEffect } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { API_URL } from '@/config/api'
import { toast } from '@/components/ui/Toast'
import { Save, Loader, Scissors, Clock, User, Stethoscope } from 'lucide-react'

interface FormularioCirurgiaProps {
  consulta: any
  onClose: () => void
  onSuccess: () => void
  readOnly?: boolean
  campanhaId?: number
  onStatusUpdate?: (status: string) => void
}

export default function FormularioCirurgia({ consulta, onClose, onSuccess, readOnly = false, campanhaId, onStatusUpdate }: FormularioCirurgiaProps) {
  const { token } = useAuth()
  const [loading, setLoading] = useState(false)
  const [statusCirurgia, setStatusCirurgia] = useState<string>(consulta?.status_cirurgia || 'pendente')
  const [formData, setFormData] = useState({
    procedimento: '',
    tecnica: '',
    anestesia: '',
    observacoes: '',
    data_inicio: '',
    hora_inicio: '',
    data_fim: '',
    hora_fim: '',
    medico_cirurgiao: '',
    anestesista: '',
  })

  useEffect(() => {
    if (consulta) {
      const dataInicio = consulta.cirurgia_data_inicio ? new Date(consulta.cirurgia_data_inicio) : null
      const dataFim = consulta.cirurgia_data_fim ? new Date(consulta.cirurgia_data_fim) : null
      
      setFormData({
        procedimento: consulta.cirurgia_procedimento || '',
        tecnica: consulta.cirurgia_tecnica || '',
        anestesia: consulta.cirurgia_anestesia || '',
        observacoes: consulta.cirurgia_observacoes || '',
        data_inicio: dataInicio ? dataInicio.toISOString().split('T')[0] : '',
        hora_inicio: dataInicio ? dataInicio.toTimeString().substring(0, 5) : '',
        data_fim: dataFim ? dataFim.toISOString().split('T')[0] : '',
        hora_fim: dataFim ? dataFim.toTimeString().substring(0, 5) : '',
        medico_cirurgiao: consulta.cirurgia_medico_cirurgiao || '',
        anestesista: consulta.cirurgia_anestesista || '',
      })
      
      // Inicializar status da cirurgia se disponível
      if (consulta.status_cirurgia) {
        setStatusCirurgia(consulta.status_cirurgia)
      }
    }
  }, [consulta])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)

    try {
      // Preparar dados de data/hora
      const cirurgia_data_inicio = formData.data_inicio && formData.hora_inicio 
        ? `${formData.data_inicio}T${formData.hora_inicio}:00` 
        : null
      const cirurgia_data_fim = formData.data_fim && formData.hora_fim 
        ? `${formData.data_fim}T${formData.hora_fim}:00` 
        : null

      const apiUrl = API_URL
      
      // Primeiro, salvar os dados da cirurgia na consulta
      const response = await fetch(`${apiUrl}/consultas/${consulta.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          cirurgia_procedimento: formData.procedimento,
          cirurgia_tecnica: formData.tecnica,
          cirurgia_anestesia: formData.anestesia,
          cirurgia_observacoes: formData.observacoes,
          cirurgia_data_inicio: cirurgia_data_inicio,
          cirurgia_data_fim: cirurgia_data_fim,
          cirurgia_medico_cirurgiao: formData.medico_cirurgiao,
          cirurgia_anestesista: formData.anestesista,
        }),
      })

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.message || 'Erro ao salvar dados da cirurgia')
      }

      // Se houver campanhaId, atualizar o status da cirurgia na campanha
      if (campanhaId && statusCirurgia) {
        try {
          const faseResponse = await fetch(`${apiUrl}/campanhas/${campanhaId}/consultas/${consulta.id}/fase`, {
            method: 'PUT',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({
              fase: 'cirurgia',
              status_cirurgia: statusCirurgia,
            }),
          })

          if (faseResponse.ok && onStatusUpdate) {
            onStatusUpdate(statusCirurgia)
          }
        } catch (error) {
          console.error('Erro ao atualizar status da cirurgia:', error)
          // Não falha o processo se apenas a atualização de status falhar
        }
      }

      toast.success('Dados da cirurgia salvos com sucesso!')
      setTimeout(() => onSuccess(), 500)
    } catch (err: any) {
      toast.error(err.message || 'Erro ao salvar dados da cirurgia')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="bg-white rounded-lg shadow-lg max-w-4xl w-full max-h-[90vh] overflow-y-auto border-t-4 border-green-600">
      <div className="border-b border-gray-200 px-6 py-4 flex justify-between items-center sticky top-0 bg-white z-10">
        <div>
          <h2 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
            <Scissors className="w-5 h-5 text-purple-600" />
            Formulário de Cirurgia
          </h2>
          <p className="text-sm text-gray-500 mt-0.5">
            {consulta.paciente?.nome} - NIF: {consulta.paciente?.nif}
          </p>
        </div>
        <button
          onClick={onClose}
          className="text-gray-400 hover:text-gray-600 transition-colors text-2xl leading-none"
        >
          ×
        </button>
      </div>

      <form onSubmit={handleSubmit} className="p-6 space-y-6">
        {/* Informações da Cirurgia */}
        <div className="space-y-4">
          <div className="flex items-center gap-2 mb-3">
            <Scissors className="w-5 h-5 text-purple-600" />
            <h3 className="text-base font-semibold text-gray-900">Informações da Cirurgia</h3>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Procedimento Cirúrgico <span className="text-red-500">*</span>
            </label>
            <textarea
              value={formData.procedimento}
              onChange={(e) => !readOnly && setFormData({ ...formData, procedimento: e.target.value })}
              required={!readOnly}
              disabled={readOnly}
              readOnly={readOnly}
              rows={3}
              className={`w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-1 focus:ring-purple-500 focus:border-purple-500 outline-none resize-none text-sm ${readOnly ? 'bg-gray-50 cursor-not-allowed' : ''}`}
              placeholder="Descreva o procedimento cirúrgico realizado..."
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Técnica Cirúrgica Utilizada
            </label>
            <textarea
              value={formData.tecnica}
              onChange={(e) => !readOnly && setFormData({ ...formData, tecnica: e.target.value })}
              disabled={readOnly}
              readOnly={readOnly}
              rows={2}
              className={`w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-1 focus:ring-purple-500 focus:border-purple-500 outline-none resize-none text-sm ${readOnly ? 'bg-gray-50 cursor-not-allowed' : ''}`}
              placeholder="Descreva a técnica cirúrgica utilizada..."
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Tipo de Anestesia <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={formData.anestesia}
              onChange={(e) => !readOnly && setFormData({ ...formData, anestesia: e.target.value })}
              required={!readOnly}
              disabled={readOnly}
              readOnly={readOnly}
              className={`w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-1 focus:ring-purple-500 focus:border-purple-500 outline-none text-sm ${readOnly ? 'bg-gray-50 cursor-not-allowed' : ''}`}
              placeholder="Ex: Geral, Regional, Local..."
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1 flex items-center gap-1">
                <Clock className="w-4 h-4 text-gray-500" />
                Data e Hora de Início
              </label>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="date"
                  value={formData.data_inicio}
                  onChange={(e) => !readOnly && setFormData({ ...formData, data_inicio: e.target.value })}
                  disabled={readOnly}
                  className={`px-3 py-2 border border-gray-300 rounded-lg focus:ring-1 focus:ring-purple-500 focus:border-purple-500 outline-none text-sm ${readOnly ? 'bg-gray-50 cursor-not-allowed' : ''}`}
                />
                <input
                  type="time"
                  value={formData.hora_inicio}
                  onChange={(e) => !readOnly && setFormData({ ...formData, hora_inicio: e.target.value })}
                  disabled={readOnly}
                  className={`px-3 py-2 border border-gray-300 rounded-lg focus:ring-1 focus:ring-purple-500 focus:border-purple-500 outline-none text-sm ${readOnly ? 'bg-gray-50 cursor-not-allowed' : ''}`}
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1 flex items-center gap-1">
                <Clock className="w-4 h-4 text-gray-500" />
                Data e Hora de Término
              </label>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="date"
                  value={formData.data_fim}
                  onChange={(e) => !readOnly && setFormData({ ...formData, data_fim: e.target.value })}
                  disabled={readOnly}
                  className={`px-3 py-2 border border-gray-300 rounded-lg focus:ring-1 focus:ring-purple-500 focus:border-purple-500 outline-none text-sm ${readOnly ? 'bg-gray-50 cursor-not-allowed' : ''}`}
                />
                <input
                  type="time"
                  value={formData.hora_fim}
                  onChange={(e) => !readOnly && setFormData({ ...formData, hora_fim: e.target.value })}
                  disabled={readOnly}
                  className={`px-3 py-2 border border-gray-300 rounded-lg focus:ring-1 focus:ring-purple-500 focus:border-purple-500 outline-none text-sm ${readOnly ? 'bg-gray-50 cursor-not-allowed' : ''}`}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Equipe Médica */}
        <div className="space-y-4">
          <div className="flex items-center gap-2 mb-3">
            <User className="w-5 h-5 text-purple-600" />
            <h3 className="text-base font-semibold text-gray-900">Equipe Médica</h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1 flex items-center gap-1">
                <Stethoscope className="w-4 h-4 text-gray-500" />
                Médico Cirurgião Responsável
              </label>
              <input
                type="text"
                value={formData.medico_cirurgiao}
                onChange={(e) => !readOnly && setFormData({ ...formData, medico_cirurgiao: e.target.value })}
                disabled={readOnly}
                readOnly={readOnly}
                className={`w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-1 focus:ring-purple-500 focus:border-purple-500 outline-none text-sm ${readOnly ? 'bg-gray-50 cursor-not-allowed' : ''}`}
                placeholder="Nome do médico cirurgião..."
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1 flex items-center gap-1">
                <Stethoscope className="w-4 h-4 text-gray-500" />
                Anestesista Responsável
              </label>
              <input
                type="text"
                value={formData.anestesista}
                onChange={(e) => !readOnly && setFormData({ ...formData, anestesista: e.target.value })}
                disabled={readOnly}
                readOnly={readOnly}
                className={`w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-1 focus:ring-purple-500 focus:border-purple-500 outline-none text-sm ${readOnly ? 'bg-gray-50 cursor-not-allowed' : ''}`}
                placeholder="Nome do anestesista..."
              />
            </div>
          </div>
        </div>

        {/* Observações */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Observações da Cirurgia
          </label>
          <textarea
            value={formData.observacoes}
            onChange={(e) => !readOnly && setFormData({ ...formData, observacoes: e.target.value })}
            disabled={readOnly}
            readOnly={readOnly}
            rows={4}
            className={`w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-1 focus:ring-purple-500 focus:border-purple-500 outline-none resize-none text-sm ${readOnly ? 'bg-gray-50 cursor-not-allowed' : ''}`}
            placeholder="Observações adicionais sobre a cirurgia..."
          />
        </div>

        {/* Status da Cirurgia (apenas se não for readOnly e tiver campanhaId) */}
        {!readOnly && campanhaId && (
          <div className="bg-purple-50 border border-purple-200 rounded-lg p-4">
            <label className="block text-sm font-semibold text-gray-900 mb-2">
              Status da Cirurgia
            </label>
            <select
              value={statusCirurgia}
              onChange={(e) => setStatusCirurgia(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-purple-500 outline-none text-sm bg-white"
            >
              <option value="pendente">Aguardando</option>
              <option value="agendada">Agendada</option>
              <option value="em_andamento">Em Andamento</option>
              <option value="concluida">Concluída</option>
              <option value="cancelada">Cancelada</option>
            </select>
            {statusCirurgia === 'concluida' && (
              <p className="text-xs text-green-700 mt-2 flex items-center gap-1">
                <span>✓</span> Após salvar, você poderá avançar para a fase de Pós-operatório
              </p>
            )}
          </div>
        )}

        {/* Actions */}
        <div className="flex gap-2 justify-end pt-4 border-t border-gray-200">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors text-sm font-medium"
          >
            {readOnly ? 'Fechar' : 'Cancelar'}
          </button>
          {!readOnly && (
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 disabled:opacity-50 transition-colors text-sm font-medium flex items-center gap-2"
            >
              {loading ? (
                <>
                  <Loader className="w-4 h-4 animate-spin" />
                  Salvando...
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  Salvar Dados da Cirurgia
                </>
              )}
            </button>
          )}
        </div>
      </form>
    </div>
  )
}

