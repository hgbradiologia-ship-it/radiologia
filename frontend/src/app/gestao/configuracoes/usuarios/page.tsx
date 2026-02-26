'use client'

import { useEffect, useState, useCallback } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { useRouter } from 'next/navigation'
import { Plus, Edit, Trash2, Loader2, UserPlus, Shield, User, Mail, Lock } from 'lucide-react'
import { API_URL } from '@/config/api'
import { toast } from '@/components/ui/Toast'
import ConfirmDialog from '@/components/ui/ConfirmDialog'
import Select from '@/components/ui/Select'
import { User as UserType } from '@/types'

export default function UsuariosPage() {
  const { user, token, loading: authLoading } = useAuth()
  const router = useRouter()
  const [usuarios, setUsuarios] = useState<UserType[]>([])
  const [medicos, setMedicos] = useState<{ id: number; nome: string }[]>([])
  const [hospitais, setHospitais] = useState<{ id: number; nome: string; tipo: string }[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [editingUser, setEditingUser] = useState<UserType | null>(null)
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    role: 'atendente' as 'admin_master' | 'admin' | 'gestor' | 'atendente' | 'medico' | 'contabilista',
    medico_id: '',
    hospital_id: '',
  })
  const [saving, setSaving] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')
  const [roleFilter, setRoleFilter] = useState<string>('')
  const [deleteConfirm, setDeleteConfirm] = useState<{ isOpen: boolean; id: number | null }>({
    isOpen: false,
    id: null,
  })

  useEffect(() => {
    if (!authLoading) {
      if (!user) {
        router.push('/gestao/login')
        return
      }
      
      // Verificar se o usuário tem permissão antes de fazer qualquer coisa
      if (user.role !== 'admin' && user.role !== 'admin_master') {
        router.push('/gestao/dashboard')
        return
      }
      
      // Só fazer requisições se o usuário for admin ou admin_master
      if (token && (user.role === 'admin' || user.role === 'admin_master')) {
        fetchUsuarios()
        fetchMedicos()
        fetchHospitais()
      }
    }
  }, [user, authLoading, router, token])

  const fetchHospitais = async () => {
    try {
      const response = await fetch(`${API_URL}/admin/hospitais?ativos=true`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (response.ok) {
        const data = await response.json()
        const hospitaisList = Array.isArray(data) ? data : (data.data || [])
        setHospitais(hospitaisList.filter((h: any) => h.ativo !== false))
      }
    } catch (error) {
      console.error('Erro ao buscar hospitais:', error)
    }
  }

  const fetchMedicos = async () => {
    try {
      const response = await fetch(`${API_URL}/admin/medicos`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (response.ok) {
        const data = await response.json()
        let medicosList = (data.data || data || []).map((m: any) => ({ 
          id: m.id, 
          nome: m.nome, 
          hospital_id: m.hospital_id || (m.hospital ? m.hospital.id : null)
        }))
        
        // Se for admin normal (não admin_master), garantir que apenas médicos do seu hospital sejam mostrados
        // O backend já faz esse filtro no MedicoController, mas adicionamos aqui como camada extra de segurança
        // Admin normal tem role 'admin', enquanto admin_master tem role 'admin_master'
        if (user && user.role === 'admin' && (user as any).hospital_id) {
          medicosList = medicosList.filter((m: any) => {
            // Extrair hospital_id do médico (pode vir direto ou do relacionamento hospital)
            const medicoHospitalId = m.hospital_id || (m.hospital ? m.hospital.id : null)
            // Comparar com o hospital_id do usuário admin
            return medicoHospitalId && medicoHospitalId === (user as any).hospital_id
          })
        }
        
        setMedicos(medicosList.map((m: any) => ({ id: m.id, nome: m.nome })))
      }
    } catch (error) {
      console.error('Erro ao buscar médicos:', error)
    }
  }

  const fetchUsuarios = useCallback(async () => {
    // Verificar permissão antes de fazer a requisição
    if (!user || (user.role !== 'admin' && user.role !== 'admin_master')) {
      console.warn('Usuário sem permissão para acessar usuários')
      return
    }
    
    try {
      setLoading(true)
      const params = new URLSearchParams()
      if (searchTerm) params.append('search', searchTerm)
      if (roleFilter) params.append('role', roleFilter)

      const response = await fetch(
        `${API_URL}/admin/users?${params.toString()}`,
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      )
      
      console.log('Response status:', response.status)
      console.log('Response ok:', response.ok)
      
      if (response.ok) {
        const data = await response.json()
        setUsuarios(data.data || data || [])
      } else {
        const errorData = await response.json().catch(() => ({ message: 'Erro desconhecido' }))
        console.error('Erro ao carregar usuários:', errorData)
        console.error('Status:', response.status)
        toast.error(errorData.message || 'Erro ao carregar usuários')
      }
    } catch (error) {
      console.error('Erro ao buscar usuários:', error)
      toast.error('Erro ao carregar usuários')
    } finally {
      setLoading(false)
    }
  }, [token, searchTerm, roleFilter, user])

  useEffect(() => {
    fetchUsuarios()
  }, [fetchUsuarios])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)

    try {
      const payload: any = {
        name: formData.name,
        email: formData.email,
        role: formData.role,
      }

      if (formData.password) {
        payload.password = formData.password
      }

      // Admin_master não precisa de hospital_id
      if (formData.role === 'admin_master') {
        payload.hospital_id = null
      } else if (formData.role === 'medico' && formData.medico_id) {
        payload.medico_id = parseInt(formData.medico_id)
        // Se for médico, usar o hospital do médico
        try {
          const medicoResponse = await fetch(`${API_URL}/admin/medicos/${formData.medico_id}`, {
            headers: { Authorization: `Bearer ${token}` },
          })
          if (medicoResponse.ok) {
            const medicoData = await medicoResponse.json()
            if (medicoData.data?.hospital_id) {
              payload.hospital_id = medicoData.data.hospital_id
            } else {
              toast.error('O médico selecionado não está associado a um hospital')
              setSaving(false)
              return
            }
          } else {
            toast.error('Erro ao buscar dados do médico')
            setSaving(false)
            return
          }
        } catch (error) {
          console.error('Erro ao buscar médico:', error)
          toast.error('Erro ao buscar dados do médico')
          setSaving(false)
          return
        }
      } else {
        // Para outros roles (atendente, gestor, admin, contabilista), hospital_id é obrigatório
        // Se for admin normal criando atendente, médico ou contabilista, usar o hospital do admin automaticamente
        if (user && user.role === 'admin' && (formData.role === 'atendente' || formData.role === 'medico' || formData.role === 'contabilista') && (user as any).hospital_id) {
          payload.hospital_id = (user as any).hospital_id
        } else if ((formData.role === 'atendente' || formData.role === 'contabilista') && user && user.role === 'admin_master' && formData.hospital_id) {
          // Admin_master pode escolher hospital para atendente e contabilista
          payload.hospital_id = parseInt(formData.hospital_id)
        } else if (!formData.hospital_id) {
          toast.error('É necessário selecionar um hospital')
          setSaving(false)
          return
        } else {
          payload.hospital_id = parseInt(formData.hospital_id)
        }
      }
      
      // Garantir que atendente e contabilista sempre tenham hospital_id (validação final)
      if ((formData.role === 'atendente' || formData.role === 'contabilista') && !payload.hospital_id) {
        if (user && user.role === 'admin' && (user as any).hospital_id) {
          payload.hospital_id = (user as any).hospital_id
        } else if (user && user.role === 'admin_master' && formData.hospital_id) {
        payload.hospital_id = parseInt(formData.hospital_id)
        } else {
          toast.error(`É necessário selecionar um hospital para o ${formData.role === 'contabilista' ? 'contabilista' : 'atendente'}`)
          setSaving(false)
          return
        }
      }

      // Debug: verificar payload antes de enviar
      console.log('Payload sendo enviado:', payload)
      console.log('User atual:', user)
      console.log('FormData:', formData)
      console.log('Role:', formData.role)
      console.log('Hospital ID no payload:', payload.hospital_id)

      const url = editingUser
        ? `${API_URL}/admin/users/${editingUser.id}`
        : `${API_URL}/admin/users`

      const method = editingUser ? 'PUT' : 'POST'

      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      })

      console.log('Response status:', response.status)
      console.log('Response ok:', response.ok)

      if (response.ok) {
        const responseData = await response.json()
        console.log('Usuário criado/atualizado com sucesso:', responseData)
        toast.success(editingUser ? 'Usuário atualizado com sucesso!' : 'Usuário criado com sucesso!')
        setShowForm(false)
        resetForm()
        fetchUsuarios()
      } else {
        const errorData = await response.json().catch(() => ({ message: 'Erro desconhecido' }))
        console.error('Erro ao salvar usuário - Status:', response.status)
        console.error('Erro ao salvar usuário - Dados:', errorData)
        console.error('Erro ao salvar usuário - Payload enviado:', payload)
        
        const errorMessage = errorData.errors
          ? Object.values(errorData.errors).flat().join(', ')
          : errorData.message || 'Erro ao salvar usuário'
        toast.error(errorMessage)
        
        // Se for erro de hospital_id, mostrar mensagem mais clara
        if (errorData.errors?.hospital_id) {
          console.error('Erro de hospital_id:', errorData.errors.hospital_id)
          toast.error(`Erro de hospital: ${Array.isArray(errorData.errors.hospital_id) ? errorData.errors.hospital_id.join(', ') : errorData.errors.hospital_id}`)
        }
      }
    } catch (error) {
      console.error('Erro ao salvar usuário:', error)
      toast.error('Erro ao salvar usuário')
    } finally {
      setSaving(false)
    }
  }

  const handleEdit = (user: UserType) => {
    setEditingUser(user)
    setFormData({
      name: user.name,
      email: user.email,
      password: '',
      role: user.role,
      medico_id: user.medico_id?.toString() || '',
      hospital_id: user.hospital_id?.toString() || '',
    })
    setShowForm(true)
  }

  const handleDelete = async () => {
    if (!deleteConfirm.id) return

    try {
      const response = await fetch(`${API_URL}/admin/users/${deleteConfirm.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      })

      if (response.ok) {
        toast.success('Usuário deletado com sucesso!')
        fetchUsuarios()
      } else {
        const errorData = await response.json()
        toast.error(errorData.message || 'Erro ao deletar usuário')
      }
    } catch (error) {
      console.error('Erro ao deletar usuário:', error)
      toast.error('Erro ao deletar usuário')
    } finally {
      setDeleteConfirm({ isOpen: false, id: null })
    }
  }

  const resetForm = () => {
    // Se for admin normal, definir hospital_id automaticamente
    const hospitalId = user && user.role === 'admin' && (user as any).hospital_id 
      ? (user as any).hospital_id.toString() 
      : ''
    
    setFormData({
      name: '',
      email: '',
      password: '',
      role: 'atendente',
      medico_id: '',
      hospital_id: hospitalId,
    })
    setEditingUser(null)
  }

  const getRoleBadgeColor = (role: string) => {
    switch (role) {
      case 'admin_master':
        return 'bg-purple-100 text-purple-800'
      case 'admin':
        return 'bg-red-100 text-red-800'
      case 'gestor':
        return 'bg-blue-100 text-blue-800'
      case 'medico':
        return 'bg-green-100 text-green-800'
      case 'contabilista':
        return 'bg-yellow-100 text-yellow-800'
      default:
        return 'bg-gray-100 text-gray-800'
    }
  }

  const getRoleLabel = (role: string) => {
    switch (role) {
      case 'admin_master':
        return 'Admin Master'
      case 'admin':
        return 'Administrador'
      case 'gestor':
        return 'Gestor'
      case 'medico':
        return 'Médico'
      case 'contabilista':
        return 'Contabilista'
      default:
        return 'Atendente'
    }
  }

  // Verificar se o usuário tem permissão antes de renderizar
  if (authLoading || loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="w-8 h-8 animate-spin text-green-600" />
      </div>
    )
  }

  // Se não for admin ou admin_master, não renderizar nada (já foi redirecionado)
  if (!user || (user.role !== 'admin' && user.role !== 'admin_master')) {
    return null
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-[95rem] mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-gray-900 flex items-center gap-3">
                <Shield className="w-8 h-8 text-green-600" />
                Gestão de Usuários
              </h1>
              <p className="mt-2 text-gray-600">Gerencie usuários do sistema</p>
            </div>
            <button
              onClick={() => {
                resetForm()
                setShowForm(true)
              }}
              className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
            >
              <Plus className="w-5 h-5" />
              Novo Usuário
            </button>
          </div>
        </div>

        {/* Filtros */}
        <div className="bg-white rounded-lg shadow-sm p-4 mb-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Buscar</label>
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Nome ou email..."
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Filtrar por Perfil</label>
              <Select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
                options={[
                  { value: '', label: 'Todos' },
                  ...(user?.role === 'admin_master' ? [
                  { value: 'admin', label: 'Administrador' },
                  { value: 'gestor', label: 'Gestor' },
                  ] : []),
                  { value: 'atendente', label: 'Atendente' },
                  { value: 'medico', label: 'Médico' },
                  { value: 'contabilista', label: 'Contabilista' },
                ]}
              />
            </div>
          </div>
        </div>

        {/* Lista de Usuários */}
        <div className="bg-white rounded-lg shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    NOME
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    EMAIL
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    PERFIL
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    VINCULAÇÃO / HOSPITAL
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    CRIADO EM
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Ações
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {usuarios.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-8 text-center text-gray-500">
                      Nenhum usuário encontrado
                    </td>
                  </tr>
                ) : (
                  usuarios.map((usuario) => (
                    <tr key={usuario.id} className="hover:bg-gray-50">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center">
                          <User className="w-5 h-5 text-gray-400 mr-2" />
                          <span className="text-sm font-medium text-gray-900">{usuario.name}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center">
                          <Mail className="w-4 h-4 text-gray-400 mr-2" />
                          <span className="text-sm text-gray-900">{usuario.email}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className={`px-2 py-1 text-xs font-semibold rounded-full ${getRoleBadgeColor(usuario.role)}`}>
                          {getRoleLabel(usuario.role)}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {usuario.role === 'medico' && usuario.medico ? (
                          <div className="flex flex-col">
                            <span className="text-green-700 font-medium">Médico: {usuario.medico.nome}</span>
                            {usuario.medico.especialidade && (
                              <span className="text-xs text-gray-500">{usuario.medico.especialidade}</span>
                            )}
                            {usuario.medico.hospital && (
                              <span className="text-xs text-gray-500">
                                Hospital: {usuario.medico.hospital.nome} ({usuario.medico.hospital.tipo === 'central' ? 'Central' : 'Municipal'})
                              </span>
                            )}
                          </div>
                        ) : usuario.role === 'admin_master' ? (
                          <span className="text-purple-700 font-medium">Sistema Completo</span>
                        ) : (usuario.role === 'gestor' || usuario.role === 'admin') && usuario.hospital ? (
                          <div className="flex flex-col">
                            <span className={usuario.role === 'admin' ? 'text-red-700 font-medium' : 'text-blue-700 font-medium'}>
                              Hospital: {usuario.hospital.nome}
                            </span>
                            <span className="text-xs text-gray-500">
                              {usuario.hospital.tipo === 'central' ? 'Hospital Central' : 'Hospital Municipal'}
                            </span>
                          </div>
                        ) : (usuario.role === 'atendente' || usuario.role === 'contabilista') && usuario.hospital ? (
                          <div className="flex flex-col">
                            <span className={usuario.role === 'contabilista' ? 'text-yellow-700 font-medium' : 'text-yellow-700 font-medium'}>
                              Hospital: {usuario.hospital.nome}
                            </span>
                            <span className="text-xs text-gray-500">
                              {usuario.hospital.tipo === 'central' ? 'Hospital Central' : 'Hospital Municipal'}
                            </span>
                          </div>
                        ) : (usuario.role === 'atendente' || usuario.role === 'contabilista') ? (
                          <span className="text-gray-500 italic">Sem vinculação</span>
                        ) : (
                          <span className="text-orange-600 font-medium">⚠️ Sem vinculação</span>
                        )}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        {usuario.created_at
                          ? new Date(usuario.created_at).toLocaleDateString('pt-AO')
                          : '-'}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => handleEdit(usuario)}
                            className="text-blue-600 hover:text-blue-900 p-2 hover:bg-blue-50 rounded transition-colors"
                            title="Editar"
                          >
                            <Edit className="w-4 h-4" />
                          </button>
                          {usuario.id !== user?.id && (
                            <button
                              onClick={() => setDeleteConfirm({ isOpen: true, id: usuario.id })}
                              className="text-red-600 hover:text-red-900 p-2 hover:bg-red-50 rounded transition-colors"
                              title="Deletar"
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

        {/* Modal de Formulário */}
        {showForm && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
              <div className="p-6 border-b border-gray-200">
                <div className="flex items-center justify-between">
                  <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
                    <UserPlus className="w-6 h-6 text-green-600" />
                    {editingUser ? 'Editar Usuário' : 'Novo Usuário'}
                  </h2>
                  <button
                    onClick={() => {
                      setShowForm(false)
                      resetForm()
                    }}
                    className="text-gray-400 hover:text-gray-600"
                  >
                    ✕
                  </button>
                </div>
              </div>

              <form onSubmit={handleSubmit} className="p-6 space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Nome Completo *
                  </label>
                  <input
                    type="text"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    required
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Email *
                  </label>
                  <input
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    required
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Senha {!editingUser && '*'}
                  </label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                    <input
                      type="password"
                      value={formData.password}
                      onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                      required={!editingUser}
                      minLength={6}
                      className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                      placeholder={editingUser ? 'Deixe em branco para manter a senha atual' : 'Mínimo 6 caracteres'}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Perfil *
                  </label>
                  <Select
                    value={formData.role}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        role: e.target.value as 'admin' | 'gestor' | 'atendente' | 'medico' | 'contabilista',
                        medico_id: e.target.value !== 'medico' ? '' : formData.medico_id,
                        hospital_id: (e.target.value !== 'gestor' && e.target.value !== 'admin' && e.target.value !== 'contabilista') ? '' : formData.hospital_id,
                      })
                    }
                    options={[
                      ...(user?.role === 'admin_master' ? [{ value: 'admin_master', label: 'Administrador Master' }] : []),
                      ...(user?.role === 'admin_master' ? [{ value: 'admin', label: 'Administrador (Hospital Central)' }] : []),
                      ...(user?.role === 'admin_master' ? [{ value: 'gestor', label: 'Gestor (Hospital Municipal)' }] : []),
                      ...(user?.role === 'admin' ? [{ value: 'atendente', label: 'Atendente' }] : []),
                      ...(user?.role === 'admin' ? [{ value: 'medico', label: 'Médico' }] : []),
                      ...(user?.role === 'admin' || user?.role === 'admin_master' ? [{ value: 'contabilista', label: 'Contabilista' }] : []),
                    ]}
                  />
                </div>

                {formData.role === 'medico' && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Médico Vinculado *
                    </label>
                    <Select
                      value={formData.medico_id}
                      onChange={(e) => setFormData({ ...formData, medico_id: e.target.value })}
                      options={[
                        { value: '', label: 'Selecione um médico...' },
                        ...medicos.map((m) => ({ value: m.id.toString(), label: m.nome })),
                      ]}
                    />
                  </div>
                )}

                {formData.role === 'gestor' && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Hospital Municipal *
                    </label>
                    <Select
                      value={formData.hospital_id}
                      onChange={(e) => setFormData({ ...formData, hospital_id: e.target.value })}
                      options={[
                        { value: '', label: 'Selecione um hospital municipal...' },
                        ...hospitais
                          .filter((h) => h.tipo === 'municipal')
                          .map((h) => ({ value: h.id.toString(), label: h.nome })),
                      ]}
                    />
                    <p className="text-xs text-gray-500 mt-1">
                      O gestor será responsável por gerenciar consultas deste hospital municipal
                    </p>
                  </div>
                )}

                {formData.role === 'admin_master' && (
                  <div className="bg-purple-50 border border-purple-200 rounded-lg p-3">
                    <p className="text-xs text-purple-800">
                      <strong>Administrador Master:</strong> Não precisa estar associado a um hospital específico. Tem acesso total ao sistema e pode criar administradores e gestores.
                    </p>
                  </div>
                )}

                {formData.role === 'admin' && user && user.role === 'admin_master' && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Hospital Central *
                    </label>
                    <Select
                      value={formData.hospital_id}
                      onChange={(e) => setFormData({ ...formData, hospital_id: e.target.value })}
                      options={[
                        { value: '', label: 'Selecione um hospital central...' },
                        ...hospitais
                          .filter((h) => h.tipo === 'central')
                          .map((h) => ({ value: h.id.toString(), label: h.nome })),
                      ]}
                    />
                    <p className="text-xs text-gray-500 mt-1">
                      O administrador será responsável por gerenciar consultas deste hospital central
                    </p>
                  </div>
                )}

                {formData.role === 'atendente' && (
                  <div>
                    {user && user.role === 'admin_master' ? (
                      <>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Hospital *
                        </label>
                        <Select
                          value={formData.hospital_id}
                          onChange={(e) => setFormData({ ...formData, hospital_id: e.target.value })}
                          options={[
                            { value: '', label: 'Selecione um hospital...' },
                            ...hospitais.map((h) => ({ value: h.id.toString(), label: `${h.nome} (${h.tipo === 'central' ? 'Central' : 'Municipal'})` })),
                          ]}
                        />
                        <p className="text-xs text-gray-500 mt-1">
                          O atendente será associado a este hospital
                        </p>
                      </>
                    ) : (
                      <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                        <p className="text-xs text-blue-800">
                          <strong>Hospital:</strong> O atendente será automaticamente associado ao seu hospital ({(user as any)?.hospital?.nome || 'seu hospital'})
                        </p>
                      </div>
                    )}
                  </div>
                )}

                {formData.role === 'contabilista' && (
                  <div>
                    {user && user.role === 'admin_master' ? (
                      <>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Hospital *
                        </label>
                        <Select
                          value={formData.hospital_id}
                          onChange={(e) => setFormData({ ...formData, hospital_id: e.target.value })}
                          options={[
                            { value: '', label: 'Selecione um hospital...' },
                            ...hospitais.map((h) => ({ value: h.id.toString(), label: `${h.nome} (${h.tipo === 'central' ? 'Central' : 'Municipal'})` })),
                          ]}
                        />
                        <p className="text-xs text-gray-500 mt-1">
                          O contabilista será associado a este hospital e poderá gerenciar apenas os dados financeiros deste hospital
                        </p>
                      </>
                    ) : (
                      <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3">
                        <p className="text-xs text-yellow-800">
                          <strong>Hospital:</strong> O contabilista será automaticamente associado ao seu hospital ({(user as any)?.hospital?.nome || 'seu hospital'}) e poderá gerenciar apenas os dados financeiros deste hospital
                        </p>
                      </div>
                    )}
                  </div>
                )}

                <div className="flex items-center justify-end gap-3 pt-4 border-t border-gray-200">
                  <button
                    type="button"
                    onClick={() => {
                      setShowForm(false)
                      resetForm()
                    }}
                    className="px-4 py-2 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                  >
                    {saving ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Salvando...
                      </>
                    ) : (
                      <>
                        <UserPlus className="w-4 h-4" />
                        {editingUser ? 'Atualizar' : 'Criar'}
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Dialog de Confirmação */}
        <ConfirmDialog
          isOpen={deleteConfirm.isOpen}
          onCancel={() => setDeleteConfirm({ isOpen: false, id: null })}
          onConfirm={handleDelete}
          title="Confirmar Exclusão"
          message="Tem certeza que deseja deletar este usuário? Esta ação não pode ser desfeita."
          type="danger"
        />
      </div>
    </div>
  )
}

