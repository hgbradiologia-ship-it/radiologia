'use client'

import { useState } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { X, Calendar, Loader2, Users } from 'lucide-react'
import { API_URL } from '@/config/api'
import { toast } from '@/components/ui/Toast'

interface SolicitacaoExame {
  id: number
  paciente?: {
    nome: string
  }
  exame?: {
    nome: string
  }
}

interface AgendarExameModalProps {
  solicitacao?: SolicitacaoExame
  solicitacoes?: SolicitacaoExame[] // Para agendamento em massa
  onClose: () => void
  onSuccess: () => void
}

export default function AgendarExameModal({
  solicitacao,
  solicitacoes,
  onClose,
  onSuccess,
}: AgendarExameModalProps) {
  const { token } = useAuth()
  const [saving, setSaving] = useState(false)
  const isMassa = !!solicitacoes && solicitacoes.length > 0
  const solicitacaoBase = isMassa ? solicitacoes[0] : solicitacao

  const [formData, setFormData] = useState({
    data_agendamento_laboratorio: '',
    turno_agendamento: 'manha' as 'manha' | 'tarde' | 'noite',
  })

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!formData.data_agendamento_laboratorio) {
      toast.error('Selecione a data de agendamento')
      return
    }

    // Verificar se a data não é no passado
    const dataAgendamento = new Date(formData.data_agendamento_laboratorio)
    const hoje = new Date()
    hoje.setHours(0, 0, 0, 0)
    
    if (dataAgendamento < hoje) {
      toast.error('A data de agendamento não pode ser no passado')
      return
    }

    setSaving(true)

    try {
      const apiUrl = API_URL || 'http://localhost:8001/api'

      if (isMassa && solicitacoes) {
        // Agendamento em massa
        const response = await fetch(`${apiUrl}/triagem-laboratorio/massa`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            solicitacao_ids: solicitacoes.map(s => s.id),
            acao: 'agendar',
            data_agendamento_laboratorio: formData.data_agendamento_laboratorio,
            turno_agendamento: formData.turno_agendamento,
          }),
        })

        if (response.ok) {
          const data = await response.json()
          toast.success(data.message || `${solicitacoes.length} exame(s) agendado(s) com sucesso!`)
          onSuccess()
          setTimeout(() => onClose(), 300)
        } else {
          const errorData = await response.json()
          toast.error(errorData.message || 'Erro ao agendar exames')
        }
      } else if (solicitacao) {
        // Agendamento individual
        const response = await fetch(`${apiUrl}/triagem-laboratorio/${solicitacao.id}/agendar`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            data_agendamento_laboratorio: formData.data_agendamento_laboratorio,
            turno_agendamento: formData.turno_agendamento,
          }),
        })

        if (response.ok) {
          toast.success('Exame agendado com sucesso!')
          onSuccess()
          setTimeout(() => onClose(), 300)
        } else {
          const errorData = await response.json()
          toast.error(errorData.message || 'Erro ao agendar exame')
        }
      }
    } catch (error) {
      toast.error('Erro ao agendar exame')
    } finally {
      setSaving(false)
    }
  }

  if (!solicitacaoBase) {
    return null
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg max-w-md w-full shadow-xl">
        {/* Header */}
        <div className="border-b border-gray-200 p-4 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
              <Calendar className="w-5 h-5 text-blue-600" />
              {isMassa ? `Agendar ${solicitacoes?.length} Exame(s)` : 'Agendar Exame'}
            </h2>
            <p className="text-xs text-gray-500 mt-1">
              {isMassa 
                ? `${solicitacaoBase.paciente?.nome} • ${solicitacoes?.length} exame(s)`
                : `${solicitacaoBase.paciente?.nome} • ${solicitacaoBase.exame?.nome}`
              }
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Data de Agendamento <span className="text-red-500">*</span>
            </label>
            <input
              type="date"
              value={formData.data_agendamento_laboratorio}
              onChange={(e) => setFormData({ ...formData, data_agendamento_laboratorio: e.target.value })}
              min={new Date().toISOString().split('T')[0]}
              required
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Turno <span className="text-red-500">*</span>
            </label>
            <select
              value={formData.turno_agendamento}
              onChange={(e) => setFormData({ ...formData, turno_agendamento: e.target.value as 'manha' | 'tarde' | 'noite' })}
              required
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            >
              <option value="manha">Manhã</option>
              <option value="tarde">Tarde</option>
              <option value="noite">Noite</option>
            </select>
          </div>

          {/* Lista de exames se for em massa */}
          {isMassa && solicitacoes && (
            <div className="bg-gray-50 rounded-lg p-3 max-h-40 overflow-y-auto">
              <p className="text-xs font-medium text-gray-700 mb-2">Exames a agendar:</p>
              <ul className="space-y-1">
                {solicitacoes.map((sol) => (
                  <li key={sol.id} className="text-xs text-gray-600 flex items-center gap-2">
                    <span className="w-1.5 h-1.5 bg-blue-600 rounded-full"></span>
                    {sol.exame?.nome}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Botões */}
          <div className="flex justify-end gap-3 pt-4 border-t border-gray-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving || !formData.data_agendamento_laboratorio}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
            >
              {saving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Agendando...
                </>
              ) : (
                <>
                  <Calendar className="w-4 h-4" />
                  Agendar
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

