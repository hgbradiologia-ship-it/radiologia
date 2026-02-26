'use client'

import { useEffect, useState } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { useRouter } from 'next/navigation'
import { Loader2, Globe, CheckCircle, XCircle } from 'lucide-react'
import { API_URL } from '@/config/api'
import { toast } from '@/components/ui/Toast'
import { api } from '@/utils/api'

export default function SistemaMultiprovinciaPage() {
  const { user, token, loading: authLoading } = useAuth()
  const router = useRouter()
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [sistemaMultiprovincia, setSistemaMultiprovincia] = useState(false)

  useEffect(() => {
    if (!authLoading && !user) {
      router.push('/gestao/login')
    } else if (user && user.role !== 'admin_master') {
      router.push('/gestao/dashboard')
    }
  }, [user, authLoading, router])

  useEffect(() => {
    if (token && user?.role === 'admin_master') {
      fetchConfiguracao()
    }
  }, [token, user])

  const fetchConfiguracao = async () => {
    try {
      setLoading(true)
      const apiUrl = API_URL || 'http://localhost:8001/api'
      const response = await fetch(`${apiUrl}/configuracoes-sistema/sistema_multiprovincia`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      
      if (response.ok) {
        const data = await response.json()
        const valor = data.valor === true || data.valor === 'true' || data.valor === 1 || data.valor === '1'
        setSistemaMultiprovincia(valor)
      } else if (response.status === 404) {
        // Configuração não existe ainda, usar padrão (false)
        setSistemaMultiprovincia(false)
      }
    } catch (error) {
      console.error('Erro ao buscar configuração:', error)
      toast.error('Erro ao carregar configuração')
    } finally {
      setLoading(false)
    }
  }

  const handleSave = async () => {
    try {
      setSaving(true)
      const apiUrl = API_URL || 'http://localhost:8001/api'
      const response = await fetch(`${apiUrl}/configuracoes-sistema/sistema_multiprovincia`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          valor: sistemaMultiprovincia ? 'true' : 'false',
          tipo: 'boolean',
          descricao: 'Define se o sistema funciona em todas as províncias. Se ativado, no portal de agendamento será necessário primeiro selecionar a província antes de escolher o hospital central.',
        }),
      })

      if (response.ok) {
        toast.success('Configuração salva com sucesso!')
      } else {
        const errorData = await response.json().catch(() => ({}))
        throw new Error(errorData.message || 'Erro ao salvar configuração')
      }
    } catch (error: any) {
      console.error('Erro ao salvar configuração:', error)
      toast.error(error.message || 'Erro ao salvar configuração')
    } finally {
      setSaving(false)
    }
  }

  if (authLoading || loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="w-8 h-8 animate-spin text-green-600" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Sistema Multi-Província</h1>
          <p className="text-gray-600 mt-1">
            Configure se o sistema deve funcionar em todas as províncias
          </p>
        </div>
      </div>

      <div className="bg-white rounded-lg shadow-lg p-6 border border-gray-200">
        <div className="flex items-start gap-4">
          <div className="flex-shrink-0">
            <Globe className="w-12 h-12 text-blue-600" />
          </div>
          <div className="flex-1">
            <h2 className="text-xl font-bold mb-2">Funcionamento Multi-Província</h2>
            <p className="text-gray-600 mb-4">
              Quando ativado, o sistema permite que pacientes de diferentes províncias agendem consultas.
              No portal de agendamento, será necessário primeiro selecionar a província antes de escolher o hospital central.
            </p>

            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6">
              <h3 className="font-semibold text-blue-900 mb-2">Como funciona:</h3>
              <ul className="list-disc list-inside space-y-1 text-sm text-blue-800">
                <li>Se <strong>ATIVADO</strong>: No portal, primeiro seleciona-se a província, depois aparecem apenas os hospitais centrais daquela província</li>
                <li>Se <strong>DESATIVADO</strong>: No portal, aparecem todos os hospitais centrais diretamente (comportamento atual)</li>
              </ul>
            </div>

            <div className="flex items-center gap-4 mb-6">
              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={sistemaMultiprovincia}
                  onChange={(e) => setSistemaMultiprovincia(e.target.checked)}
                  className="w-5 h-5 text-green-600 focus:ring-green-500 rounded"
                />
                <div className="flex items-center gap-2">
                  {sistemaMultiprovincia ? (
                    <>
                      <CheckCircle className="w-6 h-6 text-green-600" />
                      <span className="text-lg font-semibold text-green-700">Sistema Multi-Província ATIVADO</span>
                    </>
                  ) : (
                    <>
                      <XCircle className="w-6 h-6 text-gray-400" />
                      <span className="text-lg font-semibold text-gray-600">Sistema Multi-Província DESATIVADO</span>
                    </>
                  )}
                </div>
              </label>
            </div>

            <div className="flex gap-2">
              <button
                onClick={handleSave}
                disabled={saving}
                className="flex items-center gap-2 bg-green-600 text-white px-6 py-3 rounded-lg hover:bg-green-700 disabled:opacity-50 transition"
              >
                {saving ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    Salvando...
                  </>
                ) : (
                  <>
                    <CheckCircle className="w-5 h-5" />
                    Salvar Configuração
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
        <h3 className="font-semibold text-yellow-900 mb-2">⚠️ Importante:</h3>
        <p className="text-sm text-yellow-800">
          Certifique-se de que todos os hospitais centrais tenham uma província associada antes de ativar esta funcionalidade.
          Hospitais sem província não aparecerão no portal quando esta opção estiver ativada.
        </p>
      </div>
    </div>
  )
}

