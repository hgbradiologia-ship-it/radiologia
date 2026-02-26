'use client'

import React, { useState, useEffect, useCallback, useMemo } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { API_URL } from '@/config/api'
import { formatDate, formatDateTime } from '@/utils'
import { toast } from '@/components/ui/Toast'
import { Search, Calendar, CheckCircle, DollarSign, Filter, Download, RefreshCw, XCircle, CreditCard, Wallet, FlaskConical, Users, LayoutList, ChevronDown, ChevronUp } from 'lucide-react'
import ConfirmDialog from '@/components/ui/ConfirmDialog'

interface Consulta {
  id: number
  paciente_id: number
  medico_id: number
  data_consulta: string
  hora_consulta: string
  tipo_consulta: string
  status: 'agendada' | 'confirmada' | 'realizada' | 'cancelada'
  rupe_gerado?: boolean
  numero_rupe?: string
  numero_dc?: string
  valor_rupe?: number
  rupe_pago?: boolean
  data_vencimento_rupe?: string
  estado_rupe?: string
  estado_rupe_descricao?: string
  paciente?: {
    id: number
    nome: string
    nif: string
    telefone?: string
    data_nascimento?: string
  }
  medico?: {
    id: number
    nome: string
    especialidade?: string
  }
  hospital?: {
    id: number
    nome: string
  }
}

interface ExameRequisicao {
  id: number | string // Pode ser ID do exame ou bulk_group_id
  bulk_group_id?: string | null
  numero_rupe?: string
  numero_dc?: string
  valor_rupe?: number
  codigo_imposto_rupe?: string
  data_vencimento_rupe?: string
  rupe_gerado?: boolean
  estado_rupe?: string
  data_geracao_rupe?: string
  data_solicitacao?: string
  total_exames: number
  hospital_cobra_exame?: boolean
  paciente?: {
    id: number
    nome: string
    nif: string
    telefone?: string
  }
  exame?: {
    id: number
    nome: string
    codigo?: string
  }
  medico_solicitante?: {
    id: number
    nome: string
    crm?: string
  }
  hospital?: {
    id: number
    nome: string
  }
  consulta?: {
    id: number
    data_consulta?: string
    hora_consulta?: string
  }
  exames?: Array<{
    id: number
    exame?: {
      id: number
      nome: string
      codigo?: string
    }
    status?: string
    urgente?: boolean
  }>
}

