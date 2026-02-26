'use client'

import { useState, useEffect } from 'react'
import { X, Search, UserPlus, Loader, CheckCircle, User, Calendar, Mail, Phone, MapPin, ArrowRight, Sparkles, Shield, Clock, AlertCircle } from 'lucide-react'
import { API_URL } from '@/config/api'
import { toast } from '@/components/ui/Toast'
import Select from '@/components/ui/Select'

interface InscricaoCampanhaModalProps {
  campanha: any
  onClose: () => void
  onSuccess: () => void
}

export default function InscricaoCampanhaModal({ campanha, onClose, onSuccess }: InscricaoCampanhaModalProps) {
  const [step, setStep] = useState<'buscar' | 'provincia' | 'criar' | 'sucesso'>('buscar')
  const [loading, setLoading] = useState(false)
  const [buscando, setBuscando] = useState(false)
  const [nif, setNif] = useState('')
  const [paciente, setPaciente] = useState<any>(null)
  const [provinciaResidencia, setProvinciaResidencia] = useState('')
  const [formData, setFormData] = useState({
    nome: '',
    nif: '',
    email: '',
    telefone: '',
    data_nascimento: '',
    endereco: '',
    cidade: '',
    estado: '',
  })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [touched, setTouched] = useState<Record<string, boolean>>({})
  const [provincias, setProvincias] = useState<Array<{id: number, codigo: string, nome: string}>>([])
  const [loadingProvincias, setLoadingProvincias] = useState(false)

  const formatNIF = (value: string) => {
    // NIF pode conter letras e números (14 caracteres)
    // Apenas limpar espaços e limitar a 14 caracteres
    return value.replace(/\s/g, '').toUpperCase().slice(0, 14)
  }

  const formatPhone = (value: string) => {
    const numbers = value.replace(/\D/g, '')
    if (numbers.length <= 11) {
      return numbers.replace(/(\d{2})(\d{5})(\d{4})/, '($1) $2-$3')
    }
    return value
  }

  const validateField = (name: string, value: string) => {
    let error = ''
    
    switch (name) {
      case 'nome':
        if (!value.trim()) {
          error = 'Nome é obrigatório'
        } else if (value.trim().length < 3) {
          error = 'Nome deve ter pelo menos 3 caracteres'
        }
        break
      case 'nif':
        if (!value) {
          error = 'NIF é obrigatório'
        } else if (value.length > 14) {
          error = 'NIF não pode ter mais de 14 caracteres'
        }
        break
      case 'email':
        if (value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
          error = 'Email inválido'
        }
        break
      case 'telefone':
        // Telefone é opcional, mas se preenchido deve ser válido
        break
      case 'estado':
        if (!value || value.trim() === '') {
          error = 'Província de residência é obrigatória'
        }
        break
    }
    
    setErrors(prev => ({ ...prev, [name]: error }))
    return !error
  }

  const handleBlur = (name: string) => {
    setTouched(prev => ({ ...prev, [name]: true }))
    validateField(name, formData[name as keyof typeof formData])
  }

  const handleChange = (name: string, value: string) => {
    let formattedValue = value
    
    if (name === 'nif') {
      formattedValue = formatNIF(value)
    } else if (name === 'telefone') {
      formattedValue = formatPhone(value)
    }
    
    setFormData(prev => ({ ...prev, [name]: formattedValue }))
    
    // Validar em tempo real se o campo já foi tocado
    if (touched[name]) {
      validateField(name, formattedValue)
    }
  }

  const isFormValid = () => {
    const nomeValid = formData.nome.trim().length >= 3
    const nifValid = formData.nif.length === 0 || (formData.nif.length > 0 && formData.nif.length <= 14)
    const emailValid = !formData.email || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)
    const estadoValid = formData.estado && formData.estado.trim() !== ''
    
    return nomeValid && nifValid && emailValid && estadoValid && Object.values(errors).every(error => !error)
  }

  // Buscar províncias da API
  useEffect(() => {
    const fetchProvincias = async () => {
      try {
        setLoadingProvincias(true)
        const apiUrl = API_URL
        const response = await fetch(`${apiUrl}/provincias`, {
          method: 'GET',
          headers: {
            'Accept': 'application/json',
          },
        })
        
        if (response.ok) {
          const data = await response.json()
          setProvincias(data.data || [])
        } else {
          console.error('Erro ao buscar províncias:', response.status)
          // Em caso de erro, manter lista vazia
          setProvincias([])
        }
      } catch (error) {
        console.error('Erro ao buscar províncias:', error)
        // Em caso de erro, manter lista vazia
        setProvincias([])
      } finally {
        setLoadingProvincias(false)
      }
    }

    fetchProvincias()
  }, [])

  const buscarPaciente = async () => {
    if (nif && nif.length > 14) {
      toast.error('O NIF não pode ter mais de 14 caracteres')
      return
    }

    try {
      setBuscando(true)
      const apiUrl = API_URL
      console.log('Buscando paciente com API URL:', apiUrl)
      
      // Criar AbortController para timeout
      const controller = new AbortController()
      const timeoutId = setTimeout(() => controller.abort(), 10000) // 10 segundos
      
      const response = await fetch(`${apiUrl}/buscar-paciente-nif`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
        },
        body: JSON.stringify({ nif }),
        signal: controller.signal,
      })
      
      clearTimeout(timeoutId)
      
      if (response.ok) {
        const data = await response.json()
        
        if (data.encontrado && data.paciente) {
          setPaciente(data.paciente)
          // Ir para o step de província de residência
          setStep('provincia')
        } else {
          // Paciente não encontrado, ir para criação
          setFormData(prev => ({ 
            ...prev, 
            nif: nif,
            cidade: '',
            estado: '',
          }))
          setStep('criar')
        }
      } else {
        const error = await response.json().catch(() => ({ message: `Erro ${response.status}: ${response.statusText}` }))
        console.error('Erro na resposta:', error)
        toast.error(error.message || `Erro ao buscar paciente (${response.status})`)
      }
    } catch (error: any) {
      console.error('Erro ao buscar paciente:', error)
      console.error('Detalhes do erro:', {
        name: error.name,
        message: error.message,
        stack: error.stack,
      })
      
      // Tratar diferentes tipos de erro
      if (error.name === 'AbortError' || error.name === 'TimeoutError') {
        toast.error('Tempo de espera esgotado. Verifique sua conexão e tente novamente.')
      } else if (error.message?.includes('NetworkError') || error.message?.includes('Failed to fetch') || error.message?.includes('Network request failed')) {
        toast.error('Erro de conexão. Verifique sua internet e se o servidor está acessível.')
      } else if (error.message?.includes('CORS') || error.message?.includes('CORS policy')) {
        toast.error('Erro de configuração do servidor. Entre em contato com o suporte.')
      } else {
        toast.error(error.message || 'Erro ao buscar paciente. Tente novamente.')
      }
    } finally {
      setBuscando(false)
    }
  }

  const criarPacienteEInscrever = async (e: React.FormEvent) => {
    e.preventDefault()
    
    // Marcar todos os campos obrigatórios como tocados
    const allFields = ['nome', 'nif', 'estado']
    allFields.forEach(field => {
      setTouched(prev => ({ ...prev, [field]: true }))
      validateField(field, formData[field as keyof typeof formData])
    })
    
    // Validar todos os campos obrigatórios
    const isValid = allFields.every(field => {
      return validateField(field, formData[field as keyof typeof formData])
    })
    
    if (!isValid || !isFormValid()) {
      toast.error('Por favor, preencha todos os campos obrigatórios')
      return
    }

    try {
      setLoading(true)
      const apiUrl = API_URL
      
      // Criar paciente
      console.log('Criando paciente com API URL:', apiUrl)
      
      // Criar AbortController para timeout
      const controller = new AbortController()
      const timeoutId = setTimeout(() => controller.abort(), 15000) // 15 segundos
      
      const responsePaciente = await fetch(`${apiUrl}/criar-paciente`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
        },
        body: JSON.stringify({
          nome: formData.nome,
          nif: formData.nif,
          email: formData.email || null,
          telefone: formData.telefone || null,
          data_nascimento: formData.data_nascimento || null,
          endereco: formData.endereco || null,
          cidade: formData.cidade || null,
          estado: formData.estado, // Obrigatório - não pode ser null
        }),
        signal: controller.signal,
      })
      
      clearTimeout(timeoutId)

      if (!responsePaciente.ok) {
        const error = await responsePaciente.json().catch(() => ({ message: 'Erro ao criar paciente' }))
        console.error('Erro ao criar paciente:', error)
        
        // Tratar diferentes formatos de erro
        let errorMessage = 'Erro ao criar paciente'
        if (error.message) {
          errorMessage = error.message
        } else if (error.errors) {
          const errorMessages = Object.values(error.errors).flat()
          errorMessage = errorMessages.join(', ')
        }
        
        toast.error(errorMessage)
        return
      }

      const novoPaciente = await responsePaciente.json().catch((err) => {
        console.error('Erro ao parsear resposta:', err)
        return null
      })

      if (!novoPaciente) {
        toast.error('Erro ao processar resposta do servidor')
        return
      }

      console.log('Resposta da criação do paciente:', novoPaciente)
      
      // A resposta pode vir em diferentes formatos:
      // 1. { message, data: { id, ... } } - PublicController
      // 2. { message, paciente: { id, ... } } - PublicAgendamentoController
      const pacienteData = novoPaciente.data || novoPaciente.paciente || novoPaciente
      const pacienteId = pacienteData?.id || novoPaciente.id
      
      if (!pacienteId) {
        console.error('ID do paciente não encontrado na resposta:', novoPaciente)
        toast.error('Erro: ID do paciente não foi retornado. Por favor, tente novamente.')
        return
      }
      
      // Fazer inscrição na campanha (com província do formulário)
      await inscreverNaCampanha(pacienteId, formData.estado)
    } catch (error: any) {
      console.error('Erro ao criar paciente:', error)
      
      if (error.name === 'AbortError' || error.name === 'TimeoutError') {
        toast.error('Tempo de espera esgotado. Verifique sua conexão e tente novamente.')
      } else if (error.message?.includes('NetworkError') || error.message?.includes('Failed to fetch')) {
        toast.error('Erro de conexão. Verifique sua internet e tente novamente.')
      } else {
        toast.error(error.message || 'Erro ao criar paciente. Tente novamente.')
      }
    } finally {
      setLoading(false)
    }
  }

  const inscreverNaCampanha = async (pacienteId: number, provincia?: string) => {
    try {
      setLoading(true)
      const apiUrl = API_URL

      // Inscrever na campanha (endpoint público)
      console.log('Inscrevendo na campanha com API URL:', apiUrl)
      
      // Criar AbortController para timeout
      const controller = new AbortController()
      const timeoutId = setTimeout(() => controller.abort(), 15000) // 15 segundos
      
      const bodyData: any = {
        paciente_id: Number(pacienteId),
      }
      
      // Se a província foi fornecida, incluir no body
      if (provincia) {
        bodyData.provincia_residencia = provincia
      }
      
      const response = await fetch(`${apiUrl}/campanhas/${campanha.id}/inscrever`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
        },
        body: JSON.stringify(bodyData),
        signal: controller.signal,
      })
      
      clearTimeout(timeoutId)

      if (!response.ok) {
        const error = await response.json()
        const errorMessage = error.message || error.errors?.paciente_id?.[0] || 'Erro ao inscrever na campanha'
        toast.error(errorMessage)
        return
      }

      setStep('sucesso')
      toast.success('Inscrição realizada com sucesso!')
      
      // Fechar modal após 3 segundos
      setTimeout(() => {
        onSuccess()
        onClose()
      }, 3000)
    } catch (error: any) {
      console.error('Erro ao inscrever na campanha:', error)
      
      if (error.name === 'AbortError' || error.name === 'TimeoutError') {
        toast.error('Tempo de espera esgotado. Verifique sua conexão e tente novamente.')
      } else if (error.message?.includes('NetworkError') || error.message?.includes('Failed to fetch')) {
        toast.error('Erro de conexão. Verifique sua internet e tente novamente.')
      } else {
        toast.error(error.message || 'Erro ao inscrever na campanha. Tente novamente.')
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-hidden border border-gray-200 animate-in zoom-in-95 duration-300">
        {/* Header com gradiente */}
        <div className="bg-gradient-to-r from-blue-600 via-blue-700 to-blue-600 px-6 py-5 relative overflow-hidden">
          <div className="absolute inset-0 opacity-10">
            <div className="absolute inset-0" style={{
              backgroundImage: `radial-gradient(circle, rgba(255,255,255,0.1) 1px, transparent 1px)`,
              backgroundSize: '20px 20px'
            }}></div>
          </div>
          <div className="relative flex justify-between items-start">
            <div className="flex items-start gap-4">
              <div className="w-14 h-14 bg-white/20 backdrop-blur-sm rounded-xl flex items-center justify-center border border-white/30 shadow-lg">
                <Sparkles className="w-7 h-7 text-white" />
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-1">
                  <h2 className="text-xl font-bold text-white">
                    Inscrever-se na Campanha
                  </h2>
                </div>
                <p className="text-blue-100 text-sm font-medium">{campanha?.nome}</p>
                {campanha?.descricao && (
                  <p className="text-blue-50 text-xs mt-1 line-clamp-2">{campanha.descricao}</p>
                )}
              </div>
            </div>
            <button
              onClick={onClose}
              className="text-white/80 hover:text-white hover:bg-white/20 rounded-lg p-2 transition-all"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          
          {/* Indicador de progresso */}
          <div className="mt-4 flex items-center gap-2">
            <div className={`flex-1 h-1.5 rounded-full ${step === 'buscar' ? 'bg-white' : 'bg-white/30'}`}></div>
            <div className={`flex-1 h-1.5 rounded-full ${step === 'provincia' || step === 'criar' ? 'bg-white' : step === 'sucesso' ? 'bg-white' : 'bg-white/30'}`}></div>
            <div className={`flex-1 h-1.5 rounded-full ${step === 'sucesso' ? 'bg-white' : 'bg-white/30'}`}></div>
          </div>
        </div>

        <div className="overflow-y-auto max-h-[calc(90vh-140px)]">
          {step === 'buscar' && (
            <div className="p-6 sm:p-8">
              {/* Informações da campanha */}
              <div className="bg-gradient-to-br from-blue-50 to-indigo-50 rounded-xl p-5 mb-6 border border-blue-100">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 bg-blue-600 rounded-lg flex items-center justify-center flex-shrink-0">
                    <Calendar className="w-5 h-5 text-white" />
                  </div>
                  <div className="flex-1">
                    <h3 className="font-semibold text-gray-900 mb-1">Informações da Campanha</h3>
                    <div className="space-y-1.5 text-sm text-gray-600">
                      {campanha?.especialidade && (
                        <div className="flex items-center gap-2">
                          <Shield className="w-4 h-4 text-blue-600" />
                          <span><strong>Especialidade:</strong> {campanha.especialidade}</span>
                        </div>
                      )}
                      {campanha?.data_inicio && (
                        <div className="flex items-center gap-2">
                          <Clock className="w-4 h-4 text-blue-600" />
                          <span><strong>Período:</strong> {new Date(campanha.data_inicio).toLocaleDateString('pt-PT')} 
                            {campanha?.data_fim && ` - ${new Date(campanha.data_fim).toLocaleDateString('pt-PT')}`}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              <div className="text-center mb-6">
                <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4">
                  <User className="w-8 h-8 text-blue-600" />
                </div>
                <h3 className="text-xl font-bold text-gray-900 mb-2">
                  Verificar Cadastro
                </h3>
                <p className="text-gray-600 mb-1">
                  Para se inscrever, precisamos verificar se você já está cadastrado no sistema.
                </p>
                <p className="text-sm text-gray-500">
                  Digite seu NIF abaixo para buscar seu cadastro
                </p>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    Número de Identificação Fiscal (NIF) <span className="text-red-500">*</span>
                  </label>
                  <div className="flex gap-3">
                    <div className="flex-1 relative">
                      <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                        <User className="w-5 h-5 text-gray-400" />
                      </div>
                      <input
                        type="text"
                        value={nif}
                        onChange={(e) => setNif(formatNIF(e.target.value))}
                        placeholder="000000000"
                        maxLength={14}
                        className="w-full pl-12 pr-4 py-3.5 border-2 border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none text-base transition-all bg-gray-50 focus:bg-white"
                        onKeyPress={(e) => {
                          if (e.key === 'Enter' && nif.length > 0 && nif.length <= 14) {
                            buscarPaciente()
                          }
                        }}
                      />
                    </div>
                    <button
                      onClick={buscarPaciente}
                      disabled={buscando || !nif || nif.length === 0 || nif.length > 14}
                      className="px-6 py-3.5 bg-gradient-to-r from-blue-600 to-blue-700 text-white rounded-xl hover:from-blue-700 hover:to-blue-800 transition-all flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed font-semibold shadow-lg hover:shadow-xl transform hover:scale-105 disabled:transform-none"
                    >
                      {buscando ? (
                        <>
                          <Loader className="w-5 h-5 animate-spin" />
                          <span className="hidden sm:inline">Buscando...</span>
                        </>
                      ) : (
                        <>
                          <Search className="w-5 h-5" />
                          <span className="hidden sm:inline">Buscar</span>
                        </>
                      )}
                    </button>
                  </div>
                  <p className="text-xs text-gray-500 mt-2 ml-1">
                    Digite os 9 dígitos do seu NIF
                  </p>
                </div>
              </div>
            </div>
          )}

          {step === 'provincia' && (
            <div className="p-6 sm:p-8">
              <div className="bg-gradient-to-br from-blue-50 to-indigo-50 rounded-xl p-5 mb-6 border border-blue-100">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 bg-blue-600 rounded-lg flex items-center justify-center flex-shrink-0">
                    <User className="w-5 h-5 text-white" />
                  </div>
                  <div className="flex-1">
                    <h3 className="font-semibold text-gray-900 mb-1">Paciente Encontrado</h3>
                    <p className="text-sm text-gray-600">
                      <strong>Nome:</strong> {paciente?.nome}<br />
                      <strong>NIF:</strong> {paciente?.nif}
                    </p>
                  </div>
                </div>
              </div>

              <div className="text-center mb-6">
                <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4">
                  <MapPin className="w-8 h-8 text-blue-600" />
                </div>
                <h3 className="text-xl font-bold text-gray-900 mb-2">
                  Província de Residência
                </h3>
                <p className="text-gray-600 mb-1">
                  Para completar sua inscrição, precisamos saber sua província de residência.
                </p>
              </div>

              <form onSubmit={async (e) => {
                e.preventDefault()
                if (!provinciaResidencia || provinciaResidencia.trim() === '') {
                  toast.error('Por favor, selecione sua província de residência')
                  return
                }
                await inscreverNaCampanha(paciente.id, provinciaResidencia)
              }} className="space-y-4">
                <Select
                  label="Província de Residência *"
                  value={provinciaResidencia}
                  onChange={(e) => setProvinciaResidencia(e.target.value)}
                  icon={<MapPin className="w-4 h-4" />}
                  required
                  disabled={loadingProvincias}
                >
                  <option value="">
                    {loadingProvincias ? 'Carregando províncias...' : 'Selecione a província'}
                  </option>
                  {provincias.map((provincia) => (
                    <option key={provincia.id} value={provincia.codigo}>
                      {provincia.nome}
                    </option>
                  ))}
                </Select>

                <div className="flex gap-2 justify-end pt-4 border-t border-gray-200">
                  <button
                    type="button"
                    onClick={() => {
                      setStep('buscar')
                      setProvinciaResidencia('')
                      setPaciente(null)
                    }}
                    className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors text-sm font-medium"
                  >
                    Voltar
                  </button>
                  <button
                    type="submit"
                    disabled={loading || !provinciaResidencia || provinciaResidencia.trim() === ''}
                    className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors text-sm font-medium flex items-center gap-2"
                  >
                    {loading ? (
                      <>
                        <Loader className="w-4 h-4 animate-spin" />
                        Processando...
                      </>
                    ) : (
                      <>
                        <ArrowRight className="w-4 h-4" />
                        Continuar
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>
          )}

          {step === 'criar' && (
            <form onSubmit={criarPacienteEInscrever} className="p-6 space-y-4">
              <div className="bg-amber-50 border-2 border-amber-200 rounded-xl p-4 mb-4">
                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 bg-amber-500 rounded-lg flex items-center justify-center flex-shrink-0">
                    <UserPlus className="w-4 h-4 text-white" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-amber-900 mb-1">
                      Paciente não encontrado
                    </p>
                    <p className="text-xs text-amber-800">
                      Preencha os dados abaixo para criar seu cadastro e se inscrever na campanha automaticamente.
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Nome Completo <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      value={formData.nome}
                      onChange={(e) => handleChange('nome', e.target.value)}
                      onBlur={() => handleBlur('nome')}
                      required
                      placeholder="Nome completo"
                      className={`w-full px-3 py-2 border rounded-lg focus:ring-1 transition-all bg-white outline-none text-sm ${
                        touched.nome && errors.nome
                          ? 'border-red-500 focus:border-red-500 focus:ring-red-500'
                          : touched.nome && !errors.nome
                          ? 'border-green-500'
                          : 'border-gray-300 focus:border-green-500 focus:ring-green-500'
                      }`}
                    />
                    {touched.nome && !errors.nome && formData.nome && (
                      <CheckCircle className="absolute right-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-green-500" />
                    )}
                    {touched.nome && errors.nome && (
                      <AlertCircle className="absolute right-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-red-500" />
                    )}
                  </div>
                  {touched.nome && errors.nome && (
                    <p className="text-xs text-red-600 mt-1 flex items-center gap-1">
                      <AlertCircle className="w-3 h-3" />
                      {errors.nome}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    NIF <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      value={formData.nif}
                      onChange={(e) => handleChange('nif', e.target.value)}
                      onBlur={() => handleBlur('nif')}
                      required
                      placeholder="123456789"
                      maxLength={9}
                      className={`w-full px-3 py-2 border rounded-lg focus:ring-1 transition-all bg-white outline-none text-sm ${
                        touched.nif && errors.nif
                          ? 'border-red-500 focus:border-red-500 focus:ring-red-500'
                          : touched.nif && !errors.nif && formData.nif.length > 0 && formData.nif.length <= 14
                          ? 'border-green-500'
                          : 'border-gray-300 focus:border-green-500 focus:ring-green-500'
                      }`}
                    />
                    {touched.nif && !errors.nif && formData.nif.length > 0 && formData.nif.length <= 14 && (
                      <CheckCircle className="absolute right-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-green-500" />
                    )}
                    {touched.nif && errors.nif && (
                      <AlertCircle className="absolute right-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-red-500" />
                    )}
                  </div>
                  {touched.nif && errors.nif && (
                    <p className="text-xs text-red-600 mt-1 flex items-center gap-1">
                      <AlertCircle className="w-3 h-3" />
                      {errors.nif}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
                  <input
                    type="email"
                    value={formData.email}
                    onChange={(e) => handleChange('email', e.target.value)}
                    onBlur={() => handleBlur('email')}
                    placeholder="email@exemplo.com"
                    className={`w-full px-3 py-2 border rounded-lg focus:ring-1 transition-all bg-white outline-none text-sm ${
                      touched.email && errors.email
                        ? 'border-red-500 focus:border-red-500 focus:ring-red-500'
                        : touched.email && !errors.email && formData.email
                        ? 'border-green-500'
                        : 'border-gray-300 focus:border-green-500 focus:ring-green-500'
                    }`}
                  />
                  {touched.email && errors.email && (
                    <p className="text-xs text-red-600 mt-1 flex items-center gap-1">
                      <AlertCircle className="w-3 h-3" />
                      {errors.email}
                    </p>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Telefone</label>
                  <input
                    type="text"
                    value={formData.telefone}
                    onChange={(e) => handleChange('telefone', e.target.value)}
                    placeholder="(00) 00000-0000"
                    maxLength={15}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-1 focus:ring-green-500 focus:border-green-500 transition-all bg-white outline-none text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Data Nascimento</label>
                  <input
                    type="date"
                    value={formData.data_nascimento}
                    onChange={(e) => setFormData({ ...formData, data_nascimento: e.target.value })}
                    max={new Date().toISOString().split('T')[0]}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-1 focus:ring-green-500 focus:border-green-500 transition-all bg-white outline-none text-sm"
                  />
                </div>
                <Select
                  label="Província de Residência *"
                  value={formData.estado}
                  onChange={(e) => {
                    setFormData({ ...formData, estado: e.target.value })
                    if (touched.estado) {
                      validateField('estado', e.target.value)
                    }
                  }}
                  onBlur={() => handleBlur('estado')}
                  icon={<MapPin className="w-4 h-4" />}
                  error={touched.estado ? errors.estado : ''}
                  required
                  disabled={loadingProvincias}
                >
                  <option value="">
                    {loadingProvincias ? 'Carregando províncias...' : 'Selecione a província'}
                  </option>
                  {provincias.map((provincia) => (
                    <option key={provincia.id} value={provincia.codigo}>
                      {provincia.nome}
                    </option>
                  ))}
                </Select>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Cidade</label>
                  <input
                    type="text"
                    value={formData.cidade}
                    onChange={(e) => setFormData({ ...formData, cidade: e.target.value })}
                    placeholder="Nome da cidade"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-1 focus:ring-green-500 focus:border-green-500 transition-all bg-white outline-none text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Endereço</label>
                <input
                  type="text"
                  value={formData.endereco}
                  onChange={(e) => setFormData({ ...formData, endereco: e.target.value })}
                  placeholder="Rua, número, bairro"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-1 focus:ring-green-500 focus:border-green-500 transition-all bg-white outline-none text-sm"
                />
              </div>

              <div className="flex gap-2 justify-end pt-4 border-t border-gray-200">
                <button
                  type="button"
                  onClick={() => {
                    setStep('buscar')
                    setFormData({
                      nome: '',
                      nif: '',
                      email: '',
                      telefone: '',
                      data_nascimento: '',
                      endereco: '',
                      cidade: '',
                      estado: '',
                    })
                    setErrors({})
                    setTouched({})
                  }}
                  className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors text-sm font-medium"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={loading || !isFormValid()}
                  className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 transition-colors text-sm font-medium flex items-center gap-2"
                >
                  {loading ? (
                    <>
                      <Loader className="w-4 h-4 animate-spin" />
                      Processando...
                    </>
                  ) : (
                    <>
                      <UserPlus className="w-4 h-4" />
                      Criar e Inscrever
                    </>
                  )}
                </button>
              </div>
            </form>
          )}

          {step === 'sucesso' && (
            <div className="p-8 sm:p-12 text-center">
              <div className="w-20 h-20 bg-gradient-to-br from-green-400 to-green-600 rounded-full flex items-center justify-center mx-auto mb-6 shadow-xl animate-in zoom-in duration-500">
                <CheckCircle className="w-10 h-10 text-white" />
              </div>
              <h3 className="text-2xl font-bold text-gray-900 mb-3">
                Inscrição Realizada com Sucesso! 🎉
              </h3>
              <p className="text-gray-600 mb-2 text-lg">
                {paciente 
                  ? `Olá ${paciente.nome},`
                  : 'Parabéns!'
                }
              </p>
              <p className="text-gray-700 mb-6 font-medium">
                Você foi inscrito na campanha <strong className="text-blue-600">&quot;{campanha.nome}&quot;</strong>
              </p>
              <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 mb-6">
                <p className="text-sm text-blue-900">
                  <strong>Próximos passos:</strong> Você receberá mais informações sobre a campanha por email ou telefone em breve.
                </p>
              </div>
              <p className="text-xs text-gray-500">
                Esta janela será fechada automaticamente...
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
