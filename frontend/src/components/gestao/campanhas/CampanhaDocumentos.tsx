'use client'

import { useState, useEffect } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { toast } from '@/components/ui/Toast'
import { 
  FileText, Upload, Download, Trash2, Loader2, X, 
  AlertCircle, CheckCircle, Paperclip, File, Image, FileSpreadsheet,
  FileType, Calendar, User, FileCheck, ChevronDown, ChevronUp
} from 'lucide-react'
import { API_URL } from '@/config/api'
import { formatDate } from '@/utils'

interface Documento {
  id: number
  nome: string
  arquivo: string
  tipo?: string
  tamanho?: number
  descricao?: string
  anexado_por?: { id: number; name: string }
  created_at: string
}

interface CampanhaDocumentosProps {
  campanhaId: number
  readOnly?: boolean
}

export default function CampanhaDocumentos({ campanhaId, readOnly = false }: CampanhaDocumentosProps) {
  const { token, user } = useAuth()
  const [documentos, setDocumentos] = useState<Documento[]>([])
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [showUpload, setShowUpload] = useState(false)
  const [isExpanded, setIsExpanded] = useState(false)
  const [formData, setFormData] = useState({
    arquivo: null as File | null,
    nome: '',
    descricao: '',
  })
  const [deleteConfirm, setDeleteConfirm] = useState<{ isOpen: boolean; id: number | null }>({
    isOpen: false,
    id: null,
  })

  useEffect(() => {
    fetchDocumentos()
  }, [campanhaId])

  const fetchDocumentos = async () => {
    try {
      setLoading(true)
      const apiUrl = API_URL
      const response = await fetch(`${apiUrl}/campanhas/${campanhaId}/documentos`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (response.ok) {
        const data = await response.json()
        setDocumentos(data.data || [])
      } else {
        toast.error('Erro ao carregar documentos')
      }
    } catch (error) {
      console.error('Erro ao buscar documentos:', error)
      toast.error('Erro ao carregar documentos')
    } finally {
      setLoading(false)
    }
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      // Validar tamanho (máximo 10MB)
      if (file.size > 10 * 1024 * 1024) {
        toast.error('Arquivo muito grande. Tamanho máximo: 10MB')
        return
      }
      setFormData({
        ...formData,
        arquivo: file,
        nome: formData.nome || file.name,
      })
    }
  }

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!formData.arquivo) {
      toast.error('Selecione um arquivo')
      return
    }

    try {
      setUploading(true)
      const apiUrl = API_URL
      const uploadFormData = new FormData()
      uploadFormData.append('arquivo', formData.arquivo)
      if (formData.nome) {
        uploadFormData.append('nome', formData.nome)
      }
      if (formData.descricao) {
        uploadFormData.append('descricao', formData.descricao)
      }

      const response = await fetch(`${apiUrl}/campanhas/${campanhaId}/documentos`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: uploadFormData,
      })

      if (response.ok) {
        toast.success('Documento anexado com sucesso!')
        setShowUpload(false)
        setFormData({ arquivo: null, nome: '', descricao: '' })
        fetchDocumentos()
      } else {
        const error = await response.json()
        toast.error(error.message || 'Erro ao anexar documento')
      }
    } catch (error) {
      console.error('Erro ao anexar documento:', error)
      toast.error('Erro ao anexar documento')
    } finally {
      setUploading(false)
    }
  }

  const handleDownload = async (documento: Documento) => {
    try {
      const apiUrl = API_URL
      const response = await fetch(
        `${apiUrl}/campanhas/${campanhaId}/documentos/${documento.id}/download`,
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      )

      if (response.ok) {
        const blob = await response.blob()
        const url = window.URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = documento.nome
        document.body.appendChild(a)
        a.click()
        window.URL.revokeObjectURL(url)
        document.body.removeChild(a)
        toast.success('Download iniciado!')
      } else {
        toast.error('Erro ao baixar documento')
      }
    } catch (error) {
      console.error('Erro ao baixar documento:', error)
      toast.error('Erro ao baixar documento')
    }
  }

  const handleDelete = async () => {
    if (!deleteConfirm.id) return

    try {
      const apiUrl = API_URL
      const response = await fetch(
        `${apiUrl}/campanhas/${campanhaId}/documentos/${deleteConfirm.id}`,
        {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        }
      )

      if (response.ok) {
        toast.success('Documento excluído com sucesso!')
        fetchDocumentos()
      } else {
        toast.error('Erro ao excluir documento')
      }
    } catch (error) {
      console.error('Erro ao excluir documento:', error)
      toast.error('Erro ao excluir documento')
    } finally {
      setDeleteConfirm({ isOpen: false, id: null })
    }
  }

  const formatFileSize = (bytes?: number) => {
    if (!bytes) return 'N/A'
    if (bytes < 1024) return bytes + ' B'
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(2) + ' KB'
    return (bytes / (1024 * 1024)).toFixed(2) + ' MB'
  }

  const getFileIcon = (tipo?: string) => {
    if (!tipo) return File
    if (tipo.includes('pdf')) return FileText
    if (tipo.includes('image')) return Image
    if (tipo.includes('excel') || tipo.includes('spreadsheet') || tipo.includes('xls')) return FileSpreadsheet
    if (tipo.includes('word') || tipo.includes('document')) return FileType
    return File
  }

  const getFileIconColor = (tipo?: string) => {
    if (!tipo) return 'text-purple-600 bg-purple-50'
    if (tipo.includes('pdf')) return 'text-red-600 bg-red-50'
    if (tipo.includes('image')) return 'text-green-600 bg-green-50'
    if (tipo.includes('excel') || tipo.includes('spreadsheet') || tipo.includes('xls')) return 'text-emerald-600 bg-emerald-50'
    if (tipo.includes('word') || tipo.includes('document')) return 'text-blue-600 bg-blue-50'
    return 'text-purple-600 bg-purple-50'
  }

  return (
    <div className="bg-gradient-to-br from-white to-gray-50 rounded-lg border border-gray-200 shadow-sm p-3">
      <div className="flex items-center justify-between mb-2">
        <button
          onClick={() => setIsExpanded(!isExpanded)}
          className="flex items-center gap-2 flex-1 hover:opacity-80 transition-opacity"
        >
          <div className="bg-gradient-to-br from-green-500 to-emerald-600 rounded-lg p-1.5 shadow-sm">
            <Paperclip className="w-3.5 h-3.5 text-white" />
          </div>
          <div className="flex-1 text-left">
            <h3 className="text-sm font-bold text-gray-900">Documentos Anexados</h3>
            {documentos.length > 0 && (
              <p className="text-[10px] text-gray-500">{documentos.length} documento(s)</p>
            )}
          </div>
          {isExpanded ? (
            <ChevronUp className="w-4 h-4 text-gray-500" />
          ) : (
            <ChevronDown className="w-4 h-4 text-gray-500" />
          )}
        </button>
        {!readOnly && (
          <button
            onClick={(e) => {
              e.stopPropagation()
              setShowUpload(!showUpload)
            }}
            className="px-2.5 py-1 bg-gradient-to-r from-green-600 to-emerald-600 text-white rounded-lg hover:from-green-700 hover:to-emerald-700 transition-all duration-200 flex items-center gap-1 text-[10px] font-medium shadow-sm ml-2"
          >
            <Upload className="w-3 h-3" />
            Anexar
          </button>
        )}
      </div>

      {isExpanded && (
        <div>

      {/* Formulário de Upload */}
      {showUpload && !readOnly && (
        <form onSubmit={handleUpload} className="mb-2 p-2.5 bg-gradient-to-br from-green-50 to-emerald-50 rounded-lg border-2 border-green-200 shadow-inner">
          <div className="space-y-2">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Arquivo <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <input
                  type="file"
                  onChange={handleFileChange}
                  accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.xls,.xlsx"
                  className="w-full px-4 py-2.5 border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500 outline-none text-sm bg-white transition-all"
                  required
                />
                {formData.arquivo && (
                  <div className="mt-2 flex items-center gap-2 text-sm text-green-700">
                    <FileCheck className="w-4 h-4" />
                    <span className="font-medium">{formData.arquivo.name}</span>
                  </div>
                )}
              </div>
              <p className="text-xs text-gray-600 mt-1.5 flex items-center gap-1">
                <AlertCircle className="w-3 h-3" />
                Tamanho máximo: 10MB
              </p>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Nome do Documento
              </label>
              <input
                type="text"
                value={formData.nome}
                onChange={(e) => setFormData({ ...formData, nome: e.target.value })}
                placeholder="Deixe vazio para usar o nome do arquivo"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-1 focus:ring-green-500 focus:border-green-500 outline-none text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Descrição (Opcional)
              </label>
              <textarea
                value={formData.descricao}
                onChange={(e) => setFormData({ ...formData, descricao: e.target.value })}
                rows={2}
                placeholder="Descreva o documento..."
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-1 focus:ring-green-500 focus:border-green-500 outline-none text-sm resize-none"
              />
            </div>
            <div className="flex items-center gap-2">
              <button
                type="submit"
                disabled={uploading || !formData.arquivo}
                className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 text-sm"
              >
                {uploading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Enviando...
                  </>
                ) : (
                  <>
                    <Upload className="w-4 h-4" />
                    Anexar
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowUpload(false)
                  setFormData({ arquivo: null, nome: '', descricao: '' })
                }}
                className="px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-colors text-sm"
              >
                Cancelar
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Lista de Documentos */}
      {loading ? (
        <div className="flex items-center justify-center py-3">
          <Loader2 className="w-4 h-4 animate-spin text-gray-400" />
        </div>
      ) : documentos.length === 0 ? (
        <div className="text-center py-4 bg-gradient-to-br from-gray-50 to-gray-100 rounded-lg border-2 border-dashed border-gray-300">
          <div className="bg-gray-200 rounded-full p-2 w-10 h-10 mx-auto mb-1.5 flex items-center justify-center">
            <FileText className="w-5 h-5 text-gray-400" />
          </div>
          <p className="text-[10px] font-medium text-gray-600">Nenhum documento anexado</p>
        </div>
      ) : (
        <div className="space-y-1.5">
          {documentos.map((documento) => {
            const FileIcon = getFileIcon(documento.tipo)
            const iconColor = getFileIconColor(documento.tipo)
            return (
              <div
                key={documento.id}
                className="group flex items-center justify-between p-2 bg-white rounded-lg border border-gray-200 hover:border-green-300 hover:shadow-sm transition-all duration-200"
              >
                <div className="flex items-center gap-2 flex-1 min-w-0">
                  <div className={`${iconColor} rounded-lg p-1.5 flex-shrink-0 shadow-sm`}>
                    <FileIcon className="w-3.5 h-3.5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[11px] font-semibold text-gray-900 truncate">{documento.nome}</p>
                    <div className="flex items-center gap-1.5 text-[9px] text-gray-500 flex-wrap">
                      <span>{formatFileSize(documento.tamanho)}</span>
                      {documento.anexado_por && (
                        <>
                          <span>•</span>
                          <span>{documento.anexado_por.name}</span>
                        </>
                      )}
                      <span>•</span>
                      <span>{formatDate(documento.created_at, 'dd/MM/yyyy')}</span>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-0.5 flex-shrink-0 ml-1.5">
                  <button
                    onClick={() => handleDownload(documento)}
                    className="p-1 text-blue-600 hover:bg-blue-50 rounded transition-all duration-200"
                    title="Baixar"
                  >
                    <Download className="w-3 h-3" />
                  </button>
                  {!readOnly && (
                    <button
                      onClick={() => setDeleteConfirm({ isOpen: true, id: documento.id })}
                      className="p-1 text-red-600 hover:bg-red-50 rounded transition-all duration-200"
                      title="Excluir"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}
        </div>
      )}

      {/* Confirmação de Exclusão */}
      {deleteConfirm.isOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-lg max-w-md w-full p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="bg-red-100 rounded-full p-2">
                <AlertCircle className="w-5 h-5 text-red-600" />
              </div>
              <h3 className="text-lg font-semibold text-gray-900">Confirmar Exclusão</h3>
            </div>
            <p className="text-sm text-gray-600 mb-6">
              Tem certeza que deseja excluir este documento? Esta ação não pode ser desfeita.
            </p>
            <div className="flex items-center justify-end gap-3">
              <button
                onClick={() => setDeleteConfirm({ isOpen: false, id: null })}
                className="px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-colors text-sm"
              >
                Cancelar
              </button>
              <button
                onClick={handleDelete}
                className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors text-sm"
              >
                Excluir
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