export default function FinanceiroTab() {
  const { token, user } = useAuth()
  const [activeTab, setActiveTab] = useState<'consultas' | 'exames'>('consultas')
  const [consultas, setConsultas] = useState<Consulta[]>([])
  const [exames, setExames] = useState<ExameRequisicao[]>([])
  const [loading, setLoading] = useState(true)
  const [loadingExames, setLoadingExames] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')
  const [filters, setFilters] = useState({
    data: '',
    data_inicio: '',
    data_fim: '',
    status: '',
    estado_rupe: '',
  })
  const [sortBy, setSortBy] = useState<{ field: string; direction: 'asc' | 'desc' }>({
    field: 'data_consulta',
    direction: 'asc',
  })
  const [showGerarRupeModal, setShowGerarRupeModal] = useState(false)
  const [consultaGerarRupe, setConsultaGerarRupe] = useState<Consulta | null>(null)
  const [rupeData, setRupeData] = useState({
    valor: '',
    codigo_imposto: 'O01',
    observacao: '',
    enviar_sms: false,
  })
  const [showPagarRupeModal, setShowPagarRupeModal] = useState(false)
  const [consultaPagarRupe, setConsultaPagarRupe] = useState<Consulta | null>(null)
  const [pagarRupeData, setPagarRupeData] = useState({
    balcao_pagamento: '',
    banco_pagamento: '',
    autenticacao: '',
    observacao: '',
  })
  const [hospitalCobraConsulta, setHospitalCobraConsulta] = useState<Map<number, boolean>>(new Map())
  const [hospitalCobraExame, setHospitalCobraExame] = useState<Map<number, boolean>>(new Map())
  const [showPagarRupeExameModal, setShowPagarRupeExameModal] = useState(false)
  const [showConfirmarExameModal, setShowConfirmarExameModal] = useState(false)
  const [exameConfirmar, setExameConfirmar] = useState<ExameRequisicao | null>(null)
  const [examePagarRupe, setExamePagarRupe] = useState<ExameRequisicao | null>(null)
  const [pagarRupeExameData, setPagarRupeExameData] = useState({
    balcao_pagamento: '',
    banco_pagamento: '',
    autenticacao: '',
    observacao: '',
  })
  const [gruposExpandidos, setGruposExpandidos] = useState<Set<string>>(new Set())

  const fetchExames = useCallback(async () => {
    if (!token) {
      setLoadingExames(false)
      return
    }
    
    try {
      setLoadingExames(true)
      const params = new URLSearchParams()
      if (searchTerm) params.append('search', searchTerm)
      if (filters.data_inicio) params.append('data_inicio', filters.data_inicio)
      if (filters.data_fim) params.append('data_fim', filters.data_fim)
      if (filters.estado_rupe) params.append('estado_rupe', filters.estado_rupe)
      if (filters.status) params.append('status', filters.status)
      params.append('_t', Date.now().toString())

      const url = `${API_URL}/solicitacoes-exames-rupe${params.toString() ? '?' + params.toString() : ''}`
      
      const response = await fetch(url, {
        headers: { 
          Authorization: `Bearer ${token}`,
          'Cache-Control': 'no-cache',
        },
      })

      if (response.ok) {
        const data = await response.json()
        const examesData = data.data || []
        setExames(examesData)
      } else {
        const errorData = await response.json().catch(() => ({ message: 'Erro ao buscar exames' }))
        toast.error(errorData.message || 'Erro ao buscar exames')
        setExames([])
      }
    } catch (error: any) {
      console.error('Erro ao buscar exames:', error)
      toast.error('Erro ao buscar exames')
      setExames([])
    } finally {
      setLoadingExames(false)
    }
  }, [token, searchTerm, filters.data_inicio, filters.data_fim, filters.estado_rupe, filters.status, toast])

  const fetchConsultas = useCallback(async () => {
    if (!token) {
      setLoading(false)
      return
    }
    
    try {
      setLoading(true)
      const params = new URLSearchParams()
      if (searchTerm) params.append('search', searchTerm)
      if (filters.data) params.append('data', filters.data)
      if (filters.data_inicio) params.append('data_inicio', filters.data_inicio)
      if (filters.data_fim) params.append('data_fim', filters.data_fim)
      if (filters.status) params.append('status', filters.status)
      if (filters.estado_rupe) params.append('estado_rupe', filters.estado_rupe)
      // Contabilista vê consultas agendadas e confirmadas
      // Não enviar filtro de status padrão se não especificado, o backend já filtra corretamente
      params.append('per_page', '10000')
      // Adicionar timestamp para evitar cache
      params.append('_t', Date.now().toString())

      const url = `${API_URL}/consultas${params.toString() ? '?' + params.toString() : ''}`
      
      const response = await fetch(url, {
        headers: { 
          Authorization: `Bearer ${token}`,
          'Cache-Control': 'no-cache',
        },
      })

      if (response.ok) {
        const data = await response.json()
        const consultasData = data.data || data || []
        
        // Normalizar campos RUPE - garantir valores booleanos e strings corretos
        const normalizedConsultas = consultasData.map((consulta: any) => {
          // Normalizar campos booleanos
          consulta.rupe_gerado = consulta.rupe_gerado === true || consulta.rupe_gerado === 1 || consulta.rupe_gerado === '1';
          consulta.rupe_pago = consulta.rupe_pago === true || consulta.rupe_pago === 1 || consulta.rupe_pago === '1';
          
          // Normalizar campos de string
          consulta.numero_rupe = consulta.numero_rupe || null;
          consulta.numero_dc = consulta.numero_dc || null;
          consulta.valor_rupe = consulta.valor_rupe || null;
          consulta.estado_rupe = consulta.estado_rupe || null;
          consulta.estado_rupe_descricao = consulta.estado_rupe_descricao || null;
          
          return consulta;
        });
        
        // O backend já faz o filtro de 2 dias e por hospital para contabilistas
        // Apenas usar os dados recebidos do backend
        setConsultas(normalizedConsultas)
      } else if (response.status === 403) {
        toast.error('Acesso negado. Você não tem permissão para ver consultas.')
      } else if (response.status === 401) {
        toast.error('Sessão expirada. Por favor, faça login novamente.')
      } else {
        const errorData = await response.json().catch(() => ({}))
        toast.error(errorData.message || 'Erro ao carregar consultas')
      }
    } catch (error: any) {
      console.error('Erro ao buscar consultas:', error)
      toast.error('Erro ao carregar consultas')
    } finally {
      setLoading(false)
    }
  }, [token, searchTerm, filters.data, filters.data_inicio, filters.data_fim, filters.status, filters.estado_rupe])

  useEffect(() => {
    if (token) {
      if (activeTab === 'consultas') {
        fetchConsultas()
      } else if (activeTab === 'exames') {
        fetchExames()
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, activeTab, searchTerm, filters.data, filters.data_inicio, filters.data_fim, filters.status, filters.estado_rupe])

  // Buscar configuração de hospital_cobra_consulta para cada hospital único
  useEffect(() => {
    const buscarConfiguracaoHospitalCobra = async () => {
      if (!token || consultas.length === 0) return

      const hospitalIds = new Set<number>()
      consultas.forEach(consulta => {
        if (consulta.hospital?.id) {
          hospitalIds.add(consulta.hospital.id)
        }
      })

      if (hospitalIds.size === 0) return

      // Verificar quais hospitais já foram buscados
      const hospitalIdsParaBuscar = Array.from(hospitalIds).filter(id => !hospitalCobraConsulta.has(id))
      
      if (hospitalIdsParaBuscar.length === 0) return

      try {
        const promises = hospitalIdsParaBuscar.map(async (hospitalId) => {
          try {
            const response = await fetch(
              `${API_URL}/configuracoes-sistema/hospital_cobra_consulta?hospital_id=${hospitalId}`,
              {
                headers: { Authorization: `Bearer ${token}` },
              }
            )
            if (response.ok) {
              const data = await response.json()
              const valor = data.valor ?? data
              const hospitalCobra = valor === true || valor === 'true' || valor === '1' || valor === 1 || valor === 'True'
              return { hospitalId, hospitalCobra }
            }
            return { hospitalId, hospitalCobra: false }
          } catch (error) {
            console.error(`Erro ao buscar configuração para hospital ${hospitalId}:`, error)
            return { hospitalId, hospitalCobra: false }
          }
        })

        const resultados = await Promise.all(promises)
        setHospitalCobraConsulta((atual) => {
          const atualizado = new Map(atual)
          resultados.forEach(({ hospitalId, hospitalCobra }) => {
            atualizado.set(hospitalId, hospitalCobra)
          })
          return atualizado
        })
      } catch (error) {
        console.error('Erro ao buscar configurações de hospital:', error)
      }
    }

    buscarConfiguracaoHospitalCobra()
  }, [token, consultas.length])

  // Buscar configuração de hospital_cobra_exame para cada hospital único
  useEffect(() => {
    const buscarConfiguracaoHospitalCobraExame = async () => {
      if (!token || exames.length === 0) return

      const hospitalIds = new Set<number>()
      exames.forEach(exame => {
        if (exame.hospital?.id) {
          hospitalIds.add(exame.hospital.id)
        }
      })

      if (hospitalIds.size === 0) return

      // Verificar quais hospitais já foram buscados
      const hospitalIdsParaBuscar = Array.from(hospitalIds).filter(id => !hospitalCobraExame.has(id))
      
      if (hospitalIdsParaBuscar.length === 0) return

      try {
        const promises = hospitalIdsParaBuscar.map(async (hospitalId) => {
          try {
            const response = await fetch(
              `${API_URL}/configuracoes-sistema/hospital_cobra_exame?hospital_id=${hospitalId}`,
              {
                headers: { Authorization: `Bearer ${token}` },
              }
            )
            if (response.ok) {
              const data = await response.json()
              const valor = data.valor ?? data
              const hospitalCobra = valor === true || valor === 'true' || valor === '1' || valor === 1 || valor === 'True'
              return { hospitalId, hospitalCobra }
            }
            return { hospitalId, hospitalCobra: false }
          } catch (error) {
            console.error(`Erro ao buscar configuração hospital_cobra_exame para hospital ${hospitalId}:`, error)
            return { hospitalId, hospitalCobra: false }
          }
        })

        const resultados = await Promise.all(promises)
        setHospitalCobraExame((atual) => {
          const atualizado = new Map(atual)
          resultados.forEach(({ hospitalId, hospitalCobra }) => {
            atualizado.set(hospitalId, hospitalCobra)
          })
          return atualizado
        })
      } catch (error) {
        console.error('Erro ao buscar configurações de hospital_cobra_exame:', error)
      }
    }

    buscarConfiguracaoHospitalCobraExame()
  }, [token, exames.length, hospitalCobraExame])



  const handleConfirmarConsulta = async (consultaId: number) => {
    try {
      const response = await fetch(`${API_URL}/consultas/${consultaId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status: 'confirmada' }),
      })

      if (response.ok) {
        const responseData = await response.json().catch(() => null)
        console.log('Resposta completa do backend:', responseData)
        
        // O backend retorna { message: "...", data: {...} }
        const consultaAtualizada = responseData?.data || responseData || null
        
        console.log('Consulta extraída:', consultaAtualizada)
        
        // Verificar se o backend realmente retornou status confirmada
        if (consultaAtualizada && consultaAtualizada.status !== 'confirmada') {
          console.warn('Backend retornou status diferente de confirmada:', consultaAtualizada.status)
        }
        
        // Atualizar a consulta localmente imediatamente
        setConsultas(prevConsultas => {
          return prevConsultas.map(consulta => {
            if (consulta.id === consultaId) {
              if (consultaAtualizada && consultaAtualizada.id) {
                // Backend retorna a consulta dentro de data
                // Normalizar campos RUPE
                const rupeGerado = consultaAtualizada.rupe_gerado === true || consultaAtualizada.rupe_gerado === 1 || consultaAtualizada.rupe_gerado === '1'
                const rupePago = consultaAtualizada.rupe_pago === true || consultaAtualizada.rupe_pago === 1 || consultaAtualizada.rupe_pago === '1'
                
                const atualizada = {
                  ...consulta,
                  ...consultaAtualizada,
                  status: (consultaAtualizada.status || 'confirmada') as const,
                  rupe_gerado: rupeGerado,
                  rupe_pago: rupePago,
                  numero_rupe: consultaAtualizada.numero_rupe || null,
                  numero_dc: consultaAtualizada.numero_dc || null,
                  valor_rupe: consultaAtualizada.valor_rupe || null,
                  estado_rupe: consultaAtualizada.estado_rupe || null,
                  estado_rupe_descricao: consultaAtualizada.estado_rupe_descricao || null,
                }
                console.log('Consulta atualizada localmente:', atualizada)
                return atualizada
              } else {
                // Fallback: apenas atualizar status
                const atualizada = { ...consulta, status: 'confirmada' as const }
                console.log('Consulta atualizada (fallback):', atualizada)
                return atualizada
              }
            }
            return consulta
          })
        })
        
        toast.success('Consulta confirmada com sucesso!')
        
        // Se houver filtro de status "agendada", remover para mostrar consultas confirmadas também
        if (filters.status === 'agendada') {
          setFilters({ ...filters, status: '' })
        }
        
        // Não buscar novamente imediatamente - confiar na atualização local
        // A busca será feita naturalmente quando necessário (mudança de filtros, etc)
        // Isso evita que dados antigos do backend sobrescrevam a atualização local
      } else {
        const errorData = await response.json().catch(() => ({}))
        console.error('Erro ao confirmar consulta:', errorData)
        
        // Exibir mensagem de erro mais detalhada
        if (errorData.errors && errorData.errors.status) {
          const errorMessage = Array.isArray(errorData.errors.status) 
            ? errorData.errors.status[0] 
            : errorData.errors.status
          toast.error(errorMessage || errorData.message || 'Erro ao confirmar consulta')
        } else if (errorData.errors && errorData.errors.rupe_estado) {
          const errorMessage = Array.isArray(errorData.errors.rupe_estado)
            ? errorData.errors.rupe_estado[0]
            : errorData.errors.rupe_estado
          toast.error(errorMessage || errorData.message || 'Erro ao confirmar consulta')
        } else {
          toast.error(errorData.message || 'Erro ao confirmar consulta')
        }
      }
    } catch (error) {
      console.error('Erro ao confirmar consulta:', error)
      toast.error('Erro ao confirmar consulta')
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
          enviar_sms: true, // Sempre enviar SMS automaticamente
        }),
      })

      if (response.ok) {
        const data = await response.json()
        toast.success('RUPE gerado com sucesso!')
        if (consultaGerarRupe.paciente?.telefone) {
          toast.success('SMS enviado automaticamente ao paciente com os dados do RUPE')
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

  const handlePagarRupe = async () => {
    if (!consultaPagarRupe) return

    try {
      const response = await fetch(`${API_URL}/consultas/${consultaPagarRupe.id}/pagar-rupe`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          balcao_pagamento: pagarRupeData.balcao_pagamento || '',
          banco_pagamento: pagarRupeData.banco_pagamento || '',
          autenticacao: pagarRupeData.autenticacao || '',
          observacao: pagarRupeData.observacao || 'Pagamento realizado',
        }),
      })

      if (response.ok) {
        const data = await response.json()
        toast.success('RUPE pago com sucesso!')
        setShowPagarRupeModal(false)
        setConsultaPagarRupe(null)
        setPagarRupeData({
          balcao_pagamento: '',
          banco_pagamento: '',
          autenticacao: '',
          observacao: '',
        })
        fetchConsultas()
      } else {
        const errorData = await response.json().catch(() => ({ message: 'Erro ao pagar RUPE' }))
        const errorMessage = errorData.message || errorData.error || 'Erro ao pagar RUPE'
        const errorDetails = errorData.errors ? Object.values(errorData.errors).flat().join(', ') : ''
        toast.error(errorDetails ? `${errorMessage}: ${errorDetails}` : errorMessage)
        console.error('Erro ao pagar RUPE:', errorData)
      }
    } catch (error) {
      console.error('Erro ao pagar RUPE:', error)
      toast.error('Erro ao pagar RUPE')
    }
  }

  const handlePagarRupeExame = async () => {
    if (!examePagarRupe) return

    try {
      const response = await fetch(`${API_URL}/solicitacoes-exames/${examePagarRupe.id}/pagar-rupe`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          balcao_pagamento: pagarRupeExameData.balcao_pagamento || '',
          banco_pagamento: pagarRupeExameData.banco_pagamento || '',
          autenticacao: pagarRupeExameData.autenticacao || '',
          observacao: pagarRupeExameData.observacao || 'Pagamento realizado',
        }),
      })

      if (response.ok) {
        const data = await response.json()
        toast.success('RUPE do exame pago com sucesso!')
        setShowPagarRupeExameModal(false)
        setExamePagarRupe(null)
        setPagarRupeExameData({
          balcao_pagamento: '',
          banco_pagamento: '',
          autenticacao: '',
          observacao: '',
        })
        fetchExames()
      } else {
        const errorData = await response.json().catch(() => ({ message: 'Erro ao pagar RUPE do exame' }))
        const errorMessage = errorData.message || errorData.error || 'Erro ao pagar RUPE do exame'
        const errorDetails = errorData.errors ? Object.values(errorData.errors).flat().join(', ') : ''
        toast.error(errorDetails ? `${errorMessage}: ${errorDetails}` : errorMessage)
        console.error('Erro ao pagar RUPE do exame:', errorData)
      }
    } catch (error) {
      console.error('Erro ao pagar RUPE do exame:', error)
      toast.error('Erro ao pagar RUPE do exame')
    }
  }

  const handleConfirmarExame = async () => {
    if (!exameConfirmar) return

    try {
      // Para exames sem RUPE, usar o mesmo endpoint de pagar RUPE
      // O backend detecta automaticamente se o hospital não cobra e apenas confirma
      const response = await fetch(`${API_URL}/solicitacoes-exames/${exameConfirmar.id}/pagar-rupe`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          balcao_pagamento: '',
          banco_pagamento: '',
          autenticacao: '',
          observacao: 'Exame confirmado no financeiro (hospital não cobra)',
        }),
      })

      if (response.ok) {
        const data = await response.json()
        toast.success('Exame confirmado com sucesso! Disponível no laboratório.')
        setShowConfirmarExameModal(false)
        setExameConfirmar(null)
        fetchExames()
      } else {
        const errorData = await response.json().catch(() => ({ message: 'Erro ao confirmar exame' }))
        const errorMessage = errorData.message || errorData.error || 'Erro ao confirmar exame'
        toast.error(errorMessage)
        console.error('Erro ao confirmar exame:', errorData)
      }
    } catch (error) {
      console.error('Erro ao confirmar exame:', error)
      toast.error('Erro ao confirmar exame')
    }
  }

  // Filtrar e ordenar exames
  const examesFiltrados = useMemo(() => {
    if (activeTab !== 'exames') return []
    
    let filtrados = [...exames]

    if (searchTerm) {
      const term = searchTerm.toLowerCase()
      filtrados = filtrados.filter(e =>
        e.paciente?.nome.toLowerCase().includes(term) ||
        e.paciente?.nif.toLowerCase().includes(term) ||
        e.exame?.nome.toLowerCase().includes(term) ||
        e.numero_rupe?.toLowerCase().includes(term) ||
        e.numero_dc?.toLowerCase().includes(term)
      )
    }

    if (filters.data_inicio) {
      filtrados = filtrados.filter(e => {
        if (!e.data_geracao_rupe) return false
        const dataRupe = new Date(e.data_geracao_rupe)
        const dataInicio = new Date(filters.data_inicio)
        dataInicio.setHours(0, 0, 0, 0)
        return dataRupe >= dataInicio
      })
    }

    if (filters.data_fim) {
      filtrados = filtrados.filter(e => {
        if (!e.data_geracao_rupe) return false
        const dataRupe = new Date(e.data_geracao_rupe)
        const dataFim = new Date(filters.data_fim)
        dataFim.setHours(23, 59, 59, 999)
        return dataRupe <= dataFim
      })
    }

    if (filters.estado_rupe) {
      filtrados = filtrados.filter(e => {
        if (filters.estado_rupe === 'sem_rupe') {
          return !e.rupe_gerado && !e.numero_rupe
        }
        return e.estado_rupe === filters.estado_rupe && (e.rupe_gerado || e.numero_rupe)
      })
    }

    if (filters.status) {
      filtrados = filtrados.filter(e => e.status === filters.status)
    }

    // Ordenar
    filtrados.sort((a, b) => {
      const aValue = a[sortBy.field as keyof Exame]
      const bValue = b[sortBy.field as keyof Exame]
      
      if (sortBy.field === 'data_geracao_rupe' || sortBy.field === 'data_solicitacao') {
        const aDate = aValue ? new Date(aValue as string).getTime() : 0
        const bDate = bValue ? new Date(bValue as string).getTime() : 0
        return sortBy.direction === 'asc' ? aDate - bDate : bDate - aDate
      }
      
      if (aValue < bValue) return sortBy.direction === 'asc' ? -1 : 1
      if (aValue > bValue) return sortBy.direction === 'asc' ? 1 : -1
      return 0
    })

    return filtrados
  }, [activeTab, exames, searchTerm, filters.data_inicio, filters.data_fim, filters.estado_rupe, filters.status, sortBy])

  // Agrupar exames por paciente para resumo financeiro
  const examesAgrupadosPorPaciente = useMemo(() => {
    if (activeTab !== 'exames') return []
    
    const grupos: { [key: string]: {
      paciente: { id: number; nome: string; nif: string }
      exames: Exame[]
      totalExames: number
      totalValor: number
      totalEmitidos: number
      totalPagos: number
      totalPendentes: number
    } } = {}
    
    examesFiltrados.forEach((exame) => {
      const pacienteId = exame.paciente?.id?.toString() || 'sem-paciente'
      const pacienteNome = exame.paciente?.nome || 'Sem Paciente'
      const pacienteNif = exame.paciente?.nif || '-'
      const key = `${pacienteId}-${pacienteNome}`
      
      if (!grupos[key]) {
        grupos[key] = {
          paciente: {
            id: exame.paciente?.id || 0,
            nome: pacienteNome,
            nif: pacienteNif,
          },
          exames: [],
          totalExames: 0,
          totalValor: 0,
          totalEmitidos: 0,
          totalPagos: 0,
          totalPendentes: 0,
        }
      }
      
      grupos[key].exames.push(exame)
      grupos[key].totalExames++
      grupos[key].totalValor += Number(exame.valor_rupe || 0)
      
      const estadoRupe = exame.estado_rupe || 'E'
      if (estadoRupe === 'E') grupos[key].totalEmitidos++
      if (estadoRupe === 'P') grupos[key].totalPagos++
      if (estadoRupe === 'E') grupos[key].totalPendentes++
    })
    
    return Object.values(grupos)
  }, [activeTab, examesFiltrados])

  // Filtrar e ordenar consultas
  const consultasFiltradas = useMemo(() => {
    if (activeTab !== 'consultas') return []
    
    let filtradas = [...consultas]

    if (searchTerm) {
      const term = searchTerm.toLowerCase()
      filtradas = filtradas.filter(c =>
        c.paciente?.nome.toLowerCase().includes(term) ||
        c.paciente?.nif.toLowerCase().includes(term) ||
        c.medico?.nome.toLowerCase().includes(term)
      )
    }

    if (filters.data_inicio) {
      filtradas = filtradas.filter(c => {
        const dataConsulta = new Date(c.data_consulta)
        const dataInicio = new Date(filters.data_inicio)
        dataInicio.setHours(0, 0, 0, 0)
        return dataConsulta >= dataInicio
      })
    }

    if (filters.data_fim) {
      filtradas = filtradas.filter(c => {
        const dataConsulta = new Date(c.data_consulta)
        const dataFim = new Date(filters.data_fim)
        dataFim.setHours(23, 59, 59, 999)
        return dataConsulta <= dataFim
      })
    }

    if (filters.status) {
      filtradas = filtradas.filter(c => c.status === filters.status)
    }

    if (filters.estado_rupe) {
      filtradas = filtradas.filter(c => {
        if (filters.estado_rupe === 'sem_rupe') {
          return !c.rupe_gerado && !c.numero_rupe
        }
        const estadoRupe = c.estado_rupe || (c.rupe_pago ? 'P' : null)
        return estadoRupe === filters.estado_rupe && (c.rupe_gerado || c.numero_rupe)
      })
    }

    // Ordenar
    filtradas.sort((a, b) => {
      const aValue = a[sortBy.field as keyof Consulta]
      const bValue = b[sortBy.field as keyof Consulta]
      
      if (sortBy.field === 'data_consulta') {
        const aDate = new Date(a.data_consulta).getTime()
        const bDate = new Date(b.data_consulta).getTime()
        return sortBy.direction === 'asc' ? aDate - bDate : bDate - aDate
      }
      
      if (aValue < bValue) return sortBy.direction === 'asc' ? -1 : 1
      if (aValue > bValue) return sortBy.direction === 'asc' ? 1 : -1
      return 0
    })

    return filtradas
  }, [activeTab, consultas, searchTerm, filters.data_inicio, filters.data_fim, filters.status, filters.estado_rupe, sortBy])

  // Sem paginação - mostrar todas as consultas
  const consultasPaginas = consultasFiltradas

  const gerarPDFListagem = async () => {
    try {
      if (!token) {
        toast.error('Token de autenticação não encontrado')
        return
      }

      const apiUrl = API_URL || 'http://localhost:8001/api'
      const params = new URLSearchParams()
      
      // Aplicar filtros atuais
      if (filters.data) {
        params.append('data', filters.data)
      }
      if (filters.data_inicio) {
        params.append('data_inicio', filters.data_inicio)
      }
      if (filters.data_fim) {
        params.append('data_fim', filters.data_fim)
      }
      if (filters.status) {
        params.append('status', filters.status)
      }
      if (filters.estado_rupe) {
        params.append('estado_rupe', filters.estado_rupe)
      }
      
      if (searchTerm) {
        params.append('search', searchTerm)
      }

      const url = `${apiUrl}/consultas/listagem-financeiro/pdf?${params.toString()}`
      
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

  const exportarParaCSV = () => {
    if (activeTab !== 'consultas' || !consultasFiltradas || consultasFiltradas.length === 0) {
      return
    }
    
    const headers = ['Data', 'Paciente', 'NIF', 'Médico', 'RUPE', 'Estado RUPE']
    const rows = consultasFiltradas.map((c: Consulta) => {
      let estadoRupe = '-'
      if (c.rupe_gerado) {
        const estado = c.estado_rupe || (c.rupe_pago ? 'P' : 'E')
        if (estado === 'P') estadoRupe = 'PAGA'
        else if (estado === 'E') estadoRupe = 'EMITIDA'
        else if (estado === 'C') estadoRupe = 'CANCELADA'
        else if (estado === 'A') estadoRupe = 'ANULADA'
        else estadoRupe = c.estado_rupe_descricao || 'Desconhecido'
      }
      
      return [
        formatDate(c.data_consulta),
        c.paciente?.nome || '',
        c.paciente?.nif || '',
        c.medico?.nome || '',
        c.numero_rupe || 'Não gerado',
        estadoRupe
      ]
    })

    const csvContent = [
      headers.join(','),
      ...rows.map(row => row.map(cell => `"${cell}"`).join(','))
    ].join('\n')

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const link = document.createElement('a')
    const url = URL.createObjectURL(blob)
    link.setAttribute('href', url)
    link.setAttribute('download', `consultas-financeiro-${new Date().toISOString().split('T')[0]}.csv`)
    link.style.visibility = 'hidden'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="bg-white rounded-lg border-2 border-gray-200 p-4 shadow-sm">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
              <DollarSign className="w-7 h-7 text-green-600" />
              Módulo Financeiro
            </h1>
            <p className="text-sm text-gray-600 mt-1">
              Gerencie consultas e exames com RUPEs
              {user?.hospital && (
                <span className="ml-2 px-2 py-0.5 bg-green-100 text-green-800 rounded text-xs font-medium">
                  {user.hospital.nome}
                </span>
              )}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {activeTab === 'consultas' && (
              <>
                <button
                  onClick={gerarPDFListagem}
                  disabled={consultasFiltradas.length === 0}
                  className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-2 ${
                    consultasFiltradas.length === 0
                      ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                      : 'bg-blue-600 text-white hover:bg-blue-700'
                  }`}
                  title={`Gerar PDF de ${consultasFiltradas.length} consulta(s)`}
                >
                  <Download className="w-4 h-4" />
                  PDF Listagem
                </button>
                <button
                  onClick={exportarParaCSV}
                  disabled={consultasFiltradas.length === 0}
                  className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-2 ${
                    consultasFiltradas.length === 0
                      ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                      : 'bg-green-600 text-white hover:bg-green-700'
                  }`}
                  title={`Exportar ${consultasFiltradas.length} consulta(s) para CSV`}
                >
                  <Download className="w-4 h-4" />
                  Exportar CSV
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="bg-white rounded-lg border-2 border-gray-200 shadow-sm">
        <div className="flex border-b border-gray-200">
          <button
            onClick={() => setActiveTab('consultas')}
            className={`flex-1 px-6 py-3 text-sm font-medium transition-colors flex items-center justify-center gap-2 ${
              activeTab === 'consultas'
                ? 'bg-green-50 text-green-700 border-b-2 border-green-600'
                : 'text-gray-600 hover:bg-gray-50'
            }`}
          >
            <Calendar className="w-5 h-5" />
            Consultas
            {consultasFiltradas.length > 0 && (
              <span className="ml-2 px-2 py-0.5 bg-green-100 text-green-800 rounded-full text-xs font-semibold">
                {consultasFiltradas.length}
              </span>
            )}
          </button>
          <button
            onClick={() => setActiveTab('exames')}
            className={`flex-1 px-6 py-3 text-sm font-medium transition-colors flex items-center justify-center gap-2 ${
              activeTab === 'exames'
                ? 'bg-green-50 text-green-700 border-b-2 border-green-600'
                : 'text-gray-600 hover:bg-gray-50'
            }`}
          >
            <FlaskConical className="w-5 h-5" />
            Exames
            {examesFiltrados.length > 0 && (
              <span className="ml-2 px-2 py-0.5 bg-green-100 text-green-800 rounded-full text-xs font-semibold">
                {examesFiltrados.length}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Filtros */}
      <div className="bg-white rounded-lg border-2 border-gray-200 p-3 shadow-sm">
        <div className="space-y-3">
          {/* Linha 1: Pesquisa */}
          <div className="flex items-center gap-2">
            <Search className="w-4 h-4 text-gray-500" />
            <span className="text-sm font-medium text-gray-700 whitespace-nowrap">Pesquisar:</span>
            <div className="relative flex-1">
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value)
                }}
                placeholder={activeTab === 'consultas' ? "Nome do paciente, NIF ou médico..." : "Nome do paciente, NIF, exame ou RUPE..."}
                className="w-full pl-8 pr-8 py-1.5 border border-gray-300 rounded-lg focus:ring-1 focus:ring-green-500 focus:border-green-500 outline-none text-sm"
              />
              <Search className="absolute left-2 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
              {searchTerm && (
                <button
                  onClick={() => {
                    setSearchTerm('')
                  }}
                  className="absolute right-2 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  title="Limpar pesquisa"
                >
                  <XCircle className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {/* Linha 2: Filtros de Data e Status */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <Filter className="w-4 h-4 text-gray-500" />
              <span className="text-sm font-medium text-gray-700 whitespace-nowrap">Data:</span>
              <input
                type="date"
                value={filters.data}
                onChange={(e) => {
                  setFilters({ ...filters, data: e.target.value, data_inicio: '', data_fim: '' })
                }}
                className="px-3 py-1.5 border border-gray-300 rounded-lg focus:ring-1 focus:ring-green-500 focus:border-green-500 outline-none text-sm"
                title="Filtrar por data específica"
              />
            </div>

            <div className="flex items-center gap-2">
              <span className="text-sm font-medium text-gray-700 whitespace-nowrap">De:</span>
              <input
                type="date"
                value={filters.data_inicio}
                onChange={(e) => {
                  setFilters({ ...filters, data_inicio: e.target.value, data: '' })
                }}
                className="px-3 py-1.5 border border-gray-300 rounded-lg focus:ring-1 focus:ring-green-500 focus:border-green-500 outline-none text-sm"
                title="Data inicial do intervalo"
              />
            </div>

            <div className="flex items-center gap-2">
              <span className="text-sm font-medium text-gray-700 whitespace-nowrap">Até:</span>
              <input
                type="date"
                value={filters.data_fim}
                onChange={(e) => {
                  setFilters({ ...filters, data_fim: e.target.value, data: '' })
                }}
                className="px-3 py-1.5 border border-gray-300 rounded-lg focus:ring-1 focus:ring-green-500 focus:border-green-500 outline-none text-sm"
                title="Data final do intervalo"
              />
            </div>

            <div className="flex items-center gap-2">
              <span className="text-sm font-medium text-gray-700 whitespace-nowrap">Status:</span>
              <select
                value={filters.status}
                onChange={(e) => {
                  setFilters({ ...filters, status: e.target.value })
                }}
                className="px-3 py-1.5 border border-gray-300 rounded-lg focus:ring-1 focus:ring-green-500 focus:border-green-500 outline-none text-sm"
              >
                <option value="">Todos</option>
                {activeTab === 'consultas' ? (
                  <>
                    <option value="agendada">Agendada</option>
                    <option value="confirmada">Confirmada</option>
                    <option value="realizada">Realizada</option>
                    <option value="cancelada">Cancelada</option>
                  </>
                ) : (
                  <>
                    <option value="solicitado_medico">Solicitado</option>
                    <option value="aceite_laboratorio">Aceito</option>
                    <option value="agendado_laboratorio">Agendado</option>
                    <option value="em_processamento">Em Processamento</option>
                    <option value="concluido">Concluído</option>
                    <option value="cancelado">Cancelado</option>
                  </>
                )}
              </select>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-sm font-medium text-gray-700 whitespace-nowrap">Estado RUPE:</span>
              <select
                value={filters.estado_rupe}
                onChange={(e) => {
                  setFilters({ ...filters, estado_rupe: e.target.value })
                }}
                className="px-3 py-1.5 border border-gray-300 rounded-lg focus:ring-1 focus:ring-green-500 focus:border-green-500 outline-none text-sm"
              >
                <option value="">Todos</option>
                <option value="E">EMITIDA</option>
                <option value="P">PAGA</option>
                <option value="C">CANCELADA</option>
                <option value="A">ANULADA</option>
                <option value="sem_rupe">Sem RUPE</option>
              </select>
            </div>

            {(filters.data || filters.data_inicio || filters.data_fim || filters.status || filters.estado_rupe) && (
              <button
                onClick={() => {
                  setFilters({ data: '', data_inicio: '', data_fim: '', status: '', estado_rupe: '' })
                }}
                className="text-xs text-gray-500 hover:text-gray-700 flex items-center gap-1 px-2 py-1 border border-gray-300 rounded-lg hover:bg-gray-50"
              >
                <XCircle className="w-3.5 h-3.5" />
                Limpar Filtros
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Estatísticas */}
      <div className="bg-white rounded-lg border-2 border-gray-200 p-4 shadow-sm">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-gray-600">
              Total de {activeTab === 'consultas' ? 'Consultas' : 'Exames'}
            </p>
            <p className="text-2xl font-bold text-gray-900">
              {activeTab === 'consultas' ? consultasFiltradas.length : examesFiltrados.length}
            </p>
          </div>
          {activeTab === 'consultas' ? (
            <Calendar className="w-8 h-8 text-blue-600" />
          ) : (
            <FlaskConical className="w-8 h-8 text-green-600" />
          )}
        </div>
      </div>

      {/* Conteúdo das Tabs */}
      {activeTab === 'consultas' ? (
        <>
          {/* Tabela de Consultas */}
          {loading ? (
            <div className="text-center py-8">
              <div className="inline-block animate-spin rounded-full h-8 w-8 border-2 border-green-600 border-t-transparent"></div>
              <p className="mt-2 text-sm text-gray-600">Carregando...</p>
            </div>
          ) : consultasPaginas.length === 0 ? (
            <div className="bg-white rounded-lg border-2 border-gray-200 p-8 text-center shadow-sm">
              <p className="text-gray-600 mb-2">Nenhuma consulta encontrada</p>
            </div>
          ) : (
            <div className="bg-white rounded-lg border-2 border-gray-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer"
                      onClick={() => setSortBy({ field: 'data_consulta', direction: sortBy.field === 'data_consulta' && sortBy.direction === 'asc' ? 'desc' : 'asc' })}>
                    <div className="flex items-center gap-1">
                      DATA
                      {sortBy.field === 'data_consulta' && (sortBy.direction === 'asc' ? '↑' : '↓')}
                    </div>
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">PACIENTE</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">NIF</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">MÉDICO</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">STATUS</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">RUPE</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">ESTADO RUPE</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider min-w-[300px]">AÇÕES</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {consultasPaginas.map((consulta) => (
                  <tr key={consulta.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-900">
                      {formatDate(consulta.data_consulta)}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-900">
                      {consulta.paciente?.nome || '-'}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600">
                      {consulta.paciente?.nif || '-'}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-900">
                      {consulta.medico?.nome || '-'}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className={`px-2 py-1 inline-flex text-xs leading-5 font-semibold rounded-full ${
                        consulta.status === 'agendada' ? 'bg-yellow-100 text-yellow-800' :
                        consulta.status === 'confirmada' ? 'bg-blue-100 text-blue-800' :
                        consulta.status === 'realizada' ? 'bg-green-100 text-green-800' :
                        'bg-red-100 text-red-800'
                      }`}>
                        {consulta.status === 'agendada' ? 'Agendada' :
                         consulta.status === 'confirmada' ? 'Confirmada' :
                         consulta.status === 'realizada' ? 'Realizada' : 'Cancelada'}
                      </span>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-sm">
                      {consulta.rupe_gerado && consulta.numero_rupe ? (
                        <span className="text-gray-900 font-medium">{consulta.numero_rupe}</span>
                      ) : (
                        <span className="text-gray-400 text-xs">Não gerado</span>
                      )}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {(consulta.rupe_gerado || consulta.numero_rupe) ? (
                        (() => {
                          const estado = consulta.estado_rupe || (consulta.rupe_pago ? 'P' : 'E');
                          const descricao = consulta.estado_rupe_descricao || (
                            estado === 'P' ? 'PAGA' :
                            estado === 'E' ? 'EMITIDA' :
                            estado === 'C' ? 'CANCELADA' :
                            estado === 'A' ? 'ANULADA' : 'EMITIDA'
                          );
                          
                          // Estados: E = EMITIDA, P = PAGA, C = CANCELADA, A = ANULADA
                          if (estado === 'P') {
                            return (
                              <span className="px-2 py-1 inline-flex text-xs leading-5 font-semibold rounded-full bg-green-100 text-green-800">
                                PAGA
                              </span>
                            );
                          } else if (estado === 'E') {
                            return (
                              <span className="px-2 py-1 inline-flex text-xs leading-5 font-semibold rounded-full bg-yellow-100 text-yellow-800">
                                EMITIDA
                              </span>
                            );
                          } else if (estado === 'C') {
                            return (
                              <span className="px-2 py-1 inline-flex text-xs leading-5 font-semibold rounded-full bg-red-100 text-red-800">
                                CANCELADA
                              </span>
                            );
                          } else if (estado === 'A') {
                            return (
                              <span className="px-2 py-1 inline-flex text-xs leading-5 font-semibold rounded-full bg-gray-100 text-gray-800">
                                ANULADA
                              </span>
                            );
                          } else {
                            return (
                              <span className="px-2 py-1 inline-flex text-xs leading-5 font-semibold rounded-full bg-gray-100 text-gray-800">
                                {descricao}
                              </span>
                            );
                          }
                        })()
                      ) : (
                        <span className="text-gray-400 text-xs">-</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-sm min-w-[300px]">
                      <div className="flex items-center gap-2 flex-wrap">
                        {(() => {
                          // Verificar se pode gerar RUPE
                          const hospitalId = consulta.hospital?.id
                          const hospitalCobra = hospitalId ? (hospitalCobraConsulta.get(hospitalId) ?? false) : false
                          const temPermissao = user?.role === 'admin_master' || user?.role === 'admin' || user?.role === 'gestor' || user?.role === 'contabilista' || user?.role === 'atendente'
                          const temRupe = consulta.rupe_gerado || consulta.numero_rupe
                          const podeGerarRupe = hospitalCobra && temPermissao && (consulta.status === 'agendada' || consulta.status === 'confirmada') && !temRupe

                          return (
                            <>
                              {podeGerarRupe && (
                                <button
                                  onClick={() => {
                                    setConsultaGerarRupe(consulta)
                                    setRupeData({
                                      valor: consulta.valor_rupe?.toString() || '',
                                      codigo_imposto: 'O01',
                                      observacao: `Pagamento de consulta médica - ${consulta.tipo_consulta || 'Consulta'}`,
                                      enviar_sms: false,
                                    })
                                    setShowGerarRupeModal(true)
                                  }}
                                  className="px-3 py-1.5 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors text-xs font-medium flex items-center gap-1"
                                  title="Gerar RUPE para esta consulta"
                                >
                                  <CreditCard className="w-3.5 h-3.5" />
                                  Gerar RUPE
                                </button>
                              )}
                            </>
                          )
                        })()}
                        {(() => {
                          // Verificar se pode pagar RUPE
                          const temRupeGerado = consulta.rupe_gerado || consulta.numero_rupe
                          const estadoRupe = consulta.estado_rupe || (consulta.rupe_pago ? 'P' : 'E')
                          const podePagarRupe = temRupeGerado && estadoRupe === 'E' && !consulta.rupe_pago
                          const temPermissao = user?.role === 'admin_master' || user?.role === 'admin' || user?.role === 'gestor' || user?.role === 'contabilista' || user?.role === 'atendente'

                          return (
                            <>
                              {podePagarRupe && temPermissao && (
                                <button
                                  onClick={() => {
                                    setConsultaPagarRupe(consulta)
                                    setPagarRupeData({
                                      balcao_pagamento: '',
                                      banco_pagamento: '',
                                      autenticacao: '',
                                      observacao: 'Pagamento realizado',
                                    })
                                    setShowPagarRupeModal(true)
                                  }}
                                  className="px-3 py-1.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-xs font-medium flex items-center gap-1"
                                  title="Pagar RUPE"
                                >
                                  <Wallet className="w-3.5 h-3.5" />
                                  Pagar RUPE
                                </button>
                              )}
                            </>
                          )
                        })()}
                        {consulta.rupe_gerado && !consulta.rupe_pago && (
                          <button
                            onClick={async () => {
                              try {
                                const response = await fetch(`${API_URL}/consultas/${consulta.id}/consultar-rupe`, {
                                  method: 'POST',
                                  headers: {
                                    'Content-Type': 'application/json',
                                    Authorization: `Bearer ${token}`,
                                  },
                                })
                                if (response.ok) {
                                  toast.success('Estado do RUPE atualizado!')
                                  fetchConsultas()
                                } else {
                                  const errorData = await response.json().catch(() => ({}))
                                  toast.error(errorData.message || 'Erro ao consultar estado do RUPE')
                                }
                              } catch (error) {
                                toast.error('Erro ao consultar estado do RUPE')
                              }
                            }}
                            className="p-1.5 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors flex items-center justify-center"
                            title="Consultar estado do RUPE"
                          >
                            <RefreshCw className="w-4 h-4" />
                          </button>
                        )}
                        {consulta.status === 'agendada' && (
                          (() => {
                            // Verificar se há RUPE gerado e se o estado é PAGA
                            const estadoRupe = consulta.estado_rupe || (consulta.rupe_pago ? 'P' : null);
                            const temRupeGerado = consulta.rupe_gerado || consulta.numero_rupe;
                            const rupeEstaPaga = estadoRupe === 'P';
                            
                            // Verificar se o hospital cobra consultas
                            const hospitalId = consulta.hospital?.id
                            const hospitalCobra = hospitalId ? (hospitalCobraConsulta.get(hospitalId) ?? false) : false
                            
                            // Se o hospital cobra consultas, só pode confirmar se tem RUPE gerado E está PAGA
                            // Se o hospital não cobra, pode confirmar normalmente
                            let podeConfirmar = true
                            let mensagemTooltip = 'Confirmar consulta'
                            
                            if (hospitalCobra) {
                              // Hospital cobra: precisa ter RUPE gerado e estar PAGA
                              if (!temRupeGerado) {
                                podeConfirmar = false
                                mensagemTooltip = 'É necessário gerar RUPE antes de confirmar a consulta'
                              } else if (!rupeEstaPaga) {
                                podeConfirmar = false
                                mensagemTooltip = 'O RUPE deve estar PAGA para confirmar a consulta'
                              }
                            } else {
                              // Hospital não cobra: pode confirmar normalmente
                              podeConfirmar = true
                              mensagemTooltip = 'Confirmar consulta'
                            }
                            
                            return (
                              <button
                                onClick={() => handleConfirmarConsulta(consulta.id)}
                                disabled={!podeConfirmar}
                                className={`px-3 py-1.5 rounded-lg transition-colors text-xs font-medium flex items-center gap-1 ${
                                  !podeConfirmar
                                    ? 'bg-gray-400 text-white cursor-not-allowed'
                                    : 'bg-blue-600 text-white hover:bg-blue-700'
                                }`}
                                title={mensagemTooltip}
                              >
                                <CheckCircle className="w-3.5 h-3.5" />
                                Confirmar
                              </button>
                            );
                          })()
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          
          {/* Informação de total */}
          {consultasFiltradas.length > 0 && (
            <div className="bg-gray-50 px-4 py-3 border-t border-gray-200">
              <p className="text-xs text-gray-600 text-center">
                Total de <span className="font-medium text-gray-900">{consultasFiltradas.length}</span> consulta{consultasFiltradas.length !== 1 ? 's' : ''}
              </p>
            </div>
          )}
            </div>
          )}
        </>
      ) : (
        <>
          {loadingExames ? (
            <div className="text-center py-12">
              <div className="inline-block animate-spin rounded-full h-10 w-10 border-4 border-green-600 border-t-transparent"></div>
              <p className="mt-4 text-sm text-gray-600">Carregando exames com RUPE...</p>
            </div>
          ) : examesFiltrados.length === 0 ? (
            <div className="bg-white rounded-lg border-2 border-gray-200 p-12 text-center shadow-sm">
              <FlaskConical className="w-16 h-16 text-gray-400 mx-auto mb-4" />
              <p className="text-lg font-medium text-gray-700 mb-2">Nenhum exame com RUPE encontrado</p>
              <p className="text-sm text-gray-500">Apenas exames com RUPE gerado são exibidos nesta lista</p>
            </div>
          ) : (
            <div className="bg-white rounded-lg border-2 border-gray-200 shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-6 py-4 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">PACIENTE</th>
                      <th className="px-6 py-4 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">NIF</th>
                      <th className="px-6 py-4 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">REQUISIÇÃO</th>
                      <th className="px-6 py-4 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">TOTAL VALOR (AOA)</th>
                      <th className="px-6 py-4 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">ESTADO</th>
                      <th className="px-6 py-4 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider min-w-[200px]">AÇÕES</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {examesFiltrados.map((requisicao, index) => {
                      const temPermissao = user?.role === 'admin_master' || user?.role === 'admin' || user?.role === 'gestor' || user?.role === 'contabilista' || user?.role === 'atendente'
                      const estadoRupe = requisicao.estado_rupe || 'E'
                      const temRupeGerado = requisicao.rupe_gerado && requisicao.numero_rupe
                      const podePagarRupe = estadoRupe === 'E' && temRupeGerado
                      
                      // Verificar se o hospital cobra exames
                      // Primeiro tenta usar o campo da resposta, depois busca no Map
                      const hospitalId = requisicao.hospital?.id
                      const hospitalCobra = requisicao.hospital_cobra_exame !== undefined 
                        ? requisicao.hospital_cobra_exame 
                        : (hospitalId ? (hospitalCobraExame.get(hospitalId) ?? false) : false)
                      const podeConfirmarSemRupe = !temRupeGerado && !hospitalCobra && temPermissao
                      
                      const grupoId = requisicao.bulk_group_id || requisicao.id?.toString() || `requisicao-${index}`
                      const isGrupo = requisicao.total_exames > 1 && requisicao.exames && requisicao.exames.length > 1
                      const isExpandido = gruposExpandidos.has(grupoId.toString())
                      
                      // Lista de nomes dos exames
                      const nomesExames = requisicao.exames?.map(ex => ex.exame?.nome).filter(Boolean).join(', ') || requisicao.exame?.nome || '-'

                      return (
                        <React.Fragment key={requisicao.id || index}>
                          {/* Cabeçalho do grupo ou requisição individual */}
                          <tr 
                            className={isGrupo ? "bg-blue-50 border-t-2 border-blue-200 cursor-pointer hover:bg-blue-100 transition-colors" : "hover:bg-gray-50 transition-colors"}
                            onClick={isGrupo ? () => {
                              const novosExpandidos = new Set(gruposExpandidos)
                              if (gruposExpandidos.has(grupoId.toString())) {
                                novosExpandidos.delete(grupoId.toString())
                              } else {
                                novosExpandidos.add(grupoId.toString())
                              }
                              setGruposExpandidos(novosExpandidos)
                            } : undefined}
                          >
                            {isGrupo ? (
                              <td colSpan={6} className="px-4 py-3">
                                <div className="flex items-center justify-between">
                                  <div className="flex items-center gap-3">
                                    {isExpandido ? (
                                      <ChevronUp className="w-4 h-4 text-blue-600" />
                                    ) : (
                                      <ChevronDown className="w-4 h-4 text-blue-600" />
                                    )}
                                    <Users className="w-4 h-4 text-blue-600" />
                                    <div className="min-w-0">
                                      <p className="text-sm font-semibold text-blue-900 truncate">
                                        Grupo de {requisicao.total_exames} exame(s) - {requisicao.paciente?.nome}
                                      </p>
                                      <p className="text-xs text-blue-700 whitespace-nowrap flex items-center gap-1">
                                        {requisicao.data_solicitacao && (
                                          <span>{formatDate(requisicao.data_solicitacao, 'dd/MM/yyyy')}</span>
                                        )}
                                        {requisicao.medico_solicitante?.nome && (
                                          <>
                                            <span>•</span>
                                            <span>Médico: {requisicao.medico_solicitante.nome}</span>
                                          </>
                                        )}
                                      </p>
                                    </div>
                                  </div>
                                  <div className="flex items-center gap-4 flex-shrink-0">
                                    {requisicao.numero_rupe && (
                                      <div className="text-right whitespace-nowrap">
                                        <div className="flex items-center gap-2">
                                          <p className="text-xs font-medium text-blue-900">RUPE: {requisicao.numero_rupe}</p>
                                          {estadoRupe && (
                                            <span className={`text-[10px] px-1.5 py-0.5 rounded ${
                                              estadoRupe === 'P' ? 'bg-green-100 text-green-800' :
                                              estadoRupe === 'E' ? 'bg-yellow-100 text-yellow-800' :
                                              'bg-gray-100 text-gray-800'
                                            }`}>
                                              {estadoRupe === 'P' ? 'PAGA' :
                                               estadoRupe === 'E' ? 'EMITIDA' :
                                               estadoRupe}
                                            </span>
                                          )}
                                        </div>
                                      </div>
                                    )}
                                    {requisicao.valor_rupe && (
                                      <div className="text-right whitespace-nowrap">
                                        <p className="text-xs font-medium text-blue-900">
                                          Valor Total: {new Intl.NumberFormat('pt-AO', { style: 'currency', currency: 'AOA', minimumFractionDigits: 0 }).format(Number(requisicao.valor_rupe))}
                                        </p>
                                      </div>
                                    )}
                                    {podePagarRupe && temPermissao && (
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation()
                                          const primeiroExameId = requisicao.exames?.[0]?.id || (typeof requisicao.id === 'number' ? requisicao.id : null)
                                          if (primeiroExameId) {
                                            const exameParaPagar = {
                                              id: primeiroExameId,
                                              numero_rupe: requisicao.numero_rupe,
                                              estado_rupe: requisicao.estado_rupe,
                                              valor_rupe: requisicao.valor_rupe,
                                              bulk_group_id: requisicao.bulk_group_id,
                                            }
                                            setExamePagarRupe(exameParaPagar as any)
                                            setPagarRupeExameData({
                                              balcao_pagamento: '',
                                              banco_pagamento: '',
                                              autenticacao: '',
                                              observacao: 'Pagamento realizado',
                                            })
                                            setShowPagarRupeExameModal(true)
                                          }
                                        }}
                                        className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 active:bg-blue-800 transition-colors text-xs font-semibold flex items-center gap-2 shadow-sm"
                                        title="Pagar RUPE da requisição"
                                      >
                                        <Wallet className="w-4 h-4" />
                                        Pagar RUPE
                                      </button>
                                    )}
                                    {podeConfirmarSemRupe && (
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation()
                                          const primeiroExameId = requisicao.exames?.[0]?.id || (typeof requisicao.id === 'number' ? requisicao.id : null)
                                          if (primeiroExameId) {
                                            setExameConfirmar({
                                              ...requisicao,
                                              id: primeiroExameId,
                                            } as any)
                                            setShowConfirmarExameModal(true)
                                          }
                                        }}
                                        className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 active:bg-green-800 transition-colors text-xs font-semibold flex items-center gap-2 shadow-sm"
                                        title="Confirmar exame (hospital não cobra)"
                                      >
                                        <CheckCircle className="w-4 h-4" />
                                        Confirmar
                                      </button>
                                    )}
                                  </div>
                                </div>
                              </td>
                            ) : (
                              <>
                                <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                                  {requisicao.paciente?.nome || '-'}
                                </td>
                                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 font-mono">
                                  {requisicao.paciente?.nif || '-'}
                                </td>
                                <td className="px-6 py-4 text-sm text-gray-900">
                                  <div className="space-y-1">
                                    <div className="font-medium">{nomesExames}</div>
                                    {requisicao.numero_rupe && (
                                      <div className="text-xs text-gray-500 font-mono">RUPE: {requisicao.numero_rupe}</div>
                                    )}
                                  </div>
                                </td>
                                <td className="px-6 py-4 whitespace-nowrap text-sm font-semibold text-gray-900">
                                  {requisicao.valor_rupe ? (
                                    <span className="text-green-700">
                                      {Number(requisicao.valor_rupe).toLocaleString('pt-AO', { style: 'currency', currency: 'AOA', minimumFractionDigits: 2 })}
                                    </span>
                                  ) : (
                                    <span className="text-gray-400">-</span>
                                  )}
                                </td>
                                <td className="px-6 py-4 whitespace-nowrap">
                                  {estadoRupe === 'P' ? (
                                    <span className="px-3 py-1.5 inline-flex text-xs leading-4 font-semibold rounded-full bg-green-100 text-green-800 border border-green-200">
                                      PAGA
                                    </span>
                                  ) : estadoRupe === 'E' ? (
                                    <span className="px-3 py-1.5 inline-flex text-xs leading-4 font-semibold rounded-full bg-yellow-100 text-yellow-800 border border-yellow-200">
                                      EMITIDA
                                    </span>
                                  ) : estadoRupe === 'C' ? (
                                    <span className="px-3 py-1.5 inline-flex text-xs leading-4 font-semibold rounded-full bg-red-100 text-red-800 border border-red-200">
                                      CANCELADA
                                    </span>
                                  ) : estadoRupe === 'A' ? (
                                    <span className="px-3 py-1.5 inline-flex text-xs leading-4 font-semibold rounded-full bg-gray-100 text-gray-800 border border-gray-200">
                                      ANULADA
                                    </span>
                                  ) : (
                                    <span className="px-3 py-1.5 inline-flex text-xs leading-4 font-medium rounded-full bg-gray-50 text-gray-600 border border-gray-200">
                                      Desconhecido
                                    </span>
                                  )}
                                </td>
                                <td className="px-6 py-4 text-sm">
                                  <div className="flex items-center gap-2">
                                    {podePagarRupe && temPermissao && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          const primeiroExameId = requisicao.exames?.[0]?.id || (typeof requisicao.id === 'number' ? requisicao.id : null)
                                          if (primeiroExameId) {
                                            const exameParaPagar = {
                                              id: primeiroExameId,
                                              numero_rupe: requisicao.numero_rupe,
                                              estado_rupe: requisicao.estado_rupe,
                                              valor_rupe: requisicao.valor_rupe,
                                              bulk_group_id: requisicao.bulk_group_id,
                                            }
                                            setExamePagarRupe(exameParaPagar as any)
                                            setPagarRupeExameData({
                                              balcao_pagamento: '',
                                              banco_pagamento: '',
                                              autenticacao: '',
                                              observacao: 'Pagamento realizado',
                                            })
                                            setShowPagarRupeExameModal(true)
                                          }
                                        }}
                                        className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 active:bg-blue-800 transition-colors text-xs font-semibold flex items-center gap-2 shadow-sm"
                                        title="Pagar RUPE da requisição"
                                      >
                                        <Wallet className="w-4 h-4" />
                                        Pagar RUPE
                                      </button>
                                    )}
                                    {podeConfirmarSemRupe && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          const primeiroExameId = requisicao.exames?.[0]?.id || (typeof requisicao.id === 'number' ? requisicao.id : null)
                                          if (primeiroExameId) {
                                            setExameConfirmar({
                                              ...requisicao,
                                              id: primeiroExameId,
                                            } as any)
                                            setShowConfirmarExameModal(true)
                                          }
                                        }}
                                        className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 active:bg-green-800 transition-colors text-xs font-semibold flex items-center gap-2 shadow-sm"
                                        title="Confirmar exame (hospital não cobra)"
                                      >
                                        <CheckCircle className="w-4 h-4" />
                                        Confirmar
                                      </button>
                                    )}
                                  </div>
                                </td>
                              </>
                            )}
                          </tr>
                          {/* Itens do grupo - só mostra se expandido */}
                          {isGrupo && isExpandido && requisicao.exames && requisicao.exames.map((exame, idx) => (
                            <tr key={exame.id || idx} className={`hover:bg-gray-50 ${idx < requisicao.exames!.length - 1 ? 'border-l-4 border-blue-300' : ''}`}>
                              <td className="px-2 py-3 pl-6">
                                {/* Coluna vazia - paciente já está no cabeçalho do grupo */}
                              </td>
                              <td className="px-3 py-3">
                                {/* Coluna vazia - NIF já está no cabeçalho do grupo */}
                              </td>
                              <td className="px-3 py-3">
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <FlaskConical className="w-3.5 h-3.5 text-gray-400 flex-shrink-0" />
                                  <div className="min-w-0">
                                    <p className="text-xs font-medium text-gray-900 truncate">{exame.exame?.nome}</p>
                                    {exame.exame?.codigo && (
                                      <p className="text-[10px] text-gray-500 truncate">{exame.exame.codigo}</p>
                                    )}
                                  </div>
                                </div>
                              </td>
                              <td className="px-3 py-3">
                                {/* Coluna vazia - valor já está no cabeçalho do grupo */}
                              </td>
                              <td className="px-3 py-3">
                                {/* Coluna vazia - estado já está no cabeçalho do grupo */}
                              </td>
                              <td className="px-3 py-3">
                                {/* Coluna vazia - ações já estão no cabeçalho do grupo */}
                              </td>
                            </tr>
                          ))}
                        </React.Fragment>
                      )
                    })}
                  </tbody>
                </table>
              </div>
              
              {examesFiltrados.length > 0 && (
                <div className="bg-gray-50 px-6 py-4 border-t border-gray-200">
                  <div className="flex items-center justify-between">
                    <p className="text-sm text-gray-600">
                      Total de <span className="font-semibold text-gray-900">{examesFiltrados.length}</span> requisição{examesFiltrados.length !== 1 ? 'ões' : ''} com RUPE
                      {' '}(<span className="font-semibold text-gray-900">{examesFiltrados.reduce((sum, r) => sum + (r.total_exames || 1), 0)}</span> exame{examesFiltrados.reduce((sum, r) => sum + (r.total_exames || 1), 0) !== 1 ? 's' : ''} total)
                    </p>
                    <div className="flex items-center gap-4 text-xs text-gray-500">
                      <span>Total Valor: <span className="font-semibold text-green-700">
                        {examesFiltrados.reduce((sum, r) => sum + Number(r.valor_rupe || 0), 0).toLocaleString('pt-AO', { style: 'currency', currency: 'AOA', minimumFractionDigits: 2 })}
                      </span></span>
                      <span>Emitidos: {examesFiltrados.filter(r => r.estado_rupe === 'E').length}</span>
                      <span>Pagos: {examesFiltrados.filter(r => r.estado_rupe === 'P').length}</span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </>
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
                <div className="bg-green-50 border border-green-200 rounded-lg p-3">
                  <p className="text-sm text-green-800 font-medium flex items-center gap-2">
                    <span className="w-5 h-5 bg-green-600 text-white rounded-full flex items-center justify-center text-xs">✓</span>
                    SMS será enviado automaticamente ao paciente ({consultaGerarRupe.paciente.telefone})
                  </p>
                </div>
              )}
              {!consultaGerarRupe.paciente?.telefone && (
                <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3">
                  <p className="text-sm text-yellow-800">
                    ⚠️ Paciente não possui telefone cadastrado. SMS não será enviado.
                  </p>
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

      {/* Modal de Pagar RUPE */}
      {showPagarRupeModal && consultaPagarRupe && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/70 backdrop-blur-sm">
          <div className="bg-white rounded-lg shadow-lg max-w-md w-full p-6 border-t-4 border-blue-600">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Pagar RUPE</h3>
            <div className="space-y-4">
              <div className="bg-gray-50 p-3 rounded-lg">
                <p className="text-sm text-gray-600">Número RUPE:</p>
                <p className="text-lg font-semibold text-gray-900">{consultaPagarRupe.numero_rupe}</p>
                {consultaPagarRupe.valor_rupe && (
                  <>
                    <p className="text-sm text-gray-600 mt-2">Valor:</p>
                    <p className="text-lg font-semibold text-green-600">{consultaPagarRupe.valor_rupe} AOA</p>
                  </>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Balcão de Pagamento</label>
                <input
                  type="text"
                  value={pagarRupeData.balcao_pagamento}
                  onChange={(e) => setPagarRupeData({ ...pagarRupeData, balcao_pagamento: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-1 focus:ring-blue-500 focus:border-blue-500 outline-none text-sm"
                  placeholder="Ex: Balcão Central"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Banco de Pagamento</label>
                <input
                  type="text"
                  value={pagarRupeData.banco_pagamento}
                  onChange={(e) => setPagarRupeData({ ...pagarRupeData, banco_pagamento: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-1 focus:ring-blue-500 focus:border-blue-500 outline-none text-sm"
                  placeholder="Ex: Banco de Angola"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Código de Autenticação</label>
                <input
                  type="text"
                  value={pagarRupeData.autenticacao}
                  onChange={(e) => setPagarRupeData({ ...pagarRupeData, autenticacao: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-1 focus:ring-blue-500 focus:border-blue-500 outline-none text-sm"
                  placeholder="Ex: AUTH123456"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Observação</label>
                <textarea
                  value={pagarRupeData.observacao}
                  onChange={(e) => setPagarRupeData({ ...pagarRupeData, observacao: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-1 focus:ring-blue-500 focus:border-blue-500 outline-none text-sm"
                  rows={3}
                  placeholder="Observações sobre o pagamento..."
                />
              </div>
            </div>
            
            <div className="flex gap-2 mt-6">
              <button
                onClick={() => {
                  setShowPagarRupeModal(false)
                  setConsultaPagarRupe(null)
                  setPagarRupeData({
                    balcao_pagamento: '',
                    banco_pagamento: '',
                    autenticacao: '',
                    observacao: '',
                  })
                }}
                className="flex-1 px-4 py-2 bg-gray-100 text-gray-700 rounded-lg font-medium hover:bg-gray-200 transition-colors"
              >
                Cancelar
              </button>
              <button
                onClick={handlePagarRupe}
                className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 transition-colors"
              >
                Confirmar Pagamento
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Pagar RUPE - Exame */}
      {showPagarRupeExameModal && examePagarRupe && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/70 backdrop-blur-sm">
          <div className="bg-white rounded-lg shadow-lg max-w-md w-full p-6 border-t-4 border-green-600">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Pagar RUPE do Exame</h3>
            <div className="space-y-4">
              <div className="bg-gray-50 p-3 rounded-lg">
                <p className="text-sm text-gray-600">Número RUPE:</p>
                <p className="text-lg font-semibold text-gray-900">{examePagarRupe.numero_rupe}</p>
                {examePagarRupe.valor_rupe && (
                  <>
                    <p className="text-sm text-gray-600 mt-2">Valor:</p>
                    <p className="text-lg font-semibold text-green-600">{Number(examePagarRupe.valor_rupe).toLocaleString('pt-AO')} AOA</p>
                  </>
                )}
                {examePagarRupe.exame?.nome && (
                  <>
                    <p className="text-sm text-gray-600 mt-2">Exame:</p>
                    <p className="text-sm font-medium text-gray-900">{examePagarRupe.exame.nome}</p>
                  </>
                )}
                {examePagarRupe.paciente?.nome && (
                  <>
                    <p className="text-sm text-gray-600 mt-2">Paciente:</p>
                    <p className="text-sm font-medium text-gray-900">{examePagarRupe.paciente.nome}</p>
                  </>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Balcão de Pagamento</label>
                <input
                  type="text"
                  value={pagarRupeExameData.balcao_pagamento}
                  onChange={(e) => setPagarRupeExameData({ ...pagarRupeExameData, balcao_pagamento: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-1 focus:ring-green-500 focus:border-green-500 outline-none text-sm"
                  placeholder="Ex: Balcão Central"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Banco de Pagamento</label>
                <input
                  type="text"
                  value={pagarRupeExameData.banco_pagamento}
                  onChange={(e) => setPagarRupeExameData({ ...pagarRupeExameData, banco_pagamento: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-1 focus:ring-green-500 focus:border-green-500 outline-none text-sm"
                  placeholder="Ex: Banco de Angola"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Código de Autenticação</label>
                <input
                  type="text"
                  value={pagarRupeExameData.autenticacao}
                  onChange={(e) => setPagarRupeExameData({ ...pagarRupeExameData, autenticacao: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-1 focus:ring-green-500 focus:border-green-500 outline-none text-sm"
                  placeholder="Ex: AUTH123456"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Observação</label>
                <textarea
                  value={pagarRupeExameData.observacao}
                  onChange={(e) => setPagarRupeExameData({ ...pagarRupeExameData, observacao: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-1 focus:ring-green-500 focus:border-green-500 outline-none text-sm"
                  rows={3}
                  placeholder="Observações sobre o pagamento..."
                />
              </div>
            </div>
            
            <div className="flex gap-2 mt-6">
              <button
                onClick={() => {
                  setShowPagarRupeExameModal(false)
                  setExamePagarRupe(null)
                  setPagarRupeExameData({
                    balcao_pagamento: '',
                    banco_pagamento: '',
                    autenticacao: '',
                    observacao: '',
                  })
                }}
                className="flex-1 px-4 py-2 bg-gray-100 text-gray-700 rounded-lg font-medium hover:bg-gray-200 transition-colors"
              >
                Cancelar
              </button>
              <button
                onClick={handlePagarRupeExame}
                className="flex-1 px-4 py-2 bg-green-600 text-white rounded-lg font-medium hover:bg-green-700 transition-colors"
              >
                Confirmar Pagamento
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Confirmar Exame (sem RUPE) */}
      {showConfirmarExameModal && exameConfirmar && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/70 backdrop-blur-sm">
          <div className="bg-white rounded-lg shadow-lg max-w-md w-full p-6 border-t-4 border-green-600">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Confirmar Exame</h3>
            <div className="space-y-4">
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                <p className="text-sm text-blue-800 font-medium mb-2">Hospital não cobra exames</p>
                <p className="text-xs text-blue-700">Este exame será confirmado e ficará disponível no laboratório sem necessidade de pagamento.</p>
              </div>

              <div className="bg-gray-50 p-3 rounded-lg">
                {exameConfirmar.exame?.nome && (
                  <>
                    <p className="text-sm text-gray-600">Exame:</p>
                    <p className="text-sm font-medium text-gray-900">{exameConfirmar.exame.nome}</p>
                  </>
                )}
                {exameConfirmar.paciente?.nome && (
                  <>
                    <p className="text-sm text-gray-600 mt-2">Paciente:</p>
                    <p className="text-sm font-medium text-gray-900">{exameConfirmar.paciente.nome}</p>
                  </>
                )}
                {exameConfirmar.hospital?.nome && (
                  <>
                    <p className="text-sm text-gray-600 mt-2">Hospital:</p>
                    <p className="text-sm font-medium text-gray-900">{exameConfirmar.hospital.nome}</p>
                  </>
                )}
              </div>
            </div>
            
            <div className="flex gap-2 mt-6">
              <button
                onClick={() => {
                  setShowConfirmarExameModal(false)
                  setExameConfirmar(null)
                }}
                className="flex-1 px-4 py-2 bg-gray-100 text-gray-700 rounded-lg font-medium hover:bg-gray-200 transition-colors"
              >
                Cancelar
              </button>
              <button
                onClick={handleConfirmarExame}
                className="flex-1 px-4 py-2 bg-green-600 text-white rounded-lg font-medium hover:bg-green-700 transition-colors"
              >
                Confirmar Exame
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

