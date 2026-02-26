'use client'

import { API_URL } from '@/config/api'
import { useState, useEffect, useRef } from 'react'
import { Phone, PhoneOff, Volume2, VolumeX, Mic, MicOff } from 'lucide-react'

interface WaveClientProps {
  webrtcUrl?: string
  sipUsername?: string
  sipPassword?: string
  sipServer?: string
  sipPort?: number
  onCallStatusChange?: (status: string) => void
}

export default function WaveClient({
  webrtcUrl = 'https://071f13.e.myucm.cloud:8443',
  sipUsername = '1000',
  sipPassword,
  sipServer = '071f13.e.myucm.cloud',
  sipPort = 5060,
  onCallStatusChange,
}: WaveClientProps) {
  const [isConnected, setIsConnected] = useState(false)
  const [isCalling, setIsCalling] = useState(false)
  const [phoneNumber, setPhoneNumber] = useState('')
  const [callStatus, setCallStatus] = useState('')
  const [isMuted, setIsMuted] = useState(false)
  const [isSpeakerMuted, setIsSpeakerMuted] = useState(false)
  const waveFrameRef = useRef<HTMLIFrameElement>(null)

  useEffect(() => {
    // Carregar Wave do CloudUCM
    const loadWave = () => {
      if (waveFrameRef.current) {
        // URL do Wave WebRTC do CloudUCM
        const waveUrl = `${webrtcUrl}/wave`
        waveFrameRef.current.src = waveUrl
      }
    }

    loadWave()
  }, [webrtcUrl])

  const handleConnect = () => {
    if (!sipPassword) {
      alert('Senha SIP não configurada')
      return
    }

    setIsConnected(true)
    setCallStatus('Conectado')
    onCallStatusChange?.('connected')
  }

  const handleDisconnect = () => {
    setIsConnected(false)
    setIsCalling(false)
    setCallStatus('Desconectado')
    onCallStatusChange?.('disconnected')
  }

  const handleCall = async () => {
    if (!phoneNumber) {
      alert('Por favor, informe o número de telefone')
      return
    }

    if (!isConnected) {
      alert('Por favor, conecte-se primeiro')
      return
    }

    try {
      setIsCalling(true)
      setCallStatus('Ligando...')
      onCallStatusChange?.('calling')

      // Formatar número (remover + e espaços)
      const formattedNumber = phoneNumber.replace(/[+\s]/g, '')

      // Enviar comando para o Wave via postMessage
      if (waveFrameRef.current?.contentWindow) {
        waveFrameRef.current.contentWindow.postMessage({
          type: 'dial',
          number: formattedNumber,
        }, '*')
      }

      // Alternativa: usar API do backend para iniciar chamada
      const token = localStorage.getItem('token')
      const response = await fetch(`${API_URL || 'http://localhost:8001/api'}/clouducm/fazer-chamada`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({
          to: `+244${formattedNumber}`,
          tipo: 'webrtc',
          observacoes: 'Chamada via Wave WebRTC',
        }),
      })

      if (response.ok) {
        const data = await response.json()
        if (data.success) {
          setCallStatus('Chamada iniciada')
          onCallStatusChange?.('ringing')
        }
      }
    } catch (error) {
      console.error('Erro ao fazer chamada:', error)
      alert('Erro ao fazer chamada')
      setIsCalling(false)
      setCallStatus('Erro')
    }
  }

  const handleHangup = () => {
    setIsCalling(false)
    setCallStatus('Chamada encerrada')
    onCallStatusChange?.('ended')

    // Enviar comando para encerrar chamada
    if (waveFrameRef.current?.contentWindow) {
      waveFrameRef.current.contentWindow.postMessage({
        type: 'hangup',
      }, '*')
    }
  }

  const toggleMute = () => {
    setIsMuted(!isMuted)
    if (waveFrameRef.current?.contentWindow) {
      waveFrameRef.current.contentWindow.postMessage({
        type: 'toggleMute',
        muted: !isMuted,
      }, '*')
    }
  }

  const toggleSpeaker = () => {
    setIsSpeakerMuted(!isSpeakerMuted)
    if (waveFrameRef.current?.contentWindow) {
      waveFrameRef.current.contentWindow.postMessage({
        type: 'toggleSpeaker',
        muted: !isSpeakerMuted,
      }, '*')
    }
  }

  return (
    <div className="bg-white rounded-lg shadow-lg p-6">
      <h3 className="text-xl font-bold mb-4">Wave WebRTC - CloudUCM</h3>

      {/* Status */}
      <div className="mb-4">
        <div className={`inline-block px-3 py-1 rounded-full text-sm ${
          isConnected ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'
        }`}>
          {isConnected ? '✓ Conectado' : 'Desconectado'}
        </div>
        {callStatus && (
          <span className="ml-2 text-sm text-gray-600">{callStatus}</span>
        )}
      </div>

      {/* Controles de Conexão */}
      {!isConnected ? (
        <button
          onClick={handleConnect}
          className="w-full bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 mb-4"
        >
          Conectar ao CloudUCM
        </button>
      ) : (
        <button
          onClick={handleDisconnect}
          className="w-full bg-red-600 text-white px-4 py-2 rounded-lg hover:bg-red-700 mb-4"
        >
          Desconectar
        </button>
      )}

      {/* Campo de Número */}
      {isConnected && (
        <div className="mb-4">
          <label className="block text-sm font-medium mb-2">Número de Telefone</label>
          <input
            type="tel"
            value={phoneNumber}
            onChange={(e) => setPhoneNumber(e.target.value)}
            placeholder="921203370"
            className="w-full border rounded-lg px-3 py-2"
            disabled={isCalling}
          />
        </div>
      )}

      {/* Controles de Chamada */}
      {isConnected && (
        <div className="flex gap-2 mb-4">
          {!isCalling ? (
            <button
              onClick={handleCall}
              disabled={!phoneNumber}
              className="flex-1 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 disabled:opacity-50 flex items-center justify-center gap-2"
            >
              <Phone className="w-4 h-4" />
              Ligar
            </button>
          ) : (
            <>
              <button
              onClick={handleHangup}
              className="flex-1 bg-red-600 text-white px-4 py-2 rounded-lg hover:bg-red-700 flex items-center justify-center gap-2"
            >
              <PhoneOff className="w-4 h-4" />
              Desligar
            </button>
            <button
              onClick={toggleMute}
              className={`px-4 py-2 rounded-lg flex items-center justify-center ${
                isMuted ? 'bg-red-100 text-red-800' : 'bg-gray-100 text-gray-800'
              }`}
            >
              {isMuted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>
            <button
              onClick={toggleSpeaker}
              className={`px-4 py-2 rounded-lg flex items-center justify-center ${
                isSpeakerMuted ? 'bg-red-100 text-red-800' : 'bg-gray-100 text-gray-800'
              }`}
            >
              {isSpeakerMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            </>
          )}
        </div>
      )}

      {/* Frame do Wave (oculto ou visível) */}
      <div className="mt-4">
        <iframe
          ref={waveFrameRef}
          className="w-full h-96 border rounded-lg hidden"
          allow="microphone; camera"
          title="Wave WebRTC"
        />
      </div>

      {/* Informações */}
      <div className="mt-4 text-sm text-gray-600">
        <p><strong>Servidor:</strong> {sipServer}</p>
        <p><strong>Ramal:</strong> {sipUsername}</p>
        <p className="text-xs text-gray-500 mt-2">
          Wave WebRTC permite fazer chamadas diretamente do navegador usando WebRTC.
        </p>
      </div>
    </div>
  )
}
