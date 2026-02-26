'use client'

import React, { useEffect, useState, useCallback, Fragment } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { API_URL } from '@/config/api'
import { useRouter } from 'next/navigation'
import { Plus, Edit, Trash2, Loader2, FileText, Download, Eye, FlaskConical, User, Calendar, Filter, AlertCircle, CheckCircle, Clock, XCircle, ChevronDown, ChevronUp, ChevronLeft, ChevronRight, Layers, MoreVertical, ClipboardList, CheckCircle2, Users, Ban, AlertTriangle } from 'lucide-react'
import { toast } from '@/components/ui/Toast'
import ConfirmDialog from '@/components/ui/ConfirmDialog'
import Select from '@/components/ui/Select'
import { formatDate } from '@/utils'
import InserirResultadoModal from '@/components/gestao/laboratorio/InserirResultadoModal'
import VerResultadoModal from '@/components/gestao/laboratorio/VerResultadoModal'
import VerResultadoModalMassa from '@/components/gestao/laboratorio/VerResultadoModalMassa'

interface SolicitacaoExameLaboratorio {
  id: number
  bulk_group_id?: string
  consulta_id?: number
  atendimento_id?: number
  paciente_id: number
  exame_id: number
  medico_solicitante_id: number
  data_solicitacao: string
  data_prevista_realizacao?: string
  data_realizacao?: string
  data_resultado?: string
  status: 'solicitado_medico' | 'aceite_laboratorio' | 'agendado_laboratorio' | 'nao_realizado_indisponibilidade' | 'em_processamento' | 'concluido' | 'cancelado_apos_aceite' | 'solicitado' | 'agendado' | 'em_andamento' | 'cancelado'
  observacoes?: string
  resultado?: string
  arquivo_resultado?: string
  urgente: boolean
  paciente?: any
  exame?: any
  medico_solicitante?: any
  consulta?: {
    id: number
    campanhas?: Array<{
      id: number
      nome: string
      tipo?: string
      especialidade?: string
      status?: string
    }>
  }
  atendimento?: any
  hospital?: any
  created_at?: string
}

