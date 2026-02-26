'use client'

import { useState, useEffect } from 'react'
import { Settings, Save, Loader, CheckCircle, AlertCircle } from 'lucide-react'
import { useAuth } from '@/hooks/useAuth'
import { API_URL } from '@/config/api'
import { toast } from '@/components/ui/Toast'

interface ConfiguracaoSistema {
  id: number
  chave: string
  valor: boolean | string | number
  tipo: string
  descricao: string
}

export default function AgendamentoConfigPage() {
  const { token } = useAuth()
  const [loading, setLoading] = useState(false)
  const [loadingData, setLoadingData] = useState(true)
  const [atribuicaoManual, setAtribuicaoManual] = useState(false)

  useEffect(() => {
    if (token) {
      fetchConfiguracao()
    }
  }, [token])

  const fetchConfiguracao = async () => {
    try {
      setLoadingData(true)
      const response = await fetch(`${API_URL || 'http://localhost:8001/api'}/configuracoes-sistema/atribuicao_medico_manual`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      
      if (response.ok) {
        const data = await response.json()
        setAtribuicaoManual(data.valor === true || data.valor === 'true')
      } else if (response.status === 404) {
        // Configuração não existe ainda, usar valor padrão (false)
        setAtribuicaoManual(false)
      } else {
        console.error('Erro ao buscar configuração:', response.status)
        // Usar valor padrão em caso de erro
        setAtribuicaoManual(false)
      }
    } catch (error) {
      console.error('Erro ao buscar configuração:', error)
      // Usar valor padrão em caso de erro
      setAtribuicaoManual(false)
    } finally {
      setLoadingData(false)
    }
  }

  const handleSave = async () => {
    try {
      setLoading(true)
      const response = await fetch(`${API_URL || 'http://localhost:8001/api'}/configuracoes-sistema/atribuicao_medico_manual`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          valor: atribuicaoManual,
        }),
      })

      if (response.ok) {
        toast.success('Configuração salva com sucesso!')
      } else {
        const data = await response.json()
        toast.error(data.message || 'Erro ao salvar configuração')
      }
    } catch (error) {
      console.error('Erro ao salvar configuração:', error)
      toast.error('Erro ao salvar configuração')
    } finally {
      setLoading(false)
    }
  }

  if (loadingData) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader className="w-8 h-8 animate-spin text-green-600" />
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="bg-white rounded-lg border border-gray-200 p-6 mb-6">
          <div className="flex items-center gap-3 mb-2">
            <Settings className="w-6 h-6 text-green-600" />
            <h1 className="text-2xl font-bold text-gray-900">Configurações de Agendamento</h1>
          </div>
          <p className="text-sm text-gray-600">
            Configure como os médicos são atribuídos durante o agendamento de consultas
          </p>
        </div>

        {/* Configuração Principal */}
        <div className="bg-white rounded-lg border border-gray-200 p-6 mb-6">
          <div className="flex items-start justify-between mb-4">
            <div className="flex-1">
              <h2 className="text-lg font-semibold text-gray-900 mb-2">
                Atribuição de Médico
              </h2>
              <p className="text-sm text-gray-600 mb-4">
                Defina se o médico será atribuído automaticamente pelo sistema ou se o paciente/gestor poderá selecionar manualmente.
              </p>
            </div>
          </div>

          <div className="space-y-4">
            {/* Opção Automática */}
            <div
              onClick={() => setAtribuicaoManual(false)}
              className={`p-4 border-2 rounded-lg cursor-pointer transition-all ${
                !atribuicaoManual
                  ? 'border-green-500 bg-green-50'
                  : 'border-gray-200 bg-white hover:border-gray-300'
              }`}
            >
              <div className="flex items-start gap-3">
                <div className={`mt-1 w-5 h-5 rounded-full border-2 flex items-center justify-center ${
                  !atribuicaoManual
                    ? 'border-green-500 bg-green-500'
                    : 'border-gray-300'
                }`}>
                  {!atribuicaoManual && (
                    <div className="w-2 h-2 rounded-full bg-white"></div>
                  )}
                </div>
                <div className="flex-1">
                  <h3 className="font-semibold text-gray-900 mb-1">Atribuição Automática</h3>
                  <p className="text-sm text-gray-600">
                    O sistema atribui automaticamente um médico disponível da especialidade escolhida.
                    O paciente/gestor não seleciona o médico, apenas a especialidade e a data.
                  </p>
                  {!atribuicaoManual && (
                    <div className="mt-2 flex items-center gap-2 text-xs text-green-700">
                      <CheckCircle className="w-4 h-4" />
                      <span>Atualmente ativo</span>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Opção Manual */}
            <div
              onClick={() => setAtribuicaoManual(true)}
              className={`p-4 border-2 rounded-lg cursor-pointer transition-all ${
                atribuicaoManual
                  ? 'border-green-500 bg-green-50'
                  : 'border-gray-200 bg-white hover:border-gray-300'
              }`}
            >
              <div className="flex items-start gap-3">
                <div className={`mt-1 w-5 h-5 rounded-full border-2 flex items-center justify-center ${
                  atribuicaoManual
                    ? 'border-green-500 bg-green-500'
                    : 'border-gray-300'
                }`}>
                  {atribuicaoManual && (
                    <div className="w-2 h-2 rounded-full bg-white"></div>
                  )}
                </div>
                <div className="flex-1">
                  <h3 className="font-semibold text-gray-900 mb-1">Seleção Manual</h3>
                  <p className="text-sm text-gray-600 mb-2">
                    O paciente ou gestor seleciona o médico manualmente após escolher a especialidade.
                    O fluxo será: Paciente → Hospital → Especialidade → Médico → Calendário.
                  </p>
                  {atribuicaoManual && (
                    <div className="mt-2 flex items-center gap-2 text-xs text-green-700">
                      <CheckCircle className="w-4 h-4" />
                      <span>Atualmente ativo</span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Botão Salvar */}
          <div className="mt-6 flex justify-end">
            <button
              onClick={handleSave}
              disabled={loading}
              className="flex items-center gap-2 px-6 py-2.5 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed font-medium"
            >
              {loading ? (
                <>
                  <Loader className="w-4 h-4 animate-spin" />
                  Salvando...
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  Salvar Configuração
                </>
              )}
            </button>
          </div>
        </div>

        {/* Informações Adicionais */}
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-blue-600 mt-0.5 flex-shrink-0" />
            <div>
              <h3 className="font-semibold text-blue-900 mb-1">Como funciona?</h3>
              <ul className="text-sm text-blue-800 space-y-1 list-disc list-inside">
                <li><strong>Automática:</strong> O sistema escolhe o médico mais disponível da especialidade selecionada.</li>
                <li><strong>Manual:</strong> Após selecionar a especialidade, aparecerá uma lista de médicos dessa especialidade do hospital escolhido.</li>
                <li>A configuração afeta tanto o agendamento pelo portal quanto pelo painel de gestão.</li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

