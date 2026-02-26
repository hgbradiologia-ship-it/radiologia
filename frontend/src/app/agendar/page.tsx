'use client'

import { useState, useEffect } from 'react'
import { Calendar, User, Stethoscope, CheckCircle, AlertCircle, Loader, Search, ChevronLeft, ChevronRight, Video, FileText, Download, Eye } from 'lucide-react'
import { toast } from '@/components/ui/Toast'
import SelectSearchable from '@/components/ui/SelectSearchable'
import { formatDate } from '@/utils'
import { getApiUrl } from '@/utils/getApiUrl'

export default function AgendarPage() {
  const [step, setStep] = useState(1) // 1: Validar NIF, 2: Cadastrar (se necessário), 3: Agendar Consulta, 4: Confirmação
  const [loading, setLoading] = useState(false)
  const [validatingNIF, setValidatingNIF] = useState(false)
  const [pacienteEncontrado, setPacienteEncontrado] = useState<any>(null)
  const [especialidades, setEspecialidades] = useState<any[]>([])
  const [hospitaisCentrais, setHospitaisCentrais] = useState<any[]>([])
  const [hospitaisPaginacao, setHospitaisPaginacao] = useState({
    current_page: 1,
    last_page: 1,
    per_page: 15,
    total: 0,
    from: 0,
    to: 0
  })
  const [hospitaisPaginaAtual, setHospitaisPaginaAtual] = useState(1)
  const [buscandoHospitais, setBuscandoHospitais] = useState(false)
  const [termoBuscaHospitais, setTermoBuscaHospitais] = useState('')
  const [loadingEspecialidades, setLoadingEspecialidades] = useState(false)
  const [disponibilidade, setDisponibilidade] = useState<any[]>([])
  const [loadingDisponibilidade, setLoadingDisponibilidade] = useState(false)
  const [medicoAtribuido, setMedicoAtribuido] = useState<any>(null)
  const [nifInput, setNifInput] = useState('')
  const [consultaExistente, setConsultaExistente] = useState<any>(null)
  const [verificandoConsulta, setVerificandoConsulta] = useState(false)
  const [paginaDatas, setPaginaDatas] = useState(1)
  const datasPorPagina = 4
  const [atribuicaoManual, setAtribuicaoManual] = useState(false)
  const [loadingConfig, setLoadingConfig] = useState(true)
  const [medicosDisponiveis, setMedicosDisponiveis] = useState<any[]>([])
  const [loadingMedicos, setLoadingMedicos] = useState(false)
  const [consultaCriadaId, setConsultaCriadaId] = useState<number | null>(null)
  const [nifConsulta, setNifConsulta] = useState<string>('')
  const [formData, setFormData] = useState({
    paciente_id: '',
    nome: '',
    nif: '',
    email: '',
    telefone: '',
    data_nascimento: '',
    estado: '',
    hospital_central_id: '',
    especialidade: '',
    medico_id: '',
    data_consulta: '',
    observacoes: '',
    consulta_online: false,
  })
  const [provincias, setProvincias] = useState<any[]>([])
  const [loadingProvincias, setLoadingProvincias] = useState(false)
  const [sistemaMultiprovincia, setSistemaMultiprovincia] = useState(false)
  const [provinciaSelecionada, setProvinciaSelecionada] = useState('')

  useEffect(() => {
    fetchHospitaisCentrais()
    fetchConfiguracaoAtribuicao()
    fetchProvincias()
    fetchConfiguracaoMultiprovincia()
  }, [])

  const fetchConfiguracaoMultiprovincia = async () => {
    try {
      const apiUrl = getApiUrl()
      const response = await fetch(`${apiUrl}/configuracoes-sistema/sistema_multiprovincia`)
      if (response.ok) {
        const data = await response.json()
        const valor = data.valor === true || data.valor === 'true' || data.valor === 1 || data.valor === '1'
        setSistemaMultiprovincia(valor)
      }
    } catch (error) {
      console.error('Erro ao buscar configuração multiprovíncia:', error)
    }
  }

  const fetchProvincias = async () => {
    try {
      setLoadingProvincias(true)
      const apiUrl = getApiUrl()
      const response = await fetch(`${apiUrl}/provincias`)
      if (response.ok) {
        const data = await response.json()
        setProvincias(data.data || [])
      }
    } catch (error) {
      console.error('Erro ao buscar províncias:', error)
    } finally {
      setLoadingProvincias(false)
    }
  }

  const fetchConfiguracaoAtribuicao = async () => {
    try {
      setLoadingConfig(true)
      const apiUrl = getApiUrl()
      const url = `${apiUrl}/configuracoes-sistema/atribuicao_medico_manual`
      const response = await fetch(url)
      if (response.ok) {
        const data = await response.json()
        const valorManual = data.valor === true || data.valor === 'true' || data.valor === true
        setAtribuicaoManual(valorManual)
      } else {
        setAtribuicaoManual(false)
      }
    } catch (error) {
      console.error('Erro ao buscar configuração:', error)
      setAtribuicaoManual(false)
    } finally {
      setLoadingConfig(false)
    }
  }

  const fetchMedicosPorEspecialidadeHospital = async (especialidade: string, hospitalId: string) => {
    if (!especialidade || !hospitalId) {
      setMedicosDisponiveis([])
      return
    }
    try {
      setLoadingMedicos(true)
      const apiUrl = getApiUrl()
      const response = await fetch(`${apiUrl}/medicos?especialidade=${encodeURIComponent(especialidade)}&hospital_id=${hospitalId}`, {
        method: 'GET',
        headers: { 'Accept': 'application/json', 'Content-Type': 'application/json' },
        credentials: 'omit',
      })
      if (response.ok) {
        const data = await response.json()
        const medicosList = data.data || (Array.isArray(data) ? data : [])
        setMedicosDisponiveis(medicosList)
      } else {
        setMedicosDisponiveis([])
      }
    } catch (error) {
      console.error('Erro ao buscar médicos:', error)
      setMedicosDisponiveis([])
    } finally {
      setLoadingMedicos(false)
    }
  }

  const fetchHospitaisCentrais = async (provinciaId?: string, page: number = 1, search: string = '') => {
    try {
      setBuscandoHospitais(true)
      const apiUrl = getApiUrl()
      const params = new URLSearchParams()
      params.append('page', page.toString())
      params.append('per_page', '15')
      if (search) params.append('search', search)
      if (sistemaMultiprovincia && provinciaId) params.append('provincia_id', provinciaId)
      const url = `${apiUrl}/hospitais-centrais?${params.toString()}`
      const response = await fetch(url)
      if (response.ok) {
        const data = await response.json()
        const hospitaisList = Array.isArray(data) ? data : (data.data || [])
        if (page === 1) {
          setHospitaisCentrais(hospitaisList)
        } else {
          setHospitaisCentrais(prev => [...prev, ...hospitaisList])
        }
        if (data.current_page !== undefined) {
          setHospitaisPaginacao({
            current_page: data.current_page || 1,
            last_page: data.last_page || 1,
            per_page: data.per_page || 15,
            total: data.total || 0,
            from: data.from || 0,
            to: data.to || 0
          })
          setHospitaisPaginaAtual(data.current_page || 1)
        }
      }
    } catch (error) {
      console.error('Erro ao buscar hospitais centrais:', error)
    } finally {
      setBuscandoHospitais(false)
    }
  }

  useEffect(() => {
    if (!sistemaMultiprovincia && !provinciaSelecionada) {
      fetchHospitaisCentrais(undefined, 1, '')
    }
  }, [sistemaMultiprovincia])

  useEffect(() => {
    if (sistemaMultiprovincia && provinciaSelecionada) {
      fetchHospitaisCentrais(provinciaSelecionada, 1, '')
      setFormData(prev => ({ ...prev, hospital_central_id: '', especialidade: '', medico_id: '', data_consulta: '' }))
      setEspecialidades([])
      setDisponibilidade([])
      setHospitaisPaginaAtual(1)
      setTermoBuscaHospitais('')
    }
  }, [provinciaSelecionada, sistemaMultiprovincia])

  const buscarHospitaisPorTermo = async (termo: string) => {
    setTermoBuscaHospitais(termo)
    const provinciaId = sistemaMultiprovincia && provinciaSelecionada ? provinciaSelecionada : undefined
    await fetchHospitaisCentrais(provinciaId, 1, termo)
    setHospitaisPaginaAtual(1)
  }

  const fetchEspecialidadesHospital = async (hospitalId: string) => {
    if (!hospitalId) { setEspecialidades([]); return }
    try {
      setLoadingEspecialidades(true)
      const apiUrl = getApiUrl()
      const response = await fetch(`${apiUrl}/hospitais/${hospitalId}/especialidades`)
      if (response.ok) {
        const data = await response.json()
        const especialidadesList = Array.isArray(data) ? data : (data.data || [])
        setEspecialidades(especialidadesList)
      } else {
        toast.error('Erro ao buscar especialidades')
        setEspecialidades([])
      }
    } catch (error) {
      console.error('Erro ao buscar especialidades:', error)
      toast.error('Erro ao buscar especialidades. Tente novamente.')
      setEspecialidades([])
    } finally {
      setLoadingEspecialidades(false)
    }
  }

  useEffect(() => {
    if (formData.hospital_central_id && step === 3) {
      fetchEspecialidadesHospital(formData.hospital_central_id)
      setFormData(prev => ({ ...prev, especialidade: '', data_consulta: '' }))
      setDisponibilidade([])
    } else if (!formData.hospital_central_id) {
      setEspecialidades([])
    }
  }, [formData.hospital_central_id, step])

  useEffect(() => {
    if (step === 3 && atribuicaoManual && formData.hospital_central_id && formData.especialidade) {
      fetchMedicosPorEspecialidadeHospital(formData.especialidade, formData.hospital_central_id)
    } else if (step === 3 && !atribuicaoManual && formData.especialidade && formData.hospital_central_id) {
      fetchDisponibilidadeEspecialidade(formData.especialidade)
    } else if (step === 3 && !atribuicaoManual && formData.especialidade && !formData.hospital_central_id) {
      setDisponibilidade([])
    }
  }, [formData.hospital_central_id, formData.especialidade, atribuicaoManual, step])

  useEffect(() => {
    if (step === 3 && atribuicaoManual && formData.medico_id && formData.especialidade) {
      fetchDisponibilidadeEspecialidade(formData.especialidade)
    }
  }, [formData.medico_id, atribuicaoManual, formData.especialidade, step])

  useEffect(() => {
    if (!formData.especialidade && step === 3) {
      setDisponibilidade([])
      setMedicosDisponiveis([])
      setPaginaDatas(1)
    }
  }, [formData.especialidade, step])

  useEffect(() => {
    if (formData.paciente_id && formData.especialidade && formData.data_consulta && formData.hospital_central_id && step === 3) {
      verificarConsultaExistente()
    } else {
      setConsultaExistente(null)
    }
  }, [formData.paciente_id, formData.especialidade, formData.data_consulta, formData.hospital_central_id, step])

  const fetchDisponibilidadeEspecialidade = async (especialidade: string) => {
    try {
      setLoadingDisponibilidade(true)
      const hoje = new Date()
      const todasDisponibilidades: any[] = []
      const hospitalId = formData.hospital_central_id || ''
      for (let i = 0; i < 3; i++) {
        const mesAtual = new Date(hoje.getFullYear(), hoje.getMonth() + i, 1)
        const mes = `${mesAtual.getFullYear()}-${String(mesAtual.getMonth() + 1).padStart(2, '0')}`
        try {
          const urlParams = new URLSearchParams({ especialidade, mes })
          if (hospitalId) urlParams.append('hospital_id', hospitalId)
          const response = await fetch(`${getApiUrl()}/especialidade-disponibilidade?${urlParams.toString()}`)
          if (response.ok) {
            const data = await response.json()
            if (data.data && Array.isArray(data.data)) todasDisponibilidades.push(...data.data)
          }
        } catch (_) {}
      }
      const hojeStr = hoje.toISOString().split('T')[0]
      const disponibilidadesFuturas = todasDisponibilidades.filter((disp: any) => disp.data >= hojeStr)
      disponibilidadesFuturas.sort((a: any, b: any) => a.data.localeCompare(b.data))
      setDisponibilidade(disponibilidadesFuturas)
    } catch (error) {
      console.error('Erro ao buscar disponibilidade:', error)
      toast.error('Erro ao buscar datas disponíveis. Tente novamente.')
    } finally {
      setLoadingDisponibilidade(false)
    }
  }

  const formatNIF = (value: string) => value.replace(/\s/g, '').toUpperCase().slice(0, 14)
  const formatPhone = (value: string) => value.replace(/\D/g, '').slice(0, 9)

  const verificarConsultaExistente = async () => {
    if (!formData.paciente_id || !formData.especialidade || !formData.data_consulta || !formData.hospital_central_id) {
      setConsultaExistente(null)
      return
    }
    try {
      setVerificandoConsulta(true)
      const response = await fetch(`${getApiUrl()}/verificar-consulta-existente`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          paciente_id: parseInt(formData.paciente_id),
          especialidade: formData.especialidade,
          data_consulta: formData.data_consulta,
          hospital_central_id: parseInt(formData.hospital_central_id),
        }),
      })
      if (response.ok) {
        const data = await response.json()
        setConsultaExistente(data.existe ? data.consulta : null)
      } else {
        setConsultaExistente(null)
      }
    } catch (error) {
      console.error('Erro ao verificar consulta existente:', error)
      setConsultaExistente(null)
    } finally {
      setVerificandoConsulta(false)
    }
  }

  const validarNIF = async () => {
    if (!nifInput || nifInput.length !== 14) {
      toast.error('Por favor, digite um NIF válido (14 caracteres)')
      return
    }
    setValidatingNIF(true)
    try {
      const apiUrl = getApiUrl()
      const response = await fetch(`${apiUrl}/buscar-paciente`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nif: nifInput }),
      })
      const data = await response.json()
      if (data.encontrado) {
        setPacienteEncontrado(data.paciente)
        setFormData({
          ...formData,
          paciente_id: data.paciente.id.toString(),
          nome: data.paciente.nome,
          nif: data.paciente.nif,
          email: data.paciente.email || '',
          telefone: data.paciente.telefone || '',
          data_nascimento: data.paciente.data_nascimento || '',
        })
        toast.success('Paciente encontrado! Prosseguindo para agendamento...')
        setStep(3)
      } else {
        setFormData({ ...formData, nif: nifInput })
        setStep(2)
      }
    } catch (error: any) {
      console.error('Erro ao validar NIF:', error)
      toast.error('Erro ao validar NIF. Tente novamente.')
    } finally {
      setValidatingNIF(false)
    }
  }

  const criarPaciente = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!formData.nome || !formData.nif || !formData.estado) {
      toast.error('Por favor, preencha todos os campos obrigatórios (Nome, NIF e Província)')
      return
    }
    if (formData.nif.length !== 14) {
      toast.error('O NIF deve ter exatamente 14 caracteres')
      return
    }
    setLoading(true)
    try {
      const apiUrl = getApiUrl()
      const response = await fetch(`${apiUrl}/criar-paciente`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nome: formData.nome,
          nif: formData.nif,
          email: formData.email,
          telefone: formData.telefone,
          data_nascimento: formData.data_nascimento,
          estado: formData.estado,
        }),
      })
      if (response.ok) {
        const data = await response.json()
        const paciente = data.data || data.paciente || data
        setPacienteEncontrado(paciente)
        setFormData({ ...formData, paciente_id: paciente.id.toString() })
        toast.success('Paciente cadastrado com sucesso!')
        setStep(3)
      } else {
        const errorData = await response.json()
        const errorMessage = errorData.errors ? Object.values(errorData.errors).flat().join(', ') : errorData.message || 'Erro ao cadastrar paciente'
        toast.error(errorMessage)
      }
    } catch (error: any) {
      console.error('Erro ao cadastrar paciente:', error)
      toast.error('Erro ao cadastrar paciente. Tente novamente.')
    } finally {
      setLoading(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!formData.telefone || formData.telefone.trim() === '') {
      toast.error('Por favor, preencha o campo telefone')
      return
    }
    if (!formData.email || formData.email.trim() === '') {
      toast.error('Por favor, preencha o campo email')
      return
    }
    setLoading(true)
    try {
      const apiUrl = getApiUrl()
      const consultaResponse = await fetch(`${apiUrl}/agendar`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          paciente_id: formData.paciente_id ? parseInt(formData.paciente_id) : null,
          nome: formData.nome,
          nif: formData.nif,
          email: formData.email,
          telefone: formData.telefone || '',
          data_nascimento: formData.data_nascimento || null,
          especialidade: formData.especialidade,
          hospital_central_id: formData.hospital_central_id ? parseInt(formData.hospital_central_id) : null,
          medico_id: atribuicaoManual && formData.medico_id ? parseInt(formData.medico_id) : null,
          data_consulta: formData.data_consulta,
          observacoes: formData.observacoes || '',
          consulta_online: formData.consulta_online || false,
        }),
      })
      if (consultaResponse.ok) {
        const responseData = await consultaResponse.json()
        if (responseData.medico_atribuido) setMedicoAtribuido(responseData.medico_atribuido)
        if (responseData.consulta?.id) setConsultaCriadaId(responseData.consulta.id)
        else if (responseData.id) setConsultaCriadaId(responseData.id)
        setNifConsulta(formData.nif)
        toast.success('Consulta agendada com sucesso!')
        setStep(4)
        setNifInput('')
        setPacienteEncontrado(null)
        setFormData({
          paciente_id: '', nome: '', nif: '', email: '', telefone: '', data_nascimento: '', estado: '',
          hospital_central_id: '', especialidade: '', medico_id: '', data_consulta: '', observacoes: '', consulta_online: false,
        })
      } else {
        const errorData = await consultaResponse.json()
        const errorMessage = errorData.errors ? Object.values(errorData.errors).flat().join(', ') : errorData.message || 'Erro ao agendar consulta'
        toast.error(errorMessage)
      }
    } catch (error: any) {
      console.error('Erro ao agendar consulta:', error)
      toast.error(error.message || 'Erro ao agendar consulta. Tente novamente.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 via-white to-gray-50 py-6 sm:py-8 md:py-12 px-4 sm:px-6">
      <div className="max-w-4xl mx-auto">
        <div className="text-center mb-6 sm:mb-8">
          <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold text-gray-900 mb-2">Agendar Consulta</h1>
          <p className="text-sm sm:text-base text-gray-600">Preencha os dados abaixo para agendar sua consulta</p>
        </div>

        <div className="flex items-center justify-center mb-6 sm:mb-8 overflow-x-auto pb-2">
          <div className="flex items-center min-w-max">
            <div className={`flex items-center justify-center w-8 h-8 sm:w-10 sm:h-10 rounded-full text-sm sm:text-base font-semibold ${step >= 1 ? 'bg-green-600 text-white' : 'bg-gray-200 text-gray-600'}`}>
              {step > 1 ? <CheckCircle className="w-5 h-5 sm:w-6 sm:h-6" /> : '1'}
            </div>
            <div className={`w-12 sm:w-16 md:w-20 h-1 ${step >= 2 ? 'bg-green-600' : 'bg-gray-200'}`}></div>
            <div className={`flex items-center justify-center w-8 h-8 sm:w-10 sm:h-10 rounded-full text-sm sm:text-base font-semibold ${step >= 2 ? 'bg-green-600 text-white' : 'bg-gray-200 text-gray-600'}`}>
              {step > 2 ? <CheckCircle className="w-5 h-5 sm:w-6 sm:h-6" /> : '2'}
            </div>
            <div className={`w-12 sm:w-16 md:w-20 h-1 ${step >= 3 ? 'bg-green-600' : 'bg-gray-200'}`}></div>
            <div className={`flex items-center justify-center w-8 h-8 sm:w-10 sm:h-10 rounded-full text-sm sm:text-base font-semibold ${step >= 3 ? 'bg-green-600 text-white' : 'bg-gray-200 text-gray-600'}`}>
              {step > 3 ? <CheckCircle className="w-5 h-5 sm:w-6 sm:h-6" /> : '3'}
            </div>
          </div>
        </div>

        {step === 4 ? (
          <div className="bg-white rounded-xl sm:rounded-2xl shadow-xl p-4 sm:p-6 md:p-8">
            <div className="text-center mb-4 sm:mb-6">
              <div className="inline-flex items-center justify-center w-16 h-16 sm:w-20 sm:h-20 bg-green-100 rounded-full mb-3 sm:mb-4">
                <CheckCircle className="w-8 h-8 sm:w-10 sm:h-10 text-green-600" />
              </div>
              <h2 className="text-xl sm:text-2xl font-bold text-gray-900 mb-2">Consulta Agendada com Sucesso!</h2>
              <p className="text-sm sm:text-base text-gray-600 mb-4 sm:mb-6 px-2">Sua consulta foi agendada. Você receberá uma confirmação por email.</p>
            </div>
            {medicoAtribuido && (
              <div className="bg-green-50 border border-green-200 rounded-lg p-4 mb-6">
                <h3 className="text-sm font-semibold text-green-900 mb-3">Detalhes da Consulta</h3>
                <div className="space-y-2 text-sm text-green-800">
                  <div className="flex items-center gap-2">
                    <Stethoscope className="w-4 h-4" />
                    <span><strong>Médico:</strong> {medicoAtribuido.nome}</span>
                    {medicoAtribuido.crm && <span className="text-green-600">(Nº Ordem: {medicoAtribuido.crm})</span>}
                  </div>
                  {formData.especialidade && (
                    <div className="flex items-center gap-2">
                      <Calendar className="w-4 h-4" />
                      <span><strong>Especialidade:</strong> {formData.especialidade}</span>
                    </div>
                  )}
                  {formData.data_consulta && (
                    <div className="flex items-center gap-2">
                      <Calendar className="w-4 h-4" />
                      <span><strong>Data:</strong> {formatDate(formData.data_consulta, 'EEEE, dd/MM/yyyy')}</span>
                    </div>
                  )}
                </div>
              </div>
            )}
            {consultaCriadaId && (
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6">
                <h3 className="text-sm font-semibold text-blue-900 mb-3 flex items-center gap-2">
                  <FileText className="w-4 h-4" />
                  Comprovativo de Agendamento
                </h3>
                <p className="text-xs text-blue-800 mb-4">
                  Visualize ou baixe o comprovativo da sua consulta em PDF.
                </p>
                <div className="flex flex-wrap gap-3">
                  <button
                    onClick={() => {
                      const url = `${getApiUrl()}/recibos-consulta/${consultaCriadaId}/visualizar?nif=${encodeURIComponent(nifConsulta)}`
                      window.open(url, '_blank')
                    }}
                    className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors text-sm font-medium"
                  >
                    <Eye className="w-4 h-4" />
                    Pré-visualizar PDF
                  </button>
                  <button
                    onClick={() => {
                      const url = `${getApiUrl()}/recibos-consulta/${consultaCriadaId}/download?nif=${encodeURIComponent(nifConsulta)}`
                      window.open(url, '_blank')
                    }}
                    className="flex items-center gap-2 bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 transition-colors text-sm font-medium"
                  >
                    <Download className="w-4 h-4" />
                    Baixar PDF
                  </button>
                </div>
              </div>
            )}
            <div className="text-center">
              <button
                onClick={() => {
                  setStep(1)
                  setNifInput('')
                  setMedicoAtribuido(null)
                  setConsultaCriadaId(null)
                  window.location.href = '/'
                }}
                className="px-6 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors font-semibold"
              >
                Voltar para o Início
              </button>
            </div>
          </div>
        ) : (
          <>
            {step === 1 && (
              <div className="bg-white rounded-xl sm:rounded-2xl shadow-xl p-4 sm:p-6 md:p-8">
                <div className="flex items-center gap-2 sm:gap-3 mb-4 sm:mb-6">
                  <Search className="w-5 h-5 sm:w-6 sm:h-6 text-green-600 flex-shrink-0" />
                  <h2 className="text-xl sm:text-2xl font-bold text-gray-900">Verificar NIF</h2>
                </div>
                <div className="space-y-4 sm:space-y-6">
                  <div>
                    <label className="block text-xs sm:text-sm font-medium text-gray-700 mb-2">Digite seu NIF *</label>
                    <input
                      type="text"
                      value={nifInput}
                      onChange={(e) => setNifInput(formatNIF(e.target.value))}
                      maxLength={14}
                      placeholder="000000000"
                      className="w-full px-3 sm:px-4 py-2.5 sm:py-3 border-2 border-gray-200 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500 transition-all text-center text-base sm:text-lg"
                      onKeyPress={(e) => { if (e.key === 'Enter') { e.preventDefault(); validarNIF() } }}
                    />
                    <p className="text-xs text-gray-500 mt-2 text-center px-2">Digite seu NIF para verificar se já está cadastrado</p>
                  </div>
                  <div className="flex justify-end pt-2 sm:pt-4">
                    <button
                      type="button"
                      onClick={validarNIF}
                      disabled={validatingNIF || !nifInput || nifInput.length !== 14}
                      className="w-full sm:w-auto px-5 sm:px-6 py-2.5 sm:py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors font-semibold text-sm sm:text-base disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                    >
                      {validatingNIF ? <><Loader className="w-4 h-4 sm:w-5 sm:h-5 animate-spin" /> Verificando...</> : <><span>Verificar</span><Search className="w-4 h-4 sm:w-5 sm:h-5" /></>}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {step === 2 && (
              <form onSubmit={criarPaciente} className="bg-white rounded-xl sm:rounded-2xl shadow-xl p-4 sm:p-6 md:p-8">
                <div className="flex items-center gap-2 sm:gap-3 mb-4 sm:mb-6">
                  <User className="w-5 h-5 sm:w-6 sm:h-6 text-green-600 flex-shrink-0" />
                  <h2 className="text-xl sm:text-2xl font-bold text-gray-900">Dados Pessoais</h2>
                </div>
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 sm:p-4 mb-4 sm:mb-6">
                  <div className="flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 sm:w-5 sm:h-5 text-blue-600 flex-shrink-0 mt-0.5" />
                    <p className="text-xs sm:text-sm text-blue-900">NIF não encontrado. Por favor, complete seu cadastro para continuar.</p>
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Nome Completo *</label>
                    <input type="text" value={formData.nome} onChange={(e) => setFormData({ ...formData, nome: e.target.value })} required className="w-full px-3 sm:px-4 py-2.5 sm:py-3 text-sm sm:text-base border-2 border-gray-200 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500 transition-all" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">NIF *</label>
                    <input type="text" value={formData.nif} onChange={(e) => setFormData({ ...formData, nif: formatNIF(e.target.value) })} required maxLength={14} placeholder="000000000" disabled className="w-full px-4 py-3 border-2 border-gray-200 rounded-lg bg-gray-50 text-gray-600" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Email</label>
                    <input type="email" value={formData.email} onChange={(e) => setFormData({ ...formData, email: e.target.value })} className="w-full px-3 sm:px-4 py-2.5 sm:py-3 text-sm sm:text-base border-2 border-gray-200 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500 transition-all" placeholder="exemplo@email.com" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Telefone</label>
                    <input type="tel" value={formData.telefone} onChange={(e) => setFormData({ ...formData, telefone: formatPhone(e.target.value) })} maxLength={14} placeholder="900000000" className="w-full px-3 sm:px-4 py-2.5 sm:py-3 text-sm sm:text-base border-2 border-gray-200 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500 transition-all" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Data de Nascimento</label>
                    <input type="date" value={formData.data_nascimento} onChange={(e) => setFormData({ ...formData, data_nascimento: e.target.value })} max={new Date().toISOString().split('T')[0]} className="w-full px-3 sm:px-4 py-2.5 sm:py-3 text-sm sm:text-base border-2 border-gray-200 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500 transition-all" />
                  </div>
                  <div>
                    <SelectSearchable
                      value={formData.estado}
                      onChange={(value) => setFormData({ ...formData, estado: value })}
                      options={provincias.map((p) => ({ value: p.codigo, label: p.nome }))}
                      placeholder={loadingProvincias ? 'Carregando províncias...' : 'Selecione a província'}
                      required
                      disabled={loadingProvincias}
                      label="Província de Residência *"
                    />
                  </div>
                </div>
                <div className="flex flex-col sm:flex-row justify-between gap-3 pt-3 sm:pt-4">
                  <button type="button" onClick={() => { setStep(1); setNifInput('') }} className="w-full sm:w-auto px-5 sm:px-6 py-2.5 sm:py-3 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition-colors font-semibold text-sm sm:text-base">Voltar</button>
                  <button type="submit" disabled={loading} className="w-full sm:w-auto px-5 sm:px-6 py-2.5 sm:py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors font-semibold text-sm sm:text-base disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2">
                    {loading ? <><Loader className="w-4 h-4 sm:w-5 sm:h-5 animate-spin" /> Cadastrando...</> : <><span className="hidden sm:inline">Cadastrar e Continuar</span><span className="sm:hidden">Continuar</span><CheckCircle className="w-4 h-4 sm:w-5 sm:h-5" /></>}
                  </button>
                </div>
              </form>
            )}

            {step === 3 && (
              <form onSubmit={handleSubmit} className="bg-white rounded-xl sm:rounded-2xl shadow-xl p-4 sm:p-6 md:p-8">
                <div className="flex items-center gap-2 sm:gap-3 mb-4 sm:mb-6">
                  <Calendar className="w-5 h-5 sm:w-6 sm:h-6 text-green-600 flex-shrink-0" />
                  <h2 className="text-xl sm:text-2xl font-bold text-gray-900">Dados da Consulta</h2>
                </div>
                {pacienteEncontrado && (
                  <div className="bg-green-50 border border-green-200 rounded-lg p-4 mb-6">
                    <div className="flex items-center gap-2 mb-2">
                      <User className="w-5 h-5 text-green-600" />
                      <h3 className="text-sm font-semibold text-green-900">Paciente</h3>
                    </div>
                    <div className="space-y-2 text-sm text-green-800">
                      <p><strong>{pacienteEncontrado.nome}</strong> - NIF: {pacienteEncontrado.nif}</p>
                      {(!formData.telefone || !formData.email) && (
                        <div className="bg-yellow-50 border border-yellow-200 rounded p-3 mt-3">
                          <p className="text-xs text-yellow-900 font-semibold mb-2">Complete seus dados de contato:</p>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            <div>
                              <label className="block text-xs font-medium text-yellow-900 mb-1">Telefone *</label>
                              <input type="tel" value={formData.telefone} onChange={(e) => setFormData({ ...formData, telefone: formatPhone(e.target.value) })} required maxLength={14} placeholder="900000000" className="w-full px-3 py-2 border border-yellow-300 rounded-lg focus:ring-2 focus:ring-yellow-500 focus:border-yellow-500 text-sm" />
                            </div>
                            <div>
                              <label className="block text-xs font-medium text-yellow-900 mb-1">Email *</label>
                              <input type="email" value={formData.email} onChange={(e) => setFormData({ ...formData, email: e.target.value })} required className="w-full px-3 py-2 border border-yellow-300 rounded-lg focus:ring-2 focus:ring-yellow-500 focus:border-yellow-500 text-sm" />
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}
                {sistemaMultiprovincia && (
                  <div className="mb-6">
                    <SelectSearchable
                      value={provinciaSelecionada}
                      onChange={(value) => setProvinciaSelecionada(value)}
                      options={provincias.map((p) => ({ value: p.id.toString(), label: p.nome }))}
                      placeholder="Selecione a província..."
                      required
                      label="Província"
                    />
                    {!provinciaSelecionada && <p className="text-xs text-gray-500 mt-1">Selecione primeiro a província para ver os hospitais disponíveis</p>}
                  </div>
                )}
                <div className="mb-6">
                  <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                    <div className="w-full">
                      <SelectSearchable
                        value={formData.hospital_central_id}
                        onChange={(value) => {
                          setFormData({ ...formData, hospital_central_id: value, especialidade: '', medico_id: '', data_consulta: '' })
                          setEspecialidades([])
                          setDisponibilidade([])
                          setMedicosDisponiveis([])
                        }}
                        disabled={sistemaMultiprovincia && !provinciaSelecionada}
                        options={hospitaisCentrais.map((h) => ({ value: h.id.toString(), label: h.nome }))}
                        placeholder={sistemaMultiprovincia && !provinciaSelecionada ? 'Selecione primeiro a província...' : 'Selecione o hospital central...'}
                        required
                        label="Hospital Central"
                        onSearch={buscarHospitaisPorTermo}
                        loading={buscandoHospitais}
                        showPagination={hospitaisPaginacao.total > hospitaisPaginacao.per_page}
                        pagination={hospitaisPaginacao}
                        onPageChange={async (page) => {
                          const provinciaId = sistemaMultiprovincia && provinciaSelecionada ? provinciaSelecionada : undefined
                          await fetchHospitaisCentrais(provinciaId, page, termoBuscaHospitais)
                        }}
                      />
                    </div>
                    <div className="w-full">
                      {!formData.hospital_central_id ? (
                        <SelectSearchable value="" onChange={() => {}} disabled options={[]} placeholder="Selecione primeiro o hospital..." label="Especialidade" required />
                      ) : loadingEspecialidades ? (
                        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                          <div className="flex items-center justify-center gap-3 text-blue-700">
                            <Loader className="w-5 h-5 animate-spin" />
                            <span className="text-sm font-medium">Carregando especialidades...</span>
                          </div>
                        </div>
                      ) : (
                        <SelectSearchable
                          value={formData.especialidade}
                          onChange={(value) => {
                            setFormData({ ...formData, especialidade: value, medico_id: '', data_consulta: '' })
                            setMedicosDisponiveis([])
                          }}
                          options={especialidades.map((e) => ({ value: e.nome, label: e.nome }))}
                          placeholder="Selecione uma especialidade..."
                          required
                          label="Especialidade"
                        />
                      )}
                      {!loadingEspecialidades && especialidades.length === 0 && formData.hospital_central_id && (
                        <p className="text-xs text-amber-600 mt-1">Nenhuma especialidade disponível para este hospital</p>
                      )}
                    </div>
                    <div className="w-full">
                      {loadingConfig ? (
                        <SelectSearchable value="" onChange={() => {}} disabled options={[]} placeholder="Carregando..." label="Médico" />
                      ) : !formData.hospital_central_id || !formData.especialidade ? (
                        <SelectSearchable value="" onChange={() => {}} disabled options={[]} placeholder="Selecione hospital e especialidade..." label="Médico" />
                      ) : !atribuicaoManual ? (
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-2">Médico</label>
                          <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                            <p className="text-xs text-blue-800"><strong>Modo Automático:</strong> O médico será escolhido automaticamente.</p>
                          </div>
                        </div>
                      ) : loadingMedicos ? (
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-2">Médico *</label>
                          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                            <div className="flex items-center justify-center gap-3 text-blue-700">
                              <Loader className="w-5 h-5 animate-spin" />
                              <span className="text-sm font-medium">Carregando médicos...</span>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <>
                          <SelectSearchable
                            value={formData.medico_id}
                            onChange={(value) => setFormData({ ...formData, medico_id: value, data_consulta: '' })}
                            options={medicosDisponiveis.map((m) => ({ value: m.id.toString(), label: `${m.nome}${m.crm ? ` - ${m.crm}` : ''} (${m.especialidade})` }))}
                            placeholder="Selecione um médico..."
                            required={atribuicaoManual && !!formData.hospital_central_id && !!formData.especialidade}
                            label="Médico"
                          />
                          {medicosDisponiveis.length === 0 && <p className="text-xs text-amber-600 mt-1 flex items-center gap-1"><AlertCircle className="w-3 h-3" /> Nenhum médico encontrado.</p>}
                          {medicosDisponiveis.length > 0 && <p className="text-xs text-green-600 mt-1 flex items-center gap-1"><CheckCircle className="w-3 h-3" /> {medicosDisponiveis.length} médico(s) disponível(is)</p>}
                        </>
                      )}
                    </div>
                  </div>
                </div>
                {formData.especialidade && (!atribuicaoManual || formData.medico_id) && (
                  <div className="mb-6">
                    <label className="block text-sm font-medium text-gray-700 mb-2">Selecione a Data da Consulta *</label>
                    {loadingDisponibilidade ? (
                      <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                        <div className="flex items-center justify-center gap-2 text-blue-700">
                          <Loader className="w-4 h-4 animate-spin" />
                          <span className="text-sm">Carregando datas disponíveis...</span>
                        </div>
                      </div>
                    ) : disponibilidade.length === 0 ? (
                      <div className="bg-amber-50 border border-amber-200 rounded-lg p-3">
                        <div className="flex items-start gap-2 text-amber-800">
                          <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                          <div>
                            <p className="text-sm font-semibold">Nenhum dia disponível</p>
                            <p className="text-xs mt-0.5">Não há datas disponíveis cadastradas para esta especialidade.</p>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="bg-white border-2 border-gray-200 rounded-lg p-3">
                        <div className="flex items-center gap-2 mb-2 pb-2 border-b border-gray-200">
                          <Calendar className="w-4 h-4 text-blue-600" />
                          <h3 className="text-sm font-semibold text-gray-900">Datas Disponíveis - {formData.especialidade}</h3>
                          <span className="ml-auto text-xs text-gray-500 bg-gray-100 px-2 py-0.5 rounded">{disponibilidade.length} data(s) disponível(eis)</span>
                        </div>
                        {(() => {
                          const inicio = (paginaDatas - 1) * datasPorPagina
                          const fim = inicio + datasPorPagina
                          const datasPaginaAtual = disponibilidade.slice(inicio, fim)
                          const totalPaginas = Math.ceil(disponibilidade.length / datasPorPagina)
                          return (
                            <>
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                                {datasPaginaAtual.map((disp: any, index: number) => {
                                  const isSelected = formData.data_consulta === disp.data
                                  const hoje = new Date().toISOString().split('T')[0]
                                  const isPast = disp.data < hoje
                                  const vagasDisponiveis = disp.vagas_disponiveis || 0
                                  return (
                                    <div
                                      key={`${disp.data}-${index}`}
                                      className={`relative flex flex-col p-2 rounded-lg border-2 transition-all ${
                                        isSelected ? 'bg-green-50 border-green-500 shadow-md' : isPast || vagasDisponiveis <= 0 ? 'bg-gray-50 border-gray-300 opacity-50 cursor-not-allowed' : 'bg-white border-gray-200 hover:border-blue-400 hover:shadow-md cursor-pointer'
                                      }`}
                                      onClick={() => { if (!isPast && vagasDisponiveis > 0) setFormData({ ...formData, data_consulta: disp.data }) }}
                                    >
                                      <div className="flex items-start justify-between mb-1">
                                        <div className="flex items-center gap-1.5">
                                          <Calendar className={`w-3.5 h-3.5 ${isSelected ? 'text-green-600' : 'text-blue-600'}`} />
                                          <div>
                                            <div className={`text-xs font-bold ${isSelected ? 'text-green-900' : 'text-gray-900'}`}>{formatDate(disp.data, 'EEEE, dd/MM/yyyy')}</div>
                                            {disp.total_medicos > 0 && <div className="text-xs text-gray-600 mt-0.5">{disp.total_medicos} médico(s)</div>}
                                          </div>
                                        </div>
                                        {isSelected && <div className="flex items-center justify-center w-5 h-5 bg-green-500 rounded-full shadow-sm"><CheckCircle className="w-3 h-3 text-white" /></div>}
                                      </div>
                                      <div className="flex items-center justify-between mt-1 pt-1 border-t border-gray-200">
                                        <div className={`px-1.5 py-0.5 rounded text-xs font-semibold ${vagasDisponiveis > 5 ? 'bg-green-100 text-green-800' : vagasDisponiveis > 0 ? 'bg-yellow-100 text-yellow-800' : 'bg-red-100 text-red-800'}`}>
                                          {vagasDisponiveis > 0 ? `${vagasDisponiveis} vaga(s)` : 'Sem vagas'}
                                        </div>
                                        <div className="text-xs text-gray-500">{disp.consultas_marcadas} agendada(s)</div>
                                      </div>
                                    </div>
                                  )
                                })}
                              </div>
                              {totalPaginas > 1 && (
                                <div className="flex items-center justify-between mt-2 pt-2 border-t border-gray-200">
                                  <button type="button" onClick={() => setPaginaDatas(p => Math.max(1, p - 1))} disabled={paginaDatas === 1} className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors">
                                    <ChevronLeft className="w-3.5 h-3.5" /> Anterior
                                  </button>
                                  <span className="text-xs text-gray-600">Página <strong>{paginaDatas}</strong> de <strong>{totalPaginas}</strong></span>
                                  <button type="button" onClick={() => setPaginaDatas(p => Math.min(totalPaginas, p + 1))} disabled={paginaDatas === totalPaginas} className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors">
                                    Próxima <ChevronRight className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              )}
                            </>
                          )
                        })()}
                      </div>
                    )}
                    {formData.data_consulta && (
                      <div className="mt-4 p-3 bg-green-50 border border-green-200 rounded-lg">
                        <div className="flex items-center gap-2 text-green-800">
                          <CheckCircle className="w-5 h-5 text-green-600" />
                          <span className="text-sm font-semibold">Data selecionada: <strong className="text-green-900">{formatDate(formData.data_consulta, 'EEEE, dd/MM/yyyy')}</strong></span>
                        </div>
                      </div>
                    )}
                  </div>
                )}
                {consultaExistente && (
                  <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6">
                    <div className="flex items-start gap-2">
                      <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
                      <div className="flex-1">
                        <p className="text-sm font-semibold text-red-900 mb-1">Você já possui uma consulta agendada desta especialidade</p>
                        <p className="text-sm text-red-800">Você já tem uma consulta de <strong>{formData.especialidade}</strong> agendada para o dia <strong>{formatDate(formData.data_consulta, 'EEEE, dd/MM/yyyy')}</strong>. Por favor, escolha outra data ou especialidade.</p>
                      </div>
                    </div>
                  </div>
                )}
                <div className="mt-6 mb-4">
                  <label className="flex items-center gap-3 p-4 border-2 border-gray-200 rounded-lg cursor-pointer hover:border-blue-400 transition-all">
                    <input type="checkbox" checked={formData.consulta_online} onChange={(e) => setFormData({ ...formData, consulta_online: e.target.checked })} className="w-5 h-5 text-blue-600 border-gray-300 rounded focus:ring-blue-500" />
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <Video className="w-5 h-5 text-blue-600" />
                        <span className="font-semibold text-gray-900">Consulta Online</span>
                      </div>
                      <p className="text-sm text-gray-600 mt-1">Realize sua consulta por videoconferência sem sair de casa</p>
                    </div>
                  </label>
                </div>
                <div className="mt-4">
                  <label className="block text-sm font-medium text-gray-700 mb-2">Observações (Opcional)</label>
                  <textarea value={formData.observacoes} onChange={(e) => setFormData({ ...formData, observacoes: e.target.value })} rows={4} className="w-full px-4 py-3 border-2 border-gray-200 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500 transition-all" placeholder="Descreva brevemente o motivo da consulta..." />
                </div>
                <div className="flex justify-end pt-4">
                  <button
                    type="submit"
                    disabled={loading || !formData.hospital_central_id || !formData.especialidade || !formData.data_consulta || !!consultaExistente || (atribuicaoManual && !formData.medico_id)}
                    className="w-full sm:w-auto px-5 sm:px-6 py-2.5 sm:py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors font-semibold text-sm sm:text-base disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                  >
                    {loading ? <><Loader className="w-5 h-5 animate-spin" /> Agendando...</> : <><span>Confirmar Agendamento</span><CheckCircle className="w-5 h-5" /></>}
                  </button>
                </div>
              </form>
            )}
          </>
        )}
      </div>
    </div>
  )
}
