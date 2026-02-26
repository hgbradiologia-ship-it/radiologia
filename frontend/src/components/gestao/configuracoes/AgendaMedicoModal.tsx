'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { toast } from '@/components/ui/Toast'
import { X, Save, Loader, Calendar, ChevronLeft, ChevronRight, Building2 } from 'lucide-react'
import Select from '@/components/ui/Select'
import { getApiUrl } from '@/config/api'

interface AgendaMedicoModalProps {
  medico: {
    id: number
    nome: string
    hospital_id?: number
    hospital?: {
      id: number
      nome: string
    }
    hospitais?: Array<{
      id: number
      nome: string
      pivot?: {
        ativo: boolean
        principal: boolean
      }
    }>
  }
  onClose: () => void
  onSuccess: () => void
}

interface DiaCalendario {
  dia: number
  data: Date
  disponivel: boolean
  isOutroMes: boolean
  hospitalId?: number
  hospitalNome?: string
  horariosOutrosHospitais?: Array<{
    hospitalId: number
    hospitalNome: string
    disponivel: boolean
  }>
}

export default function AgendaMedicoModal({ medico, onClose, onSuccess }: AgendaMedicoModalProps) {
  const { token, user, loading: authLoading } = useAuth()
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [mesAplicacao, setMesAplicacao] = useState<Date>(new Date(new Date().getFullYear(), new Date().getMonth(), 1))
  const [diasCalendario, setDiasCalendario] = useState<DiaCalendario[]>([])
  const [hospitalSelecionado, setHospitalSelecionado] = useState<number | null>(null)
  const [hospitaisMedico, setHospitaisMedico] = useState<Array<{ id: number; nome: string }>>([])
  const ultimaBuscaRef = useRef<{ mes: string; hospital: number | null } | null>(null)

  const isAdminMaster = user?.role === 'admin_master'
  const isAdmin = user?.role === 'admin' && user?.role !== 'admin_master'

  // Inicializar hospital ao abrir o modal
  useEffect(() => {
    ultimaBuscaRef.current = null
    
    if (authLoading || !user) {
      return
    }
    
    // REGRA SIMPLES: Se usuário tem hospital_id, SEMPRE usar esse hospital
    if (user.hospital_id) {
      const hospitalId = user.hospital_id
      const nomeHospital = user.hospital?.nome || 'Hospital'
      
      setHospitalSelecionado(hospitalId)
      setHospitaisMedico([{ 
        id: hospitalId, 
        nome: nomeHospital 
      }])
      return
    }
    
    // Admin_master pode escolher entre hospitais do médico
    if (user.role === 'admin_master') {
      if (medico.hospitais && Array.isArray(medico.hospitais) && medico.hospitais.length > 0) {
        const hospitais = medico.hospitais.map((h: any) => ({
          id: h.id,
          nome: h.nome
        }))
        setHospitaisMedico(hospitais)
        
        const principal = medico.hospitais.find((h: any) => h.pivot?.principal) || medico.hospitais[0]
        setHospitalSelecionado(principal.id)
        return
      } else if (medico.hospital_id && medico.hospital) {
        setHospitalSelecionado(medico.hospital_id)
        setHospitaisMedico([{ id: medico.hospital_id, nome: medico.hospital.nome }])
        return
      }
    }
    
    setHospitalSelecionado(null)
    setHospitaisMedico([])
  }, [medico, user, authLoading])

  // Gerar calendário do mês
  const gerarCalendario = useCallback(() => {
    const primeiroDiaMes = new Date(mesAplicacao.getFullYear(), mesAplicacao.getMonth(), 1)
    const ultimoDiaMes = new Date(mesAplicacao.getFullYear(), mesAplicacao.getMonth() + 1, 0)
    const primeiroDiaSemana = primeiroDiaMes.getDay()
    
    const dias: DiaCalendario[] = []
    
    // Dias do mês anterior (para completar a primeira semana)
    for (let i = primeiroDiaSemana - 1; i >= 0; i--) {
      const data = new Date(primeiroDiaMes)
      data.setDate(data.getDate() - i - 1)
      dias.push({
        dia: data.getDate(),
        data: new Date(data),
        disponivel: false,
        isOutroMes: true
      })
    }
    
    // Dias do mês atual
    for (let dia = 1; dia <= ultimoDiaMes.getDate(); dia++) {
      const data = new Date(mesAplicacao.getFullYear(), mesAplicacao.getMonth(), dia)
      dias.push({
        dia,
        data,
        disponivel: false,
        isOutroMes: false
      })
    }
    
    // Dias do próximo mês (para completar a última semana)
    const ultimoDiaSemana = ultimoDiaMes.getDay()
    const diasRestantes = 6 - ultimoDiaSemana
    for (let dia = 1; dia <= diasRestantes; dia++) {
      const data = new Date(ultimoDiaMes)
      data.setDate(data.getDate() + dia)
      dias.push({
        dia: data.getDate(),
        data: new Date(data),
        disponivel: false,
        isOutroMes: true
      })
    }
    
    setDiasCalendario(dias)
  }, [mesAplicacao])

  // Buscar horários existentes
  const fetchHorarios = useCallback(async (forcarRecarregar = false) => {
    if (!token || !hospitalSelecionado) {
      return
    }
    
    // Se não há dias do calendário ainda, não buscar (aguardar gerarCalendario)
    if (diasCalendario.length === 0 && !forcarRecarregar) {
      return
    }
    
    const chaveBusca = `${mesAplicacao.getFullYear()}-${mesAplicacao.getMonth()}-${hospitalSelecionado}`
    if (!forcarRecarregar && ultimaBuscaRef.current?.mes === chaveBusca && ultimaBuscaRef.current?.hospital === hospitalSelecionado) {
      return
    }
    
    try {
      setLoading(true)
      ultimaBuscaRef.current = { mes: chaveBusca, hospital: hospitalSelecionado }
      
      // Formatar mês manualmente para evitar problemas de timezone
      const ano = mesAplicacao.getFullYear()
      const mes = mesAplicacao.getMonth() + 1 // getMonth() retorna 0-11, precisamos 1-12
      const mesFormatado = `${ano}-${String(mes).padStart(2, '0')}-01`
      
      // Buscar horários de todos os hospitais para mostrar informações completas
      const params = new URLSearchParams({
        medico_id: medico.id.toString(),
        mes: mesFormatado,
        hospital_id: hospitalSelecionado.toString(),
        mostrar_todos_hospitais: 'true', // Mostrar dias de outros hospitais também
      })
      
      const url = `${getApiUrl()}/admin/medico-horarios?${params.toString()}`
      console.log('=== BUSCANDO HORÁRIOS ===')
      console.log('URL:', url)
      console.log('Parâmetros:', {
        medico_id: medico.id,
        mes: mesFormatado,
        mesAplicacao_ano: ano,
        mesAplicacao_mes: mes,
        hospital_id: hospitalSelecionado
      })
      
      const response = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` },
      })
      
      if (response.ok) {
        const data = await response.json()
        const horarios = data.data || []
        
        console.log('Horários recebidos do backend:', horarios.length, horarios.slice(0, 3))
        
        // Atualizar dias com os horários existentes de TODOS os hospitais
        setDiasCalendario(prevDias => {
          if (prevDias.length === 0) return prevDias
          
          return prevDias.map(dia => {
            if (dia.isOutroMes) return dia
            
            const dataStr = `${mesAplicacao.getFullYear()}-${String(mesAplicacao.getMonth() + 1).padStart(2, '0')}-${String(dia.dia).padStart(2, '0')}`
            
            // Buscar todos os horários desta data (de todos os hospitais)
            const horariosDesteDia = horarios.filter((h: any) => {
              const hData = typeof h.data === 'string' 
                ? h.data.split('T')[0] 
                : new Date(h.data).toISOString().split('T')[0]
              return hData === dataStr
            })
            
            // Horário do hospital selecionado (para controle de edição)
            const horarioHospitalSelecionado = horariosDesteDia.find((h: any) => h.hospital_id === hospitalSelecionado)
            
            // Lista de outros hospitais onde o médico está disponível neste dia (exceto o selecionado)
            const hospitaisOutros = horariosDesteDia
              .filter((h: any) => h.hospital_id !== hospitalSelecionado && h.disponivel === true)
              .map((h: any) => ({
                hospitalId: h.hospital_id,
                hospitalNome: h.hospital?.nome || `Hospital ${h.hospital_id}`,
                disponivel: h.disponivel === true
              }))
            
            const novoDisponivel = horarioHospitalSelecionado?.disponivel === true
            
            return {
              ...dia,
              disponivel: novoDisponivel,
              hospitalId: horarioHospitalSelecionado?.hospital_id,
              hospitalNome: horarioHospitalSelecionado?.hospital?.nome,
              horariosOutrosHospitais: hospitaisOutros.length > 0 ? hospitaisOutros : undefined,
            }
          })
        })
      } else if (response.status !== 404) {
        const errorData = await response.json().catch(() => ({}))
        console.error('Erro ao buscar horários:', response.status, errorData)
        toast.error('Erro ao carregar horários existentes')
      }
    } catch (error) {
      console.error('Erro ao buscar horários:', error)
      toast.error('Erro ao carregar horários existentes')
    } finally {
      setLoading(false)
    }
  }, [token, hospitalSelecionado, medico.id, mesAplicacao, diasCalendario.length])

  // Gerar calendário quando mês mudar
  useEffect(() => {
    gerarCalendario()
    ultimaBuscaRef.current = null
  }, [gerarCalendario])

  // Buscar horários quando calendário estiver pronto
  useEffect(() => {
    if (token && medico.id && hospitalSelecionado && diasCalendario.length > 0) {
      const timer = setTimeout(() => {
        fetchHorarios()
      }, 100)
      return () => clearTimeout(timer)
    }
  }, [medico.id, mesAplicacao, token, hospitalSelecionado, diasCalendario.length, fetchHorarios])

  // Toggle dia
  const toggleDia = useCallback((index: number) => {
    setDiasCalendario(prevDias => {
      if (prevDias.length === 0 || index < 0 || index >= prevDias.length) {
        return prevDias
      }
      
      const dia = prevDias[index]
      if (dia.isOutroMes) {
        return prevDias
      }
      
      // Criar novo array com o dia atualizado (abordagem imutável)
      return prevDias.map((d, i) => {
        if (i === index) {
          return {
            ...d,
            disponivel: !d.disponivel
          }
        }
        return d
      })
    })
  }, [])

  // Marcar/desmarcar todos os dias do mês
  const toggleTodosDias = () => {
    const todosDisponiveis = diasCalendario
      .filter(d => !d.isOutroMes)
      .every(d => d.disponivel)
    
    setDiasCalendario(prevDias => {
      return prevDias.map(dia => ({
        ...dia,
        disponivel: dia.isOutroMes ? false : !todosDisponiveis
      }))
    })
  }

  // Salvar agenda
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    let hospitalIdParaSalvar: number | null = null
    
    if (user?.role !== 'admin_master' && user?.hospital_id) {
      hospitalIdParaSalvar = user.hospital_id
    } else if (hospitalSelecionado) {
      hospitalIdParaSalvar = hospitalSelecionado
    }
    
    if (!hospitalIdParaSalvar) {
      toast.error('Não foi possível identificar o hospital')
      return
    }
    
    if (user?.role !== 'admin_master' && user?.hospital_id && hospitalIdParaSalvar !== user.hospital_id) {
      toast.error('Você só pode configurar a agenda para o seu próprio hospital')
      return
    }
    
    setSaving(true)

    try {
      console.log('=== INICIANDO SALVAMENTO DA AGENDA ===')
      console.log('Medico ID:', medico.id)
      console.log('Hospital ID para salvar:', hospitalIdParaSalvar)
      console.log('Token disponível:', !!token)
      
      const diasDoMes = diasCalendario.filter(d => !d.isOutroMes)
      console.log('Total de dias do mês:', diasDoMes.length)
      
      const datasDisponiveis: string[] = []
      const datasIndisponiveis: string[] = []
      
      diasDoMes.forEach(dia => {
        const dataStr = `${mesAplicacao.getFullYear()}-${String(mesAplicacao.getMonth() + 1).padStart(2, '0')}-${String(dia.dia).padStart(2, '0')}`
        
        if (dia.disponivel) {
          datasDisponiveis.push(dataStr)
        } else {
          datasIndisponiveis.push(dataStr)
        }
      })

      console.log('Datas disponíveis:', datasDisponiveis.length, datasDisponiveis.slice(0, 5))
      console.log('Datas indisponíveis:', datasIndisponiveis.length, datasIndisponiveis.slice(0, 5))

      if (datasDisponiveis.length === 0 && datasIndisponiveis.length === 0) {
        toast.error('Selecione pelo menos um dia')
        setSaving(false)
        return
      }

      const erros: string[] = []

      // Salvar dias disponíveis
      if (datasDisponiveis.length > 0) {
        try {
          const payloadDisponiveis = {
            medico_id: medico.id,
            hospital_id: hospitalIdParaSalvar,
            datas: datasDisponiveis,
            disponivel: true,
          }
          
          console.log('Salvando dias disponíveis:', payloadDisponiveis)
          
          const response = await fetch(`${getApiUrl()}/admin/medico-horarios/bulk`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify(payloadDisponiveis),
          })
          
          const responseData = await response.json().catch(() => ({}))
          console.log('Resposta dias disponíveis:', response.status, responseData)
          
          // Status 207 (Multi-Status) indica que houve erros parciais
          if (!response.ok || response.status === 207) {
            const errorMessages: string[] = []
            
            // Verificar erros no formato de array
            if (Array.isArray(responseData.errors)) {
              errorMessages.push(...responseData.errors)
            } 
            // Verificar erros no formato de objeto
            else if (responseData.errors && typeof responseData.errors === 'object') {
              const flatErrors = Object.values(responseData.errors).flat()
              errorMessages.push(...flatErrors)
            }
            
            // Se não há erros específicos, usar a mensagem geral
            if (errorMessages.length === 0 && responseData.message) {
              errorMessages.push(responseData.message)
            }
            
            if (errorMessages.length > 0) {
              erros.push(`Erro ao salvar dias disponíveis: ${errorMessages.join(', ')}`)
              console.error('Erro ao salvar dias disponíveis:', errorMessages)
            } else {
              erros.push(`Erro ao salvar dias disponíveis: Erro desconhecido`)
            }
          } else {
            console.log('✅ Dias disponíveis salvos com sucesso')
          }
        } catch (error: any) {
          console.error('Erro ao salvar dias disponíveis:', error)
          erros.push(`Erro ao salvar dias disponíveis: ${error.message}`)
        }
      }

      // Desativar dias não disponíveis
      if (datasIndisponiveis.length > 0) {
        try {
          const payloadIndisponiveis = {
            medico_id: medico.id,
            hospital_id: hospitalIdParaSalvar,
            datas: datasIndisponiveis,
            disponivel: false,
          }
          
          console.log('Salvando dias indisponíveis:', payloadIndisponiveis)
          
          const response = await fetch(`${getApiUrl()}/admin/medico-horarios/bulk`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify(payloadIndisponiveis),
          })
          
          const responseData = await response.json().catch(() => ({}))
          console.log('Resposta dias indisponíveis:', response.status, responseData)
          
          // Status 207 (Multi-Status) indica que houve erros parciais
          if (!response.ok || response.status === 207) {
            const errorMessages: string[] = []
            
            // Verificar erros no formato de array
            if (Array.isArray(responseData.errors)) {
              errorMessages.push(...responseData.errors)
            } 
            // Verificar erros no formato de objeto
            else if (responseData.errors && typeof responseData.errors === 'object') {
              const flatErrors = Object.values(responseData.errors).flat()
              errorMessages.push(...flatErrors)
            }
            
            // Se não há erros específicos, usar a mensagem geral
            if (errorMessages.length === 0 && responseData.message) {
              errorMessages.push(responseData.message)
            }
            
            if (errorMessages.length > 0) {
              erros.push(`Erro ao desativar dias: ${errorMessages.join(', ')}`)
              console.error('Erro ao desativar dias:', errorMessages)
            } else {
              erros.push(`Erro ao desativar dias: Erro desconhecido`)
            }
          } else {
            console.log('✅ Dias indisponíveis salvos com sucesso')
          }
        } catch (error: any) {
          console.error('Erro ao desativar dias:', error)
          erros.push(`Erro ao desativar dias: ${error.message}`)
        }
      }

      console.log('=== RESULTADO FINAL ===')
      console.log('Total de erros:', erros.length)
      console.log('Erros:', erros)
      
      if (erros.length > 0) {
        console.error('❌ Erros ao salvar agenda:', erros)
        toast.error(erros.join('; '))
      } else {
        console.log('✅ Agenda salva com sucesso!')
        toast.success('Agenda salva com sucesso!')
        
        // Recarregar horários após salvar para mostrar dados atualizados
        ultimaBuscaRef.current = null
        // Aguardar um pouco para garantir que o backend processou e recarregar
        setTimeout(async () => {
          console.log('Recarregando horários após salvar...')
          try {
            await fetchHorarios(true) // Forçar recarregar
            console.log('✅ Horários recarregados com sucesso')
          } catch (error) {
            console.error('Erro ao recarregar horários:', error)
          }
        }, 500)
        
        onSuccess()
        // Não fechar a modal imediatamente - deixar usuário ver os dados atualizados
        // onClose()
      }
    } catch (error: any) {
      console.error('❌ Erro ao salvar agenda:', error)
      toast.error('Erro ao salvar agenda: ' + error.message)
    } finally {
      setSaving(false)
    }
  }

  const mesAnterior = () => {
    setMesAplicacao(new Date(mesAplicacao.getFullYear(), mesAplicacao.getMonth() - 1, 1))
  }

  const mesProximo = () => {
    setMesAplicacao(new Date(mesAplicacao.getFullYear(), mesAplicacao.getMonth() + 1, 1))
  }

  const mesAtual = () => {
    setMesAplicacao(new Date(new Date().getFullYear(), new Date().getMonth(), 1))
  }

  const nomesMeses = [
    'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
    'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
  ]

  const nomesDias = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl max-w-6xl w-full mx-4 max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b">
          <div className="flex-1">
            <h2 className="text-2xl font-bold text-gray-900">Agenda do Médico</h2>
            <p className="text-sm text-gray-600 mt-1">{medico.nome}</p>
            
            {/* Seletor de Hospital - apenas para admin_master */}
            {isAdminMaster && hospitaisMedico.length > 1 && (
              <div className="mt-3 max-w-xs">
                <Select
                  label="Hospital"
                  value={hospitalSelecionado?.toString() || ''}
                  onChange={(e) => {
                    const novoHospitalId = Number(e.target.value)
                    setHospitalSelecionado(novoHospitalId)
                    ultimaBuscaRef.current = null
                    setDiasCalendario([])
                  }}
                  icon={<Building2 className="w-4 h-4" />}
                >
                  <option value="">Selecione um hospital</option>
                  {hospitaisMedico.map((hospital) => (
                    <option key={hospital.id} value={hospital.id}>
                      {hospital.nome}
                    </option>
                  ))}
                </Select>
                <p className="text-xs text-gray-500 mt-1">
                  Cada hospital tem sua própria agenda para este médico
                </p>
              </div>
            )}
            
            {/* Mostrar hospital atual */}
            {(!isAdminMaster || hospitaisMedico.length === 1) && hospitaisMedico.length > 0 && hospitaisMedico[0] && (
              <div className="mt-2">
                <p className="text-xs text-gray-500">
                  <Building2 className="w-3 h-3 inline mr-1" />
                  Hospital: <span className="font-semibold">{hospitaisMedico[0].nome}</span>
                  {isAdmin && (
                    <span className="ml-2 text-gray-400">(Seu hospital - cada admin configura sua própria agenda)</span>
                  )}
                </p>
              </div>
            )}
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
          {!hospitalSelecionado ? (
            <div className="flex flex-col items-center justify-center py-12">
              <Building2 className="w-12 h-12 text-gray-400 mb-4" />
              <p className="text-gray-600 text-lg mb-2">Hospital não disponível</p>
              <p className="text-gray-500 text-sm mb-4">
                Não foi possível identificar o hospital. Por favor, verifique se você está vinculado a um hospital no sistema.
              </p>
            </div>
          ) : loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader className="w-8 h-8 animate-spin text-green-600" />
            </div>
          ) : (
            <>
              {/* Controles do Mês */}
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-3">
                  <button
                    onClick={mesAnterior}
                    className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <h3 className="text-lg font-semibold text-gray-900 min-w-[200px] text-center">
                    {nomesMeses[mesAplicacao.getMonth()]} {mesAplicacao.getFullYear()}
                  </h3>
                  <button
                    onClick={mesProximo}
                    className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                  <button
                    onClick={mesAtual}
                    className="ml-4 px-3 py-1.5 text-sm bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors"
                  >
                    Mês Atual
                  </button>
                </div>
                <button
                  onClick={toggleTodosDias}
                  className="px-4 py-2 text-sm bg-blue-50 text-blue-700 rounded-lg hover:bg-blue-100 transition-colors font-medium"
                >
                  {diasCalendario.filter(d => !d.isOutroMes).every(d => d.disponivel)
                    ? 'Desmarcar Todos'
                    : 'Marcar Todos'}
                </button>
              </div>

              {/* Calendário Mensal */}
              <div className="bg-white border-2 border-gray-200 rounded-lg p-4 shadow-sm">
                {/* Cabeçalho dos dias da semana */}
                <div className="grid grid-cols-7 gap-2 mb-3">
                  {nomesDias.map((nome, index) => (
                    <div
                      key={index}
                      className="text-center text-sm font-bold text-gray-600 py-2 bg-gray-50 rounded"
                    >
                      {nome}
                    </div>
                  ))}
                </div>

                {/* Dias do calendário */}
                <div className="grid grid-cols-7 gap-2">
                  {diasCalendario.map((dia, index) => {
                    const isHoje = !dia.isOutroMes && 
                      dia.data.getDate() === new Date().getDate() && 
                      dia.data.getMonth() === new Date().getMonth() && 
                      dia.data.getFullYear() === new Date().getFullYear()
                    
                    return (
                      <button
                        key={`dia-${dia.dia}-${mesAplicacao.getMonth()}-${mesAplicacao.getFullYear()}-${index}`}
                        type="button"
                        onClick={(e) => {
                          e.preventDefault()
                          e.stopPropagation()
                          if (!dia.isOutroMes && !saving) {
                            toggleDia(index)
                          }
                        }}
                        disabled={dia.isOutroMes || saving}
                        className={`
                          aspect-square p-2 rounded-lg border-2 transition-all text-sm font-medium
                          relative group
                          ${dia.isOutroMes
                            ? 'bg-gray-50 border-gray-100 text-gray-300 cursor-not-allowed'
                            : dia.disponivel
                            ? 'bg-green-100 border-green-500 text-green-800 hover:bg-green-200 hover:border-green-600 shadow-sm'
                            : 'bg-white border-gray-200 text-gray-700 hover:bg-gray-50 hover:border-gray-300'
                          }
                          ${saving ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}
                          ${isHoje ? 'ring-2 ring-blue-400 ring-offset-1' : ''}
                        `}
                        title={
                          dia.isOutroMes 
                            ? '' 
                            : `${dia.dia}/${mesAplicacao.getMonth() + 1}/${mesAplicacao.getFullYear()} - ${dia.disponivel ? 'Disponível' : 'Indisponível'}${dia.horariosOutrosHospitais && dia.horariosOutrosHospitais.length > 0 ? `\nTambém disponível em: ${dia.horariosOutrosHospitais.map(h => h.hospitalNome).join(', ')}` : ''}`
                        }
                      >
                        <div className="flex flex-col items-center justify-center h-full relative z-10 pointer-events-none">
                          <span className={`font-semibold ${isHoje ? 'text-blue-600' : ''}`}>
                            {dia.dia}
                          </span>
                          {dia.disponivel && !dia.isOutroMes && (
                            <span className="text-green-600 text-xs mt-0.5 font-bold">✓</span>
                          )}
                          {/* Mostrar badges de outros hospitais onde o médico trabalha neste dia */}
                          {dia.horariosOutrosHospitais && dia.horariosOutrosHospitais.length > 0 && (
                            <div className="absolute bottom-1 left-0 right-0 flex flex-wrap gap-0.5 justify-center px-1">
                              {dia.horariosOutrosHospitais.slice(0, 2).map((hosp: any, idx: number) => (
                                <span 
                                  key={idx}
                                  className="text-[8px] bg-blue-100 text-blue-700 px-1 py-0.5 rounded font-medium truncate max-w-full"
                                  title={hosp.hospitalNome}
                                >
                                  {hosp.hospitalNome.length > 4 ? hosp.hospitalNome.substring(0, 4) + '...' : hosp.hospitalNome}
                                </span>
                              ))}
                              {dia.horariosOutrosHospitais.length > 2 && (
                                <span 
                                  className="text-[8px] bg-blue-100 text-blue-700 px-1 py-0.5 rounded font-medium"
                                  title={`Mais ${dia.horariosOutrosHospitais.length - 2} hospital(is): ${dia.horariosOutrosHospitais.slice(2).map((h: any) => h.hospitalNome).join(', ')}`}
                                >
                                  +{dia.horariosOutrosHospitais.length - 2}
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                        {!dia.isOutroMes && (
                          <div className={`absolute inset-0 rounded-lg ${dia.disponivel ? 'bg-green-500 opacity-0 group-hover:opacity-10' : 'bg-gray-400 opacity-0 group-hover:opacity-5'} transition-opacity pointer-events-none`}></div>
                        )}
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* Legenda e Estatísticas */}
              <div className="mt-6 flex items-center justify-between">
                <div className="flex items-center gap-6 text-sm text-gray-600">
                  <div className="flex items-center gap-2">
                    <div className="w-4 h-4 bg-green-50 border-2 border-green-500 rounded"></div>
                    <span>Dia disponível</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-4 h-4 bg-white border-2 border-gray-200 rounded"></div>
                    <span>Dia indisponível</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-4 h-4 bg-white border-2 border-blue-400 rounded ring-2 ring-blue-400"></div>
                    <span>Hoje</span>
                  </div>
                </div>
                <div className="text-sm text-gray-600">
                  <span className="font-semibold text-green-600">
                    {diasCalendario.filter(d => !d.isOutroMes && d.disponivel).length}
                  </span>
                  {' '}dias disponíveis de{' '}
                  <span className="font-semibold">
                    {diasCalendario.filter(d => !d.isOutroMes).length}
                  </span>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 p-3 border-t">
          <button
            onClick={onClose}
            className="px-4 py-2 border rounded-lg hover:bg-gray-50 transition-colors"
            disabled={saving}
          >
            Cancelar
          </button>
          <button
            onClick={handleSubmit}
            disabled={saving || loading}
            className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 transition-colors"
          >
            {saving ? (
              <>
                <Loader className="w-4 h-4 animate-spin" />
                Salvando...
              </>
            ) : (
              <>
                <Save className="w-4 h-4" />
                Salvar Agenda
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  )
}
