'use client'

import { useEffect, useState } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { useRouter } from 'next/navigation'
import { Plus, Edit, Trash2, Loader2, Building2 } from 'lucide-react'
import { toast } from '@/components/ui/Toast'
import ConfirmDialog from '@/components/ui/ConfirmDialog'
import { api } from '@/utils/api'

interface NivelHospital {
  id: number
  nivel: string
  valor_consulta: number
  valor_exame: number
  codigo_imposto?: string
  descricao?: string
  ativo: boolean
}

export default function NiveisHospitaisPage() {
  const { user, token, loading: authLoading } = useAuth()
  const router = useRouter()
  const [niveis, setNiveis] = useState<NivelHospital[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [editingNivel, setEditingNivel] = useState<NivelHospital | null>(null)
  const [formData, setFormData] = useState({
    nivel: '',
    valor_consulta: '',
    valor_exame: '',
    codigo_imposto: '',
    descricao: '',
    ativo: true,
  })
  const [saving, setSaving] = useState(false)
  const [deleteConfirm, setDeleteConfirm] = useState<{ isOpen: boolean; id: number | null }>({
    isOpen: false,
    id: null,
  })

  useEffect(() => {
    if (!authLoading && !user) {
      router.push('/gestao/login')
    } else if (user && user.role !== 'admin_master') {
      router.push('/gestao/dashboard')
    }
  }, [user, authLoading, router])

  useEffect(() => {
    if (token && user?.role === 'admin_master') {
      fetchNiveis()
    }
  }, [token, user])

  const fetchNiveis = async () => {
    try {
      setLoading(true)
      const data = await api.get('/admin/hospital-niveis', token || undefined)
      if (Array.isArray(data)) {
        setNiveis(data)
      } else if (data && Array.isArray(data.data)) {
        setNiveis(data.data)
      } else {
        setNiveis([])
      }
    } catch (error) {
      console.error('Erro ao buscar níveis:', error)
      toast.error('Erro ao carregar níveis')
      setNiveis([])
    } finally {
      setLoading(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)

    try {
      const dataToSend = {
        ...formData,
        nivel: formData.nivel.toUpperCase(),
        valor_consulta: parseFloat(formData.valor_consulta) || 0,
        valor_exame: parseFloat(formData.valor_exame) || 0,
      }

      if (editingNivel) {
        await api.put(`/admin/hospital-niveis/${editingNivel.id}`, dataToSend, token || undefined)
      } else {
        await api.post('/admin/hospital-niveis', dataToSend, token || undefined)
      }

      toast.success(editingNivel ? 'Nível atualizado!' : 'Nível criado!')
      resetForm()
      fetchNiveis()
    } catch (err: any) {
      toast.error(err.message || 'Erro ao salvar nível')
    } finally {
      setSaving(false)
    }
  }

  const handleEdit = (nivel: NivelHospital) => {
    setEditingNivel(nivel)
    setFormData({
      nivel: nivel.nivel,
      valor_consulta: nivel.valor_consulta?.toString() || '',
      valor_exame: nivel.valor_exame?.toString() || '',
      codigo_imposto: nivel.codigo_imposto || '',
      descricao: nivel.descricao || '',
      ativo: nivel.ativo,
    })
    setShowForm(true)
  }

  const handleDelete = async () => {
    if (!deleteConfirm.id) return

    try {
      await api.delete(`/admin/hospital-niveis/${deleteConfirm.id}`, token || undefined)
      toast.success('Nível removido!')
      fetchNiveis()
    } catch (error: any) {
      const errorMessage = error.response?.data?.message || error.message || 'Erro ao remover nível'
      toast.error(errorMessage)
    } finally {
      setDeleteConfirm({ isOpen: false, id: null })
    }
  }

  const resetForm = () => {
    setFormData({
      nivel: '',
      valor_consulta: '',
      valor_exame: '',
      codigo_imposto: '',
      descricao: '',
      ativo: true,
    })
    setEditingNivel(null)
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
          <h1 className="text-3xl font-bold text-gray-900">Níveis de Hospitais</h1>
          <p className="text-gray-600 mt-1">Gerencie os níveis de hospitais e seus valores padrão</p>
        </div>
        <button
          onClick={() => setShowForm(true)}
          className="flex items-center gap-2 bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 transition-colors text-sm font-medium"
        >
          <Plus className="w-5 h-5" />
          Novo Nível
        </button>
      </div>

      {showForm && (
        <div className="bg-white rounded-lg shadow-lg p-6 border border-gray-200">
          <h2 className="text-xl font-bold mb-4">
            {editingNivel ? 'Editar Nível' : 'Novo Nível'}
          </h2>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Nível <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={formData.nivel}
                  onChange={(e) => setFormData({ ...formData, nivel: e.target.value.toUpperCase() })}
                  required
                  maxLength={1}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-1 focus:ring-green-500 focus:border-green-500 outline-none text-sm"
                  placeholder="A, B, C, D..."
                />
                <p className="text-xs text-gray-500 mt-1">Uma letra (A, B, C, etc.)</p>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Código de Imposto</label>
                <input
                  type="text"
                  value={formData.codigo_imposto}
                  onChange={(e) => setFormData({ ...formData, codigo_imposto: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-1 focus:ring-green-500 focus:border-green-500 outline-none text-sm"
                  placeholder="O01"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Valor Padrão da Consulta (AOA) <span className="text-red-500">*</span>
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={formData.valor_consulta}
                  onChange={(e) => setFormData({ ...formData, valor_consulta: e.target.value })}
                  required
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-1 focus:ring-green-500 focus:border-green-500 outline-none text-sm"
                  placeholder="0.00"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Valor Padrão do Exame (AOA) <span className="text-red-500">*</span>
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={formData.valor_exame}
                  onChange={(e) => setFormData({ ...formData, valor_exame: e.target.value })}
                  required
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-1 focus:ring-green-500 focus:border-green-500 outline-none text-sm"
                  placeholder="0.00"
                />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Descrição</label>
              <textarea
                value={formData.descricao}
                onChange={(e) => setFormData({ ...formData, descricao: e.target.value })}
                rows={2}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-1 focus:ring-green-500 focus:border-green-500 outline-none resize-none text-sm"
                placeholder="Descrição do nível..."
              />
            </div>
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="ativo"
                checked={formData.ativo}
                onChange={(e) => setFormData({ ...formData, ativo: e.target.checked })}
                className="w-4 h-4 text-green-600 border-gray-300 rounded focus:ring-green-500"
              />
              <label htmlFor="ativo" className="text-sm font-medium text-gray-700">
                Nível ativo
              </label>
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
                    {editingNivel ? 'Atualizar' : 'Salvar'}
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Lista */}
      <div className="bg-white rounded-lg shadow-lg border border-gray-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-700 uppercase">Nível</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-700 uppercase">Valor Consulta</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-700 uppercase">Valor Exame</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-700 uppercase">Código Imposto</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-700 uppercase">Descrição</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-700 uppercase">Status</th>
                <th className="px-4 py-3 text-right text-xs font-medium text-gray-700 uppercase">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {niveis.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-gray-500">
                    <Building2 className="w-12 h-12 mx-auto mb-3 text-gray-400" />
                    <p>Nenhum nível cadastrado</p>
                  </td>
                </tr>
              ) : (
                niveis.map((nivel) => (
                  <tr key={nivel.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-4 py-3">
                      <div className="text-sm font-semibold text-gray-900">Nível {nivel.nivel}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-sm text-gray-900">{nivel.valor_consulta?.toLocaleString('pt-AO', { style: 'currency', currency: 'AOA' })}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-sm text-gray-900">{nivel.valor_exame?.toLocaleString('pt-AO', { style: 'currency', currency: 'AOA' })}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-sm text-gray-900">{nivel.codigo_imposto || '-'}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-sm text-gray-900 max-w-xs truncate">{nivel.descricao || '-'}</div>
                    </td>
                    <td className="px-4 py-3">
                      {nivel.ativo ? (
                        <span className="px-2 py-1 bg-green-100 text-green-800 rounded-full text-xs">Ativo</span>
                      ) : (
                        <span className="px-2 py-1 bg-gray-100 text-gray-800 rounded-full text-xs">Inativo</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => handleEdit(nivel)}
                          className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition"
                        >
                          <Edit className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setDeleteConfirm({ isOpen: true, id: nivel.id })}
                          className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition"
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
      </div>

      <ConfirmDialog
        isOpen={deleteConfirm.isOpen}
        onClose={() => setDeleteConfirm({ isOpen: false, id: null })}
        onConfirm={handleDelete}
        title="Confirmar exclusão"
        message="Tem certeza que deseja excluir este nível? Esta ação não pode ser desfeita."
      />
    </div>
  )
}

