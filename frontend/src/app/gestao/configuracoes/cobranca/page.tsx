'use client'

import { useEffect, useState } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { useRouter } from 'next/navigation'
import { Loader2, DollarSign, Save, CheckCircle, XCircle, Building2, Info } from 'lucide-react'
import { API_URL } from '@/config/api'
import { toast } from '@/components/ui/Toast'

interface CobrancaConfig {
  hospital_cobra_consulta: boolean
  rupe_api_username: string
  rupe_api_password: string
  rupe_sistema_origem: string
}

interface Hospital {
  id: number
  nome: string
}

export default function CobrancaConfigPage() {
  const { user, token, loading: authLoading } = useAuth()
  const router = useRouter()
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [hospitais, setHospitais] = useState<Hospital[]>([])
  const [hospitalSelecionado, setHospitalSelecionado] = useState<number | null>(null)
  const [config, setConfig] = useState<CobrancaConfig>({
    hospital_cobra_consulta: false,
    rupe_api_username: '',
    rupe_api_password: '',
    rupe_sistema_origem: '',
  })

  useEffect(() => {
    if (!authLoading && !user) {
      router.push('/gestao/login')
    } else if (user && user.role !== 'admin' && user.role !== 'admin_master' && user.role !== 'gestor') {
      router.push('/gestao/dashboard')
    }
  }, [user, authLoading, router])

  useEffect(() => {
    if (user && token) {
      // Se for admin normal, usar automaticamente o hospital dele
      if (user.role === 'admin' && (user as any).hospital_id) {
        setHospitalSelecionado((user as any).hospital_id)
        fetchConfig()
      } else if (user.role === 'admin_master') {
        // Se for admin master, buscar hospitais e permitir seleção
        fetchHospitais()
        fetchConfig()
      } else {
        fetchConfig()
      }
    }
  }, [user, token])

  useEffect(() => {
    if (hospitalSelecionado !== null && token && user?.role === 'admin_master') {
      fetchConfig()
    }
  }, [hospitalSelecionado, token, user])

  const fetchHospitais = async () => {
    try {
      const response = await fetch(`${API_URL}/admin/hospitais?ativos=true`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      })

      if (response.ok) {
        const data = await response.json()
        const hospitaisList = Array.isArray(data) ? data : (data.data || [])
        setHospitais(hospitaisList.filter((h: any) => h.ativo !== false).map((h: any) => ({ id: h.id, nome: h.nome })))
        
        // Se for admin master, selecionar o primeiro hospital por padrão
        if (hospitaisList.length > 0) {
          setHospitalSelecionado(hospitaisList[0].id)
        }
      }
    } catch (error) {
      console.error('Erro ao buscar hospitais:', error)
    }
  }

  const fetchConfig = async () => {
    try {
      setLoading(true)
      
      // Determinar qual hospital usar
      let hospitalId = hospitalSelecionado
      if (user?.role === 'admin' && (user as any).hospital_id) {
        hospitalId = (user as any).hospital_id
      }

      const url = hospitalId 
        ? `${API_URL}/configuracoes-sistema?hospital_id=${hospitalId}`
        : `${API_URL}/configuracoes-sistema`

      const response = await fetch(url, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      })

      if (response.ok) {
        const data = await response.json()
        const configs = Array.isArray(data) ? data : []
        
        const cobrancaConfig = configs.find((c: any) => c.chave === 'hospital_cobra_consulta')
        const rupeUsernameConfig = configs.find((c: any) => c.chave === 'rupe_api_username')
        const rupePasswordConfig = configs.find((c: any) => c.chave === 'rupe_api_password')
        const rupeSistemaOrigemConfig = configs.find((c: any) => c.chave === 'rupe_sistema_origem')
        
        setConfig({
          hospital_cobra_consulta: cobrancaConfig?.valor === 'true' || cobrancaConfig?.valor === true || false,
          rupe_api_username: rupeUsernameConfig?.valor || '',
          rupe_api_password: rupePasswordConfig?.valor || '',
          rupe_sistema_origem: rupeSistemaOrigemConfig?.valor || '',
        })
      }
    } catch (error) {
      console.error('Erro ao buscar configurações:', error)
      toast.error('Erro ao carregar configurações')
    } finally {
      setLoading(false)
    }
  }

  const updateConfig = async (chave: string, valor: boolean | number | string) => {
    try {
      // Determinar qual hospital usar
      let hospitalId = hospitalSelecionado
      if (user?.role === 'admin' && (user as any).hospital_id) {
        hospitalId = (user as any).hospital_id
      }

      const response = await fetch(`${API_URL}/configuracoes-sistema/${chave}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          valor: valor.toString(),
          hospital_id: hospitalId || null,
        }),
      })

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))
        throw new Error(errorData.message || 'Erro ao atualizar configuração')
      }

      return true
    } catch (error: any) {
      console.error('Erro ao atualizar configuração:', error)
      throw error
    }
  }

  const handleSave = async () => {
    try {
      setSaving(true)

      await updateConfig('hospital_cobra_consulta', config.hospital_cobra_consulta)
      await updateConfig('rupe_api_username', config.rupe_api_username)
      await updateConfig('rupe_api_password', config.rupe_api_password)
      await updateConfig('rupe_sistema_origem', config.rupe_sistema_origem)

      toast.success('Configurações salvas com sucesso!')
    } catch (error: any) {
      toast.error(error.message || 'Erro ao salvar configurações')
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
    <div className="space-y-6 p-6">
      {/* Header */}
      <div className="bg-white rounded-lg border-2 border-gray-200 p-6 shadow-sm">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
              <DollarSign className="w-7 h-7 text-green-600" />
              Configurações de Cobrança
            </h1>
            <p className="text-sm text-gray-600 mt-1">
              Configure se o hospital cobra consultas e as regras de atendimento
            </p>
          </div>
        </div>
      </div>

      {/* Seleção de Hospital (apenas para admin_master) */}
      {user?.role === 'admin_master' && hospitais.length > 0 && (
        <div className="bg-white rounded-lg border-2 border-gray-200 p-4 shadow-sm">
          <div className="flex items-center gap-3">
            <Building2 className="w-5 h-5 text-gray-500" />
            <label className="text-sm font-medium text-gray-700">Hospital:</label>
            <select
              value={hospitalSelecionado || ''}
              onChange={(e) => setHospitalSelecionado(Number(e.target.value))}
              className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500 outline-none text-sm"
            >
              {hospitais.map((hospital) => (
                <option key={hospital.id} value={hospital.id}>
                  {hospital.nome}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}

      {/* Informação sobre o modo cobrança */}
      <div className="bg-blue-50 border-l-4 border-blue-500 p-4 rounded-lg">
        <div className="flex items-start gap-3">
          <Info className="w-5 h-5 text-blue-600 mt-0.5" />
          <div className="flex-1">
            <h3 className="text-sm font-semibold text-blue-900 mb-2">Como funciona o Modo Cobrança?</h3>
            <ul className="text-sm text-blue-800 space-y-1 list-disc list-inside">
              <li>Quando <strong>ativado</strong>: Apenas consultas com status &quot;Paga&quot; ou &quot;Pedido&quot; podem ser atendidas (marcadas como realizada)</li>
              <li>Quando <strong>ativado</strong>: Habilita as funcionalidades de RUPE (geração de RUPE para pagamento de consultas)</li>
              <li>Quando <strong>desativado</strong>: Todas as consultas podem ser atendidas, independente do status de pagamento, e RUPE não está disponível</li>
              <li>O modo cobrança é configurado por hospital</li>
              <li>Cada hospital pode ter suas próprias credenciais de API RUPE</li>
            </ul>
          </div>
        </div>
      </div>

      {/* Configurações */}
      <div className="bg-white rounded-lg border-2 border-gray-200 p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Configurações de Cobrança</h2>
        
        <div className="space-y-4">
          {/* Hospital Cobra Consulta */}
          <div className="flex items-center justify-between p-4 border border-gray-200 rounded-lg">
            <div className="flex-1">
              <label className="text-sm font-medium text-gray-700 block mb-1">
                Hospital Cobra Consulta
              </label>
              <p className="text-xs text-gray-500">
                Quando ativado, apenas consultas pagas ou marcadas como pedido podem ser atendidas. Também habilita as funcionalidades de RUPE.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setConfig({ ...config, hospital_cobra_consulta: !config.hospital_cobra_consulta })}
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                  config.hospital_cobra_consulta ? 'bg-green-600' : 'bg-gray-300'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                    config.hospital_cobra_consulta ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
              {config.hospital_cobra_consulta ? (
                <CheckCircle className="w-5 h-5 text-green-600" />
              ) : (
                <XCircle className="w-5 h-5 text-gray-400" />
              )}
            </div>
          </div>

          {/* Configurações de RUPE - Apenas se hospital cobra */}
          {config.hospital_cobra_consulta && (
            <>
              <div className="border-t border-gray-300 pt-4 mt-4">
                <h3 className="text-md font-semibold text-gray-900 mb-4 flex items-center gap-2">
                  <DollarSign className="w-5 h-5 text-green-600" />
                  Configurações da API RUPE
                </h3>
                <p className="text-xs text-gray-500 mb-4">
                  Configure as credenciais e sistema origem da API RUPE para este hospital. Cada hospital pode ter suas próprias configurações.
                </p>
              </div>

              {/* Sistema Origem RUPE (OBRIGATÓRIO) */}
              <div className="p-4 border border-gray-200 rounded-lg bg-yellow-50">
                <label className="text-sm font-medium text-gray-700 block mb-2">
                  Sistema Origem <span className="text-red-600">*</span>
                </label>
                <input
                  type="text"
                  value={config.rupe_sistema_origem}
                  onChange={(e) => setConfig({ ...config, rupe_sistema_origem: e.target.value.toUpperCase() })}
                  placeholder="Ex: HGBA, HGBC, HGBN"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500 outline-none text-sm uppercase"
                  maxLength={10}
                />
                <p className="text-xs text-gray-600 mt-1 font-medium">
                  <span className="text-red-600">OBRIGATÓRIO:</span> Código do sistema origem para este hospital (ex: HGBA, HGBC, HGBN). Usado para gerar idOrigem no formato: SISTEMA000001
                </p>
              </div>

              {/* Usuário RUPE API */}
              <div className="p-4 border border-gray-200 rounded-lg">
                <label className="text-sm font-medium text-gray-700 block mb-2">
                  Usuário da API RUPE
                </label>
                <input
                  type="text"
                  value={config.rupe_api_username}
                  onChange={(e) => setConfig({ ...config, rupe_api_username: e.target.value })}
                  placeholder="Ex: ws.saude.conecta"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500 outline-none text-sm"
                />
                <p className="text-xs text-gray-500 mt-1">
                  Nome de usuário para autenticação na API RUPE Mock
                </p>
              </div>

              {/* Senha RUPE API */}
              <div className="p-4 border border-gray-200 rounded-lg">
                <label className="text-sm font-medium text-gray-700 block mb-2">
                  Senha da API RUPE
                </label>
                <input
                  type="password"
                  value={config.rupe_api_password}
                  onChange={(e) => setConfig({ ...config, rupe_api_password: e.target.value })}
                  placeholder="Ex: 2025#api"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500 outline-none text-sm"
                />
                <p className="text-xs text-gray-500 mt-1">
                  Senha para autenticação na API RUPE Mock
                </p>
              </div>

            </>
          )}
        </div>

        {/* Botão Salvar */}
        <div className="mt-6 flex justify-end">
          <button
            onClick={handleSave}
            disabled={saving}
            className={`px-6 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-2 ${
              saving
                ? 'bg-gray-400 text-white cursor-not-allowed'
                : 'bg-green-600 text-white hover:bg-green-700'
            }`}
          >
            {saving ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Salvando...
              </>
            ) : (
              <>
                <Save className="w-4 h-4" />
                Salvar Configurações
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  )
}

