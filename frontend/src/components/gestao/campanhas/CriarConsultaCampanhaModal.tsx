'use client'

import { useState, useEffect } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { toast } from '@/components/ui/Toast'
import { X, Save, Loader2, Calendar, User, Stethoscope, FileText, Search, CheckCircle, MapPin } from 'lucide-react'
import { API_URL } from '@/config/api'
import Select from '@/components/ui/Select'

interface CriarConsultaCampanhaModalProps {
  campanhaId: number
  campanhaEspecialidade?: string
  campanhaHospitalId?: number
  onClose: () => void
  onSuccess: () => void
}

export default function CriarConsultaCampanhaModal({ 
  campanhaId,
  campanhaEspecialidade,
  campanhaHospitalId,
  onClose, 
  onSuccess 
}: CriarConsultaCampanhaModalProps) {
  const { token } = useAuth()
  const [loading, setLoading] = useState(false)
  const [pacientes, setPacientes] = useState<any[]>([])
  const [medicos, setMedicos] = useState<any[]>([])
  const [loadingPacientes, setLoadingPacientes] = useState(false)
  const [loadingMedicos, setLoadingMedicos] = useState(false)
  const [searchPaciente, setSearchPaciente] = useState('')
  const [pacientesFiltrados, setPacientesFiltrados] = useState<any[]>([])
  const [showPacientesDropdown, setShowPacientesDropdown] = useState(false)
  const [formData, setFormData] = useState({
    paciente_id: '',
    medico_id: '',
    tipo_consulta: 'Consulta de Especialidade',
    observacoes: '',
    provincia_residencia: '',
  })
  const [provincias, setProvincias] = useState<{ id: number; codigo: string; nome: string }[]>([])
  const [pacienteSelecionado, setPacienteSelecionado] = useState<any>(null)

  useEffect(() => {
    fetchPacientes()
    fetchMedicos()
    fetchProvincias()
  }, [campanhaEspecialidade, campanhaHospitalId])

  const fetchProvincias = async () => {
    try {
      const apiUrl = API_URL
      const response = await fetch(`${apiUrl}/provincias`)
      if (response.ok) {
        const data = await response.json()
        setProvincias(data.data || [])
      }
    } catch (error) {
      console.error('Erro ao buscar províncias:', error)
    }
  }

  useEffect(() => {
    // Filtrar pacientes baseado na busca
    if (searchPaciente.trim() === '') {
      setPacientesFiltrados(pacientes)
    } else {
      const termo = searchPaciente.toLowerCase()
      const filtrados = pacientes.filter((p) =>
        p.nome?.toLowerCase().includes(termo) ||
        p.nif?.toLowerCase().includes(termo) ||
        p.email?.toLowerCase().includes(termo) ||
        p.telefone?.toLowerCase().includes(termo)
      )
      setPacientesFiltrados(filtrados)
    }
  }, [searchPaciente, pacientes])

  const fetchPacientes = async () => {
    try {
      setLoadingPacientes(true)
      const apiUrl = API_URL
      const response = await fetch(`${apiUrl}/pacientes?per_page=1000`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (response.ok) {
        const data = await response.json()
        setPacientes(data.data || data || [])
      }
    } catch (error) {
      console.error('Erro ao buscar pacientes:', error)
    } finally {
      setLoadingPacientes(false)
    }
  }

  const fetchMedicos = async () => {
    try {
      setLoadingMedicos(true)
      const apiUrl = API_URL
      const response = await fetch(`${apiUrl}/medicos`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (response.ok) {
        const data = await response.json()
        let medicosFiltrados = (data.data || data || []).filter((m: any) => m.ativo !== false)
        
        // Filtrar médicos pela especialidade da campanha e hospital
        if (campanhaEspecialidade) {
          medicosFiltrados = medicosFiltrados.filter((m: any) => 
            m.especialidade === campanhaEspecialidade
          )
        }
        
        // Filtrar por hospital se especificado
        if (campanhaHospitalId) {
          medicosFiltrados = medicosFiltrados.filter((m: any) => 
            m.hospital_id === campanhaHospitalId
          )
        }
        
        setMedicos(medicosFiltrados)
      }
    } catch (error) {
      console.error('Erro ao buscar médicos:', error)
    } finally {
      setLoadingMedicos(false)
    }
  }

  useEffect(() => {
    // Atualizar o texto de busca quando um paciente é selecionado via formData
    // Mas apenas se o searchPaciente não corresponder ao paciente selecionado
    if (formData.paciente_id) {
      const paciente = pacientes.find(p => p.id.toString() === formData.paciente_id)
      if (paciente) {
        const expectedText = `${paciente.nome} - NIF: ${paciente.nif}`
        if (searchPaciente !== expectedText) {
          setSearchPaciente(expectedText)
        }
      }
    }
  }, [formData.paciente_id])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!formData.paciente_id || !formData.medico_id) {
      toast.error('Preencha todos os campos obrigatórios')
      return
    }

    // Verificar se o paciente tem província ou se foi informada
    if (!formData.provincia_residencia) {
      toast.error('Por favor, informe a província de residência do paciente')
      return
    }

    try {
      setLoading(true)
      const apiUrl = API_URL
      const bodyData: any = {
        paciente_id: formData.paciente_id,
        medico_id: formData.medico_id,
        observacoes: formData.observacoes,
      }
      
      // Adicionar província se foi informada
      if (formData.provincia_residencia) {
        bodyData.provincia_residencia = formData.provincia_residencia
      }
      
      const response = await fetch(`${apiUrl}/campanhas/${campanhaId}/criar-consulta`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(bodyData),
      })

      if (response.ok) {
        toast.success('Consulta criada e adicionada à campanha com sucesso!')
        // Limpar formulário
        setFormData({
          paciente_id: '',
          medico_id: '',
          tipo_consulta: 'Consulta de Especialidade',
          observacoes: '',
          provincia_residencia: '',
        })
        setPacienteSelecionado(null)
        setSearchPaciente('')
        setShowPacientesDropdown(false)
        onSuccess()
        onClose()
      } else {
        const error = await response.json()
        
        // Se o erro indicar que precisa de província
        if (error.requer_provincia) {
          toast.error(error.message || 'Por favor, informe a província de residência do paciente')
        } else {
          toast.error(error.message || 'Erro ao criar consulta')
        }
      }
    } catch (error) {
      console.error('Erro ao criar consulta:', error)
      toast.error('Erro ao criar consulta')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/70 backdrop-blur-sm">
      <div className="bg-white rounded-lg shadow-lg max-w-2xl w-full max-h-[90vh] overflow-y-auto border-t-4 border-green-600">
        <div className="border-b border-gray-200 px-6 py-4 flex justify-between items-center sticky top-0 bg-white z-10">
          <div className="flex items-center gap-3">
            <div className="bg-green-100 rounded-lg p-2">
              <Calendar className="w-5 h-5 text-green-600" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-gray-900">Criar Consulta na Campanha</h2>
              <p className="text-sm text-gray-500">A consulta será criada e automaticamente vinculada à campanha</p>
            </div>
          </div>
          <button
            onClick={() => {
              setSearchPaciente('')
              setFormData({
                paciente_id: '',
                medico_id: '',
                tipo_consulta: 'Consulta de Especialidade',
                observacoes: '',
              })
              onClose()
            }}
            className="text-gray-400 hover:text-gray-600 transition-colors p-1"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Paciente <span className="text-red-500">*</span>
            </label>
            {loadingPacientes ? (
              <div className="flex items-center gap-2 text-sm text-gray-500">
                <Loader2 className="w-4 h-4 animate-spin" />
                Carregando pacientes...
              </div>
            ) : (
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 z-10" />
                <input
                  type="text"
                  value={searchPaciente}
                  onChange={(e) => {
                    setSearchPaciente(e.target.value)
                    setShowPacientesDropdown(true)
                    // Limpar seleção se o texto mudar e não corresponder a um paciente
                    const pacienteEncontrado = pacientesFiltrados.find(p => `${p.nome} - NIF: ${p.nif}` === e.target.value)
                    if (!pacienteEncontrado) {
                      setFormData({ ...formData, paciente_id: '' })
                    }
                  }}
                  onFocus={() => {
                    setShowPacientesDropdown(true)
                    // Se não há texto, mostrar todos os pacientes
                    if (!searchPaciente) {
                      setPacientesFiltrados(pacientes)
                    }
                  }}
                  onBlur={() => {
                    // Fechar dropdown após um pequeno delay para permitir clique
                    setTimeout(() => setShowPacientesDropdown(false), 200)
                  }}
                  placeholder="Buscar paciente (nome, NIF, email ou telefone)..."
                  className="w-full pl-10 pr-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500 outline-none text-sm"
                />
                
                {/* Lista Dropdown de Resultados */}
                {showPacientesDropdown && pacientesFiltrados.length > 0 && (
                  <div className="absolute z-20 w-full mt-1 bg-white border border-gray-300 rounded-lg shadow-lg max-h-60 overflow-y-auto">
                    {pacientesFiltrados.map((p) => {
                      const displayText = `${p.nome} - NIF: ${p.nif}`
                      const isSelected = formData.paciente_id === p.id.toString()
                      
                      return (
                        <div
                          key={p.id}
                          className={`px-4 py-2 cursor-pointer hover:bg-green-50 transition-colors ${
                            isSelected ? 'bg-green-100 border-l-4 border-green-500' : ''
                          }`}
                          onMouseDown={(e) => {
                            e.preventDefault() // Prevenir blur do input
                            setFormData({ 
                              ...formData, 
                              paciente_id: p.id.toString(),
                              provincia_residencia: p.estado || '', // Preencher província se existir
                            })
                            setPacienteSelecionado(p)
                            setSearchPaciente(displayText)
                            setShowPacientesDropdown(false)
                          }}
                        >
                          <div className="flex items-center justify-between">
                            <div>
                              <div className="font-medium text-gray-900 text-sm">{p.nome}</div>
                              <div className="text-xs text-gray-500">NIF: {p.nif}</div>
                            </div>
                            {isSelected && <CheckCircle className="w-4 h-4 text-green-600" />}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
                
                {showPacientesDropdown && searchPaciente && pacientesFiltrados.length === 0 && (
                  <div className="absolute z-20 w-full mt-1 bg-white border border-gray-300 rounded-lg shadow-lg p-4 text-sm text-gray-500 text-center">
                    Nenhum paciente encontrado
                  </div>
                )}
                
                {/* Campo oculto para validação */}
                <input
                  type="hidden"
                  value={formData.paciente_id}
                  required
                />
                
                {formData.paciente_id && (
                  <p className="text-xs text-green-600 mt-1.5 flex items-center gap-1">
                    <CheckCircle className="w-3 h-3" />
                    Paciente selecionado
                  </p>
                )}
              </div>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Médico <span className="text-red-500">*</span>
            </label>
            {loadingMedicos ? (
              <div className="flex items-center gap-2 text-sm text-gray-500">
                <Loader2 className="w-4 h-4 animate-spin" />
                Carregando médicos...
              </div>
            ) : (
              <Select
                value={formData.medico_id}
                onChange={(e) => setFormData({ ...formData, medico_id: e.target.value })}
                required
              >
                <option value="">Selecione um médico</option>
                {medicos.map((medico) => (
                  <option key={medico.id} value={medico.id}>
                    {medico.nome} {medico.especialidade ? `- ${medico.especialidade}` : ''}
                  </option>
                ))}
              </Select>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Província de Residência <span className="text-red-500">*</span>
            </label>
            <Select
              value={formData.provincia_residencia}
              onChange={(e) => setFormData({ ...formData, provincia_residencia: e.target.value })}
              icon={<MapPin className="w-4 h-4" />}
              required
            >
              <option value="">Selecione a província</option>
              {provincias.map((provincia) => (
                <option key={provincia.id} value={provincia.codigo}>
                  {provincia.nome}
                </option>
              ))}
            </Select>
            {pacienteSelecionado && pacienteSelecionado.estado && (
              <p className="text-xs text-gray-500 mt-1">
                Província cadastrada: {provincias.find(p => p.codigo === pacienteSelecionado.estado)?.nome || pacienteSelecionado.estado}
              </p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Observações
            </label>
            <textarea
              value={formData.observacoes}
              onChange={(e) => setFormData({ ...formData, observacoes: e.target.value })}
              rows={3}
              placeholder="Observações sobre a consulta..."
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-1 focus:ring-green-500 focus:border-green-500 outline-none text-sm resize-none"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-gray-200">
            <button
              type="button"
              onClick={() => {
                setSearchPaciente('')
                setFormData({
                  paciente_id: '',
                  medico_id: '',
                  tipo_consulta: 'Consulta de Especialidade',
                  observacoes: '',
                })
                onClose()
              }}
              className="px-4 py-2 text-sm border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 text-sm bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors flex items-center gap-2 disabled:opacity-50"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Criando...
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  Criar Consulta
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

