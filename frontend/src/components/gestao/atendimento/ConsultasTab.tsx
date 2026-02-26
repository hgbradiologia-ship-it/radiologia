'use client'

import { useState, useEffect, useCallback } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { API_URL } from '@/config/api'
import { formatDate, formatDateTime } from '@/utils'
import { toast } from '@/components/ui/Toast'
import { Plus, Search, Calendar, Clock, User, Stethoscope, Edit, Trash2, Filter, Eye, ChevronUp, ChevronDown, CheckCircle, XCircle, ClipboardList, Globe, FlaskConical, Building2, Building, ChevronLeft, ChevronRight, FileText, Pill, FileCheck, Receipt, MoreVertical, ArrowRightLeft, Video, AlertTriangle, X, Target, Download, Loader2, CreditCard } from 'lucide-react'
import ConsultaModal from './ConsultaModal'
import ConsultaDetailsModal from './ConsultaDetailsModal'
import AnamneseForm from './AnamneseForm'
import SolicitarExameModal from './SolicitarExameModal'
import PrescricaoForm from './PrescricaoForm'
import TransferirVagaModal from './TransferirVagaModal'
import TransferirConsultasMassaModal from './TransferirConsultasMassaModal'
import VideoconferenciaModal from './VideoconferenciaModal'
import VideoconferenciaPropriaModal from './VideoconferenciaPropriaModal'
import VerResultadoModal from '@/components/gestao/laboratorio/VerResultadoModal'
import ConfirmDialog from '@/components/ui/ConfirmDialog'
import SmsConfirmDialog from '@/components/ui/SmsConfirmDialog'
import Select from '@/components/ui/Select'

interface Consulta {
  id: number
  paciente_id: number
  medico_id: number
  sala_id?: number
  data_consulta: string
  hora_consulta: string
  tipo_consulta: string
  status: 'agendada' | 'confirmada' | 'realizada' | 'cancelada'
  agendada_online?: boolean
  consulta_online?: boolean
  link_videoconferencia?: string
  sala_videoconferencia?: string
  observacoes?: string
  prescricao?: any
  origem?: string // Portal ou Municipal
  is_agendada_portal?: boolean
  paga?: boolean
  rupe_gerado?: boolean
  numero_rupe?: string
  numero_dc?: string
  valor_rupe?: number
  paciente?: {
    id: number
    nome: string
    nif: string
    telefone?: string
  }
  medico?: {
    id: number
    nome: string
    especialidade?: string
  }
  sala?: {
    id: number
    numero: string
    nome?: string
  }
  hospital?: {
    id: number
    nome: string
    tipo?: string
  }
  hospitalDestino?: {
    id: number
    nome: string
    tipo?: string
  }
  campanhas?: Array<{
    id: number
    nome: string
    tipo?: string
    especialidade?: string
    status?: string
    atendida_na_campanha?: boolean
  }>
  em_campanha?: boolean
}

interface ConsultasTabProps {
  tipoUrgencia?: boolean
}

