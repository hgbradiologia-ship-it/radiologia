'use client'

import { useEffect, useState } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { useRouter } from 'next/navigation'
import { Plus, Edit, Trash2, Loader2, MapPin } from 'lucide-react'
import { API_URL } from '@/config/api'
import { toast } from '@/components/ui/Toast'
import ConfirmDialog from '@/components/ui/ConfirmDialog'
import { api } from '@/utils/api'

interface Provincia {
  id: number
  codigo: string
  nome: string
  ativo: boolean
  ordem: number
}

export default function ProvinciasPage() {
  const { user, token, loading: authLoading } = useAuth()
  const router = useRouter()
  const [provincias, setProvincias] = useState<Provincia[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [editingProvincia, setEditingProvincia] = useState<Provincia | null>(null)
  const [formData, setFormData] = useState({
    codigo: '',
    nome: '',
    ordem: 0,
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
      fetchProvincias()
    }
  }, [token, user])

  const fetchProvincias = async () => {
    try {
      setLoading(true)
      const data = await api.get('/admin/provincias', token || undefined)
      setProvincias(Array.isArray(data) ? data : (data?.data || []))
    } catch (error) {
      console.error('Erro ao carregar províncias:', error)
      toast.error('Erro ao carregar províncias')
    } finally {
      setLoading(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)

    try {
      const url = editingProvincia
        ? `${API_URL}/admin/provincias/${editingProvincia.id}`
        : `${API_URL}/admin/provincias`
      const method = editingProvincia ? 'PUT' : 'POST'

      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(formData),
      })

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.message || 'Erro ao salvar província')
      }

      toast.success(editingProvincia ? 'Província atualizada!' : 'Província criada!')
      resetForm()
      fetchProvincias()
    } catch (err: any) {
      toast.error(err.message || 'Erro ao salvar província')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id: number) => {
    try {
      await api.delete(`/admin/provincias/${id}`, token || undefined)
      toast.success('Província deletada!')
      fetchProvincias()
    } catch (err: any) {
      const errorMessage = err.response?.data?.message || err.message || 'Erro ao deletar província'
      toast.error(errorMessage)
    } finally {
      setDeleteConfirm({ isOpen: false, id: null })
    }
  }

  const handleEdit = (provincia: Provincia) => {
    setEditingProvincia(provincia)
    setFormData({
      codigo: provincia.codigo,
      nome: provincia.nome,
      ordem: provincia.ordem,
      ativo: provincia.ativo,
    })
    setShowForm(true)
  }

  const resetForm = () => {
    setFormData({
      codigo: '',
      nome: '',
      ordem: 0,
      ativo: true,
    })
    setEditingProvincia(null)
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
          <h1 className="text-3xl font-bold text-gray-900">Províncias</h1>
          <p className="text-gray-600 mt-1">Gerencie as províncias do sistema</p>
        </div>
        {user?.role === 'admin_master' && (
          <button
            onClick={() => setShowForm(true)}
            className="flex items-center gap-2 bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 transition"
          >
            <Plus className="w-5 h-5" />
            Nova Província
          </button>
        )}
      </div>

      {showForm && (
        <div className="bg-white rounded-lg shadow-lg p-6 border border-gray-200">
          <h2 className="text-xl font-bold mb-4">
            {editingProvincia ? 'Editar Província' : 'Nova Província'}
          </h2>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-semibold mb-1">
                  Código <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={formData.codigo}
                  onChange={(e) => setFormData({ ...formData, codigo: e.target.value.toUpperCase() })}
                  required
                  maxLength={10}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                  placeholder="Ex: LU, HU, BI"
                />
                <p className="text-xs text-gray-500 mt-1">Código único da província (máx. 10 caracteres)</p>
              </div>
              <div>
                <label className="block text-sm font-semibold mb-1">
                  Ordem <span className="text-gray-400">(opcional)</span>
                </label>
                <input
                  type="number"
                  value={formData.ordem}
                  onChange={(e) => setFormData({ ...formData, ordem: parseInt(e.target.value) || 0 })}
                  min="0"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                  placeholder="0"
                />
                <p className="text-xs text-gray-500 mt-1">Ordem de exibição (menor número aparece primeiro)</p>
              </div>
            </div>
            <div>
              <label className="block text-sm font-semibold mb-1">
                Nome <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={formData.nome}
                onChange={(e) => setFormData({ ...formData, nome: e.target.value })}
                required
                className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                placeholder="Ex: Luanda, Huambo, Bié"
              />
            </div>
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="ativo"
                checked={formData.ativo}
                onChange={(e) => setFormData({ ...formData, ativo: e.target.checked })}
                className="w-4 h-4"
              />
              <label htmlFor="ativo" className="text-sm font-semibold">Ativa</label>
            </div>
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={saving}
                className="flex-1 bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 disabled:opacity-50"
              >
                {saving ? 'Salvando...' : editingProvincia ? 'Atualizar' : 'Criar'}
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
                <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Ordem</th>
                <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Código</th>
                <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Nome</th>
                <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Status</th>
                <th className="px-6 py-3 text-right text-xs font-semibold text-gray-600 uppercase">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {provincias.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-8 text-center text-gray-500">
                    <MapPin className="w-12 h-12 mx-auto mb-2 text-gray-400" />
                    <p>Nenhuma província cadastrada</p>
                  </td>
                </tr>
              ) : (
                provincias
                  .sort((a, b) => {
                    if (a.ordem !== b.ordem) return a.ordem - b.ordem
                    return a.nome.localeCompare(b.nome)
                  })
                  .map((provincia) => (
                    <tr key={provincia.id} className="hover:bg-gray-50">
                      <td className="px-6 py-4">
                        <span className="text-sm font-medium text-gray-700">{provincia.ordem}</span>
                      </td>
                      <td className="px-6 py-4">
                        <span className="px-2 py-1 bg-blue-100 text-blue-800 rounded-full text-xs font-semibold">
                          {provincia.codigo}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <div className="font-semibold">{provincia.nome}</div>
                      </td>
                      <td className="px-6 py-4">
                        {provincia.ativo ? (
                          <span className="px-2 py-1 bg-green-100 text-green-800 rounded-full text-xs">Ativa</span>
                        ) : (
                          <span className="px-2 py-1 bg-gray-100 text-gray-800 rounded-full text-xs">Inativa</span>
                        )}
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => handleEdit(provincia)}
                            className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition"
                            title="Editar província"
                          >
                            <Edit className="w-4 h-4" />
                          </button>
                          {user?.role === 'admin_master' && (
                            <button
                              onClick={() => setDeleteConfirm({ isOpen: true, id: provincia.id })}
                              className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition"
                              title="Deletar província"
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

      <ConfirmDialog
        isOpen={deleteConfirm.isOpen}
        title="Confirmar Exclusão"
        message="Tem certeza que deseja deletar esta província? Esta ação não pode ser desfeita."
        onConfirm={() => deleteConfirm.id && handleDelete(deleteConfirm.id)}
        onCancel={() => setDeleteConfirm({ isOpen: false, id: null })}
      />
    </div>
  )
}

