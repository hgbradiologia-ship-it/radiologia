'use client'

import { X, Download, FileText, Calendar, User, FlaskConical, Users } from 'lucide-react'
import { formatDate } from '@/utils'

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

interface VerResultadoModalMassaProps {
  solicitacoes: SolicitacaoExameLaboratorio[]
  onClose: () => void
  onDownload?: (id: number) => void
}

export default function VerResultadoModalMassa({
  solicitacoes,
  onClose,
  onDownload,
}: VerResultadoModalMassaProps) {
  if (!solicitacoes || solicitacoes.length === 0) {
    return null
  }

  const primeiraSolicitacao = solicitacoes[0]

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg max-w-4xl w-full max-h-[90vh] overflow-y-auto shadow-xl">
        {/* Header */}
        <div className="sticky top-0 bg-white border-b border-gray-200 p-4 flex items-center justify-between z-10">
          <div>
            <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
              <Users className="w-5 h-5 text-green-600" />
              Resultados dos Exames ({solicitacoes.length})
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">
              {primeiraSolicitacao.paciente?.nome} • {solicitacoes.length} exame(s)
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {/* Informações do Paciente */}
          <div className="bg-gray-50 rounded-lg p-4 space-y-3">
            <h3 className="text-sm font-semibold text-gray-900 mb-3 flex items-center gap-2">
              <User className="w-4 h-4 text-green-600" />
              Informações do Paciente
            </h3>
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <span className="text-gray-600">Nome:</span>
                <span className="ml-2 font-medium text-gray-900">{primeiraSolicitacao.paciente?.nome}</span>
              </div>
              <div>
                <span className="text-gray-600">NIF:</span>
                <span className="ml-2 font-medium text-gray-900">{primeiraSolicitacao.paciente?.nif}</span>
              </div>
              {primeiraSolicitacao.medico_solicitante && (
                <div>
                  <span className="text-gray-600">Médico Solicitante:</span>
                  <span className="ml-2 font-medium text-gray-900">{primeiraSolicitacao.medico_solicitante.nome}</span>
                </div>
              )}
            </div>
          </div>

          {/* Lista de Resultados */}
          <div className="space-y-4">
            <h3 className="text-sm font-semibold text-gray-900 flex items-center gap-2">
              <FlaskConical className="w-4 h-4 text-green-600" />
              Resultados dos Exames
            </h3>
            
            {solicitacoes.map((solicitacao, index) => (
              <div key={solicitacao.id} className="bg-white border border-gray-200 rounded-lg p-4 space-y-3">
                {/* Cabeçalho do Exame */}
                <div className="flex items-start justify-between pb-3 border-b border-gray-200">
                  <div>
                    <h4 className="text-sm font-semibold text-gray-900 flex items-center gap-2">
                      {index + 1}. {solicitacao.exame?.nome}
                      {solicitacao.exame?.codigo && (
                        <span className="text-xs text-gray-500 font-normal">({solicitacao.exame.codigo})</span>
                      )}
                      {solicitacao.urgente && (
                        <span className="px-2 py-0.5 bg-red-100 text-red-800 rounded text-xs font-medium">
                          URGENTE
                        </span>
                      )}
                    </h4>
                    <div className="flex items-center gap-4 mt-1 text-xs text-gray-500">
                      <span className="flex items-center gap-1">
                        <Calendar className="w-3 h-3" />
                        Solicitação: {formatDate(solicitacao.data_solicitacao, 'dd/MM/yyyy')}
                      </span>
                      {solicitacao.data_realizacao && (
                        <span className="flex items-center gap-1">
                          <Calendar className="w-3 h-3" />
                          Realização: {formatDate(solicitacao.data_realizacao, 'dd/MM/yyyy')}
                        </span>
                      )}
                      {solicitacao.data_resultado && (
                        <span className="flex items-center gap-1">
                          <Calendar className="w-3 h-3" />
                          Resultado: {formatDate(solicitacao.data_resultado, 'dd/MM/yyyy')}
                        </span>
                      )}
                    </div>
                  </div>
                  {solicitacao.arquivo_resultado && onDownload && (
                    <button
                      onClick={() => onDownload(solicitacao.id)}
                      className="p-2 text-green-600 hover:bg-green-50 rounded transition-colors"
                      title="Baixar arquivo"
                    >
                      <Download className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {/* Resultado */}
                {solicitacao.resultado ? (
                  <div>
                    <h5 className="text-xs font-medium text-gray-700 mb-2 flex items-center gap-2">
                      <FileText className="w-3 h-3 text-green-600" />
                      Resultado
                    </h5>
                    <div className="bg-gray-50 border border-gray-200 rounded p-3">
                      <pre className="text-xs text-gray-700 whitespace-pre-wrap font-sans">
                        {solicitacao.resultado}
                      </pre>
                    </div>
                  </div>
                ) : (
                  <div className="text-center py-4 text-gray-400 text-xs">
                    <FileText className="w-6 h-6 mx-auto mb-2" />
                    Nenhum resultado disponível
                  </div>
                )}

                {/* Observações */}
                {solicitacao.observacoes && (
                  <div>
                    <h5 className="text-xs font-medium text-gray-700 mb-2">Observações</h5>
                    <div className="bg-gray-50 border border-gray-200 rounded p-3">
                      <p className="text-xs text-gray-700 whitespace-pre-wrap">
                        {solicitacao.observacoes}
                      </p>
                    </div>
                  </div>
                )}

                {/* Arquivo Anexado */}
                {solicitacao.arquivo_resultado && (
                  <div>
                    <h5 className="text-xs font-medium text-gray-700 mb-2 flex items-center gap-2">
                      <FileText className="w-3 h-3 text-green-600" />
                      Arquivo Anexado
                    </h5>
                    <div className="bg-gray-50 border border-gray-200 rounded p-3 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <FileText className="w-4 h-4 text-gray-400" />
                        <span className="text-xs text-gray-700">
                          {solicitacao.arquivo_resultado.split('/').pop()}
                        </span>
                      </div>
                      {onDownload && (
                        <button
                          onClick={() => onDownload(solicitacao.id)}
                          className="flex items-center gap-1 px-2 py-1 text-xs bg-green-600 text-white rounded hover:bg-green-700 transition-colors"
                        >
                          <Download className="w-3 h-3" />
                          Baixar
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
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

