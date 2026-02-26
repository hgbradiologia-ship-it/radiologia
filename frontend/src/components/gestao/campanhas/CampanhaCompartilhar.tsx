'use client'

import { useState, useEffect } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { toast } from '@/components/ui/Toast'
import { 
  Share2, Users, Eye, Edit, X, Loader2, 
  CheckCircle, AlertCircle, Building2, Shield, Calendar, User, ChevronDown, ChevronUp
} from 'lucide-react'
import { API_URL } from '@/config/api'
import { formatDate } from '@/utils'

interface Hospital {
  id: number
  nome: string
  tipo: string
}

interface Compartilhamento {
  id: number
  hospital_id: number
  permissao: 'visual' | 'editar'
  hospital?: Hospital
  compartilhado_por?: { id: number; name: string }
  created_at: string
}

interface CampanhaCompartilharProps {
  campanhaId: number
  campanhaHospitalId?: number
  campanhaCreatedBy?: number
  readOnly?: boolean
}

export default function CampanhaCompartilhar({ 
  campanhaId, 
  campanhaHospitalId,
  campanhaCreatedBy,
  readOnly = false 
}: CampanhaCompartilharProps) {
  const { token, user } = useAuth()
  const [hospitais, setHospitais] = useState<Hospital[]>([])
  const [compartilhamentos, setCompartilhamentos] = useState<Compartilhamento[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [showForm, setShowForm] = useState(false)
  const [isExpanded, setIsExpanded] = useState(false)
  const [hospitaisSelecionados, setHospitaisSelecionados] = useState<{
    hospital_id: number
    permissao: 'visual' | 'editar'
  }[]>([])

  useEffect(() => {
    fetchHospitais()
    fetchCompartilhamentos()
  }, [campanhaId])

  const fetchHospitais = async () => {
    try {
      const apiUrl = API_URL
      // Usar rota pública ou autenticada dependendo do contexto
      const response = await fetch(`${apiUrl}/hospitais`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (response.ok) {
        const data = await response.json()
        // Filtrar hospitais (remover o próprio hospital da campanha e o hospital do usuário se não for admin_master)
        const hospitaisList = (data.data || data || []).filter((h: Hospital) => {
          if (h.id === campanhaHospitalId) return false
          if (!user?.isAdminMaster && h.id === user?.hospital_id) return false
          return true
        })
        setHospitais(hospitaisList)
      } else {
        console.error('Erro ao buscar hospitais:', response.statusText)
      }
    } catch (error) {
      console.error('Erro ao buscar hospitais:', error)
    }
  }

  const fetchCompartilhamentos = async () => {
    try {
      setLoading(true)
      const apiUrl = API_URL
      const response = await fetch(`${apiUrl}/campanhas/${campanhaId}/compartilhamentos`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (response.ok) {
        const data = await response.json()
        setCompartilhamentos(data.data || [])
      }
    } catch (error) {
      console.error('Erro ao buscar compartilhamentos:', error)
      toast.error('Erro ao carregar compartilhamentos')
    } finally {
      setLoading(false)
    }
  }

  const handleToggleHospital = (hospitalId: number) => {
    setHospitaisSelecionados((prev) => {
      const existe = prev.find((h) => h.hospital_id === hospitalId)
      if (existe) {
        return prev.filter((h) => h.hospital_id !== hospitalId)
      } else {
        return [...prev, { hospital_id: hospitalId, permissao: 'visual' }]
      }
    })
  }

  const handleChangePermissao = (hospitalId: number, permissao: 'visual' | 'editar') => {
    setHospitaisSelecionados((prev) =>
      prev.map((h) =>
        h.hospital_id === hospitalId ? { ...h, permissao } : h
      )
    )
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (hospitaisSelecionados.length === 0) {
      toast.error('Selecione pelo menos um hospital')
      return
    }

    try {
      setSaving(true)
      const apiUrl = API_URL
      const response = await fetch(`${apiUrl}/campanhas/${campanhaId}/compartilhar`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          hospitais: hospitaisSelecionados,
        }),
      })

      if (response.ok) {
        toast.success('Campanha compartilhada com sucesso!')
        setShowForm(false)
        setHospitaisSelecionados([])
        fetchCompartilhamentos()
      } else {
        const error = await response.json()
        toast.error(error.message || 'Erro ao compartilhar campanha')
      }
    } catch (error) {
      console.error('Erro ao compartilhar campanha:', error)
      toast.error('Erro ao compartilhar campanha')
    } finally {
      setSaving(false)
    }
  }

  const handleRemoverCompartilhamento = async (hospitalId: number) => {
    if (!confirm('Tem certeza que deseja remover o compartilhamento com este hospital?')) return

    try {
      const apiUrl = API_URL
      const response = await fetch(
        `${apiUrl}/campanhas/${campanhaId}/compartilhamentos/${hospitalId}`,
        {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        }
      )

      if (response.ok) {
        toast.success('Compartilhamento removido com sucesso!')
        fetchCompartilhamentos()
      } else {
        toast.error('Erro ao remover compartilhamento')
      }
    } catch (error) {
      console.error('Erro ao remover compartilhamento:', error)
      toast.error('Erro ao remover compartilhamento')
    }
  }

  const getPermissaoLabel = (permissao: string) => {
    return permissao === 'editar' ? 'Editar' : 'Visualizar'
  }

  const getPermissaoIcon = (permissao: string) => {
    return permissao === 'editar' ? Edit : Eye
  }

  // Verificar se o usuário pode compartilhar (admin_master ou criador)
  const podeCompartilhar = user?.isAdminMaster || user?.id === campanhaCreatedBy

  if (!podeCompartilhar && compartilhamentos.length === 0) {
    return null // Não mostrar se não pode compartilhar e não há compartilhamentos
  }

  return (
    <div className="bg-gradient-to-br from-white to-gray-50 rounded-lg border border-gray-200 shadow-sm p-3">
      <div className="flex items-center justify-between mb-2">
        <button
          onClick={() => setIsExpanded(!isExpanded)}
          className="flex items-center gap-2 flex-1 hover:opacity-80 transition-opacity"
        >
          <div className="bg-gradient-to-br from-blue-500 to-indigo-600 rounded-lg p-1.5 shadow-sm">
            <Share2 className="w-3.5 h-3.5 text-white" />
          </div>
          <div className="flex-1 text-left">
            <h3 className="text-sm font-bold text-gray-900">Compartilhamento</h3>
            {compartilhamentos.length > 0 && (
              <p className="text-[10px] text-gray-500">{compartilhamentos.length} hospital(is) compartilhado(s)</p>
            )}
          </div>
          {isExpanded ? (
            <ChevronUp className="w-4 h-4 text-gray-500" />
          ) : (
            <ChevronDown className="w-4 h-4 text-gray-500" />
          )}
        </button>
        {!readOnly && podeCompartilhar && (
          <button
            onClick={(e) => {
              e.stopPropagation()
              setShowForm(!showForm)
            }}
            className="px-2.5 py-1 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-lg hover:from-blue-700 hover:to-indigo-700 transition-all duration-200 flex items-center gap-1 text-[10px] font-medium shadow-sm ml-2"
          >
            <Share2 className="w-3 h-3" />
            Compartilhar
          </button>
        )}
      </div>

      {isExpanded && (
        <div>

      {/* Formulário de Compartilhamento */}
      {showForm && !readOnly && podeCompartilhar && (
        <form onSubmit={handleSubmit} className="mb-2 p-2.5 bg-gradient-to-br from-blue-50 to-indigo-50 rounded-lg border-2 border-blue-200 shadow-inner">
          <div className="space-y-2">
            <div>
              <label className="block text-[10px] font-semibold text-gray-700 mb-1.5 flex items-center gap-1">
                <Building2 className="w-3 h-3" />
                Selecionar Hospitais
              </label>
              <div className="border-2 border-gray-300 rounded-lg max-h-32 overflow-y-auto bg-white shadow-inner">
                {hospitais.length === 0 ? (
                  <div className="p-2 text-center text-gray-500 text-[10px]">
                    Nenhum hospital disponível
                  </div>
                ) : (
                  <div className="divide-y divide-gray-200">
                    {hospitais.map((hospital) => {
                      const selecionado = hospitaisSelecionados.find(
                        (h) => h.hospital_id === hospital.id
                      )
                      const PermissaoIcon = selecionado
                        ? getPermissaoIcon(selecionado.permissao)
                        : Eye

                      return (
                        <div
                          key={hospital.id}
                          className={`p-2 cursor-pointer transition-all duration-200 ${
                            selecionado
                              ? 'bg-gradient-to-r from-blue-50 to-indigo-50 border-l-4 border-blue-600 shadow-sm'
                              : 'hover:bg-gray-50'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-1.5 flex-1">
                              <input
                                type="checkbox"
                                checked={!!selecionado}
                                onChange={() => handleToggleHospital(hospital.id)}
                                className="w-3 h-3 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                              />
                              <div className={`p-1 rounded-lg ${selecionado ? 'bg-blue-100' : 'bg-gray-100'}`}>
                                <Building2 className={`w-3 h-3 ${selecionado ? 'text-blue-600' : 'text-gray-500'}`} />
                              </div>
                              <div>
                                <p className={`text-[11px] font-semibold ${selecionado ? 'text-blue-900' : 'text-gray-900'}`}>{hospital.nome}</p>
                                <p className="text-[9px] text-gray-500 capitalize">{hospital.tipo}</p>
                              </div>
                            </div>
                            {selecionado && (
                              <div className="flex items-center gap-1">
                                <select
                                  value={selecionado.permissao}
                                  onChange={(e) =>
                                    handleChangePermissao(
                                      hospital.id,
                                      e.target.value as 'visual' | 'editar'
                                    )
                                  }
                                  onClick={(e) => e.stopPropagation()}
                                  className="px-1.5 py-0.5 text-[9px] font-medium border-2 border-blue-300 rounded-lg bg-white focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none shadow-sm"
                                >
                                  <option value="visual">👁️ Visualizar</option>
                                  <option value="editar">✏️ Editar</option>
                                </select>
                              </div>
                            )}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="submit"
                disabled={saving || hospitaisSelecionados.length === 0}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 text-sm"
              >
                {saving ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Compartilhando...
                  </>
                ) : (
                  <>
                    <Share2 className="w-4 h-4" />
                    Compartilhar
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowForm(false)
                  setHospitaisSelecionados([])
                }}
                className="px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-colors text-sm"
              >
                Cancelar
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Lista de Compartilhamentos */}
      {loading ? (
        <div className="flex items-center justify-center py-3">
          <Loader2 className="w-4 h-4 animate-spin text-gray-400" />
        </div>
      ) : compartilhamentos.length === 0 ? (
        <div className="text-center py-4 bg-gradient-to-br from-gray-50 to-gray-100 rounded-lg border-2 border-dashed border-gray-300">
          <div className="bg-gray-200 rounded-full p-2 w-10 h-10 mx-auto mb-1.5 flex items-center justify-center">
            <Share2 className="w-5 h-5 text-gray-400" />
          </div>
          <p className="text-[10px] font-medium text-gray-600">Nenhum compartilhamento ativo</p>
        </div>
      ) : (
        <div className="space-y-1.5">
          {compartilhamentos.map((compartilhamento) => {
            const PermissaoIcon = getPermissaoIcon(compartilhamento.permissao)
            const isEditar = compartilhamento.permissao === 'editar'
            return (
              <div
                key={compartilhamento.id}
                className="group flex items-center justify-between p-2 bg-white rounded-lg border border-gray-200 hover:border-blue-300 hover:shadow-sm transition-all duration-200"
              >
                <div className="flex items-center gap-2 flex-1 min-w-0">
                  <div className={`${isEditar ? 'bg-gradient-to-br from-indigo-100 to-blue-100' : 'bg-gradient-to-br from-blue-100 to-cyan-100'} rounded-lg p-1.5 flex-shrink-0 shadow-sm`}>
                    <Building2 className={`w-3.5 h-3.5 ${isEditar ? 'text-indigo-600' : 'text-blue-600'}`} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1 mb-0.5">
                      <p className="text-[11px] font-semibold text-gray-900 truncate">
                        {compartilhamento.hospital?.nome || 'Hospital'}
                      </p>
                      <span className={`px-1 py-0.5 rounded-full text-[9px] font-medium ${
                        isEditar 
                          ? 'bg-indigo-100 text-indigo-700' 
                          : 'bg-blue-100 text-blue-700'
                      }`}>
                        {getPermissaoLabel(compartilhamento.permissao)}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 text-[9px] text-gray-500 flex-wrap">
                      {compartilhamento.compartilhado_por && (
                        <>
                          <span>{compartilhamento.compartilhado_por.name}</span>
                          <span>•</span>
                        </>
                      )}
                      <span>{formatDate(compartilhamento.created_at, 'dd/MM/yyyy')}</span>
                    </div>
                  </div>
                </div>
                {!readOnly && podeCompartilhar && (
                  <button
                    onClick={() => handleRemoverCompartilhamento(compartilhamento.hospital_id)}
                    className="p-1 text-red-600 hover:bg-red-50 rounded transition-all duration-200 flex-shrink-0 ml-1.5"
                    title="Remover compartilhamento"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
            )
          })}
        </div>
      )}
        </div>
      )}
    </div>
  )
}

