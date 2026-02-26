'use client'

import { useState } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { X, Loader2, ClipboardList, Users } from 'lucide-react'
import { API_URL } from '@/config/api'
import { toast } from '@/components/ui/Toast'

interface SolicitacaoExameLaboratorio {
  id: number
  paciente?: {
    nome: string
    nif: string
    telefone?: string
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
  status: string
  resultado?: string
  data_resultado?: string
  observacoes?: string
  arquivo_resultado?: string
  urgente?: boolean
}

interface InserirResultadoModalProps {
  solicitacao?: SolicitacaoExameLaboratorio
  solicitacoes?: SolicitacaoExameLaboratorio[] // Para inserção em massa
  onClose: () => void
  onSuccess: () => void
}

export default function InserirResultadoModal({
  solicitacao,
  solicitacoes,
  onClose,
  onSuccess,
}: InserirResultadoModalProps) {
  const { token } = useAuth()
  const [saving, setSaving] = useState(false)
  const isMassa = !!solicitacoes && solicitacoes.length > 0
  
  // Se for em massa, usar a primeira solicitação como base para dados comuns
  const solicitacaoBase = isMassa ? solicitacoes[0] : solicitacao
  
  const [formData, setFormData] = useState({
    resultado: '',
    data_resultado: new Date().toISOString().split('T')[0],
    data_realizacao: '',
    status: 'concluido' as 'concluido',
    observacoes: '',
    arquivo_resultado: null as File | null,
    aplicarTodos: false, // Para inserção em massa
  })

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!formData.resultado.trim() && !formData.arquivo_resultado) {
      toast.error('Preencha o resultado ou anexe um arquivo')
      return
    }
    submitFormData(formData)
  }

  const submitFormData = async (data: typeof formData) => {
    setSaving(true)

    try {
      const apiUrl = API_URL || 'http://localhost:8001/api'
      
      if (isMassa && solicitacoes) {
        // Inserção em massa
        let sucesso = 0
        let erros = 0
        
        for (const sol of solicitacoes) {
          try {
            let response: Response
            
            if (formData.arquivo_resultado) {
              // Tem arquivo - usar FormData
              const formDataToSend = new FormData()
              formDataToSend.append('resultado', formData.resultado ? formData.resultado.trim() : '')
              formDataToSend.append('status', 'concluido')
              formDataToSend.append('data_resultado', data.data_resultado)
            if (data.data_realizacao) {
              formDataToSend.append('data_realizacao', data.data_realizacao)
            }
            if (data.observacoes?.trim()) {
              formDataToSend.append('observacoes', data.observacoes.trim())
            }
            formDataToSend.append('arquivo_resultado', data.arquivo_resultado)
              
              response = await fetch(`${apiUrl}/admin/laboratorio/${sol.id}`, {
                method: 'PUT',
                headers: {
                  Authorization: `Bearer ${token}`,
                },
                body: formDataToSend,
              })
              
              if (response.status === 403) {
                response = await fetch(`${apiUrl}/laboratorio/${sol.id}`, {
                  method: 'PUT',
                  headers: {
                    Authorization: `Bearer ${token}`,
                  },
                  body: formDataToSend,
                })
              }
            } else {
              // Sem arquivo - usar JSON (mais confiável)
              const jsonData = {
                resultado: data.resultado ? data.resultado.trim() : '',
                status: 'concluido',
                data_resultado: data.data_resultado,
                data_realizacao: data.data_realizacao || null,
                observacoes: data.observacoes?.trim() || null,
              }
              
              response = await fetch(`${apiUrl}/admin/laboratorio/${sol.id}`, {
                method: 'PUT',
                headers: {
                  Authorization: `Bearer ${token}`,
                  'Content-Type': 'application/json',
                },
                body: JSON.stringify(jsonData),
              })
              
              if (response.status === 403) {
                response = await fetch(`${apiUrl}/laboratorio/${sol.id}`, {
                  method: 'PUT',
                  headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'application/json',
                  },
                  body: JSON.stringify(jsonData),
                })
              }
            }

            if (response.ok) {
              sucesso++
              // Aguardar um pouco entre requisições para não sobrecarregar
              await new Promise(resolve => setTimeout(resolve, 100))
            } else {
              erros++
            }
          } catch (error) {
            erros++
          }
        }
        
        if (sucesso > 0) {
          toast.success(`${sucesso} resultado(s) inserido(s) com sucesso!${erros > 0 ? ` ${erros} erro(s).` : ''}`)
          // Chamar onSuccess antes de fechar para garantir atualização
          onSuccess()
          // Aguardar um pouco antes de fechar para dar tempo do refresh
          setTimeout(() => {
            onClose()
          }, 300)
        } else {
          toast.error(`Erro ao inserir resultados. ${erros} erro(s).`)
          setSaving(false)
        }
      } else if (solicitacao) {
        // Inserção individual
        // Se não tem arquivo, enviar como JSON (mais confiável)
        // Se tem arquivo, usar FormData
        let response: Response
        
        if (formData.arquivo_resultado) {
          // Tem arquivo - usar FormData
          const formDataToSend = new FormData()
          formDataToSend.append('resultado', data.resultado ? data.resultado.trim() : '')
          formDataToSend.append('status', 'concluido')
          formDataToSend.append('data_resultado', data.data_resultado)
          if (data.data_realizacao) {
            formDataToSend.append('data_realizacao', data.data_realizacao)
          }
          if (data.observacoes?.trim()) {
            formDataToSend.append('observacoes', data.observacoes.trim())
          }
          formDataToSend.append('arquivo_resultado', data.arquivo_resultado)
          
          response = await fetch(`${apiUrl}/admin/laboratorio/${solicitacao.id}`, {
            method: 'PUT',
            headers: {
              Authorization: `Bearer ${token}`,
            },
            body: formDataToSend,
          })
        } else {
          // Sem arquivo - usar JSON (mais confiável)
          // Construir objeto apenas com campos que têm valores
          const jsonData: any = {
            status: 'concluido',
            data_resultado: data.data_resultado,
          }
          
          // Sempre enviar resultado (mesmo que vazio) quando marcando como concluído
          // O backend precisa do resultado para concluir o exame
          jsonData.resultado = data.resultado ? data.resultado.trim() : ''
          
          // Adicionar apenas campos que têm valores (não null/undefined/vazio)
          if (data.data_realizacao) {
            jsonData.data_realizacao = data.data_realizacao
          }
          
          if (data.observacoes && data.observacoes.trim()) {
            jsonData.observacoes = data.observacoes.trim()
          }

          response = await fetch(`${apiUrl}/admin/laboratorio/${solicitacao.id}`, {
            method: 'PUT',
            headers: {
              Authorization: `Bearer ${token}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify(jsonData),
          })
        }
        
        if (response.status === 403) {
          response = await fetch(`${apiUrl}/laboratorio/${solicitacao.id}`, {
            method: 'PUT',
            headers: {
              Authorization: `Bearer ${token}`,
            },
            body: formDataToSend,
          })
        }

        if (response.ok) {
          const responseData = await response.json().catch(() => ({}))
          toast.success('Resultado inserido com sucesso!')
          // Chamar onSuccess antes de fechar para garantir atualização
          onSuccess()
          // Aguardar um pouco antes de fechar para dar tempo do refresh
          setTimeout(() => {
            onClose()
          }, 300)
        } else {
          const errorData = await response.json().catch(() => ({ message: 'Erro ao inserir resultado' }))
          toast.error(errorData.message || 'Erro ao inserir resultado')
        }
      }
    } catch (error) {
      toast.error('Erro ao inserir resultado')
    } finally {
      setSaving(false)
    }
  }

  if (!solicitacaoBase) {
    return null
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg max-w-xl w-full max-h-[90vh] overflow-y-auto shadow-xl">
        {/* Header */}
        <div className="sticky top-0 bg-white border-b border-gray-200 p-3 flex items-center justify-between z-10">
          <div>
            <h2 className="text-base font-bold text-gray-900 flex items-center gap-2">
              {isMassa ? (
                <>
                  <Users className="w-5 h-5 text-green-600" />
                  Inserir Resultados em Massa ({solicitacoes?.length} exame{solicitacoes && solicitacoes.length > 1 ? 's' : ''})
                </>
              ) : (
                <>
                  <ClipboardList className="w-5 h-5 text-green-600" />
                  {solicitacao?.status === 'concluido' ? 'Editar Resultado' : 'Inserir Resultado'}
                </>
              )}
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">
              {isMassa 
                ? `${solicitacaoBase.paciente?.nome} • ${solicitacoes?.length} exame(s)`
                : `${solicitacaoBase.paciente?.nome} • ${solicitacaoBase.exame?.nome}`
              }
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 space-y-3">
          {/* Datas - lado a lado */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">
                Data do Resultado <span className="text-red-500">*</span>
              </label>
              <input
                type="date"
                value={formData.data_resultado}
                onChange={(e) => setFormData({ ...formData, data_resultado: e.target.value })}
                required
                className="w-full px-2.5 py-1.5 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">
                Data de Realização
              </label>
              <input
                type="date"
                value={formData.data_realizacao}
                onChange={(e) => setFormData({ ...formData, data_realizacao: e.target.value })}
                className="w-full px-2.5 py-1.5 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
              />
            </div>
          </div>

          {/* Resultado */}
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">
              Resultado <span className="text-red-500">*</span>
            </label>
            <textarea
              value={formData.resultado}
              onChange={(e) => setFormData({ ...formData, resultado: e.target.value })}
              rows={5}
              placeholder="Digite o resultado do exame..."
              className="w-full px-2.5 py-1.5 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500 resize-none"
            />
          </div>

          {/* Arquivo e Observações - lado a lado */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">
                Anexar Arquivo
              </label>
              <input
                type="file"
                accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
                onChange={(e) =>
                  setFormData({ ...formData, arquivo_resultado: e.target.files?.[0] || null })
                }
                className="w-full px-2.5 py-1.5 text-xs border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
              />
              {formData.arquivo_resultado && (
                <p className="text-xs text-green-600 mt-1 truncate">
                  {formData.arquivo_resultado.name}
                </p>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">
                Observações
              </label>
              <textarea
                value={formData.observacoes}
                onChange={(e) => setFormData({ ...formData, observacoes: e.target.value })}
                rows={3}
                placeholder="Observações..."
                className="w-full px-2.5 py-1.5 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500 resize-none"
              />
            </div>
          </div>

          {/* Lista de exames se for em massa */}
          {isMassa && solicitacoes && (
            <div className="bg-gray-50 rounded-lg p-3 max-h-40 overflow-y-auto">
              <p className="text-xs font-medium text-gray-700 mb-2">Exames selecionados:</p>
              <ul className="space-y-1">
                {solicitacoes.map((sol) => (
                  <li key={sol.id} className="text-xs text-gray-600 flex items-center gap-2">
                    <span className="w-1.5 h-1.5 bg-green-600 rounded-full"></span>
                    {sol.exame?.nome} {sol.urgente && <span className="text-red-600 text-[10px]">(URGENTE)</span>}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Botões */}
          <div className="flex justify-end gap-2 pt-3 border-t border-gray-200">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving || (!formData.resultado.trim() && !formData.arquivo_resultado)}
              className="px-4 py-1.5 text-sm bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
            >
              {saving ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  {isMassa ? 'Salvando...' : 'Salvando...'}
                </>
              ) : (
                <>
                  {isMassa ? <Users className="w-3.5 h-3.5" /> : <ClipboardList className="w-3.5 h-3.5" />}
                  {isMassa ? `Salvar ${solicitacoes?.length} Resultado(s)` : 'Salvar'}
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
