'use client'

import { useEffect, useState } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { API_URL } from '@/config/api'
import { useRouter } from 'next/navigation'
import { Plus, Edit, Trash2, Loader2, Calendar, Stethoscope, Building2, X } from 'lucide-react'
import { toast } from '@/components/ui/Toast'
import ConfirmDialog from '@/components/ui/ConfirmDialog'

interface VagaExtra {
  id: number
  hospital_id?: number
  hospital?: { id: number; nome: string }
  especialidade?: string
  medico_id?: number
  medico?: { id: number; nome: string; especialidade: string; crm: string }
  data: string
  quantidade: number
  observacoes?: string
  criado_por?: number
  criadoPor?: { id: number; name: string }
  created_at: string
  updated_at: string
}

interface Hospital {
  id: number
  nome: string
  tipo: string
}

interface Medico {
  id: number
  nome: string
  especialidade: string
  crm: string
}

export default function VagasExtrasPage() {
  const { user, token, loading: authLoading } = useAuth()
  const router = useRouter()
  const [vagas, setVagas] = useState<VagaExtra[]>([])
  const [hospitais, setHospitais] = useState<Hospital[]>([])
  const [medicos, setMedicos] = useState<Medico[]>([])
  const [especialidades, setEspecialidades] = useState<string[]>([])
  const [loading, setLoading] = useState(true)
  const [loadingMedicos, setLoadingMedicos] = useState(false)
  const [showForm, setShowForm] = useState(false)
  const [editingVaga, setEditingVaga] = useState<VagaExtra | null>(null)
  const [formData, setFormData] = useState({
    hospital_id: '',
    especialidade: '',
    medico_id: '',
    data: '',
    quantidade: 1,
    observacoes: '',
  })
  const [tipoVaga, setTipoVaga] = useState<'especialidade' | 'medico'>('especialidade')
  const [saving, setSaving] = useState(false)
  const [deleteConfirm, setDeleteConfirm] = useState<{ isOpen: boolean; id: number | null }>({
    isOpen: false,
    id: null,
  })
  const [filters, setFilters] = useState({
    hospital_id: '',
    especialidade: '',
    medico_id: '',
    data_inicio: '',
    data_fim: '',
  })

  useEffect(() => {
    if (!authLoading && !user) {
      router.push('/gestao/login')
    } else if (user && !['admin', 'admin_master', 'gestor'].includes(user.role)) {
      router.push('/gestao/dashboard')
    }
  }, [user, authLoading, router])

  useEffect(() => {
    if (token) {
      fetchVagas()
      fetchHospitais()
      fetchEspecialidades()
    }
  }, [token])

  useEffect(() => {
    // Só executar quando o formulário estiver aberto
    if (!showForm) {
      return
    }

    if (tipoVaga === 'medico') {
      // Determinar qual hospital_id usar para buscar médicos
      let hospitalIdParaBuscar: string | null = null
      
      if (user?.role === 'admin_master') {
        // Admin_master: usar hospital_id do formulário (pode ser vazio para buscar todos)
        hospitalIdParaBuscar = formData.hospital_id || null
      } else if (user?.hospital_id) {
        // Admin normal: sempre usar hospital do usuário
        hospitalIdParaBuscar = user.hospital_id.toString()
        // Atualizar formData com hospital do usuário se necessário
        if (formData.hospital_id !== user.hospital_id.toString()) {
          setFormData(prev => ({ ...prev, hospital_id: user!.hospital_id!.toString() }))
          return // Retornar para evitar busca duplicada (será chamado novamente quando formData.hospital_id atualizar)
        }
      }
      
      if (hospitalIdParaBuscar) {
        console.log('Buscando médicos para hospital:', hospitalIdParaBuscar)
        fetchMedicos(hospitalIdParaBuscar)
      } else if (user?.role === 'admin_master') {
        // Admin_master pode buscar todos os médicos se não selecionar hospital
        console.log('Buscando todos os médicos (admin_master)')
        fetchMedicos('')
      } else {
        console.warn('Não é possível buscar médicos: usuário sem hospital_id')
        setMedicos([])
      }
    } else if (tipoVaga === 'especialidade') {
      // Se mudar para especialidade, limpar médicos selecionados e lista de médicos
      setFormData(prev => ({ ...prev, medico_id: '' }))
      setMedicos([])
    }
  }, [tipoVaga, formData.hospital_id, user?.hospital_id, user?.role, token, showForm])

  useEffect(() => {
    if (token) {
      fetchVagas()
    }
  }, [token, filters])

  const fetchVagas = async () => {
    try {
      const params = new URLSearchParams()
      if (filters.hospital_id) params.append('hospital_id', filters.hospital_id)
      if (filters.especialidade) params.append('especialidade', filters.especialidade)
      if (filters.medico_id) params.append('medico_id', filters.medico_id)
      if (filters.data_inicio) params.append('data_inicio', filters.data_inicio)
      if (filters.data_fim) params.append('data_fim', filters.data_fim)

      const response = await fetch(`${API_URL}/admin/vagas-extras?${params}`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (response.ok) {
        const data = await response.json()
        setVagas(data.data || [])
      }
    } catch (error) {
      toast.error('Erro ao carregar vagas extras')
    } finally {
      setLoading(false)
    }
  }

  const fetchHospitais = async () => {
    try {
      const response = await fetch(`${API_URL}/admin/hospitais`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (response.ok) {
        const data = await response.json()
        setHospitais(data.data || [])
      }
    } catch (error) {
      console.error('Erro ao carregar hospitais:', error)
      setHospitais([])
    }
  }

  const fetchMedicos = async (hospitalId: string) => {
    if (!token) {
      setMedicos([])
      return
    }
    
    // Admin_master pode buscar sem hospital_id (todos os médicos)
    // Admin normal precisa de hospital_id
    if (!hospitalId && user?.role !== 'admin_master') {
      setMedicos([])
      return
    }

    try {
      setLoadingMedicos(true)
      // Construir URL: NEXT_PUBLIC_API_URL já inclui o caminho base (pode incluir /api ou não)
      // A rota /medicos é pública e está em /api/medicos
      let url = `${API_URL}/medicos`
      
      // Adicionar parâmetro hospital_id se fornecido
      if (hospitalId) {
        url += `?hospital_id=${hospitalId}`
      }
      
      const response = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` },
      })
      
      if (response.ok) {
        const result = await response.json()
        // A API retorna { success: true, data: [...] } ou diretamente [...]
        const medicosList = result.data || result || []
        const medicosArray = Array.isArray(medicosList) ? medicosList : []
        
        // Filtrar por hospital se hospitalId foi fornecido (dupla verificação)
        const medicosFiltrados = hospitalId 
          ? medicosArray.filter((m: any) => 
              m.hospital_id?.toString() === hospitalId || 
              m.hospitais?.some((h: any) => h.id?.toString() === hospitalId)
            )
          : medicosArray
        
        setMedicos(medicosFiltrados)
      } else {
        const errorData = await response.json().catch(() => ({ message: response.statusText }))
        console.error('Erro ao buscar médicos:', response.status, errorData)
        toast.error(`Erro ao carregar médicos: ${errorData.message || response.statusText}`)
        setMedicos([])
      }
    } catch (error: any) {
      console.error('Erro ao carregar médicos:', error)
      toast.error('Erro ao carregar médicos: ' + (error.message || 'Erro desconhecido'))
      setMedicos([])
    } finally {
      setLoadingMedicos(false)
    }
  }

  const fetchEspecialidades = async () => {
    try {
      const response = await fetch(`${API_URL}/admin/especialidades`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (response.ok) {
        const data = await response.json()
        const especialidadesList = data.data || []
        setEspecialidades(especialidadesList.map((e: any) => e.nome).filter(Boolean))
      }
    } catch (error) {
      console.error('Erro ao carregar especialidades:', error)
    }
  }

  const resetForm = () => {
    // Se não for admin_master, usar hospital do usuário automaticamente
    const hospitalId = user?.role === 'admin_master' ? '' : (user?.hospital_id?.toString() || '')
    setFormData({
      hospital_id: hospitalId,
      especialidade: '',
      medico_id: '',
      data: '',
      quantidade: 1,
      observacoes: '',
    })
    setTipoVaga('especialidade')
    setEditingVaga(null)
    setMedicos([]) // Limpar lista de médicos ao fechar/resetar
    setShowForm(false)
  }

  const handleEdit = (vaga: VagaExtra) => {
    setEditingVaga(vaga)
    const novoTipoVaga = vaga.medico_id ? 'medico' : 'especialidade'
    setTipoVaga(novoTipoVaga)
    
    // Se não for admin_master e a vaga não é do hospital do usuário, não permitir edição
    if (user?.role !== 'admin_master' && user?.hospital_id && vaga.hospital_id !== user.hospital_id) {
      toast.error('Você só pode editar vagas extras do seu próprio hospital')
      return
    }
    
    // Determinar hospital_id para usar no formulário
    const hospitalIdForm = user?.role === 'admin_master' 
      ? (vaga.hospital_id?.toString() || '')
      : (user?.hospital_id?.toString() || vaga.hospital_id?.toString() || '')
    
    setFormData({
      hospital_id: hospitalIdForm,
      especialidade: vaga.especialidade || '',
      medico_id: vaga.medico_id?.toString() || '',
      data: vaga.data,
      quantidade: vaga.quantidade,
      observacoes: vaga.observacoes || '',
    })
    
    // Se for por médico, buscar médicos do hospital
    if (novoTipoVaga === 'medico') {
      const hospitalIdParaBuscar = user?.role === 'admin_master' 
        ? (vaga.hospital_id?.toString() || formData.hospital_id)
        : (user?.hospital_id?.toString() || vaga.hospital_id?.toString())
      
      if (hospitalIdParaBuscar) {
        fetchMedicos(hospitalIdParaBuscar)
      }
    } else {
      setMedicos([])
    }
    
    setShowForm(true)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)

    try {
      const payload: any = {
        data: formData.data,
        quantidade: parseInt(formData.quantidade.toString()),
        observacoes: formData.observacoes || undefined,
      }

      // Apenas admin_master pode enviar hospital_id
      // Admin normal: backend usa automaticamente o hospital do usuário
      if (user?.role === 'admin_master' && formData.hospital_id) {
        payload.hospital_id = parseInt(formData.hospital_id)
      }
      // Admin normal não envia hospital_id - backend usa o hospital do usuário automaticamente

      if (tipoVaga === 'especialidade') {
        if (!formData.especialidade) {
          toast.error('Por favor, selecione uma especialidade')
          return
        }
        payload.especialidade = formData.especialidade
      } else {
        if (!formData.medico_id) {
          toast.error('Por favor, selecione um médico')
          return
        }
        payload.medico_id = parseInt(formData.medico_id)
      }

      const url = editingVaga
        ? `${API_URL}/admin/vagas-extras/${editingVaga.id}`
        : `${API_URL}/admin/vagas-extras`
      const method = editingVaga ? 'PUT' : 'POST'

      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      })

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.message || 'Erro ao salvar vaga extra')
      }

      toast.success(editingVaga ? 'Vaga extra atualizada!' : 'Vaga(s) extra(s) adicionada(s)!')
      resetForm()
      fetchVagas()
    } catch (err: any) {
      toast.error(err.message || 'Erro ao salvar vaga extra')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!deleteConfirm.id) return

    try {
      const response = await fetch(
        `${API_URL}/admin/vagas-extras/${deleteConfirm.id}`,
        {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        }
      )

      if (!response.ok) {
        throw new Error('Erro ao remover vaga extra')
      }

      toast.success('Vaga extra removida!')
      setDeleteConfirm({ isOpen: false, id: null })
      fetchVagas()
    } catch (err: any) {
      toast.error(err.message || 'Erro ao remover vaga extra')
    }
  }

  const hoje = new Date().toISOString().split('T')[0]

  if (loading && vagas.length === 0) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="w-8 h-8 animate-spin text-green-600" />
      </div>
    )
  }

  return (
    <div className="p-6 max-w-7xl mx-auto">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Vagas Extras</h1>
          <p className="text-gray-600 mt-1">Gerencie vagas extras por especialidade ou médico</p>
        </div>
        <button
          onClick={() => setShowForm(true)}
          className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
        >
          <Plus size={20} />
          Adicionar Vagas
        </button>
      </div>

      {/* Filtros */}
      <div className="bg-white rounded-lg shadow p-4 mb-6">
        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4">
          {user?.role === 'admin_master' && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Hospital</label>
              <select
                value={filters.hospital_id}
                onChange={(e) => setFilters({ ...filters, hospital_id: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
              >
                <option value="">Todos</option>
                {hospitais.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.nome}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Especialidade</label>
            <select
              value={filters.especialidade}
              onChange={(e) => setFilters({ ...filters, especialidade: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
            >
              <option value="">Todas</option>
              {especialidades.map((esp) => (
                <option key={esp} value={esp}>
                  {esp}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Data Início</label>
            <input
              type="date"
              value={filters.data_inicio}
              onChange={(e) => setFilters({ ...filters, data_inicio: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Data Fim</label>
            <input
              type="date"
              value={filters.data_fim}
              onChange={(e) => setFilters({ ...filters, data_fim: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
            />
          </div>
          <div className="flex items-end">
            <button
              onClick={() => setFilters({ hospital_id: '', especialidade: '', medico_id: '', data_inicio: '', data_fim: '' })}
              className="w-full px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors text-sm"
            >
              Limpar
            </button>
          </div>
        </div>
      </div>

      {/* Formulário Modal */}
      {showForm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
              <h2 className="text-xl font-bold text-gray-900">
                {editingVaga ? 'Editar Vaga Extra' : 'Adicionar Vagas Extras'}
              </h2>
              <button
                onClick={resetForm}
                className="text-gray-400 hover:text-gray-600 transition-colors"
                disabled={saving}
              >
                <X size={24} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              {/* Tipo de Vaga */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Tipo de Vaga <span className="text-red-500">*</span>
                </label>
                <div className="flex gap-4">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="tipoVaga"
                      value="especialidade"
                      checked={tipoVaga === 'especialidade'}
                      onChange={(e) => {
                        setTipoVaga('especialidade')
                        setFormData({ ...formData, medico_id: '' })
                        setMedicos([]) // Limpar lista de médicos
                      }}
                      className="w-4 h-4 text-green-600"
                      disabled={!!editingVaga}
                    />
                    <Stethoscope size={18} />
                    <span>Por Especialidade</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="tipoVaga"
                      value="medico"
                      checked={tipoVaga === 'medico'}
                      onChange={(e) => {
                        setTipoVaga('medico')
                        setFormData({ ...formData, especialidade: '', medico_id: '' })
                        // Buscar médicos quando selecionar tipo médico
                        const hospitalIdParaBuscar = user?.role === 'admin_master' 
                          ? formData.hospital_id
                          : (user?.hospital_id?.toString() || '')
                        if (hospitalIdParaBuscar) {
                          fetchMedicos(hospitalIdParaBuscar)
                        }
                      }}
                      className="w-4 h-4 text-green-600"
                      disabled={!!editingVaga}
                    />
                    <Stethoscope size={18} />
                    <span>Por Médico</span>
                  </label>
                </div>
              </div>

              {/* Hospital - Apenas admin_master pode selecionar, outros usam hospital próprio automaticamente */}
              {user?.role === 'admin_master' ? (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">
                    Hospital <span className="text-gray-500 font-normal text-xs">(Opcional)</span>
                  </label>
                  <select
                    value={formData.hospital_id}
                    onChange={(e) => setFormData({ ...formData, hospital_id: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                  >
                    <option value="">Todos os hospitais (global)</option>
                    {hospitais.map((h) => (
                      <option key={h.id} value={h.id}>
                        {h.nome}
                      </option>
                    ))}
                  </select>
                </div>
              ) : user?.hospital_id ? (
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                  <div className="flex items-start gap-2">
                    <Building2 className="text-blue-600 mt-0.5" size={18} />
                    <div className="flex-1">
                      <label className="block text-sm font-medium text-blue-900 mb-1">
                        Hospital
                      </label>
                      <p className="text-sm font-semibold text-blue-800">
                        {user.hospital?.nome || 'Seu Hospital'}
                      </p>
                      <p className="mt-1 text-xs text-blue-600">
                        As vagas extras serão adicionadas automaticamente para o seu hospital
                      </p>
                    </div>
                  </div>
                </div>
              ) : null}

              {/* Especialidade ou Médico */}
              {tipoVaga === 'especialidade' ? (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">
                    Especialidade <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={formData.especialidade}
                    onChange={(e) => setFormData({ ...formData, especialidade: e.target.value })}
                    required
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                  >
                    <option value="">Selecione uma especialidade</option>
                    {especialidades.map((esp) => (
                      <option key={esp} value={esp}>
                        {esp}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">
                    Médico <span className="text-red-500">*</span>
                  </label>
                  {loadingMedicos ? (
                    <div className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-gray-50 flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin text-gray-400" />
                      <span className="text-sm text-gray-500">Carregando médicos...</span>
                    </div>
                  ) : (
                    <select
                      value={formData.medico_id}
                      onChange={(e) => setFormData({ ...formData, medico_id: e.target.value })}
                      required
                      disabled={(() => {
                        // Determinar se pode selecionar médico
                        if (user?.role === 'admin_master') {
                          return !formData.hospital_id
                        }
                        return !user?.hospital_id
                      })()}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm disabled:bg-gray-100"
                    >
                      <option value="">
                        {(() => {
                          if (user?.role === 'admin_master' && !formData.hospital_id) {
                            return 'Selecione um hospital primeiro'
                          }
                          if (medicos.length === 0) {
                            return 'Nenhum médico encontrado'
                          }
                          return 'Selecione um médico'
                        })()}
                      </option>
                      {medicos.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.nome} - {m.especialidade} {m.crm ? `(N ordem: ${m.crm})` : ''}
                        </option>
                      ))}
                    </select>
                  )}
                  {!loadingMedicos && medicos.length === 0 && (
                    <p className="mt-1 text-xs text-gray-500">
                      {user?.role === 'admin_master' && !formData.hospital_id
                        ? 'Selecione um hospital para ver os médicos disponíveis'
                        : 'Nenhum médico encontrado para este hospital'}
                    </p>
                  )}
                </div>
              )}

              {/* Data */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  Data <span className="text-red-500">*</span>
                </label>
                <input
                  type="date"
                  value={formData.data}
                  onChange={(e) => setFormData({ ...formData, data: e.target.value })}
                  min={hoje}
                  required
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                />
              </div>

              {/* Quantidade */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  Quantidade de Vagas <span className="text-red-500">*</span>
                </label>
                <input
                  type="number"
                  value={formData.quantidade}
                  onChange={(e) => setFormData({ ...formData, quantidade: parseInt(e.target.value) || 1 })}
                  min="1"
                  max="1000"
                  required
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                />
                <p className="mt-1 text-xs text-gray-500">Mínimo: 1 | Máximo: 1000</p>
              </div>

              {/* Observações */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  Observações <span className="text-gray-500 font-normal text-xs">(Opcional)</span>
                </label>
                <textarea
                  value={formData.observacoes}
                  onChange={(e) => setFormData({ ...formData, observacoes: e.target.value })}
                  rows={3}
                  placeholder="Motivo da adição de vagas..."
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm resize-none"
                />
              </div>

              {/* Botões */}
              <div className="flex gap-3 justify-end pt-4 border-t border-gray-200">
                <button
                  type="button"
                  onClick={resetForm}
                  disabled={saving}
                  className="px-4 py-2 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors disabled:opacity-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors disabled:opacity-50 flex items-center gap-2"
                >
                  {saving ? (
                    <>
                      <Loader2 className="animate-spin" size={16} />
                      Salvando...
                    </>
                  ) : (
                    <>
                      <Plus size={16} />
                      {editingVaga ? 'Atualizar' : 'Adicionar'}
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Lista de Vagas */}
      <div className="bg-white rounded-lg shadow overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Data</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Hospital</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Tipo</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Especialidade/Médico</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Quantidade</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Observações</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Criado Por</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Ações</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {vagas.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-6 py-8 text-center text-gray-500">
                    Nenhuma vaga extra encontrada
                  </td>
                </tr>
              ) : (
                vagas.map((vaga) => (
                  <tr key={vaga.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      {new Date(vaga.data).toLocaleDateString('pt-AO')}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      {vaga.hospital?.nome || '-'}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm">
                      {vaga.medico_id ? (
                        <span className="px-2 py-1 bg-blue-100 text-blue-800 rounded text-xs">Médico</span>
                      ) : (
                        <span className="px-2 py-1 bg-green-100 text-green-800 rounded text-xs">Especialidade</span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-900">
                      {vaga.medico ? (
                        <div>
                          <div className="font-medium">{vaga.medico.nome}</div>
                          <div className="text-xs text-gray-500">
                            {vaga.medico.especialidade} {vaga.medico.crm ? `(N ordem: ${vaga.medico.crm})` : ''}
                          </div>
                        </div>
                      ) : (
                        <span className="font-medium">{vaga.especialidade}</span>
                      )}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                      {vaga.quantidade}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-500 max-w-xs truncate">
                      {vaga.observacoes || '-'}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {vaga.criadoPor?.name || '-'}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm">
                      <div className="flex gap-2">
                        <button
                          onClick={() => handleEdit(vaga)}
                          className="text-blue-600 hover:text-blue-800 transition-colors"
                          title="Editar"
                        >
                          <Edit size={18} />
                        </button>
                        <button
                          onClick={() => setDeleteConfirm({ isOpen: true, id: vaga.id })}
                          className="text-red-600 hover:text-red-800 transition-colors"
                          title="Remover"
                        >
                          <Trash2 size={18} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <ConfirmDialog
        isOpen={deleteConfirm.isOpen}
        onClose={() => setDeleteConfirm({ isOpen: false, id: null })}
        onConfirm={handleDelete}
        title="Remover Vaga Extra"
        message="Tem certeza que deseja remover esta vaga extra? Esta ação não pode ser desfeita."
      />
    </div>
  )
}

