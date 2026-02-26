'use client'

import { useState, useEffect } from 'react'
import { Building2, ChevronDown, Loader2, Check } from 'lucide-react'
import { useAuth } from '@/hooks/useAuth'
import { useRouter } from 'next/navigation'
import { API_URL } from '@/config/api'
import { toast } from '@/components/ui/Toast'

interface Hospital {
  id: number
  nome: string
  tipo: string
}

export default function HospitalSwitcher() {
  const { user, token, selectHospital } = useAuth()
  const router = useRouter()
  const [hospitais, setHospitais] = useState<Hospital[]>([])
  const [loading, setLoading] = useState(false)
  const [switching, setSwitching] = useState(false)
  const [isOpen, setIsOpen] = useState(false)

  useEffect(() => {
    if (user?.medico_id && user?.medico) {
      fetchHospitais()
    }
  }, [user])

  const fetchHospitais = async () => {
    try {
      setLoading(true)
      const response = await fetch(
        `${API_URL}/admin/medicos/${user?.medico_id}/hospitais`,
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      )
      if (response.ok) {
        const data = await response.json()
        setHospitais(data.data || [])
      }
    } catch (error) {
      console.error('Erro ao buscar hospitais:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleSwitchHospital = async (hospitalId: number) => {
    if (hospitalId === user?.hospital_id) {
      setIsOpen(false)
      return
    }

    try {
      setSwitching(true)
      await selectHospital(hospitalId)
      toast.success('Hospital alterado com sucesso')
      setIsOpen(false)
      router.refresh()
    } catch (error: any) {
      toast.error(error.message || 'Erro ao trocar hospital')
    } finally {
      setSwitching(false)
    }
  }

  // Só mostrar se o usuário for médico e tiver múltiplos hospitais
  if (!user?.medico_id || hospitais.length <= 1) {
    return null
  }

  const currentHospital = hospitais.find((h) => h.id === user?.hospital_id) || hospitais[0]

  return (
    <div className="relative">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-gray-700 hover:bg-gray-50 transition-colors w-full"
      >
        <Building2 className="w-4 h-4 text-gray-500" />
        <span className="flex-1 text-left truncate">{currentHospital?.nome}</span>
        <ChevronDown className={`w-4 h-4 text-gray-400 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {isOpen && (
        <>
          <div
            className="fixed inset-0 z-40"
            onClick={() => setIsOpen(false)}
          />
          <div className="absolute bottom-full left-0 mb-2 w-full bg-white rounded-lg shadow-lg border border-gray-200 z-50 max-h-60 overflow-y-auto">
            {loading ? (
              <div className="flex items-center justify-center py-4">
                <Loader2 className="w-5 h-5 animate-spin text-green-600" />
              </div>
            ) : (
              <div className="py-2">
                {hospitais.map((hospital) => (
                  <button
                    key={hospital.id}
                    onClick={() => handleSwitchHospital(hospital.id)}
                    disabled={switching}
                    className={`w-full flex items-center justify-between px-4 py-2 text-sm hover:bg-gray-50 transition-colors ${
                      hospital.id === user?.hospital_id ? 'bg-green-50' : ''
                    }`}
                  >
                    <div className="flex items-center gap-2 flex-1 text-left">
                      <Building2 className="w-4 h-4 text-gray-500" />
                      <div>
                        <div className="font-medium text-gray-900">{hospital.nome}</div>
                        <div className="text-xs text-gray-500 capitalize">{hospital.tipo}</div>
                      </div>
                    </div>
                    {hospital.id === user?.hospital_id && (
                      <Check className="w-4 h-4 text-green-600" />
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  )
}

