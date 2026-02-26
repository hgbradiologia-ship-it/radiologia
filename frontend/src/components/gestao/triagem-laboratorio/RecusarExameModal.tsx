'use client'

import { useState } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { X, Ban, Loader2, Users, AlertTriangle } from 'lucide-react'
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

interface RecusarExameModalProps {
  solicitacao?: SolicitacaoExame
  solicitacoes?: SolicitacaoExame[] // Para recusa em massa
  onClose: () => void
  onSuccess: () => void
}

export default function RecusarExameModal({
  solicitacao,
  solicitacoes,
  onClose,
  onSuccess,
}: RecusarExameModalProps) {
  const { token } = useAuth()
  const [saving, setSaving] = useState(false)
  const isMassa = !!solicitacoes && solicitacoes.length > 0
  const solicitacaoBase = isMassa ? solicitacoes[0] : solicitacao

  const [formData, setFormData] = useState({
    motivo_recusa: '',
  })

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!formData.motivo_recusa.trim()) {
      toast.error('Informe o motivo da recusa')
      return
    }

    if (formData.motivo_recusa.trim().length < 10) {
      toast.error('O motivo deve ter pelo menos 10 caracteres')
      return
    }

    setSaving(true)

    try {
      const apiUrl = API_URL || 'http://localhost:8001/api'

      if (isMassa && solicitacoes) {
        // Recusa em massa
        const response = await fetch(`${apiUrl}/triagem-laboratorio/massa`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            solicitacao_ids: solicitacoes.map(s => s.id),
            acao: 'recusar',
            motivo_recusa: formData.motivo_recusa.trim(),
          }),
        })

        if (response.ok) {
          const data = await response.json()
          toast.success(data.message || `${solicitacoes.length} exame(s) recusado(s) com sucesso!`)
          onSuccess()
          setTimeout(() => onClose(), 300)
        } else {
          const errorData = await response.json()
          toast.error(errorData.message || 'Erro ao recusar exames')
        }
      } else if (solicitacao) {
        // Recusa individual
        const response = await fetch(`${apiUrl}/triagem-laboratorio/${solicitacao.id}/recusar`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            motivo_recusa: formData.motivo_recusa.trim(),
          }),
        })

        if (response.ok) {
          toast.success('Exame recusado e encerrado com sucesso!')
          onSuccess()
          setTimeout(() => onClose(), 300)
        } else {
          const errorData = await response.json()
          toast.error(errorData.message || 'Erro ao recusar exame')
        }
      }
    } catch (error) {
      toast.error('Erro ao recusar exame')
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
              <Ban className="w-5 h-5 text-red-600" />
              {isMassa ? `Recusar ${solicitacoes?.length} Exame(s)` : 'Recusar Exame'}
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
          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3 flex items-start gap-2">
            <AlertTriangle className="w-5 h-5 text-yellow-600 flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-medium text-yellow-800">Atenção</p>
              <p className="text-xs text-yellow-700 mt-1">
                Ao recusar, o exame será marcado como &quot;Não Realizado - Indisponibilidade&quot; e a solicitação será encerrada.
                O médico será notificado sobre a recusa.
              </p>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Motivo da Recusa <span className="text-red-500">*</span>
            </label>
            <textarea
              value={formData.motivo_recusa}
              onChange={(e) => setFormData({ ...formData, motivo_recusa: e.target.value })}
              rows={5}
              placeholder="Ex: Exame não realizado neste hospital, falta de reagente, equipamento em manutenção..."
              required
              minLength={10}
              maxLength={500}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-red-500 resize-none"
            />
            <p className="text-xs text-gray-500 mt-1">
              {formData.motivo_recusa.length}/500 caracteres (mínimo: 10)
            </p>
          </div>

          {/* Lista de exames se for em massa */}
          {isMassa && solicitacoes && (
            <div className="bg-gray-50 rounded-lg p-3 max-h-40 overflow-y-auto">
              <p className="text-xs font-medium text-gray-700 mb-2">Exames a recusar:</p>
              <ul className="space-y-1">
                {solicitacoes.map((sol) => (
                  <li key={sol.id} className="text-xs text-gray-600 flex items-center gap-2">
                    <span className="w-1.5 h-1.5 bg-red-600 rounded-full"></span>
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
              disabled={saving || !formData.motivo_recusa.trim() || formData.motivo_recusa.trim().length < 10}
              className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
            >
              {saving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Recusando...
                </>
              ) : (
                <>
                  <Ban className="w-4 h-4" />
                  Recusar e Encerrar
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

