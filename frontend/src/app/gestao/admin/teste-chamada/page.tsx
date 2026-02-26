'use client'

import { useState } from 'react'
import { Phone, Loader2, CheckCircle, XCircle, MessageSquare } from 'lucide-react'
import { useAuth } from '@/hooks/useAuth'
import { API_URL } from '@/config/api'
import { useRouter } from 'next/navigation'

interface ResultadoChamada {
  success: boolean
  call_id?: string
  numero?: string
  cfd_number?: string
  mensagem_preview?: string
  error?: string
  message?: string
}

export default function TesteChamadaPage() {
  const { user, loading: authLoading } = useAuth()
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [resultado, setResultado] = useState<ResultadoChamada | null>(null)
  const [form, setForm] = useState({
    numero: '921203370',
    mensagem: 'Olá, esta é uma chamada de teste do sistema hospitalar HMX. O sistema de chamadas automáticas está funcionando corretamente. Obrigado.',
    tipo: 'lembrete' as 'lembrete' | 'confirmacao' | 'cancelamento',
  })

  if (authLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-green-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Carregando...</p>
        </div>
      </div>
    )
  }

  if (!user || (user.role !== 'admin' && user.role !== 'admin_master')) {
    router.push('/gestao/login')
    return null
  }

  const fazerChamada = async () => {
    if (!form.numero || !form.mensagem) {
      alert('Por favor, preencha o número e a mensagem')
      return
    }

    try {
      setLoading(true)
      setResultado(null)

      const token = localStorage.getItem('token')
      const response = await fetch(`${API_URL || 'http://localhost:8001/api'}/admin/teste-chamada`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({
          numero: form.numero,
          mensagem: form.mensagem,
          tipo: form.tipo,
        }),
      })

      const data = await response.json()

      if (response.ok && data.success) {
        setResultado({
          success: true,
          call_id: data.data?.call_id,
          numero: data.data?.numero,
          cfd_number: data.data?.cfd_number,
          mensagem_preview: data.data?.mensagem_preview,
        })
      } else {
        setResultado({
          success: false,
          error: data.message || data.error || 'Erro desconhecido',
        })
      }
    } catch (error: any) {
      console.error('Erro ao fazer chamada:', error)
      setResultado({
        success: false,
        error: error.message || 'Erro ao fazer chamada',
      })
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="mb-6">
          <h1 className="text-3xl font-bold text-gray-900 flex items-center gap-3">
            <Phone className="w-8 h-8 text-green-600" />
            Teste de Chamadas - Yeastar CFD
          </h1>
          <p className="text-gray-600 mt-2">
            Teste chamadas automáticas via Call Flow Designer (CFD)
          </p>
        </div>

        {/* Formulário */}
        <div className="bg-white rounded-lg shadow-lg p-6 mb-6">
          <h2 className="text-xl font-semibold mb-4">Configurar Chamada de Teste</h2>
          
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Número de Telefone *
              </label>
              <input
                type="tel"
                value={form.numero}
                onChange={(e) => setForm({ ...form, numero: e.target.value })}
                className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:ring-2 focus:ring-green-500 focus:border-transparent"
                placeholder="921203370"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Tipo de Chamada *
              </label>
              <select
                value={form.tipo}
                onChange={(e) => setForm({ ...form, tipo: e.target.value as any })}
                className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:ring-2 focus:ring-green-500 focus:border-transparent"
              >
                <option value="lembrete">Lembrete</option>
                <option value="confirmacao">Confirmação</option>
                <option value="cancelamento">Cancelamento</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Mensagem *
              </label>
              <textarea
                value={form.mensagem}
                onChange={(e) => setForm({ ...form, mensagem: e.target.value })}
                className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:ring-2 focus:ring-green-500 focus:border-transparent"
                rows={5}
                placeholder="Digite a mensagem que será tocada na chamada..."
                required
              />
              <p className="text-xs text-gray-500 mt-1">
                {form.mensagem.length} caracteres
              </p>
            </div>

            <button
              onClick={fazerChamada}
              disabled={loading || !form.numero || !form.mensagem}
              className="w-full bg-green-600 text-white px-6 py-3 rounded-lg hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 font-medium"
            >
              {loading ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Ligando...
                </>
              ) : (
                <>
                  <Phone className="w-5 h-5" />
                  Fazer Chamada de Teste
                </>
              )}
            </button>
          </div>
        </div>

        {/* Resultado */}
        {resultado && (
          <div className={`bg-white rounded-lg shadow-lg p-6 ${
            resultado.success ? 'border-l-4 border-green-500' : 'border-l-4 border-red-500'
          }`}>
            <div className="flex items-start gap-4">
              {resultado.success ? (
                <CheckCircle className="w-6 h-6 text-green-500 mt-1" />
              ) : (
                <XCircle className="w-6 h-6 text-red-500 mt-1" />
              )}
              <div className="flex-1">
                <h3 className={`text-lg font-semibold mb-2 ${
                  resultado.success ? 'text-green-700' : 'text-red-700'
                }`}>
                  {resultado.success ? 'Chamada Iniciada com Sucesso!' : 'Erro ao Iniciar Chamada'}
                </h3>
                
                {resultado.success ? (
                  <div className="space-y-2 text-sm">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-gray-700">Call ID:</span>
                      <span className="text-gray-900">{resultado.call_id}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-gray-700">Número:</span>
                      <span className="text-gray-900">{resultado.numero}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-gray-700">CFD:</span>
                      <span className="text-gray-900">{resultado.cfd_number}</span>
                    </div>
                    {resultado.mensagem_preview && (
                      <div className="mt-3 p-3 bg-gray-50 rounded border-l-2 border-blue-500">
                        <div className="flex items-start gap-2">
                          <MessageSquare className="w-4 h-4 text-blue-500 mt-0.5" />
                          <div>
                            <p className="text-xs font-medium text-gray-600 mb-1">Preview da Mensagem:</p>
                            <p className="text-sm text-gray-800">{resultado.mensagem_preview}...</p>
                          </div>
                        </div>
                      </div>
                    )}
                    <div className="mt-4 p-3 bg-green-50 rounded">
                      <p className="text-sm text-green-800">
                        ✅ A chamada foi iniciada. O telefone deve estar tocando agora. 
                        Quando atender, o CFD vai buscar a mensagem do webhook e tocar via TTS.
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="p-3 bg-red-50 rounded">
                    <p className="text-sm text-red-800">
                      ❌ {resultado.error || 'Erro desconhecido'}
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Informações */}
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mt-6">
          <h3 className="font-semibold text-blue-900 mb-2">ℹ️ Como Funciona</h3>
          <ul className="text-sm text-blue-800 space-y-1 list-disc list-inside">
            <li>A chamada é feita via Call Flow Designer (CFD) do Yeastar</li>
            <li>A mensagem é armazenada e o CFD busca via webhook quando a chamada é atendida</li>
            <li>O webhook retorna JSON com a mensagem formatada</li>
            <li>O CFD toca a mensagem via TTS (Text-to-Speech)</li>
          </ul>
        </div>
      </div>
    </div>
  )
}
