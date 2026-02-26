'use client'

import { useEffect, useState, useCallback } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { useRouter } from 'next/navigation'
import { API_URL } from '@/config/api'
import { api } from '@/utils/api'
import { Plus, Edit, Trash2, Loader2, Building2, GraduationCap } from 'lucide-react'

interface Hospital {
  id: number
  nome: string
  endereco?: string
  provincia_id?: number
  provincia?: {
    id: number
    nome: string
    codigo: string
  }
  telefone?: string
  email?: string
  nif?: string
  tipo: 'central' | 'municipal'
  nivel?: string
  ativo: boolean
  especialidades?: Especialidade[]
}

interface Provincia {
  id: number
  nome: string
  codigo: string
  ativo: boolean
}

interface Especialidade {
  id: number
  nome: string
  descricao?: string
  ativa: boolean
}

export default function HospitaisPage() {
  const { user, token, loading: authLoading } = useAuth()
  const router = useRouter()
  const [hospitais, setHospitais] = useState<Hospital[]>([])
  const [especialidades, setEspecialidades] = useState<Especialidade[]>([])
  const [provincias, setProvincias] = useState<Provincia[]>([])
  const [niveis, setNiveis] = useState<Array<{ nivel: string; descricao?: string }>>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [editingHospital, setEditingHospital] = useState<Hospital | null>(null)
  const [formData, setFormData] = useState({
    nome: '',
    endereco: '',
    provincia_id: '',
    telefone: '',
    email: '',
    nif: '',
    tipo: 'municipal' as 'central' | 'municipal',
    nivel: '',
    ativo: true,
    especialidades: [] as number[],
  })
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!authLoading && !user) {
      router.push('/gestao/login')
    } else if (user && user.role !== 'admin_master' && user.role !== 'admin' && user.role !== 'gestor') {
      router.push('/gestao/dashboard')
    }
  }, [user, authLoading, router])

  const fetchHospitais = useCallback(async () => {
    try {
      setLoading(true)
      // Se não for admin_master, buscar apenas o próprio hospital
      if (user && user.role !== 'admin_master' && user.hospital_id) {
        const data = await api.get(`/admin/hospitais/${user.hospital_id}`, token || undefined)
        const hospital = Array.isArray(data) ? data[0] : (data?.data || data)
        setHospitais(hospital ? [hospital] : [])
      } else {
        const data = await api.get('/admin/hospitais', token || undefined)
        // Garantir que sempre seja um array
        if (Array.isArray(data)) {
          setHospitais(data)
        } else if (data && Array.isArray(data.data)) {
          setHospitais(data.data)
        } else if (data && Array.isArray(data.hospitais)) {
          setHospitais(data.hospitais)
        } else {
          setHospitais([])
        }
      }
    } catch (error) {
      setHospitais([]) // Garantir que seja um array mesmo em caso de erro
      alert('Erro ao carregar hospitais')
    } finally {
      setLoading(false)
    }
  }, [token, user])

  const fetchEspecialidades = useCallback(async (hospitalId?: number) => {
    try {
      // Se um hospitalId for fornecido, buscar apenas as especialidades vinculadas a esse hospital
      if (hospitalId) {
        const data = await api.get(`/admin/hospitais/${hospitalId}/especialidades`, token || undefined)
        if (Array.isArray(data)) {
          setEspecialidades(data)
        } else if (data && Array.isArray(data.data)) {
          setEspecialidades(data.data)
        } else {
          setEspecialidades([])
        }
      } else {
        // Se não houver hospitalId, buscar todas as especialidades (para admin_master criar novos hospitais)
        const data = await api.get('/admin/especialidades', token || undefined)
        if (Array.isArray(data)) {
          setEspecialidades(data)
        } else if (data && Array.isArray(data.data)) {
          setEspecialidades(data.data)
        } else {
          setEspecialidades([])
        }
      }
    } catch (error) {
      setEspecialidades([])
    }
  }, [token])

  const fetchNiveis = useCallback(async () => {
    try {
      const data = await api.get('/admin/hospital-niveis', token || undefined)
      if (Array.isArray(data)) {
        setNiveis(data)
      } else if (data && Array.isArray(data.data)) {
        setNiveis(data.data)
      } else {
        setNiveis([])
      }
    } catch (error) {
      setNiveis([])
    }
  }, [token])

  const fetchProvincias = useCallback(async () => {
    try {
      const apiUrl = API_URL || 'http://localhost:8001/api'
      
      // Tentar primeiro a rota admin (retorna todas as províncias)
      let response = await fetch(`${apiUrl}/admin/provincias`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      
      // Se falhar, tentar a rota pública (retorna apenas ativas)
      if (!response.ok) {
        response = await fetch(`${apiUrl}/provincias`, {
          headers: { Authorization: `Bearer ${token}` },
        })
      }
      
      if (response.ok) {
        const data = await response.json()
        
        // Ambas as rotas retornam { data: [...] }
        let provinciasList: Provincia[] = []
        if (Array.isArray(data)) {
          provinciasList = data
        } else if (data?.data && Array.isArray(data.data)) {
          provinciasList = data.data
        }
        
        // Filtrar apenas ativas se necessário (a rota pública já filtra, mas a admin não)
        // Tratar null/undefined como ativo (true)
        const provinciasAtivas = provinciasList.filter((p: any) => {
          const ativo = p.ativo !== undefined && p.ativo !== null ? p.ativo : true
          return ativo === true
        })
        
        setProvincias(provinciasAtivas)
      } else {
        setProvincias([])
      }
    } catch (error) {
      setProvincias([])
    }
  }, [token])

  useEffect(() => {
    if (user && user.role === 'admin_master') {
      fetchHospitais()
      fetchEspecialidades()
      fetchNiveis()
      fetchProvincias()
    }
  }, [user, fetchHospitais, fetchEspecialidades, fetchNiveis, fetchProvincias])

  // Garantir que as províncias sejam carregadas quando o formulário é aberto
  useEffect(() => {
    if (showForm && provincias.length === 0 && user?.role === 'admin_master') {
      fetchProvincias()
    }
  }, [showForm, provincias.length, user, fetchProvincias])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)

    try {
      // Validar que nivel foi selecionado (obrigatório)
      if (!formData.nivel || formData.nivel.trim() === '') {
        alert('Por favor, selecione um nível para o hospital')
        setSaving(false)
        return
      }

      // Validar que provincia foi selecionada (obrigatório)
      if (!formData.provincia_id || formData.provincia_id === '') {
        alert('Por favor, selecione uma província para o hospital')
        setSaving(false)
        return
      }
      
      // Preparar dados para envio - nivel e provincia_id são obrigatórios
      const nivelVal = formData.nivel?.trim() || ''
      
      // Validar nivel antes de enviar
      if (!nivelVal) {
        alert('Por favor, selecione um nível para o hospital')
        setSaving(false)
        return
      }
      
      const nifVal = formData.nif?.trim() || null
      
      const dataToSend: any = {
        nome: formData.nome,
        endereco: formData.endereco || null,
        provincia_id: parseInt(formData.provincia_id.toString()),
        telefone: formData.telefone || null,
        email: formData.email || null,
        tipo: formData.tipo,
        nivel: nivelVal,
        ativo: Boolean(formData.ativo),
        especialidades: formData.especialidades || [],
      }
      
      // Só incluir nif se tiver valor
      if (nifVal) {
        dataToSend.nif = nifVal
      }
      
      if (editingHospital) {
        await api.put(`/admin/hospitais/${editingHospital.id}`, dataToSend, token || undefined)
      } else {
        await api.post('/admin/hospitais', dataToSend, token || undefined)
      }

      await fetchHospitais()
      resetForm()
      alert(editingHospital ? 'Hospital atualizado com sucesso!' : 'Hospital criado com sucesso!')
    } catch (error: any) {
      // Mostrar mensagem de erro mais detalhada
      let errorMessage = 'Erro ao salvar hospital'
      if (error.response?.data) {
        if (error.response.data.errors) {
          // Erro de validação - mostrar todos os erros
          const errors = Object.values(error.response.data.errors).flat()
          errorMessage = errors.join(', ')
        } else if (error.response.data.message) {
          errorMessage = error.response.data.message
        }
      } else if (error.message) {
        errorMessage = error.message
      }
      
      alert(errorMessage)
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id: number) => {
    if (!confirm('Tem certeza que deseja deletar este hospital?')) return

    try {
      await api.delete(`/admin/hospitais/${id}`, token || undefined)
      await fetchHospitais()
      alert('Hospital deletado com sucesso!')
    } catch (error: any) {
      const errorMessage = error.response?.data?.message || error.message || 'Erro ao deletar hospital'
      alert(errorMessage)
    }
  }

  const handleEdit = async (hospital: Hospital) => {
    setEditingHospital(hospital)
    
    // Garantir que as províncias estejam carregadas antes de abrir o formulário
    if (provincias.length === 0) {
      await fetchProvincias()
    }
    
    // Carregar especialidades do hospital se não estiverem carregadas
    let especialidadesIds: number[] = []
    if (hospital.especialidades && hospital.especialidades.length > 0) {
      especialidadesIds = hospital.especialidades.map(e => e.id)
    } else {
      try {
        const data = await api.get(`/admin/hospitais/${hospital.id}/especialidades`, token || undefined)
        if (Array.isArray(data)) {
          especialidadesIds = data.map((e: Especialidade) => e.id)
        } else if (data && Array.isArray(data.data)) {
          especialidadesIds = data.data.map((e: Especialidade) => e.id)
        }
      } catch (error) {
        // Erro ao buscar especialidades (silencioso)
      }
    }
    
    // Converter provincia_id para string, tratando null/undefined
    // Pode vir como number, string, null ou undefined
    // Também pode vir do relacionamento provincia.id
    let provinciaId = ''
    if (hospital.provincia_id !== null && hospital.provincia_id !== undefined) {
      provinciaId = String(hospital.provincia_id)
    } else if (hospital.provincia && hospital.provincia.id) {
      // Se não tiver provincia_id direto, tentar pegar do relacionamento
      provinciaId = String(hospital.provincia.id)
    }
    
    setFormData({
      nome: hospital.nome,
      endereco: hospital.endereco || '',
      provincia_id: provinciaId,
      telefone: hospital.telefone || '',
      email: hospital.email || '',
      nif: hospital.nif || '',
      tipo: hospital.tipo,
      nivel: hospital.nivel || '',
      ativo: hospital.ativo,
      especialidades: especialidadesIds,
    })
    setShowForm(true)
  }

  const resetForm = () => {
    setFormData({
      nome: '',
      endereco: '',
      provincia_id: '',
      telefone: '',
      email: '',
      nif: '',
      tipo: 'municipal',
      nivel: '',
      ativo: true,
      especialidades: [],
    })
    setEditingHospital(null)
    setShowForm(false)
  }

  const toggleEspecialidade = (especialidadeId: number) => {
    setFormData(prev => ({
      ...prev,
      especialidades: prev.especialidades.includes(especialidadeId)
        ? prev.especialidades.filter(id => id !== especialidadeId)
        : [...prev.especialidades, especialidadeId]
    }))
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
          <h1 className="text-3xl font-bold text-gray-900">Hospitais</h1>
          <p className="text-gray-600 mt-1">
            {user?.role === 'admin_master' 
              ? 'Gerencie os hospitais do sistema' 
              : 'Gerencie as especialidades do seu hospital'}
          </p>
        </div>
        {user?.role === 'admin_master' && (
          <button
            onClick={async () => {
              // Garantir que as províncias estejam carregadas antes de abrir o formulário
              if (provincias.length === 0) {
                await fetchProvincias()
              }
              setShowForm(true)
            }}
            className="flex items-center gap-2 bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 transition"
          >
            <Plus className="w-5 h-5" />
            Novo Hospital
          </button>
        )}
      </div>

      {showForm && (
        <div className="bg-white rounded-lg shadow-lg p-6 border border-gray-200">
          <h2 className="text-xl font-bold mb-4">
            {editingHospital ? 'Editar Hospital' : 'Novo Hospital'}
          </h2>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-semibold mb-1">Nome *</label>
                <input
                  type="text"
                  value={formData.nome}
                  onChange={(e) => setFormData({ ...formData, nome: e.target.value })}
                  required
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                  placeholder="Hospital Municipal de..."
                />
              </div>
              <div>
                <label className="block text-sm font-semibold mb-1">Tipo *</label>
                <select
                  value={formData.tipo}
                  onChange={(e) => setFormData({ ...formData, tipo: e.target.value as 'central' | 'municipal' })}
                  required
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                >
                  <option value="municipal">Municipal</option>
                  <option value="central">Central</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-semibold mb-1">
                  Nível <span className="text-red-500">*</span>
                </label>
                <select
                  value={formData.nivel}
                  onChange={(e) => setFormData({ ...formData, nivel: e.target.value })}
                  required
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                >
                  <option value="">Selecione um nível</option>
                  {niveis.map((nivel) => (
                    <option key={nivel.nivel} value={nivel.nivel}>
                      Nível {nivel.nivel} {nivel.descricao ? `- ${nivel.descricao}` : ''}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-semibold mb-1">
                  Província <span className="text-red-500">*</span>
                </label>
                <select
                  value={formData.provincia_id}
                  onChange={(e) => setFormData({ ...formData, provincia_id: e.target.value })}
                  required
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                  disabled={provincias.length === 0}
                >
                  <option value="">
                    {provincias.length === 0 ? 'Carregando províncias...' : 'Selecione uma província'}
                  </option>
                  {provincias.map((provincia) => (
                    <option key={provincia.id} value={provincia.id}>
                      {provincia.nome}
                    </option>
                  ))}
                </select>
                {provincias.length === 0 && (
                  <p className="text-xs text-yellow-600 mt-1">
                    Aguarde enquanto as províncias são carregadas...
                  </p>
                )}
              </div>
            </div>
            <div>
              <label className="block text-sm font-semibold mb-1">Endereço</label>
              <textarea
                value={formData.endereco}
                onChange={(e) => setFormData({ ...formData, endereco: e.target.value })}
                rows={2}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                placeholder="Rua, número, bairro..."
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-semibold mb-1">Telefone</label>
                <input
                  type="text"
                  value={formData.telefone}
                  onChange={(e) => setFormData({ ...formData, telefone: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                  placeholder="+244 923 456 789"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold mb-1">Email</label>
                <input
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                  placeholder="hospital@exemplo.com"
                />
              </div>
            </div>
            <div>
              <label className="block text-sm font-semibold mb-1">NIF do Hospital</label>
              <input
                type="text"
                value={formData.nif}
                onChange={(e) => setFormData({ ...formData, nif: e.target.value.toUpperCase() })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg uppercase"
                placeholder="14 caracteres (letras e números)"
                maxLength={14}
              />
              <p className="text-xs text-gray-500 mt-1">
                Usado como fallback para gerar RUPE quando o paciente não tem NIF. Opcional.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="ativo"
                checked={formData.ativo}
                onChange={(e) => setFormData({ ...formData, ativo: e.target.checked })}
                className="w-4 h-4"
              />
              <label htmlFor="ativo" className="text-sm font-semibold">Ativo</label>
            </div>
            
            <div>
              <label className="block text-sm font-semibold mb-2 flex items-center gap-2">
                <GraduationCap className="w-4 h-4" />
                Especialidades Disponíveis
              </label>
              <p className="text-xs text-gray-600 mb-2 bg-blue-50 border border-blue-200 rounded-lg p-2">
                <strong>Como associar:</strong> Marque as especialidades que deseja ativar no seu hospital. 
                As especialidades marcadas serão associadas ao hospital e ficarão disponíveis para agendamento.
              </p>
              <div className="border border-gray-300 rounded-lg p-3 max-h-64 overflow-y-auto bg-gray-50">
                {especialidades.length === 0 ? (
                  <p className="text-sm text-gray-500">Nenhuma especialidade cadastrada</p>
                ) : (
                  <div className="space-y-2">
                    {especialidades.map((especialidade) => (
                      <label
                        key={especialidade.id}
                        className="flex items-center gap-2 cursor-pointer hover:bg-white p-2 rounded transition-colors"
                      >
                        <input
                          type="checkbox"
                          checked={formData.especialidades.includes(especialidade.id)}
                          onChange={() => toggleEspecialidade(especialidade.id)}
                          className="w-4 h-4 text-green-600 focus:ring-green-500"
                        />
                        <span className="text-sm font-medium">{especialidade.nome}</span>
                        {especialidade.descricao && (
                          <span className="text-xs text-gray-500 ml-auto">({especialidade.descricao.substring(0, 50)}...)</span>
                        )}
                      </label>
                    ))}
                  </div>
                )}
              </div>
              {formData.especialidades.length > 0 && (
                <p className="text-xs text-green-600 font-semibold mt-2 bg-green-50 border border-green-200 rounded-lg p-2">
                  ✓ {formData.especialidades.length} especialidade(s) selecionada(s) - serão ativadas no seu hospital
                </p>
              )}
            </div>
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={saving}
                className="flex-1 bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 disabled:opacity-50"
              >
                {saving ? 'Salvando...' : editingHospital ? 'Atualizar' : 'Criar'}
              </button>
              <button
                type="button"
                onClick={resetForm}
                className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
              >
                Cancelar
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="bg-white rounded-lg shadow-lg border border-gray-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Nome</th>
                <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Tipo</th>
                <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Província</th>
                <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Nível</th>
                <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Contato</th>
                <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Status</th>
                <th className="px-6 py-3 text-right text-xs font-semibold text-gray-600 uppercase">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {!Array.isArray(hospitais) || hospitais.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-8 text-center text-gray-500">
                    <Building2 className="w-12 h-12 mx-auto mb-2 text-gray-400" />
                    <p>Nenhum hospital cadastrado</p>
                  </td>
                </tr>
              ) : (
                hospitais.map((hospital) => (
                  <tr key={hospital.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4">
                      <div className="font-semibold">{hospital.nome}</div>
                      {hospital.endereco && (
                        <div className="text-sm text-gray-500 line-clamp-1">{hospital.endereco}</div>
                      )}
                      {hospital.especialidades && hospital.especialidades.length > 0 && (
                        <div className="text-xs text-gray-400 mt-1">
                          {hospital.especialidades.length} especialidade(s)
                        </div>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      {hospital.tipo === 'central' ? (
                        <span className="px-2 py-1 bg-blue-100 text-blue-800 rounded-full text-xs font-semibold">
                          Central
                        </span>
                      ) : (
                        <span className="px-2 py-1 bg-purple-100 text-purple-800 rounded-full text-xs font-semibold">
                          Municipal
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      {hospital.provincia ? (
                        <span className="text-sm font-medium text-gray-700">{hospital.provincia.nome}</span>
                      ) : (
                        <span className="text-sm text-gray-400">-</span>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      {hospital.nivel ? (
                        <span className="px-2 py-1 bg-indigo-100 text-indigo-800 rounded-full text-xs font-semibold">
                          Nível {hospital.nivel}
                        </span>
                      ) : (
                        <span className="text-sm text-gray-400">-</span>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      <div className="text-sm">
                        {hospital.telefone && <div>{hospital.telefone}</div>}
                        {hospital.email && <div className="text-gray-500">{hospital.email}</div>}
                        {hospital.nif && <div className="text-gray-500">NIF: {hospital.nif}</div>}
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      {hospital.ativo ? (
                        <span className="px-2 py-1 bg-green-100 text-green-800 rounded-full text-xs">Ativo</span>
                      ) : (
                        <span className="px-2 py-1 bg-gray-100 text-gray-800 rounded-full text-xs">Inativo</span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => handleEdit(hospital)}
                          className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition"
                          title="Editar especialidades"
                        >
                          <Edit className="w-4 h-4" />
                        </button>
                        {user?.role === 'admin_master' && (
                          <button
                            onClick={() => handleDelete(hospital.id)}
                            className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition"
                            title="Deletar hospital"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

