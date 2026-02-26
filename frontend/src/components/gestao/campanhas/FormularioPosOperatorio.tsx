'use client'

import { useState, useEffect } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { API_URL } from '@/config/api'
import { toast } from '@/components/ui/Toast'
import { Save, Loader, FileText, Heart, Activity, Thermometer, AlertTriangle } from 'lucide-react'

interface FormularioPosOperatorioProps {
  consulta: any
  onClose: () => void
  onSuccess: () => void
  readOnly?: boolean
}

export default function FormularioPosOperatorio({ consulta, onClose, onSuccess, readOnly = false }: FormularioPosOperatorioProps) {
  const { token } = useAuth()
  const [loading, setLoading] = useState(false)
  const [formData, setFormData] = useState({
    observacoes: '',
    complicacoes: '',
    evolucao: '',
    pressao_arterial: '',
    frequencia_cardiaca: '',
    temperatura: '',
    data: '',
    hora: '',
  })

  useEffect(() => {
    if (consulta) {
      const dataPosOp = consulta.pos_operatorio_data ? new Date(consulta.pos_operatorio_data) : null
      
      setFormData({
        observacoes: consulta.pos_operatorio_observacoes || '',
        complicacoes: consulta.pos_operatorio_complicacoes || '',
        evolucao: consulta.pos_operatorio_evolucao || '',
        pressao_arterial: consulta.pos_operatorio_pressao_arterial || '',
        frequencia_cardiaca: consulta.pos_operatorio_frequencia_cardiaca || '',
        temperatura: consulta.pos_operatorio_temperatura || '',
        data: dataPosOp ? dataPosOp.toISOString().split('T')[0] : '',
        hora: dataPosOp ? dataPosOp.toTimeString().substring(0, 5) : '',
      })
    }
  }, [consulta])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)

    try {
      // Preparar dados de data/hora
      const pos_operatorio_data = formData.data && formData.hora 
        ? `${formData.data}T${formData.hora}:00` 
        : null

      const apiUrl = API_URL
      const response = await fetch(`${apiUrl}/consultas/${consulta.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          pos_operatorio_observacoes: formData.observacoes,
          pos_operatorio_complicacoes: formData.complicacoes,
          pos_operatorio_evolucao: formData.evolucao,
          pos_operatorio_pressao_arterial: formData.pressao_arterial,
          pos_operatorio_frequencia_cardiaca: formData.frequencia_cardiaca,
          pos_operatorio_temperatura: formData.temperatura,
          pos_operatorio_data: pos_operatorio_data,
        }),
      })

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.message || 'Erro ao salvar dados do pós-operatório')
      }

      toast.success('Dados do pós-operatório salvos com sucesso!')
      setTimeout(() => onSuccess(), 500)
    } catch (err: any) {
      toast.error(err.message || 'Erro ao salvar dados do pós-operatório')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="bg-white rounded-lg shadow-lg max-w-4xl w-full max-h-[90vh] overflow-y-auto border-t-4 border-green-600">
      <div className="border-b border-gray-200 px-6 py-4 flex justify-between items-center sticky top-0 bg-white z-10">
        <div>
          <h2 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
            <Activity className="w-5 h-5 text-indigo-600" />
            Formulário de Pós-operatório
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
        {/* Data do Acompanhamento */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1 flex items-center gap-1">
            <Activity className="w-4 h-4 text-gray-500" />
            Data e Hora do Acompanhamento
          </label>
          <div className="grid grid-cols-2 gap-2">
            <input
              type="date"
              value={formData.data}
              onChange={(e) => !readOnly && setFormData({ ...formData, data: e.target.value })}
              disabled={readOnly}
              className={`px-3 py-2 border border-gray-300 rounded-lg focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 outline-none text-sm ${readOnly ? 'bg-gray-50 cursor-not-allowed' : ''}`}
            />
            <input
              type="time"
              value={formData.hora}
              onChange={(e) => !readOnly && setFormData({ ...formData, hora: e.target.value })}
              disabled={readOnly}
              className={`px-3 py-2 border border-gray-300 rounded-lg focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 outline-none text-sm ${readOnly ? 'bg-gray-50 cursor-not-allowed' : ''}`}
            />
          </div>
        </div>

        {/* Sinais Vitais */}
        <div className="space-y-4">
          <div className="flex items-center gap-2 mb-3">
            <Heart className="w-5 h-5 text-indigo-600" />
            <h3 className="text-base font-semibold text-gray-900">Sinais Vitais</h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1 flex items-center gap-1">
                <Heart className="w-4 h-4 text-red-500" />
                Pressão Arterial
              </label>
              <input
                type="text"
                value={formData.pressao_arterial}
                onChange={(e) => !readOnly && setFormData({ ...formData, pressao_arterial: e.target.value })}
                disabled={readOnly}
                readOnly={readOnly}
                className={`w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 outline-none text-sm ${readOnly ? 'bg-gray-50 cursor-not-allowed' : ''}`}
                placeholder="Ex: 120/80"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1 flex items-center gap-1">
                <Heart className="w-4 h-4 text-red-500" />
                FC (bpm)
              </label>
              <input
                type="text"
                value={formData.frequencia_cardiaca}
                onChange={(e) => !readOnly && setFormData({ ...formData, frequencia_cardiaca: e.target.value })}
                disabled={readOnly}
                readOnly={readOnly}
                className={`w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 outline-none text-sm ${readOnly ? 'bg-gray-50 cursor-not-allowed' : ''}`}
                placeholder="Ex: 72"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1 flex items-center gap-1">
                <Thermometer className="w-4 h-4 text-orange-500" />
                Temperatura (°C)
              </label>
              <input
                type="text"
                value={formData.temperatura}
                onChange={(e) => !readOnly && setFormData({ ...formData, temperatura: e.target.value })}
                disabled={readOnly}
                readOnly={readOnly}
                className={`w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 outline-none text-sm ${readOnly ? 'bg-gray-50 cursor-not-allowed' : ''}`}
                placeholder="Ex: 36.5"
              />
            </div>
          </div>
        </div>

        {/* Evolução */}
        <div>
          <div className="flex items-center gap-2 mb-3">
            <FileText className="w-5 h-5 text-indigo-600" />
            <h3 className="text-base font-semibold text-gray-900">Evolução do Paciente</h3>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Evolução <span className="text-red-500">*</span>
            </label>
            <textarea
              value={formData.evolucao}
              onChange={(e) => !readOnly && setFormData({ ...formData, evolucao: e.target.value })}
              required={!readOnly}
              disabled={readOnly}
              readOnly={readOnly}
              rows={4}
              className={`w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 outline-none resize-none text-sm ${readOnly ? 'bg-gray-50 cursor-not-allowed' : ''}`}
              placeholder="Descreva a evolução do paciente no pós-operatório..."
            />
          </div>
        </div>

        {/* Complicações */}
        <div>
          <div className="flex items-center gap-2 mb-3">
            <AlertTriangle className="w-5 h-5 text-red-600" />
            <h3 className="text-base font-semibold text-gray-900">Complicações</h3>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Complicações Pós-operatórias
            </label>
            <textarea
              value={formData.complicacoes}
              onChange={(e) => !readOnly && setFormData({ ...formData, complicacoes: e.target.value })}
              disabled={readOnly}
              readOnly={readOnly}
              rows={3}
              className={`w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 outline-none resize-none text-sm ${readOnly ? 'bg-gray-50 cursor-not-allowed' : ''}`}
              placeholder="Descreva qualquer complicação observada (deixe em branco se não houver complicações)..."
            />
          </div>
        </div>

        {/* Observações */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Observações Adicionais
          </label>
          <textarea
            value={formData.observacoes}
            onChange={(e) => !readOnly && setFormData({ ...formData, observacoes: e.target.value })}
            disabled={readOnly}
            readOnly={readOnly}
            rows={3}
            className={`w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 outline-none resize-none text-sm ${readOnly ? 'bg-gray-50 cursor-not-allowed' : ''}`}
            placeholder="Observações adicionais sobre o pós-operatório..."
          />
        </div>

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
              className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50 transition-colors text-sm font-medium flex items-center gap-2"
            >
              {loading ? (
                <>
                  <Loader className="w-4 h-4 animate-spin" />
                  Salvando...
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  Salvar Dados do Pós-operatório
                </>
              )}
            </button>
          )}
        </div>
      </form>
    </div>
  )
}

