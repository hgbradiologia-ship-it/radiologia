'use client'

import { useState, useEffect } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { X, Download, FileText, Calendar, User, FlaskConical, Loader2 } from 'lucide-react'
import { formatDate } from '@/utils'
import { API_URL } from '@/config/api'
import { toast } from '@/components/ui/Toast'

interface SolicitacaoExameLaboratorio {
  id: number
  paciente?: {
    nome: string
    nif: string
  }
  exame?: {
    nome: string
    codigo?: string
  }
  medico_solicitante?: {
    nome: string
  }
  data_solicitacao: string
  data_realizacao?: string
  data_resultado?: string
  status: string
  resultado?: string
  observacoes?: string
  arquivo_resultado?: string
  urgente?: boolean
}

interface VerResultadoModalProps {
  solicitacao: SolicitacaoExameLaboratorio
  onClose: () => void
  onDownload?: (id: number) => void
}

export default function VerResultadoModal({
  solicitacao: solicitacaoInicial,
  onClose,
  onDownload,
}: VerResultadoModalProps) {
  const { token } = useAuth()
  const [solicitacao, setSolicitacao] = useState<SolicitacaoExameLaboratorio>(solicitacaoInicial)
  const [loading, setLoading] = useState(false)

  // Buscar dados atualizados do backend quando o modal abre
  useEffect(() => {
    const fetchSolicitacaoAtualizada = async () => {
      if (!solicitacaoInicial.id || !token) return
      
      setLoading(true)
      try {
        const apiUrl = API_URL || 'http://localhost:8001/api'
        
        // Tentar primeiro a rota não-admin
        let response = await fetch(`${apiUrl}/laboratorio/${solicitacaoInicial.id}`, {
          headers: { Authorization: `Bearer ${token}` },
        })
        
        // Se retornar 403, tentar a rota admin
        if (response.status === 403) {
          response = await fetch(`${apiUrl}/admin/laboratorio/${solicitacaoInicial.id}`, {
            headers: { Authorization: `Bearer ${token}` },
          })
        }
        
        if (response.ok) {
          const data = await response.json()
          const solicitacaoAtualizada = data.data || data
          
          // Sempre atualizar com os dados do backend (garante dados atualizados)
          console.log('Dados atualizados recebidos:', {
            id: solicitacaoAtualizada.id,
            tem_resultado: !!solicitacaoAtualizada.resultado,
            tem_arquivo: !!solicitacaoAtualizada.arquivo_resultado,
            resultado_preview: solicitacaoAtualizada.resultado ? solicitacaoAtualizada.resultado.substring(0, 50) : null
          })
          
          setSolicitacao(solicitacaoAtualizada)
        } else {
          const errorData = await response.json().catch(() => ({}))
          console.error('Erro ao buscar solicitação:', errorData)
          toast.error('Erro ao carregar resultado')
        }
      } catch (error) {
        console.error('Erro ao buscar solicitação atualizada:', error)
        // Não mostrar erro, usar dados iniciais
      } finally {
        setLoading(false)
      }
    }

    fetchSolicitacaoAtualizada()
  }, [solicitacaoInicial.id, token])

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg max-w-3xl w-full max-h-[90vh] overflow-y-auto shadow-xl">
        {/* Header */}
        <div className="sticky top-0 bg-white border-b border-gray-200 p-4 flex items-center justify-between z-10">
          <div>
            <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
              <FlaskConical className="w-5 h-5 text-green-600" />
              Resultado do Exame
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">
              {solicitacao.paciente?.nome} • {solicitacao.exame?.nome}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {solicitacao.arquivo_resultado && onDownload && (
              <button
                onClick={() => onDownload(solicitacao.id)}
                className="p-2 text-green-600 hover:bg-green-50 rounded transition-colors"
                title="Baixar arquivo"
              >
                <Download className="w-5 h-5" />
              </button>
            )}
            <button
              onClick={onClose}
              className="p-1 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-6 space-y-6">
          {loading && (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="w-6 h-6 animate-spin text-green-600" />
              <span className="ml-2 text-sm text-gray-600">Carregando resultado...</span>
            </div>
          )}
          
          {/* Informações do Exame */}
          <div className="bg-gray-50 rounded-lg p-4 space-y-3">
            <h3 className="text-sm font-semibold text-gray-900 mb-3">Informações do Exame</h3>
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <span className="text-gray-600">Paciente:</span>
                <span className="ml-2 font-medium text-gray-900">{solicitacao.paciente?.nome}</span>
              </div>
              <div>
                <span className="text-gray-600">NIF:</span>
                <span className="ml-2 font-medium text-gray-900">{solicitacao.paciente?.nif}</span>
              </div>
              <div>
                <span className="text-gray-600">Exame:</span>
                <span className="ml-2 font-medium text-gray-900">
                  {solicitacao.exame?.nome}
                  {solicitacao.exame?.codigo && ` (${solicitacao.exame.codigo})`}
                </span>
              </div>
              {solicitacao.medico_solicitante && (
                <div>
                  <span className="text-gray-600">Médico Solicitante:</span>
                  <span className="ml-2 font-medium text-gray-900">{solicitacao.medico_solicitante.nome}</span>
                </div>
              )}
              <div>
                <span className="text-gray-600">Data Solicitação:</span>
                <span className="ml-2 font-medium text-gray-900">
                  {formatDate(solicitacao.data_solicitacao, 'dd/MM/yyyy')}
                </span>
              </div>
              {solicitacao.data_realizacao && (
                <div>
                  <span className="text-gray-600">Data Realização:</span>
                  <span className="ml-2 font-medium text-gray-900">
                    {formatDate(solicitacao.data_realizacao, 'dd/MM/yyyy')}
                  </span>
                </div>
              )}
              {solicitacao.data_resultado && (
                <div>
                  <span className="text-gray-600">Data Resultado:</span>
                  <span className="ml-2 font-medium text-gray-900">
                    {formatDate(solicitacao.data_resultado, 'dd/MM/yyyy')}
                  </span>
                </div>
              )}
              {solicitacao.urgente && (
                <div>
                  <span className="px-2 py-1 bg-red-100 text-red-800 rounded text-xs font-medium">
                    Urgente
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Resultado */}
          {!loading && (solicitacao.resultado || solicitacao.arquivo_resultado) ? (
            <div>
              <h3 className="text-sm font-semibold text-gray-900 mb-2 flex items-center gap-2">
                <FileText className="w-4 h-4 text-green-600" />
                Resultado
              </h3>
              {solicitacao.resultado ? (
                <div className="bg-white border border-gray-200 rounded-lg p-4">
                  <pre className="text-sm text-gray-700 whitespace-pre-wrap font-sans">
                    {solicitacao.resultado}
                  </pre>
                </div>
              ) : solicitacao.arquivo_resultado ? (
                <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                  <p className="text-sm text-yellow-800 mb-2">
                    Resultado disponível apenas em arquivo anexado.
                  </p>
                  {onDownload && (
                    <button
                      onClick={() => onDownload(solicitacao.id)}
                      className="flex items-center gap-2 px-3 py-1.5 text-sm bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
                    >
                      <Download className="w-4 h-4" />
                      Baixar Arquivo
                    </button>
                  )}
                </div>
              ) : null}
            </div>
          ) : !loading ? (
            <div className="text-center py-8 text-gray-500">
              <FileText className="w-12 h-12 mx-auto mb-3 text-gray-300" />
              <p className="text-sm">Nenhum resultado disponível ainda.</p>
            </div>
          ) : null}

          {/* Observações */}
          {solicitacao.observacoes && (
            <div>
              <h3 className="text-sm font-semibold text-gray-900 mb-2">Observações</h3>
              <div className="bg-white border border-gray-200 rounded-lg p-4">
                <p className="text-sm text-gray-700 whitespace-pre-wrap">
                  {solicitacao.observacoes}
                </p>
              </div>
            </div>
          )}

          {/* Arquivo Anexado */}
          {solicitacao.arquivo_resultado && (
            <div>
              <h3 className="text-sm font-semibold text-gray-900 mb-2 flex items-center gap-2">
                <FileText className="w-4 h-4 text-green-600" />
                Arquivo Anexado
              </h3>
              <div className="bg-white border border-gray-200 rounded-lg p-4 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <FileText className="w-5 h-5 text-gray-400" />
                  <span className="text-sm text-gray-700">
                    {solicitacao.arquivo_resultado.split('/').pop()}
                  </span>
                </div>
                {onDownload && (
                  <button
                    onClick={() => onDownload(solicitacao.id)}
                    className="flex items-center gap-2 px-3 py-1.5 text-sm bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
                  >
                    <Download className="w-4 h-4" />
                    Baixar
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Mensagem se não houver resultado */}
          {!solicitacao.resultado && !solicitacao.arquivo_resultado && (
            <div className="text-center py-8 text-gray-500">
              <FileText className="w-12 h-12 mx-auto mb-3 text-gray-300" />
              <p className="text-sm">Nenhum resultado disponível ainda.</p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="border-t border-gray-200 p-4 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  )
}

