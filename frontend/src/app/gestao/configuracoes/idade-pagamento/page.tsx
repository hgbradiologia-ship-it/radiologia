'use client'

import { useState, useEffect } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { useRouter } from 'next/navigation'
import { API_URL } from '@/config/api'
import { toast } from '@/components/ui/Toast'
import { Plus, Trash2, Edit, Save, X, Settings } from 'lucide-react'
import { Loader2 } from 'lucide-react'

interface IdadeInterval {
  id?: number
  idade_minima: number | null
  idade_maxima: number | null
  hospital_id: number | null
  hospital?: {
    id: number
    nome: string
  }
  ordem: number
  ativo: boolean
}

export default function IdadePagamentoPage() {
  const { user, token, loading: authLoading } = useAuth()
  const router = useRouter()
  const [intervalos, setIntervalos] = useState<IdadeInterval[]>([])
  const [loading, setLoading] = useState(true)
  const [editandoId, setEditandoId] = useState<number | null>(null)
  const [novoIntervalo, setNovoIntervalo] = useState<Partial<IdadeInterval>>({
    idade_minima: null,
    idade_maxima: null,
    hospital_id: null,
    ordem: 0,
    ativo: true,
  })
  const [mostrarFormNovo, setMostrarFormNovo] = useState(false)

  useEffect(() => {
    if (!authLoading && !user) {
      router.push('/gestao/login')
    } else if (user && user.role && user.role !== 'admin' && user.role !== 'admin_master') {
      router.push('/gestao/dashboard')
    }
  }, [user, authLoading, router])

  useEffect(() => {
    if (user && user.role && (user.role === 'admin' || user.role === 'admin_master')) {
      fetchIntervalos()
    }
  }, [user, token])

  const fetchIntervalos = async () => {
    try {
      setLoading(true)
      const url = `${API_URL}/idade-pagamento-intervals${user?.hospital_id ? `?hospital_id=${user.hospital_id}` : ''}`
      const response = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` },
      })

      if (response.ok) {
        const data = await response.json()
        setIntervalos(data)
      } else {
        toast.error('Erro ao carregar intervalos de idade')
      }
    } catch (error) {
      console.error('Erro ao buscar intervalos:', error)
      toast.error('Erro ao carregar intervalos de idade')
    } finally {
      setLoading(false)
    }
  }

  const handleSalvar = async (intervalo: IdadeInterval) => {
    try {
      const url = intervalo.id
        ? `${API_URL}/idade-pagamento-intervals/${intervalo.id}`
        : `${API_URL}/idade-pagamento-intervals`

      const method = intervalo.id ? 'PUT' : 'POST'

      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          idade_minima: intervalo.idade_minima || null,
          idade_maxima: intervalo.idade_maxima || null,
          hospital_id: intervalo.hospital_id || null,
          ordem: intervalo.ordem || 0,
          ativo: intervalo.ativo ?? true,
        }),
      })

      if (response.ok) {
        toast.success(intervalo.id ? 'Intervalo atualizado com sucesso!' : 'Intervalo criado com sucesso!')
        setEditandoId(null)
        setMostrarFormNovo(false)
        setNovoIntervalo({
          idade_minima: null,
          idade_maxima: null,
          hospital_id: null,
          ordem: 0,
          ativo: true,
        })
        fetchIntervalos()
      } else {
        const errorData = await response.json().catch(() => ({}))
        toast.error(errorData.message || 'Erro ao salvar intervalo')
      }
    } catch (error) {
      console.error('Erro ao salvar intervalo:', error)
      toast.error('Erro ao salvar intervalo')
    }
  }

  const handleDeletar = async (id: number) => {
    if (!confirm('Tem certeza que deseja deletar este intervalo?')) {
      return
    }

    try {
      const response = await fetch(`${API_URL}/idade-pagamento-intervals/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      })

      if (response.ok) {
        toast.success('Intervalo deletado com sucesso!')
        fetchIntervalos()
      } else {
        toast.error('Erro ao deletar intervalo')
      }
    } catch (error) {
      console.error('Erro ao deletar intervalo:', error)
      toast.error('Erro ao deletar intervalo')
    }
  }

  const formatarIntervalo = (intervalo: IdadeInterval) => {
    const min = intervalo.idade_minima !== null ? `${intervalo.idade_minima} anos` : 'Sem limite'
    const max = intervalo.idade_maxima !== null ? `${intervalo.idade_maxima} anos` : 'Sem limite'
    
    if (intervalo.idade_minima !== null && intervalo.idade_maxima !== null) {
      return `${intervalo.idade_minima} - ${intervalo.idade_maxima} anos`
    } else if (intervalo.idade_minima !== null) {
      return `≥ ${intervalo.idade_minima} anos`
    } else if (intervalo.idade_maxima !== null) {
      return `≤ ${intervalo.idade_maxima} anos`
    }
    return 'Todas as idades'
  }

  if (authLoading || loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="w-8 h-8 animate-spin text-green-600" />
      </div>
    )
  }

  if (!user || !user.role || (user.role !== 'admin' && user.role !== 'admin_master')) {
    return null
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-[95rem] mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="bg-white rounded-lg border-2 border-gray-200 shadow-sm">
          <div className="p-6 border-b border-gray-200">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Settings className="w-6 h-6 text-green-600" />
                <h1 className="text-2xl font-bold text-gray-900">
                  Configuração de Idades para Pagamento
                </h1>
              </div>
              <button
                onClick={() => setMostrarFormNovo(!mostrarFormNovo)}
                className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
              >
                <Plus className="w-4 h-4" />
                Novo Intervalo
              </button>
            </div>
            <p className="text-sm text-gray-600 mt-2">
              Configure os intervalos de idade para pacientes que podem pagar consultas. Pacientes fora desses intervalos não poderão pagar.
            </p>
          </div>

          <div className="p-6">
            {mostrarFormNovo && (
              <div className="mb-6 p-4 bg-gray-50 rounded-lg border border-gray-200">
                <h3 className="text-lg font-semibold text-gray-900 mb-4">Novo Intervalo</h3>
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Idade Mínima
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={novoIntervalo.idade_minima || ''}
                      onChange={(e) => setNovoIntervalo({
                        ...novoIntervalo,
                        idade_minima: e.target.value ? parseInt(e.target.value) : null,
                      })}
                      placeholder="Ex: 18"
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Idade Máxima
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={novoIntervalo.idade_maxima || ''}
                      onChange={(e) => setNovoIntervalo({
                        ...novoIntervalo,
                        idade_maxima: e.target.value ? parseInt(e.target.value) : null,
                      })}
                      placeholder="Ex: 65"
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Ordem
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={novoIntervalo.ordem || 0}
                      onChange={(e) => setNovoIntervalo({
                        ...novoIntervalo,
                        ordem: parseInt(e.target.value) || 0,
                      })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
                    />
                  </div>
                  <div className="flex items-end gap-2">
                    <button
                      onClick={() => handleSalvar(novoIntervalo as IdadeInterval)}
                      className="flex-1 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors flex items-center justify-center gap-2"
                    >
                      <Save className="w-4 h-4" />
                      Salvar
                    </button>
                    <button
                      onClick={() => {
                        setMostrarFormNovo(false)
                        setNovoIntervalo({
                          idade_minima: null,
                          idade_maxima: null,
                          hospital_id: null,
                          ordem: 0,
                          ativo: true,
                        })
                      }}
                      className="px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition-colors"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                <p className="text-xs text-gray-500 mt-2">
                  Deixe vazio para &quot;sem limite&quot;. Pelo menos uma idade deve ser definida.
                </p>
              </div>
            )}

            {intervalos.length === 0 ? (
              <div className="text-center py-12">
                <p className="text-gray-600">Nenhum intervalo configurado. Adicione um novo intervalo acima.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {intervalos.map((intervalo) => (
                  <div
                    key={intervalo.id}
                    className={`p-4 rounded-lg border-2 ${
                      intervalo.ativo
                        ? 'bg-white border-green-200'
                        : 'bg-gray-50 border-gray-200'
                    }`}
                  >
                    {editandoId === intervalo.id ? (
                      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Idade Mínima
                          </label>
                          <input
                            type="number"
                            min="0"
                            value={intervalo.idade_minima || ''}
                            onChange={(e) => {
                              const novosIntervalos = intervalos.map((i) =>
                                i.id === intervalo.id
                                  ? { ...i, idade_minima: e.target.value ? parseInt(e.target.value) : null }
                                  : i
                              )
                              setIntervalos(novosIntervalos)
                            }}
                            placeholder="Ex: 18"
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
                          />
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Idade Máxima
                          </label>
                          <input
                            type="number"
                            min="0"
                            value={intervalo.idade_maxima || ''}
                            onChange={(e) => {
                              const novosIntervalos = intervalos.map((i) =>
                                i.id === intervalo.id
                                  ? { ...i, idade_maxima: e.target.value ? parseInt(e.target.value) : null }
                                  : i
                              )
                              setIntervalos(novosIntervalos)
                            }}
                            placeholder="Ex: 65"
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
                          />
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Ordem
                          </label>
                          <input
                            type="number"
                            min="0"
                            value={intervalo.ordem || 0}
                            onChange={(e) => {
                              const novosIntervalos = intervalos.map((i) =>
                                i.id === intervalo.id
                                  ? { ...i, ordem: parseInt(e.target.value) || 0 }
                                  : i
                              )
                              setIntervalos(novosIntervalos)
                            }}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
                          />
                        </div>
                        <div className="flex items-end gap-2">
                          <button
                            onClick={() => handleSalvar(intervalo)}
                            className="flex-1 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors flex items-center justify-center gap-2"
                          >
                            <Save className="w-4 h-4" />
                            Salvar
                          </button>
                          <button
                            onClick={() => {
                              setEditandoId(null)
                              fetchIntervalos()
                            }}
                            className="px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition-colors"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-4">
                          <div>
                            <p className="font-semibold text-gray-900">
                              {formatarIntervalo(intervalo)}
                            </p>
                            {intervalo.hospital && (
                              <p className="text-sm text-gray-600">
                                Hospital: {intervalo.hospital.nome}
                              </p>
                            )}
                            {!intervalo.hospital && (
                              <p className="text-sm text-gray-600">Configuração Global</p>
                            )}
                          </div>
                          <div className="flex items-center gap-2">
                            <span
                              className={`px-2 py-1 rounded-full text-xs font-semibold ${
                                intervalo.ativo
                                  ? 'bg-green-100 text-green-800'
                                  : 'bg-gray-100 text-gray-800'
                              }`}
                            >
                              {intervalo.ativo ? 'Ativo' : 'Inativo'}
                            </span>
                            <span className="text-xs text-gray-500">
                              Ordem: {intervalo.ordem}
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => {
                              const novosIntervalos = intervalos.map((i) =>
                                i.id === intervalo.id ? { ...i, ativo: !i.ativo } : i
                              )
                              setIntervalos(novosIntervalos)
                              handleSalvar({ ...intervalo, ativo: !intervalo.ativo })
                            }}
                            className={`px-3 py-1 rounded-lg text-sm transition-colors ${
                              intervalo.ativo
                                ? 'bg-yellow-100 text-yellow-800 hover:bg-yellow-200'
                                : 'bg-green-100 text-green-800 hover:bg-green-200'
                            }`}
                          >
                            {intervalo.ativo ? 'Desativar' : 'Ativar'}
                          </button>
                          <button
                            onClick={() => setEditandoId(intervalo.id || null)}
                            className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                          >
                            <Edit className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => intervalo.id && handleDeletar(intervalo.id)}
                            className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

