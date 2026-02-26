'use client'

import { useState, useEffect } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { API_URL } from '@/config/api'
import { toast } from '@/components/ui/Toast'
import { X, Save, Loader, Globe } from 'lucide-react'

interface CampanhaPublicacaoModalProps {
  campanha: any
  onClose: () => void
  onSuccess: () => void
}

export default function CampanhaPublicacaoModal({ campanha, onClose, onSuccess }: CampanhaPublicacaoModalProps) {
  const { token } = useAuth()
  const [loading, setLoading] = useState(false)
  const [formData, setFormData] = useState({
    publicado_no_portal: false,
    ordem_slide: '',
    imagem_slide: null as File | null,
    texto_botao: '',
    link_botao: '',
  })
  const [previewImagem, setPreviewImagem] = useState<string | null>(null)

  useEffect(() => {
    if (campanha) {
      setFormData({
        publicado_no_portal: campanha.publicado_no_portal || false,
        ordem_slide: campanha.ordem_slide?.toString() || '',
        imagem_slide: null,
        texto_botao: campanha.texto_botao || '',
        link_botao: campanha.link_botao || '',
      })
      if (campanha.imagem_slide) {
        const apiUrl = API_URL
        setPreviewImagem(`${apiUrl.replace('/api', '')}/storage/${campanha.imagem_slide}`)
      }
    }
  }, [campanha])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    try {
      setLoading(true)
      const apiUrl = API_URL
      
      const formDataToSend = new FormData()
      formDataToSend.append('_method', 'PUT') // Laravel precisa disso para PUT com FormData
      formDataToSend.append('publicado_no_portal', formData.publicado_no_portal ? '1' : '0')
      if (formData.ordem_slide) formDataToSend.append('ordem_slide', formData.ordem_slide)
      
      // Sempre enviar a imagem se houver um arquivo selecionado
      if (formData.imagem_slide instanceof File) {
        formDataToSend.append('imagem_slide', formData.imagem_slide, formData.imagem_slide.name)
        console.log('Enviando imagem:', formData.imagem_slide.name, formData.imagem_slide.size, 'bytes')
      }
      
      if (formData.texto_botao) formDataToSend.append('texto_botao', formData.texto_botao)
      if (formData.link_botao) formDataToSend.append('link_botao', formData.link_botao)

      console.log('Enviando FormData:', {
        publicado_no_portal: formData.publicado_no_portal,
        ordem_slide: formData.ordem_slide,
        tem_imagem: formData.imagem_slide instanceof File,
        texto_botao: formData.texto_botao,
        link_botao: formData.link_botao,
      })

      const response = await fetch(`${apiUrl}/campanhas/${campanha.id}`, {
        method: 'POST', // Usar POST quando usar _method=PUT no FormData
        headers: {
          Authorization: `Bearer ${token}`,
          'Accept': 'application/json',
          // NÃO definir Content-Type quando usar FormData - o navegador define automaticamente com boundary
        },
        body: formDataToSend,
      })

      if (response.ok) {
        const contentType = response.headers.get('content-type')
        let responseData = null
        if (contentType && contentType.includes('application/json')) {
          try {
            responseData = await response.json()
            console.log('Resposta do servidor:', responseData)
            // Verificar se publicado_no_portal foi salvo corretamente
            if (responseData.data) {
              console.log('Campanha atualizada - publicado_no_portal:', responseData.data.publicado_no_portal)
            }
          } catch (e) {
            console.warn('Erro ao fazer parse da resposta JSON:', e)
          }
        }
        toast.success('Publicação atualizada com sucesso!')
        onSuccess()
      } else {
        // Verificar se a resposta é JSON antes de tentar fazer parse
        const contentType = response.headers.get('content-type')
        let errorMessage = 'Erro ao atualizar publicação'
        
        if (contentType && contentType.includes('application/json')) {
          try {
            const error = await response.json()
            console.error('Erro do servidor:', error)
            errorMessage = error.message || error.errors || errorMessage
          } catch (parseError) {
            console.error('Erro ao fazer parse do JSON de erro:', parseError)
            // Tentar ler como texto
            const textError = await response.text()
            console.error('Resposta de erro (texto):', textError)
            errorMessage = `Erro ${response.status}: ${response.statusText}`
          }
        } else {
          // Resposta não é JSON, tentar ler como texto
          try {
            const textError = await response.text()
            console.error('Resposta de erro (texto):', textError)
            errorMessage = `Erro ${response.status}: ${response.statusText}`
          } catch (textError) {
            console.error('Erro ao ler resposta:', textError)
            errorMessage = `Erro ${response.status}: ${response.statusText}`
          }
        }
        
        toast.error(errorMessage)
      }
    } catch (error) {
      console.error('Erro ao salvar publicação:', error)
      if (error instanceof Error) {
        toast.error(`Erro ao salvar publicação: ${error.message}`)
      } else {
        toast.error('Erro ao salvar publicação')
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/70 backdrop-blur-sm">
      <div className="bg-white rounded-lg shadow-lg max-w-2xl w-full max-h-[90vh] overflow-y-auto border-t-4 border-blue-600">
        <div className="border-b border-gray-200 px-6 py-4 flex justify-between items-center sticky top-0 bg-white z-10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
              <Globe className="w-5 h-5 text-blue-600" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-gray-900">
                Publicação no Portal
              </h2>
              <p className="text-sm text-gray-500">{campanha?.nome}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition-colors p-1"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="flex items-center gap-2 p-4 bg-blue-50 border border-blue-200 rounded-lg">
            <input
              type="checkbox"
              id="publicado_no_portal"
              checked={formData.publicado_no_portal}
              onChange={(e) => setFormData({ ...formData, publicado_no_portal: e.target.checked })}
              className="w-5 h-5 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
            />
            <label htmlFor="publicado_no_portal" className="text-sm font-medium text-gray-700 cursor-pointer">
              Publicar esta campanha no portal (aparecerá nos slides e na seção de campanhas)
            </label>
          </div>

          {formData.publicado_no_portal && (
            <>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Ordem no Slide
                </label>
                <input
                  type="number"
                  value={formData.ordem_slide}
                  onChange={(e) => setFormData({ ...formData, ordem_slide: e.target.value })}
                  min="0"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-1 focus:ring-blue-500 focus:border-blue-500 outline-none text-sm"
                  placeholder="0 (menor número aparece primeiro)"
                />
                <p className="text-xs text-gray-500 mt-1">Campanhas com menor número aparecem primeiro nos slides</p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Imagem do Slide
                </label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    const file = e.target.files?.[0]
                    if (file) {
                      setFormData({ ...formData, imagem_slide: file })
                      const reader = new FileReader()
                      reader.onloadend = () => {
                        setPreviewImagem(reader.result as string)
                      }
                      reader.readAsDataURL(file)
                    }
                  }}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-1 focus:ring-blue-500 focus:border-blue-500 outline-none text-sm"
                />
                {previewImagem && (
                  <div className="mt-2">
                    <img
                      src={previewImagem}
                      alt="Preview"
                      className="max-w-full h-48 object-cover rounded-lg border border-gray-300"
                    />
                  </div>
                )}
                <p className="text-xs text-gray-500 mt-1">Recomendado: imagem com proporção 16:9 ou similar</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Texto do Botão
                  </label>
                  <input
                    type="text"
                    value={formData.texto_botao}
                    onChange={(e) => setFormData({ ...formData, texto_botao: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-1 focus:ring-blue-500 focus:border-blue-500 outline-none text-sm"
                    placeholder="Ex: Agendar Agora"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Link do Botão
                  </label>
                  <input
                    type="text"
                    value={formData.link_botao}
                    onChange={(e) => setFormData({ ...formData, link_botao: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-1 focus:ring-blue-500 focus:border-blue-500 outline-none text-sm"
                    placeholder="Ex: #agendar ou /campanhas"
                  />
                </div>
              </div>

              <div className="p-4 bg-amber-50 border border-amber-200 rounded-lg">
                <p className="text-xs text-amber-800">
                  <strong>Dica:</strong> A campanha aparecerá nos slides do hero do portal e também na seção de campanhas. 
                  Certifique-se de que a imagem está otimizada e o texto do botão é claro e chamativo.
                </p>
              </div>
            </>
          )}

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-gray-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors flex items-center gap-2 disabled:opacity-50"
            >
              {loading ? (
                <>
                  <Loader className="w-4 h-4 animate-spin" />
                  Salvando...
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  Salvar Publicação
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