export default function LaboratorioPage() {
  const { user, token, loading: authLoading } = useAuth()
  
  // Helper function para fazer requisições com fallback de admin para não-admin
  const fetchWithFallback = async (adminUrl: string, fallbackUrl: string, options: RequestInit = {}) => {
    let response = await fetch(adminUrl, {
      ...options,
      headers: {
        ...options.headers,
        Authorization: `Bearer ${token}`,
      },
    })
    
    // Se retornar 403, tentar a rota não-admin
    if (response.status === 403) {
      response = await fetch(fallbackUrl, {
        ...options,
        headers: {
          ...options.headers,
          Authorization: `Bearer ${token}`,
        },
      })
    }
    
    return response
  }
  const router = useRouter()
  const [solicitacoes, setSolicitacoes] = useState<SolicitacaoExameLaboratorio[]>([])
  const [solicitacoesAgrupadas, setSolicitacoesAgrupadas] = useState<any[]>([])
  const [gruposExpandidos, setGruposExpandidos] = useState<Set<string>>(new Set())
  const [pacientes, setPacientes] = useState<any[]>([])
  const [exames, setExames] = useState<any[]>([])
  const [medicos, setMedicos] = useState<any[]>([])
  const [consultas, setConsultas] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [editingSolicitacao, setEditingSolicitacao] = useState<SolicitacaoExameLaboratorio | null>(null)
  const [formData, setFormData] = useState({
    consulta_id: '',
    paciente_id: '',
    exame_id: '',
    medico_solicitante_id: '',
    data_solicitacao: new Date().toISOString().split('T')[0],
    data_prevista_realizacao: '',
    data_realizacao: '',
    data_resultado: '',
    status: 'solicitado_medico' as 'solicitado_medico' | 'aceite_laboratorio' | 'agendado_laboratorio' | 'nao_realizado_indisponibilidade' | 'em_processamento' | 'concluido' | 'cancelado_apos_aceite',
    observacoes: '',
    resultado: '',
    arquivo_resultado: null as File | null,
    urgente: false,
  })
  const [saving, setSaving] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('')
  const [pacienteFilter, setPacienteFilter] = useState<string>('')
  const [urgenteFilter, setUrgenteFilter] = useState<string>('')
  const [abaAtiva, setAbaAtiva] = useState<'todos' | 'abertos' | 'concluidos' | 'banco_urgencia' | 'campanha'>('abertos')
  const [bancoUrgenciaSubAba, setBancoUrgenciaSubAba] = useState<'pendentes' | 'concluidos'>('pendentes')
  const [deleteConfirm, setDeleteConfirm] = useState<{ isOpen: boolean; id: number | null; ids?: number[] }>({
    isOpen: false,
    id: null,
  })
  const [documentosDropdown, setDocumentosDropdown] = useState<number | null>(null)
  const [showInserirResultado, setShowInserirResultado] = useState(false)
  const [solicitacaoInserirResultado, setSolicitacaoInserirResultado] = useState<SolicitacaoExameLaboratorio | null>(null)
  const [solicitacoesInserirResultadoMassa, setSolicitacoesInserirResultadoMassa] = useState<SolicitacaoExameLaboratorio[]>([])
  const [showVerResultado, setShowVerResultado] = useState(false)
  const [solicitacaoVerResultado, setSolicitacaoVerResultado] = useState<SolicitacaoExameLaboratorio | null>(null)
  const [showVerResultadoMassa, setShowVerResultadoMassa] = useState(false)
  const [solicitacoesVerResultadoMassa, setSolicitacoesVerResultadoMassa] = useState<SolicitacaoExameLaboratorio[]>([])
  const [examesSelecionados, setExamesSelecionados] = useState<Set<number>>(new Set())
  const [currentPage, setCurrentPage] = useState(1)
  const [pagination, setPagination] = useState({
    current_page: 1,
    last_page: 1,
    per_page: 15,
    total: 0,
    from: 0,
    to: 0,
  })

  useEffect(() => {
    if (!authLoading && !user) {
      router.push('/gestao/login')
    }
  }, [user, authLoading, router])

  useEffect(() => {
    if (token) {
      fetchSolicitacoes()
      fetchPacientes()
      fetchExames()
      fetchMedicos()
      fetchConsultas()
    }
  }, [token])

  const fetchPacientes = async () => {
    try {
      const response = await fetch(`${API_URL}/pacientes`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (response.ok) {
        const data = await response.json()
        setPacientes(data.data || data || [])
      }
    } catch (error) {
      console.error('Erro ao buscar pacientes:', error)
    }
  }

  const fetchExames = async () => {
    try {
      // Tentar primeiro a rota não-admin (para gestores), depois admin como fallback
      let response = await fetch(`${API_URL}/exames`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      
      // Se retornar erro, tentar a rota admin
      if (!response.ok && response.status !== 403) {
        response = await fetch(`${API_URL}/admin/exames`, {
          headers: { Authorization: `Bearer ${token}` },
        })
      }
      
      if (response.ok) {
        const data = await response.json()
        const examesAtivos = (data.data || data || []).filter((e: any) => e.ativo && e.tipo === 'laboratorio')
        setExames(examesAtivos)
      }
    } catch (error) {
      console.error('Erro ao buscar exames:', error)
    }
  }

  const fetchMedicos = async () => {
    try {
      // Tentar primeiro a rota pública (para gestores), depois admin como fallback
      let response = await fetch(`${API_URL}/medicos`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      
      // Se retornar erro, tentar a rota admin
      if (!response.ok && response.status !== 403) {
        response = await fetch(`${API_URL}/admin/medicos`, {
          headers: { Authorization: `Bearer ${token}` },
        })
      }
      
      if (response.ok) {
        const data = await response.json()
        setMedicos((data.data || data || []).map((m: any) => ({ id: m.id, nome: m.nome })))
      }
    } catch (error) {
      console.error('Erro ao buscar médicos:', error)
    }
  }

  const fetchConsultas = async () => {
    try {
      const response = await fetch(`${API_URL}/consultas`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (response.ok) {
        const data = await response.json()
        setConsultas(data.data || data || [])
      }
    } catch (error) {
      console.error('Erro ao buscar consultas:', error)
    }
  }

  const fetchSolicitacoes = useCallback(async () => {
    try {
      // Não fazer requisição se não houver token
      if (!token) {
        return
      }
      
      setLoading(true)
      const params = new URLSearchParams()
      if (searchTerm) params.append('search', searchTerm)
      
      // Aplicar filtro de status baseado na aba ativa
      // Se uma aba estiver ativa, não usar o statusFilter
      if (abaAtiva === 'abertos') {
        // Não filtrar por status aqui, vamos filtrar no frontend
        // para incluir múltiplos status (solicitado, agendado, em_andamento)
      } else if (abaAtiva === 'concluidos') {
        params.append('status', 'concluido')
      } else if (abaAtiva === 'banco_urgencia') {
        params.append('banco_urgencia', 'true')
        // Se estiver na sub-aba de concluídos, filtrar por status concluido
        if (bancoUrgenciaSubAba === 'concluidos') {
          params.append('status', 'concluido')
        }
      } else if (abaAtiva === 'campanha') {
        params.append('campanha', 'true')
      } else if (statusFilter) {
        // Apenas usar statusFilter se estiver na aba "Todos"
        params.append('status', statusFilter)
      }
      
      if (pacienteFilter) params.append('paciente_id', pacienteFilter)
      if (urgenteFilter) params.append('urgente', urgenteFilter)

      // Parâmetros de paginação
      params.append('per_page', '15')
      params.append('page', currentPage.toString())

      // Tentar primeiro a rota não-admin (para gestores), depois admin como fallback
      let response = await fetch(
        `${API_URL}/laboratorio?${params.toString()}`,
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      )
      
      // Se retornar 401 (não autenticado), parar aqui
      if (response.status === 401) {
        setLoading(false)
        return
      }
      
      // Se retornar erro, tentar a rota admin
      if (!response.ok && response.status !== 403) {
        response = await fetch(
        `${API_URL}/admin/laboratorio?${params.toString()}`,
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      )
        
        // Se retornar 401 (não autenticado), parar aqui
        if (response.status === 401) {
          setLoading(false)
          return
        }
      }
      if (response.ok) {
        const data = await response.json()
        const solicitacoesList = data.data || data || []
        
        // Garantir que a lista seja um array válido
        const listaArray = Array.isArray(solicitacoesList) ? solicitacoesList : []
        
        // Debug: verificar se há resultados
        const comResultado = listaArray.filter((s: any) => s.resultado || s.arquivo_resultado)
        if (comResultado.length > 0) {
          console.log('Exames com resultado encontrados:', comResultado.length, comResultado.map((s: any) => ({
            id: s.id,
            tem_resultado: !!s.resultado,
            tem_arquivo: !!s.arquivo_resultado,
            status: s.status
          })))
        }
        
        setSolicitacoes(listaArray)
        
        // Atualizar paginação - sempre tentar usar dados do backend primeiro
        let paginationData
        if (data.current_page !== undefined) {
          const currentPageFromBackend = data.current_page
          paginationData = {
            current_page: currentPageFromBackend,
            last_page: data.last_page || 1,
            per_page: data.per_page || 15,
            total: data.total || listaArray.length,
            from: data.from || ((currentPageFromBackend - 1) * (data.per_page || 15)) + 1,
            to: data.to || Math.min(currentPageFromBackend * (data.per_page || 15), data.total || listaArray.length),
          }
          // Sincronizar currentPage com a resposta do backend
          setCurrentPage(currentPageFromBackend)
        } else {
          // Se não houver paginação do backend, calcular baseado nos dados recebidos
          const total = data.total || listaArray.length
          const perPage = 15
          const lastPage = Math.max(1, Math.ceil(total / perPage))
          paginationData = {
            current_page: currentPage,
            last_page: lastPage,
            per_page: perPage,
            total: total,
            from: ((currentPage - 1) * perPage) + 1,
            to: Math.min(currentPage * perPage, total),
          }
        }
        
        setPagination(paginationData)
        
        // Agrupar solicitações que foram criadas em massa usando bulk_group_id ou timestamp
        const grupos = new Map<string, SolicitacaoExameLaboratorio[]>()
        
        solicitacoesList.forEach((solicitacao: SolicitacaoExameLaboratorio) => {
          // Priorizar bulk_group_id se existir
          let chave: string
          
          if (solicitacao.bulk_group_id) {
            // Usar bulk_group_id para agrupar
            chave = `bulk_${solicitacao.bulk_group_id}`
          } else {
            // Fallback: agrupar por consulta_id e timestamp (agrupa por minuto)
            const timestamp = solicitacao.created_at 
              ? new Date(solicitacao.created_at).getTime()
              : Date.now()
            const minuto = Math.floor(timestamp / 60000) // Agrupa por minuto
            
            chave = solicitacao.consulta_id 
              ? `consulta_${solicitacao.consulta_id}_${minuto}`
              : `paciente_${solicitacao.paciente_id}_medico_${solicitacao.medico_solicitante_id}_${minuto}`
          }
          
          if (!grupos.has(chave)) {
            grupos.set(chave, [])
          }
          grupos.get(chave)!.push(solicitacao)
        })
        
        // Converter grupos em array
        const gruposArray = Array.from(grupos.entries()).map(([chave, solicitacoes]) => ({
          chave,
          solicitacoes,
          isGrupo: solicitacoes.length > 1,
          paciente: solicitacoes[0].paciente,
          medico: solicitacoes[0].medico_solicitante,
          data_solicitacao: solicitacoes[0].data_solicitacao,
          consulta_id: solicitacoes[0].consulta_id,
        }))
        
        // Filtrar por aba ativa
        let gruposFiltrados = gruposArray
        
        if (abaAtiva === 'abertos') {
          // Filtrar apenas exames na fila do laboratório (aceitos, agendados, em processamento)
          // Excluir: solicitado_medico (pendente triagem), nao_realizado_indisponibilidade (recusado), concluido
          gruposFiltrados = gruposArray.filter(grupo => {
            return grupo.solicitacoes.some((s: SolicitacaoExameLaboratorio) => {
              const estaNaFila = s.status === 'aceite_laboratorio' || 
                                s.status === 'agendado_laboratorio' || 
                                s.status === 'em_processamento' ||
                                // Compatibilidade com estados antigos
                                s.status === 'agendado' || 
                                s.status === 'em_andamento'
              const temResultado = !!(s.resultado || s.arquivo_resultado)
              // Se tem resultado, não mostrar em "Abertos"
              return estaNaFila && !temResultado
            })
          })
        } else if (abaAtiva === 'concluidos') {
          // Filtrar grupos/exames com status: concluido OU que tenham resultado
          gruposFiltrados = gruposArray.filter(grupo => {
            return grupo.solicitacoes.some((s: SolicitacaoExameLaboratorio) => {
              const temStatusConcluido = s.status === 'concluido'
              const temResultado = !!(s.resultado || s.arquivo_resultado)
              // Mostrar se tem status concluido OU se tem resultado
              return temStatusConcluido || temResultado
            })
          })
        } else if (abaAtiva === 'banco_urgencia') {
          // Filtrar apenas exames de atendimentos de urgência
          gruposFiltrados = gruposArray.filter(grupo => {
            return grupo.solicitacoes.some((s: SolicitacaoExameLaboratorio) => {
              const isBancoUrgencia = s.atendimento_id && s.atendimento && s.atendimento.tipo_atendimento === 'urgencia'
              if (!isBancoUrgencia) return false
              
              // Aplicar filtro da sub-aba
              if (bancoUrgenciaSubAba === 'pendentes') {
                // Pendentes: aceitos, agendados, em processamento (sem resultado)
                const estaNaFila = s.status === 'aceite_laboratorio' || 
                                  s.status === 'agendado_laboratorio' || 
                                  s.status === 'em_processamento' ||
                                  s.status === 'agendado' || 
                                  s.status === 'em_andamento'
                const temResultado = !!(s.resultado || s.arquivo_resultado)
                return estaNaFila && !temResultado
              } else if (bancoUrgenciaSubAba === 'concluidos') {
                // Concluídos: status concluido OU que tenham resultado
                const temStatusConcluido = s.status === 'concluido'
                const temResultado = !!(s.resultado || s.arquivo_resultado)
                return temStatusConcluido || temResultado
              }
              return true
            })
          })
        } else if (abaAtiva === 'campanha') {
          // Filtrar apenas exames de consultas que estão em campanhas
          gruposFiltrados = gruposArray.filter(grupo => {
            return grupo.solicitacoes.some((s: SolicitacaoExameLaboratorio) => {
              // Verificar se a solicitação tem consulta e se a consulta está em uma campanha
              const temConsulta = s.consulta_id && s.consulta
              const estaEmCampanha = temConsulta && s.consulta.campanhas && s.consulta.campanhas.length > 0
              return estaEmCampanha
            })
          })
        }
        
        // Debug: verificar quantos grupos foram filtrados
        const gruposComResultado = gruposFiltrados.filter(g => 
          g.solicitacoes.some((s: any) => s.resultado || s.arquivo_resultado)
        )
        
        
        setSolicitacoesAgrupadas(gruposFiltrados)

        // Grupos começam ocultos inicialmente (não expandir automaticamente)
      } else if (response.status !== 401) {
        // Não mostrar erro se for 401 (não autenticado) - o sistema de auth vai redirecionar
        toast.error('Erro ao carregar solicitações de exames')
      }
    } catch (error) {
      console.error('Erro ao buscar solicitações:', error)
      toast.error('Erro ao carregar solicitações de exames')
    } finally {
      setLoading(false)
    }
  }, [token, searchTerm, statusFilter, pacienteFilter, urgenteFilter, abaAtiva, bancoUrgenciaSubAba, currentPage])

  useEffect(() => {
    fetchSolicitacoes()
  }, [fetchSolicitacoes])

  // Fechar dropdown ao clicar fora
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as HTMLElement
      if (!target.closest('.relative')) {
        setDocumentosDropdown(null)
      }
    }
    
    if (documentosDropdown !== null) {
      document.addEventListener('mousedown', handleClickOutside)
      return () => document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [documentosDropdown])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)

    try {
      const formDataToSend = new FormData()
      Object.keys(formData).forEach((key) => {
        const value = formData[key as keyof typeof formData]
        if (value !== null && value !== '' && key !== 'arquivo_resultado') {
          formDataToSend.append(key, value.toString())
        }
      })

      if (formData.arquivo_resultado) {
        formDataToSend.append('arquivo_resultado', formData.arquivo_resultado)
      }

      const adminUrl = editingSolicitacao
        ? `${API_URL}/admin/laboratorio/${editingSolicitacao.id}`
        : `${API_URL}/admin/laboratorio`
      
      const fallbackUrl = editingSolicitacao
        ? `${API_URL}/laboratorio/${editingSolicitacao.id}`
        : `${API_URL}/laboratorio`

      const method = editingSolicitacao ? 'PUT' : 'POST'

      const response = await fetchWithFallback(adminUrl, fallbackUrl, {
        method,
        body: formDataToSend,
      })

      if (response.ok) {
        toast.success(
          editingSolicitacao
            ? 'Solicitação atualizada com sucesso!'
            : 'Solicitação criada com sucesso!'
        )
        setShowForm(false)
        setEditingSolicitacao(null)
        resetForm()
        fetchSolicitacoes()
      } else {
        const errorData = await response.json()
        toast.error(errorData.message || 'Erro ao salvar solicitação')
      }
    } catch (error) {
      console.error('Erro ao salvar:', error)
      toast.error('Erro ao salvar solicitação')
    } finally {
      setSaving(false)
    }
  }

  const exportarParaCSV = async () => {
    try {
      // Preparar dados para exportação - usar todas as solicitações (não apenas as agrupadas)
      const todasSolicitacoes: SolicitacaoExameLaboratorio[] = []
      
      solicitacoesAgrupadas.forEach((grupo) => {
        if (grupo.isGrupo) {
          // Se é grupo, adicionar todas as solicitações do grupo
          grupo.solicitacoes.forEach((s: SolicitacaoExameLaboratorio) => {
            todasSolicitacoes.push(s)
          })
        } else {
          // Se não é grupo, adicionar a solicitação única
          todasSolicitacoes.push(grupo.solicitacoes[0])
        }
      })

      // Preparar dados para exportação
      const dadosExportacao = todasSolicitacoes.map((solicitacao) => ({
        'Paciente': solicitacao.paciente?.nome || '-',
        'NIF': solicitacao.paciente?.nif || '-',
        'Exame': solicitacao.exame?.nome || '-',
        'Código Exame': solicitacao.exame?.codigo || '-',
        'Médico Solicitante': solicitacao.medico_solicitante?.nome || '-',
        'Data Solicitação': formatDate(solicitacao.data_solicitacao, 'dd/MM/yyyy'),
        'Data Prevista': solicitacao.data_prevista_realizacao ? formatDate(solicitacao.data_prevista_realizacao, 'dd/MM/yyyy') : '-',
        'Data Realização': solicitacao.data_realizacao ? formatDate(solicitacao.data_realizacao, 'dd/MM/yyyy') : '-',
        'Data Resultado': solicitacao.data_resultado ? formatDate(solicitacao.data_resultado, 'dd/MM/yyyy') : '-',
        'Status': solicitacao.status === 'solicitado' ? 'Solicitado' :
                 solicitacao.status === 'agendado' ? 'Agendado' :
                 solicitacao.status === 'em_andamento' ? 'Em Andamento' :
                 solicitacao.status === 'concluido' ? 'Concluído' :
                 solicitacao.status === 'cancelado' ? 'Cancelado' : solicitacao.status,
        'Urgente': solicitacao.urgente ? 'Sim' : 'Não',
        'Observações': solicitacao.observacoes || '-',
        'Resultado': solicitacao.resultado || '-',
        'Consulta ID': solicitacao.consulta_id || '-',
      }))

      // Gerar nome do arquivo
      const dataAtual = new Date().toISOString().split('T')[0]
      const nomeArquivo = `Exames_Laboratorio_${dataAtual}.csv`

      // Usar utilitário de exportação CSV
      const { exportToCSV } = await import('@/utils/csv')
      await exportToCSV(dadosExportacao, nomeArquivo, {
        title: 'Relatório de Exames do Laboratório',
        dateRange: `Gerado em ${formatDate(new Date().toISOString(), 'dd/MM/yyyy HH:mm')}`
      })
      
      toast.success(`Exportação realizada com sucesso! ${todasSolicitacoes.length} exame(s) exportado(s).`)
    } catch (error) {
      console.error('Erro ao exportar para CSV:', error)
      toast.error('Erro ao exportar para CSV')
    }
  }

  const handleEdit = (solicitacao: SolicitacaoExameLaboratorio) => {
    setEditingSolicitacao(solicitacao)
    setFormData({
      consulta_id: solicitacao.consulta_id?.toString() || '',
      paciente_id: solicitacao.paciente_id.toString(),
      exame_id: solicitacao.exame_id.toString(),
      medico_solicitante_id: solicitacao.medico_solicitante_id.toString(),
      data_solicitacao: solicitacao.data_solicitacao,
      data_prevista_realizacao: solicitacao.data_prevista_realizacao || '',
      data_realizacao: solicitacao.data_realizacao || '',
      data_resultado: solicitacao.data_resultado || '',
      status: solicitacao.status,
      observacoes: solicitacao.observacoes || '',
      resultado: solicitacao.resultado || '',
      arquivo_resultado: null,
      urgente: solicitacao.urgente,
    })
    setShowForm(true)
  }

  const handleDelete = async (id: number | number[]) => {
    try {
      const ids = Array.isArray(id) ? id : [id]
      let successCount = 0
      let errorCount = 0

      // Deletar cada exame individualmente
      for (const examId of ids) {
        try {
          const response = await fetchWithFallback(
            `${API_URL}/admin/laboratorio/${examId}`,
            `${API_URL}/laboratorio/${examId}`,
            { method: 'DELETE' }
          )

          if (response.ok) {
            successCount++
          } else {
            errorCount++
          }
        } catch (error) {
          console.error(`Erro ao excluir exame ${examId}:`, error)
          errorCount++
        }
      }

      if (successCount > 0) {
        if (ids.length === 1) {
          toast.success('Solicitação excluída com sucesso!')
        } else {
          toast.success(`${successCount} solicitação(ões) excluída(s) com sucesso!`)
        }
        fetchSolicitacoes()
      }

      if (errorCount > 0) {
        toast.error(`${errorCount} solicitação(ões) não puderam ser excluída(s)`)
      }
    } catch (error) {
      console.error('Erro ao excluir:', error)
      toast.error('Erro ao excluir solicitação(ões)')
    }
  }

  const handleDeleteGrupo = (grupo: any) => {
    const ids = grupo.solicitacoes.map((s: SolicitacaoExameLaboratorio) => s.id)
    setDeleteConfirm({ isOpen: true, id: null, ids })
  }

  const handleDownload = async (id: number) => {
    try {
      const response = await fetchWithFallback(
        `${API_URL}/admin/laboratorio/${id}/download`,
        `${API_URL}/laboratorio/${id}/download`,
        {}
      )

      if (response.ok) {
        const blob = await response.blob()
        const url = window.URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = `resultado-exame-${id}.pdf`
        document.body.appendChild(a)
        a.click()
        window.URL.revokeObjectURL(url)
        document.body.removeChild(a)
      } else {
        toast.error('Erro ao baixar arquivo')
      }
    } catch (error) {
      console.error('Erro ao baixar:', error)
      toast.error('Erro ao baixar arquivo')
    }
  }

  const handleConcluirRapido = async (id: number) => {
    try {
      const apiUrl = API_URL || 'http://localhost:8001/api'
      const formData = new FormData()
      formData.append('status', 'concluido')
      formData.append('data_resultado', new Date().toISOString().split('T')[0])

      const response = await fetchWithFallback(
        `${apiUrl}/admin/laboratorio/${id}`,
        `${apiUrl}/laboratorio/${id}`,
        {
          method: 'PUT',
          body: formData,
        }
      )

      if (response.ok) {
        toast.success('Exame marcado como concluído!')
        await fetchSolicitacoes()
        if (abaAtiva === 'abertos') {
          setAbaAtiva('concluidos')
        }
      } else {
        const errorData = await response.json()
        toast.error(errorData.message || 'Erro ao concluir exame')
      }
    } catch (error) {
      console.error('Erro ao concluir exame:', error)
      toast.error('Erro ao concluir exame')
    }
  }

  const resetForm = () => {
    setFormData({
      consulta_id: '',
      paciente_id: '',
      exame_id: '',
      medico_solicitante_id: '',
      data_solicitacao: new Date().toISOString().split('T')[0],
      data_prevista_realizacao: '',
      data_realizacao: '',
      data_resultado: '',
      status: 'solicitado_medico',
      observacoes: '',
      resultado: '',
      arquivo_resultado: null,
      urgente: false,
    })
  }

  const getStatusBadge = (status: string) => {
    const badges: Record<string, { bg: string; text: string; icon: any; label: string }> = {
      // Novos estados
      solicitado_medico: { bg: 'bg-yellow-100', text: 'text-yellow-800', icon: Clock, label: 'Pendente Triagem' },
      aceite_laboratorio: { bg: 'bg-green-100', text: 'text-green-800', icon: CheckCircle, label: 'Aceito' },
      agendado_laboratorio: { bg: 'bg-blue-100', text: 'text-blue-800', icon: Calendar, label: 'Agendado' },
      nao_realizado_indisponibilidade: { bg: 'bg-red-100', text: 'text-red-800', icon: Ban, label: 'Recusado' },
      em_processamento: { bg: 'bg-purple-100', text: 'text-purple-800', icon: FlaskConical, label: 'Em Processamento' },
      concluido: { bg: 'bg-green-100', text: 'text-green-800', icon: CheckCircle, label: 'Concluído' },
      cancelado_apos_aceite: { bg: 'bg-gray-100', text: 'text-gray-800', icon: XCircle, label: 'Cancelado' },
      // Estados antigos (compatibilidade)
      solicitado: { bg: 'bg-yellow-100', text: 'text-yellow-800', icon: Clock, label: 'Solicitado' },
      agendado: { bg: 'bg-blue-100', text: 'text-blue-800', icon: Calendar, label: 'Agendado' },
      em_andamento: { bg: 'bg-purple-100', text: 'text-purple-800', icon: Loader2, label: 'Em Andamento' },
      cancelado: { bg: 'bg-red-100', text: 'text-red-800', icon: XCircle, label: 'Cancelado' },
    }
    const badge = badges[status] || badges.solicitado_medico
    const Icon = badge.icon
    return (
      <span className={`px-1.5 py-0.5 rounded text-[10px] font-medium flex items-center gap-1 ${badge.bg} ${badge.text}`}>
        <Icon className="w-2.5 h-2.5" />
        {badge.label}
      </span>
    )
  }

  if (authLoading || loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="w-8 h-8 animate-spin text-green-600" />
      </div>
    )
  }

  return (
    <div className="p-2 sm:p-4 lg:p-6">
      <div className="mb-6">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <FlaskConical className="w-8 h-8 text-green-600" />
            <div>
            <h1 className="text-2xl font-bold text-gray-900">Laboratório</h1>
              {user?.hospital && (
                <p className="text-sm text-gray-600 mt-0.5">
                  {user.hospital.nome} {user.hospital.tipo === 'municipal' ? '(Municipal)' : '(Central)'}
                </p>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={exportarParaCSV}
              disabled={solicitacoesAgrupadas.length === 0}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-colors ${
                solicitacoesAgrupadas.length === 0
                  ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                  : 'bg-blue-600 text-white hover:bg-blue-700'
              }`}
              title="Exportar exames para CSV"
            >
              <Download className="w-5 h-5" />
              Exportar CSV
            </button>
            <button
              onClick={() => {
                resetForm()
                setEditingSolicitacao(null)
                setShowForm(true)
              }}
              className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
            >
              <Plus className="w-5 h-5" />
              Nova Solicitação
            </button>
          </div>
        </div>

        {/* Abas de Status */}
        <div className="bg-white rounded-lg shadow mb-6">
          <div className="border-b border-gray-200">
            <nav className="flex -mb-px">
              <button
                onClick={() => {
                  setAbaAtiva('todos')
                  setStatusFilter('')
                  setCurrentPage(1)
                  setBancoUrgenciaSubAba('pendentes')
                }}
                className={`px-6 py-4 text-sm font-medium border-b-2 transition-colors ${
                  abaAtiva === 'todos'
                    ? 'border-gray-500 text-gray-700'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}
              >
                <div className="flex items-center gap-2">
                  <Users className="w-4 h-4" />
                  Todos
                </div>
              </button>
              <button
                onClick={() => {
                  setAbaAtiva('abertos')
                  setStatusFilter('')
                  setCurrentPage(1)
                  setBancoUrgenciaSubAba('pendentes')
                }}
                className={`px-6 py-4 text-sm font-medium border-b-2 transition-colors ${
                  abaAtiva === 'abertos'
                    ? 'border-yellow-500 text-yellow-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}
              >
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4" />
                  Abertos
                </div>
              </button>
              <button
                onClick={() => {
                  setAbaAtiva('concluidos')
                  setStatusFilter('')
                  setCurrentPage(1)
                  setBancoUrgenciaSubAba('pendentes')
                }}
                className={`px-6 py-4 text-sm font-medium border-b-2 transition-colors ${
                  abaAtiva === 'concluidos'
                    ? 'border-green-500 text-green-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}
              >
                <div className="flex items-center gap-2">
                  <CheckCircle className="w-4 h-4" />
                  Concluídos
                </div>
              </button>
              <button
                onClick={() => {
                  setAbaAtiva('banco_urgencia')
                  setStatusFilter('')
                  setCurrentPage(1)
                  // Resetar sub-aba para pendentes quando mudar para banco de urgência
                  setBancoUrgenciaSubAba('pendentes')
                }}
                className={`px-6 py-4 text-sm font-medium border-b-2 transition-colors ${
                  abaAtiva === 'banco_urgencia'
                    ? 'border-red-500 text-red-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}
              >
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4" />
                  Banco de Urgência
                </div>
              </button>
              <button
                onClick={() => {
                  setAbaAtiva('campanha')
                  setStatusFilter('')
                  setCurrentPage(1)
                  setBancoUrgenciaSubAba('pendentes')
                }}
                className={`px-6 py-4 text-sm font-medium border-b-2 transition-colors ${
                  abaAtiva === 'campanha'
                    ? 'border-purple-500 text-purple-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}
              >
                <div className="flex items-center gap-2">
                  <Layers className="w-4 h-4" />
                  Campanha
                </div>
              </button>
            </nav>
          </div>
          
          {/* Sub-abas do Banco de Urgência */}
          {abaAtiva === 'banco_urgencia' && (
            <div className="border-t border-gray-200 bg-gray-50">
              <nav className="flex -mb-px px-4">
                <button
                  onClick={() => {
                    setBancoUrgenciaSubAba('pendentes')
                    setCurrentPage(1)
                  }}
                  className={`px-4 py-3 text-sm font-medium border-b-2 transition-colors ${
                    bancoUrgenciaSubAba === 'pendentes'
                      ? 'border-yellow-500 text-yellow-600'
                      : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4" />
                    Pendentes
                  </div>
                </button>
                <button
                  onClick={() => {
                    setBancoUrgenciaSubAba('concluidos')
                    setCurrentPage(1)
                  }}
                  className={`px-4 py-3 text-sm font-medium border-b-2 transition-colors ${
                    bancoUrgenciaSubAba === 'concluidos'
                      ? 'border-green-500 text-green-600'
                      : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4" />
                    Concluídos
                  </div>
                </button>
              </nav>
            </div>
          )}
        </div>

        {/* Filtros e Ações em Massa */}
        <div className="bg-white p-4 rounded-lg border border-gray-200 mb-6">
          {/* Ações em Massa */}
          {examesSelecionados.size > 0 && (
            <div className="mb-4 p-3 bg-blue-50 border border-blue-200 rounded-lg flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Users className="w-5 h-5 text-blue-600" />
                <span className="text-sm font-medium text-blue-900">
                  {examesSelecionados.size} exame(s) selecionado(s)
                </span>
              </div>
              <div className="flex items-center gap-2">
                {(() => {
                  const selecionados = solicitacoesAgrupadas
                    .flatMap(grupo => Array.isArray(grupo.solicitacoes) ? grupo.solicitacoes : [grupo])
                    .filter((s: any) => examesSelecionados.has(s.id))
                    .filter((s: any) => s.status === 'concluido' && (s.resultado || s.arquivo_resultado))
                  
                  if (selecionados.length > 0) {
                    return (
                      <>
                        <button
                          onClick={() => {
                            setSolicitacoesVerResultadoMassa(selecionados)
                            setShowVerResultadoMassa(true)
                          }}
                          className="px-3 py-1.5 text-sm bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors flex items-center gap-2"
                        >
                          <Eye className="w-4 h-4" />
                          Ver Resultados ({selecionados.length})
                        </button>
                        <button
                          onClick={async () => {
                            try {
                              const apiUrl = API_URL || 'http://localhost:8001/api'
                              const ids = selecionados.map((s: any) => s.id)
                              const url = `${apiUrl}/solicitacoes-exames/resultado-massa`
                              const response = await fetch(url, {
                                method: 'POST',
                                headers: { 
                                  'Authorization': `Bearer ${token}`,
                                  'Content-Type': 'application/json'
                                },
                                body: JSON.stringify({ ids })
                              })
                              if (response.ok) {
                                const blob = await response.blob()
                                const blobUrl = window.URL.createObjectURL(blob)
                                window.open(blobUrl, '_blank')
                                setTimeout(() => window.URL.revokeObjectURL(blobUrl), 100)
                                toast.success('PDF de resultados gerado!')
                              } else {
                                const errorData = await response.json().catch(() => ({ message: 'Erro ao gerar PDF de resultados' }))
                                toast.error(errorData.message || 'Erro ao gerar PDF de resultados')
                              }
                            } catch (error) {
                              console.error('Erro ao gerar PDF de resultados:', error)
                              toast.error('Erro ao gerar PDF de resultados')
                            }
                          }}
                          className="px-3 py-1.5 text-sm bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors flex items-center gap-2"
                        >
                          <FileText className="w-4 h-4" />
                          Gerar PDF ({selecionados.length})
                        </button>
                      </>
                    )
                  }
                  return null
                })()}
                <button
                  onClick={() => {
                    const selecionados = solicitacoesAgrupadas
                      .flatMap(grupo => Array.isArray(grupo.solicitacoes) ? grupo.solicitacoes : [grupo])
                      .filter((s: any) => examesSelecionados.has(s.id))
                    setSolicitacoesInserirResultadoMassa(selecionados)
                    setShowInserirResultado(true)
                  }}
                  className="px-3 py-1.5 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors flex items-center gap-2"
                >
                  <ClipboardList className="w-4 h-4" />
                  Inserir Resultados ({examesSelecionados.size})
                </button>
                <button
                  onClick={() => setExamesSelecionados(new Set())}
                  className="px-3 py-1.5 text-sm border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
                >
                  Limpar Seleção
                </button>
              </div>
            </div>
          )}
          
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Buscar</label>
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Paciente, exame, médico..."
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Status</label>
              <Select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                disabled={abaAtiva !== 'todos'}
                options={[
                  { value: '', label: 'Todos' },
                  { value: 'solicitado', label: 'Solicitado' },
                  { value: 'agendado', label: 'Agendado' },
                  { value: 'em_andamento', label: 'Em Andamento' },
                  { value: 'concluido', label: 'Concluído' },
                  { value: 'cancelado', label: 'Cancelado' },
                ]}
              />
              {abaAtiva !== 'todos' && (
                <p className="text-xs text-gray-500 mt-1">
                  {abaAtiva === 'abertos' ? 'Mostrando apenas exames abertos' : 'Mostrando apenas exames concluídos'}
                </p>
              )}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Paciente</label>
              <Select
                value={pacienteFilter}
                onChange={(e) => setPacienteFilter(e.target.value)}
                options={[
                  { value: '', label: 'Todos' },
                  ...pacientes.map((p) => ({ value: p.id.toString(), label: p.nome })),
                ]}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Urgente</label>
              <Select
                value={urgenteFilter}
                onChange={(e) => setUrgenteFilter(e.target.value)}
                options={[
                  { value: '', label: 'Todos' },
                  { value: 'true', label: 'Sim' },
                  { value: 'false', label: 'Não' },
                ]}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Lista de Solicitações */}
      <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full table-auto">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="px-2 py-2 text-left w-10">
                  <input
                    type="checkbox"
                    checked={examesSelecionados.size > 0 && examesSelecionados.size === solicitacoesAgrupadas.flatMap(g => Array.isArray(g.solicitacoes) ? g.solicitacoes : [g]).length}
                    onChange={(e) => {
                      if (e.target.checked) {
                        const todosIds = solicitacoesAgrupadas
                          .flatMap(g => Array.isArray(g.solicitacoes) ? g.solicitacoes : [g])
                          .map((s: any) => s.id)
                        setExamesSelecionados(new Set(todosIds))
                      } else {
                        setExamesSelecionados(new Set())
                      }
                    }}
                    className="rounded border-gray-300 text-green-600 focus:ring-green-500"
                  />
                </th>
                <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase w-48">PACIENTE</th>
                <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase w-48">EXAME</th>
                <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase w-32">ORIGEM</th>
                <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase w-40">MÉDICO</th>
                <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase w-32">DATA</th>
                <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase w-36">STATUS</th>
                <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase w-24">URGENTE</th>
                <th className="px-3 py-2 text-right text-xs font-medium text-gray-500 uppercase w-40">AÇÕES</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {solicitacoesAgrupadas.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-8 text-center text-gray-500">
                    Nenhuma solicitação encontrada
                  </td>
                </tr>
              ) : (
                solicitacoesAgrupadas.map((grupo) => {
                  if (!grupo.isGrupo) {
                    // Exame único - exibir normalmente
                    const solicitacao = grupo.solicitacoes[0]
                    return (
                      <Fragment key={solicitacao.id}>
                        <tr className={`hover:bg-gray-50 ${examesSelecionados.has(solicitacao.id) ? 'bg-blue-50' : ''}`}>
                        <td className="px-2 py-3">
                          <input
                            type="checkbox"
                            checked={examesSelecionados.has(solicitacao.id)}
                            onChange={(e) => {
                              const newSet = new Set(examesSelecionados)
                              if (e.target.checked) {
                                newSet.add(solicitacao.id)
                              } else {
                                newSet.delete(solicitacao.id)
                              }
                              setExamesSelecionados(newSet)
                            }}
                            className="rounded border-gray-300 text-green-600 focus:ring-green-500"
                          />
                        </td>
                        <td className="px-3 py-3">
                          <div className="text-xs font-medium text-gray-900 truncate">{solicitacao.paciente?.nome}</div>
                        </td>
                        <td className="px-3 py-3">
                          <div className="text-xs text-gray-900 truncate">{solicitacao.exame?.nome}</div>
                        </td>
                        <td className="px-3 py-3">
                          {solicitacao.atendimento_id ? (
                            <span className="px-1.5 py-0.5 bg-green-100 text-green-800 rounded text-[10px] font-medium">
                              Atendimento
                            </span>
                          ) : solicitacao.consulta_id ? (
                            <span className="px-1.5 py-0.5 bg-blue-100 text-blue-800 rounded text-[10px] font-medium">
                              Consulta
                            </span>
                          ) : (
                            <span className="px-1.5 py-0.5 bg-purple-100 text-purple-800 rounded text-[10px] font-medium">
                              Laboratório
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-3">
                          <div className="text-xs text-gray-900 truncate">{solicitacao.medico_solicitante?.nome}</div>
                        </td>
                        <td className="px-3 py-3">
                          <div className="text-xs text-gray-900">{formatDate(solicitacao.data_solicitacao, 'dd/MM/yyyy')}</div>
                        </td>
                        <td className="px-3 py-3">{getStatusBadge(solicitacao.status)}</td>
                        <td className="px-3 py-3">
                          {solicitacao.urgente ? (
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-red-100 text-red-800 flex items-center gap-1 w-fit">
                              <AlertCircle className="w-2.5 h-2.5" />
                              Urgente
                            </span>
                          ) : (
                            <span className="text-xs text-gray-500">-</span>
                          )}
                        </td>
                        <td className="px-3 py-3 text-right">
                          <div className="flex items-center justify-end gap-1">
                            {(solicitacao.resultado || solicitacao.arquivo_resultado) && (
                              <button
                                onClick={() => {
                                  setSolicitacaoVerResultado(solicitacao)
                                  setShowVerResultado(true)
                                }}
                                className="p-1.5 text-green-600 hover:bg-green-50 rounded transition-colors"
                                title="Ver Resultado"
                              >
                                <Eye className="w-3.5 h-3.5" />
                              </button>
                            )}
                            {/* Botão de concluir rápido - apenas para exames na fila (aceitos/agendados) */}
                            {(solicitacao.status === 'aceite_laboratorio' || 
                              solicitacao.status === 'agendado_laboratorio' || 
                              solicitacao.status === 'em_processamento' ||
                              solicitacao.status === 'agendado' ||
                              solicitacao.status === 'em_andamento') && 
                              solicitacao.status !== 'concluido' && (
                              <button
                                onClick={() => handleConcluirRapido(solicitacao.id)}
                                className="p-1.5 text-green-600 hover:bg-green-50 rounded transition-colors"
                                title="Concluir Exame (sem resultado)"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                              <button
                                onClick={() => {
                                setSolicitacaoInserirResultado(solicitacao)
                                setSolicitacoesInserirResultadoMassa([])
                                  setShowInserirResultado(true)
                                }}
                              className={`p-1.5 rounded transition-colors ${
                                solicitacao.status === 'concluido'
                                  ? 'text-green-600 hover:bg-green-50'
                                  : 'text-blue-600 hover:bg-blue-50'
                              }`}
                              title={solicitacao.status === 'concluido' ? 'Editar Resultado' : 'Inserir Resultado'}
                              >
                                <ClipboardList className="w-3.5 h-3.5" />
                              </button>
                            <div className="relative">
                              <button
                                onClick={() => setDocumentosDropdown(documentosDropdown === solicitacao.id ? null : solicitacao.id)}
                                className="p-1.5 text-green-600 hover:bg-green-50 rounded transition-colors relative"
                                title="Documentos"
                              >
                                <MoreVertical className="w-3.5 h-3.5" />
                              </button>
                              
                              {documentosDropdown === solicitacao.id && (
                                <div className="absolute right-0 top-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg z-50 min-w-[180px]">
                                  <div className="py-1">
                                    <button
                                      onClick={async () => {
                                        try {
                                          const apiUrl = API_URL || 'http://localhost:8001/api'
                                          const url = `${apiUrl}/solicitacoes-exames/${solicitacao.id}/requisicao`
                                          const response = await fetch(url, {
                                            method: 'GET',
                                            headers: { 'Authorization': `Bearer ${token}` },
                                          })
                                          if (response.ok) {
                                            const blob = await response.blob()
                                            const blobUrl = window.URL.createObjectURL(blob)
                                            window.open(blobUrl, '_blank')
                                            setTimeout(() => window.URL.revokeObjectURL(blobUrl), 100)
                                            setDocumentosDropdown(null)
                                            toast.success('Requisição gerada!')
                                          }
                                        } catch (error) {
                                          console.error('Erro ao gerar requisição:', error)
                                          toast.error('Erro ao gerar requisição')
                                        }
                                      }}
                                      className="w-full px-3 py-2 text-left text-xs text-gray-700 hover:bg-gray-50 flex items-center gap-2"
                                    >
                                      <FileText className="w-3.5 h-3.5" />
                                      Requisição
                                    </button>
                                    
                                    {solicitacao.status === 'concluido' && solicitacao.resultado && (
                                      <button
                                        onClick={async () => {
                                          try {
                                            const apiUrl = API_URL || 'http://localhost:8001/api'
                                            const url = `${apiUrl}/solicitacoes-exames/${solicitacao.id}/resultado`
                                            const response = await fetch(url, {
                                              method: 'GET',
                                              headers: { 'Authorization': `Bearer ${token}` },
                                            })
                                            if (response.ok) {
                                              const blob = await response.blob()
                                              const blobUrl = window.URL.createObjectURL(blob)
                                              window.open(blobUrl, '_blank')
                                              setTimeout(() => window.URL.revokeObjectURL(blobUrl), 100)
                                              setDocumentosDropdown(null)
                                              toast.success('Resultado gerado!')
                                            }
                                          } catch (error) {
                                            console.error('Erro ao gerar resultado:', error)
                                            toast.error('Erro ao gerar resultado')
                                          }
                                        }}
                                        className="w-full px-3 py-2 text-left text-xs text-gray-700 hover:bg-gray-50 flex items-center gap-2"
                                      >
                                        <ClipboardList className="w-3.5 h-3.5" />
                                        Resultado
                                      </button>
                                    )}
                                  </div>
                                </div>
                              )}
                            </div>
                            
                            <button
                              onClick={() => handleEdit(solicitacao)}
                              className="p-1.5 text-blue-600 hover:bg-blue-50 rounded transition-colors"
                              title="Editar"
                            >
                              <Edit className="w-3.5 h-3.5" />
                            </button>
                            {solicitacao.arquivo_resultado && (
                              <button
                                onClick={() => handleDownload(solicitacao.id)}
                                className="p-1.5 text-green-600 hover:bg-green-50 rounded transition-colors"
                                title="Baixar Resultado"
                              >
                                <Download className="w-3.5 h-3.5" />
                              </button>
                            )}
                            {(user?.role === 'admin' || user?.role === 'admin_master') && (
                              <button
                                onClick={() => setDeleteConfirm({ isOpen: true, id: solicitacao.id })}
                                className="p-1.5 text-red-600 hover:bg-red-50 rounded transition-colors"
                                title="Excluir"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    </Fragment>
                    )
                  } else {
                  // Grupo de exames
                  const isExpanded = gruposExpandidos.has(`grupo_${grupo.chave}`)
                    return (
                    <Fragment key={grupo.chave}>
                      <tr className="bg-gray-50 hover:bg-gray-100">
                        <td colSpan={9} className="px-3 py-2">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                              <button
                          onClick={() => {
                                  const newSet = new Set(gruposExpandidos)
                            if (isExpanded) {
                                    newSet.delete(`grupo_${grupo.chave}`)
                            } else {
                                    newSet.add(`grupo_${grupo.chave}`)
                            }
                                  setGruposExpandidos(newSet)
                          }}
                                className="p-1 text-gray-600 hover:text-gray-900 hover:bg-gray-200 rounded transition-colors"
                        >
                                {isExpanded ? (
                                  <ChevronUp className="w-4 h-4" />
                                ) : (
                                  <ChevronDown className="w-4 h-4" />
                                )}
                              </button>
                                <Layers className="w-4 h-4 text-blue-600" />
                              <span className="text-sm font-medium text-gray-900">
                                Grupo de {grupo.solicitacoes.length} exame(s)
                              </span>
                              {grupo.solicitacoes.some((s: any) => s.resultado || s.arquivo_resultado) && (
                                <span className="px-2 py-0.5 bg-green-100 text-green-800 rounded text-xs font-medium flex items-center gap-1">
                                  <CheckCircle className="w-3 h-3" />
                                  {grupo.solicitacoes.filter((s: any) => s.resultado || s.arquivo_resultado).length} com resultado
                                </span>
                              )}
                              <span className="text-xs text-gray-500">
                                {grupo.solicitacoes[0].paciente?.nome} • {formatDate(grupo.solicitacoes[0].data_solicitacao, 'dd/MM/yyyy')}
                              </span>
                              </div>
                              <div className="flex items-center gap-2">
                                <button
                                  onClick={async () => {
                                    try {
                                      const apiUrl = API_URL || 'http://localhost:8001/api'
                                      const ids = grupo.solicitacoes.map((s: SolicitacaoExameLaboratorio) => s.id)
                                      const url = `${apiUrl}/solicitacoes-exames/requisicao-massa`
                                      const response = await fetch(url, {
                                        method: 'POST',
                                        headers: { 
                                          'Authorization': `Bearer ${token}`,
                                          'Content-Type': 'application/json'
                                        },
                                        body: JSON.stringify({ ids })
                                      })
                                      if (response.ok) {
                                        const blob = await response.blob()
                                        const blobUrl = window.URL.createObjectURL(blob)
                                        window.open(blobUrl, '_blank')
                                        setTimeout(() => window.URL.revokeObjectURL(blobUrl), 100)
                                        toast.success('Requisição em massa gerada!')
                                      } else {
                                      const errorData = await response.json().catch(() => ({ message: 'Erro ao gerar requisição em massa' }))
                                        toast.error(errorData.message || 'Erro ao gerar requisição em massa')
                                      }
                                    } catch (error) {
                                      console.error('Erro ao gerar requisição em massa:', error)
                                      toast.error('Erro ao gerar requisição em massa')
                                    }
                                  }}
                                  className="px-2 py-1 rounded text-xs font-medium bg-green-600 text-white hover:bg-green-700 flex items-center gap-1 transition-colors"
                                  title="Gerar Requisição em Massa"
                                >
                                  <FileText className="w-3 h-3" />
                                  Gerar Requisição
                                </button>
                                {grupo.solicitacoes.some((s: any) => s.status === 'concluido' && (s.resultado || s.arquivo_resultado)) && (
                                  <button
                                    onClick={async () => {
                                      try {
                                        const apiUrl = API_URL || 'http://localhost:8001/api'
                                        const ids = grupo.solicitacoes
                                          .filter((s: any) => s.status === 'concluido' && (s.resultado || s.arquivo_resultado))
                                          .map((s: SolicitacaoExameLaboratorio) => s.id)
                                        
                                        if (ids.length === 0) {
                                          toast.error('Nenhum exame com resultado encontrado neste grupo')
                                          return
                                        }
                                        
                                        const url = `${apiUrl}/solicitacoes-exames/resultado-massa`
                                        const response = await fetch(url, {
                                          method: 'POST',
                                          headers: { 
                                            'Authorization': `Bearer ${token}`,
                                            'Content-Type': 'application/json'
                                          },
                                          body: JSON.stringify({ ids })
                                        })
                                        if (response.ok) {
                                          const blob = await response.blob()
                                          const blobUrl = window.URL.createObjectURL(blob)
                                          window.open(blobUrl, '_blank')
                                          setTimeout(() => window.URL.revokeObjectURL(blobUrl), 100)
                                          toast.success('PDF de resultados gerado!')
                                        } else {
                                          const errorData = await response.json().catch(() => ({ message: 'Erro ao gerar PDF de resultados' }))
                                          toast.error(errorData.message || 'Erro ao gerar PDF de resultados')
                                        }
                                      } catch (error) {
                                        console.error('Erro ao gerar PDF de resultados:', error)
                                        toast.error('Erro ao gerar PDF de resultados')
                                      }
                                    }}
                                    className="px-2 py-1 rounded text-xs font-medium bg-purple-600 text-white hover:bg-purple-700 flex items-center gap-1 transition-colors"
                                    title="Gerar PDF de Resultados"
                                  >
                                    <FileText className="w-3 h-3" />
                                    Gerar Resultados
                                  </button>
                                )}
                                {(user?.role === 'admin' || user?.role === 'admin_master') && (
                                  <button
                                    onClick={() => handleDeleteGrupo(grupo)}
                                    className="px-2 py-1 rounded text-xs font-medium bg-red-600 text-white hover:bg-red-700 flex items-center gap-1 transition-colors"
                                    title="Excluir Grupo"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                    Excluir Grupo
                                  </button>
                                )}
                                <span className="text-xs text-blue-700">
                                  {isExpanded ? 'Ocultar' : 'Expandir'}
                                </span>
                              </div>
                            </div>
                          </td>
                        </tr>
                        
                        {/* Linhas dos exames do grupo (quando expandido) */}
                        {isExpanded && grupo.solicitacoes.map((solicitacao: SolicitacaoExameLaboratorio) => (
                        <Fragment key={solicitacao.id}>
                          <tr className="bg-blue-25 hover:bg-blue-50 border-l-4 border-blue-300">
                            <td className="px-2 py-3">
                              <input
                                type="checkbox"
                                checked={examesSelecionados.has(solicitacao.id)}
                                onChange={(e) => {
                                  const newSet = new Set(examesSelecionados)
                                  if (e.target.checked) {
                                    newSet.add(solicitacao.id)
                                  } else {
                                    newSet.delete(solicitacao.id)
                                  }
                                  setExamesSelecionados(newSet)
                                }}
                                className="rounded border-gray-300 text-green-600 focus:ring-green-500"
                              />
                            </td>
                            <td className="px-3 py-3">
                              <div className="text-xs font-medium text-gray-900 truncate">{solicitacao.paciente?.nome}</div>
                            </td>
                            <td className="px-3 py-3">
                              <div className="text-xs text-gray-900 truncate">{solicitacao.exame?.nome}</div>
                            </td>
                            <td className="px-3 py-3">
                              {solicitacao.atendimento_id ? (
                                <span className="px-1.5 py-0.5 bg-green-100 text-green-800 rounded text-[10px] font-medium">
                                  Atendimento
                                </span>
                              ) : solicitacao.consulta_id ? (
                                <span className="px-1.5 py-0.5 bg-blue-100 text-blue-800 rounded text-[10px] font-medium">
                                  Consulta
                                </span>
                              ) : (
                                <span className="px-1.5 py-0.5 bg-purple-100 text-purple-800 rounded text-[10px] font-medium">
                                  Laboratório
                                </span>
                              )}
                            </td>
                            <td className="px-3 py-3">
                              <div className="text-xs text-gray-900 truncate">{solicitacao.medico_solicitante?.nome}</div>
                            </td>
                            <td className="px-3 py-3">
                              <div className="text-xs text-gray-900">{formatDate(solicitacao.data_solicitacao, 'dd/MM/yyyy')}</div>
                            </td>
                            <td className="px-3 py-3">{getStatusBadge(solicitacao.status)}</td>
                            <td className="px-3 py-3">
                              {solicitacao.urgente ? (
                                <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-red-100 text-red-800 flex items-center gap-1 w-fit">
                                  <AlertCircle className="w-2.5 h-2.5" />
                                  Urgente
                                </span>
                              ) : (
                                <span className="text-xs text-gray-500">-</span>
                              )}
                            </td>
                            <td className="px-3 py-3 text-right">
                              <div className="flex items-center gap-1">
                                {(solicitacao.resultado || solicitacao.arquivo_resultado) && (
                                  <button
                                    onClick={() => {
                                      setSolicitacaoVerResultado(solicitacao)
                                      setShowVerResultado(true)
                                    }}
                                    className="p-1.5 text-green-600 hover:bg-green-50 rounded transition-colors"
                                    title="Ver Resultado"
                                  >
                                    <Eye className="w-3.5 h-3.5" />
                                  </button>
                                )}
                                {solicitacao.status !== 'concluido' && (
                                  <button
                                    onClick={() => handleConcluirRapido(solicitacao.id)}
                                    className="p-1.5 text-green-600 hover:bg-green-50 rounded transition-colors"
                                    title="Concluir Exame (sem resultado)"
                                  >
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                                  <button
                                    onClick={() => {
                                    setSolicitacaoInserirResultado(solicitacao)
                                    setSolicitacoesInserirResultadoMassa([])
                                      setShowInserirResultado(true)
                                    }}
                                  className={`p-1.5 rounded transition-colors ${
                                    solicitacao.status === 'concluido'
                                      ? 'text-green-600 hover:bg-green-50'
                                      : 'text-blue-600 hover:bg-blue-50'
                                  }`}
                                  title={solicitacao.status === 'concluido' ? 'Editar Resultado' : 'Inserir Resultado'}
                                  >
                                    <ClipboardList className="w-3.5 h-3.5" />
                                  </button>
                                <div className="relative">
                                  <button
                                    onClick={() => setDocumentosDropdown(documentosDropdown === solicitacao.id ? null : solicitacao.id)}
                                    className="p-1.5 text-green-600 hover:bg-green-50 rounded transition-colors relative"
                                    title="Documentos"
                                  >
                                    <MoreVertical className="w-3.5 h-3.5" />
                                  </button>
                                  
                                  {documentosDropdown === solicitacao.id && (
                                    <div className="absolute right-0 top-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg z-50 min-w-[180px]">
                                      <div className="py-1">
                                        <button
                                          onClick={async () => {
                                            try {
                                              const apiUrl = API_URL || 'http://localhost:8001/api'
                                              const url = `${apiUrl}/solicitacoes-exames/${solicitacao.id}/requisicao`
                                              const response = await fetch(url, {
                                                method: 'GET',
                                                headers: { 'Authorization': `Bearer ${token}` },
                                              })
                                              if (response.ok) {
                                                const blob = await response.blob()
                                                const blobUrl = window.URL.createObjectURL(blob)
                                                window.open(blobUrl, '_blank')
                                                setTimeout(() => window.URL.revokeObjectURL(blobUrl), 100)
                                                setDocumentosDropdown(null)
                                                toast.success('Requisição gerada!')
                                              }
                                            } catch (error) {
                                              console.error('Erro ao gerar requisição:', error)
                                              toast.error('Erro ao gerar requisição')
                                            }
                                          }}
                                          className="w-full px-3 py-2 text-left text-xs text-gray-700 hover:bg-gray-50 flex items-center gap-2"
                                        >
                                          <FileText className="w-3.5 h-3.5" />
                                          Requisição
                                        </button>
                                        
                                        {solicitacao.status === 'concluido' && solicitacao.resultado && (
                                          <button
                                            onClick={async () => {
                                              try {
                                                const apiUrl = API_URL || 'http://localhost:8001/api'
                                                const url = `${apiUrl}/solicitacoes-exames/${solicitacao.id}/resultado`
                                                const response = await fetch(url, {
                                                  method: 'GET',
                                                  headers: { 'Authorization': `Bearer ${token}` },
                                                })
                                                if (response.ok) {
                                                  const blob = await response.blob()
                                                  const blobUrl = window.URL.createObjectURL(blob)
                                                  window.open(blobUrl, '_blank')
                                                  setTimeout(() => window.URL.revokeObjectURL(blobUrl), 100)
                                                  setDocumentosDropdown(null)
                                                  toast.success('Resultado gerado!')
                                                }
                                              } catch (error) {
                                                console.error('Erro ao gerar resultado:', error)
                                                toast.error('Erro ao gerar resultado')
                                              }
                                            }}
                                            className="w-full px-3 py-2 text-left text-xs text-gray-700 hover:bg-gray-50 flex items-center gap-2"
                                          >
                                            <ClipboardList className="w-3.5 h-3.5" />
                                            Resultado
                                          </button>
                                        )}
                                      </div>
                                    </div>
                                  )}
                                </div>
                                
                                <button
                                  onClick={() => handleEdit(solicitacao)}
                                  className="p-1.5 text-blue-600 hover:bg-blue-50 rounded transition-colors"
                                  title="Editar"
                                >
                                  <Edit className="w-3.5 h-3.5" />
                                </button>
                                {solicitacao.arquivo_resultado && (
                                  <button
                                    onClick={() => handleDownload(solicitacao.id)}
                                    className="p-1.5 text-green-600 hover:bg-green-50 rounded transition-colors"
                                    title="Baixar Resultado"
                                  >
                                    <Download className="w-3.5 h-3.5" />
                                  </button>
                                )}
                                {(user?.role === 'admin' || user?.role === 'admin_master') && (
                                  <button
                                    onClick={() => setDeleteConfirm({ isOpen: true, id: solicitacao.id })}
                                    className="p-1.5 text-red-600 hover:bg-red-50 rounded transition-colors"
                                    title="Excluir"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        </Fragment>
                        ))}
                    </Fragment>
                    )
                  }
                })
              )}
            </tbody>
          </table>
        </div>
        
        {/* Paginação */}
        {pagination.last_page > 1 && (
          <div className="bg-gray-50 px-4 py-3 border-t border-gray-200">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
              <p className="text-xs text-gray-600">
                Mostrando <span className="font-medium text-gray-900">{pagination.from || 0}</span> a{' '}
                <span className="font-medium text-gray-900">{pagination.to || 0}</span> de{' '}
                <span className="font-medium text-gray-900">{pagination.total || 0}</span> solicitaç{pagination.total !== 1 ? 'ões' : 'ão'}
              </p>
              
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                  disabled={currentPage === 1 || loading}
                  className="px-3 py-1.5 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1 transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" />
                  Anterior
                </button>
                
                <div className="flex items-center gap-1">
                  {(() => {
                    const pages: (number | string)[] = []
                    const totalPages = pagination.last_page
                    const current = currentPage
                    
                    if (totalPages <= 7) {
                      // Mostrar todas as páginas se houver 7 ou menos
                      for (let i = 1; i <= totalPages; i++) {
                        pages.push(i)
                      }
                    } else {
                      // Sempre mostrar primeira página
                      pages.push(1)
                      
                      if (current <= 4) {
                        // Perto do início
                        for (let i = 2; i <= 5; i++) {
                          pages.push(i)
                        }
                        pages.push('...')
                        pages.push(totalPages)
                      } else if (current >= totalPages - 3) {
                        // Perto do fim
                        pages.push('...')
                        for (let i = totalPages - 4; i <= totalPages; i++) {
                          pages.push(i)
                        }
                      } else {
                        // No meio
                        pages.push('...')
                        for (let i = current - 1; i <= current + 1; i++) {
                          pages.push(i)
                        }
                        pages.push('...')
                        pages.push(totalPages)
                      }
                    }
                    
                    return pages.map((page, idx) => {
                      if (page === '...') {
                        return (
                          <span key={`ellipsis-${idx}`} className="px-2 text-gray-500">
                            ...
                          </span>
                        )
                      }
                      
                      return (
                        <button
                          key={page}
                          onClick={() => setCurrentPage(page as number)}
                          disabled={loading}
                          className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                            currentPage === page
                              ? 'bg-green-600 text-white'
                              : 'border border-gray-300 text-gray-700 hover:bg-gray-50'
                          } disabled:opacity-50 disabled:cursor-not-allowed`}
                        >
                          {page}
                        </button>
                      )
                    })
                  })()}
                </div>
                
                <button
                  onClick={() => setCurrentPage(prev => Math.min(pagination.last_page, prev + 1))}
                  disabled={currentPage === pagination.last_page || loading}
                  className="px-3 py-1.5 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1 transition-colors"
                >
                  Próxima
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Modal de Formulário */}
      {showForm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg max-w-3xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-gray-200">
              <h2 className="text-xl font-bold text-gray-900">
                {editingSolicitacao ? 'Editar Solicitação' : 'Nova Solicitação'}
              </h2>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Consulta (Opcional)</label>
                  <Select
                    value={formData.consulta_id}
                    onChange={(e) => setFormData({ ...formData, consulta_id: e.target.value })}
                    options={[
                      { value: '', label: 'Selecione uma consulta' },
                      ...consultas.map((c) => ({
                        value: c.id.toString(),
                        label: `${formatDate(c.data_consulta, 'dd/MM/yyyy')} - ${c.paciente?.nome}`,
                      })),
                    ]}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Paciente *</label>
                  <Select
                    value={formData.paciente_id}
                    onChange={(e) => setFormData({ ...formData, paciente_id: e.target.value })}
                    options={[
                      { value: '', label: 'Selecione um paciente' },
                      ...pacientes.map((p) => ({ value: p.id.toString(), label: `${p.nome} - ${p.nif}` })),
                    ]}
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Exame *</label>
                  <Select
                    value={formData.exame_id}
                    onChange={(e) => setFormData({ ...formData, exame_id: e.target.value })}
                    options={[
                      { value: '', label: 'Selecione um exame' },
                      ...exames.map((e) => ({ value: e.id.toString(), label: `${e.nome} (${e.codigo})` })),
                    ]}
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Médico Solicitante *</label>
                  <Select
                    value={formData.medico_solicitante_id}
                    onChange={(e) => setFormData({ ...formData, medico_solicitante_id: e.target.value })}
                    options={[
                      { value: '', label: 'Selecione um médico' },
                      ...medicos.map((m) => ({ value: m.id.toString(), label: m.nome })),
                    ]}
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Data Solicitação *</label>
                  <input
                    type="date"
                    value={formData.data_solicitacao}
                    onChange={(e) => setFormData({ ...formData, data_solicitacao: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Data Prevista Realização</label>
                  <input
                    type="date"
                    value={formData.data_prevista_realizacao}
                    onChange={(e) => setFormData({ ...formData, data_prevista_realizacao: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
                  />
                </div>
                {formData.status !== 'solicitado' && (
                  <>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">Data Realização</label>
                      <input
                        type="date"
                        value={formData.data_realizacao}
                        onChange={(e) => setFormData({ ...formData, data_realizacao: e.target.value })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
                      />
                    </div>
                    {formData.status === 'concluido' && (
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">Data Resultado</label>
                        <input
                          type="date"
                          value={formData.data_resultado}
                          onChange={(e) => setFormData({ ...formData, data_resultado: e.target.value })}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
                        />
                      </div>
                    )}
                  </>
                )}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Status *</label>
                  <Select
                    value={formData.status}
                    onChange={(e) => setFormData({ ...formData, status: e.target.value as any })}
                    options={[
                      { value: 'solicitado', label: 'Solicitado' },
                      { value: 'agendado', label: 'Agendado' },
                      { value: 'em_andamento', label: 'Em Andamento' },
                      { value: 'concluido', label: 'Concluído' },
                      { value: 'cancelado', label: 'Cancelado' },
                    ]}
                    required
                  />
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="urgente"
                    checked={formData.urgente}
                    onChange={(e) => setFormData({ ...formData, urgente: e.target.checked })}
                    className="w-4 h-4 text-green-600 border-gray-300 rounded focus:ring-green-500"
                  />
                  <label htmlFor="urgente" className="text-sm font-medium text-gray-700">
                    Urgente
                  </label>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Observações</label>
                <textarea
                  value={formData.observacoes}
                  onChange={(e) => setFormData({ ...formData, observacoes: e.target.value })}
                  rows={3}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
                />
              </div>
              {formData.status === 'concluido' && (
                <>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Resultado</label>
                    <textarea
                      value={formData.resultado}
                      onChange={(e) => setFormData({ ...formData, resultado: e.target.value })}
                      rows={5}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
                      placeholder="Digite o resultado do exame..."
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Arquivo de Resultado</label>
                    <input
                      type="file"
                      accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          arquivo_resultado: e.target.files?.[0] || null,
                        })
                      }
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
                    />
                    {editingSolicitacao?.arquivo_resultado && (
                      <p className="text-xs text-gray-500 mt-1">
                        Arquivo atual: {editingSolicitacao.arquivo_resultado}
                      </p>
                    )}
                  </div>
                </>
              )}
              <div className="flex justify-end gap-3 pt-4 border-t border-gray-200">
                <button
                  type="button"
                  onClick={() => {
                    setShowForm(false)
                    setEditingSolicitacao(null)
                    resetForm()
                  }}
                  className="px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                >
                  {saving ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Salvando...
                    </>
                  ) : (
                    'Salvar'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirmação de Exclusão */}
      <ConfirmDialog
        isOpen={deleteConfirm.isOpen}
        title={deleteConfirm.ids ? "Confirmar Exclusão em Massa" : "Confirmar Exclusão"}
        message={
          deleteConfirm.ids
            ? `Tem certeza que deseja excluir ${deleteConfirm.ids.length} solicitação(ões) deste grupo? Esta ação não pode ser desfeita.`
            : "Tem certeza que deseja excluir esta solicitação? Esta ação não pode ser desfeita."
        }
        onConfirm={() => {
          if (deleteConfirm.ids && deleteConfirm.ids.length > 0) {
            handleDelete(deleteConfirm.ids)
          } else if (deleteConfirm.id) {
            handleDelete(deleteConfirm.id)
          }
          setDeleteConfirm({ isOpen: false, id: null, ids: undefined })
        }}
        onCancel={() => setDeleteConfirm({ isOpen: false, id: null, ids: undefined })}
      />


      {/* Modal de Ver Resultado */}
      {showVerResultado && solicitacaoVerResultado && (
        <VerResultadoModal
          solicitacao={solicitacaoVerResultado}
          onClose={() => {
            setShowVerResultado(false)
            setSolicitacaoVerResultado(null)
          }}
          onDownload={handleDownload}
        />
      )}

      {/* Modal de Ver Resultado em Massa */}
      {showVerResultadoMassa && solicitacoesVerResultadoMassa.length > 0 && (
        <VerResultadoModalMassa
          solicitacoes={solicitacoesVerResultadoMassa}
          onClose={() => {
            setShowVerResultadoMassa(false)
            setSolicitacoesVerResultadoMassa([])
          }}
          onDownload={handleDownload}
        />
      )}

      {/* Modal de Inserir Resultado */}
      {showInserirResultado && (
        <InserirResultadoModal
          solicitacao={solicitacaoInserirResultado || undefined}
          solicitacoes={solicitacoesInserirResultadoMassa.length > 0 ? solicitacoesInserirResultadoMassa : undefined}
          onClose={() => {
            setShowInserirResultado(false)
            setSolicitacaoInserirResultado(null)
            setSolicitacoesInserirResultadoMassa([])
          }}
          onSuccess={async () => {
            // Limpar seleção primeiro
            setExamesSelecionados(new Set())
            // Aguardar um pouco para garantir que o backend processou
            await new Promise(resolve => setTimeout(resolve, 1000))
            // Forçar refresh completo dos dados - resetar para página 1
            setCurrentPage(1)
            await fetchSolicitacoes()
            // Se estiver na aba "Abertos", mudar para "Concluídos" para ver os resultados
            if (abaAtiva === 'abertos') {
              setAbaAtiva('concluidos')
              toast.info('Resultado inserido com sucesso! Mudando para aba "Concluídos".')
            } else {
              toast.success('Resultado inserido com sucesso!')
            }
          }}
        />
      )}

    </div>
  )
}

