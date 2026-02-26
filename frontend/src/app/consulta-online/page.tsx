'use client'

import { useState } from 'react'
import { Video, Search, Calendar, User, Stethoscope, Loader, AlertCircle, FileText, Shield, CheckCircle, ChevronLeft, ChevronRight } from 'lucide-react'
import { toast } from '@/components/ui/Toast'
import { formatDate } from '@/utils'
import { getApiUrl } from '@/utils/getApiUrl'
import { useRouter } from 'next/navigation'

export default function ConsultaOnlinePage() {
  const router = useRouter()
  const [step, setStep] = useState(1)
  const [nif, setNif] = useState('')
  const [codigoVerificacao, setCodigoVerificacao] = useState('')
  const [loading, setLoading] = useState(false)
  const [enviandoCodigo, setEnviandoCodigo] = useState(false)
  const [codigoEnviado, setCodigoEnviado] = useState(false)
  const [consultas, setConsultas] = useState<any[]>([])
  const [documentosPorConsulta, setDocumentosPorConsulta] = useState<Record<number, any[]>>({})
  const [loadingDocumentos, setLoadingDocumentos] = useState<Record<number, boolean>>({})
  const [paginacao, setPaginacao] = useState({
    current_page: 1,
    last_page: 1,
    per_page: 10,
    total: 0,
    from: null as number | null,
    to: null as number | null,
  })

  const formatNIF = (value: string) => value.replace(/\s/g, '').toUpperCase().slice(0, 14)

  const enviarCodigoVerificacao = async () => {
    if (!nif || nif.length !== 14) {
      toast.error('Por favor, digite um NIF válido (14 caracteres)')
      return
    }
    setEnviandoCodigo(true)
    try {
      const apiUrl = getApiUrl()
      const response = await fetch(`${apiUrl}/consulta-online/enviar-codigo-verificacao`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nif }),
      })
      if (response.ok) {
        setCodigoEnviado(true)
        setStep(2)
        toast.success('Código de verificação enviado! Verifique seu telefone cadastrado.')
      } else {
        const errorData = await response.json()
        toast.error(errorData.message || 'Erro ao enviar código')
      }
    } catch (error) {
      console.error('Erro ao enviar código:', error)
      toast.error('Erro ao enviar código. Tente novamente.')
    } finally {
      setEnviandoCodigo(false)
    }
  }

  const buscarDocumentos = async (consultaId: number) => {
    setLoadingDocumentos(prev => ({ ...prev, [consultaId]: true }))
    try {
      const apiUrl = getApiUrl()
      const response = await fetch(`${apiUrl}/consultas/${consultaId}/documentos?nif=${encodeURIComponent(nif)}`)
      if (response.ok) {
        const data = await response.json()
        setDocumentosPorConsulta(prev => ({ ...prev, [consultaId]: data.documentos || [] }))
      }
    } catch (error) {
      console.error('Erro ao buscar documentos:', error)
    } finally {
      setLoadingDocumentos(prev => ({ ...prev, [consultaId]: false }))
    }
  }

  const abrirDocumento = (url: string) => {
    if (url.startsWith('http')) {
      window.open(url, '_blank')
    } else {
      const apiUrl = getApiUrl()
      const fullUrl = url.startsWith('/api/') ? `${apiUrl.replace('/api', '')}${url}` : `${apiUrl}${url}`
      window.open(fullUrl, '_blank')
    }
  }

  const buscarConsultas = async (page: number = 1) => {
    if (!nif || nif.length !== 14) {
      toast.error('Por favor, digite um NIF válido (14 caracteres)')
      return
    }
    if (!codigoVerificacao || codigoVerificacao.length !== 6) {
      toast.error('Por favor, digite o código de verificação de 6 dígitos')
      return
    }
    setLoading(true)
    try {
      const apiUrl = getApiUrl()
      const response = await fetch(`${apiUrl}/consulta-online/buscar?page=${page}&per_page=${paginacao.per_page}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nif, codigo: codigoVerificacao }),
      })
      if (response.ok) {
        const data = await response.json()
        if (data.requer_codigo) {
          toast.error(data.message || 'Código de verificação inválido')
          setCodigoVerificacao('')
          return
        }
        setConsultas(data.consultas || [])
        if (data.current_page !== undefined) {
          setPaginacao({
            current_page: data.current_page || 1,
            last_page: data.last_page || 1,
            per_page: data.per_page || 10,
            total: data.total || 0,
            from: data.from || null,
            to: data.to || null,
          })
        }
        if (data.consultas && data.consultas.length > 0) {
          if (page === 1) setStep(3)
          data.consultas.forEach((consulta: any) => buscarDocumentos(consulta.id))
          if (page === 1 && data.total > 0) toast.success(`${data.total} consulta(s) online encontrada(s)`)
        } else {
          if (page === 1) toast.info('Nenhuma consulta online encontrada para este NIF')
        }
      } else {
        const errorData = await response.json()
        if (errorData.requer_codigo) {
          toast.error(errorData.message || 'Código de verificação inválido')
          setCodigoVerificacao('')
        } else {
          toast.error(errorData.message || 'Erro ao buscar consultas')
        }
      }
    } catch (error) {
      console.error('Erro ao buscar consultas:', error)
      toast.error('Erro ao buscar consultas. Tente novamente.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-green-50 py-6 sm:py-8 md:py-12 px-4 sm:px-6">
      <div className="max-w-4xl mx-auto">
        <div className="text-center mb-6 sm:mb-8">
          <div className="inline-flex items-center justify-center w-12 h-12 sm:w-16 sm:h-16 bg-blue-100 rounded-full mb-3 sm:mb-4">
            <Video className="w-6 h-6 sm:w-8 sm:h-8 text-blue-600" />
          </div>
          <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold text-gray-900 mb-2">Consulta Online</h1>
          <p className="text-gray-600 text-sm sm:text-base">Acesse suas consultas online e documentos médicos</p>
        </div>

        {step === 1 && (
          <div className="bg-white rounded-xl sm:rounded-2xl shadow-xl p-6 sm:p-8 md:p-10">
            <div className="flex items-center gap-3 mb-6">
              <Shield className="w-6 h-6 text-blue-600" />
              <h2 className="text-xl sm:text-2xl font-bold text-gray-900">Segurança em Duas Etapas</h2>
            </div>
            <p className="text-gray-600 mb-6 text-sm sm:text-base">
              Para proteger seus dados, enviamos um código de verificação por SMS para o telefone cadastrado.
            </p>
            <div className="space-y-4">
              <div>
                <label htmlFor="nif" className="block text-sm font-medium text-gray-700 mb-2">NIF (Número de Identificação Fiscal)</label>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                  <input
                    id="nif"
                    type="text"
                    value={nif}
                    onChange={(e) => setNif(formatNIF(e.target.value))}
                    maxLength={14}
                    placeholder="00000000000000"
                    className="w-full pl-10 pr-4 py-3 border-2 border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all text-lg font-mono"
                    onKeyPress={(e) => { if (e.key === 'Enter') { e.preventDefault(); enviarCodigoVerificacao() } }}
                  />
                </div>
                <p className="mt-2 text-xs text-gray-500">Digite o NIF completo (14 caracteres)</p>
              </div>
              <div className="flex justify-end pt-4">
                <button
                  type="button"
                  onClick={enviarCodigoVerificacao}
                  disabled={enviandoCodigo || !nif || nif.length !== 14}
                  className="w-full sm:w-auto px-6 sm:px-8 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-semibold text-sm sm:text-base disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                  {enviandoCodigo ? <><Loader className="w-5 h-5 animate-spin" /> Enviando...</> : <><span>Enviar Código</span><Search className="w-5 h-5" /></>}
                </button>
              </div>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="bg-white rounded-xl sm:rounded-2xl shadow-xl p-6 sm:p-8 md:p-10">
            <div className="flex items-center gap-3 mb-6">
              <CheckCircle className="w-6 h-6 text-green-600" />
              <h2 className="text-xl sm:text-2xl font-bold text-gray-900">Código de Verificação</h2>
            </div>
            <p className="text-gray-600 mb-6 text-sm sm:text-base">
              Por favor, digite o código de verificação de 6 dígitos enviado para o telefone cadastrado.
            </p>
            <div className="space-y-4">
              <div>
                <label htmlFor="codigo" className="block text-sm font-medium text-gray-700 mb-2">Código de Verificação</label>
                <input
                  id="codigo"
                  type="text"
                  value={codigoVerificacao}
                  onChange={(e) => setCodigoVerificacao(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  maxLength={6}
                  placeholder="000000"
                  className="w-full px-3 sm:px-4 py-2.5 sm:py-3 border-2 border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all text-center text-2xl font-mono tracking-widest"
                  onKeyPress={(e) => { if (e.key === 'Enter') { e.preventDefault(); buscarConsultas(1) } }}
                  autoFocus
                />
                <div className="mt-3 flex items-center justify-between">
                  <p className="text-xs text-gray-500">
                    Não recebeu o código?{' '}
                    <button onClick={() => { setCodigoVerificacao(''); setStep(1); setCodigoEnviado(false) }} className="text-blue-600 hover:text-blue-700 font-medium">Voltar e tentar novamente</button>
                  </p>
                  <p className="text-xs text-gray-500">NIF: <span className="font-mono">{nif.substring(0, 3)}***{nif.substring(6)}</span></p>
                </div>
              </div>
              <div className="flex justify-end pt-2 sm:pt-4">
                <button
                  type="button"
                  onClick={() => buscarConsultas(1)}
                  disabled={loading || !codigoVerificacao || codigoVerificacao.length !== 6}
                  className="w-full sm:w-auto px-5 sm:px-6 py-2.5 sm:py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors font-semibold text-sm sm:text-base disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                  {loading ? <><Loader className="w-4 h-4 sm:w-5 sm:h-5 animate-spin" /> Verificando...</> : <><span>Buscar Consultas</span><Search className="w-4 h-4 sm:w-5 sm:h-5" /></>}
                </button>
              </div>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="bg-white rounded-xl sm:rounded-2xl shadow-xl p-4 sm:p-6 md:p-8">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 sm:gap-0 mb-4 sm:mb-6">
              <div className="flex items-center gap-2 sm:gap-3">
                <Video className="w-5 h-5 sm:w-6 sm:h-6 text-blue-600 flex-shrink-0" />
                <div>
                  <h2 className="text-xl sm:text-2xl font-bold text-gray-900">Suas Consultas Online</h2>
                  {paginacao.total > 0 && <p className="text-xs sm:text-sm text-gray-600 mt-1">{paginacao.from} - {paginacao.to} de {paginacao.total} consulta(s)</p>}
                </div>
              </div>
              <button
                onClick={() => { setStep(1); setConsultas([]); setCodigoVerificacao(''); setCodigoEnviado(false); setNif('') }}
                className="text-xs sm:text-sm text-gray-600 hover:text-gray-900 underline sm:no-underline"
              >
                Buscar outra
              </button>
            </div>

            {consultas.length === 0 ? (
              <div className="text-center py-12">
                <AlertCircle className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                <p className="text-gray-600">Nenhuma consulta online encontrada</p>
              </div>
            ) : (
              <div className="space-y-4">
                {consultas.map((consulta) => (
                  <div key={consulta.id} className="border-2 border-gray-200 rounded-lg p-4 sm:p-6 hover:border-blue-400 transition-all">
                    <div className="flex flex-col gap-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-2">
                            <Calendar className="w-4 h-4 text-gray-400" />
                            <span className="text-sm font-medium text-gray-700">
                              {formatDate(consulta.data_consulta)} às {consulta.hora_consulta}
                            </span>
                          </div>
                          {consulta.medico && (
                            <div className="flex items-center gap-2 mb-2">
                              <Stethoscope className="w-4 h-4 text-gray-400" />
                              <span className="text-sm text-gray-600">
                                {consulta.medico.nome}
                                {consulta.medico.especialidade && ` - ${consulta.medico.especialidade}`}
                              </span>
                            </div>
                          )}
                          {consulta.hospital && (
                            <div className="flex items-center gap-2">
                              <User className="w-4 h-4 text-gray-400" />
                              <span className="text-sm text-gray-600">{consulta.hospital.nome}</span>
                            </div>
                          )}
                        </div>
                        {consulta.sala_videoconferencia && (
                          <button
                            onClick={() => router.push(`/consulta-videoconferencia?id=${consulta.id}&nif=${encodeURIComponent(nif)}`)}
                            disabled={loading}
                            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors flex items-center gap-2 text-sm font-medium disabled:opacity-50"
                          >
                            <Video className="w-4 h-4" />
                            Entrar na Consulta
                          </button>
                        )}
                      </div>
                      {documentosPorConsulta[consulta.id] && documentosPorConsulta[consulta.id].length > 0 && (
                        <div className="pt-4 border-t border-gray-200">
                          <p className="text-sm font-medium text-gray-700 mb-2">Documentos:</p>
                          <div className="flex flex-wrap gap-2">
                            {documentosPorConsulta[consulta.id].map((doc: any, idx: number) => (
                              <button
                                key={idx}
                                onClick={() => abrirDocumento(doc.url)}
                                className="px-3 py-1.5 bg-gray-100 hover:bg-gray-200 rounded-lg text-sm text-gray-700 flex items-center gap-2 transition-colors"
                              >
                                <FileText className="w-4 h-4" />
                                {doc.nome || `Documento ${idx + 1}`}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {paginacao.last_page > 1 && (
              <div className="mt-6 flex flex-col sm:flex-row items-center justify-between gap-4 pt-4 border-t border-gray-200">
                <div className="text-sm text-gray-600">Mostrando {paginacao.from} a {paginacao.to} de {paginacao.total} consultas</div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => buscarConsultas(paginacao.current_page - 1)}
                    disabled={paginacao.current_page === 1 || loading}
                    className="px-3 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center gap-1"
                  >
                    <ChevronLeft className="w-4 h-4" /> Anterior
                  </button>
                  <div className="flex items-center gap-1">
                    {Array.from({ length: Math.min(5, paginacao.last_page) }, (_, i) => {
                      let pageNum: number
                      if (paginacao.last_page <= 5) pageNum = i + 1
                      else if (paginacao.current_page <= 3) pageNum = i + 1
                      else if (paginacao.current_page >= paginacao.last_page - 2) pageNum = paginacao.last_page - 4 + i
                      else pageNum = paginacao.current_page - 2 + i
                      return (
                        <button
                          key={pageNum}
                          onClick={() => buscarConsultas(pageNum)}
                          disabled={loading}
                          className={`px-3 py-2 border rounded-lg text-sm font-medium transition-colors ${paginacao.current_page === pageNum ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'} disabled:opacity-50 disabled:cursor-not-allowed`}
                        >
                          {pageNum}
                        </button>
                      )
                    })}
                  </div>
                  <button
                    onClick={() => buscarConsultas(paginacao.current_page + 1)}
                    disabled={paginacao.current_page === paginacao.last_page || loading}
                    className="px-3 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center gap-1"
                  >
                    Próxima <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