export default function ConsultasTab({ tipoUrgencia = false }: ConsultasTabProps) {
  const { token, user } = useAuth()
  const [consultas, setConsultas] = useState<Consulta[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [filters, setFilters] = useState({
    status: '',
    data: '',
    medico_id: '',
    origem: 'todos', // portal, municipal, todos
  })
  const [medicos, setMedicos] = useState<any[]>([])
  const [sortBy, setSortBy] = useState<{ field: string; direction: 'asc' | 'desc' }>({
    field: 'data_consulta',
    direction: 'desc',
  })
  const [showModal, setShowModal] = useState(false)
  const [showDetails, setShowDetails] = useState(false)
  const [showAnamnese, setShowAnamnese] = useState(false)
  const [showSolicitarExame, setShowSolicitarExame] = useState(false)
  const [showPrescricao, setShowPrescricao] = useState(false)
  const [exameConsulta, setExameConsulta] = useState<Consulta | null>(null)
  const [editingConsulta, setEditingConsulta] = useState<Consulta | null>(null)
  const [viewingConsulta, setViewingConsulta] = useState<Consulta | null>(null)
  const [anamneseConsulta, setAnamneseConsulta] = useState<Consulta | null>(null)
  const [prescricaoConsulta, setPrescricaoConsulta] = useState<Consulta | null>(null)
  const [deleteConfirm, setDeleteConfirm] = useState<{ isOpen: boolean; id: number | null }>({
    isOpen: false,
    id: null,
  })
  const [paginaAtual, setPaginaAtual] = useState(1)
  const itensPorPagina = 5
  const [documentosDropdown, setDocumentosDropdown] = useState<number | null>(null)
  const [menuDropdown, setMenuDropdown] = useState<number | null>(null)
  const [showAtestadoModal, setShowAtestadoModal] = useState(false)
  const [consultaAtestado, setConsultaAtestado] = useState<Consulta | null>(null)
  const [atestadoData, setAtestadoData] = useState({
    tipo_atestado: 'saude',
    dias_afastamento: '',
    cid: '',
    observacoes: '',
  })
  const [showTransferirVaga, setShowTransferirVaga] = useState(false)
  const [consultaTransferir, setConsultaTransferir] = useState<Consulta | null>(null)
  const [showVideoconferencia, setShowVideoconferencia] = useState(false)
  const [videoconferenciaData, setVideoconferenciaData] = useState<{ salaId: string; nomeUsuario: string; consultaId: number } | null>(null)
  const [useDaily, setUseDaily] = useState(true) // Usar sistema de videoconferência por padrão
  const [showVideoconferenciaPropria, setShowVideoconferenciaPropria] = useState(false)
  const [consultaVideoconferencia, setConsultaVideoconferencia] = useState<Consulta | null>(null)
  const [abaAtiva, setAbaAtiva] = useState<'todas' | 'agendadas' | 'confirmadas' | 'realizadas' | 'canceladas' | 'campanha'>('confirmadas')
  const [smsConfirmDialog, setSmsConfirmDialog] = useState<{
    isOpen: boolean
    consultaId: number | null
    newStatus: string | null
    pacienteNome?: string
    pacienteTelefone?: string
  }>({
    isOpen: false,
    consultaId: null,
    newStatus: null,
  })
  const [showVerResultado, setShowVerResultado] = useState(false)
  const [solicitacaoResultado, setSolicitacaoResultado] = useState<any>(null)
  const [solicitacaoResultadoAtualizada, setSolicitacaoResultadoAtualizada] = useState<any>(null)
  const [loadingResultado, setLoadingResultado] = useState(false)
  const [consultasComResultados, setConsultasComResultados] = useState<Set<number>>(new Set())
  const [showListaExames, setShowListaExames] = useState(false)
  const [examesComResultado, setExamesComResultado] = useState<any[]>([])
  const [consultaSelecionada, setConsultaSelecionada] = useState<Consulta | null>(null)
  const [statsExpanded, setStatsExpanded] = useState(false)
  const [showGerarRupeModal, setShowGerarRupeModal] = useState(false)
  const [consultaGerarRupe, setConsultaGerarRupe] = useState<Consulta | null>(null)
  const [rupeData, setRupeData] = useState({
    valor: '',
    codigo_imposto: 'O01',
    observacao: '',
    enviar_sms: false,
  })
  const [hospitalCobraConsulta, setHospitalCobraConsulta] = useState<Map<number, boolean>>(new Map())
  const [consultasSelecionadas, setConsultasSelecionadas] = useState<Set<number>>(new Set())
  const [showTransferirMassa, setShowTransferirMassa] = useState(false)

  // Buscar dados atualizados do exame selecionado
  useEffect(() => {
    const buscarResultadoAtualizado = async () => {
      if (!solicitacaoResultado?.id || !token) return
      
      setLoadingResultado(true)
      try {
        const apiUrl = API_URL || 'http://localhost:8001/api'
        
        let response = await fetch(`${apiUrl}/laboratorio/${solicitacaoResultado.id}`, {
          headers: { Authorization: `Bearer ${token}` },
        })
        
        if (response.status === 403) {
          response = await fetch(`${apiUrl}/admin/laboratorio/${solicitacaoResultado.id}`, {
            headers: { Authorization: `Bearer ${token}` },
          })
        }
        
        if (response.ok) {
          const data = await response.json()
          setSolicitacaoResultadoAtualizada(data.data || data)
        }
      } catch (error) {
        console.error('Erro ao buscar resultado atualizado:', error)
      } finally {
        setLoadingResultado(false)
      }
    }
    
    buscarResultadoAtualizado()
  }, [solicitacaoResultado?.id, token])

  useEffect(() => {
    const fetchMedicos = async () => {
      try {
        const response = await fetch(`${API_URL}/medicos`, {
          headers: { Authorization: `Bearer ${token}` },
        })
        if (response.ok) {
          const data = await response.json()
          // Backend retorna array direto ou dentro de data
          const medicosList = Array.isArray(data) ? data : (data.data || [])
          setMedicos(medicosList)
          if (medicosList.length === 0) {
            console.warn('Nenhum médico encontrado no banco de dados')
          }
        } else {
          const errorText = await response.text()
          console.error('Erro ao buscar médicos:', response.status, errorText)
          toast.error('Erro ao carregar lista de médicos')
        }
      } catch (error: any) {
        console.error('Erro ao buscar médicos:', error)
        // Verificar se é erro de certificado SSL
        if (error.message?.includes('CERT') || error.message?.includes('certificate') || error.name === 'TypeError' && error.message?.includes('Failed to fetch')) {
          toast.error('Erro de certificado SSL. Por favor, aceite o certificado no navegador (clique em "Avançado" → "Continuar") e recarregue a página.')
        } else {
          toast.error('Erro ao carregar lista de médicos')
        }
      }
    }
    if (token) {
      fetchMedicos()
    }
  }, [token])

  const fetchConsultas = useCallback(async () => {
    try {
      setLoading(true)
      const params = new URLSearchParams()
      if (searchTerm) params.append('search', searchTerm)
      if (filters.status) params.append('status', filters.status)
      if (filters.data) params.append('data', filters.data)
      if (filters.medico_id) params.append('medico_id', filters.medico_id)
      if (filters.origem && filters.origem !== 'todos') params.append('origem', filters.origem)
      // Se for banco de urgência, filtrar apenas consultas de urgência
      if (tipoUrgencia) {
        params.append('tipo_consulta', 'urgencia')
      } else {
        // No módulo de consultas normal, excluir consultas de urgência
        // (elas devem aparecer apenas no Banco de Urgência)
        params.append('excluir_tipo', 'urgencia')
      }
      
      // Se a aba ativa for "campanha", buscar apenas consultas de campanha
      if (abaAtiva === 'campanha') {
        params.append('apenas_campanhas', 'true')
      }
      // Solicitar um número grande de itens para fazer paginação no frontend
      params.append('per_page', '1000')

      const url = `${API_URL}/consultas${params.toString() ? '?' + params.toString() : ''}`
      const response = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` },
      })

      // Se não autorizado (401), limpar dados e retornar
      if (response.status === 401) {
        setConsultas([])
        setLoading(false)
        return
      }

      if (response.ok) {
        const data = await response.json()
        const consultasData = data.data || data || []
        // Normalizar campos snake_case para camelCase
        const normalizedConsultas = consultasData.map((consulta: any) => {
          if (consulta.hospital_destino && !consulta.hospitalDestino) {
            consulta.hospitalDestino = consulta.hospital_destino
          }
          // Garantir que hospital_id e hospital_destino_id sejam números
          if (consulta.hospital_id && typeof consulta.hospital_id === 'string') {
            consulta.hospital_id = parseInt(consulta.hospital_id)
          }
          if (consulta.hospital_destino_id && typeof consulta.hospital_destino_id === 'string') {
            consulta.hospital_destino_id = parseInt(consulta.hospital_destino_id)
          }
          // Normalizar campos de RUPE - garantir valores booleanos corretos
          consulta.rupe_gerado = consulta.rupe_gerado === true || consulta.rupe_gerado === 1 || consulta.rupe_gerado === '1';
          consulta.rupe_pago = consulta.rupe_pago === true || consulta.rupe_pago === 1 || consulta.rupe_pago === '1';
          // Manter outros campos como estão
          consulta.numero_rupe = consulta.numero_rupe || null;
          consulta.numero_dc = consulta.numero_dc || null;
          consulta.valor_rupe = consulta.valor_rupe || null;
          consulta.estado_rupe = consulta.estado_rupe || null;
          consulta.estado_rupe_descricao = consulta.estado_rupe_descricao || null;
          return consulta
        })
        setConsultas(normalizedConsultas)
      } else if (response.status === 403) {
        toast.error('Acesso negado. Você não tem permissão para ver consultas.')
      } else if (response.status === 422) {
        const errorData = await response.json().catch(() => ({}))
        const errorMessage = errorData.errors 
          ? Object.values(errorData.errors).flat().join(', ')
          : 'Erro de validação ao carregar consultas'
        toast.error(errorMessage)
      } else {
        toast.error('Erro ao carregar consultas')
      }
    } catch (error: any) {
      console.error('Erro ao buscar consultas:', error)
      // Verificar se é erro de certificado SSL
      if (error.message?.includes('CERT') || error.message?.includes('certificate') || (error.name === 'TypeError' && error.message?.includes('Failed to fetch'))) {
        toast.error('Erro de certificado SSL. Por favor, aceite o certificado no navegador (clique em "Avançado" → "Continuar") e recarregue a página.')
      } else {
        toast.error('Erro ao carregar consultas')
      }
    } finally {
      setLoading(false)
    }
  }, [token, searchTerm, filters, abaAtiva])

  useEffect(() => {
    fetchConsultas()
    setPaginaAtual(1) // Resetar para primeira página ao mudar filtros
  }, [fetchConsultas])

  // Buscar configurações de cobrança quando consultas mudarem
  useEffect(() => {
    if (!token || consultas.length === 0) return

    const buscarConfiguracoes = async () => {
      // Coletar hospitais únicos das consultas
      const hospitaisUnicos = new Set<number>()
      consultas.forEach((consulta: any) => {
        if (consulta.hospital_id) hospitaisUnicos.add(consulta.hospital_id)
        if (consulta.hospital_destino_id) hospitaisUnicos.add(consulta.hospital_destino_id)
      })

      // Buscar configurações usando função de atualização para evitar loop
      setHospitalCobraConsulta((configuracoesAtuais) => {
        const hospitaisParaBuscar = Array.from(hospitaisUnicos).filter(id => !configuracoesAtuais.has(id))
        
        if (hospitaisParaBuscar.length > 0) {
          // Buscar configurações em paralelo
          Promise.all(
            hospitaisParaBuscar.map(async (hospitalId) => {
              try {
                // Usar a rota autenticada (dentro do middleware auth:sanctum)
                const configResponse = await fetch(
                  `${API_URL}/configuracoes-sistema/hospital_cobra_consulta?hospital_id=${hospitalId}`,
                  { headers: { Authorization: `Bearer ${token}` } }
                )
                if (configResponse.ok) {
                  const configData = await configResponse.json()
                  const valor = configData.valor
                  const hospitalCobra = valor === true || valor === 'true' || valor === '1' || valor === 1 || valor === 'True'
                  return { hospitalId, hospitalCobra }
                } else {
                  return { hospitalId, hospitalCobra: false }
                }
              } catch (error) {
                console.error(`Erro ao buscar configuração de cobrança para hospital ${hospitalId}:`, error)
                return { hospitalId, hospitalCobra: false }
              }
            })
          ).then((resultados) => {
            setHospitalCobraConsulta((atual) => {
              const atualizado = new Map(atual)
              resultados.forEach(({ hospitalId, hospitalCobra }) => {
                atualizado.set(hospitalId, hospitalCobra)
              })
              return atualizado
            })
          })
        }
        
        return configuracoesAtuais
      })
    }

    buscarConfiguracoes()
  }, [consultas, token]) // Dependências: consultas e token

  // Verificar quais consultas têm exames com resultados
  // Usar debounce para evitar múltiplas requisições simultâneas
  useEffect(() => {
    if (!token || consultas.length === 0) return
    
    // Aguardar 500ms antes de fazer as requisições (debounce)
    const timeoutId = setTimeout(async () => {
      const consultasComResultado = new Set<number>()
      
      // Processar consultas em batch com delay entre requisições para evitar rate limiting
      // Limitar a 50 consultas por vez para evitar sobrecarga
      const maxConsultas = Math.min(consultas.length, 50)
      
      for (let i = 0; i < maxConsultas; i++) {
        const consulta = consultas[i]
        
        // Adicionar delay entre requisições (500ms) para evitar 429 (Too Many Requests)
        // Com 500ms de delay, podemos fazer até 120 requisições por minuto (dentro do limite de 200r/m)
        if (i > 0) {
          await new Promise(resolve => setTimeout(resolve, 500))
        }
        
        try {
          const apiUrl = API_URL || 'http://localhost:8001/api'
          const response = await fetch(`${apiUrl}/laboratorio?consulta_id=${consulta.id}`, {
            headers: { Authorization: `Bearer ${token}` },
          })
          
          if (response.ok) {
            const data = await response.json()
            const solicitacoes = data.data || data.solicitacoes || []
            
            // Verificar se há pelo menos um exame com resultado
            const temResultado = solicitacoes.some((s: any) => 
              (s.resultado || s.arquivo_resultado) && s.consulta_id === consulta.id
            )
            
            if (temResultado) {
              consultasComResultado.add(consulta.id)
            }
          } else if (response.status === 429) {
            // Se receber 429 (Too Many Requests), parar e aguardar mais tempo
            console.warn('Rate limiting detectado, aguardando antes de continuar...')
            // Aguardar 5 segundos antes de continuar
            await new Promise(resolve => setTimeout(resolve, 5000))
            // Continuar na próxima iteração
            continue
          }
        } catch (error) {
          // Ignorar erros silenciosamente
        }
      }
      
      // Se houver mais consultas além do limite, processar em lotes subsequentes
      if (consultas.length > maxConsultas) {
        console.log(`Processadas ${maxConsultas} de ${consultas.length} consultas. Restantes serão processadas em lotes subsequentes.`)
      }
      
      setConsultasComResultados(consultasComResultado)
    }, 500)
    
    // Limpar timeout se o componente for desmontado ou as dependências mudarem
    return () => clearTimeout(timeoutId)
  }, [consultas, token])

  const handleVerResultado = async (consulta: Consulta) => {
    try {
      const apiUrl = API_URL || 'http://localhost:8001/api'
      const response = await fetch(`${apiUrl}/laboratorio?consulta_id=${consulta.id}`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      
      if (response.ok) {
        const data = await response.json()
        const solicitacoes = data.data || data.solicitacoes || []
        
        // Filtrar todos os exames com resultado
        const examesComResultado = solicitacoes.filter((s: any) => 
          (s.resultado || s.arquivo_resultado) && s.consulta_id === consulta.id
        )
        
        if (examesComResultado.length === 0) {
          toast.error('Nenhum resultado disponível para esta consulta.')
        } else {
          // Sempre mostrar todos os exames na mesma modal
          setExamesComResultado(examesComResultado)
          setConsultaSelecionada(consulta)
          setSolicitacaoResultado(examesComResultado[0]) // Primeiro como padrão
          setShowVerResultado(true)
        }
      } else {
        toast.error('Erro ao buscar resultados.')
      }
    } catch (error) {
      console.error('Erro ao buscar resultado:', error)
      toast.error('Erro ao buscar resultado do exame.')
    }
  }

  // Fechar dropdown ao clicar fora
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as HTMLElement
      if (!target.closest('.relative')) {
        setDocumentosDropdown(null)
        setMenuDropdown(null)
      }
    }
    
    if (documentosDropdown !== null || menuDropdown !== null) {
      document.addEventListener('mousedown', handleClickOutside)
      return () => document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [documentosDropdown, menuDropdown])

  const handleDelete = async () => {
    if (!deleteConfirm.id) return

    try {
      const response = await fetch(`${API_URL}/consultas/${deleteConfirm.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      })

      if (response.ok) {
        toast.success('Consulta excluída com sucesso!')
        fetchConsultas()
      } else {
        toast.error('Erro ao excluir consulta')
      }
    } catch (error) {
      toast.error('Erro ao excluir consulta')
    } finally {
      setDeleteConfirm({ isOpen: false, id: null })
    }
  }


  const handleStatusChange = async (consultaId: number, newStatus: string, enviarSms: boolean = false) => {
    try {
      const response = await fetch(`${API_URL}/consultas/${consultaId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ 
          status: newStatus,
          enviar_sms: enviarSms 
        }),
      })

      if (response.ok) {
        toast.success('Status atualizado com sucesso!')
        if (enviarSms) {
          toast.success('SMS enviado com sucesso!')
        }
        fetchConsultas()
      } else {
        const errorData = await response.json().catch(() => ({}))
        
        // Exibir mensagem de erro mais detalhada
        if (errorData.errors) {
          // Priorizar erros específicos
          if (errorData.errors.paga && Array.isArray(errorData.errors.paga) && errorData.errors.paga.length > 0) {
            toast.error(errorData.errors.paga[0])
          } else if (errorData.errors.status && Array.isArray(errorData.errors.status) && errorData.errors.status.length > 0) {
            toast.error(errorData.errors.status[0])
          } else {
            const firstError = Object.values(errorData.errors)[0]
            if (Array.isArray(firstError) && firstError.length > 0) {
              toast.error(firstError[0])
            } else {
              toast.error(errorData.message || 'Erro ao atualizar status')
            }
          }
        } else {
          toast.error(errorData.message || 'Erro ao atualizar status')
        }
      }
    } catch (error) {
      toast.error('Erro ao atualizar status')
    }
  }

  const handleStatusChangeClick = (consulta: Consulta, newStatus: string) => {
    // Verificar se deve mostrar modal de SMS (apenas para confirmar ou cancelar)
    if ((newStatus === 'confirmada' || newStatus === 'cancelada') && consulta.paciente?.telefone) {
      setSmsConfirmDialog({
        isOpen: true,
        consultaId: consulta.id,
        newStatus: newStatus,
        pacienteNome: consulta.paciente?.nome,
        pacienteTelefone: consulta.paciente?.telefone,
      })
    } else {
      // Se não tem telefone ou não é confirmação/cancelamento, atualizar direto sem SMS
      handleStatusChange(consulta.id, newStatus, false)
    }
  }

  const handleIniciarConsultaOnline = async (consultaId: number) => {
    try {
      const response = await fetch(`${API_URL}/consultas/${consultaId}/iniciar-online`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
      })

      if (response.ok) {
        const data = await response.json()
        toast.success('Consulta online iniciada!')
        fetchConsultas()
        
        // Abrir modal de videoconferência
        const consultaAtualizada = consultas.find(c => c.id === consultaId) || data.consulta
        setVideoconferenciaData({
          salaId: data.sala_id || '',
          nomeUsuario: consultaAtualizada?.medico?.nome || 'Médico',
          consultaId: consultaId
        })
        setShowVideoconferencia(true)
      } else {
        const errorData = await response.json()
        toast.error(errorData.message || 'Erro ao iniciar consulta online')
      }
    } catch (error) {
      toast.error('Erro ao iniciar consulta online')
    }
  }

  const handleGerarRupe = async () => {
    if (!consultaGerarRupe) return

    // Validar e converter valor
    const valorNumerico = parseFloat(rupeData.valor)
    if (!rupeData.valor || isNaN(valorNumerico) || valorNumerico <= 0) {
      toast.error('Por favor, informe um valor válido maior que zero para a consulta')
      return
    }

    try {
      const response = await fetch(`${API_URL}/consultas/${consultaGerarRupe.id}/gerar-rupe`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          valor: valorNumerico,
          codigo_imposto: rupeData.codigo_imposto || 'O01',
          observacao: rupeData.observacao || `Pagamento de consulta médica - ${consultaGerarRupe.tipo_consulta || 'Consulta'}`,
          enviar_sms: rupeData.enviar_sms || false,
        }),
      })

      if (response.ok) {
        const data = await response.json()
        toast.success('RUPE gerado com sucesso!')
        if (rupeData.enviar_sms) {
          toast.success('SMS enviado ao paciente com os dados do RUPE')
        }
        setShowGerarRupeModal(false)
        setConsultaGerarRupe(null)
        setRupeData({
          valor: '',
          codigo_imposto: 'O01',
          observacao: '',
          enviar_sms: false,
        })
        fetchConsultas()
      } else {
        const errorData = await response.json().catch(() => ({ message: 'Erro ao gerar RUPE' }))
        const errorMessage = errorData.message || errorData.error || 'Erro ao gerar RUPE'
        const errorDetails = errorData.errors ? Object.values(errorData.errors).flat().join(', ') : ''
        toast.error(errorDetails ? `${errorMessage}: ${errorDetails}` : errorMessage)
        console.error('Erro ao gerar RUPE:', errorData)
      }
    } catch (error) {
      console.error('Erro ao gerar RUPE:', error)
      toast.error('Erro ao gerar RUPE')
    }
  }

  const handleSort = (field: string) => {
    setSortBy({
      field,
      direction: sortBy.field === field && sortBy.direction === 'asc' ? 'desc' : 'asc',
    })
  }

  // Funções para gerenciar seleção de consultas
  const toggleSelecionarConsulta = (consultaId: number) => {
    const novasSelecionadas = new Set(consultasSelecionadas)
    if (novasSelecionadas.has(consultaId)) {
      novasSelecionadas.delete(consultaId)
    } else {
      novasSelecionadas.add(consultaId)
    }
    setConsultasSelecionadas(novasSelecionadas)
  }

  const selecionarTodas = () => {
    const consultasDisponiveis = sortedConsultas
      .filter((c) => c.status === 'agendada' || c.status === 'confirmada')
      .map((c) => c.id)
    setConsultasSelecionadas(new Set(consultasDisponiveis))
  }

  const deselecionarTodas = () => {
    setConsultasSelecionadas(new Set())
  }

  const todasSelecionadas = () => {
    const consultasDisponiveis = sortedConsultas
      .filter((c) => c.status === 'agendada' || c.status === 'confirmada')
    return consultasDisponiveis.length > 0 && 
           consultasDisponiveis.every((c) => consultasSelecionadas.has(c.id))
  }

  const handleTransferirMassa = () => {
    const consultasParaTransferir = sortedConsultas.filter((c) => 
      consultasSelecionadas.has(c.id) && 
      (c.status === 'agendada' || c.status === 'confirmada')
    )
    
    if (consultasParaTransferir.length === 0) {
      toast.error('Por favor, selecione pelo menos uma consulta agendada ou confirmada')
      return
    }

    // Validar que todas as consultas são da mesma especialidade
    const especialidades = consultasParaTransferir
      .map((c) => c.medico?.especialidade)
      .filter((esp) => esp)
      .filter((value, index, self) => self.indexOf(value) === index)

    if (especialidades.length > 1) {
      toast.error(
        `Não é possível transferir consultas de especialidades diferentes. ` +
        `Especialidades encontradas: ${especialidades.join(', ')}. ` +
        `Por favor, selecione apenas consultas da mesma especialidade.`,
        { duration: 8000 }
      )
      return
    }

    if (especialidades.length === 0) {
      toast.warning(
        'Algumas consultas selecionadas não possuem especialidade associada. ' +
        'A transferência pode falhar. Verifique as consultas selecionadas.',
        { duration: 6000 }
      )
    }

    setShowTransferirMassa(true)
  }

  const handleTransferirMassaSuccess = () => {
    setConsultasSelecionadas(new Set())
    fetchConsultas()
  }

  // Filtrar consultas por aba
  const consultasFiltradasPorAba = consultas.filter((consulta) => {
    // Se a aba for "campanha"
    if (abaAtiva === 'campanha') {
      // Médicos só veem consultas confirmadas nas campanhas
      if (user?.role === 'medico') {
        return consulta.status === 'confirmada'
      }
      // Outros usuários veem todas as consultas de campanha
      return true
    }
    
    // Médicos só veem consultas confirmadas e realizadas (filtrado por aba)
    if (user?.role === 'medico') {
      if (abaAtiva === 'confirmadas') {
        return consulta.status === 'confirmada'
      }
      if (abaAtiva === 'realizadas') {
        return consulta.status === 'realizada'
      }
      // Por padrão, médicos veem confirmadas
      return consulta.status === 'confirmada'
    }
    
    if (abaAtiva === 'agendadas') {
      return consulta.status === 'agendada'
    }
    if (abaAtiva === 'confirmadas') {
      return consulta.status === 'confirmada'
    }
    if (abaAtiva === 'realizadas') {
      return consulta.status === 'realizada'
    }
    if (abaAtiva === 'canceladas') {
      return consulta.status === 'cancelada'
    }
    return true // 'todas' - mostra todas
  })

  const sortedConsultas = [...consultasFiltradasPorAba].sort((a, b) => {
    let aValue: any = a[sortBy.field as keyof Consulta]
    let bValue: any = b[sortBy.field as keyof Consulta]

    if (sortBy.field === 'data_consulta') {
      aValue = new Date(aValue).getTime()
      bValue = new Date(bValue).getTime()
    } else if (sortBy.field === 'tipo_consulta' || sortBy.field === 'status') {
      aValue = aValue?.toLowerCase() || ''
      bValue = bValue?.toLowerCase() || ''
    } else if (sortBy.field === 'paciente') {
      aValue = a.paciente?.nome?.toLowerCase() || ''
      bValue = b.paciente?.nome?.toLowerCase() || ''
    } else if (sortBy.field === 'medico') {
      aValue = a.medico?.nome?.toLowerCase() || ''
      bValue = b.medico?.nome?.toLowerCase() || ''
    }

    if (aValue === null || aValue === undefined) return 1
    if (bValue === null || bValue === undefined) return -1

    if (aValue < bValue) return sortBy.direction === 'asc' ? -1 : 1
    if (aValue > bValue) return sortBy.direction === 'asc' ? 1 : -1
    return 0
  })

  const SortIcon = ({ field }: { field: string }) => {
    if (sortBy.field !== field) return null
    return sortBy.direction === 'asc' ? (
      <ChevronUp className="w-4 h-4" />
    ) : (
      <ChevronDown className="w-4 h-4" />
    )
  }

  const stats = {
    total: consultas.length,
    agendadas: consultas.filter(c => c.status === 'agendada').length,
    confirmadas: consultas.filter(c => c.status === 'confirmada').length,
    realizadas: consultas.filter(c => c.status === 'realizada').length,
  }

  const getStatusBadge = (status: string) => {
    const statusConfig = {
      agendada: { icon: Clock, color: 'text-yellow-700', bgColor: 'bg-yellow-50', borderColor: 'border-yellow-200', label: 'Agendada' },
      confirmada: { icon: CheckCircle, color: 'text-blue-700', bgColor: 'bg-blue-50', borderColor: 'border-blue-200', label: 'Confirmada' },
      realizada: { icon: ClipboardList, color: 'text-green-700', bgColor: 'bg-green-50', borderColor: 'border-green-200', label: 'Realizada' },
      cancelada: { icon: XCircle, color: 'text-red-700', bgColor: 'bg-red-50', borderColor: 'border-red-200', label: 'Cancelada' },
    }
    
    const config = statusConfig[status as keyof typeof statusConfig] || { 
      icon: AlertTriangle, 
      color: 'text-gray-700', 
      bgColor: 'bg-gray-50', 
      borderColor: 'border-gray-200',
      label: status 
    }
    
    const Icon = config.icon

    return (
      <span 
        className={`inline-flex items-center gap-0.5 px-1 py-0.5 rounded border ${config.bgColor} ${config.color} ${config.borderColor} text-[9px] font-medium whitespace-nowrap`}
      >
        <Icon className="w-2.5 h-2.5 flex-shrink-0" />
        <span className="whitespace-nowrap">{config.label}</span>
      </span>
    )
  }

  const exportarParaCSV = async () => {
    try {
      // Preparar dados para exportação
      const dadosExportacao = sortedConsultas.map((consulta) => ({
        'Data': formatDate(consulta.data_consulta, 'dd/MM/yyyy'),
        'Hora': consulta.hora_consulta || '-',
        'Paciente': consulta.paciente?.nome || '-',
        'NIF': consulta.paciente?.nif || '-',
        'Médico': consulta.medico?.nome || '-',
        'Status': consulta.status === 'agendada' ? 'Agendada' : 
                 consulta.status === 'confirmada' ? 'Confirmada' : 
                 consulta.status === 'realizada' ? 'Realizada' : 
                 consulta.status === 'cancelada' ? 'Cancelada' : consulta.status,
        'Tipo Consulta': consulta.tipo_consulta || '-',
        'Hospital': consulta.hospital?.nome || consulta.hospitalDestino?.nome || '-',
        'Sala': consulta.sala?.numero || consulta.sala?.nome || '-',
        'Observações': consulta.observacoes || '-',
      }))

      // Gerar nome do arquivo
      const nomeAba = abaAtiva === 'todas' ? 'Todas' :
                     abaAtiva === 'agendadas' ? 'Agendadas' :
                     abaAtiva === 'confirmadas' ? 'Confirmadas' :
                     abaAtiva === 'realizadas' ? 'Realizadas' :
                     abaAtiva === 'canceladas' ? 'Canceladas' :
                     abaAtiva === 'campanha' ? 'Campanha' : 'Consultas'
      const dataAtual = new Date().toISOString().split('T')[0]
      const nomeArquivo = `Consultas_${nomeAba}_${dataAtual}.csv`

      // Usar utilitário de exportação CSV
      const { exportToCSV } = await import('@/utils/csv')
      await exportToCSV(dadosExportacao, nomeArquivo, {
        title: `Relatório de Consultas - ${nomeAba}`,
        dateRange: `Gerado em ${formatDate(new Date().toISOString(), 'dd/MM/yyyy HH:mm')}`
      })
      
      toast.success(`Exportação realizada com sucesso! ${sortedConsultas.length} consulta(s) exportada(s).`)
    } catch (error) {
      console.error('Erro ao exportar para CSV:', error)
      toast.error('Erro ao exportar para CSV')
    }
  }

  const gerarPDFListagemPacientes = async () => {
    try {
      if (!token) {
        toast.error('Token de autenticação não encontrado')
        return
      }

      const apiUrl = API_URL || 'http://localhost:8001/api'
      const params = new URLSearchParams()
      
      // Aplicar filtros atuais
      if (filters.data) {
        const [inicio, fim] = filters.data.split(' - ')
        if (inicio) params.append('data_inicio', inicio)
        if (fim) params.append('data_fim', fim)
      }
      
      if (abaAtiva !== 'todas') {
        params.append('status', abaAtiva === 'agendadas' ? 'agendada' :
                                  abaAtiva === 'confirmadas' ? 'confirmada' :
                                  abaAtiva === 'realizadas' ? 'realizada' :
                                  abaAtiva === 'canceladas' ? 'cancelada' : '')
      }
      
      if (filters.medico_id) {
        const medico = medicos.find(m => m.id === parseInt(filters.medico_id))
        if (medico?.especialidade) {
          params.append('especialidade', medico.especialidade)
        }
      }

      const url = `${apiUrl}/consultas/listagem-pacientes/pdf?${params.toString()}`
      
      const response = await fetch(url, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      })
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ message: 'Erro ao gerar PDF' }))
        throw new Error(errorData.message || 'Erro ao gerar PDF')
      }
      
      const blob = await response.blob()
      const pdfUrl = window.URL.createObjectURL(blob)
      window.open(pdfUrl, '_blank')
      setTimeout(() => window.URL.revokeObjectURL(pdfUrl), 1000)
      
      toast.success('PDF gerado com sucesso!')
    } catch (error: any) {
      console.error('Erro ao gerar PDF:', error)
      toast.error(error.message || 'Erro ao gerar PDF')
    }
  }

  return (
    <div className="space-y-4">

      {/* Stats Cards - Collapsible */}
      <div className="bg-white border-2 border-gray-200 rounded-xl shadow-sm overflow-hidden">
        <button
          onClick={() => setStatsExpanded(!statsExpanded)}
          className="w-full px-4 py-3 flex items-center justify-between hover:bg-gray-50 transition-colors"
        >
          <div className="flex items-center gap-2">
            <ClipboardList className="w-5 h-5 text-gray-600" />
            <span className="text-sm font-semibold text-gray-900">Estatísticas</span>
          </div>
          {statsExpanded ? (
            <ChevronUp className="w-5 h-5 text-gray-600" />
          ) : (
            <ChevronDown className="w-5 h-5 text-gray-600" />
          )}
        </button>
        {statsExpanded && (
          <div className="px-4 pb-4">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 lg:gap-4">
              <div className="bg-white border-2 border-gray-200 rounded-xl p-4 shadow-sm hover:shadow-md transition-shadow">
                <div className="text-xs font-medium text-gray-500 mb-1.5 uppercase tracking-wide">Total</div>
                <div className="text-2xl font-bold text-gray-900">{stats.total}</div>
              </div>
              <div className="bg-gradient-to-br from-yellow-50 to-yellow-100 border-2 border-yellow-200 rounded-xl p-4 shadow-sm hover:shadow-md transition-shadow">
                <div className="text-xs font-medium text-yellow-700 mb-1.5 uppercase tracking-wide">Agendadas</div>
                <div className="text-2xl font-bold text-yellow-900">{stats.agendadas}</div>
              </div>
              <div className="bg-gradient-to-br from-blue-50 to-blue-100 border-2 border-blue-200 rounded-xl p-4 shadow-sm hover:shadow-md transition-shadow">
                <div className="text-xs font-medium text-blue-700 mb-1.5 uppercase tracking-wide">Confirmadas</div>
                <div className="text-2xl font-bold text-blue-900">{stats.confirmadas}</div>
              </div>
              <div className="bg-gradient-to-br from-green-50 to-green-100 border-2 border-green-200 rounded-xl p-4 shadow-sm hover:shadow-md transition-shadow">
                <div className="text-xs font-medium text-green-700 mb-1.5 uppercase tracking-wide">Realizadas</div>
                <div className="text-2xl font-bold text-green-900">{stats.realizadas}</div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Botões de Ação - Após Estatísticas */}
      <div className="bg-white border-2 border-gray-200 rounded-xl shadow-sm p-4">
        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={exportarParaCSV}
            disabled={sortedConsultas.length === 0}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-2 whitespace-nowrap ${
              sortedConsultas.length === 0
                ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                : 'bg-green-600 text-white hover:bg-green-700'
            }`}
            title={`Exportar ${sortedConsultas.length} consulta(s) para CSV`}
          >
            <Download className="w-4 h-4 flex-shrink-0" />
            <span className="hidden sm:inline">Exportar CSV</span>
            <span className="sm:hidden">CSV</span>
          </button>
          <button
            onClick={gerarPDFListagemPacientes}
            disabled={sortedConsultas.length === 0}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-2 whitespace-nowrap ${
              sortedConsultas.length === 0
                ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                : 'bg-red-600 text-white hover:bg-red-700'
            }`}
            title="Gerar PDF de listagem de pacientes com consultas"
          >
            <FileText className="w-4 h-4 flex-shrink-0" />
            <span className="hidden sm:inline">PDF Pacientes</span>
            <span className="sm:hidden">PDF</span>
          </button>
          {consultasSelecionadas.size > 0 && (
            <>
              <div className="h-6 w-px bg-gray-300"></div>
              <button
                onClick={handleTransferirMassa}
                className="px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-2 bg-blue-600 text-white hover:bg-blue-700 whitespace-nowrap"
                title={`Transferir ${consultasSelecionadas.size} consulta(s) em massa`}
              >
                <ArrowRightLeft className="w-4 h-4 flex-shrink-0" />
                <span className="hidden md:inline">Transferir {consultasSelecionadas.size} Consulta(s)</span>
                <span className="md:hidden">Transferir ({consultasSelecionadas.size})</span>
              </button>
              <button
                onClick={deselecionarTodas}
                className="px-3 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-2 bg-gray-100 text-gray-700 hover:bg-gray-200 whitespace-nowrap"
                title="Deselecionar todas"
              >
                <X className="w-4 h-4 flex-shrink-0" />
                <span className="hidden sm:inline">Limpar Seleção</span>
                <span className="sm:hidden">Limpar</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Abas de Filtro - Médicos veem apenas Confirmadas e Realizadas */}
      {/* Abas de Status */}
      <div className="bg-white rounded-lg shadow mb-6">
        <div className="border-b border-gray-200">
          <nav className="flex -mb-px items-center gap-3 px-3 md:px-4 py-2 overflow-x-auto">
            <div className="flex">
            {user?.role === 'medico' ? (
              <>
                <button
                  onClick={() => {
                    setAbaAtiva('confirmadas')
                    setPaginaAtual(1)
                  }}
                  className={`px-6 py-4 text-sm font-medium border-b-2 transition-colors ${
                    abaAtiva === 'confirmadas'
                      ? 'border-green-500 text-green-600'
                      : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4" />
                    Confirmadas
                  </div>
                </button>
                <button
                  onClick={() => {
                    setAbaAtiva('realizadas')
                    setPaginaAtual(1)
                  }}
                  className={`px-6 py-4 text-sm font-medium border-b-2 transition-colors ${
                    abaAtiva === 'realizadas'
                      ? 'border-blue-500 text-blue-600'
                      : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4" />
                    Realizadas
                  </div>
                </button>
              </>
            ) : (
              <>
                <button
                  onClick={() => {
                    setAbaAtiva('confirmadas')
                    setPaginaAtual(1)
                  }}
                  className={`px-6 py-4 text-sm font-medium border-b-2 transition-colors ${
                    abaAtiva === 'confirmadas'
                      ? 'border-green-500 text-green-600'
                      : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4" />
                    Confirmadas
                  </div>
                </button>
                <button
                  onClick={() => {
                    setAbaAtiva('todas')
                    setPaginaAtual(1)
                  }}
                  className={`px-6 py-4 text-sm font-medium border-b-2 transition-colors ${
                    abaAtiva === 'todas'
                      ? 'border-gray-500 text-gray-700'
                      : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <Calendar className="w-4 h-4" />
                    Todas
                  </div>
                </button>
                <button
                  onClick={() => {
                    setAbaAtiva('agendadas')
                    setPaginaAtual(1)
                  }}
                  className={`px-6 py-4 text-sm font-medium border-b-2 transition-colors ${
                    abaAtiva === 'agendadas'
                      ? 'border-yellow-500 text-yellow-600'
                      : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4" />
                    Agendadas
                  </div>
                </button>
                <button
                  onClick={() => {
                    setAbaAtiva('realizadas')
                    setPaginaAtual(1)
                  }}
                  className={`px-6 py-4 text-sm font-medium border-b-2 transition-colors ${
                    abaAtiva === 'realizadas'
                      ? 'border-blue-500 text-blue-600'
                      : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4" />
                    Realizadas
                  </div>
                </button>
                <button
                  onClick={() => {
                    setAbaAtiva('canceladas')
                    setPaginaAtual(1)
                  }}
                  className={`px-6 py-4 text-sm font-medium border-b-2 transition-colors ${
                    abaAtiva === 'canceladas'
                      ? 'border-red-500 text-red-600'
                      : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <XCircle className="w-4 h-4" />
                    Canceladas
                  </div>
                </button>
                <button
                  onClick={() => {
                    setAbaAtiva('campanha')
                    setPaginaAtual(1)
                  }}
                  className={`px-6 py-4 text-sm font-medium border-b-2 transition-colors ${
                    abaAtiva === 'campanha'
                      ? 'border-purple-500 text-purple-600'
                      : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <Target className="w-4 h-4" />
                    Campanha
                  </div>
                </button>
              </>
            )}
            </div>
          </nav>
        </div>
      </div>

      {/* Toolbar */}
      <div className="bg-white rounded-lg border-2 border-gray-200 p-2.5 shadow-sm">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-2">
          {/* Campo de Busca - Reduzido para dar mais espaço aos filtros */}
          <div className="lg:col-span-3">
          <div className="relative">
              <Search className="absolute left-2 top-1/2 transform -translate-y-1/2 text-gray-400 w-3 h-3" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Buscar..."
                className="w-full pl-8 pr-2.5 py-1.5 border border-gray-300 rounded-lg focus:ring-1 focus:ring-green-500 focus:border-green-500 outline-none text-sm"
            />
          </div>
        </div>
          
          {/* Filtros - Organizados em grid compacto com mais espaço */}
          <div className="lg:col-span-9 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-1.5">
          <Select
            value={filters.status}
            onChange={(e) => setFilters({ ...filters, status: e.target.value })}
              icon={<Filter className="w-3 h-3" />}
          >
            <option value="">Todos os status</option>
            <option value="agendada">Agendada</option>
            <option value="confirmada">Confirmada</option>
            <option value="realizada">Realizada</option>
            <option value="cancelada">Cancelada</option>
          </Select>
          <Select
            value={filters.medico_id}
            onChange={(e) => setFilters({ ...filters, medico_id: e.target.value })}
              icon={<Stethoscope className="w-3 h-3" />}
          >
            <option value="">Todos os médicos</option>
            {medicos.length > 0 ? (
              medicos.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.nome} {m.especialidade ? `- ${m.especialidade}` : ''}
                </option>
              ))
            ) : (
              <option value="" disabled>Nenhum médico cadastrado</option>
            )}
          </Select>
          <input
            type="date"
            value={filters.data}
            onChange={(e) => setFilters({ ...filters, data: e.target.value })}
              className="w-full px-2 py-1.5 border border-gray-300 rounded-lg focus:ring-1 focus:ring-green-500 focus:border-green-500 outline-none text-sm"
          />
          <Select
            value={filters.origem}
            onChange={(e) => setFilters({ ...filters, origem: e.target.value })}
              icon={<Globe className="w-3 h-3" />}
          >
            <option value="todos">Todas as origens</option>
            <option value="portal">Portal (Agendamento Online)</option>
            <option value="municipal">Municipal (Hospital Municipal)</option>
          </Select>
          {!tipoUrgencia && user && user.role !== 'medico' && (
            <button
              onClick={() => {
                setEditingConsulta(null)
                setShowModal(true)
              }}
              className="w-full px-2.5 py-1.5 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors text-sm font-medium flex items-center justify-center gap-1"
            >
              <Plus className="w-3 h-3" />
              Nova
            </button>
          )}
          </div>
        </div>
      </div>

      {/* Table List */}
      {loading ? (
        <div className="text-center py-8">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-2 border-green-600 border-t-transparent"></div>
          <p className="mt-2 text-sm text-gray-600">Carregando...</p>
        </div>
      ) : consultas.length === 0 ? (
        <div className="bg-gray-50 rounded-lg p-8 text-center border border-gray-200">
          <Calendar className="w-12 h-12 mx-auto mb-3 text-gray-400" />
          <p className="text-sm text-gray-600">
            {searchTerm || filters.status || filters.data || filters.medico_id || filters.origem !== 'todos'
              ? 'Nenhuma consulta encontrada'
              : 'Nenhuma consulta cadastrada'}
          </p>
        </div>
      ) : (
        <>
        {/* Desktop Table View - Oculto no mobile */}
        <div className="hidden lg:block bg-white rounded-lg border border-gray-200 overflow-x-auto">
            <div className="overflow-x-auto">
              <table className="w-full" style={{ tableLayout: 'auto' }}>
              <thead className="bg-gradient-to-r from-gray-50 to-gray-100 border-b-2 border-gray-200">
                <tr>
                  <th className="px-2 py-2 text-center text-xs font-semibold text-gray-700 uppercase tracking-wider" style={{ width: '3%' }}>
                    <input
                      type="checkbox"
                      checked={todasSelecionadas()}
                      onChange={(e) => e.target.checked ? selecionarTodas() : deselecionarTodas()}
                      className="w-4 h-4 text-blue-600 rounded focus:ring-blue-500"
                      title={todasSelecionadas() ? 'Deselecionar todas' : 'Selecionar todas'}
                    />
                  </th>
                  <th className="px-2 py-2 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider" style={{ width: '8%' }}>
                    <button
                      onClick={() => handleSort('data_consulta')}
                      className="flex items-center gap-1 hover:text-gray-900 transition-colors"
                    >
                      DATA
                      <SortIcon field="data_consulta" />
                    </button>
                  </th>
                  <th className="px-2 py-2 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider" style={{ width: '18%' }}>
                    <button
                      onClick={() => handleSort('paciente')}
                      className="flex items-center gap-1 hover:text-gray-900 transition-colors"
                    >
                      PACIENTE
                      <SortIcon field="paciente" />
                    </button>
                  </th>
                  <th className="px-2 py-2 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider" style={{ width: '18%' }}>
                    <button
                      onClick={() => handleSort('medico')}
                      className="flex items-center gap-1 hover:text-gray-900 transition-colors"
                    >
                      MÉDICO
                      <SortIcon field="medico" />
                    </button>
                  </th>
                  <th className="px-2 py-2 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
                    {user?.role === 'gestor' ? 'HOSPITAL DESTINO' : 'ORIGEM / HOSPITAL'}
                  </th>
                  <th className="px-2 py-2 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider" style={{ width: '20%' }}>
                    <button
                      onClick={() => handleSort('status')}
                      className="flex items-center gap-1 hover:text-gray-900 transition-colors"
                    >
                      STATUS
                      <SortIcon field="status" />
                    </button>
                  </th>
                  <th className="px-2 py-2 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider" style={{ width: '12%' }}>
                    RUPE
                  </th>
                  <th className="px-2 py-2 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider" style={{ width: '10%' }}>
                    ESTADO RUPE
                  </th>
                  {abaAtiva !== 'campanha' ? (
                    <th className="px-2 py-2 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider" style={{ width: '11%' }}>
                      AÇÕES
                    </th>
                  ) : (
                    <th className="px-2 py-2 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider" style={{ width: '11%' }}>
                      DETALHES
                    </th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
            {(() => {
              // Calcular paginação
              const totalPaginas = Math.ceil(sortedConsultas.length / itensPorPagina)
              const inicio = (paginaAtual - 1) * itensPorPagina
              const fim = inicio + itensPorPagina
              const consultasPaginaAtual = sortedConsultas.slice(inicio, fim)
              
              if (consultasPaginaAtual.length === 0) {
                const colSpan = abaAtiva === 'campanha' ? 9 : (user?.role === 'medico' ? 11 : 10)
                return (
                  <tr>
                    <td colSpan={colSpan} className="px-4 py-8 text-center text-gray-500">
                      <Target className="w-8 h-8 mx-auto mb-2 text-gray-400" />
                      <p className="text-sm font-medium text-gray-600">
                        {abaAtiva === 'campanha' 
                          ? 'Nenhuma consulta de campanha encontrada'
                          : 'Nenhuma consulta encontrada'}
                      </p>
                      {abaAtiva === 'campanha' && (
                        <p className="text-xs text-gray-500 mt-1">
                          As consultas de campanha aparecerão aqui quando forem criadas ou adicionadas a uma campanha
                        </p>
                      )}
                    </td>
                  </tr>
                )
              }
              
              return consultasPaginaAtual.map((consulta) => {
                const podeTransferir = consulta.status === 'agendada' || consulta.status === 'confirmada'
                const selecionada = consultasSelecionadas.has(consulta.id)
                
                return (
                  <tr
                  key={consulta.id}
                    className={`transition-colors border-b ${
                      selecionada ? 'bg-blue-50 border-blue-200' :
                      tipoUrgencia 
                        ? 'hover:bg-red-50/50 border-red-100 bg-red-50/20' 
                        : 'hover:bg-blue-50/50 border-gray-100'
                    }`}
                >
                    <td className="px-2 py-2 whitespace-nowrap text-center">
                      {podeTransferir ? (
                        <input
                          type="checkbox"
                          checked={selecionada}
                          onChange={() => toggleSelecionarConsulta(consulta.id)}
                          className="w-4 h-4 text-blue-600 rounded focus:ring-blue-500"
                          onClick={(e) => e.stopPropagation()}
                          title="Selecionar para transferência em massa"
                        />
                      ) : (
                        <span className="text-gray-300">-</span>
                      )}
                    </td>
                    <td className="px-2 py-2 whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-medium text-gray-900">{formatDate(consulta.data_consulta, 'dd/MM/yyyy')}</span>
                        {tipoUrgencia && (
                          <AlertTriangle className="w-3 h-3 text-red-600 flex-shrink-0" title="Consulta de Urgência" />
                        )}
                      </div>
                    </td>
                    <td className="px-2 py-2 whitespace-nowrap">
                      {consulta.paciente ? (
                        <span className="text-xs font-medium text-gray-900 truncate block" title={consulta.paciente.nome}>{consulta.paciente.nome}</span>
                      ) : (
                        <span className="text-xs text-gray-400">-</span>
                      )}
                    </td>
                    <td className="px-2 py-2 whitespace-nowrap">
                      {consulta.medico ? (
                        <span className="text-xs font-medium text-gray-900 truncate block" title={consulta.medico.nome}>{consulta.medico.nome}</span>
                      ) : (
                        <span className="text-xs text-gray-400">-</span>
                      )}
                    </td>
                    <td className="px-2 py-2 whitespace-nowrap">
                      {user?.role === 'gestor' ? (
                        consulta.hospitalDestino ? (
                          <span className="text-xs font-medium text-gray-900 truncate block" title={consulta.hospitalDestino.nome}>{consulta.hospitalDestino.nome}</span>
                        ) : (
                          <span className="text-xs text-gray-400">-</span>
                        )
                      ) : (
                        <div className="inline-flex items-center gap-1 flex-nowrap">
                          {consulta.origem && consulta.origem === 'Portal' && (
                            <span className="text-[9px] text-gray-600 bg-gray-100 px-1 py-0.5 rounded whitespace-nowrap flex-shrink-0">Portal</span>
                        )}
                          {consulta.hospital && consulta.hospital.nome !== 'Portal' && (
                            <span className="text-xs font-medium text-gray-900 truncate" title={consulta.hospital.nome}>{consulta.hospital.nome}</span>
                          )}
                          {!consulta.hospital && !consulta.origem && (
                            <span className="text-xs text-gray-400">-</span>
                        )}
                      </div>
                      )}
                    </td>
                    {/* Coluna de Status */}
                    <td className="px-2 py-2 whitespace-nowrap">
                      <div className="flex items-center gap-1 flex-nowrap">
                        {/* Status */}
                        <div className="flex items-center gap-0.5 flex-shrink-0">
                      {getStatusBadge(consulta.status)}
                      {consulta.consulta_online && (
                            <span className="inline-flex items-center gap-0.5 px-1 py-0.5 rounded text-[8px] font-medium bg-blue-100 text-blue-700 whitespace-nowrap flex-shrink-0" title="Consulta Online">
                              <Video className="w-2 h-2 flex-shrink-0" />
                              <span className="whitespace-nowrap">Vídeo</span>
                        </span>
                      )}
                        </div>
                        
                        {/* Botões de Vídeo */}
                        {consulta.consulta_online && (consulta.status === 'agendada' || consulta.status === 'confirmada') && !consulta.sala_videoconferencia && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation()
                              handleIniciarConsultaOnline(consulta.id)
                            }}
                            className="p-1 text-green-600 hover:text-green-700 hover:bg-green-50 rounded transition-colors flex-shrink-0"
                            title="Iniciar Vídeo"
                          >
                            <Video className="w-3 h-3" />
                          </button>
                        )}
                        {consulta.sala_videoconferencia && consulta.consulta_online && consulta.status !== 'realizada' && consulta.status !== 'cancelada' && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation()
                              setVideoconferenciaData({
                                salaId: consulta.sala_videoconferencia || '',
                                nomeUsuario: consulta.medico?.nome || 'Médico',
                                consultaId: consulta.id
                              })
                              setShowVideoconferencia(true)
                            }}
                            className="p-1 text-blue-600 hover:text-blue-700 hover:bg-blue-50 rounded transition-colors flex-shrink-0"
                            title="Acessar Vídeo"
                          >
                            <Video className="w-3 h-3" />
                          </button>
                        )}
                        
                        {/* Botões de Status - Apenas atendentes podem confirmar/cancelar */}
                        {consulta.status === 'agendada' && user?.role === 'atendente' && (
                          <div className="flex items-center gap-0.5 flex-shrink-0">
                            <button
                              onClick={(e) => {
                                e.stopPropagation()
                                handleStatusChangeClick(consulta, 'confirmada')
                              }}
                              className="p-1 text-blue-600 hover:text-blue-700 hover:bg-blue-50 rounded transition-colors flex-shrink-0"
                              title="Confirmar"
                            >
                                <CheckCircle className="w-3 h-3" />
                            </button>
                            <button
                              onClick={(e) => {
                                e.stopPropagation()
                                handleStatusChangeClick(consulta, 'cancelada')
                              }}
                              className="p-1 text-red-600 hover:text-red-700 hover:bg-red-50 rounded transition-colors flex-shrink-0"
                              title="Cancelar"
                            >
                              <XCircle className="w-3 h-3" />
                            </button>
                          </div>
                          )}
                          {consulta.status === 'confirmada' && (
                          <div className="flex items-center gap-0.5 flex-shrink-0">
                            {/* Apenas médicos podem marcar como realizada */}
                            {user?.role === 'medico' && consulta.status === 'confirmada' && (
                            <button
                                onClick={(e) => {
                                  e.stopPropagation()
                                  handleStatusChange(consulta.id, 'realizada')
                                }}
                                className="p-1 text-green-600 hover:text-green-700 hover:bg-green-50 rounded transition-colors flex-shrink-0"
                              title="Marcar como realizada"
                            >
                                <CheckCircle className="w-3 h-3" />
                            </button>
                          )}
                            {/* Apenas atendentes podem cancelar consultas confirmadas */}
                            {user?.role === 'atendente' && (
                            <button
                                onClick={(e) => {
                                  e.stopPropagation()
                                  handleStatusChangeClick(consulta, 'cancelada')
                                }}
                                className="p-1 text-red-600 hover:text-red-700 hover:bg-red-50 rounded transition-colors flex-shrink-0"
                              title="Cancelar"
                            >
                              <XCircle className="w-3 h-3" />
                            </button>
                          )}
                          </div>
                      )}
                    </div>
                    </td>
                    
                    
                    {/* Coluna de RUPE */}
                    <td className="px-2 py-2 whitespace-nowrap">
                      {consulta.rupe_gerado && consulta.numero_rupe ? (
                        <span className="text-xs font-medium text-gray-900" title={`RUPE: ${consulta.numero_rupe}`}>
                          {consulta.numero_rupe}
                        </span>
                      ) : (
                        <span className="text-xs text-gray-400">-</span>
                      )}
                    </td>
                    
                    {/* Coluna de Estado RUPE */}
                    <td className="px-2 py-2 whitespace-nowrap">
                      {consulta.rupe_gerado && consulta.numero_rupe ? (
                        (() => {
                          const estado = consulta.estado_rupe || 'E'; // Default para EMITIDA se não tiver estado
                          const descricao = consulta.estado_rupe_descricao || (
                            estado === 'P' ? 'PAGA' :
                            estado === 'E' ? 'EMITIDA' :
                            estado === 'C' ? 'CANCELADA' :
                            estado === 'A' ? 'ANULADA' : 'EMITIDA'
                          );
                          return (
                            <span className={`px-1.5 py-0.5 inline-flex text-xs leading-4 font-semibold rounded-full ${
                              estado === 'P' 
                                ? 'bg-green-100 text-green-800'
                                : estado === 'E'
                                ? 'bg-yellow-100 text-yellow-800'
                                : estado === 'C'
                                ? 'bg-red-100 text-red-800'
                                : 'bg-gray-100 text-gray-800'
                            }`}>
                              {descricao}
                            </span>
                          );
                        })()
                      ) : (
                        <span className="text-xs text-gray-400">-</span>
                      )}
                    </td>
                    
                    {/* Coluna de Ações - Inline */}
                    {abaAtiva !== 'campanha' && (
                      <td className="px-2 py-2 whitespace-nowrap">
                        <div className="flex items-center gap-0.5 flex-nowrap">
                          {/* Ver Detalhes */}
                          <button
                            onClick={(e) => {
                              e.stopPropagation()
                              setViewingConsulta(consulta)
                              setShowDetails(true)
                            }}
                            className="p-0.5 text-gray-600 hover:text-gray-700 hover:bg-gray-100 rounded transition-colors flex-shrink-0"
                            title="Ver Detalhes"
                          >
                            <Eye className="w-3 h-3" />
                          </button>
                          
                          {/* Transferir Vaga - Apenas atendentes e admins */}
                          {consulta.status !== 'realizada' && consulta.status !== 'cancelada' && 
                           (user?.role === 'atendente' || user?.role === 'admin' || user?.role === 'admin_master' || user?.role === 'gestor') && (
                            <button
                              onClick={(e) => {
                                e.stopPropagation()
                                setConsultaTransferir(consulta)
                                setShowTransferirVaga(true)
                              }}
                              className="p-0.5 text-gray-600 hover:text-gray-700 hover:bg-gray-100 rounded transition-colors flex-shrink-0"
                              title="Transferir Vaga"
                            >
                              <ArrowRightLeft className="w-3 h-3" />
                            </button>
                          )}
                          
                          {/* Editar - Apenas atendentes, admins e gestores */}
                          {consulta.status !== 'realizada' && consulta.status !== 'cancelada' && user && user.role !== 'medico' && (
                            <button
                              onClick={(e) => {
                                e.stopPropagation()
                                setEditingConsulta(consulta)
                                setShowModal(true)
                              }}
                              className="p-0.5 text-gray-600 hover:text-gray-700 hover:bg-gray-100 rounded transition-colors flex-shrink-0"
                              title="Editar"
                            >
                              <Edit className="w-3 h-3" />
                            </button>
                          )}
                          
                          {/* Anamnese - Médicos e admins em consultas confirmadas */}
                          {(user?.role === 'medico' || user?.role === 'admin' || user?.role === 'admin_master') && consulta.status === 'confirmada' && (
                            <button
                              onClick={(e) => {
                                e.stopPropagation()
                                // Buscar a consulta mais recente da lista para garantir dados atualizados
                                const consultaAtualizada = consultas.find(c => c.id === consulta.id) || consulta
                                setAnamneseConsulta(consultaAtualizada)
                                setShowAnamnese(true)
                              }}
                              className="p-0.5 text-blue-600 hover:text-blue-700 hover:bg-blue-50 rounded transition-colors flex-shrink-0"
                              title="Anamnese"
                            >
                              <ClipboardList className="w-3 h-3" />
                            </button>
                          )}
                          
                          {/* Solicitar Exame - Médicos e admins em consultas confirmadas */}
                          {(user?.role === 'medico' || user?.role === 'admin' || user?.role === 'admin_master') && consulta.status === 'confirmada' && (
                            <button
                              onClick={(e) => {
                                e.stopPropagation()
                                setExameConsulta(consulta)
                                setShowSolicitarExame(true)
                              }}
                              className="p-0.5 text-purple-600 hover:text-purple-700 hover:bg-purple-50 rounded transition-colors flex-shrink-0"
                              title="Solicitar Exame"
                            >
                              <FlaskConical className="w-3 h-3" />
                            </button>
                          )}
                          
                          {/* Prescrição - Médicos e admins em consultas confirmadas */}
                          {(user?.role === 'medico' || user?.role === 'admin' || user?.role === 'admin_master') && consulta.status === 'confirmada' && (
                            <button
                              onClick={(e) => {
                                e.stopPropagation()
                                setPrescricaoConsulta(consulta)
                                setShowPrescricao(true)
                              }}
                              className="p-0.5 text-green-600 hover:text-green-700 hover:bg-green-50 rounded transition-colors flex-shrink-0"
                              title="Prescrição"
                            >
                              <Pill className="w-3 h-3" />
                            </button>
                          )}
                          
                          {/* Requisição de Exames - Apenas para consultas não canceladas */}
                          {consulta.status !== 'cancelada' && (
                            <button
                              onClick={async (e) => {
                                e.stopPropagation()
                                try {
                                  const apiUrl = API_URL || 'http://localhost:8001/api'
                                  const url = `${apiUrl}/consultas/${consulta.id}/requisicao-exames/autenticado`
                                  const response = await fetch(url, {
                                    method: 'GET',
                                    headers: { 'Authorization': `Bearer ${token}` },
                                  })
                                  if (response.ok) {
                                    const blob = await response.blob()
                                    const blobUrl = window.URL.createObjectURL(blob)
                                    window.open(blobUrl, '_blank')
                                    setTimeout(() => window.URL.revokeObjectURL(blobUrl), 100)
                                    toast.success('Requisição de exames gerada!')
                                  } else {
                                    const errorData = await response.json().catch(() => ({ message: 'Erro ao gerar requisição de exames' }))
                                    toast.error(errorData.message || 'Erro ao gerar requisição de exames')
                                  }
                                } catch (error) {
                                  console.error('Erro ao gerar requisição de exames:', error)
                                  toast.error('Erro ao gerar requisição de exames')
                                }
                              }}
                              className="p-0.5 text-indigo-600 hover:text-indigo-700 hover:bg-indigo-50 rounded transition-colors flex-shrink-0"
                              title="Gerar Requisição de Exames"
                            >
                              <FileText className="w-3 h-3" />
                            </button>
                          )}
                          
                          {/* Ver Resultado - Mostrar apenas se houver exames com resultados */}
                          {consultasComResultados.has(consulta.id) && (
                            <button
                              onClick={(e) => {
                                e.stopPropagation()
                                handleVerResultado(consulta)
                              }}
                              className="p-0.5 text-green-600 hover:text-green-700 hover:bg-green-50 rounded transition-colors flex-shrink-0"
                              title="Ver Resultado dos Exames"
                            >
                              <FlaskConical className="w-3 h-3" />
                            </button>
                          )}
                          
                          {/* Gerar PDF da Consulta - Apenas para consultas realizadas */}
                          {consulta.status === 'realizada' && (
                            <button
                              onClick={async (e) => {
                                e.stopPropagation()
                                try {
                                  const apiUrl = API_URL || 'http://localhost:8001/api'
                                  const url = `${apiUrl}/consultas/${consulta.id}/relatorio`
                                  const response = await fetch(url, {
                                    method: 'GET',
                                    headers: { 'Authorization': `Bearer ${token}` },
                                  })
                                  if (response.ok) {
                                    const blob = await response.blob()
                                    const blobUrl = window.URL.createObjectURL(blob)
                                    window.open(blobUrl, '_blank')
                                    setTimeout(() => window.URL.revokeObjectURL(blobUrl), 100)
                                    toast.success('PDF da consulta gerado!')
                                  } else {
                                    const errorData = await response.json().catch(() => ({ message: 'Erro ao gerar PDF da consulta' }))
                                    toast.error(errorData.message || 'Erro ao gerar PDF da consulta')
                                  }
                                } catch (error) {
                                  console.error('Erro ao gerar PDF da consulta:', error)
                                  toast.error('Erro ao gerar PDF da consulta')
                                }
                              }}
                              className="p-0.5 text-purple-600 hover:text-purple-700 hover:bg-purple-50 rounded transition-colors flex-shrink-0"
                              title="Gerar PDF da Consulta"
                            >
                              <FileText className="w-3 h-3" />
                            </button>
                          )}
                          
                          {/* Gerar RUPE - apenas para consultas agendadas ou confirmadas sem RUPE */}
                          {/* Perfis autorizados: admin, admin_master, gestor, contabilista, atendente */}
                          {/* Apenas para hospitais que fazem cobrança */}
                          {(() => {
                            const hospitalId = consulta.hospital_id || consulta.hospital_destino_id;
                            const hospitalCobra = hospitalId ? (hospitalCobraConsulta.get(hospitalId) ?? false) : false;
                            const temRupe = consulta.rupe_gerado === true || (consulta.numero_rupe && consulta.numero_rupe.trim() !== '');
                            const temPermissao = user && (
                              user.role === 'admin' || 
                              user.role === 'admin_master' || 
                              user.role === 'gestor' || 
                              user.role === 'contabilista' || 
                              user.role === 'atendente'
                            );
                            const podeGerarRupe = hospitalCobra && temPermissao && (consulta.status === 'agendada' || consulta.status === 'confirmada') && !temRupe;
                            
                            if (podeGerarRupe) {
                              return (
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    setConsultaGerarRupe(consulta)
                                    setRupeData({
                                      valor: '',
                                      codigo_imposto: 'O01',
                                      observacao: `Pagamento de consulta médica - ${consulta.tipo_consulta || 'Consulta'}`,
                                      enviar_sms: false,
                                    })
                                    setShowGerarRupeModal(true)
                                  }}
                                  className="p-0.5 text-green-600 hover:text-green-700 hover:bg-green-50 rounded transition-colors flex-shrink-0"
                                  title="Gerar RUPE"
                                >
                                  <CreditCard className="w-3 h-3" />
                                </button>
                              );
                            }
                            return null;
                          })()}
                          
                          {/* Excluir - Apenas admin pode excluir consultas (qualquer estado) */}
                          {user && (user.role === 'admin' || user.role === 'admin_master') && (
                            <button
                              onClick={(e) => {
                                e.stopPropagation()
                                setDeleteConfirm({ isOpen: true, id: consulta.id })
                              }}
                              className="p-0.5 text-red-600 hover:text-red-700 hover:bg-red-50 rounded transition-colors flex-shrink-0"
                              title="Excluir"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      </td>
                    )}
                    {/* Na aba Campanha, mostrar apenas botão Ver Detalhes */}
                    {abaAtiva === 'campanha' && (
                      <td className="px-3 py-3 whitespace-nowrap">
                        <button
                          onClick={(e) => {
                            e.stopPropagation()
                            setViewingConsulta(consulta)
                            setShowDetails(true)
                          }}
                          className="p-1.5 text-green-600 hover:text-green-700 hover:bg-green-50 rounded transition-colors flex-shrink-0"
                          title="Ver Detalhes da Consulta"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                      </td>
                    )}
                  </tr>
                )
              })
            })()}
              </tbody>
            </table>
          </div>
          
          {/* Mobile Card View - Apenas mobile, desktop não afetado */}
          <div className="lg:hidden space-y-3 mt-4">
              {(() => {
                const totalPaginas = Math.ceil(sortedConsultas.length / itensPorPagina)
                
                if (totalPaginas <= 1) return null
                
                return (
                  <div className="flex items-center gap-2">
                    {/* Botão Anterior */}
                                <button
                      onClick={() => setPaginaAtual(Math.max(1, paginaAtual - 1))}
                      disabled={paginaAtual === 1}
                      className={`flex items-center gap-1 px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                        paginaAtual === 1
                          ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                          : 'bg-white text-gray-700 border border-gray-300 hover:bg-gray-50'
                      }`}
                                >
                      <ChevronLeft className="w-4 h-4" />
                      <span>Anterior</span>
                                </button>
                                
                    {/* Números das páginas */}
                    <div className="flex items-center gap-0.5">
                      {Array.from({ length: Math.min(totalPaginas, 7) }, (_, i) => {
                        let pageNum
                        if (totalPaginas <= 7) {
                          pageNum = i + 1
                        } else if (paginaAtual <= 4) {
                          pageNum = i + 1
                        } else if (paginaAtual >= totalPaginas - 3) {
                          pageNum = totalPaginas - 6 + i
                        } else {
                          pageNum = paginaAtual - 3 + i
                        }
                        
                        return (
                                  <button
                            key={pageNum}
                            onClick={() => setPaginaAtual(pageNum)}
                            className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                              paginaAtual === pageNum
                                ? 'bg-green-600 text-white'
                                : 'bg-white text-gray-700 border border-gray-300 hover:bg-gray-50'
                            }`}
                                  >
                            {pageNum}
                                  </button>
                        )
                      })}
                    </div>
                    
                    <span className="text-xs text-gray-600 px-1.5">
                      de {totalPaginas}
                    </span>
                        
                    {/* Botão Próxima */}
                        <button
                      onClick={() => setPaginaAtual(Math.min(totalPaginas, paginaAtual + 1))}
                      disabled={paginaAtual === totalPaginas}
                      className={`flex items-center gap-1 px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                        paginaAtual === totalPaginas
                          ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                          : 'bg-white text-gray-700 border border-gray-300 hover:bg-gray-50'
                      }`}
                        >
                      <span>Próxima</span>
                      <ChevronRight className="w-4 h-4" />
                        </button>
                      </div>
                )
            })()}
          </div>
          </div>
          
        {/* Summary e Paginação - Desktop */}
        <div className="hidden lg:block bg-gray-50 rounded-lg border border-gray-200 p-4 mt-4">
            <div className="flex items-center justify-between">
              <p className="text-xs text-gray-600">
                Mostrando <span className="font-medium text-gray-900">
                  {Math.min((paginaAtual - 1) * itensPorPagina + 1, sortedConsultas.length)}
                </span> - <span className="font-medium text-gray-900">
                  {Math.min(paginaAtual * itensPorPagina, sortedConsultas.length)}
                </span> de <span className="font-medium text-gray-900">{sortedConsultas.length}</span> consulta{sortedConsultas.length !== 1 ? 's' : ''}
              </p>
              
              {/* Controles de Paginação */}
              {(() => {
                const totalPaginas = Math.ceil(sortedConsultas.length / itensPorPagina)
                
                if (totalPaginas <= 1) return null
                
                return (
                  <div className="flex items-center gap-2">
                    {/* Botão Anterior */}
                    <button
                      onClick={() => setPaginaAtual(Math.max(1, paginaAtual - 1))}
                      disabled={paginaAtual === 1}
                      className={`flex items-center gap-1 px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                        paginaAtual === 1
                          ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                          : 'bg-white text-gray-700 border border-gray-300 hover:bg-gray-50'
                      }`}
                    >
                      <ChevronLeft className="w-4 h-4" />
                      <span>Anterior</span>
                    </button>
                    
                    {/* Números das páginas */}
                    <div className="flex items-center gap-0.5">
                      {Array.from({ length: Math.min(totalPaginas, 7) }, (_, i) => {
                        let pageNum
                        if (totalPaginas <= 7) {
                          pageNum = i + 1
                        } else if (paginaAtual <= 4) {
                          pageNum = i + 1
                        } else if (paginaAtual >= totalPaginas - 3) {
                          pageNum = totalPaginas - 6 + i
                        } else {
                          pageNum = paginaAtual - 3 + i
                        }
                        
                        return (
                          <button
                            key={pageNum}
                            onClick={() => setPaginaAtual(pageNum)}
                            className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                              paginaAtual === pageNum
                                ? 'bg-green-600 text-white'
                                : 'bg-white text-gray-700 border border-gray-300 hover:bg-gray-50'
                            }`}
                          >
                            {pageNum}
                          </button>
                        )
                      })}
                    </div>
                    
                    <span className="text-xs text-gray-600 px-1.5">
                      de {totalPaginas}
                    </span>
                    
                    {/* Botão Próxima */}
                    <button
                      onClick={() => setPaginaAtual(Math.min(totalPaginas, paginaAtual + 1))}
                      disabled={paginaAtual === totalPaginas}
                      className={`flex items-center gap-1 px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                        paginaAtual === totalPaginas
                          ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                          : 'bg-white text-gray-700 border border-gray-300 hover:bg-gray-50'
                      }`}
                    >
                      <span>Próxima</span>
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                )
              })()}
          </div>
        </div>

        {/* Mobile Card View - Apenas mobile, desktop não afetado */}
        <div className="lg:hidden space-y-3 mt-4">
          {(() => {
            const totalPaginas = Math.ceil(sortedConsultas.length / itensPorPagina)
            const inicio = (paginaAtual - 1) * itensPorPagina
            const fim = inicio + itensPorPagina
            const consultasPaginaAtual = sortedConsultas.slice(inicio, fim)
            
            return consultasPaginaAtual.map((consulta) => (
              <div
                key={consulta.id}
                className="bg-white rounded-lg border border-gray-200 p-4 shadow-sm"
              >
                {/* Header do Card */}
                <div className="flex items-start justify-between mb-3">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <Calendar className="w-4 h-4 text-gray-400" />
                      <span className="text-sm font-semibold text-gray-900">
                        {formatDate(consulta.data_consulta, 'dd/MM/yyyy')}
                      </span>
                      <Clock className="w-4 h-4 text-gray-400 ml-2" />
                      <span className="text-sm text-gray-600">{consulta.hora_consulta}</span>
                    </div>
                    <div className="flex items-center gap-2 flex-wrap mt-2">
                      {getStatusBadge(consulta.status)}
                      {(consulta.em_campanha || (consulta.campanhas && consulta.campanhas.length > 0)) && (
                        <span 
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium bg-orange-100 text-orange-700"
                          title={consulta.campanhas && consulta.campanhas.length > 0 ? consulta.campanhas.map(c => c.nome).join(', ') : 'Em Campanha'}
                        >
                          <Target className="w-3 h-3" />
                          Campanha
                        </span>
                      )}
                      {consulta.consulta_online && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium bg-blue-100 text-blue-700">
                          <Video className="w-3 h-3" />
                          Video
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="relative">
                    <button
                      onClick={() => setMenuDropdown(menuDropdown === consulta.id ? null : consulta.id)}
                      className="p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded transition-colors"
                    >
                      <MoreVertical className="w-5 h-5" />
                    </button>
                    {menuDropdown === consulta.id && (
                      <div className="absolute right-0 top-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg z-50 min-w-[200px]">
                        <div className="py-1">
                          <button
                            onClick={() => {
                              setViewingConsulta(consulta)
                              setShowDetails(true)
                              setMenuDropdown(null)
                            }}
                            className="w-full px-4 py-2 text-left text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-2"
                          >
                            <Eye className="w-4 h-4" />
                            Ver Detalhes
                          </button>
                          {consultasComResultados.has(consulta.id) && (
                            <button
                              onClick={() => {
                                handleVerResultado(consulta)
                                setMenuDropdown(null)
                              }}
                              className="w-full px-4 py-2 text-left text-sm text-green-600 hover:bg-green-50 flex items-center gap-2"
                            >
                              <FlaskConical className="w-4 h-4" />
                              Ver Resultado
                            </button>
                          )}
                          {/* Gerar PDF da Consulta - Apenas para consultas realizadas */}
                          {consulta.status === 'realizada' && (
                            <button
                              onClick={async () => {
                                try {
                                  const apiUrl = API_URL || 'http://localhost:8001/api'
                                  const url = `${apiUrl}/consultas/${consulta.id}/relatorio`
                                  const response = await fetch(url, {
                                    method: 'GET',
                                    headers: { 'Authorization': `Bearer ${token}` },
                                  })
                                  if (response.ok) {
                                    const blob = await response.blob()
                                    const blobUrl = window.URL.createObjectURL(blob)
                                    window.open(blobUrl, '_blank')
                                    setTimeout(() => window.URL.revokeObjectURL(blobUrl), 100)
                                    toast.success('PDF da consulta gerado!')
                                  } else {
                                    const errorData = await response.json().catch(() => ({ message: 'Erro ao gerar PDF da consulta' }))
                                    toast.error(errorData.message || 'Erro ao gerar PDF da consulta')
                                  }
                                } catch (error) {
                                  console.error('Erro ao gerar PDF da consulta:', error)
                                  toast.error('Erro ao gerar PDF da consulta')
                                }
                                setMenuDropdown(null)
                              }}
                              className="w-full px-4 py-2 text-left text-sm text-purple-600 hover:bg-purple-50 flex items-center gap-2"
                            >
                              <FileText className="w-4 h-4" />
                              Gerar PDF
                            </button>
                          )}
                          {user?.role !== 'medico' && (
                            <button
                              onClick={() => {
                                setEditingConsulta(consulta)
                                setShowModal(true)
                                setMenuDropdown(null)
                              }}
                              className="w-full px-4 py-2 text-left text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-2"
                            >
                              <Edit className="w-4 h-4" />
                              Editar
                            </button>
                          )}
                          {/* Gerar RUPE - apenas para consultas agendadas ou confirmadas sem RUPE */}
                          {/* Perfis autorizados: admin, admin_master, gestor, contabilista, atendente */}
                          {/* Apenas para hospitais que fazem cobrança */}
                          {(() => {
                            const hospitalId = consulta.hospital_id || consulta.hospital_destino_id;
                            const hospitalCobra = hospitalId ? (hospitalCobraConsulta.get(hospitalId) ?? false) : false;
                            const temRupe = consulta.rupe_gerado === true || (consulta.numero_rupe && consulta.numero_rupe.trim() !== '');
                            const temPermissao = user && (
                              user.role === 'admin' || 
                              user.role === 'admin_master' || 
                              user.role === 'gestor' || 
                              user.role === 'contabilista' || 
                              user.role === 'atendente'
                            );
                            const podeGerarRupe = hospitalCobra && temPermissao && (consulta.status === 'agendada' || consulta.status === 'confirmada') && !temRupe;
                            
                            if (podeGerarRupe) {
                              return (
                                <button
                                  onClick={() => {
                                    setConsultaGerarRupe(consulta)
                                    setRupeData({
                                      valor: '',
                                      codigo_imposto: 'O01',
                                      observacao: `Pagamento de consulta médica - ${consulta.tipo_consulta || 'Consulta'}`,
                                      enviar_sms: false,
                                    })
                                    setShowGerarRupeModal(true)
                                    setMenuDropdown(null)
                                  }}
                                  className="w-full px-4 py-2 text-left text-sm text-green-600 hover:bg-green-50 flex items-center gap-2"
                                >
                                  <CreditCard className="w-4 h-4" />
                                  Gerar RUPE
                                </button>
                              );
                            }
                            return null;
                          })()}
                          {/* Apenas admin pode excluir consultas (qualquer estado) */}
                          {user && (user.role === 'admin' || user.role === 'admin_master') && (
                          <button
                            onClick={() => {
                              setDeleteConfirm({ isOpen: true, id: consulta.id })
                              setMenuDropdown(null)
                            }}
                            className="w-full px-4 py-2 text-left text-sm text-red-600 hover:bg-red-50 flex items-center gap-2"
                          >
                            <Trash2 className="w-4 h-4" />
                            Excluir
                          </button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Informações do Paciente */}
                {consulta.paciente && (
                  <div className="flex items-start gap-2 mb-3 p-2 bg-gray-50 rounded-lg">
                    <User className="w-4 h-4 text-gray-400 mt-0.5 flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-semibold text-gray-900">
                        {consulta.paciente.nome}
                      </div>
                      <div className="text-xs text-gray-500">NIF: {consulta.paciente.nif}</div>
                    </div>
                  </div>
                )}

                {/* Informações do Médico */}
                {consulta.medico && (
                  <div className="flex items-start gap-2 mb-3 p-2 bg-gray-50 rounded-lg">
                    <Stethoscope className="w-4 h-4 text-gray-400 mt-0.5 flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-semibold text-gray-900">
                        {consulta.medico.nome}
                      </div>
                    </div>
                  </div>
                )}

                {/* Origem/Hospital */}
                <div className="mb-3">
                  {user?.role === 'gestor' ? (
                    consulta.hospitalDestino && (
                      <div className="flex items-start gap-2 p-2 bg-gray-50 rounded-lg">
                        <Building className="w-4 h-4 text-gray-400 mt-0.5 flex-shrink-0" />
                        <div className="flex-1 min-w-0">
                          <div className="text-sm font-semibold text-gray-900">
                            {consulta.hospitalDestino.nome}
                          </div>
                        </div>
                      </div>
                    )
                  ) : (
                    <div className="space-y-1">
                      {consulta.origem && consulta.origem === 'Portal' && (
                        <div className="flex items-center gap-1">
                            <span className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium bg-purple-100 text-purple-700">
                              <Globe className="w-3 h-3" />
                              Portal
                            </span>
                        </div>
                      )}
                      {consulta.hospital && consulta.hospital.nome !== 'Portal' && (
                        <div className="flex items-start gap-2 p-2 bg-gray-50 rounded-lg">
                          <Building className="w-4 h-4 text-gray-400 mt-0.5 flex-shrink-0" />
                          <div className="flex-1 min-w-0">
                            <div className="text-sm font-semibold text-gray-900">
                              {consulta.hospital.nome}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Informações do RUPE */}
                {consulta.rupe_gerado && consulta.numero_rupe && (
                  <div className="mb-3 p-2 bg-green-50 rounded-lg border border-green-200">
                    <div className="flex items-center gap-2 mb-1">
                      <CreditCard className="w-4 h-4 text-green-600 flex-shrink-0" />
                      <span className="text-xs font-semibold text-green-900">RUPE</span>
                    </div>
                    <div className="text-sm font-medium text-gray-900 ml-6">
                      {consulta.numero_rupe}
                    </div>
                    {(() => {
                      const estado = consulta.estado_rupe || 'E'; // Default para EMITIDA se não tiver estado
                      const descricao = consulta.estado_rupe_descricao || (
                        estado === 'P' ? 'PAGA' :
                        estado === 'E' ? 'EMITIDA' :
                        estado === 'C' ? 'CANCELADA' :
                        estado === 'A' ? 'ANULADA' : 'EMITIDA'
                      );
                      return (
                        <div className="mt-1 ml-6">
                          <span className={`px-2 py-0.5 inline-flex text-xs font-semibold rounded-full ${
                            estado === 'P' 
                              ? 'bg-green-100 text-green-800'
                              : estado === 'E'
                              ? 'bg-yellow-100 text-yellow-800'
                              : estado === 'C'
                              ? 'bg-red-100 text-red-800'
                              : 'bg-gray-100 text-gray-800'
                          }`}>
                            {descricao}
                          </span>
                        </div>
                      );
                    })()}
                  </div>
                )}

                {/* Ações Rápidas */}
                <div className="flex items-center gap-2 pt-3 border-t border-gray-200 flex-wrap">
                  {/* Botão Gerar RUPE - apenas para consultas agendadas ou confirmadas sem RUPE */}
                  {/* Perfis autorizados: admin, admin_master, gestor, contabilista, atendente */}
                  {/* Apenas para hospitais que fazem cobrança */}
                  {(() => {
                    const hospitalId = consulta.hospital_id || consulta.hospital_destino_id;
                    const hospitalCobra = hospitalId ? (hospitalCobraConsulta.get(hospitalId) ?? false) : false;
                    // Verificar se pode gerar RUPE: hospital cobra + permissão + status agendada/confirmada E não tem RUPE gerado
                    const temRupe = consulta.rupe_gerado === true || (consulta.numero_rupe && consulta.numero_rupe.trim() !== '');
                    const temPermissao = user && (
                      user.role === 'admin' || 
                      user.role === 'admin_master' || 
                      user.role === 'gestor' || 
                      user.role === 'contabilista' || 
                      user.role === 'atendente'
                    );
                    const podeGerarRupe = hospitalCobra && temPermissao && (consulta.status === 'agendada' || consulta.status === 'confirmada') && !temRupe;
                    
                    if (podeGerarRupe) {
                      return (
                        <button
                          onClick={() => {
                            setConsultaGerarRupe(consulta)
                            setRupeData({
                              valor: '',
                              codigo_imposto: 'O01',
                              observacao: `Pagamento de consulta médica - ${consulta.tipo_consulta || 'Consulta'}`,
                              enviar_sms: false,
                            })
                            setShowGerarRupeModal(true)
                          }}
                          className="flex-1 px-3 py-2 bg-green-600 text-white rounded-lg text-xs font-medium hover:bg-green-700 transition-colors flex items-center justify-center gap-1 shadow-sm"
                          title="Gerar RUPE para esta consulta"
                        >
                          <CreditCard className="w-4 h-4" />
                          Gerar RUPE
                        </button>
                      );
                    }
                    
                    // Mostrar RUPE se já foi gerado
                    if (temRupe && consulta.numero_rupe) {
                      return (
                        <div className="flex-1 px-3 py-2 bg-green-50 text-green-700 rounded-lg text-xs font-medium flex items-center justify-center gap-1 border border-green-200">
                          <CreditCard className="w-4 h-4" />
                          <span className="font-semibold">RUPE:</span> {consulta.numero_rupe}
                        </div>
                      );
                    }
                    
                    return null;
                  })()}
                  <button
                    onClick={async () => {
                      try {
                        const apiUrl = API_URL || 'http://localhost:8001/api'
                        // Usar rota autenticada quando o usuário está logado
                        const url = `${apiUrl}/consultas/${consulta.id}/recibo/autenticado`
                        const response = await fetch(url, {
                          method: 'GET',
                          headers: { 'Authorization': `Bearer ${token}` },
                        })
                        if (response.ok) {
                          const blob = await response.blob()
                          const blobUrl = window.URL.createObjectURL(blob)
                          window.open(blobUrl, '_blank')
                          setTimeout(() => window.URL.revokeObjectURL(blobUrl), 100)
                          toast.success('Recibo gerado!')
                        } else {
                          toast.error('Erro ao gerar recibo')
                        }
                      } catch (error) {
                        console.error('Erro ao gerar recibo:', error)
                        toast.error('Erro ao gerar recibo')
                      }
                    }}
                    className="flex-1 px-3 py-2 bg-orange-50 text-orange-700 rounded-lg text-xs font-medium hover:bg-orange-100 transition-colors flex items-center justify-center gap-1"
                  >
                    <Receipt className="w-4 h-4" />
                    Recibo
                  </button>
                  
                  {(consulta.status === 'confirmada' || consulta.status === 'realizada') && (
                    <button
                      onClick={() => {
                        setPrescricaoConsulta(consulta)
                        setShowPrescricao(true)
                      }}
                      className="flex-1 px-3 py-2 bg-blue-50 text-blue-700 rounded-lg text-xs font-medium hover:bg-blue-100 transition-colors flex items-center justify-center gap-1"
                    >
                      <Pill className="w-4 h-4" />
                      Prescrição
                    </button>
                  )}

                  {consulta.consulta_online && (consulta.status === 'agendada' || consulta.status === 'confirmada') && (
                    <button
                      onClick={() => {
                        if (consulta.sala_videoconferencia) {
                          setVideoconferenciaData({
                            salaId: consulta.sala_videoconferencia || '',
                            nomeUsuario: consulta.medico?.nome || 'Médico',
                            consultaId: consulta.id
                          })
                          setShowVideoconferencia(true)
                        } else {
                          handleIniciarConsultaOnline(consulta.id)
                        }
                      }}
                      className="flex-1 px-3 py-2 bg-green-50 text-green-700 rounded-lg text-xs font-medium hover:bg-green-100 transition-colors flex items-center justify-center gap-1"
                    >
                      <Video className="w-4 h-4" />
                      Video
                    </button>
                  )}
                </div>
              </div>
            ))
          })()}
        </div>

        {/* Summary e Paginação - Mobile */}
        <div className="lg:hidden bg-gray-50 rounded-lg border border-gray-200 p-4 mt-4">
          <div className="flex flex-col gap-3">
            <p className="text-xs text-gray-600 text-center">
              Mostrando <span className="font-medium text-gray-900">
                {Math.min((paginaAtual - 1) * itensPorPagina + 1, sortedConsultas.length)}
              </span> - <span className="font-medium text-gray-900">
                {Math.min(paginaAtual * itensPorPagina, sortedConsultas.length)}
              </span> de <span className="font-medium text-gray-900">{sortedConsultas.length}</span> consulta{sortedConsultas.length !== 1 ? 's' : ''}
            </p>
            
            {(() => {
              const totalPaginas = Math.ceil(sortedConsultas.length / itensPorPagina)
              
              if (totalPaginas <= 1) return null
              
              return (
                <div className="flex items-center justify-between gap-2">
                  <button
                    onClick={() => setPaginaAtual(p => Math.max(1, p - 1))}
                    disabled={paginaAtual === 1}
                    className="flex items-center gap-1 px-4 py-2 bg-white border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    <ChevronLeft className="w-4 h-4" />
                    Anterior
                  </button>
                  
                  <span className="text-sm text-gray-600">
                    Página <span className="font-medium text-gray-900">{paginaAtual}</span> de <span className="font-medium text-gray-900">{totalPaginas}</span>
                  </span>
                  
                  <button
                    onClick={() => setPaginaAtual(p => Math.min(totalPaginas, p + 1))}
                    disabled={paginaAtual === totalPaginas}
                    className="flex items-center gap-1 px-4 py-2 bg-white border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    Próxima
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              )
            })()}
          </div>
        </div>
        </>
      )}

      {/* Modals */}
      {showModal && (
        <ConsultaModal
          consulta={editingConsulta}
          onClose={() => {
            setShowModal(false)
            setEditingConsulta(null)
          }}
          onSuccess={() => {
            setShowModal(false)
            setEditingConsulta(null)
            fetchConsultas()
          }}
        />
      )}

      {showDetails && viewingConsulta && (
        <ConsultaDetailsModal
          consulta={viewingConsulta}
          onClose={() => {
            setShowDetails(false)
            setViewingConsulta(null)
          }}
          onEdit={() => {
            setShowDetails(false)
            setEditingConsulta(viewingConsulta)
            setShowModal(true)
          }}
          onStatusChange={(newStatus) => {
            handleStatusChangeClick(viewingConsulta, newStatus)
            // Não fechar o modal imediatamente - aguardar confirmação de SMS
            if (newStatus !== 'confirmada' && newStatus !== 'cancelada') {
              setShowDetails(false)
              setViewingConsulta(null)
            }
          }}
          onUpdate={fetchConsultas}
        />
      )}

      {showAnamnese && anamneseConsulta && (
        <AnamneseForm
          consulta={anamneseConsulta}
          onClose={() => {
            setShowAnamnese(false)
            setAnamneseConsulta(null)
          }}
          onSuccess={(consultaAtualizada) => {
            // Se a consulta atualizada foi retornada, atualizar na lista
            if (consultaAtualizada) {
              setConsultas(prev => prev.map(c => 
                c.id === consultaAtualizada.id ? consultaAtualizada : c
              ))
            }
            setShowAnamnese(false)
            setAnamneseConsulta(null)
            // Recarregar consultas para garantir que tudo está atualizado
            fetchConsultas()
          }}
        />
      )}

      {showSolicitarExame && exameConsulta && (
        <SolicitarExameModal
          consulta={exameConsulta}
          onClose={() => {
            setShowSolicitarExame(false)
            setExameConsulta(null)
          }}
          onSuccess={() => {
            setShowSolicitarExame(false)
            setExameConsulta(null)
            fetchConsultas()
          }}
        />
      )}

      {showPrescricao && prescricaoConsulta && (
        <PrescricaoForm
          consulta={prescricaoConsulta}
          onClose={() => {
            setShowPrescricao(false)
            setPrescricaoConsulta(null)
          }}
          onSuccess={() => {
            setShowPrescricao(false)
            setPrescricaoConsulta(null)
            fetchConsultas()
          }}
        />
      )}

      {showTransferirVaga && consultaTransferir && (
        <TransferirVagaModal
          consulta={consultaTransferir}
          onClose={() => {
            setShowTransferirVaga(false)
            setConsultaTransferir(null)
          }}
          onSuccess={() => {
            setShowTransferirVaga(false)
            setConsultaTransferir(null)
            fetchConsultas()
          }}
        />
      )}

      {/* Modal de Videoconferência */}
      {showVideoconferencia && videoconferenciaData && useDaily && (
        <VideoconferenciaModal
          isOpen={showVideoconferencia}
          onClose={() => {
            setShowVideoconferencia(false)
            setVideoconferenciaData(null)
          }}
          consultaId={videoconferenciaData.consultaId}
          nomeUsuario={videoconferenciaData.nomeUsuario}
          isMedico={true}
        />
      )}
      
      {/* Modal de Videoconferência - Jitsi (fallback) */}
      {showVideoconferencia && videoconferenciaData && !useDaily && (
        <VideoconferenciaModal
          isOpen={showVideoconferencia}
          onClose={() => {
            setShowVideoconferencia(false)
            setVideoconferenciaData(null)
          }}
          salaId={videoconferenciaData.salaId}
          nomeUsuario={videoconferenciaData.nomeUsuario}
          isMedico={true}
        />
      )}

      {/* Modal de Videoconferência Própria (com Anamnese) */}
      {showVideoconferenciaPropria && consultaVideoconferencia && (
        <VideoconferenciaPropriaModal
          isOpen={showVideoconferenciaPropria}
          onClose={() => {
            setShowVideoconferenciaPropria(false)
            setConsultaVideoconferencia(null)
          }}
          consultaId={consultaVideoconferencia.id}
          pacienteNome={consultaVideoconferencia.paciente?.nome || 'Paciente'}
          medicoNome={consultaVideoconferencia.medico?.nome || 'Médico'}
          salaVideoconferencia={consultaVideoconferencia.sala_videoconferencia}
          onAnamneseSaved={() => {
            fetchConsultas()
          }}
        />
      )}

      {/* Delete Confirm */}
      <ConfirmDialog
        isOpen={deleteConfirm.isOpen}
        title="Confirmar Exclusão"
        message="Tem certeza que deseja excluir esta consulta? Esta ação não pode ser desfeita."
        confirmText="Excluir"
        cancelText="Cancelar"
        type="danger"
        onConfirm={handleDelete}
        onCancel={() => setDeleteConfirm({ isOpen: false, id: null })}
      />

      {/* Modal de Ver Resultado - Mostra todos os exames na mesma modal */}
      {showVerResultado && solicitacaoResultado && consultaSelecionada && examesComResultado.length > 0 && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/70 backdrop-blur-sm">
          <div className="bg-white rounded-lg max-w-6xl w-full h-[85vh] overflow-hidden shadow-xl flex flex-col">
            {/* Header */}
            <div className="sticky top-0 bg-white border-b border-gray-200 p-4 flex items-center justify-between z-10">
              <div>
                <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                  <FlaskConical className="w-5 h-5 text-green-600" />
                  Resultados dos Exames
                </h2>
                <p className="text-xs text-gray-500 mt-0.5">
                  {consultaSelecionada.paciente?.nome} • {examesComResultado.length} exame(s) com resultado
                </p>
              </div>
              <button
                onClick={() => {
                  setShowVerResultado(false)
                  setSolicitacaoResultado(null)
                  setExamesComResultado([])
                  setConsultaSelecionada(null)
                }}
                className="p-1 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Conteúdo - Lista de exames à esquerda e resultado à direita */}
            <div className="flex-1 overflow-hidden flex min-h-0">
              {/* Lista de Exames - Sidebar compacta e scrollável */}
              {examesComResultado.length > 1 && (
                <div className="w-52 border-r border-gray-200 bg-gray-50 flex flex-col min-w-0 flex-shrink-0">
                  <div className="p-2 border-b border-gray-200 bg-white flex-shrink-0">
                    <p className="text-xs font-semibold text-gray-700 uppercase">Exames ({examesComResultado.length})</p>
                  </div>
                  <div className="flex-1 overflow-y-auto p-1.5 min-h-0">
                    <div className="space-y-1">
                      {examesComResultado.map((exame, index) => (
                        <button
                          key={exame.id || index}
                          onClick={() => setSolicitacaoResultado(exame)}
                          className={`w-full text-left p-1.5 rounded text-xs transition-colors ${
                            solicitacaoResultado.id === exame.id
                              ? 'bg-green-100 border border-green-500 text-green-900'
                              : 'bg-white border border-gray-200 hover:bg-green-50 hover:border-green-300 text-gray-900'
                          }`}
                        >
                          <div className="flex items-start gap-1">
                            <FlaskConical className={`w-2.5 h-2.5 mt-0.5 flex-shrink-0 ${solicitacaoResultado.id === exame.id ? 'text-green-600' : 'text-gray-400'}`} />
                            <div className="flex-1 min-w-0">
                              <span className="block truncate font-medium">
                                {exame.exame?.nome || 'Exame'}
                              </span>
                              {exame.exame?.codigo && (
                                <span className="text-[9px] text-gray-500 block truncate">{exame.exame.codigo}</span>
                              )}
                            </div>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Área de Resultado - Conteúdo inline */}
              <div className="flex-1 overflow-y-auto p-4 min-w-0">
                {loadingResultado ? (
                  <div className="flex items-center justify-center py-8">
                    <Loader2 className="w-6 h-6 animate-spin text-green-600" />
                    <span className="ml-2 text-sm text-gray-600">Carregando resultado...</span>
                  </div>
                ) : (() => {
                  const exameAtual = solicitacaoResultadoAtualizada || solicitacaoResultado
                  if (!exameAtual) return null
                  
                  return (
                    <div className="space-y-6">
                    {/* Informações do Exame */}
                    <div className="bg-gray-50 rounded-lg p-4 space-y-3">
                      <h3 className="text-sm font-semibold text-gray-900 mb-3">Informações do Exame</h3>
                      <div className="grid grid-cols-2 gap-4 text-sm">
                        <div>
                          <span className="text-gray-600">Paciente:</span>
                          <span className="ml-2 font-medium text-gray-900">{exameAtual.paciente?.nome}</span>
                        </div>
                        <div>
                          <span className="text-gray-600">NIF:</span>
                          <span className="ml-2 font-medium text-gray-900">{exameAtual.paciente?.nif}</span>
                        </div>
                        <div>
                          <span className="text-gray-600">Exame:</span>
                          <span className="ml-2 font-medium text-gray-900">
                            {exameAtual.exame?.nome}
                            {exameAtual.exame?.codigo && ` (${exameAtual.exame.codigo})`}
                          </span>
                        </div>
                        {exameAtual.medico_solicitante && (
                          <div>
                            <span className="text-gray-600">Médico Solicitante:</span>
                            <span className="ml-2 font-medium text-gray-900">{exameAtual.medico_solicitante.nome}</span>
                          </div>
                        )}
                        <div>
                          <span className="text-gray-600">Data Solicitação:</span>
                          <span className="ml-2 font-medium text-gray-900">
                            {formatDate(exameAtual.data_solicitacao, 'dd/MM/yyyy')}
                          </span>
                        </div>
                        {exameAtual.data_realizacao && (
                          <div>
                            <span className="text-gray-600">Data Realização:</span>
                            <span className="ml-2 font-medium text-gray-900">
                              {formatDate(exameAtual.data_realizacao, 'dd/MM/yyyy')}
                            </span>
                          </div>
                        )}
                        {exameAtual.data_resultado && (
                          <div>
                            <span className="text-gray-600">Data Resultado:</span>
                            <span className="ml-2 font-medium text-gray-900">
                              {formatDate(exameAtual.data_resultado, 'dd/MM/yyyy')}
                            </span>
                          </div>
                        )}
                        {exameAtual.urgente && (
                          <div>
                            <span className="px-2 py-1 bg-red-100 text-red-800 rounded text-xs font-medium">
                              Urgente
                            </span>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Resultado */}
                    {exameAtual.resultado || exameAtual.arquivo_resultado ? (
                      <div>
                        <h3 className="text-sm font-semibold text-gray-900 mb-2 flex items-center gap-2">
                          <FileText className="w-4 h-4 text-green-600" />
                          Resultado
                        </h3>
                        {exameAtual.resultado ? (
                          <div className="bg-white border border-gray-200 rounded-lg p-4">
                            <pre className="text-sm text-gray-700 whitespace-pre-wrap font-sans">
                              {exameAtual.resultado}
                            </pre>
                          </div>
                        ) : exameAtual.arquivo_resultado ? (
                          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                            <p className="text-sm text-yellow-800 mb-2">
                              Resultado disponível apenas em arquivo anexado.
                            </p>
                            <a
                              href={`${API_URL.replace('/api', '')}/storage/${exameAtual.arquivo_resultado}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-2 px-3 py-1.5 text-sm bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
                            >
                              <Download className="w-4 h-4" />
                              Baixar Arquivo
                            </a>
                          </div>
                        ) : null}
                      </div>
                    ) : (
                      <div className="text-center py-8 text-gray-500">
                        <FileText className="w-12 h-12 mx-auto mb-3 text-gray-300" />
                        <p className="text-sm">Nenhum resultado disponível ainda.</p>
                      </div>
                    )}

                    {/* Observações */}
                    {exameAtual.observacoes && (
                      <div>
                        <h3 className="text-sm font-semibold text-gray-900 mb-2">Observações</h3>
                        <div className="bg-white border border-gray-200 rounded-lg p-4">
                          <p className="text-sm text-gray-700 whitespace-pre-wrap">
                            {exameAtual.observacoes}
                          </p>
                        </div>
                      </div>
                    )}

                    {/* Arquivo Anexado */}
                    {exameAtual.arquivo_resultado && (
                      <div>
                        <h3 className="text-sm font-semibold text-gray-900 mb-2 flex items-center gap-2">
                          <FileText className="w-4 h-4 text-green-600" />
                          Arquivo Anexado
                        </h3>
                        <div className="bg-white border border-gray-200 rounded-lg p-4 flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <FileText className="w-5 h-5 text-gray-400" />
                            <span className="text-sm text-gray-700">
                              {exameAtual.arquivo_resultado.split('/').pop()}
                            </span>
                          </div>
                          <a
                            href={`${API_URL?.replace('/api', '')}/storage/${exameAtual.arquivo_resultado}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center gap-2 px-3 py-1.5 text-sm bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
                          >
                            <Download className="w-4 h-4" />
                            Baixar
                          </a>
                        </div>
                      </div>
                    )}
                    </div>
                  )
                })()}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Fallback: Se houver apenas um exame, usar modal normal */}
      {showVerResultado && solicitacaoResultado && (!consultaSelecionada || examesComResultado.length <= 1) && (
        <VerResultadoModal
          solicitacao={solicitacaoResultado}
          onClose={() => {
            setShowVerResultado(false)
            setSolicitacaoResultado(null)
            setExamesComResultado([])
            setConsultaSelecionada(null)
          }}
        />
      )}
      
      {/* Modal de Gerar RUPE */}
      {showGerarRupeModal && consultaGerarRupe && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/70 backdrop-blur-sm">
          <div className="bg-white rounded-lg shadow-lg max-w-md w-full p-6 border-t-4 border-green-600">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Gerar RUPE</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Valor da Consulta (AOA) <span className="text-red-500">*</span>
                </label>
                <input
                  type="number"
                  value={rupeData.valor}
                  onChange={(e) => setRupeData({ ...rupeData, valor: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-1 focus:ring-green-500 focus:border-green-500 outline-none text-sm"
                  placeholder="Ex: 100"
                  min="0"
                  step="0.01"
                  required
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Código do Imposto</label>
                <input
                  type="text"
                  value={rupeData.codigo_imposto}
                  onChange={(e) => setRupeData({ ...rupeData, codigo_imposto: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-1 focus:ring-green-500 focus:border-green-500 outline-none text-sm"
                  placeholder="Ex: O01"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Observação</label>
                <textarea
                  value={rupeData.observacao}
                  onChange={(e) => setRupeData({ ...rupeData, observacao: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-1 focus:ring-green-500 focus:border-green-500 outline-none text-sm"
                  rows={3}
                  placeholder="Observações sobre o pagamento..."
                />
              </div>

              {consultaGerarRupe.paciente?.telefone && (
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="enviar_sms_rupe"
                    checked={rupeData.enviar_sms}
                    onChange={(e) => setRupeData({ ...rupeData, enviar_sms: e.target.checked })}
                    className="w-4 h-4 text-green-600 border-gray-300 rounded focus:ring-green-500"
                  />
                  <label htmlFor="enviar_sms_rupe" className="text-sm text-gray-700">
                    Enviar RUPE por SMS ao paciente ({consultaGerarRupe.paciente.telefone})
                  </label>
                </div>
              )}
            </div>
            
            <div className="flex gap-2 mt-6">
              <button
                onClick={() => {
                  setShowGerarRupeModal(false)
                  setConsultaGerarRupe(null)
                  setRupeData({
                    valor: '',
                    codigo_imposto: 'O01',
                    observacao: '',
                    enviar_sms: false,
                  })
                }}
                className="flex-1 px-4 py-2 bg-gray-100 text-gray-700 rounded-lg font-medium hover:bg-gray-200 transition-colors"
              >
                Cancelar
              </button>
              <button
                onClick={handleGerarRupe}
                className="flex-1 px-4 py-2 bg-green-600 text-white rounded-lg font-medium hover:bg-green-700 transition-colors"
              >
                Gerar RUPE
              </button>
            </div>
          </div>
        </div>
      )}
      
      {/* Modal de Atestado */}
      {showAtestadoModal && consultaAtestado && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/70 backdrop-blur-sm">
          <div className="bg-white rounded-lg shadow-lg max-w-md w-full p-6 border-t-4 border-green-600">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Gerar Atestado Médico</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Tipo de Atestado</label>
                <select
                  value={atestadoData.tipo_atestado}
                  onChange={(e) => setAtestadoData({ ...atestadoData, tipo_atestado: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-1 focus:ring-green-500 focus:border-green-500 outline-none text-sm"
                >
                  <option value="saude">Atestado de Saúde</option>
                  <option value="doenca">Atestado de Doença</option>
                  <option value="comparecimento">Atestado de Comparecimento</option>
                </select>
              </div>
              
              {atestadoData.tipo_atestado === 'doenca' && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Dias de Afastamento</label>
                  <input
                    type="number"
                    value={atestadoData.dias_afastamento}
                    onChange={(e) => setAtestadoData({ ...atestadoData, dias_afastamento: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-1 focus:ring-green-500 focus:border-green-500 outline-none text-sm"
                    min="0"
                  />
                </div>
              )}
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">CID (Opcional)</label>
                <input
                  type="text"
                  value={atestadoData.cid}
                  onChange={(e) => setAtestadoData({ ...atestadoData, cid: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-1 focus:ring-green-500 focus:border-green-500 outline-none text-sm"
                  placeholder="Ex: A00.0"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Observações (Opcional)</label>
                <textarea
                  value={atestadoData.observacoes}
                  onChange={(e) => setAtestadoData({ ...atestadoData, observacoes: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-1 focus:ring-green-500 focus:border-green-500 outline-none text-sm"
                  rows={3}
                  placeholder="Observações adicionais..."
                />
              </div>
            </div>
            
            <div className="flex gap-2 mt-6">
              <button
                onClick={async () => {
                  try {
                    const apiUrl = API_URL || 'http://localhost:8001/api'
                    const url = `${apiUrl}/consultas/${consultaAtestado.id}/atestado`
                    
                    // Preparar dados para envio
                    const dataToSend: any = {
                      tipo_atestado: atestadoData.tipo_atestado,
                    }
                    
                    // Adicionar dias_afastamento apenas se não estiver vazio
                    if (atestadoData.dias_afastamento && atestadoData.dias_afastamento.trim() !== '') {
                      dataToSend.dias_afastamento = atestadoData.dias_afastamento
                    }
                    
                    // Adicionar CID apenas se não estiver vazio
                    if (atestadoData.cid && atestadoData.cid.trim() !== '') {
                      dataToSend.cid = atestadoData.cid.trim()
                    }
                    
                    // Adicionar observações apenas se não estiver vazio
                    if (atestadoData.observacoes && atestadoData.observacoes.trim() !== '') {
                      dataToSend.observacoes = atestadoData.observacoes.trim()
                    }
                    
                    const response = await fetch(url, {
                      method: 'POST',
                      headers: {
                        'Authorization': `Bearer ${token}`,
                        'Content-Type': 'application/json',
                      },
                      body: JSON.stringify(dataToSend),
                    })
                    
                    if (response.ok) {
                      const blob = await response.blob()
                      const blobUrl = window.URL.createObjectURL(blob)
                      window.open(blobUrl, '_blank')
                      setTimeout(() => window.URL.revokeObjectURL(blobUrl), 100)
                      setShowAtestadoModal(false)
                      setConsultaAtestado(null)
                      setAtestadoData({
                        tipo_atestado: 'saude',
                        dias_afastamento: '',
                        cid: '',
                        observacoes: '',
                      })
                      toast.success('Atestado gerado!')
                    } else {
                      const errorData = await response.json().catch(() => ({ message: 'Erro ao gerar atestado' }))
                      toast.error(errorData.message || 'Erro ao gerar atestado')
                    }
                  } catch (error) {
                    console.error('Erro ao gerar atestado:', error)
                    toast.error('Erro ao gerar atestado')
                  }
                }}
                className="flex-1 px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors text-sm font-medium"
              >
                Gerar Atestado
              </button>
              <button
                onClick={() => {
                  setShowAtestadoModal(false)
                  setConsultaAtestado(null)
                  setAtestadoData({
                    tipo_atestado: 'saude',
                    dias_afastamento: '',
                    cid: '',
                    observacoes: '',
                  })
                }}
                className="px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition-colors text-sm font-medium"
              >
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Confirmação de SMS */}
      <SmsConfirmDialog
        isOpen={smsConfirmDialog.isOpen}
        onClose={() => {
          setSmsConfirmDialog({
            isOpen: false,
            consultaId: null,
            newStatus: null,
          })
        }}
        onConfirm={(enviarSms) => {
          if (smsConfirmDialog.consultaId && smsConfirmDialog.newStatus) {
            handleStatusChange(smsConfirmDialog.consultaId, smsConfirmDialog.newStatus, enviarSms)
            // Fechar modal de detalhes se estiver aberto
            if (viewingConsulta && viewingConsulta.id === smsConfirmDialog.consultaId) {
              setShowDetails(false)
              setViewingConsulta(null)
            }
          }
        }}
        title={
          smsConfirmDialog.newStatus === 'confirmada'
            ? 'Confirmar Consulta'
            : smsConfirmDialog.newStatus === 'cancelada'
            ? 'Cancelar Consulta'
            : 'Alterar Status'
        }
        message={
          smsConfirmDialog.newStatus === 'confirmada'
            ? 'Deseja enviar SMS de confirmação para o paciente?'
            : smsConfirmDialog.newStatus === 'cancelada'
            ? 'Deseja enviar SMS de cancelamento para o paciente?'
            : 'Deseja enviar SMS para o paciente?'
        }
        pacienteNome={smsConfirmDialog.pacienteNome}
        pacienteTelefone={smsConfirmDialog.pacienteTelefone}
      />

      {/* Modal de Transferência em Massa */}
      {showTransferirMassa && (
        <TransferirConsultasMassaModal
          consultas={sortedConsultas.filter((c) => 
            consultasSelecionadas.has(c.id) && 
            (c.status === 'agendada' || c.status === 'confirmada')
          )}
          onClose={() => setShowTransferirMassa(false)}
          onSuccess={handleTransferirMassaSuccess}
        />
      )}
    </div>
  )
}

