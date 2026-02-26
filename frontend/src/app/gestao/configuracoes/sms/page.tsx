'use client'

import { useEffect, useState } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { useRouter } from 'next/navigation'
import { Loader2, MessageSquare, Save, CheckCircle, XCircle, Building2, ChevronDown, ChevronUp } from 'lucide-react'
import { API_URL } from '@/config/api'
import { toast } from '@/components/ui/Toast'

interface SmsConfig {
  sms_enviar_confirmacao: boolean
  sms_enviar_cancelamento: boolean
  sms_enviar_lembrete: boolean
  sms_lembrete_horas_antes: number
  sms_mensagem_confirmacao: string
  sms_mensagem_cancelamento: string
  sms_mensagem_lembrete: string
}

interface Hospital {
  id: number
  nome: string
}

export default function SmsConfigPage() {
  const { user, token, loading: authLoading } = useAuth()
  const router = useRouter()
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [hospitais, setHospitais] = useState<Hospital[]>([])
  const [hospitalSelecionado, setHospitalSelecionado] = useState<number | null>(null)
  const [mostrarMensagens, setMostrarMensagens] = useState(false)
  const [config, setConfig] = useState<SmsConfig>({
    sms_enviar_confirmacao: false,
    sms_enviar_cancelamento: false,
    sms_enviar_lembrete: false,
    sms_lembrete_horas_antes: 24,
    sms_mensagem_confirmacao: '',
    sms_mensagem_cancelamento: '',
    sms_mensagem_lembrete: '',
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
        // Admin normal sempre usa o hospital dele
        hospitalId = (user as any).hospital_id
      }
      
      const url = hospitalId !== null
        ? `${API_URL}/configuracoes-sistema?hospital_id=${hospitalId}`
        : `${API_URL}/configuracoes-sistema`
      
      const response = await fetch(url, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      })

      if (response.ok) {
        const configuracoes = await response.json()
        
        // Buscar configurações de SMS
        const smsConfig: SmsConfig = {
          sms_enviar_confirmacao: false,
          sms_enviar_cancelamento: false,
          sms_enviar_lembrete: false,
          sms_lembrete_horas_antes: 24,
          sms_mensagem_confirmacao: '',
          sms_mensagem_cancelamento: '',
          sms_mensagem_lembrete: '',
        }

        configuracoes.forEach((cfg: any) => {
          if (cfg.chave === 'sms_enviar_confirmacao') {
            smsConfig.sms_enviar_confirmacao = cfg.valor === true || cfg.valor === 'true'
          } else if (cfg.chave === 'sms_enviar_cancelamento') {
            smsConfig.sms_enviar_cancelamento = cfg.valor === true || cfg.valor === 'true'
          } else if (cfg.chave === 'sms_enviar_lembrete') {
            smsConfig.sms_enviar_lembrete = cfg.valor === true || cfg.valor === 'true'
          } else if (cfg.chave === 'sms_lembrete_horas_antes') {
            smsConfig.sms_lembrete_horas_antes = parseInt(cfg.valor) || 24
          } else if (cfg.chave === 'sms_mensagem_confirmacao') {
            smsConfig.sms_mensagem_confirmacao = cfg.valor || ''
          } else if (cfg.chave === 'sms_mensagem_cancelamento') {
            smsConfig.sms_mensagem_cancelamento = cfg.valor || ''
          } else if (cfg.chave === 'sms_mensagem_lembrete') {
            smsConfig.sms_mensagem_lembrete = cfg.valor || ''
          }
        })

        setConfig(smsConfig)
      } else {
        toast.error('Erro ao carregar configurações')
      }
    } catch (error) {
      console.error('Erro ao buscar configurações:', error)
      toast.error('Erro ao carregar configurações')
    } finally {
      setLoading(false)
    }
  }

  const handleSave = async () => {
    try {
      setSaving(true)

      // Salvar cada configuração
      const promises = [
        updateConfig('sms_enviar_confirmacao', config.sms_enviar_confirmacao, 'boolean', 'Enviar SMS quando consulta é confirmada'),
        updateConfig('sms_enviar_cancelamento', config.sms_enviar_cancelamento, 'boolean', 'Enviar SMS quando consulta é cancelada'),
        updateConfig('sms_enviar_lembrete', config.sms_enviar_lembrete, 'boolean', 'Enviar SMS de lembrete antes da consulta'),
        updateConfig('sms_lembrete_horas_antes', config.sms_lembrete_horas_antes, 'integer', 'Horas antes da consulta para enviar lembrete'),
        updateConfig('sms_mensagem_confirmacao', config.sms_mensagem_confirmacao, 'text', 'Mensagem de SMS para confirmação de consulta. Placeholders: {nome_paciente}, {data_consulta}, {especialidade}, {medico}, {hospital}'),
        updateConfig('sms_mensagem_cancelamento', config.sms_mensagem_cancelamento, 'text', 'Mensagem de SMS para cancelamento de consulta. Placeholders: {nome_paciente}, {data_consulta}, {hospital}'),
        updateConfig('sms_mensagem_lembrete', config.sms_mensagem_lembrete, 'text', 'Mensagem de SMS para lembrete de consulta. Placeholders: {nome_paciente}, {data_consulta}, {especialidade}, {medico}, {hospital}'),
      ]

      await Promise.all(promises)
      toast.success('Configurações salvas com sucesso!')
    } catch (error: any) {
      console.error('Erro ao salvar configurações:', error)
      const errorMessage = error?.message || 'Erro ao salvar configurações'
      toast.error(errorMessage)
    } finally {
      setSaving(false)
    }
  }

  const updateConfig = async (chave: string, valor: any, tipo: string, descricao: string) => {
    const url = `${API_URL}/configuracoes-sistema/${chave}`
    
    // Determinar qual hospital usar
    let hospitalId = hospitalSelecionado
    if (user?.role === 'admin' && (user as any).hospital_id) {
      // Admin normal sempre usa o hospital dele
      hospitalId = (user as any).hospital_id
    }
    
    // Converter valor baseado no tipo
    let valorFormatado: string
    if (tipo === 'boolean') {
      valorFormatado = valor ? 'true' : 'false'
    } else if (tipo === 'integer') {
      valorFormatado = String(valor || 0)
    } else {
      // Para texto, garantir que sempre seja uma string (mesmo que vazia)
      valorFormatado = valor !== null && valor !== undefined ? String(valor) : ''
    }
    
    const body: any = {
      valor: valorFormatado,
      tipo: tipo,
      descricao: descricao,
    }

    if (hospitalId !== null) {
      body.hospital_id = hospitalId
    }

    const response = await fetch(url, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(body),
    })

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({ message: 'Erro desconhecido' }))
      const errorMessage = errorData.message || errorData.errors || `Erro ao salvar ${chave}`
      throw new Error(errorMessage)
    }

    return response.json()
  }

  if (authLoading || loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="w-8 h-8 animate-spin text-green-600" />
      </div>
    )
  }

  // Determinar qual hospital está sendo usado
  const hospitalIdAtual = user?.role === 'admin' && (user as any).hospital_id
    ? (user as any).hospital_id
    : hospitalSelecionado
  
  const hospitalNome = hospitalIdAtual !== null
    ? (hospitais.find(h => h.id === hospitalIdAtual)?.nome || (user?.role === 'admin' ? 'Meu Hospital' : 'Hospital'))
    : 'Global (Todos os Hospitais)'

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 mb-6">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-green-100 rounded-lg">
              <MessageSquare className="w-6 h-6 text-green-600" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Configurações de SMS</h1>
              <p className="text-sm text-gray-600 mt-1">
                Configure quais ações devem enviar SMS automaticamente e personalize as mensagens por hospital
              </p>
            </div>
          </div>
        </div>

        {/* Seleção de Hospital - Apenas para Admin Master */}
        {user?.role === 'admin_master' && (
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 mb-6">
            <div className="flex items-center gap-3 mb-4">
              <Building2 className="w-5 h-5 text-gray-600" />
              <h2 className="text-lg font-semibold text-gray-900">Selecionar Hospital</h2>
            </div>
            <select
              value={hospitalSelecionado === null ? '' : hospitalSelecionado}
              onChange={(e) => setHospitalSelecionado(e.target.value === '' ? null : parseInt(e.target.value))}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500 outline-none"
            >
              {hospitais.map((hospital) => (
                <option key={hospital.id} value={hospital.id}>
                  {hospital.nome}
                </option>
              ))}
            </select>
            <p className="text-xs text-gray-500 mt-2">
              Selecione um hospital para configurar as mensagens SMS específicas desse hospital
            </p>
          </div>
        )}

        {/* Configurações */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
          <div className="mb-4 pb-4 border-b border-gray-200">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold text-gray-900">
                  Configurações para: {hospitalNome}
                </h2>
                <p className="text-sm text-gray-600 mt-1">
                  {user?.role === 'admin' 
                    ? `Configurações do seu hospital (${hospitalNome})`
                    : `As configurações abaixo serão aplicadas para ${hospitalNome}`
                  }
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-6">
            {/* Confirmação de Consulta */}
            <div className="flex items-start justify-between p-4 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors">
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-2">
                  <h3 className="text-lg font-semibold text-gray-900">Confirmação de Consulta</h3>
                  {config.sms_enviar_confirmacao ? (
                    <CheckCircle className="w-5 h-5 text-green-600" />
                  ) : (
                    <XCircle className="w-5 h-5 text-gray-400" />
                  )}
                </div>
                <p className="text-sm text-gray-600">
                  Enviar SMS automaticamente quando uma consulta é confirmada
                </p>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.sms_enviar_confirmacao}
                  onChange={(e) => setConfig({ ...config, sms_enviar_confirmacao: e.target.checked })}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-green-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-green-600"></div>
              </label>
            </div>

            {/* Cancelamento de Consulta */}
            <div className="flex items-start justify-between p-4 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors">
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-2">
                  <h3 className="text-lg font-semibold text-gray-900">Cancelamento de Consulta</h3>
                  {config.sms_enviar_cancelamento ? (
                    <CheckCircle className="w-5 h-5 text-green-600" />
                  ) : (
                    <XCircle className="w-5 h-5 text-gray-400" />
                  )}
                </div>
                <p className="text-sm text-gray-600">
                  Enviar SMS automaticamente quando uma consulta é cancelada
                </p>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.sms_enviar_cancelamento}
                  onChange={(e) => setConfig({ ...config, sms_enviar_cancelamento: e.target.checked })}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-green-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-green-600"></div>
              </label>
            </div>

            {/* Lembrete de Consulta */}
            <div className="flex items-start justify-between p-4 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors">
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-2">
                  <h3 className="text-lg font-semibold text-gray-900">Lembrete de Consulta</h3>
                  {config.sms_enviar_lembrete ? (
                    <CheckCircle className="w-5 h-5 text-green-600" />
                  ) : (
                    <XCircle className="w-5 h-5 text-gray-400" />
                  )}
                </div>
                <p className="text-sm text-gray-600 mb-3">
                  Enviar SMS de lembrete antes da consulta
                </p>
                {config.sms_enviar_lembrete && (
                  <div className="mt-3">
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Horas antes da consulta:
                    </label>
                    <input
                      type="number"
                      min="1"
                      max="168"
                      value={config.sms_lembrete_horas_antes}
                      onChange={(e) => setConfig({ ...config, sms_lembrete_horas_antes: parseInt(e.target.value) || 24 })}
                      className="w-32 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500 outline-none"
                    />
                    <p className="text-xs text-gray-500 mt-1">
                      Entre 1 e 168 horas (7 dias)
                    </p>
                  </div>
                )}
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.sms_enviar_lembrete}
                  onChange={(e) => setConfig({ ...config, sms_enviar_lembrete: e.target.checked })}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-green-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-green-600"></div>
              </label>
            </div>

            {/* Mensagens Personalizadas */}
            <div className="mt-6 pt-6 border-t border-gray-200">
              <button
                onClick={() => setMostrarMensagens(!mostrarMensagens)}
                className="w-full flex items-center justify-between p-4 bg-gray-50 hover:bg-gray-100 rounded-lg transition-colors"
              >
                <div className="flex items-center gap-2">
                  <MessageSquare className="w-5 h-5 text-gray-600" />
                  <h3 className="text-lg font-semibold text-gray-900">Mensagens Personalizadas</h3>
                </div>
                {mostrarMensagens ? (
                  <ChevronUp className="w-5 h-5 text-gray-600" />
                ) : (
                  <ChevronDown className="w-5 h-5 text-gray-600" />
                )}
              </button>

              {mostrarMensagens && (
                <div className="mt-4 space-y-6">
                  {/* Mensagem de Confirmação */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Mensagem de Confirmação
                    </label>
                    <textarea
                      value={config.sms_mensagem_confirmacao}
                      onChange={(e) => setConfig({ ...config, sms_mensagem_confirmacao: e.target.value })}
                      rows={8}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500 outline-none font-mono text-sm"
                      placeholder="Olá {nome_paciente}, sua consulta foi confirmada! Data: {data_consulta}. Especialidade: {especialidade}. Médico: {medico}. Hospital: {hospital}. Compareça na data agendada."
                    />
                    <p className="text-xs text-gray-500 mt-1">
                      Placeholders disponíveis: {'{nome_paciente}'}, {'{data_consulta}'}, {'{especialidade}'}, {'{medico}'}, {'{hospital}'}
                    </p>
                  </div>

                  {/* Mensagem de Cancelamento */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Mensagem de Cancelamento
                    </label>
                    <textarea
                      value={config.sms_mensagem_cancelamento}
                      onChange={(e) => setConfig({ ...config, sms_mensagem_cancelamento: e.target.value })}
                      rows={6}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500 outline-none font-mono text-sm"
                      placeholder="Olá {nome_paciente}, sua consulta do dia {data_consulta} no {hospital} foi cancelada. Para reagendar, entre em contato conosco."
                    />
                    <p className="text-xs text-gray-500 mt-1">
                      Placeholders disponíveis: {'{nome_paciente}'}, {'{data_consulta}'}, {'{hospital}'}
                    </p>
                  </div>

                  {/* Mensagem de Lembrete */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Mensagem de Lembrete
                    </label>
                    <textarea
                      value={config.sms_mensagem_lembrete}
                      onChange={(e) => setConfig({ ...config, sms_mensagem_lembrete: e.target.value })}
                      rows={8}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500 outline-none font-mono text-sm"
                      placeholder="Olá {nome_paciente}, lembrete: você tem consulta agendada para {data_consulta}. Especialidade: {especialidade}. Médico: {medico}. Hospital: {hospital}. Compareça na data agendada."
                    />
                    <p className="text-xs text-gray-500 mt-1">
                      Placeholders disponíveis: {'{nome_paciente}'}, {'{data_consulta}'}, {'{especialidade}'}, {'{medico}'}, {'{hospital}'}
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Botão Salvar */}
          <div className="mt-8 pt-6 border-t border-gray-200">
            <button
              onClick={handleSave}
              disabled={saving}
              className="w-full sm:w-auto px-6 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors font-medium flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {saving ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Salvando...
                </>
              ) : (
                <>
                  <Save className="w-5 h-5" />
                  Salvar Configurações
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
