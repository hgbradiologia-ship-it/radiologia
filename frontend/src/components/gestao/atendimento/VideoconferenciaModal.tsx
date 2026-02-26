'use client'

import { useEffect, useRef, useState } from 'react'
import { X, Loader2, Video, Users, Mic, MicOff, VideoIcon, VideoOff, FileText, Save, ChevronRight, Pill, ClipboardList, Plus, Trash2 } from 'lucide-react'
import { toast } from '@/components/ui/Toast'
import { API_URL } from '@/config/api'
import { dailyManager } from '@/utils/dailyManager'
import AnamneseForm from './AnamneseForm'
import PrescricaoForm from './PrescricaoForm'
import SolicitarExameModal from './SolicitarExameModal'

// Modo debug - desabilitar em produção
const DEBUG = process.env.NODE_ENV === 'development'

interface VideoconferenciaModalProps {
  isOpen: boolean
  onClose: () => void
  consultaId: number
  nomeUsuario: string
  isMedico?: boolean
}

export default function VideoconferenciaModal({
  isOpen,
  onClose,
  consultaId,
  nomeUsuario,
  isMedico = false,
}: VideoconferenciaModalProps) {
  const dailyContainerRef = useRef<HTMLDivElement>(null)
  const callFrameRef = useRef<any>(null)
  const isInitializingRef = useRef(false) // Flag para evitar múltiplas inicializações simultâneas
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [roomData, setRoomData] = useState<any>(null)
  const [isJoined, setIsJoined] = useState(false)
  const [participants, setParticipants] = useState<any[]>([])
  const [isMuted, setIsMuted] = useState(false)
  const [isVideoOff, setIsVideoOff] = useState(false)
  const [activeTab, setActiveTab] = useState<'anamnese' | 'prescricao' | 'exames'>('anamnese')
  const [showPanel, setShowPanel] = useState(false)
  const [savingAnamnese, setSavingAnamnese] = useState(false)
  const [savingPrescricao, setSavingPrescricao] = useState(false)
  const [savingExames, setSavingExames] = useState(false)
  const [consultaData, setConsultaData] = useState<any>(null)
  const [examesDisponiveis, setExamesDisponiveis] = useState<any[]>([])
  const [loadingExames, setLoadingExames] = useState(false)
  
  // Estado da anamnese
  const [anamnese, setAnamnese] = useState({
    queixa_principal: '',
    historia_doenca_atual: '',
    historia_patologica_pregressa: '',
    historia_familiar: '',
    historia_social: '',
    exame_fisico: '',
    pressao_arterial: '',
    frequencia_cardiaca: '',
    frequencia_respiratoria: '',
    temperatura: '',
    peso: '',
    altura: '',
    diagnostico: '',
    conduta: '',
  })

  // Estado da prescrição
  const [prescricao, setPrescricao] = useState('')

  // Estado da requisição de exames
  const [examesSelecionados, setExamesSelecionados] = useState<number[]>([])
  const [observacoesExames, setObservacoesExames] = useState('')
  const [urgenteExames, setUrgenteExames] = useState(false)

  // Carregar dados da consulta
  useEffect(() => {
    if (!isOpen || !consultaId || !isMedico) return

    const loadConsulta = async () => {
      try {
        const token = localStorage.getItem('token')
        const response = await fetch(
          `${API_URL}/consultas/${consultaId}`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        )

        if (response.ok) {
          const data = await response.json()
          setConsultaData(data)
          // Preencher anamnese com dados existentes
          if (data) {
            setAnamnese({
              queixa_principal: data.queixa_principal || '',
              historia_doenca_atual: data.historia_doenca_atual || '',
              historia_patologica_pregressa: data.historia_patologica_pregressa || '',
              historia_familiar: data.historia_familiar || '',
              historia_social: data.historia_social || '',
              exame_fisico: data.exame_fisico || '',
              pressao_arterial: data.pressao_arterial || '',
              frequencia_cardiaca: data.frequencia_cardiaca || '',
              frequencia_respiratoria: data.frequencia_respiratoria || '',
              temperatura: data.temperatura || '',
              peso: data.peso || '',
              altura: data.altura || '',
              diagnostico: data.diagnostico || '',
              conduta: data.conduta || '',
            })
            setPrescricao(data.prescricao || '')
          }
        }
      } catch (err) {
        console.error('Erro ao carregar consulta:', err)
      }
    }

    loadConsulta()
  }, [isOpen, consultaId, isMedico])

  // Carregar exames disponíveis
  useEffect(() => {
    if (!isOpen || !isMedico) return

    const loadExames = async () => {
      setLoadingExames(true)
      try {
        const token = localStorage.getItem('token')
        const response = await fetch(
          `${API_URL}/exames`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        )

        if (response.ok) {
          const data = await response.json()
          setExamesDisponiveis(data.data || data || [])
        }
      } catch (err) {
        console.error('Erro ao carregar exames:', err)
      } finally {
        setLoadingExames(false)
      }
    }

    loadExames()
  }, [isOpen, isMedico])

  // Carregar sala e token
  useEffect(() => {
    if (!isOpen || !consultaId) return

    // Interceptar e suprimir logs do console que mencionam "daily.co" ou expõem detalhes técnicos
    const originalError = console.error
    const originalWarn = console.warn
    const originalLog = console.log
    
    const shouldSuppress = (args: any[]): boolean => {
      const message = args.map(arg => {
        if (typeof arg === 'string') return arg
        if (arg?.message) return arg.message
        if (arg?.errorMsg) return arg.errorMsg
        return JSON.stringify(arg)
      }).join(' ')
      
      return message.includes('daily.co') || 
             message.includes('gs.daily.co') ||
             message.includes('wss.daily.co') ||
             message.includes('signaling socket closed') ||
             message.includes('WebSocket connection to') ||
             message.includes('ERR_INTERNET_DISCONNECTED') ||
             message.includes('rooms/check/')
    }
    
    // Sobrescrever console.error apenas em produção
    if (!DEBUG) {
      console.error = (...args: any[]) => {
        if (!shouldSuppress(args)) {
          originalError.apply(console, args)
        }
      }
      
      console.warn = (...args: any[]) => {
        if (!shouldSuppress(args)) {
          originalWarn.apply(console, args)
        }
      }
      
      console.log = (...args: any[]) => {
        if (!shouldSuppress(args)) {
          originalLog.apply(console, args)
        }
      }
    }

    const loadRoom = async () => {
      try {
        setLoading(true)
        setError(null)

        const token = localStorage.getItem('token')
        const response = await fetch(
          `${API_URL}/daily/consulta/${consultaId}/room`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        )

        if (!response.ok) {
          const errorData = await response.json()
          throw new Error(errorData.message || 'Erro ao carregar sala')
        }

        const data = await response.json()
        setRoomData(data)

        // Aguardar um pouco para garantir que o container está montado no DOM
        await new Promise(resolve => setTimeout(resolve, 300))

        // Verificar se o container está montado
        if (!dailyContainerRef.current || !dailyContainerRef.current.isConnected) {
          throw new Error('Container de videoconferência não está disponível. Tente novamente.')
        }

        // Inicializar videoconferência
        if (data.current_user_token && data.room) {
          await initializeDaily(data.room.url, data.current_user_token)
        } else {
          throw new Error('Token ou URL da sala não disponível')
        }
      } catch (err: any) {
        // Log apenas em modo debug
        if (DEBUG) {
          console.error('Erro ao carregar sala:', err)
        }
        
        // Tratar erros de rede com mensagens genéricas
        const errorMsg = err.message || ''
        let errorMessage = 'Erro ao carregar videoconferência'
        
        if (errorMsg.includes('Failed to fetch') || 
            errorMsg.includes('ERR_INTERNET_DISCONNECTED') ||
            errorMsg.includes('network') ||
            errorMsg.includes('NetworkError') ||
            err.name === 'TypeError' && errorMsg.includes('fetch')) {
          errorMessage = 'Não foi possível conectar ao servidor. Verifique sua conexão com a internet e tente novamente.'
        } else if (errorMsg) {
          errorMessage = errorMsg
        }
        
        setError(errorMessage)
        setLoading(false)
      }
    }

    loadRoom()

    return () => {
      // Cleanup: destruir instância de videoconferência quando o componente desmontar ou fechar
      if (callFrameRef.current) {
        try {
          callFrameRef.current.destroy()
        } catch (e) {
          console.warn('Erro ao destruir videoconferência no cleanup:', e)
        }
        dailyManager.unregisterInstance(callFrameRef.current)
        callFrameRef.current = null
      }
      
      // Limpar container
      if (dailyContainerRef.current) {
        dailyContainerRef.current.innerHTML = ''
      }
      
      // Restaurar console original
      if (!DEBUG) {
        console.error = originalError
        console.warn = originalWarn
        console.log = originalLog
      }
    }
  }, [isOpen, consultaId])

  const initializeDaily = async (roomUrl: string, token: string) => {
    // Evitar múltiplas inicializações simultâneas
    if (isInitializingRef.current) {
      if (DEBUG) console.warn('Inicialização já em andamento, ignorando chamada duplicada')
      return
    }
    
    // Verificar ambiente - Daily.co tem seus próprios mecanismos de detecção de WebRTC
    // Não bloquear prematuramente, deixar o Daily.co lidar com detecção e erros
    if (typeof window !== 'undefined') {
      const hostname = window.location.hostname
      const isLocal = hostname === 'localhost' ||
                      hostname === '127.0.0.1' ||
                      hostname.startsWith('192.168.') ||
                      hostname.startsWith('10.') ||
                      (hostname.startsWith('172.') && 
                       parseInt(hostname.split('.')[1] || '0', 10) >= 16 &&
                       parseInt(hostname.split('.')[1] || '0', 10) <= 31) ||
                      // Permitir IPs públicos também (102.219.124.188, etc)
                      /^\d+\.\d+\.\d+\.\d+$/.test(hostname)
      
      const isSecure = window.location.protocol === 'https:' || isLocal
      
      // Log de debug apenas
      if (DEBUG) {
        console.log('Video Environment Check:', {
          hostname,
          isLocal,
          isSecure,
          protocol: window.location.protocol,
          userAgent: navigator.userAgent
        })
      }
      
      // Aviso mas não bloqueia - Daily.co pode funcionar mesmo em HTTP para IPs
      if (!isSecure && !isLocal) {
        if (DEBUG) console.warn('Acesso via HTTP detectado. WebRTC pode ter limitações, mas Daily.co tentará funcionar.')
      }
    }
    
    if (dailyManager.isCreating()) {
      if (DEBUG) console.warn('Outra instância está sendo criada, aguardando...')
      await new Promise(resolve => setTimeout(resolve, 2000))
      if (dailyManager.isCreating()) {
        throw new Error('Outra instância de videoconferência está sendo criada. Aguarde e tente novamente.')
      }
    }
    
    isInitializingRef.current = true
    dailyManager.setCreating(true)
    
    // Destruir qualquer instância ativa ANTES de começar
    try {
      if (DEBUG) console.log('Destruindo instâncias ativas de videoconferência...')
      await dailyManager.destroyActiveInstance()
      await new Promise(resolve => setTimeout(resolve, 1000))
    } catch (e) {
      if (DEBUG) console.warn('Erro ao destruir instâncias ativas:', e)
    }
    
    try {
      // IMPORTANTE: Destruir qualquer instância anterior de videoconferência antes de criar uma nova
      if (callFrameRef.current) {
        if (DEBUG) console.log('Destruindo instância anterior de videoconferência...')
        try {
          callFrameRef.current.destroy()
          // Aguardar mais tempo após destruir para garantir que o sistema limpou tudo internamente
          await new Promise(resolve => setTimeout(resolve, 500))
        } catch (destroyError) {
          if (DEBUG) console.warn('Erro ao destruir instância anterior:', destroyError)
        }
        dailyManager.unregisterInstance(callFrameRef.current)
        callFrameRef.current = null
      }
      
      // Limpar completamente o container antes de criar novo frame
      if (dailyContainerRef.current) {
        dailyContainerRef.current.innerHTML = ''
        // Forçar reflow
        void dailyContainerRef.current.offsetHeight
      }
      
      // Aguardar um pouco após limpar para garantir que o DOM foi atualizado
      await new Promise(resolve => setTimeout(resolve, 500))
      
      // Aguardar mais tempo para garantir que o DOM está totalmente renderizado
      await new Promise(resolve => setTimeout(resolve, 500))
      
      if (!dailyContainerRef.current) {
        throw new Error('Container de videoconferência não encontrado')
      }

      // Verificar se o container está no DOM e visível
      if (!dailyContainerRef.current.isConnected) {
        throw new Error('Container de videoconferência não está no DOM')
      }

      // Verificar se o container tem dimensões válidas
      let rect = dailyContainerRef.current.getBoundingClientRect()
      let attempts = 0
      while ((rect.width === 0 || rect.height === 0) && attempts < 5) {
        if (DEBUG) console.warn(`Container tem dimensões zero (tentativa ${attempts + 1}), aguardando...`)
        await new Promise(resolve => setTimeout(resolve, 300))
        rect = dailyContainerRef.current.getBoundingClientRect()
        attempts++
      }
      
      if (rect.width === 0 || rect.height === 0) {
        throw new Error('Container de videoconferência não tem dimensões válidas após múltiplas tentativas')
      }
      
      if (DEBUG) console.log('Container pronto:', { width: rect.width, height: rect.height })

      // Verificar novamente se o container ainda existe após os delays
      if (!dailyContainerRef.current) {
        throw new Error('Container de videoconferência não encontrado após inicialização')
      }

      // Importar biblioteca de videoconferência dinamicamente (apenas no cliente)
      // Aguardar um pouco mais para garantir que o módulo está totalmente carregado
      await new Promise(resolve => setTimeout(resolve, 200))
      
      const DailyModule = await import('@daily-co/daily-js')
      
      // Verificar estrutura do módulo - a biblioteca pode exportar de diferentes formas
      let DailyIframe: any = null
      const DailyModuleAny = DailyModule as any
      
      // Tentar diferentes formas de acessar o módulo
      if (DailyModuleAny.default && typeof DailyModuleAny.default.createFrame === 'function') {
        DailyIframe = DailyModuleAny.default
      } else if (DailyModuleAny.default && DailyModuleAny.default.default && typeof DailyModuleAny.default.default.createFrame === 'function') {
        DailyIframe = DailyModuleAny.default.default
      } else if (typeof DailyModuleAny.createFrame === 'function') {
        DailyIframe = DailyModuleAny
      } else if (typeof DailyModuleAny === 'function') {
        DailyIframe = DailyModuleAny
      } else if (DailyModuleAny.DailyIframe && typeof DailyModuleAny.DailyIframe.createFrame === 'function') {
        DailyIframe = DailyModuleAny.DailyIframe
      } else {
        // Tentar acessar diretamente como objeto
        const moduleKeys = Object.keys(DailyModuleAny)
        if (DEBUG) {
          console.log('Módulo de videoconferência - chaves:', moduleKeys)
          console.log('Estrutura do módulo:', DailyModule)
        }
        
        // Procurar por qualquer propriedade que tenha createFrame
        for (const key of moduleKeys) {
          const value = (DailyModule as any)[key]
          if (value && typeof value.createFrame === 'function') {
            DailyIframe = value
            break
          }
        }
        
        if (!DailyIframe) {
          throw new Error('Sistema de videoconferência não foi carregado corretamente. Estrutura do módulo desconhecida.')
        }
      }

      // Verificar se createFrame existe
      if (!DailyIframe || typeof DailyIframe.createFrame !== 'function') {
        console.error('Módulo de videoconferência:', DailyIframe)
        console.error('Tipo do módulo:', typeof DailyIframe)
        throw new Error('Sistema de videoconferência não foi carregado corretamente. createFrame não encontrado.')
      }
      
      // Tentar usar o método load() se disponível para pré-carregar o bundle
      if (typeof DailyIframe.load === 'function') {
        try {
          if (DEBUG) console.log('Pré-carregando sistema de videoconferência...')
          await DailyIframe.load()
          if (DEBUG) console.log('Sistema de videoconferência pré-carregado com sucesso')
        } catch (loadError) {
          if (DEBUG) console.warn('Erro ao pré-carregar sistema de videoconferência (continuando mesmo assim):', loadError)
        }
      }
      
      // Aguardar mais um pouco antes de criar o frame para garantir que tudo está pronto
      await new Promise(resolve => setTimeout(resolve, 500))

      // Verificar se o container ainda existe e está no DOM
      if (!dailyContainerRef.current || !dailyContainerRef.current.isConnected) {
        throw new Error('Container de videoconferência não está disponível')
      }

      // Criar instância de videoconferência com tratamento de erro específico
      try {
        // Garantir que o container tenha dimensões mínimas
        if (dailyContainerRef.current) {
          const rect = dailyContainerRef.current.getBoundingClientRect()
          if (rect.width === 0 || rect.height === 0) {
            if (DEBUG) console.warn('Container tem dimensões zero, aguardando...')
            await new Promise(resolve => setTimeout(resolve, 300))
            // Verificar novamente após aguardar
            const newRect = dailyContainerRef.current.getBoundingClientRect()
            if (newRect.width === 0 || newRect.height === 0) {
              throw new Error('Container de videoconferência não tem dimensões válidas')
            }
          }
        }

        // Verificar novamente se o container ainda existe
        if (!dailyContainerRef.current || !dailyContainerRef.current.isConnected) {
          throw new Error('Container de videoconferência não está disponível para criar o frame')
        }

        // Criar o frame - usar uma abordagem mais robusta
        // O sistema pode ter problemas se o container não estiver totalmente renderizado
        let frameCreated = false
        let attempts = 0
        const maxAttempts = 3
        
        while (!frameCreated && attempts < maxAttempts) {
          try {
            attempts++
            if (DEBUG) console.log(`Tentativa ${attempts} de criar frame de videoconferência`)
            
            // Verificar novamente se o container existe e está no DOM
            if (!dailyContainerRef.current || !dailyContainerRef.current.isConnected) {
              throw new Error('Container não está disponível')
            }
            
            // Verificar dimensões novamente
            const currentRect = dailyContainerRef.current.getBoundingClientRect()
            if (currentRect.width === 0 || currentRect.height === 0) {
              if (DEBUG) console.warn('Container ainda sem dimensões, aguardando...')
              await new Promise(resolve => setTimeout(resolve, 300))
              continue
            }
            
            // Usar requestAnimationFrame para garantir que o DOM está totalmente renderizado
            await new Promise<void>((resolve) => {
              requestAnimationFrame(() => {
                requestAnimationFrame(() => {
                  resolve()
                })
              })
            })
            
            // Forçar um reflow do DOM antes de criar o frame
            void dailyContainerRef.current.offsetHeight
            
            // Criar o frame com configurações mínimas primeiro
            // Usar try-catch interno para capturar erros específicos do sistema
            try {
              // Verificar se o container ainda existe antes de criar
              if (!dailyContainerRef.current || !dailyContainerRef.current.isConnected) {
                throw new Error('Container não está disponível antes de criar frame')
              }
              
              // Criar o frame - usar apenas propriedades válidas
              const frameOptions: any = {
                showLeaveButton: false,
                showFullscreenButton: false,
                showParticipantsBar: false,
                iframeStyle: {
                  position: 'absolute',
                  width: '100%',
                  height: '100%',
                  border: 'none',
                },
              }
              
              // Criar o frame - usar uma abordagem mais defensiva
              if (DEBUG) console.log('Criando frame de videoconferência...')
              
              // Verificar novamente o container antes de criar
              if (!dailyContainerRef.current || !dailyContainerRef.current.isConnected) {
                throw new Error('Container não está disponível no momento da criação')
              }
              
              // Tentar criar o frame - suprimindo erros de postMessage que podem ser não-críticos
              // O erro de postMessage pode ocorrer dentro do createFrame mas o frame ainda pode funcionar
              let frameCreationError: any = null
              
              // Tentar criar o frame - pode lançar erro de postMessage internamente
              // Mas vamos tentar continuar mesmo se houver esse erro
              try {
                callFrameRef.current = DailyIframe.createFrame(
                  dailyContainerRef.current,
                  frameOptions
                )
                // Registrar a instância no gerenciador
                if (callFrameRef.current) {
                  dailyManager.registerInstance(callFrameRef.current)
                }
              } catch (immediateError: any) {
                // Se o erro for sobre postMessage, pode ser um problema interno do sistema
                // Mas vamos verificar se o frame foi criado mesmo assim
                if (immediateError.message?.includes('postMessage') || 
                    immediateError.message?.includes('null') ||
                    immediateError.message?.includes('is not an object')) {
                  if (DEBUG) console.warn('Erro de postMessage durante createFrame (pode ser não-crítico):', immediateError.message)
                  frameCreationError = immediateError
                  
                  // Aguardar um pouco para ver se o frame foi criado mesmo com o erro
                  await new Promise(resolve => setTimeout(resolve, 500))
                  
                  // Se o frame não foi criado, tentar novamente
                  if (!callFrameRef.current) {
                    if (DEBUG) console.log('Frame não foi criado, tentando novamente...')
                    try {
                      callFrameRef.current = DailyIframe.createFrame(
                        dailyContainerRef.current,
                        frameOptions
                      )
                    } catch (retryError: any) {
                      // Se ainda falhar, lançar o erro original
                      throw immediateError
                    }
                  }
                } else {
                  throw immediateError
                }
              }
              
              // Verificar se foi criado
              if (!callFrameRef.current) {
                throw new Error('createFrame retornou null')
              }
              
              // Aguardar um pouco após criar o frame para garantir que foi inicializado internamente
              await new Promise(resolve => setTimeout(resolve, 500))
              
              // Verificar novamente se ainda existe após o delay
              if (!callFrameRef.current) {
                throw new Error('Frame foi destruído após criação')
              }
              
              // Se chegou aqui, o frame foi criado com sucesso (mesmo que tenha havido erro de postMessage)
              frameCreated = true
              // Registrar a instância no gerenciador
              if (callFrameRef.current) {
                dailyManager.registerInstance(callFrameRef.current)
              }
              if (DEBUG) console.log('Frame de videoconferência criado com sucesso' + (frameCreationError ? ' (com aviso de postMessage)' : ''))
            } catch (createError: any) {
              // Se o erro for sobre postMessage, pode ser um problema de timing interno do sistema
              // Mas vamos verificar se o frame foi criado mesmo assim antes de lançar o erro
              if (createError.message?.includes('postMessage') || 
                  createError.message?.includes('null') ||
                  createError.message?.includes('is not an object')) {
                if (DEBUG) console.warn('Erro interno do sistema durante createFrame:', createError.message)
                
                // Aguardar um pouco para ver se o frame foi criado mesmo com o erro
                await new Promise(resolve => setTimeout(resolve, 500))
                
                // Se o frame foi criado mesmo com o erro, continuar
                if (callFrameRef.current) {
                  if (DEBUG) console.log('Frame foi criado mesmo com erro de postMessage, continuando...')
                  frameCreated = true
                  return // Sair do try-catch interno, frame foi criado
                }
                
                // Se não foi criado, lançar o erro para ser capturado pelo catch externo
                throw createError
              }
              throw createError
            }
          } catch (frameError: any) {
            if (DEBUG) console.warn(`Erro na tentativa ${attempts}:`, frameError.message)
            
            // Se não for a última tentativa e o erro for relacionado a postMessage ou null
            if (attempts < maxAttempts && (
              frameError.message?.includes('postMessage') || 
              frameError.message?.includes('null') ||
              frameError.message?.includes('is not an object')
            )) {
              // Limpar qualquer tentativa anterior
              if (callFrameRef.current) {
                try {
                  callFrameRef.current.destroy()
                } catch (e) {
                  // Ignorar erro ao destruir
                }
                dailyManager.unregisterInstance(callFrameRef.current)
                callFrameRef.current = null
              }
              
              // Limpar container completamente
              if (dailyContainerRef.current) {
                dailyContainerRef.current.innerHTML = ''
                // Forçar reflow
                void dailyContainerRef.current.offsetHeight
              }
              
              // Aguardar antes de tentar novamente (aumentar o delay a cada tentativa)
              await new Promise(resolve => setTimeout(resolve, 1000 * attempts))
              
              // Verificar novamente o container
              if (!dailyContainerRef.current || !dailyContainerRef.current.isConnected) {
                throw new Error('Container não está disponível após aguardar')
              }
            } else {
              // Última tentativa ou erro não relacionado a postMessage
              throw frameError
            }
          }
        }
        
        if (!frameCreated) {
          throw new Error('Não foi possível criar o frame de videoconferência após múltiplas tentativas')
        }

        // Verificar se a instância foi criada
        if (!callFrameRef.current) {
          throw new Error('Falha ao criar instância de videoconferência - retornou null')
        }
      } catch (createError: any) {
        const errorMessage = createError.message || createError.error || String(createError)
        const isWebRTC = /WebRTC not supported|not supported or suppressed|WebRTC not available/i.test(errorMessage)
        
        if (DEBUG) {
          console.warn('Erro ao criar frame de videoconferência:', createError)
        } else if (!isWebRTC) {
          console.error('Erro ao criar frame de videoconferência:', createError)
        }
        if (DEBUG && !isWebRTC) {
          console.error('Detalhes do erro:', {
            message: createError.message,
            error: createError.error,
            stack: createError.stack,
            name: createError.name,
            fullError: createError,
            userAgent: navigator?.userAgent,
            protocol: typeof window !== 'undefined' ? window.location.protocol : '',
            hostname: typeof window !== 'undefined' ? window.location.hostname : ''
          })
        }
        
        // Verificar se é erro específico de WebRTC do Daily.co
        if (isWebRTC) {
          
          // Verificar se WebRTC está realmente disponível no navegador
          const hasRTCPeerConnection = !!(window.RTCPeerConnection || 
                                          (window as any).webkitRTCPeerConnection || 
                                          (window as any).mozRTCPeerConnection)
          
          if (!hasRTCPeerConnection) {
            // WebRTC realmente não está disponível
            const errorMsg = 'Seu navegador não suporta videoconferência (WebRTC). Por favor, use um navegador moderno como Chrome, Firefox, Safari ou Edge.'
            setError(errorMsg)
            setLoading(false)
            return
          } else {
            // WebRTC está disponível, mas foi suprimido/bloqueado
            // Pode ser por políticas de segurança, HTTP, ou permissões
            const isHttp = window.location.protocol === 'http:'
            const isLocal = window.location.hostname === 'localhost' || 
                           window.location.hostname === '127.0.0.1' ||
                           /^192\.168\.|^10\.|^172\.(1[6-9]|2[0-9]|3[01])\./.test(window.location.hostname)
            
            let errorMsg = 'WebRTC está bloqueado ou suprimido. Por favor:\n\n'
            
            if (isHttp && !isLocal) {
              errorMsg += '1. ⚠️ O site está em HTTP. Alguns navegadores bloqueiam WebRTC em HTTP.\n'
              errorMsg += '   Recomendado: Use HTTPS ou acesse via localhost/IP local\n\n'
            }
            
            errorMsg += '2. Verifique as configurações do navegador:\n'
            errorMsg += '   - Permita acesso à câmera e microfone\n'
            errorMsg += '   - Desative bloqueadores de rastreamento que podem bloquear WebRTC\n'
            errorMsg += '   - Verifique extensões que podem interferir\n\n'
            errorMsg += '3. Tente:\n'
            errorMsg += '   - Recarregar a página\n'
            errorMsg += '   - Usar uma janela anônima/privada\n'
            errorMsg += '   - Testar em outro navegador\n\n'
            errorMsg += '4. Se o problema persistir, entre em contato com o suporte'
            
            setError(errorMsg)
            setLoading(false)
            return
          }
        }
        
        // Se o erro for relacionado a postMessage, pode ser que o iframe não foi criado corretamente
        if (errorMessage.includes('postMessage')) {
          const errorMsg = 'Erro ao inicializar iframe de videoconferência. Tente fechar e abrir novamente.'
          setError(errorMsg)
          setLoading(false)
          throw new Error(errorMsg)
        }
        
        // Para outros erros, mostrar mensagem genérica mas útil
        const errorMsg = 'Erro ao inicializar videoconferência. Por favor:\n\n' +
          '1. Verifique sua conexão com a internet\n' +
          '2. Permita o acesso à câmera e microfone nas configurações do navegador\n' +
          '3. Tente recarregar a página e abrir novamente\n' +
          '4. Certifique-se de estar usando um navegador moderno (Chrome, Firefox, Safari ou Edge)\n' +
          '5. Se o problema persistir, entre em contato com o suporte'
        setError(errorMsg)
        setLoading(false)
        throw new Error(errorMsg)
      }

      // Event listeners - configurar ANTES de fazer join
      callFrameRef.current
        .on('loaded', () => {
          if (DEBUG) console.log('Iframe de videoconferência carregado')
          // Não definir loading como false aqui, pois ainda não entramos na reunião
        })
        .on('loading', (event: any) => {
          if (DEBUG) console.log('Sistema de videoconferência está carregando:', event)
        })
        .on('error', (event: any) => {
          console.error('Erro no sistema de videoconferência:', event)
        })
        .on('joined-meeting', (event: any) => {
          if (DEBUG) {
            console.log('Entrou na reunião:', event)
            console.log('Participantes na reunião:', event.participants)
            console.log('Local participant:', event.participants?.local)
          }
          setIsJoined(true)
          setParticipants(event.participants || {})
          setLoading(false) // Definir loading como false apenas quando entrar na reunião
          
          // Verificar se há outros participantes e garantir que o vídeo está ativo
          if (event.participants && DEBUG) {
            Object.keys(event.participants).forEach((participantId) => {
              const participant = event.participants[participantId]
              if (!participant.local && participant.video === false) {
                console.warn('Participante sem vídeo detectado:', participant)
              }
            })
          }
        })
        .on('participant-joined', (event: any) => {
          if (DEBUG) {
            console.log('Participante entrou:', event)
            console.log('Participante detalhes:', {
              user_id: event.participant?.user_id,
              user_name: event.participant?.user_name,
              video: event.participant?.video,
              audio: event.participant?.audio,
              local: event.participant?.local,
            })
          }
          setParticipants((prev) => ({
            ...prev,
            [event.participant.user_id]: event.participant,
          }))
        })
        .on('participant-left', (event: any) => {
          if (DEBUG) console.log('Participante saiu:', event)
          setParticipants((prev) => {
            const updated = { ...prev }
            delete updated[event.participant.user_id]
            return updated
          })
        })
        .on('error', (err: any) => {
          // Interceptar erros de conexão e mostrar mensagens genéricas
          const errorMsg = err.errorMsg || err.message || err.error || ''
          
          if (DEBUG) {
            console.error('Erro no sistema de videoconferência:', {
              error: err,
              errorMsg,
              type: err.type,
              fullError: err
            })
          }
          
          // Não bloquear por erros de WebRTC - o Daily.co tem seus próprios mecanismos
          // Ignorar erros de WebRTC e deixar o Daily.co lidar com isso
          if (errorMsg.includes('WebRTC') || 
              errorMsg.includes('not supported') || 
              errorMsg.includes('getUserMedia') ||
              errorMsg.includes('RTCPeerConnection') ||
              errorMsg.toLowerCase().includes('webrtc')) {
            // Apenas logar, não mostrar erro customizado
            console.warn('Erro de WebRTC detectado pelo Daily.co (pode ser temporário ou o Daily.co já está lidando):', errorMsg)
            // Não definir erro aqui - deixar o Daily.co mostrar sua própria mensagem ou tentar novamente
            return
          }
          
          // Tratar erros específicos do sistema com mensagens genéricas
          let errorMessage = 'Erro na videoconferência'
          
          if (errorMsg.includes('signaling connection failed') || 
              errorMsg.includes('signaling socket closed') ||
              errorMsg.includes('WebSocket') ||
              errorMsg.includes('connection failed') ||
              errorMsg.includes('ERR_INTERNET_DISCONNECTED') ||
              errorMsg.includes('network')) {
            errorMessage = 'Não foi possível conectar à videoconferência. Verifique sua conexão com a internet e tente novamente.'
          } else if (err.errorMsg === 'account-missing-payment-method') {
            errorMessage = 'O sistema de videoconferência precisa de configuração. Entre em contato com o administrador.'
          } else if (err.errorMsg === 'Load failed' || errorMsg.includes('Load failed')) {
            errorMessage = 'Não foi possível carregar a videoconferência. Verifique sua conexão e tente novamente.'
          } else if (err.errorMsg && !errorMsg.includes('WebRTC') && !errorMsg.includes('not supported')) {
            // Mensagem genérica para outros erros (exceto WebRTC)
            errorMessage = 'Erro ao conectar à videoconferência. Tente novamente.'
          } else if (err.message && !errorMsg.includes('WebRTC') && !errorMsg.includes('not supported')) {
            // Mensagem genérica para outros erros (exceto WebRTC)
            errorMessage = 'Erro ao conectar à videoconferência. Tente novamente.'
          } else {
            // Para erros de WebRTC ou desconhecidos, não mostrar mensagem customizada
            return
          }
          
          setError(errorMessage)
          setLoading(false)
        })
        .on('left-meeting', () => {
          if (DEBUG) console.log('Saiu da reunião')
          setIsJoined(false)
          onClose()
        })

      // Verificar se a instância foi criada antes de fazer join
      if (!callFrameRef.current) {
        throw new Error('Falha ao criar instância de videoconferência')
      }

      // Aguardar mais tempo para garantir que o iframe foi totalmente criado e renderizado
      await new Promise(resolve => setTimeout(resolve, 2000))

      // Verificar novamente se a instância ainda existe
      if (!callFrameRef.current) {
        throw new Error('Instância de videoconferência foi perdida antes do join')
      }

      // Verificar se o método join existe
      if (typeof callFrameRef.current.join !== 'function') {
        throw new Error('Método join não está disponível no sistema de videoconferência')
      }

      // Verificar se já está na reunião (pode ter entrado automaticamente)
      let state = 'not-loaded'
      try {
        if (typeof callFrameRef.current.meetingState === 'function') {
          state = callFrameRef.current.meetingState()
          if (DEBUG) console.log('Estado atual da reunião:', state)
        }
      } catch (e) {
        if (DEBUG) console.warn('Não foi possível verificar o estado da reunião:', e)
      }

      if (state === 'joined-meeting') {
        if (DEBUG) console.log('Já está na reunião, pulando join')
        setIsJoined(true)
        setLoading(false)
        return
      }

      // Entrar na sala com token
      // Usar apenas a URL da sala, o token será usado automaticamente
      // Extrair apenas o nome da sala da URL para não expor o domínio
      const roomName = roomUrl.split('/').pop() || 'sala'
      if (DEBUG) {
        console.log('Tentando entrar na sala:', roomName)
        console.log('Token disponível:', token ? 'Sim' : 'Não')
      }
      
      try {
        // O método join() aceita apenas url e token (e opcionalmente userName)
        // As outras propriedades devem ser configuradas via setLocalVideo/setLocalAudio após o join
        await callFrameRef.current.join({
          url: roomUrl,
          token: token,
          userName: nomeUsuario,
        })
        if (DEBUG) console.log('Join realizado com sucesso')
        
        // Garantir que o vídeo e áudio local estão ativos após o join
        if (callFrameRef.current && typeof callFrameRef.current.setLocalVideo === 'function') {
          try {
            await callFrameRef.current.setLocalVideo(true)
            if (DEBUG) console.log('Vídeo local ativado')
          } catch (e) {
            if (DEBUG) console.warn('Erro ao ativar vídeo local:', e)
          }
        }
        
        if (callFrameRef.current && typeof callFrameRef.current.setLocalAudio === 'function') {
          try {
            await callFrameRef.current.setLocalAudio(true)
            if (DEBUG) console.log('Áudio local ativado')
          } catch (e) {
            if (DEBUG) console.warn('Erro ao ativar áudio local:', e)
          }
        }
      } catch (joinError: any) {
        // Log apenas em modo debug
        if (DEBUG) {
          console.error('Erro ao fazer join:', joinError)
        }
        
        const errorMsg = joinError.message || joinError.errorMsg || ''
        
        // Tratar erros de conexão com mensagens genéricas
        if (errorMsg.includes('Load failed') || 
            errorMsg.includes('signaling connection failed') ||
            errorMsg.includes('WebSocket') ||
            errorMsg.includes('connection failed') ||
            errorMsg.includes('ERR_INTERNET_DISCONNECTED') ||
            errorMsg.includes('network')) {
          throw new Error('Não foi possível conectar à videoconferência. Verifique sua conexão com a internet e tente novamente.')
        }
        
        // Mensagem genérica para outros erros
        throw new Error('Não foi possível conectar à videoconferência. Tente novamente.')
      }
    } catch (err: any) {
      // Log apenas em modo debug
      if (DEBUG) {
        console.error('Erro ao inicializar videoconferência:', err)
      }
      
      // Limpar instância se houver erro
      if (callFrameRef.current) {
        try {
          callFrameRef.current.destroy()
        } catch (e) {
          // Ignorar erro ao destruir
        }
        dailyManager.unregisterInstance(callFrameRef.current)
        callFrameRef.current = null
      }
      
      // Limpar container
      if (dailyContainerRef.current) {
        dailyContainerRef.current.innerHTML = ''
      }
      
      // Tratar erros com mensagens genéricas
      const errorMsg = err.message || ''
      let errorMessage = 'Erro ao inicializar videoconferência'
      
      if (errorMsg.includes('signaling connection failed') || 
          errorMsg.includes('WebSocket') ||
          errorMsg.includes('connection failed') ||
          errorMsg.includes('ERR_INTERNET_DISCONNECTED') ||
          errorMsg.includes('network')) {
        errorMessage = 'Não foi possível conectar à videoconferência. Verifique sua conexão com a internet e tente novamente.'
      } else if (errorMsg) {
        errorMessage = 'Erro ao inicializar videoconferência: ' + errorMsg
      }
      
      setError(errorMessage)
      setLoading(false)
    } finally {
      // Sempre liberar a flag, mesmo em caso de erro
      isInitializingRef.current = false
      dailyManager.setCreating(false)
    }
  }

  const toggleMute = () => {
    if (callFrameRef.current && typeof callFrameRef.current.setLocalAudio === 'function') {
      try {
        const muted = callFrameRef.current.localAudio()
        callFrameRef.current.setLocalAudio(!muted)
        setIsMuted(!muted)
      } catch (e) {
        console.error('Erro ao alternar áudio:', e)
      }
    }
  }

  const toggleVideo = () => {
    if (callFrameRef.current && typeof callFrameRef.current.setLocalVideo === 'function') {
      try {
        const videoOff = callFrameRef.current.localVideo()
        callFrameRef.current.setLocalVideo(!videoOff)
        setIsVideoOff(!videoOff)
      } catch (e) {
        console.error('Erro ao alternar vídeo:', e)
      }
    }
  }

  const leaveMeeting = () => {
    if (callFrameRef.current && typeof callFrameRef.current.leave === 'function') {
      try {
        callFrameRef.current.leave()
      } catch (e) {
        console.error('Erro ao sair da chamada:', e)
      }
    }
    onClose()
  }

  const handleSaveAnamnese = async () => {
    if (!consultaId) return

    setSavingAnamnese(true)
    try {
      const token = localStorage.getItem('token')
      const response = await fetch(
        `${API_URL}/consultas/${consultaId}`,
        {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(anamnese),
        }
      )

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.message || 'Erro ao salvar anamnese')
      }

      toast.success('Anamnese salva com sucesso!')
    } catch (err: any) {
      console.error('Erro ao salvar anamnese:', err)
      toast.error(err.message || 'Erro ao salvar anamnese')
    } finally {
      setSavingAnamnese(false)
    }
  }

  const handleSavePrescricao = async () => {
    if (!consultaId) return

    setSavingPrescricao(true)
    try {
      const token = localStorage.getItem('token')
      const response = await fetch(
        `${API_URL}/consultas/${consultaId}`,
        {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ prescricao }),
        }
      )

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.message || 'Erro ao salvar prescrição')
      }

      toast.success('Prescrição salva com sucesso!')
    } catch (err: any) {
      console.error('Erro ao salvar prescrição:', err)
      toast.error(err.message || 'Erro ao salvar prescrição')
    } finally {
      setSavingPrescricao(false)
    }
  }

  const handleSaveExames = async () => {
    if (!consultaId || !consultaData || examesSelecionados.length === 0) {
      toast.error('Selecione pelo menos um exame')
      return
    }

    setSavingExames(true)
    try {
      const token = localStorage.getItem('token')
      const medicoId = consultaData.medico_id || consultaData.medico?.id
      const pacienteId = consultaData.paciente_id || consultaData.paciente?.id

      if (!medicoId || !pacienteId) {
        throw new Error('Dados da consulta incompletos')
      }

      // Criar requisições de exames
      const promises = examesSelecionados.map(exameId =>
        fetch(`${API_URL}/laboratorio`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            consulta_id: consultaId,
            paciente_id: pacienteId,
            exame_id: exameId,
            medico_solicitante_id: medicoId,
            data_solicitacao: new Date().toISOString().split('T')[0],
            observacoes: observacoesExames,
            urgente: urgenteExames,
          }),
        })
      )

      const responses = await Promise.all(promises)
      const errors = responses.filter(r => !r.ok)

      if (errors.length > 0) {
        throw new Error('Erro ao criar algumas requisições de exames')
      }

      toast.success(`${examesSelecionados.length} requisição(ões) de exame(s) criada(s) com sucesso!`)
      setExamesSelecionados([])
      setObservacoesExames('')
      setUrgenteExames(false)
    } catch (err: any) {
      console.error('Erro ao salvar exames:', err)
      toast.error(err.message || 'Erro ao criar requisições de exames')
    } finally {
      setSavingExames(false)
    }
  }

  const toggleExameSelection = (exameId: number) => {
    setExamesSelecionados(prev =>
      prev.includes(exameId)
        ? prev.filter(id => id !== exameId)
        : [...prev, exameId]
    )
  }

  if (!isOpen) return null

  const participantCount = Object.keys(participants).length + (isJoined ? 1 : 0)

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-900/70 backdrop-blur-sm" style={{ pointerEvents: 'auto' }}>
      <div className="relative w-full h-full flex flex-col border-t-4 border-green-600" style={{ pointerEvents: 'auto', overflow: 'hidden' }}>
        {/* Header */}
        <div className="absolute top-0 left-0 right-0 z-50 bg-gradient-to-b from-black/80 to-transparent px-4 py-3 flex items-center justify-between pointer-events-auto" style={{ zIndex: 100, height: '60px' }}>
          <div className="flex items-center gap-3">
            <Video className="w-5 h-5 text-white" />
            <h2 className="text-white font-semibold">Videoconferência - {nomeUsuario}</h2>
            {isMedico && (
              <span className="px-2 py-1 bg-green-600 text-white text-xs rounded-full font-semibold">
                Anfitrião
              </span>
            )}
            {isJoined && (
              <div className="flex items-center gap-2 text-white text-sm">
                <Users className="w-4 h-4" />
                <span>{participantCount} {participantCount === 1 ? 'participante' : 'participantes'}</span>
              </div>
            )}
          </div>
          <div className="flex items-center gap-2 pointer-events-auto">
            {/* Botão de Painel de Consulta (apenas para médico) */}
            {isMedico && isJoined && (
              <button
                onClick={() => setShowPanel(!showPanel)}
                className="px-3 py-2 rounded-lg transition-colors bg-green-600 hover:bg-green-700 text-white pointer-events-auto cursor-pointer flex items-center gap-2 font-medium shadow-lg"
                title={showPanel ? 'Ocultar Painel' : 'Mostrar Painel de Consulta'}
              >
                <FileText className="w-5 h-5" />
                <span className="text-sm">Consulta</span>
              </button>
            )}
            {/* Controles de áudio/vídeo */}
            {isJoined && (
              <>
                <button
                  onClick={toggleMute}
                  className={`p-2 rounded-lg transition-colors pointer-events-auto cursor-pointer ${
                    isMuted
                      ? 'bg-red-600 hover:bg-red-700 text-white'
                      : 'bg-white/20 hover:bg-white/30 text-white'
                  }`}
                  title={isMuted ? 'Ativar microfone' : 'Desativar microfone'}
                >
                  {isMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
                </button>
                <button
                  onClick={toggleVideo}
                  className={`p-2 rounded-lg transition-colors pointer-events-auto cursor-pointer ${
                    isVideoOff
                      ? 'bg-red-600 hover:bg-red-700 text-white'
                      : 'bg-white/20 hover:bg-white/30 text-white'
                  }`}
                  title={isVideoOff ? 'Ativar câmera' : 'Desativar câmera'}
                >
                  {isVideoOff ? <VideoOff className="w-5 h-5" /> : <VideoIcon className="w-5 h-5" />}
                </button>
              </>
            )}
            {/* Botão de Terminar Reunião (mais visível quando conectado) */}
            {isJoined && (
              <button
                onClick={leaveMeeting}
                className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg transition-colors pointer-events-auto cursor-pointer font-semibold flex items-center gap-2"
                title="Terminar Reunião"
              >
                <X className="w-4 h-4" />
                <span>Sair</span>
              </button>
            )}
            {/* Botão X simples quando não está conectado */}
            {!isJoined && (
              <button
                onClick={leaveMeeting}
                className="text-white hover:text-gray-300 transition-colors p-2 hover:bg-white/10 rounded-lg pointer-events-auto cursor-pointer"
                title="Fechar"
              >
                <X className="w-6 h-6" />
              </button>
            )}
          </div>
        </div>

        {/* Loading */}
        {loading && !error && (
          <div className="absolute inset-0 flex items-center justify-center bg-black z-20" style={{ marginTop: '60px', height: 'calc(100% - 60px)' }}>
            <div className="text-white text-center">
              <Loader2 className="w-12 h-12 animate-spin mx-auto mb-4" />
              <p className="text-lg">Carregando videoconferência...</p>
              <p className="text-sm text-gray-400 mt-2">
                Conectando à sala de videoconferência...
              </p>
            </div>
          </div>
        )}

        {/* Error - Não mostrar se for erro de WebRTC, deixar o Daily.co lidar */}
        {error && !error.includes('WebRTC') && !error.includes('não suporta videoconferência') && (
          <div className="absolute inset-0 flex items-center justify-center bg-black z-20">
            <div className="text-white text-center max-w-md px-4">
              <div className="bg-red-500/20 border border-red-500 rounded-lg p-6">
                <p className="text-lg font-semibold mb-2">Erro ao carregar videoconferência</p>
                <p className="text-sm text-gray-300 mb-4 whitespace-pre-line">{error}</p>
                <div className="flex gap-3 justify-center">
                  <button
                    onClick={() => {
                      setError(null)
                      setLoading(true)
                      // Tentar novamente sem recarregar a página
                      if (roomData && roomData.current_user_token && roomData.room) {
                        initializeDaily(roomData.room.url, roomData.current_user_token).catch(() => {
                          // Se falhar, recarregar
                          window.location.reload()
                        })
                      } else {
                        window.location.reload()
                      }
                    }}
                    className="px-4 py-2 bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors"
                  >
                    Tentar Novamente
                  </button>
                  <button
                    onClick={onClose}
                    className="px-4 py-2 bg-red-600 hover:bg-red-700 rounded-lg transition-colors"
                  >
                    Fechar
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Container de Videoconferência */}
        <div className="flex-1 w-full relative flex" style={{ marginTop: '60px', height: 'calc(100% - 60px)', zIndex: 1 }}>
          <div 
            ref={dailyContainerRef} 
            className={`flex-1 relative transition-all duration-300 ${showPanel && isMedico ? '' : ''}`}
            style={{ 
              width: showPanel && isMedico ? 'calc(100% - 600px)' : '100%', 
              maxWidth: showPanel && isMedico ? 'calc(100% - 600px)' : '100%',
              height: '100%', 
              zIndex: 1, 
              pointerEvents: 'auto', 
              position: 'relative' 
            }}
          />
          
          {/* Painel de Anamnese (apenas para médico) */}
          {isMedico && isJoined && (
            <div
              className={`absolute top-0 right-0 h-full bg-white shadow-2xl transition-transform duration-300 z-20 ${
                showPanel ? 'translate-x-0' : 'translate-x-full'
              }`}
              style={{ width: '600px' }}
            >
              <div className="h-full flex flex-col">
                {/* Header do painel */}
                <div className="sticky top-0 bg-white border-b border-gray-200 z-10">
                  <div className="px-6 py-4 flex items-center justify-between">
                    <div>
                      <h3 className="text-lg font-bold text-gray-900">Consulta</h3>
                      <p className="text-sm text-gray-600">Preencha durante a consulta</p>
                    </div>
                    <button
                      onClick={() => setShowPanel(false)}
                      className="text-gray-400 hover:text-gray-600 transition-colors"
                    >
                      <ChevronRight className="w-5 h-5" />
                    </button>
                  </div>
                  
                  {/* Abas */}
                  <div className="flex border-b border-gray-200">
                    <button
                      onClick={() => setActiveTab('anamnese')}
                      className={`flex-1 px-4 py-2 text-sm font-medium transition-colors ${
                        activeTab === 'anamnese'
                          ? 'text-green-600 border-b-2 border-green-600'
                          : 'text-gray-600 hover:text-gray-900'
                      }`}
                    >
                      <FileText className="w-4 h-4 inline mr-2" />
                      Anamnese
                    </button>
                    <button
                      onClick={() => setActiveTab('prescricao')}
                      className={`flex-1 px-4 py-2 text-sm font-medium transition-colors ${
                        activeTab === 'prescricao'
                          ? 'text-green-600 border-b-2 border-green-600'
                          : 'text-gray-600 hover:text-gray-900'
                      }`}
                    >
                      <Pill className="w-4 h-4 inline mr-2" />
                      Prescrição
                    </button>
                    <button
                      onClick={() => setActiveTab('exames')}
                      className={`flex-1 px-4 py-2 text-sm font-medium transition-colors ${
                        activeTab === 'exames'
                          ? 'text-green-600 border-b-2 border-green-600'
                          : 'text-gray-600 hover:text-gray-900'
                      }`}
                    >
                      <ClipboardList className="w-4 h-4 inline mr-2" />
                      Exames
                    </button>
                  </div>
                </div>

                {/* Conteúdo das abas */}
                <div className="flex-1 overflow-y-auto">
                  {/* Aba Anamnese */}
                  {activeTab === 'anamnese' && consultaData && (
                    <AnamneseForm
                      consulta={consultaData}
                      inline={true}
                      onClose={() => {}}
                      onSuccess={() => {
                        // Recarregar dados da consulta
                        const loadConsulta = async () => {
                          try {
                            const token = localStorage.getItem('token')
                            const response = await fetch(
                              `${API_URL}/consultas/${consultaId}`,
                              {
                                headers: {
                                  Authorization: `Bearer ${token}`,
                                },
                              }
                            )
                            if (response.ok) {
                              const data = await response.json()
                              setConsultaData(data)
                            }
                          } catch (err) {
                            console.error('Erro ao recarregar consulta:', err)
                          }
                        }
                        loadConsulta()
                      }}
                    />
                  )}

                  {/* Aba Prescrição */}
                  {activeTab === 'prescricao' && consultaData && (
                    <PrescricaoForm
                      consulta={consultaData}
                      inline={true}
                      onClose={() => {}}
                      onSuccess={() => {
                        // Recarregar dados da consulta
                        const loadConsulta = async () => {
                          try {
                            const token = localStorage.getItem('token')
                            const response = await fetch(
                              `${API_URL}/consultas/${consultaId}`,
                              {
                                headers: {
                                  Authorization: `Bearer ${token}`,
                                },
                              }
                            )
                            if (response.ok) {
                              const data = await response.json()
                              setConsultaData(data)
                            }
                          } catch (err) {
                            console.error('Erro ao recarregar consulta:', err)
                          }
                        }
                        loadConsulta()
                      }}
                    />
                  )}

                  {/* Aba Exames */}
                  {activeTab === 'exames' && consultaData && (
                    <SolicitarExameModal
                      consulta={{
                        ...consultaData,
                        id: consultaData.id || consultaId, // Garantir que o id existe
                        paciente_id: consultaData.paciente_id || consultaData.paciente?.id,
                        medico_id: consultaData.medico_id || consultaData.medico?.id,
                      }}
                      inline={true}
                      onClose={() => {}}
                      onSuccess={() => {
                        // Recarregar dados da consulta
                        const loadConsulta = async () => {
                          try {
                            const token = localStorage.getItem('token')
                            const response = await fetch(
                              `${API_URL}/consultas/${consultaId}`,
                              {
                                headers: {
                                  Authorization: `Bearer ${token}`,
                                },
                              }
                            )
                            if (response.ok) {
                              const data = await response.json()
                              setConsultaData(data)
                            }
                          } catch (err) {
                            console.error('Erro ao recarregar consulta:', err)
                          }
                        }
                        loadConsulta()
                      }}
                    />
                  )}

                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

