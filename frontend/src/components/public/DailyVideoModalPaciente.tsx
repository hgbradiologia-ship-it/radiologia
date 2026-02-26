'use client'

import { useEffect, useRef, useState } from 'react'
import { X, Loader2, Video, Users, Mic, MicOff, VideoIcon, VideoOff, FileText, Pill, ClipboardList, ChevronRight, Download } from 'lucide-react'
import { API_URL } from '@/config/api'
import { dailyManager } from '@/utils/dailyManager'

interface DailyVideoModalPacienteProps {
  isOpen: boolean
  onClose: () => void
  consultaId: number
  nomeUsuario: string
  roomUrl: string
  token: string
  nif?: string
}

export default function DailyVideoModalPaciente({
  isOpen,
  onClose,
  consultaId,
  nomeUsuario,
  roomUrl,
  token,
  nif,
}: DailyVideoModalPacienteProps) {
  const dailyContainerRef = useRef<HTMLDivElement>(null)
  const callFrameRef = useRef<any>(null)
  const isInitializingRef = useRef(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [isJoined, setIsJoined] = useState(false)
  const [participants, setParticipants] = useState<any[]>([])
  const [isMuted, setIsMuted] = useState(false)
  const [isVideoOff, setIsVideoOff] = useState(false)
  const [showDocumentos, setShowDocumentos] = useState(false)
  const [documentos, setDocumentos] = useState<any[]>([])
  const [loadingDocumentos, setLoadingDocumentos] = useState(false)
  const [consultaData, setConsultaData] = useState<any>(null)

  useEffect(() => {
    if (!isOpen || !consultaId || !roomUrl || !token) {
      console.log('Aguardando dados para inicializar:', { isOpen, consultaId, hasRoomUrl: !!roomUrl, hasToken: !!token })
      return
    }

    // 🔍 VERIFICAÇÃO: Detectar IP local e informar sobre limitação do Daily.co
    if (typeof window !== 'undefined') {
      const hostname = window.location.hostname
      const isLocalhost = hostname === 'localhost' || hostname === '127.0.0.1'
      const isLocalIp = !isLocalhost && (
        hostname.startsWith('192.168.') || 
        hostname.startsWith('10.') || 
        (hostname.startsWith('172.') && 
         parseInt(hostname.split('.')[1] || '0', 10) >= 16 &&
         parseInt(hostname.split('.')[1] || '0', 10) <= 31)
      )
      
      if (isLocalIp) {
        console.warn('⚠️ DETECÇÃO: Acessando via IP local')
        console.warn('📋 LIMITAÇÃO DO Daily.co:')
        console.warn('   - Daily.co pode bloquear WebRTC em IPs locais, mesmo com HTTPS')
        console.warn('   - Isso é uma política de segurança do Daily.co')
        console.warn('   - O sistema tentará usar o IP mesmo assim')
        console.warn('   - Se falhar, use o botão para redirecionar para localhost')
      }
    }

    console.log('Iniciando Daily.co para paciente:', { consultaId, roomUrl, hasToken: !!token, tokenLength: token?.length })

    let isMounted = true // Flag para verificar se o componente ainda está montado

    const initializeDaily = async () => {
      console.log('initializeDaily chamado')
      
      if (isInitializingRef.current) {
        console.warn('Inicialização já em andamento, ignorando...')
        return
      }
      
      console.log('Verificando suporte ao WebRTC...')
      
      // Verificar suporte ao WebRTC antes de continuar
      // Nota: getUserMedia pode não estar disponível imediatamente, mas o Daily.co pode solicitar permissões depois
      if (typeof window !== 'undefined') {
        // Verificar ambiente - Daily.co tem seus próprios mecanismos de detecção de WebRTC
        // Não bloquear prematuramente, deixar o Daily.co lidar com detecção e erros
        const hostname = window.location.hostname
        const isLocalhost = hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1'
        const isLocalIp = hostname.startsWith('192.168.') || 
                         hostname.startsWith('10.') || 
                         (hostname.startsWith('172.') && 
                          parseInt(hostname.split('.')[1] || '0', 10) >= 16 &&
                          parseInt(hostname.split('.')[1] || '0', 10) <= 31) ||
                         // Permitir IPs públicos também (102.219.124.188, etc)
                         /^\d+\.\d+\.\d+\.\d+$/.test(hostname)
        const isHttps = window.location.protocol === 'https:'
        const isSecure = isHttps || isLocalhost || isLocalIp
        
        console.log('Video Environment Check:', {
          hostname,
          isLocalhost,
          isLocalIp,
          isSecure,
          protocol: window.location.protocol
        })
        
        // Aviso mas não bloqueia - Daily.co pode funcionar mesmo em HTTP para IPs
        if (!isSecure) {
          console.warn('Acesso via HTTP detectado. WebRTC pode ter limitações, mas Daily.co tentará funcionar.')
        }
        
        console.log('Verificação de segurança:', { 
          protocol: window.location.protocol, 
          hostname: hostname, 
          isHttps,
          isLocalhost,
          isLocalIp,
          isSecure,
          isSecureContext: window.isSecureContext
        })
        
        // Verificar se o contexto é realmente seguro para WebRTC
        // Alguns navegadores podem bloquear mesmo em IP local
        if (isLocalIp && !isLocalhost && !isHttps) {
          console.warn('⚠️ Aviso: Acessando via IP local. Se o WebRTC não funcionar, tente usar localhost.')
          console.warn('💡 Dica: Use http://localhost:' + (window.location.port || '3000') + ' para melhor compatibilidade com WebRTC')
        } else if (!isSecure) {
          console.warn('WebRTC pode não funcionar em HTTP para IPs públicos. Recomendado usar HTTPS ou acessar via localhost/IP local.')
        } else if (isLocalhost) {
          console.log('✅ localhost detectado, WebRTC deve funcionar perfeitamente')
        }
      } else {
        console.warn('window não está definido')
      }
      
      console.log('Verificação de WebRTC concluída, continuando...')
      
      console.log('Verificando se outra instância está sendo criada...')
      
      if (dailyManager.isCreating()) {
        console.warn('Outra instância está sendo criada, aguardando...')
        await new Promise(resolve => setTimeout(resolve, 2000))
        if (dailyManager.isCreating()) {
          throw new Error('Outra instância do Daily.co está sendo criada. Aguarde e tente novamente.')
        }
      }
      
      console.log('Marcando inicialização como em andamento...')
      isInitializingRef.current = true
      dailyManager.setCreating(true)
      
      // Destruir qualquer instância ativa ANTES de começar
      try {
        console.log('Destruindo instâncias ativas do Daily.co...')
        await dailyManager.destroyActiveInstance()
        await new Promise(resolve => setTimeout(resolve, 1000))
        console.log('Instâncias ativas destruídas')
      } catch (e) {
        console.warn('Erro ao destruir instâncias ativas:', e)
      }
      
      try {
        console.log('Iniciando processo de inicialização...')
        setLoading(true)
        setError(null)

        // Verificar se ainda está montado
        if (!isMounted) {
          console.warn('Componente desmontado durante inicialização')
          return
        }

        // Destruir qualquer instância anterior
        if (callFrameRef.current) {
          try {
            console.log('Destruindo instância anterior do Daily.co...')
            callFrameRef.current.destroy()
            // Aguardar mais tempo para garantir que o Daily.co limpou tudo internamente
            await new Promise(resolve => setTimeout(resolve, 1000))
          } catch (e) {
            console.warn('Erro ao destruir instância anterior:', e)
          }
          callFrameRef.current = null
        }

        // Limpar container completamente
        if (dailyContainerRef.current) {
          // Remover todos os iframes do container
          const iframes = dailyContainerRef.current.querySelectorAll('iframe')
          iframes.forEach(iframe => {
            try {
              iframe.remove()
            } catch (e) {
              console.warn('Erro ao remover iframe:', e)
            }
          })
          dailyContainerRef.current.innerHTML = ''
          // Forçar reflow
          void dailyContainerRef.current.offsetHeight
        }

        // Aguardar mais tempo após limpar para garantir que não há referências residuais
        await new Promise(resolve => setTimeout(resolve, 1500))

        // Verificar novamente se ainda está montado
        if (!isMounted) {
          console.warn('Componente desmontado após limpeza')
          return
        }
        
        // Verificar se o container ainda existe após a limpeza
        if (!dailyContainerRef.current) {
          console.error('Container foi removido após limpeza')
          throw new Error('Container não está disponível após limpeza')
        }
        
        // Garantir que o container está conectado ao DOM
        if (!dailyContainerRef.current.isConnected) {
          console.error('Container não está conectado ao DOM')
          throw new Error('Container não está conectado ao DOM')
        }

        if (!dailyContainerRef.current || !dailyContainerRef.current.isConnected) {
          throw new Error('Container do Daily.co não está disponível')
        }

        // Importar Daily.co
        await new Promise(resolve => setTimeout(resolve, 300))
        const DailyModule = await import('@daily-co/daily-js')
        
        let DailyIframe: any = null
        if (DailyModule.default && typeof DailyModule.default.createFrame === 'function') {
          DailyIframe = DailyModule.default
        } else if (typeof DailyModule.createFrame === 'function') {
          DailyIframe = DailyModule
        } else if (DailyModule.DailyIframe && typeof DailyModule.DailyIframe.createFrame === 'function') {
          DailyIframe = DailyModule.DailyIframe
        } else {
          throw new Error('Daily.co não foi carregado corretamente')
        }

        // Verificar se há método para destruir todas as instâncias
        // O Daily.co mantém uma referência global, então precisamos garantir que não há instâncias ativas
        if (typeof DailyIframe.destroyAll === 'function') {
          try {
            console.log('Destruindo todas as instâncias do Daily.co...')
            DailyIframe.destroyAll()
            await new Promise(resolve => setTimeout(resolve, 500))
          } catch (e) {
            console.warn('Erro ao destruir todas as instâncias:', e)
          }
        }

        // Tentar acessar instâncias globais se existirem
        if ((window as any).DailyIframe) {
          try {
            const globalInstances = (window as any).DailyIframe._instances || []
            console.log('Instâncias globais encontradas:', globalInstances.length)
            for (const instance of globalInstances) {
              try {
                if (instance && typeof instance.destroy === 'function') {
                  instance.destroy()
                }
              } catch (e) {
                console.warn('Erro ao destruir instância global:', e)
              }
            }
            await new Promise(resolve => setTimeout(resolve, 500))
          } catch (e) {
            console.warn('Erro ao acessar instâncias globais:', e)
          }
        }

        if (typeof DailyIframe.load === 'function') {
          try {
            await DailyIframe.load()
          } catch (e) {
            console.warn('Erro ao pré-carregar Daily.co:', e)
          }
        }

        await new Promise(resolve => setTimeout(resolve, 500))

        // Verificar se o container ainda existe e está no DOM
        if (!dailyContainerRef.current || !dailyContainerRef.current.isConnected) {
          throw new Error('Container do Daily.co não está disponível para criar o frame')
        }

        // Verificar dimensões do container
        const rect = dailyContainerRef.current.getBoundingClientRect()
        if (rect.width === 0 || rect.height === 0) {
          console.warn('Container tem dimensões zero, aguardando...')
          await new Promise(resolve => setTimeout(resolve, 300))
          const newRect = dailyContainerRef.current.getBoundingClientRect()
          if (newRect.width === 0 || newRect.height === 0) {
            throw new Error('Container do Daily.co não tem dimensões válidas')
          }
        }

        // Criar frame com configurações otimizadas para IPs locais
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
          // Configurações para forçar WebRTC mesmo em IPs locais
          activeSpeakerMode: false,
          // customTrayButtons removido - Daily.co espera objeto ou undefined, não array
          // Tentar forçar o uso de WebRTC
          lang: 'pt',
          // Configurações de mídia que podem ajudar
          userData: {
            forceWebRTC: true,
          },
        }
        
        // Adicionar URL da sala se disponível
        if (roomUrl) {
          frameOptions.url = roomUrl
        }
        
        // Para IPs locais, adicionar configurações adicionais
        const hostname = window.location.hostname
        const isLocalIp = hostname.startsWith('192.168.') || 
                         hostname.startsWith('10.') || 
                         (hostname.startsWith('172.') && 
                          parseInt(hostname.split('.')[1] || '0', 10) >= 16 &&
                          parseInt(hostname.split('.')[1] || '0', 10) <= 31)
        
        if (isLocalIp && window.location.protocol === 'http:') {
          // Adicionar configurações específicas para IPs locais
          frameOptions.iframeStyle = {
            ...frameOptions.iframeStyle,
            // Forçar permissões
            allow: 'camera; microphone; autoplay',
          }
          console.log('🔧 Aplicando configurações específicas para IP local')
        }

        // Verificar novamente se não há instância existente antes de criar
        if (callFrameRef.current) {
          console.warn('Ainda há uma instância existente, destruindo antes de criar nova...')
          try {
            callFrameRef.current.destroy()
            await new Promise(resolve => setTimeout(resolve, 500))
          } catch (e) {
            console.warn('Erro ao destruir instância antes de criar:', e)
          }
          callFrameRef.current = null
        }

        // Verificar se o container ainda está disponível
        if (!dailyContainerRef.current || !dailyContainerRef.current.isConnected) {
          throw new Error('Container não está disponível para criar o frame')
        }

        // Limpar container uma última vez antes de criar
        if (dailyContainerRef.current) {
          dailyContainerRef.current.innerHTML = ''
          void dailyContainerRef.current.offsetHeight // Forçar reflow
        }

        await new Promise(resolve => setTimeout(resolve, 300))

        // Verificar se há instâncias ativas antes de criar
        // O Daily.co pode ter uma referência global que precisamos limpar
        let attempts = 0
        const maxAttempts = 3
        
        while (attempts < maxAttempts) {
          try {
            // Tentar acessar e destruir qualquer instância global existente
            if ((window as any).DailyIframe) {
              try {
                // Tentar acessar a lista de instâncias
                const dailyGlobal = (window as any).DailyIframe
                if (dailyGlobal._instances && Array.isArray(dailyGlobal._instances)) {
                  console.log(`Encontradas ${dailyGlobal._instances.length} instâncias globais, destruindo...`)
                  for (const instance of dailyGlobal._instances) {
                    try {
                      if (instance && typeof instance.destroy === 'function') {
                        instance.destroy()
                      }
                    } catch (e) {
                      // Ignorar erros individuais
                    }
                  }
                  // Limpar o array
                  dailyGlobal._instances = []
                }
              } catch (e) {
                console.warn('Não foi possível acessar instâncias globais:', e)
              }
            }
            
            // Aguardar um pouco após limpeza
            await new Promise(resolve => setTimeout(resolve, 500))
            
            // Verificar se o container ainda está disponível
            if (!dailyContainerRef.current || !dailyContainerRef.current.isConnected) {
              throw new Error('Container não está disponível')
            }
            
            // Limpar container uma última vez
            if (dailyContainerRef.current) {
              const iframes = dailyContainerRef.current.querySelectorAll('iframe')
              iframes.forEach(iframe => iframe.remove())
              dailyContainerRef.current.innerHTML = ''
            }
            
            await new Promise(resolve => setTimeout(resolve, 300))
            
            // Verificar uma última vez se há instâncias globais antes de criar
            if ((window as any).DailyIframe) {
              const dailyGlobal = (window as any).DailyIframe
              if (dailyGlobal._instances && Array.isArray(dailyGlobal._instances) && dailyGlobal._instances.length > 0) {
                console.warn(`Ainda há ${dailyGlobal._instances.length} instâncias globais antes da tentativa ${attempts + 1}`)
                // Tentar destruir novamente
                for (const instance of [...dailyGlobal._instances]) {
                  try {
                    if (instance && typeof instance.destroy === 'function') {
                      instance.destroy()
                    }
                  } catch (e) {
                    // Ignorar
                  }
                }
                dailyGlobal._instances = []
                await new Promise(resolve => setTimeout(resolve, 800))
              }
            }
            
            console.log(`Tentativa ${attempts + 1} de criar instância do Daily.co...`)
            
            // Verificar se o container ainda existe e está conectado
            if (!dailyContainerRef.current) {
              throw new Error('Container não está disponível (null)')
            }
            
            if (!dailyContainerRef.current.isConnected) {
              throw new Error('Container não está conectado ao DOM')
            }
            
            // Verificar dimensões do container
            const rect = dailyContainerRef.current.getBoundingClientRect()
            if (rect.width === 0 || rect.height === 0) {
              console.warn('Container tem dimensões zero, aguardando...')
              await new Promise(resolve => setTimeout(resolve, 500))
              // Verificar novamente
              const rect2 = dailyContainerRef.current.getBoundingClientRect()
              if (rect2.width === 0 || rect2.height === 0) {
                throw new Error('Container não está visível (dimensões zero)')
              }
            }
            
            // Garantir que o container está vazio
            if (dailyContainerRef.current.innerHTML.trim() !== '') {
              console.warn('Container não está vazio, limpando...')
              dailyContainerRef.current.innerHTML = ''
              await new Promise(resolve => setTimeout(resolve, 300))
            }
            
            // Aguardar um pouco para garantir que o DOM está estável
            await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
            
            // Verificar contexto de segurança antes de criar o frame
            const hostname = window.location.hostname
            const isLocalhost = hostname === 'localhost' || hostname === '127.0.0.1'
            const isLocalIp = hostname.startsWith('192.168.') || 
                             hostname.startsWith('10.') || 
                             (hostname.startsWith('172.') && 
                              parseInt(hostname.split('.')[1] || '0', 10) >= 16 &&
                              parseInt(hostname.split('.')[1] || '0', 10) <= 31)
            const isHttps = window.location.protocol === 'https:'
            const isSecureContext = window.isSecureContext || isHttps || isLocalhost || isLocalIp
            
            console.log('🔍 Verificação de contexto:', {
              hostname,
              protocol: window.location.protocol,
              isSecureContext: window.isSecureContext,
              isLocalhost,
              isLocalIp,
              isHttps,
              isSecureContext
            })
            
            if (isLocalhost || isLocalIp) {
              console.log('✅ Contexto seguro detectado (localhost/IP local). Criando frame do Daily.co...')
              
              // Para IP local, tentar solicitar permissões ANTES de criar o frame
              // Isso pode "desbloquear" o WebRTC para IPs locais
              if (isLocalIp && !isLocalhost && navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
                try {
                  console.log('🔓 Solicitando permissões de mídia antes de criar o frame (para desbloquear WebRTC em IP local)...')
                  
                  // Verificar se já temos permissões primeiro (se suportado)
                  try {
                    if (navigator.permissions && navigator.permissions.query) {
                      const cameraPermission = await navigator.permissions.query({ name: 'camera' as PermissionName }).catch(() => null)
                      const microphonePermission = await navigator.permissions.query({ name: 'microphone' as PermissionName }).catch(() => null)
                      
                      if (cameraPermission) {
                        console.log('📷 Status da permissão de câmera:', cameraPermission.state)
                        if (cameraPermission.state === 'denied') {
                          console.warn('⚠️ Permissão de câmera foi negada anteriormente.')
                        }
                      }
                      if (microphonePermission) {
                        console.log('🎤 Status da permissão de microfone:', microphonePermission.state)
                        if (microphonePermission.state === 'denied') {
                          console.warn('⚠️ Permissão de microfone foi negada anteriormente.')
                        }
                      }
                    }
                  } catch (permCheckError) {
                    // Ignorar erro de verificação de permissões (não suportado em todos os navegadores)
                    console.log('ℹ️ Verificação de permissões não disponível, continuando...')
                  }
                  
                  // Solicitar permissões de forma mais agressiva para "desbloquear" o WebRTC
                  // Usar configurações mais simples que funcionam melhor em IPs locais
                  console.log('🎥 Solicitando acesso à câmera e microfone...')
                  const stream = await navigator.mediaDevices.getUserMedia({ 
                    video: {
                      facingMode: 'user',
                      width: { ideal: 1280 },
                      height: { ideal: 720 }
                    }, 
                    audio: {
                      echoCancellation: true,
                      noiseSuppression: true
                    }
                  })
                  
                  console.log('✅ Stream obtido com sucesso!')
                  console.log('📹 Tracks de vídeo:', stream.getVideoTracks().length)
                  console.log('🎤 Tracks de áudio:', stream.getAudioTracks().length)
                  
                  // Manter o stream ativo por um momento para "estabilizar" as permissões
                  await new Promise(resolve => setTimeout(resolve, 1000))
                  
                  // Parar o stream - só queríamos as permissões
                  stream.getTracks().forEach(track => {
                    track.stop()
                    console.log('🛑 Track parado:', track.kind, track.label)
                  })
                  
                  console.log('✅ Permissões concedidas e processadas! WebRTC deve funcionar agora com IP local.')
                  
                  // Aguardar um pouco mais para garantir que as permissões foram totalmente processadas
                  await new Promise(resolve => setTimeout(resolve, 500))
                } catch (permError: any) {
                  console.warn('⚠️ Não foi possível obter permissões antecipadamente:', permError.name, permError.message)
                  
                  // Se for erro de permissão negada, informar mas continuar
                  if (permError.name === 'NotAllowedError' || permError.name === 'PermissionDeniedError') {
                    console.warn('💡 Permissões negadas. O Daily.co tentará solicitar novamente.')
                    console.warn('💡 Se continuar falhando, permita manualmente no navegador:')
                    console.warn('   1. Clique no ícone de cadeado/câmera na barra de endereços')
                    console.warn('   2. Selecione "Permitir" para Câmera e Microfone')
                  } else if (permError.name === 'NotFoundError' || permError.name === 'DevicesNotFoundError') {
                    console.warn('⚠️ Nenhum dispositivo de câmera/microfone encontrado.')
                  } else if (permError.name === 'NotReadableError' || permError.name === 'TrackStartError') {
                    console.warn('⚠️ Dispositivo não pode ser acessado (pode estar em uso por outro aplicativo).')
                  } else {
                    console.warn('⚠️ Erro ao solicitar permissões:', permError.message)
                  }
                  
                  // Continuar mesmo assim - o Daily.co pode solicitar depois
                  // Não bloquear o fluxo por causa de erro de permissões
                }
              }
            } else if (!isHttps) {
              console.warn('⚠️ Aviso: Não estamos em HTTPS nem em IP local. WebRTC pode não funcionar.')
            }
            
            // Para IPs locais, sempre tentar - não bloquear
            // O navegador pode permitir WebRTC mesmo em IP local se as permissões forem concedidas
            if (!isSecureContext && !isLocalhost && !isLocalIp && !isHttps) {
              console.warn('⚠️ Contexto não seguro detectado, mas tentando continuar...')
              // Não bloquear - deixar o Daily.co tentar e ver o que acontece
            }
            
            try {
              // Verificar novamente se o container ainda está disponível
              if (!dailyContainerRef.current || !dailyContainerRef.current.isConnected) {
                throw new Error('Container foi removido antes de criar o frame')
              }
              
              // Para IP local, tentar criar o frame de forma mais "tolerante"
              // O Daily.co pode lançar erro de WebRTC, mas vamos tentar capturar e continuar
              let frameCreated = false
              
              try {
                // Tentar criar o frame normalmente
                // Para IPs locais, o Daily.co pode dar erro de WebRTC, mas vamos tentar capturar e continuar
                console.log('🎬 Criando frame do Daily.co com opções:', {
                  url: frameOptions.url,
                  hasUserData: !!frameOptions.userData,
                  isLocalIp: isLocalIp
                })
                
                // Para IPs locais, tentar criar o frame com um pequeno delay
                // Isso pode ajudar o navegador a processar as permissões
                if (isLocalIp && window.location.protocol === 'http:') {
                  await new Promise(resolve => setTimeout(resolve, 300))
                }
                
                callFrameRef.current = DailyIframe.createFrame(
                  dailyContainerRef.current,
                  frameOptions
                )
                frameCreated = true
                console.log('✅ Frame do Daily.co criado com sucesso')
              } catch (createFrameError: any) {
                // Se o erro for de WebRTC e estivermos em IP local, tentar uma abordagem diferente
                const isWebRTCError = createFrameError.message && 
                    (createFrameError.message.includes('WebRTC') || 
                     createFrameError.message.includes('suppressed') ||
                     createFrameError.message.includes('not supported'))
                
                if (isWebRTCError && (isLocalIp || isLocalhost)) {
                  console.warn('⚠️ Erro de WebRTC detectado em IP local. Tentando abordagem alternativa...')
                  console.warn('📋 Detalhes do erro:', createFrameError.message)
                  
                  // Aguardar mais tempo e tentar novamente com configurações diferentes
                  // Às vezes o navegador precisa de mais tempo para processar as permissões
                  console.log('⏳ Aguardando 3 segundos antes de tentar novamente...')
                  await new Promise(resolve => setTimeout(resolve, 3000))
                  
                  // Tentar criar novamente com configurações simplificadas
                  try {
                    console.log('🔄 Tentando criar frame novamente com configurações simplificadas...')
                    
                    // Criar uma cópia das opções sem algumas configurações que podem causar problemas
                    const simplifiedOptions = {
                      ...frameOptions,
                      // Remover userData que pode estar causando problemas
                      userData: undefined,
                      // Garantir que customTrayButtons não seja passado
                      customTrayButtons: undefined,
                    }
                    
                    // Aguardar mais um pouco
                    await new Promise(resolve => setTimeout(resolve, 500))
                    
                    callFrameRef.current = DailyIframe.createFrame(
                      dailyContainerRef.current,
                      simplifiedOptions
                    )
                    frameCreated = true
                    console.log('✅ Frame criado na segunda tentativa')
                  } catch (retryError: any) {
                    console.error('❌ Erro na segunda tentativa:', retryError.message)
                    
                    // Última tentativa: verificar se podemos usar uma abordagem diferente
                    // Talvez o problema seja específico do Daily.co em IPs locais
                    console.log('🔄 Tentando abordagem alternativa...')
                    
                    // Verificar se o erro é realmente do Daily.co ou do navegador
                    if (retryError.message && retryError.message.includes('WebRTC not supported')) {
                      // O Daily.co está bloqueando - pode ser uma limitação do serviço
                      // Mesmo com HTTPS, o Daily.co bloqueia IPs locais
                      const isHttpsWithLocalIp = window.location.protocol === 'https:' && isLocalIp
                      const enhancedError = new Error(
                        `O Daily.co está bloqueando WebRTC em IPs locais. ` +
                        `Isso é uma limitação do serviço Daily.co quando acessado via IP local (${hostname}), ` +
                        `mesmo com HTTPS configurado. ` +
                        `Soluções:\n\n` +
                        `1. **Use localhost em vez do IP** (ÚNICA SOLUÇÃO FUNCIONAL):\n` +
                        `   https://localhost:${window.location.port || '3000'}${window.location.pathname}${window.location.search}\n\n` +
                        `⚠️ IMPORTANTE: O Daily.co bloqueia WebRTC em IPs locais, mesmo com HTTPS.\n` +
                        `   Esta é uma limitação do serviço Daily.co, não do seu sistema.\n` +
                        `   A única solução é usar 'localhost' em vez do IP.`
                      )
                      throw enhancedError
                    } else {
                      // Outro tipo de erro
                      const enhancedError = new Error(
                        `Erro ao criar frame do Daily.co: ${createFrameError.message}. ` +
                        `Tentamos novamente após aguardar permissões, mas ainda falhou. ` +
                        `Por favor, verifique se as permissões de câmera/microfone foram concedidas no navegador.`
                      )
                      throw enhancedError
                    }
                  }
                } else {
                  // Se não for erro de WebRTC ou não for IP local, lançar o erro
                  throw createFrameError
                }
              }
              
              if (frameCreated && callFrameRef.current) {
                console.log('Frame criado com sucesso na tentativa', attempts + 1)
                // Registrar a instância no gerenciador
                dailyManager.registerInstance(callFrameRef.current)
                break // Sucesso, sair do loop
              } else {
                throw new Error('createFrame retornou null')
              }
            } catch (frameError: any) {
              // Se o erro for sobre WebRTC, verificar se é realmente um problema
              if (frameError.message && (frameError.message.includes('WebRTC') || frameError.message.includes('suppressed'))) {
                const hostname = window.location.hostname
                const isLocalhost = hostname === 'localhost' || hostname === '127.0.0.1'
                const isLocalIp = hostname.startsWith('192.168.') || 
                                 hostname.startsWith('10.') || 
                                 (hostname.startsWith('172.') && 
                                  parseInt(hostname.split('.')[1] || '0', 10) >= 16 &&
                                  parseInt(hostname.split('.')[1] || '0', 10) <= 31)
                const isHttps = window.location.protocol === 'https:'
                
                // Se for IP local ou localhost, pode ser um falso positivo
                // Tentar continuar mesmo assim
                if (isLocalhost || isLocalIp || isHttps) {
                  console.warn('Erro de WebRTC detectado, mas estamos em contexto seguro (localhost/IP local/HTTPS). Tentando continuar...')
                  
                  // Se for a primeira tentativa, tentar novamente
                  if (attempts < 1) {
                    console.log('Primeira tentativa com erro de WebRTC, tentando novamente...')
                    attempts++
                    await new Promise(resolve => setTimeout(resolve, 2000))
                    continue
                  }
                  
                  // Se já tentou, verificar se o frame foi criado mesmo assim
                  await new Promise(resolve => setTimeout(resolve, 1000))
                  if (callFrameRef.current) {
                    console.log('Frame foi criado mesmo com erro de WebRTC, continuando...')
                    break // Sucesso, sair do loop
                  }
                } else {
                  console.warn('Erro de WebRTC detectado e não estamos em contexto seguro')
                }
              }
              
              // Se não foi criado, lançar o erro para ser tratado abaixo
              throw frameError
            }
          } catch (createError: any) {
            attempts++
            console.error(`Erro na tentativa ${attempts}:`, createError.message)
            
            if (createError.message && createError.message.includes('Duplicate')) {
              if (attempts < maxAttempts) {
                console.warn(`Instância duplicada detectada, tentando novamente (${attempts}/${maxAttempts})...`)
                
                // Limpar mais agressivamente
                if (dailyContainerRef.current) {
                  const parent = dailyContainerRef.current.parentElement
                  if (parent) {
                    const newContainer = document.createElement('div')
                    newContainer.className = dailyContainerRef.current.className
                    newContainer.style.cssText = dailyContainerRef.current.style.cssText
                    newContainer.setAttribute('ref', 'dailyContainerRef')
                    parent.replaceChild(newContainer, dailyContainerRef.current)
                    dailyContainerRef.current = newContainer
                  }
                }
                
                // Aguardar mais tempo antes de tentar novamente
                await new Promise(resolve => setTimeout(resolve, 1500 * attempts))
              } else {
                const errorMsg = 'Não foi possível criar a videoconferência. Isso pode acontecer se:\n' +
                  '1. Há outra videoconferência aberta (feche todas as outras antes de abrir esta)\n' +
                  '2. A página precisa ser recarregada\n' +
                  '3. Há um problema com a conexão\n\n' +
                  'Por favor, feche todas as outras videoconferências e tente novamente.'
                setError(errorMsg)
                throw new Error(errorMsg)
              }
            } else if (createError.message && (createError.message.includes('WebRTC') || createError.message.includes('not supported') || createError.message.includes('suppressed'))) {
              // Erro específico de WebRTC - o Daily.co bloqueou antes de criar o frame
              console.error('Erro de WebRTC do Daily.co:', createError)
              
              const hostname = window.location.hostname
              const isLocalhost = hostname === 'localhost' || hostname === '127.0.0.1'
              const isLocalIp = hostname.startsWith('192.168.') || 
                               hostname.startsWith('10.') || 
                               (hostname.startsWith('172.') && 
                                parseInt(hostname.split('.')[1] || '0', 10) >= 16 &&
                                parseInt(hostname.split('.')[1] || '0', 10) <= 31)
              const isHttps = window.location.protocol === 'https:'
              
              // Verificar se a mensagem já menciona o Daily.co (vem da tentativa anterior)
              const isDailyCoError = createError.message.includes('Daily.co') || 
                                    createError.message.includes('limitação do serviço') ||
                                    createError.message.includes('limitação')
              
              // O Daily.co bloqueou o WebRTC - fornecer instruções claras
              let errorMsg = ''
              
              if (isDailyCoError) {
                // Usar a mensagem que já explica sobre o Daily.co
                errorMsg = createError.message
              } else if (isLocalIp && !isHttps) {
                // É IP local e não HTTPS - provavelmente é limitação do Daily.co
                errorMsg = `⚠️ Limitação do Daily.co com IPs Locais\n\n` +
                  `O Daily.co está bloqueando WebRTC quando acessado via IP local (${hostname}). ` +
                  `Isso é uma limitação de segurança do serviço Daily.co.\n\n` +
                  `✅ Soluções:\n\n` +
                  `1. **Use localhost** (recomendado e funciona imediatamente):\n` +
                  `   👉 http://localhost:${window.location.port || '3000'}\n\n` +
                  `2. **Configure HTTPS no servidor** (recomendado para produção)\n\n` +
                  `3. **Use Chrome ou Edge** (pode funcionar em alguns casos)\n\n` +
                  `💡 Nota: O Daily.co permite WebRTC em localhost e HTTPS, mas bloqueia em IPs locais não-HTTPS por segurança.`
              } else {
                errorMsg = 'O navegador está bloqueando o acesso à câmera/microfone (WebRTC).\n\n'
                
                if (isLocalhost || isLocalIp) {
                  errorMsg += 'Você está acessando via ' + (isLocalhost ? 'localhost' : 'IP local (' + hostname + ')') + '.\n\n' +
                    '🔧 Soluções (tente nesta ordem):\n\n' +
                    '1. **Permita permissões no navegador**:\n' +
                    '   - Clique no ícone de cadeado/câmera na barra de endereços (à esquerda da URL)\n' +
                    '   - Selecione "Permitir" para Câmera e Microfone\n' +
                    '   - Ou vá em: Configurações > Privacidade e segurança > Configurações do site > Câmera/Microfone\n' +
                    '   - Depois clique em "Tentar Novamente" abaixo\n\n' +
                    '2. **Use Chrome ou Edge** (melhor suporte para WebRTC)\n\n' +
                    '3. **Recarregue a página** após permitir as permissões\n\n' +
                    '💡 Dica: Alguns navegadores (especialmente Safari e Firefox) são mais restritivos com WebRTC em IPs locais. ' +
                    'Se continuar falhando, considere usar Chrome ou Edge.'
                } else if (!isHttps) {
                  errorMsg += 'Soluções:\n\n' +
                    '1. **Use HTTPS**: Configure HTTPS no servidor\n' +
                    '2. **Use localhost ou IP local**: Acesse via http://localhost:' + (window.location.port || '3000') + ' ou http://SEU_IP:' + (window.location.port || '3000') + '\n' +
                    '3. **Permita permissões no navegador** (veja instruções acima)\n\n' +
                    'Nota: Navegadores modernos bloqueiam WebRTC em HTTP para IPs públicos por segurança.'
                } else {
                  errorMsg += 'Por favor:\n\n' +
                    '1. Permita o acesso à câmera e microfone nas configurações do navegador\n' +
                    '2. Recarregue a página e tente novamente\n' +
                    '3. Verifique se o site está acessível via HTTPS'
                }
              }
              
              setError(errorMsg)
              setLoading(false)
              throw new Error(errorMsg)
            } else {
              // Se não for erro de duplicata, lançar imediatamente
              throw new Error('Erro ao criar frame do Daily.co: ' + (createError.message || 'Erro desconhecido'))
            }
          }
        }
        
        if (!callFrameRef.current) {
          throw new Error('Falha ao criar frame do Daily.co após todas as tentativas')
        }

        // Verificar se o frame foi criado com sucesso
        if (!callFrameRef.current) {
          throw new Error('Falha ao criar frame do Daily.co - retornou null')
        }

        // Aguardar um pouco para garantir que o frame foi inicializado internamente
        await new Promise(resolve => setTimeout(resolve, 500))

        // Verificar se ainda está montado
        if (!isMounted) {
          console.warn('Componente desmontado após criar frame')
          if (callFrameRef.current) {
            try {
              callFrameRef.current.destroy()
            } catch (e) {
              // Ignorar erro
            }
            callFrameRef.current = null
          }
          return
        }

        // Verificar novamente se o frame ainda existe após o delay
        // Se foi destruído, tentar recriar uma vez
        if (!callFrameRef.current) {
          console.warn('Frame foi destruído após criação, tentando recriar...')
          
          // Verificar se ainda está montado antes de recriar
          if (!isMounted) {
            console.warn('Componente desmontado, não recriando frame')
            return
          }
          
          // Limpar container novamente
          if (dailyContainerRef.current && dailyContainerRef.current.isConnected) {
            dailyContainerRef.current.innerHTML = ''
            await new Promise(resolve => setTimeout(resolve, 300))
          }
          
          // Verificar novamente se ainda está montado
          if (!isMounted) {
            return
          }
          
          // Tentar recriar o frame
          try {
            if (dailyContainerRef.current && dailyContainerRef.current.isConnected) {
              callFrameRef.current = DailyIframe.createFrame(
                dailyContainerRef.current,
                frameOptions
              )
              
              if (!callFrameRef.current) {
                throw new Error('Falha ao recriar frame do Daily.co')
              }
              
              await new Promise(resolve => setTimeout(resolve, 500))
              
              // Verificar se ainda está montado
              if (!isMounted) {
                if (callFrameRef.current) {
                  try {
                    callFrameRef.current.destroy()
                  } catch (e) {
                    // Ignorar erro
                  }
                  callFrameRef.current = null
                }
                return
              }
              
              if (!callFrameRef.current) {
                throw new Error('Frame do Daily.co foi destruído novamente após recriação')
              }
            } else {
              throw new Error('Container não está disponível para recriar o frame')
            }
          } catch (recreateError: any) {
            console.error('Erro ao recriar frame:', recreateError)
            throw new Error('Não foi possível criar o frame do Daily.co após múltiplas tentativas')
          }
        }

        // Verificar novamente antes de configurar event listeners
        if (!callFrameRef.current) {
          throw new Error('Frame do Daily.co não está disponível para configurar event listeners')
        }

        // Verificar se o método on existe
        if (typeof callFrameRef.current.on !== 'function') {
          throw new Error('Método on não está disponível no Daily.co')
        }

        // Event listeners
        callFrameRef.current
          .on('loaded', () => {
            console.log('Daily.co iframe carregado')
          })
          .on('joined-meeting', (event: any) => {
            console.log('Entrou na reunião:', event)
            setIsJoined(true)
            setParticipants(Array.isArray(event.participants) ? event.participants : [])
            setLoading(false)
          })
          .on('participant-joined', (event: any) => {
            console.log('Participante entrou:', event)
            setParticipants((prev) => {
              const currentParticipants = Array.isArray(prev) ? prev : []
              return [...currentParticipants, event.participant]
            })
          })
          .on('participant-left', (event: any) => {
            console.log('Participante saiu:', event)
            setParticipants((prev) => {
              const currentParticipants = Array.isArray(prev) ? prev : []
              return currentParticipants.filter((p) => p.user_id !== event.participant.user_id)
            })
          })
          .on('error', (err: any) => {
            console.error('Erro no Daily.co:', err)
            console.error('Erro ao inicializar Daily.co:', err)
            console.error('Detalhes do erro:', {
              errorMsg: err?.errorMsg,
              error: err?.error,
              message: err?.message,
              type: err?.type,
              fullError: JSON.stringify(err, null, 2)
            })
            
            let errorMessage = 'Erro na videoconferência'
            if (err?.errorMsg === 'account-missing-payment-method') {
              errorMessage = 'A conta Daily.co precisa de um método de pagamento configurado.'
            } else if (err?.errorMsg === 'Load failed') {
              errorMessage = 'Não foi possível carregar a videoconferência. Verifique sua conexão.'
            } else if (err?.errorMsg) {
              errorMessage = 'Erro na videoconferência: ' + err.errorMsg
            } else if (err?.error) {
              errorMessage = 'Erro na videoconferência: ' + err.error
            } else if (err?.message) {
              errorMessage = 'Erro na videoconferência: ' + err.message
            }
            
            setError(errorMessage)
            setLoading(false)
            isInitializingRef.current = false
            dailyManager.setCreating(false)
            // NÃO chamar onClose() automaticamente para evitar loop
          })
          .on('left-meeting', () => {
            console.log('Saiu da reunião')
            setIsJoined(false)
            // NÃO chamar onClose() automaticamente para evitar loop
            // O usuário pode fechar manualmente ou podemos adicionar um botão
          })

        // Verificar novamente antes de fazer join
        if (!callFrameRef.current) {
          throw new Error('Frame do Daily.co foi perdido antes do join')
        }

        // Verificar se o método join existe
        if (typeof callFrameRef.current.join !== 'function') {
          throw new Error('Método join não está disponível no Daily.co')
        }

        // Fazer join
        await new Promise(resolve => setTimeout(resolve, 500))
        
        console.log('Tentando fazer join:', { 
          hasFrame: !!callFrameRef.current, 
          roomUrl, 
          hasToken: !!token,
          tokenLength: token?.length,
          userName: nomeUsuario 
        })
        
        // Verificar se roomUrl e token estão válidos
        if (!roomUrl || !token) {
          throw new Error('URL da sala ou token não fornecidos')
        }
        
        // O método join() do Daily.co aceita apenas url, token e opcionalmente userName
        // As outras propriedades devem ser configuradas via setLocalVideo/setLocalAudio após o join
        await callFrameRef.current.join({
          url: roomUrl,
          token: token,
          userName: nomeUsuario,
        })
        
        console.log('Join realizado com sucesso')
        
        // Garantir que o vídeo e áudio local estão ativos após o join
        if (callFrameRef.current && typeof callFrameRef.current.setLocalVideo === 'function') {
          try {
            await callFrameRef.current.setLocalVideo(true)
            console.log('Vídeo local ativado (paciente)')
          } catch (e) {
            console.warn('Erro ao ativar vídeo local (paciente):', e)
          }
        }
        
        if (callFrameRef.current && typeof callFrameRef.current.setLocalAudio === 'function') {
          try {
            await callFrameRef.current.setLocalAudio(true)
            console.log('Áudio local ativado (paciente)')
          } catch (e) {
            console.warn('Erro ao ativar áudio local (paciente):', e)
          }
        }
      } catch (err: any) {
        console.error('Erro ao inicializar Daily.co:', err)
        console.error('Detalhes do erro:', {
          message: err?.message,
          errorMsg: err?.errorMsg,
          error: err?.error,
          stack: err?.stack,
          roomUrl,
          hasToken: !!token,
          tokenLength: token?.length,
          consultaId,
          fullError: JSON.stringify(err, null, 2)
        })
        
        let errorMessage = 'Erro ao inicializar videoconferência: ' + (err?.message || err?.errorMsg || err?.error || 'Erro desconhecido')
        
        // Mensagens mais específicas baseadas no tipo de erro
        // Não bloquear por erros de WebRTC - deixar o Daily.co lidar com isso
        if (err.message?.includes('token')) {
          errorMessage = 'Erro ao validar acesso. Verifique se o NIF está correto e tente novamente.'
        } else if (err.message?.includes('sala') || err.message?.includes('room')) {
          errorMessage = 'Erro ao acessar a sala de videoconferência. Tente novamente ou entre em contato com o hospital.'
        } else if (err.message?.includes('Duplicate')) {
          errorMessage = 'Não é possível abrir múltiplas videoconferências ao mesmo tempo.\n\n' +
            'Por favor:\n' +
            '1. Feche todas as outras videoconferências abertas\n' +
            '2. Recarregue a página se necessário\n' +
            '3. Tente novamente'
        }
        
        if (isMounted) {
          setError(errorMessage)
          setLoading(false)
        }
      } finally {
        isInitializingRef.current = false
        dailyManager.setCreating(false)
      }
    }

    // Só inicializar se tiver todos os dados necessários
    if (roomUrl && token) {
      console.log('Chamando initializeDaily com dados completos')
      initializeDaily()
    } else {
      console.warn('Não foi possível inicializar: faltam roomUrl ou token', { roomUrl, hasToken: !!token })
    }

    return () => {
      console.log('Cleanup: desmontando componente Daily.co')
      // Marcar como desmontado
      isMounted = false
      isInitializingRef.current = false
      dailyManager.setCreating(false)
      
      // Limpar container primeiro
      if (dailyContainerRef.current) {
        try {
          // Remover todos os iframes
          const iframes = dailyContainerRef.current.querySelectorAll('iframe')
          iframes.forEach(iframe => {
            try {
              iframe.remove()
            } catch (e) {
              console.warn('Erro ao remover iframe no cleanup:', e)
            }
          })
          dailyContainerRef.current.innerHTML = ''
        } catch (e) {
          console.warn('Erro ao limpar container no cleanup:', e)
        }
      }
      
      // Destruir instância do Daily.co
      if (callFrameRef.current) {
        try {
          callFrameRef.current.destroy()
          // Aguardar um pouco para garantir que o Daily.co limpou tudo
          setTimeout(() => {
            dailyManager.unregisterInstance(callFrameRef.current)
            callFrameRef.current = null
          }, 500)
        } catch (e) {
          console.warn('Erro ao destruir Daily.co no cleanup:', e)
          callFrameRef.current = null
        }
      }
    }
  }, [isOpen, consultaId, roomUrl, token, nomeUsuario]) // Removido onClose das dependências para evitar loop

  const toggleMute = () => {
    if (callFrameRef.current && typeof callFrameRef.current.setLocalAudio === 'function') {
      try {
        const newMuted = !isMuted
        callFrameRef.current.setLocalAudio(!newMuted)
        setIsMuted(newMuted)
      } catch (e) {
        console.error('Erro ao alternar áudio:', e)
      }
    }
  }

  const toggleVideo = () => {
    if (callFrameRef.current && typeof callFrameRef.current.setLocalVideo === 'function') {
      try {
        const newVideoOff = !isVideoOff
        callFrameRef.current.setLocalVideo(!newVideoOff)
        setIsVideoOff(newVideoOff)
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
    setIsJoined(false)
    onClose()
  }

  const buscarDocumentos = async () => {
    if (!nif || !consultaId) return
    
    setLoadingDocumentos(true)
    try {
      const apiUrl = API_URL || 'http://localhost:8001/api'
      const response = await fetch(`${apiUrl}/consultas/${consultaId}/documentos?nif=${encodeURIComponent(nif)}`)
      
      if (response.ok) {
        const data = await response.json()
        setDocumentos(data.documentos || [])
        setConsultaData(data.consulta || null)
      } else {
        console.error('Erro ao buscar documentos')
      }
    } catch (error) {
      console.error('Erro ao buscar documentos:', error)
    } finally {
      setLoadingDocumentos(false)
    }
  }

  const abrirDocumento = (url: string) => {
    let fullUrl: string
    if (url.startsWith('http')) {
      fullUrl = url
    } else if (url.startsWith('/api/')) {
      const apiUrl = API_URL || 'http://localhost:8001/api'
      const baseUrl = apiUrl.replace('/api', '')
      fullUrl = `${baseUrl}${url}`
    } else {
      const apiUrl = API_URL || 'http://localhost:8001/api'
      fullUrl = `${apiUrl}${url}`
    }
    window.open(fullUrl, '_blank')
  }

  useEffect(() => {
    if (isOpen && consultaId && nif) {
      buscarDocumentos()
    }
  }, [isOpen, consultaId, nif])

  // Ocultar/mostrar navbar baseado no estado da chamada
  useEffect(() => {
    const navbar = document.querySelector('nav')
    if (isOpen && isJoined) {
      // Ocultar navbar quando chamada iniciar
      if (navbar) {
        navbar.style.display = 'none'
      }
    } else {
      // Mostrar navbar quando chamada não estiver ativa
      if (navbar) {
        navbar.style.display = ''
      }
    }

    // Cleanup: garantir que navbar seja mostrado ao desmontar
    return () => {
      if (navbar) {
        navbar.style.display = ''
      }
    }
  }, [isOpen, isJoined])

  if (!isOpen) return null

  const participantCount = participants.length + (isJoined ? 1 : 0)

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90">
      <div className="relative w-full h-full flex flex-col">
        {/* Header */}
        <div className="absolute top-0 left-0 right-0 z-10 bg-gradient-to-b from-black/80 to-transparent px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2 sm:gap-3 flex-wrap min-w-0">
            <Video className="w-4 h-4 sm:w-5 sm:h-5 text-white flex-shrink-0" />
            <h2 className="text-white font-semibold text-sm sm:text-base truncate flex-1 min-w-0">
              <span className="hidden sm:inline">Videoconferência - </span>
              <span className="sm:hidden">Consulta - </span>
              {nomeUsuario}
            </h2>
            <span className="px-2 py-1 bg-blue-600 text-white text-xs rounded-full font-semibold flex-shrink-0">
              Paciente
            </span>
          </div>
          <div className="flex items-center gap-2 sm:gap-4 flex-wrap">
            {/* Botão de Documentos */}
            {documentos.length > 0 && (
              <button
                onClick={() => setShowDocumentos(!showDocumentos)}
                className={`relative flex items-center gap-1 sm:gap-2 px-2 sm:px-3 py-1.5 sm:py-2 rounded-lg transition-colors text-xs sm:text-sm font-medium ${
                  showDocumentos
                    ? 'bg-white text-blue-600 hover:bg-blue-50'
                    : 'bg-blue-600 hover:bg-blue-700 text-white'
                }`}
                title="Ver prescrições e exames"
              >
                <FileText className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                <span className="hidden sm:inline">Documentos</span>
                <span className={`px-1 sm:px-1.5 py-0.5 rounded-full text-xs font-bold ${
                  showDocumentos
                    ? 'bg-blue-100 text-blue-700'
                    : 'bg-blue-500 text-white'
                }`}>
                  {documentos.length}
                </span>
              </button>
            )}
            <div className="flex items-center gap-1 sm:gap-2 text-white text-xs sm:text-sm">
              <Users className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              <span className="hidden sm:inline">{participantCount} participante(s)</span>
              <span className="sm:hidden">{participantCount}</span>
            </div>
            <button
              onClick={leaveMeeting}
              className="text-white hover:text-gray-300 transition-colors p-2 hover:bg-white/10 rounded-lg"
              title="Sair"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Loading/Error */}
        {(loading || error) && (
          <div className="absolute inset-0 flex items-center justify-center bg-black z-20">
            {loading && (
              <div className="text-center text-white">
                <Loader2 className="w-12 h-12 animate-spin mx-auto mb-4" />
                <p className="text-lg">Conectando à videoconferência...</p>
              </div>
            )}
            {error && (
              <div className="text-center text-white max-w-3xl mx-auto px-4">
                <div className="bg-red-600/20 border-2 border-red-500 rounded-lg p-6">
                  <div className="mb-6">
                    <div className="flex items-center justify-center mb-3">
                      <div className="w-16 h-16 bg-red-500/20 rounded-full flex items-center justify-center">
                        <span className="text-3xl">⚠️</span>
                      </div>
                    </div>
                    <h3 className="text-xl font-bold text-red-200 mb-3">Erro ao Conectar Videoconferência</h3>
                    <p className="text-red-200 whitespace-pre-line text-left bg-black/20 p-4 rounded border border-red-500/30">
                      {error}
                    </p>
                  </div>
                  <div className="flex flex-col sm:flex-row gap-3 justify-center mb-4">
                    {(error.includes('IP local') || error.includes('172.20.10.8') || error.includes('WebRTC') || error.includes('Daily.co') || error.includes('limitação')) && (
                      <button
                        onClick={() => {
                          // Usar o mesmo protocolo (HTTP ou HTTPS) para localhost
                          const protocol = window.location.protocol
                          const port = window.location.port || (protocol === 'https:' ? '3000' : '3000')
                          const localhostUrl = `${protocol}//localhost:${port}${window.location.pathname}${window.location.search}${window.location.hash}`
                          console.log('🔄 Redirecionando automaticamente para localhost:', localhostUrl)
                          console.log('💡 Isso resolve o problema porque Daily.co aceita localhost mas bloqueia IPs locais, mesmo com HTTPS')
                          window.location.href = localhostUrl
                        }}
                        className="px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors font-medium text-lg shadow-lg hover:shadow-xl flex items-center justify-center gap-2 animate-pulse"
                      >
                        <span>🔄</span>
                        <span>Usar localhost (Única Solução)</span>
                      </button>
                    )}
                    <button
                      onClick={async () => {
                        setError(null)
                        setLoading(true)
                        
                        // Tentar solicitar permissões primeiro
                        if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
                          try {
                            console.log('🔓 Tentando solicitar permissões novamente...')
                            const stream = await navigator.mediaDevices.getUserMedia({ 
                              video: true, 
                              audio: true 
                            })
                            stream.getTracks().forEach(track => track.stop())
                            console.log('✅ Permissões concedidas!')
                          } catch (permError) {
                            console.warn('⚠️ Permissões não concedidas:', permError)
                          }
                        }
                        
                        // Aguardar um pouco e recarregar
                        setTimeout(() => {
                          if (isOpen) {
                            window.location.reload()
                          }
                        }, 1000)
                      }}
                      className="px-6 py-3 bg-green-600 hover:bg-green-700 text-white rounded-lg transition-colors font-medium text-lg shadow-lg hover:shadow-xl flex items-center justify-center gap-2"
                    >
                      <span>🔁</span>
                      <span>Tentar Novamente</span>
                    </button>
                    <button
                      onClick={onClose}
                      className="px-6 py-3 bg-gray-600 hover:bg-gray-700 text-white rounded-lg transition-colors font-medium"
                    >
                      Fechar
                    </button>
                  </div>
                  {(error.includes('IP local') || error.includes('172.20.10.8') || error.includes('WebRTC') || error.includes('Daily.co') || error.includes('limitação')) && (
                    <div className="mt-4 pt-4 border-t border-red-500/30">
                      <div className="bg-blue-500/10 border border-blue-500/30 rounded-lg p-4">
                        <p className="text-sm text-blue-200 text-left mb-2">
                          <strong>💡 Por que isso acontece?</strong>
                        </p>
                        <p className="text-sm text-blue-200 text-left mb-3">
                          O <strong>Daily.co</strong> (serviço de videoconferência) bloqueia WebRTC em IPs locais não-HTTPS por segurança. 
                          Isso é uma <strong>limitação do serviço</strong>, não do nosso código ou do seu navegador.
                        </p>
                        <p className="text-sm text-blue-200 text-left mb-2">
                          <strong>✅ Solução Mais Rápida:</strong>
                        </p>
                        <ol className="text-sm text-blue-200 text-left list-decimal list-inside space-y-1 ml-2 mb-3">
                          <li>
                            Clique em <strong>&quot;Usar localhost&quot;</strong> acima - isso resolve imediatamente!
                          </li>
                          <li>O Daily.co permite WebRTC em <code className="bg-black/20 px-1 rounded">localhost</code></li>
                          <li>Você pode continuar usando o sistema normalmente</li>
                        </ol>
                        <p className="text-xs text-blue-300 text-left mt-3 border-t border-blue-500/20 pt-3">
                          <strong>💡 Dica:</strong> Se você precisa usar o IP para acesso externo, configure HTTPS no servidor. 
                          O Daily.co permite WebRTC em conexões HTTPS.
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Conteúdo Principal */}
        <div className="flex-1 flex flex-col lg:flex-row overflow-hidden pt-16">
          {/* Área de Vídeo */}
          <div className="flex-1 relative min-w-0">
            <div 
              ref={dailyContainerRef} 
              className="w-full h-full relative"
              style={{ minWidth: '100%', minHeight: '100%' }}
            />
          </div>

          {/* Painel Lateral de Documentos */}
          {documentos.length > 0 && showDocumentos && (
            <div className="w-full lg:w-96 bg-white overflow-y-auto border-t lg:border-t-0 lg:border-l border-gray-200 max-h-[50vh] lg:max-h-none">
              <div className="sticky top-0 bg-white border-b border-gray-200 px-4 sm:px-6 py-3 sm:py-4 z-10">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <h3 className="text-base sm:text-lg font-bold text-gray-900 truncate">Prescrições e Exames</h3>
                    <p className="text-xs sm:text-sm text-gray-600">Documentos da consulta</p>
                  </div>
                  <button
                    onClick={() => setShowDocumentos(false)}
                    className="text-gray-400 hover:text-gray-600 transition-colors p-1"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              <div className="p-4 sm:p-6 space-y-3 sm:space-y-4">
                {loadingDocumentos ? (
                  <div className="flex items-center justify-center py-12">
                    <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
                  </div>
                ) : documentos.length === 0 ? (
                  <div className="text-center py-12">
                    <FileText className="w-12 h-12 text-gray-400 mx-auto mb-3" />
                    <p className="text-gray-600 font-medium">Nenhum documento disponível</p>
                    <p className="text-sm text-gray-500 mt-2">
                      Os documentos aparecerão aqui após o médico finalizar a consulta
                    </p>
                  </div>
                ) : (
                  documentos.map((doc, index) => (
                    <button
                      key={index}
                      onClick={() => abrirDocumento(doc.url)}
                      className="w-full border-2 border-gray-200 rounded-lg p-3 sm:p-4 hover:border-blue-400 hover:shadow-md transition-all text-left group"
                    >
                      <div className="flex items-center gap-2 sm:gap-3">
                        <div className={`w-10 h-10 sm:w-12 sm:h-12 rounded-lg flex items-center justify-center flex-shrink-0 ${
                          doc.tipo === 'prescricao' 
                            ? 'bg-green-100 text-green-600 group-hover:bg-green-200' 
                            : doc.tipo === 'requisicao-exames'
                            ? 'bg-blue-100 text-blue-600 group-hover:bg-blue-200'
                            : 'bg-gray-100 text-gray-600 group-hover:bg-gray-200'
                        }`}>
                          {doc.tipo === 'prescricao' ? (
                            <Pill className="w-5 h-5 sm:w-6 sm:h-6" />
                          ) : doc.tipo === 'requisicao-exames' ? (
                            <ClipboardList className="w-5 h-5 sm:w-6 sm:h-6" />
                          ) : (
                            <FileText className="w-5 h-5 sm:w-6 sm:h-6" />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <h4 className="font-semibold text-gray-900 mb-1 text-sm sm:text-base truncate">
                            {doc.nome}
                          </h4>
                          {doc.quantidade && (
                            <p className="text-xs sm:text-sm text-gray-600 mb-2">
                              {doc.quantidade} {doc.quantidade === 1 ? 'exame solicitado' : 'exames solicitados'}
                            </p>
                          )}
                          <div className="flex items-center gap-2 text-blue-600 text-xs sm:text-sm font-medium">
                            <Download className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                            <span>Baixar PDF</span>
                          </div>
                        </div>
                        <ChevronRight className="w-4 h-4 sm:w-5 sm:h-5 text-gray-400 group-hover:text-blue-600 transition-colors flex-shrink-0" />
                      </div>
                    </button>
                  ))
                )}

                {/* Informações da Consulta */}
                {consultaData && (
                  <div className="mt-6 pt-6 border-t-2 border-gray-200">
                    <h4 className="font-semibold text-gray-900 mb-3 text-sm">Informações da Consulta</h4>
                    <div className="space-y-2 text-sm">
                      <div className="flex justify-between items-center">
                        <span className="text-gray-600">Médico:</span>
                        <span className="text-gray-900 font-semibold text-right max-w-[60%] truncate">
                          {consultaData.medico?.nome || 'Não atribuído'}
                        </span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-gray-600">Especialidade:</span>
                        <span className="text-gray-900 font-semibold text-right max-w-[60%] truncate">
                          {consultaData.medico?.especialidade || '-'}
                        </span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-gray-600">Status:</span>
                        <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                          consultaData.status === 'realizada'
                            ? 'bg-green-100 text-green-800'
                            : consultaData.status === 'confirmada'
                            ? 'bg-blue-100 text-blue-800'
                            : 'bg-gray-100 text-gray-800'
                        }`}>
                          {consultaData.status === 'realizada' ? 'Realizada' : consultaData.status}
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Controls */}
        {isJoined && (
          <div className="absolute bottom-0 left-0 right-0 z-10 bg-gradient-to-t from-black/80 to-transparent px-4 py-4">
            <div className="flex items-center justify-center gap-4">
              <button
                onClick={toggleMute}
                className={`p-3 rounded-full transition-colors ${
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
                className={`p-3 rounded-full transition-colors ${
                  isVideoOff
                    ? 'bg-red-600 hover:bg-red-700 text-white'
                    : 'bg-white/20 hover:bg-white/30 text-white'
                }`}
                title={isVideoOff ? 'Ativar vídeo' : 'Desativar vídeo'}
              >
                {isVideoOff ? <VideoOff className="w-5 h-5" /> : <VideoIcon className="w-5 h-5" />}
              </button>
              
              <button
                onClick={leaveMeeting}
                className="p-3 bg-red-600 hover:bg-red-700 text-white rounded-full transition-colors"
                title="Sair da chamada"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>
        )}

      </div>
    </div>
  )
}

