'use client'

import { useState, useEffect } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { toast } from '@/components/ui/Toast'
import { X, Save, Loader } from 'lucide-react'
import { API_URL } from '@/config/api'
import Select from '@/components/ui/Select'

interface CampanhaModalProps {
  campanha?: any
  onClose: () => void
  onSuccess: () => void
}

export default function CampanhaModal({ campanha, onClose, onSuccess }: CampanhaModalProps) {
  const { token, user } = useAuth()
  const [loading, setLoading] = useState(false)
  const [especialidades, setEspecialidades] = useState<any[]>([])
  const [formData, setFormData] = useState({
    nome: '',
    tipo: 'consultas' as 'consultas' | 'cirurgias',
    descricao: '',
    especialidade: '',
    data_inicio: '',
    data_fim: '',
    meta_consultas: '',
    cobra: false,
    status: 'planejada' as 'planejada' | 'em_andamento' | 'concluida' | 'cancelada',
  })

  useEffect(() => {
    fetchEspecialidades()
    if (campanha) {
      // Formatar datas para o formato YYYY-MM-DD (necessário para input type="date")
      const formatDate = (date: any): string => {
        if (!date) return ''
        // Se já está no formato YYYY-MM-DD, retornar diretamente
        if (typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date)) {
          return date
        }
        // Se é uma string ISO (com hora), extrair apenas a data
        if (typeof date === 'string' && date.includes('T')) {
          return date.split('T')[0]
        }
        // Se é um objeto Date, formatar
        if (date instanceof Date) {
          return date.toISOString().split('T')[0]
        }
        // Tentar criar Date e formatar
        try {
          const d = new Date(date)
          if (!isNaN(d.getTime())) {
            return d.toISOString().split('T')[0]
          }
        } catch (e) {
          console.error('Erro ao formatar data:', e)
        }
        return ''
      }

      setFormData({
        nome: campanha.nome || '',
        tipo: campanha.tipo || 'consultas',
        descricao: campanha.descricao || '',
        especialidade: campanha.especialidade || '',
        data_inicio: formatDate(campanha.data_inicio),
        data_fim: formatDate(campanha.data_fim),
        meta_consultas: campanha.meta_consultas?.toString() || '',
        cobra: campanha.cobra || false,
        status: campanha.status || 'planejada',
      })
    }
  }, [campanha])

  const fetchEspecialidades = async () => {
    try {
      const apiUrl = API_URL
      
      // Se o usuário tem hospital_id, passar como parâmetro para filtrar apenas especialidades com médicos
      let url = `${apiUrl}/especialidades`
      if (user && user.hospital_id) {
        url += `?hospital_id=${user.hospital_id}`
      }
      
      const response = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (response.ok) {
        const data = await response.json()
        const especialidadesList = Array.isArray(data) ? data : (data.data || [])
        setEspecialidades(especialidadesList.filter((e: any) => e.ativo !== false && e.ativa !== false))
      }
    } catch (error) {
      console.error('Erro ao buscar especialidades:', error)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!formData.nome || !formData.data_inicio || !formData.data_fim) {
      toast.error('Preencha todos os campos obrigatórios')
      return
    }

    try {
      setLoading(true)
      const apiUrl = API_URL
      const url = campanha
        ? `${apiUrl}/campanhas/${campanha.id}`
        : `${apiUrl}/campanhas`
      
      const method = campanha ? 'PUT' : 'POST'
      
      const payload: any = {
        nome: formData.nome,
        tipo: formData.tipo,
        descricao: formData.descricao,
        data_inicio: formData.data_inicio,
        data_fim: formData.data_fim,
        cobra: formData.cobra,
      }

      if (formData.especialidade) {
        payload.especialidade = formData.especialidade
      }

      if (formData.meta_consultas) {
        payload.meta_consultas = parseInt(formData.meta_consultas)
      }

      if (campanha) {
        payload.status = formData.status
      }

      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      })

      if (response.ok) {
        toast.success(campanha ? 'Campanha atualizada com sucesso!' : 'Campanha criada com sucesso!')
        onSuccess()
      } else {
        const error = await response.json()
        toast.error(error.message || 'Erro ao salvar campanha')
      }
    } catch (error) {
      console.error('Erro ao salvar campanha:', error)
      toast.error('Erro ao salvar campanha')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/70 backdrop-blur-sm">
      <div className="bg-white rounded-lg shadow-lg max-w-2xl w-full max-h-[90vh] overflow-y-auto border-t-4 border-green-600">
        <div className="border-b border-gray-200 px-6 py-4 flex justify-between items-center sticky top-0 bg-white z-10">
          <h2 className="text-lg font-semibold text-gray-900">
            {campanha ? 'Editar Campanha' : 'Nova Campanha'}
          </h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition-colors p-1"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Nome da Campanha <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={formData.nome}
              onChange={(e) => setFormData({ ...formData, nome: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-1 focus:ring-green-500 focus:border-green-500 outline-none text-sm"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Tipo de Campanha <span className="text-red-500">*</span>
            </label>
            <Select
              value={formData.tipo}
              onChange={(e) => setFormData({ ...formData, tipo: e.target.value as 'consultas' | 'cirurgias' })}
              required
            >
              <option value="consultas">Campanha de Consultas</option>
              <option value="cirurgias">Campanha de Cirurgias para Casos Específicos</option>
            </Select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Descrição
            </label>
            <textarea
              value={formData.descricao}
              onChange={(e) => setFormData({ ...formData, descricao: e.target.value })}
              rows={3}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-1 focus:ring-green-500 focus:border-green-500 outline-none text-sm"
              placeholder="Descreva o objetivo da campanha..."
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Especialidade (Opcional)
              </label>
              <Select
                value={formData.especialidade}
                onChange={(e) => setFormData({ ...formData, especialidade: e.target.value })}
              >
                <option value="">Todas as especialidades</option>
                {especialidades.map((esp) => (
                  <option key={esp.id || esp.nome} value={esp.nome}>
                    {esp.nome}
                  </option>
                ))}
              </Select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Meta de Consultas (Opcional)
              </label>
              <input
                type="number"
                value={formData.meta_consultas}
                onChange={(e) => setFormData({ ...formData, meta_consultas: e.target.value })}
                min="1"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-1 focus:ring-green-500 focus:border-green-500 outline-none text-sm"
                placeholder="Ex: 100"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Data de Início <span className="text-red-500">*</span>
              </label>
              <input
                type="date"
                value={formData.data_inicio}
                onChange={(e) => setFormData({ ...formData, data_inicio: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-1 focus:ring-green-500 focus:border-green-500 outline-none text-sm"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Data de Fim <span className="text-red-500">*</span>
              </label>
              <input
                type="date"
                value={formData.data_fim}
                onChange={(e) => setFormData({ ...formData, data_fim: e.target.value })}
                min={formData.data_inicio}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-1 focus:ring-green-500 focus:border-green-500 outline-none text-sm"
                required
              />
            </div>
          </div>

          <div>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={formData.cobra}
                onChange={(e) => setFormData({ ...formData, cobra: e.target.checked })}
                className="w-4 h-4 text-green-600 border-gray-300 rounded focus:ring-green-500"
              />
              <span className="text-sm font-medium text-gray-700">
                Campanha cobra pagamento
              </span>
            </label>
            <p className="text-xs text-gray-500 mt-1 ml-6">
              Se marcado, as consultas desta campanha requererão pagamento (RUPE)
            </p>
          </div>

          {campanha && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Status
              </label>
              <Select
                value={formData.status}
                onChange={(e) => setFormData({ ...formData, status: e.target.value as any })}
              >
                <option value="planejada">Planejada</option>
                <option value="em_andamento">Em Andamento</option>
                <option value="concluida">Concluída</option>
                <option value="cancelada">Cancelada</option>
              </Select>
            </div>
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
              className="px-4 py-2 text-sm bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors flex items-center gap-2 disabled:opacity-50"
            >
              {loading ? (
                <>
                  <Loader className="w-4 h-4 animate-spin" />
                  Salvando...
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  Salvar
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

