'use client'

import { useEffect, useState } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { useRouter } from 'next/navigation'
import { Plus, Edit, Trash2, Loader2, FlaskConical, ChevronDown, ChevronUp, DollarSign } from 'lucide-react'
import { toast } from '@/components/ui/Toast'
import ConfirmDialog from '@/components/ui/ConfirmDialog'
import Select from '@/components/ui/Select'
import { API_URL } from '@/config/api'
import { api } from '@/utils/api'

interface Exame {
  id: number
  codigo: string
  nome: string
  descricao?: string
  tipo: 'laboratorio' | 'imagem' | 'clinico' | 'outro'
  valor?: number
  prazo_resultado?: number
  preparo?: string
  requer_jejum: boolean
  ativo: boolean
}

export default function ExamesPage() {
  const { user, token, loading: authLoading } = useAuth()
  const router = useRouter()
  const [exames, setExames] = useState<Exame[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [editingExame, setEditingExame] = useState<Exame | null>(null)
  const [formData, setFormData] = useState({
    codigo: '',
    nome: '',
    descricao: '',
    tipo: 'laboratorio' as Exame['tipo'],
    valor: '',
    prazo_resultado: '',
    preparo: '',
    requer_jejum: false,
    ativo: true,
  })
  const [saving, setSaving] = useState(false)
  const [deleteConfirm, setDeleteConfirm] = useState<{ isOpen: boolean; id: number | null }>({
    isOpen: false,
    id: null,
  })
  const [showValoresNivel, setShowValoresNivel] = useState(false)
  const [niveis, setNiveis] = useState<Array<{ nivel: string; descricao?: string }>>([])
  const [valoresPorNivel, setValoresPorNivel] = useState<Record<string, { valor: string; ativo: boolean }>>({})
  const [loadingValores, setLoadingValores] = useState(false)

  useEffect(() => {
    if (!authLoading && !user) {
      router.push('/gestao/login')
    } else if (user && user.role !== 'admin_master') {
      router.push('/gestao/dashboard')
    }
  }, [user, authLoading, router])

  useEffect(() => {
    if (token) {
      fetchExames()
      fetchNiveis()
    }
  }, [token])

  const fetchNiveis = async () => {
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
      console.error('Erro ao buscar níveis:', error)
      setNiveis([])
    }
  }

  const fetchValoresPorNivel = async (exameId: number) => {
    if (!exameId) return
    setLoadingValores(true)
    try {
      const data = await api.get(`/admin/exame-nivel-valores?exame_id=${exameId}`, token || undefined)
      const valoresMap: Record<string, { valor: string; ativo: boolean }> = {}
      if (data && Array.isArray(data.data)) {
        data.data.forEach((item: any) => {
          valoresMap[item.nivel] = {
            valor: item.valor?.toString() || '',
            ativo: item.ativo ?? true,
          }
        })
      } else if (Array.isArray(data)) {
        data.forEach((item: any) => {
          valoresMap[item.nivel] = {
            valor: item.valor?.toString() || '',
            ativo: item.ativo ?? true,
          }
        })
      }
      setValoresPorNivel(valoresMap)
    } catch (error) {
      console.error('Erro ao buscar valores por nível:', error)
    } finally {
      setLoadingValores(false)
    }
  }

  const salvarValoresPorNivel = async (exameId: number) => {
    if (!exameId) return
    try {
      const valores = niveis.map((nivel) => ({
        nivel: nivel.nivel,
        valor: parseFloat(valoresPorNivel[nivel.nivel]?.valor || '0'),
        ativo: valoresPorNivel[nivel.nivel]?.ativo ?? true,
      }))

      await api.post('/admin/exame-nivel-valores/bulk', {
        exame_id: exameId,
        valores,
      }, token || undefined)

      toast.success('Valores por nível salvos com sucesso!')
    } catch (error: any) {
      console.error('Erro ao salvar valores por nível:', error)
      toast.error(error.message || 'Erro ao salvar valores por nível')
    }
  }

  const fetchExames = async () => {
    try {
      const data = await api.get('/admin/exames', token || undefined)
      if (Array.isArray(data)) {
        setExames(data)
      } else if (data && Array.isArray(data.data)) {
        setExames(data.data)
      } else {
        setExames([])
      }
    } catch (error) {
      console.error('Erro ao carregar exames:', error)
      toast.error('Erro ao carregar exames')
    } finally {
      setLoading(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)

    try {
      const url = editingExame
        ? `${API_URL}/admin/exames/${editingExame.id}`
        : `${API_URL}/admin/exames`
      const method = editingExame ? 'PUT' : 'POST'

      const dataToSend = {
        ...formData,
        valor: formData.valor ? parseFloat(formData.valor) : null,
        prazo_resultado: formData.prazo_resultado ? parseInt(formData.prazo_resultado) : null,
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
        const data = await response.json()
        throw new Error(data.message || 'Erro ao salvar exame')
      }

      const responseData = await response.json()
      const exameId = editingExame ? editingExame.id : responseData.data?.id

      toast.success(editingExame ? 'Exame atualizado!' : 'Exame criado!')
      
      // Se for criação, manter o formulário aberto para permitir definir valores por nível
      if (!editingExame && exameId) {
        setEditingExame({ ...responseData.data, id: exameId })
        await fetchValoresPorNivel(exameId)
        setShowValoresNivel(true)
      } else {
        // Se houver valores por nível definidos, salvá-los
        if (exameId && Object.keys(valoresPorNivel).length > 0) {
          await salvarValoresPorNivel(exameId)
        }
        resetForm()
        fetchExames()
      }
    } catch (err: any) {
      toast.error(err.message || 'Erro ao salvar exame')
    } finally {
      setSaving(false)
    }
  }

  const handleEdit = async (exame: Exame) => {
    setEditingExame(exame)
    setFormData({
      codigo: exame.codigo,
      nome: exame.nome,
      descricao: exame.descricao || '',
      tipo: exame.tipo,
      valor: exame.valor?.toString() || '',
      prazo_resultado: exame.prazo_resultado?.toString() || '',
      preparo: exame.preparo || '',
      requer_jejum: exame.requer_jejum,
      ativo: exame.ativo,
    })
    setShowForm(true)
    await fetchValoresPorNivel(exame.id)
  }

  const handleDelete = async () => {
    if (!deleteConfirm.id) return

    try {
      const response = await fetch(`${API_URL}/admin/exames/${deleteConfirm.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      })

      if (response.ok) {
        toast.success('Exame removido!')
        fetchExames()
      } else {
        throw new Error('Erro ao remover exame')
      }
    } catch (error) {
      toast.error('Erro ao remover exame')
    } finally {
      setDeleteConfirm({ isOpen: false, id: null })
    }
  }

  const resetForm = () => {
    setFormData({
      codigo: '',
      nome: '',
      descricao: '',
      tipo: 'laboratorio',
      valor: '',
      prazo_resultado: '',
      preparo: '',
      requer_jejum: false,
      ativo: true,
    })
    setEditingExame(null)
    setShowForm(false)
    setShowValoresNivel(false)
    setValoresPorNivel({})
  }

  const getTipoLabel = (tipo: string) => {
    const labels = {
      laboratorio: 'Laboratório',
      imagem: 'Imagem',
      clinico: 'Clínico',
      outro: 'Outro',
    }
    return labels[tipo as keyof typeof labels] || tipo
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
          <h1 className="text-3xl font-bold text-gray-900">Exames</h1>
          <p className="text-gray-600 mt-1">Gerencie os exames disponíveis no hospital</p>
        </div>
        <button
          onClick={() => {
            resetForm()
            setShowForm(true)
            // Inicializar valores por nível com valor padrão do formulário quando criar novo exame
            if (user?.role === 'admin_master' && niveis.length > 0) {
              const valoresIniciais: Record<string, { valor: string; ativo: boolean }> = {}
              niveis.forEach((nivel) => {
                valoresIniciais[nivel.nivel] = {
                  valor: formData.valor || '0',
                  ativo: true,
                }
              })
              setValoresPorNivel(valoresIniciais)
            }
          }}
          className="flex items-center gap-2 bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 transition-colors text-sm font-medium"
        >
          <Plus className="w-5 h-5" />
          Novo Exame
        </button>
      </div>

      {showForm && (
        <div className="bg-white rounded-lg shadow-lg p-6 border border-gray-200">
          <h2 className="text-xl font-bold mb-4">
            {editingExame ? 'Editar Exame' : 'Novo Exame'}
          </h2>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Código <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={formData.codigo}
                  onChange={(e) => setFormData({ ...formData, codigo: e.target.value })}
                  required
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-1 focus:ring-green-500 focus:border-green-500 outline-none text-sm"
                  placeholder="Ex: LAB001, IMG001"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Nome <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={formData.nome}
                  onChange={(e) => setFormData({ ...formData, nome: e.target.value })}
                  required
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-1 focus:ring-green-500 focus:border-green-500 outline-none text-sm"
                  placeholder="Nome do exame"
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
                placeholder="Descrição do exame..."
              />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Select
                label="Tipo"
                value={formData.tipo}
                onChange={(e) => setFormData({ ...formData, tipo: e.target.value as Exame['tipo'] })}
                required
              >
                <option value="laboratorio">Laboratório</option>
                <option value="imagem">Imagem</option>
                <option value="clinico">Clínico</option>
                <option value="outro">Outro</option>
              </Select>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Valor Padrão (Kz)</label>
                <input
                  type="number"
                  step="0.01"
                  value={formData.valor}
                  onChange={(e) => setFormData({ ...formData, valor: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-1 focus:ring-green-500 focus:border-green-500 outline-none text-sm"
                  placeholder="0.00"
                />
                <p className="text-xs text-gray-500 mt-1">Valor usado quando não houver valor específico por nível</p>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Prazo (dias)</label>
                <input
                  type="number"
                  value={formData.prazo_resultado}
                  onChange={(e) => setFormData({ ...formData, prazo_resultado: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-1 focus:ring-green-500 focus:border-green-500 outline-none text-sm"
                  placeholder="Ex: 3"
                />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Preparo</label>
              <textarea
                value={formData.preparo}
                onChange={(e) => setFormData({ ...formData, preparo: e.target.value })}
                rows={2}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-1 focus:ring-green-500 focus:border-green-500 outline-none resize-none text-sm"
                placeholder="Instruções de preparo para o paciente..."
              />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="requer_jejum"
                  checked={formData.requer_jejum}
                  onChange={(e) => setFormData({ ...formData, requer_jejum: e.target.checked })}
                  className="w-4 h-4 text-green-600 border-gray-300 rounded focus:ring-green-500"
                />
                <label htmlFor="requer_jejum" className="text-sm font-medium text-gray-700">
                  Requer jejum
                </label>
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
                  Exame ativo
                </label>
              </div>
            </div>

            {/* Valores por Nível - Apenas para admin_master */}
            {showForm && user?.role === 'admin_master' && (
              <div className="border-t border-gray-200 pt-4">
                <button
                  type="button"
                  onClick={() => setShowValoresNivel(!showValoresNivel)}
                  className="flex items-center justify-between w-full px-4 py-2 bg-gray-50 hover:bg-gray-100 rounded-lg transition-colors"
                >
                  <div className="flex items-center gap-2">
                    <DollarSign className="w-4 h-4 text-gray-600" />
                    <span className="text-sm font-medium text-gray-700">Valores por Nível de Hospital</span>
                  </div>
                  {showValoresNivel ? (
                    <ChevronUp className="w-4 h-4 text-gray-600" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-gray-600" />
                  )}
                </button>

                {showValoresNivel && (
                  <div className="mt-4 space-y-3">
                    {loadingValores ? (
                      <div className="flex items-center justify-center py-4">
                        <Loader2 className="w-5 h-5 animate-spin text-green-600" />
                      </div>
                    ) : niveis.length === 0 ? (
                      <p className="text-sm text-gray-500 text-center py-4">
                        Nenhum nível de hospital cadastrado. Cadastre níveis em Configurações → Níveis de Hospitais.
                      </p>
                    ) : (
                      <>
                        {niveis.map((nivel) => (
                          <div key={nivel.nivel} className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg">
                            <div className="flex-1">
                              <label className="block text-xs font-medium text-gray-700 mb-1">
                                Nível {nivel.nivel} {nivel.descricao ? `- ${nivel.descricao}` : ''}
                              </label>
                              <input
                                type="number"
                                step="0.01"
                                value={valoresPorNivel[nivel.nivel]?.valor || formData.valor || ''}
                                onChange={(e) =>
                                  setValoresPorNivel({
                                    ...valoresPorNivel,
                                    [nivel.nivel]: {
                                      ...valoresPorNivel[nivel.nivel],
                                      valor: e.target.value,
                                      ativo: valoresPorNivel[nivel.nivel]?.ativo ?? true,
                                    },
                                  })
                                }
                                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-1 focus:ring-green-500 focus:border-green-500 outline-none text-sm"
                                placeholder={formData.valor || '0.00'}
                              />
                            </div>
                            <div className="flex items-center gap-2 pt-5">
                              <input
                                type="checkbox"
                                checked={valoresPorNivel[nivel.nivel]?.ativo ?? true}
                                onChange={(e) =>
                                  setValoresPorNivel({
                                    ...valoresPorNivel,
                                    [nivel.nivel]: {
                                      ...valoresPorNivel[nivel.nivel],
                                      valor: valoresPorNivel[nivel.nivel]?.valor || '',
                                      ativo: e.target.checked,
                                    },
                                  })
                                }
                                className="w-4 h-4 text-green-600 border-gray-300 rounded focus:ring-green-500"
                              />
                              <span className="text-xs text-gray-600">Ativo</span>
                            </div>
                          </div>
                        ))}
                        <button
                          type="button"
                          onClick={() => {
                            if (editingExame) {
                              salvarValoresPorNivel(editingExame.id)
                            } else {
                              toast.warning('Salve o exame primeiro antes de definir valores por nível')
                            }
                          }}
                          className="w-full px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                          disabled={!editingExame}
                        >
                          Salvar Valores por Nível {!editingExame && '(Salve o exame primeiro)'}
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>
            )}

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
                    {editingExame ? 'Atualizar' : 'Salvar'}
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
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-700 uppercase">Código</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-700 uppercase">Nome</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-700 uppercase">Tipo</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-700 uppercase">Valor</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-700 uppercase">Prazo</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-700 uppercase">Status</th>
                <th className="px-4 py-3 text-right text-xs font-medium text-gray-700 uppercase">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {exames.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-gray-500">
                    <FlaskConical className="w-12 h-12 mx-auto mb-3 text-gray-400" />
                    <p>Nenhum exame cadastrado</p>
                  </td>
                </tr>
              ) : (
                exames.map((exame) => (
                  <tr key={exame.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-4 py-3">
                      <div className="text-sm font-medium text-gray-900">{exame.codigo}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-sm text-gray-900">{exame.nome}</div>
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-sm text-gray-700">{getTipoLabel(exame.tipo)}</span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-sm text-gray-700">
                        {exame.valor ? `Kz ${Number(exame.valor).toFixed(2)}` : '-'}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-sm text-gray-700">
                        {exame.prazo_resultado ? `${exame.prazo_resultado} dias` : '-'}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      {exame.ativo ? (
                        <span className="px-2 py-1 bg-green-100 text-green-700 rounded text-xs font-medium">Ativo</span>
                      ) : (
                        <span className="px-2 py-1 bg-gray-100 text-gray-700 rounded text-xs font-medium">Inativo</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => handleEdit(exame)}
                          className="p-1.5 text-gray-600 hover:text-green-600 hover:bg-green-50 rounded transition-colors"
                          title="Editar"
                        >
                          <Edit className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setDeleteConfirm({ isOpen: true, id: exame.id })}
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
      </div>

      <ConfirmDialog
        isOpen={deleteConfirm.isOpen}
        title="Confirmar Exclusão"
        message="Tem certeza que deseja excluir este exame? Esta ação não pode ser desfeita."
        confirmText="Excluir"
        cancelText="Cancelar"
        type="danger"
        onConfirm={handleDelete}
        onCancel={() => setDeleteConfirm({ isOpen: false, id: null })}
      />
    </div>
  )
}

