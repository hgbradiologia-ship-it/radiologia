'use client'

import { useEffect, useState, useCallback } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Plus, Edit, Trash2, Loader2, Stethoscope, Eye, Calendar, GraduationCap } from 'lucide-react'
import { API_URL } from '@/config/api'
import { toast } from '@/components/ui/Toast'
import ConfirmDialog from '@/components/ui/ConfirmDialog'
import Select from '@/components/ui/Select'
import MedicoDetailsModal from '@/components/gestao/admin/MedicoDetailsModal'
import AgendaMedicoModal from '@/components/gestao/configuracoes/AgendaMedicoModal'

interface Medico {
  id: number
  nome: string
  crm: string
  especialidade: string
  email?: string
  telefone?: string
  hospital_id?: number
  hospital?: {
    id: number
    nome: string
    tipo: string
  }
  user?: {
    id: number
    email: string
  }
}

export default function MedicosPage() {
  const { user, token, loading: authLoading } = useAuth()
  const router = useRouter()
  const [medicos, setMedicos] = useState<Medico[]>([])
  const [especialidades, setEspecialidades] = useState<{ id: number; nome: string; ativa: boolean }[]>([])
  const [especialidadesHospital, setEspecialidadesHospital] = useState<{ id: number; nome: string; ativa: boolean }[]>([])
  const [hospitais, setHospitais] = useState<{ id: number; nome: string; tipo: string }[]>([])
  const [loading, setLoading] = useState(true)
  const [loadingEspecialidadesHospital, setLoadingEspecialidadesHospital] = useState(false)
  const [showForm, setShowForm] = useState(false)
  const [showDetails, setShowDetails] = useState(false)
  const [showAgenda, setShowAgenda] = useState(false)
  const [editingMedico, setEditingMedico] = useState<Medico | null>(null)
  const [viewingMedico, setViewingMedico] = useState<Medico | null>(null)
  const [agendaMedico, setAgendaMedico] = useState<Medico | null>(null)
  const [formData, setFormData] = useState({
    nome: '',
    crm: '',
    especialidade: '',
    email: '',
    telefone: '',
    hospital_id: '',
    criar_login: false,
    login_email: '',
    login_password: '',
  })
  const [saving, setSaving] = useState(false)
  const [deleteConfirm, setDeleteConfirm] = useState<{ isOpen: boolean; id: number | null }>({
    isOpen: false,
    id: null,
  })

  useEffect(() => {
    if (!authLoading && !user) {
      router.push('/gestao/login')
    } else if (user && (user.role !== 'admin' || user.role === 'admin_master')) {
      // Apenas admins normais (não admin_master) podem acessar
      router.push('/gestao/dashboard')
    }
  }, [user, authLoading, router])

  useEffect(() => {
    if (token) {
      fetchEspecialidades()
      fetchHospitais()
    }
  }, [token])

  // Carregar especialidades quando o formulário for aberto e o usuário for admin normal
  useEffect(() => {
    if (showForm && user && user.role === 'admin' && user.hospital_id && token) {
      // Se for admin normal, carregar especialidades do hospital dele automaticamente
      const hospitalId = user.hospital_id.toString()
      if (hospitalId && !formData.hospital_id) {
        // Definir o hospital_id no formData se ainda não estiver definido
        setFormData(prev => ({ ...prev, hospital_id: hospitalId }))
      }
      // Carregar especialidades do hospital
      fetchEspecialidadesHospital(hospitalId)
    }
  }, [showForm, user, token])

  const fetchHospitais = async () => {
    try {
      const response = await fetch(`${API_URL}/admin/hospitais`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (response.ok) {
        const data = await response.json()
        const hospitaisList = Array.isArray(data) ? data : (data.data || [])
        setHospitais(hospitaisList.filter((h: any) => h.ativo !== false))
      }
    } catch (error) {
      // Silencioso
    }
  }

  const fetchEspecialidades = async () => {
    try {
      const response = await fetch(`${API_URL}/admin/especialidades`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (response.ok) {
        const data = await response.json()
        // Filtrar apenas especialidades ativas
        const especialidadesAtivas = (data.data || []).filter((e: any) => e.ativa)
        setEspecialidades(especialidadesAtivas)
      }
    } catch (error) {
      // Silencioso
    }
  }

  const fetchEspecialidadesHospital = async (hospitalId: string) => {
    if (!hospitalId) {
      setEspecialidadesHospital([])
      return
    }
    
    try {
      setLoadingEspecialidadesHospital(true)
      // A rota é pública, mas podemos passar o token caso seja necessário no futuro
      const headers: HeadersInit = {}
      if (token) {
        headers['Authorization'] = `Bearer ${token}`
      }
      
      // NEXT_PUBLIC_API_URL já inclui /api, então não precisamos adicionar novamente
      // A rota é /api/hospitais/{id}/especialidades, mas como a base já tem /api, usamos apenas /hospitais
      const baseUrl = API_URL || ''
      // Remover /api do final se existir para evitar duplicação
      const cleanBaseUrl = baseUrl.replace(/\/api\/?$/, '')
      const response = await fetch(`${cleanBaseUrl}/api/hospitais/${hospitalId}/especialidades`, {
        headers,
      })
      if (response.ok) {
        const data = await response.json()
        const especialidadesList = Array.isArray(data) ? data : (data.data || [])
        // Não filtrar por ativa - mostrar todas as especialidades vinculadas ao hospital
        // O filtro pode ser feito depois se necessário, mas por padrão mostrar todas
        setEspecialidadesHospital(especialidadesList)
      } else {
        setEspecialidadesHospital([])
      }
    } catch (error) {
      setEspecialidadesHospital([])
    } finally {
      setLoadingEspecialidadesHospital(false)
    }
  }

  // Buscar especialidades quando hospital for selecionado
  useEffect(() => {
    if (formData.hospital_id) {
      fetchEspecialidadesHospital(formData.hospital_id)
      // Limpar especialidade quando mudar hospital (apenas se não estiver editando)
      if (!editingMedico) {
        setFormData(prev => ({ ...prev, especialidade: '' }))
      }
    } else {
      setEspecialidadesHospital([])
    }
  }, [formData.hospital_id, token, editingMedico])

  const fetchMedicos = useCallback(async () => {
    try {
      setLoading(true)
      const response = await fetch(`${API_URL}/admin/medicos`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (response.ok) {
        const data = await response.json()
        setMedicos(data.data || data || [])
      } else {
        toast.error('Erro ao carregar médicos')
      }
    } catch (error) {
      toast.error('Erro ao carregar médicos')
    } finally {
      setLoading(false)
    }
  }, [token])

  useEffect(() => {
    if (user && user.role === 'admin' && user.role !== 'admin_master') {
      fetchMedicos()
    }
  }, [user])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)

    try {
      // Se for admin normal, garantir que hospital_id seja o do admin
      let hospitalId = formData.hospital_id ? parseInt(formData.hospital_id) : null
      if (user && user.role === 'admin' && user.hospital_id) {
        hospitalId = user.hospital_id
      }

      // Validar que hospital_id está presente
      if (!hospitalId) {
        toast.error('Hospital é obrigatório')
        setSaving(false)
        return
      }

      const url = editingMedico
        ? `${API_URL}/admin/medicos/${editingMedico.id}`
        : `${API_URL}/admin/medicos`
      const method = editingMedico ? 'PUT' : 'POST'

      const dataToSend: any = {
        nome: formData.nome,
        crm: formData.crm,
        especialidade: formData.especialidade,
        hospital_id: hospitalId,
        criar_login: formData.criar_login,
      }
      
      // Adicionar email apenas se não estiver vazio
      if (formData.email && formData.email.trim() !== '') {
        dataToSend.email = formData.email.trim()
      }
      
      // Adicionar telefone apenas se não estiver vazio
      if (formData.telefone && formData.telefone.trim() !== '') {
        dataToSend.telefone = formData.telefone.trim()
      }
      
      // Adicionar dados de login apenas se criar_login for true
      if (formData.criar_login) {
        if (formData.login_email && formData.login_email.trim() !== '') {
          dataToSend.login_email = formData.login_email.trim()
        }
        if (formData.login_password && formData.login_password.trim() !== '') {
          dataToSend.login_password = formData.login_password.trim()
        }
      }

      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(dataToSend),
      })

      if (!response.ok) {
        const errorData = await response.json()
        // Se houver erros de validação, mostrar mensagens específicas
        if (errorData.errors) {
          const errorMessages = Object.values(errorData.errors).flat().join(', ')
          throw new Error(errorMessages || 'Erro ao salvar médico')
        }
        throw new Error(errorData.message || 'Erro ao salvar médico')
      }

      const data = await response.json()
      const medicoSalvo = data.data || data
      
      toast.success(editingMedico ? 'Médico atualizado com sucesso!' : 'Médico criado com sucesso!')
      await fetchMedicos()
      resetForm()
      
      // Após criar médico, perguntar se quer definir agenda
      if (!editingMedico) {
        setTimeout(() => {
          if (window.confirm('Médico criado com sucesso! Deseja definir a agenda de trabalho agora?')) {
            setAgendaMedico(medicoSalvo)
            setShowAgenda(true)
          }
        }, 500)
      }
    } catch (error: any) {
      toast.error(error.message || 'Erro ao salvar médico')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!deleteConfirm.id) return

    try {
      const response = await fetch(`${API_URL}/admin/medicos/${deleteConfirm.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      })

      if (response.ok) {
        toast.success('Médico excluído com sucesso!')
        fetchMedicos()
      } else {
        toast.error('Erro ao excluir médico')
      }
    } catch (error) {
      toast.error('Erro ao excluir médico')
    } finally {
      setDeleteConfirm({ isOpen: false, id: null })
    }
  }

  const handleEdit = async (medico: Medico) => {
    setEditingMedico(medico)
    // Se for admin normal, garantir que o hospital_id seja o do admin
    const hospitalId = user && user.role === 'admin' && user.hospital_id 
      ? user.hospital_id.toString() 
      : (medico.hospital_id || medico.hospital?.id)?.toString() || ''
    
    setFormData({
      nome: medico.nome,
      crm: medico.crm,
      especialidade: medico.especialidade,
      email: medico.email || '',
      telefone: medico.telefone || '',
      hospital_id: hospitalId,
      criar_login: false,
      login_email: medico.user?.email || '',
      login_password: '',
    })
    
    // Carregar especialidades do hospital ao editar
    if (hospitalId) {
      await fetchEspecialidadesHospital(hospitalId)
    }
    
    setShowForm(true)
  }

  const resetForm = async () => {
    // Se for admin normal, definir automaticamente o hospital_id como o do admin
    const hospitalId = user && user.role === 'admin' && user.hospital_id 
      ? user.hospital_id.toString() 
      : ''
    
    setFormData({
      nome: '',
      crm: '',
      especialidade: '',
      email: '',
      telefone: '',
      hospital_id: hospitalId,
      criar_login: false,
      login_email: '',
      login_password: '',
    })
    
    // Se for admin normal, carregar especialidades do hospital automaticamente
    if (hospitalId && token) {
      await fetchEspecialidadesHospital(hospitalId)
    } else {
      setEspecialidadesHospital([])
    }
    
    setEditingMedico(null)
    setShowForm(false)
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
          <h1 className="text-3xl font-bold text-gray-900">Médicos</h1>
          <p className="text-gray-600 mt-1">Gerencie os médicos do hospital</p>
        </div>
        <button
          onClick={async () => {
            setShowForm(true)
            // Se for admin normal, carregar especialidades do hospital automaticamente
            if (user && user.role === 'admin' && user.hospital_id && token) {
              const hospitalId = user.hospital_id.toString()
              await fetchEspecialidadesHospital(hospitalId)
            }
          }}
          className="flex items-center gap-2 bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 transition-colors text-sm font-medium"
        >
          <Plus className="w-5 h-5" />
          Novo Médico
        </button>
      </div>

      {showForm && (
        <div className="bg-white rounded-lg shadow-lg p-6 border border-gray-200">
          <h2 className="text-xl font-bold mb-4">
            {editingMedico ? 'Editar Médico' : 'Novo Médico'}
          </h2>
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Seção: Informações Básicas */}
            <div className="space-y-4">
              <div className="flex items-center gap-2 pb-2 border-b border-gray-200">
                <Stethoscope className="w-5 h-5 text-green-600" />
                <h3 className="text-base font-semibold text-gray-900">Informações Básicas</h3>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Nome Completo <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={formData.nome}
                    onChange={(e) => setFormData({ ...formData, nome: e.target.value })}
                    required
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-1 focus:ring-green-500 focus:border-green-500 outline-none text-sm"
                    placeholder="Nome completo do médico"
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Nº Ordem <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={formData.crm}
                    onChange={(e) => setFormData({ ...formData, crm: e.target.value })}
                    required
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-1 focus:ring-green-500 focus:border-green-500 outline-none text-sm"
                    placeholder="Número da Ordem"
                  />
                </div>
                
                <div>
                  {!formData.hospital_id ? (
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Especialidade <span className="text-red-500">*</span>
                      </label>
                      <Select
                        value=""
                        disabled
                        options={[
                          { value: '', label: 'Selecione primeiro o hospital...' },
                        ]}
                      />
                      <p className="text-xs text-gray-500 mt-1">
                        Selecione um hospital para ver as especialidades disponíveis
                      </p>
                    </div>
                  ) : loadingEspecialidadesHospital ? (
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Especialidade <span className="text-red-500">*</span>
                      </label>
                      <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                        <div className="flex items-center gap-2 text-blue-700">
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span className="text-sm">Carregando especialidades...</span>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <Select
                      label="Especialidade"
                      value={formData.especialidade}
                      onChange={(e) => setFormData({ ...formData, especialidade: e.target.value })}
                      required
                      icon={<GraduationCap className="w-4 h-4" />}
                      disabled={especialidadesHospital.length === 0}
                    >
                      <option value="">
                        {especialidadesHospital.length === 0 
                          ? 'Nenhuma especialidade disponível para este hospital' 
                          : 'Selecione uma especialidade'}
                      </option>
                      {especialidadesHospital.map((esp) => (
                        <option key={esp.id} value={esp.nome}>
                          {esp.nome}
                        </option>
                      ))}
                    </Select>
                  )}
                  {especialidadesHospital.length === 0 && formData.hospital_id && !loadingEspecialidadesHospital && (
                    <p className="text-xs text-gray-500 mt-1">
                      Este hospital não possui especialidades cadastradas. Cadastre em{' '}
                      <Link href="/gestao/configuracoes/especialidades" className="text-green-600 hover:underline">
                        Especialidades
                      </Link>
                      {' '}ou{' '}
                      <Link href="/gestao/configuracoes/hospitais" className="text-green-600 hover:underline">
                        Hospitais
                      </Link>
                    </p>
                  )}
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Hospital <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={formData.hospital_id}
                    onChange={(e) => setFormData({ ...formData, hospital_id: e.target.value })}
                    required
                    disabled={user && user.role === 'admin' && user.hospital_id ? true : false}
                    className={`w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-1 focus:ring-green-500 focus:border-green-500 outline-none text-sm ${
                      user && user.role === 'admin' && user.hospital_id 
                        ? 'bg-gray-100 cursor-not-allowed' 
                        : ''
                    }`}
                  >
                    <option value="">Selecione um hospital</option>
                    {hospitais
                      .filter((hospital) => {
                        // Se for admin normal, mostrar apenas o seu hospital
                        if (user && user.role === 'admin' && user.hospital_id) {
                          return hospital.id === user.hospital_id
                        }
                        return true
                      })
                      .map((hospital) => (
                      <option key={hospital.id} value={hospital.id.toString()}>
                        {hospital.nome} ({hospital.tipo === 'central' ? 'Central' : 'Municipal'})
                      </option>
                    ))}
                  </select>
                  <p className="text-xs text-gray-500 mt-1">
                    {user && user.role === 'admin' && user.hospital_id
                      ? 'O médico será associado ao seu hospital automaticamente'
                      : 'Hospital ao qual o médico está associado (pode ser central ou municipal)'}
                  </p>
                </div>
              </div>
            </div>

            {/* Seção: Informações de Contato */}
            <div className="space-y-4">
              <div className="flex items-center gap-2 pb-2 border-b border-gray-200">
                <Stethoscope className="w-5 h-5 text-blue-600" />
                <h3 className="text-base font-semibold text-gray-900">Informações de Contato</h3>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Email
                  </label>
                  <input
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-1 focus:ring-green-500 focus:border-green-500 outline-none text-sm"
                    placeholder="email@exemplo.com"
                  />
                  <p className="text-xs text-gray-500 mt-1">Email de contato do médico</p>
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Telefone
                  </label>
                  <input
                    type="tel"
                    value={formData.telefone}
                    onChange={(e) => setFormData({ ...formData, telefone: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-1 focus:ring-green-500 focus:border-green-500 outline-none text-sm"
                    placeholder="+244 923 456 789"
                  />
                  <p className="text-xs text-gray-500 mt-1">Telefone de contato</p>
                </div>
              </div>
            </div>

            {/* Seção: Acesso ao Sistema */}
            <div className="space-y-4">
              <div className="flex items-center gap-2 pb-2 border-b border-gray-200">
                <Stethoscope className="w-5 h-5 text-purple-600" />
                <h3 className="text-base font-semibold text-gray-900">Acesso ao Sistema</h3>
              </div>
              
              <div className="bg-gray-50 p-4 rounded-lg border border-gray-200">
                <div className="flex items-start gap-3 mb-4">
                  <input
                    type="checkbox"
                    id="criar_login"
                    checked={formData.criar_login}
                    onChange={(e) => setFormData({ ...formData, criar_login: e.target.checked })}
                    className="w-4 h-4 text-green-600 border-gray-300 rounded focus:ring-green-500 mt-0.5"
                  />
                  <div className="flex-1">
                    <label htmlFor="criar_login" className="text-sm font-medium text-gray-700 cursor-pointer">
                      Criar perfil de acesso (login)
                    </label>
                    <p className="text-xs text-gray-500 mt-1">
                      Permite que o médico faça login no sistema para acessar seu painel
                    </p>
                  </div>
                </div>

                {formData.criar_login && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4 pt-4 border-t border-gray-300">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Email para Login <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="email"
                        value={formData.login_email}
                        onChange={(e) => setFormData({ ...formData, login_email: e.target.value })}
                        required={formData.criar_login}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-1 focus:ring-green-500 focus:border-green-500 outline-none text-sm bg-white"
                        placeholder="email@exemplo.com"
                      />
                      <p className="text-xs text-gray-500 mt-1">Email usado para fazer login no sistema</p>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Senha {!editingMedico && <span className="text-red-500">*</span>}
                      </label>
                      <input
                        type="password"
                        value={formData.login_password}
                        onChange={(e) => setFormData({ ...formData, login_password: e.target.value })}
                        required={formData.criar_login && !editingMedico}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-1 focus:ring-green-500 focus:border-green-500 outline-none text-sm bg-white"
                        placeholder={editingMedico ? "Deixe em branco para manter" : "Mínimo 6 caracteres"}
                      />
                      {editingMedico ? (
                        <p className="text-xs text-gray-500 mt-1">Deixe em branco para manter a senha atual</p>
                      ) : (
                        <p className="text-xs text-gray-500 mt-1">Mínimo de 6 caracteres</p>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="flex gap-2 justify-end pt-4 border-t border-gray-200">
              <button
                type="button"
                onClick={resetForm}
                className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors text-sm font-medium"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 transition-colors text-sm font-medium flex items-center gap-2"
              >
                {saving ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Salvando...
                  </>
                ) : (
                  <>
                    {editingMedico ? 'Atualizar' : 'Salvar'}
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Lista de Médicos */}
      <div className="bg-white rounded-lg shadow-lg border border-gray-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-700 uppercase">Nome</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-700 uppercase">Nº Ordem</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-700 uppercase">Especialidade</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-700 uppercase">Hospital</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-700 uppercase">Contato</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-700 uppercase">Acesso</th>
                <th className="px-4 py-3 text-right text-xs font-medium text-gray-700 uppercase">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {medicos.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-gray-500">
                    <Stethoscope className="w-12 h-12 mx-auto mb-3 text-gray-400" />
                    <p>Nenhum médico cadastrado</p>
                  </td>
                </tr>
              ) : (
                medicos.map((medico) => (
                  <tr key={medico.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-4 py-3">
                      <div className="text-sm font-medium text-gray-900">{medico.nome}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-sm text-gray-700">{medico.crm}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-sm text-gray-700">{medico.especialidade}</div>
                    </td>
                    <td className="px-4 py-3">
                      {medico.hospital ? (
                        <div className="text-sm">
                          <div className="font-medium text-gray-900">{medico.hospital.nome}</div>
                          <div className="text-xs text-gray-500">
                            {medico.hospital.tipo === 'central' ? 'Central' : 'Municipal'}
                          </div>
                        </div>
                      ) : (
                        <span className="text-xs text-gray-400">Não associado</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-sm text-gray-600">
                        {medico.email && <div>{medico.email}</div>}
                        {medico.telefone && <div>{medico.telefone}</div>}
                        {!medico.email && !medico.telefone && <span className="text-gray-400">-</span>}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      {medico.user ? (
                        <div className="flex items-center gap-1.5">
                          <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                          <span className="text-xs text-green-700 font-medium">Ativo</span>
                          <span className="text-xs text-gray-500">({medico.user.email})</span>
                        </div>
                      ) : (
                        <span className="text-xs text-gray-400">Sem acesso</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={async () => {
                            // Carregar médico completo com hospitais antes de abrir modal
                            try {
                              const response = await fetch(`${API_URL}/admin/medicos/${medico.id}`, {
                                headers: { Authorization: `Bearer ${token}` },
                              })
                              if (response.ok) {
                                const data = await response.json()
                                setAgendaMedico(data.data || medico)
                                setShowAgenda(true)
                              } else {
                                // Se falhar, usar médico atual
                                setAgendaMedico(medico)
                                setShowAgenda(true)
                              }
                            } catch (error) {
                              // Se falhar, usar médico atual
                              setAgendaMedico(medico)
                              setShowAgenda(true)
                            }
                          }}
                          className="p-1.5 text-gray-600 hover:text-purple-600 hover:bg-purple-50 rounded transition-colors"
                          title="Definir agenda"
                        >
                          <Calendar className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => {
                            setViewingMedico(medico)
                            setShowDetails(true)
                          }}
                          className="p-1.5 text-gray-600 hover:text-blue-600 hover:bg-blue-50 rounded transition-colors"
                          title="Ver detalhes"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleEdit(medico)}
                          className="p-1.5 text-gray-600 hover:text-green-600 hover:bg-green-50 rounded transition-colors"
                          title="Editar"
                        >
                          <Edit className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setDeleteConfirm({ isOpen: true, id: medico.id })}
                          className="p-1.5 text-gray-600 hover:text-red-600 hover:bg-red-50 rounded transition-colors"
                          title="Excluir"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        {medicos.length > 0 && (
          <div className="bg-gray-50 px-4 py-3 border-t border-gray-200">
            <p className="text-xs text-gray-600">
              Total: <span className="font-medium text-gray-900">{medicos.length}</span> médico{medicos.length !== 1 ? 's' : ''}
            </p>
          </div>
        )}
      </div>

      {/* Details Modal */}
      {showDetails && viewingMedico && (
        <MedicoDetailsModal
          medicoId={viewingMedico.id}
          onClose={() => {
            setShowDetails(false)
            setViewingMedico(null)
          }}
          onEdit={() => {
            setShowDetails(false)
            setEditingMedico(viewingMedico)
            setShowForm(true)
          }}
        />
      )}

      {/* Agenda Modal */}
      {showAgenda && agendaMedico && (
        <AgendaMedicoModal
          medico={agendaMedico}
          onClose={() => {
            setShowAgenda(false)
            setAgendaMedico(null)
          }}
          onSuccess={() => {
            fetchMedicos()
          }}
        />
      )}

      {/* Delete Confirm */}
      <ConfirmDialog
        isOpen={deleteConfirm.isOpen}
        title="Confirmar Exclusão"
        message="Tem certeza que deseja excluir este médico? Esta ação não pode ser desfeita."
        confirmText="Excluir"
        cancelText="Cancelar"
        type="danger"
        onConfirm={handleDelete}
        onCancel={() => setDeleteConfirm({ isOpen: false, id: null })}
      />
    </div>
  )
}

