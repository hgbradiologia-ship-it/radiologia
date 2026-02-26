'use client'

import { useState, useEffect } from 'react'
import { X, Plus, Trash2, Building2, Star, Loader2 } from 'lucide-react'
import { API_URL } from '@/config/api'
import { toast } from '@/components/ui/Toast'
import { useAuth } from '@/hooks/useAuth'

interface Hospital {
  id: number
  nome: string
  tipo: string
  endereco?: string
  telefone?: string
  email?: string
  pivot?: {
    ativo: boolean
    principal: boolean
  }
}

interface MedicoHospitaisModalProps {
  medicoId: number
  medicoNome: string
  isOpen: boolean
  onClose: () => void
  onUpdate?: () => void
}

export default function MedicoHospitaisModal({
  medicoId,
  medicoNome,
  isOpen,
  onClose,
  onUpdate,
}: MedicoHospitaisModalProps) {
  const { token } = useAuth()
  const [hospitais, setHospitais] = useState<Hospital[]>([])
  const [todosHospitais, setTodosHospitais] = useState<Hospital[]>([])
  const [loading, setLoading] = useState(false)
  const [adding, setAdding] = useState(false)
  const [showAddForm, setShowAddForm] = useState(false)
  const [selectedHospitalId, setSelectedHospitalId] = useState<number | ''>('')
  const [principal, setPrincipal] = useState(false)

  useEffect(() => {
    if (isOpen) {
      fetchHospitais()
      fetchTodosHospitais()
    }
  }, [isOpen, medicoId])

  const fetchHospitais = async () => {
    try {
      setLoading(true)
      const response = await fetch(
        `${API_URL}/admin/medicos/${medicoId}/hospitais`,
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      )
      if (response.ok) {
        const data = await response.json()
        setHospitais(data.data || [])
      }
    } catch (error) {
      toast.error('Erro ao carregar hospitais')
    } finally {
      setLoading(false)
    }
  }

  const fetchTodosHospitais = async () => {
    try {
      const response = await fetch(`${API_URL}/admin/hospitais`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (response.ok) {
        const data = await response.json()
        const hospitaisList = Array.isArray(data) ? data : data.data || []
        setTodosHospitais(hospitaisList.filter((h: any) => h.ativo !== false))
      }
    } catch (error) {
      // Silencioso
    }
  }

  const handleAddHospital = async () => {
    if (!selectedHospitalId) {
      toast.error('Selecione um hospital')
      return
    }

    try {
      setAdding(true)
      const response = await fetch(
        `${API_URL}/admin/medicos/${medicoId}/hospitais`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            hospital_id: selectedHospitalId,
            principal: principal,
          }),
        }
      )

      if (response.ok) {
        toast.success('Hospital adicionado com sucesso')
        setShowAddForm(false)
        setSelectedHospitalId('')
        setPrincipal(false)
        fetchHospitais()
        onUpdate?.()
      } else {
        const error = await response.json()
        toast.error(error.message || 'Erro ao adicionar hospital')
      }
    } catch (error) {
      toast.error('Erro ao adicionar hospital')
    } finally {
      setAdding(false)
    }
  }

  const handleRemoveHospital = async (hospitalId: number) => {
    if (!confirm('Tem certeza que deseja remover este hospital?')) {
      return
    }

    try {
      const response = await fetch(
        `${API_URL}/admin/medicos/${medicoId}/hospitais`,
        {
          method: 'DELETE',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ hospital_id: hospitalId }),
        }
      )

      if (response.ok) {
        toast.success('Hospital removido com sucesso')
        fetchHospitais()
        onUpdate?.()
      } else {
        const error = await response.json()
        toast.error(error.message || 'Erro ao remover hospital')
      }
    } catch (error) {
      toast.error('Erro ao remover hospital')
    }
  }

  const handleTogglePrincipal = async (hospitalId: number, isPrincipal: boolean) => {
    try {
      const response = await fetch(
        `${API_URL}/admin/medicos/${medicoId}/hospitais`,
        {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            hospital_id: hospitalId,
            principal: !isPrincipal,
          }),
        }
      )

      if (response.ok) {
        toast.success('Hospital principal atualizado')
        fetchHospitais()
        onUpdate?.()
      } else {
        const error = await response.json()
        toast.error(error.message || 'Erro ao atualizar hospital')
      }
    } catch (error) {
      toast.error('Erro ao atualizar hospital')
    }
  }

  const hospitaisDisponiveis = todosHospitais.filter(
    (h) => !hospitais.some((ah) => ah.id === h.id)
  )

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl max-w-3xl w-full mx-4 max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b">
          <div>
            <h2 className="text-2xl font-bold text-gray-900">Hospitais do Médico</h2>
            <p className="text-sm text-gray-600 mt-1">{medicoNome}</p>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition-colors"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-8 h-8 animate-spin text-green-600" />
            </div>
          ) : (
            <>
              {/* Lista de Hospitais */}
              <div className="space-y-3 mb-6">
                {hospitais.length === 0 ? (
                  <p className="text-gray-500 text-center py-8">
                    Nenhum hospital associado
                  </p>
                ) : (
                  hospitais.map((hospital) => (
                    <div
                      key={hospital.id}
                      className="flex items-center justify-between p-4 border rounded-lg hover:bg-gray-50 transition-colors"
                    >
                      <div className="flex items-center gap-3 flex-1">
                        <div className="w-10 h-10 bg-green-100 rounded-lg flex items-center justify-center">
                          <Building2 className="w-5 h-5 text-green-600" />
                        </div>
                        <div className="flex-1">
                          <div className="flex items-center gap-2">
                            <h3 className="font-semibold text-gray-900">{hospital.nome}</h3>
                            {hospital.pivot?.principal && (
                              <span className="px-2 py-0.5 text-xs bg-yellow-100 text-yellow-800 rounded flex items-center gap-1">
                                <Star className="w-3 h-3" />
                                Principal
                              </span>
                            )}
                          </div>
                          <p className="text-sm text-gray-600 capitalize">
                            Tipo: {hospital.tipo}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() =>
                            handleTogglePrincipal(
                              hospital.id,
                              hospital.pivot?.principal || false
                            )
                          }
                          className="p-2 text-yellow-600 hover:bg-yellow-50 rounded transition-colors"
                          title={hospital.pivot?.principal ? 'Remover como principal' : 'Marcar como principal'}
                        >
                          <Star
                            className={`w-5 h-5 ${
                              hospital.pivot?.principal ? 'fill-current' : ''
                            }`}
                          />
                        </button>
                        <button
                          onClick={() => handleRemoveHospital(hospital.id)}
                          className="p-2 text-red-600 hover:bg-red-50 rounded transition-colors"
                          title="Remover hospital"
                        >
                          <Trash2 className="w-5 h-5" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* Formulário de Adicionar */}
              {showAddForm ? (
                <div className="border-t pt-6">
                  <h3 className="font-semibold text-gray-900 mb-4">Adicionar Hospital</h3>
                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Hospital
                      </label>
                      <select
                        value={selectedHospitalId}
                        onChange={(e) => setSelectedHospitalId(Number(e.target.value))}
                        className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
                      >
                        <option value="">Selecione um hospital</option>
                        {hospitaisDisponiveis.map((hospital) => (
                          <option key={hospital.id} value={hospital.id}>
                            {hospital.nome} ({hospital.tipo})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        id="principal"
                        checked={principal}
                        onChange={(e) => setPrincipal(e.target.checked)}
                        className="w-4 h-4 text-green-600 rounded focus:ring-green-500"
                      />
                      <label htmlFor="principal" className="text-sm text-gray-700">
                        Marcar como hospital principal
                      </label>
                    </div>
                    <div className="flex gap-3">
                      <button
                        onClick={handleAddHospital}
                        disabled={adding || !selectedHospitalId}
                        className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                      >
                        {adding ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin" />
                            Adicionando...
                          </>
                        ) : (
                          <>
                            <Plus className="w-4 h-4" />
                            Adicionar
                          </>
                        )}
                      </button>
                      <button
                        onClick={() => {
                          setShowAddForm(false)
                          setSelectedHospitalId('')
                          setPrincipal(false)
                        }}
                        className="px-4 py-2 border rounded-lg hover:bg-gray-50"
                      >
                        Cancelar
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <button
                  onClick={() => setShowAddForm(true)}
                  className="w-full py-3 border-2 border-dashed border-gray-300 rounded-lg hover:border-green-500 hover:bg-green-50 transition-colors flex items-center justify-center gap-2 text-gray-600 hover:text-green-600"
                >
                  <Plus className="w-5 h-5" />
                  Adicionar Hospital
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}

