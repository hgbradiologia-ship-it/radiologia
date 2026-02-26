'use client'

import { useEffect, useState } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { useRouter } from 'next/navigation'
import { getApiUrl } from '@/utils/getApiUrl'
import { Loader2, Plus, Trash2, RefreshCw, ListChecks } from 'lucide-react'
import { toast } from '@/components/ui/Toast'

interface WorklistEntry {
  id: number
  patient_id: string
  patient_name: string
  birth_date: string
  sex: string
  accession_number: string
  procedure_description: string
  modality: string
  scheduled_station_ae: string
  scheduled_date: string
  scheduled_time: string
  referring_physician: string | null
  status: string
  created_at: string
}

const STATUS_OPTIONS = [
  { value: 'SCHEDULED', label: 'Agendado', color: 'text-blue-600' },
  { value: 'IN_PROGRESS', label: 'Em progresso', color: 'text-amber-600' },
  { value: 'DONE', label: 'Concluído', color: 'text-green-600' },
  { value: 'CANCELED', label: 'Cancelado', color: 'text-gray-500' },
]

export default function MwlPage() {
  const { user, token, loading: authLoading } = useAuth()
  const router = useRouter()
  const [items, setItems] = useState<WorklistEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState({
    patient_id: '',
    patient_name: '',
    birth_date: '',
    sex: 'O',
    accession_number: '',
    procedure_description: '',
    modality: 'DX',
    scheduled_station_ae: 'ORTHANC',
    scheduled_date: '',
    scheduled_time: '08:00',
    referring_physician: '',
  })

  useEffect(() => {
    if (!authLoading && !user) router.push('/gestao/login')
  }, [user, authLoading, router])

  const fetchItems = async () => {
    if (!token) return
    setLoading(true)
    try {
      const res = await fetch(`${getApiUrl()}/mwl?per_page=100`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (!res.ok) throw new Error('Erro ao carregar')
      const data = await res.json()
      setItems(data.data ?? [])
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Erro ao carregar worklist')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (user && token) fetchItems()
  }, [user, token])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!token) return
    setSaving(true)
    try {
      const time = form.scheduled_time.includes(':') ? form.scheduled_time : `${form.scheduled_time}:00`
      const res = await fetch(`${getApiUrl()}/mwl`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          ...form,
          scheduled_time: time.length === 5 ? `${time}:00` : time,
        }),
      })
      if (!res.ok) {
        const err = await res.json()
        throw new Error(err.message || 'Erro ao criar')
      }
      toast.success('Entrada adicionada à worklist')
      setShowForm(false)
      setForm({
        patient_id: '',
        patient_name: '',
        birth_date: '',
        sex: 'O',
        accession_number: '',
        procedure_description: '',
        modality: 'DX',
        scheduled_station_ae: 'ORTHANC',
        scheduled_date: '',
        scheduled_time: '08:00',
        referring_physician: '',
      })
      fetchItems()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Erro ao salvar')
    } finally {
      setSaving(false)
    }
  }

  const handleStatus = async (id: number, status: string) => {
    if (!token) return
    try {
      const res = await fetch(`${getApiUrl()}/mwl/${id}/status`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status }),
      })
      if (!res.ok) throw new Error('Erro ao atualizar')
      toast.success('Estado atualizado')
      fetchItems()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Erro')
    }
  }

  const handleDelete = async (id: number) => {
    if (!token || !window.confirm('Remover esta entrada da worklist?')) return
    try {
      const res = await fetch(`${getApiUrl()}/mwl/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      })
      if (!res.ok) throw new Error('Erro ao remover')
      toast.success('Entrada removida')
      fetchItems()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Erro')
    }
  }

  const formatDate = (d: string) => new Date(d).toLocaleDateString('pt-AO')
  const getStatusLabel = (s: string) => STATUS_OPTIONS.find((o) => o.value === s)?.label ?? s

  if (authLoading) {
    return (
      <div className="flex justify-center min-h-screen">
        <Loader2 className="w-8 h-8 animate-spin text-green-600" />
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="w-full mx-auto px-2 sm:px-4 lg:px-6 py-8">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
          <h1 className="text-2xl font-semibold text-gray-900 flex items-center gap-2">
            <ListChecks className="w-7 h-7 text-green-600" />
            Worklist (MWL)
          </h1>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setShowForm(!showForm)}
              className="inline-flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-md text-sm font-medium hover:bg-green-700"
            >
              <Plus className="w-4 h-4" />
              Nova entrada
            </button>
            <button
              type="button"
              onClick={fetchItems}
              disabled={loading}
              className="inline-flex items-center gap-2 px-4 py-2 border border-gray-200 text-gray-700 rounded-md text-sm font-medium hover:bg-gray-50 disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              Atualizar
            </button>
          </div>
        </div>

        {showForm && (
          <div className="bg-white rounded-lg border border-gray-200 p-4 mb-6 shadow-sm">
            <h3 className="text-sm font-semibold text-gray-800 mb-3">Adicionar à worklist</h3>
            <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs text-gray-500 mb-1">Patient ID *</label>
                <input
                  type="text"
                  required
                  value={form.patient_id}
                  onChange={(e) => setForm((f) => ({ ...f, patient_id: e.target.value }))}
                  className="w-full border border-gray-200 rounded-md px-3 py-2 text-sm"
                  placeholder="Ex: PA00001"
                />
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">Nome do paciente *</label>
                <input
                  type="text"
                  required
                  value={form.patient_name}
                  onChange={(e) => setForm((f) => ({ ...f, patient_name: e.target.value }))}
                  className="w-full border border-gray-200 rounded-md px-3 py-2 text-sm"
                  placeholder="APELIDO^Nome"
                />
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">Data nascimento *</label>
                <input
                  type="date"
                  required
                  value={form.birth_date}
                  onChange={(e) => setForm((f) => ({ ...f, birth_date: e.target.value }))}
                  className="w-full border border-gray-200 rounded-md px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">Sexo</label>
                <select
                  value={form.sex}
                  onChange={(e) => setForm((f) => ({ ...f, sex: e.target.value }))}
                  className="w-full border border-gray-200 rounded-md px-3 py-2 text-sm"
                >
                  <option value="M">M</option>
                  <option value="F">F</option>
                  <option value="O">O</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">Accession Number *</label>
                <input
                  type="text"
                  required
                  value={form.accession_number}
                  onChange={(e) => setForm((f) => ({ ...f, accession_number: e.target.value }))}
                  className="w-full border border-gray-200 rounded-md px-3 py-2 text-sm"
                  placeholder="Ex: ACC001"
                />
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">Procedimento *</label>
                <input
                  type="text"
                  required
                  value={form.procedure_description}
                  onChange={(e) => setForm((f) => ({ ...f, procedure_description: e.target.value }))}
                  className="w-full border border-gray-200 rounded-md px-3 py-2 text-sm"
                  placeholder="Ex: Tórax PA"
                />
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">Modalidade</label>
                <select
                  value={form.modality}
                  onChange={(e) => setForm((f) => ({ ...f, modality: e.target.value }))}
                  className="w-full border border-gray-200 rounded-md px-3 py-2 text-sm"
                >
                  <option value="DX">DX</option>
                  <option value="CR">CR</option>
                  <option value="CT">CT</option>
                  <option value="MR">MR</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">AE Title</label>
                <input
                  type="text"
                  value={form.scheduled_station_ae}
                  onChange={(e) => setForm((f) => ({ ...f, scheduled_station_ae: e.target.value }))}
                  className="w-full border border-gray-200 rounded-md px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">Data agendamento *</label>
                <input
                  type="date"
                  required
                  value={form.scheduled_date}
                  onChange={(e) => setForm((f) => ({ ...f, scheduled_date: e.target.value }))}
                  className="w-full border border-gray-200 rounded-md px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">Hora *</label>
                <input
                  type="time"
                  required
                  value={form.scheduled_time}
                  onChange={(e) => setForm((f) => ({ ...f, scheduled_time: e.target.value }))}
                  className="w-full border border-gray-200 rounded-md px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">Médico solicitante</label>
                <input
                  type="text"
                  value={form.referring_physician}
                  onChange={(e) => setForm((f) => ({ ...f, referring_physician: e.target.value }))}
                  className="w-full border border-gray-200 rounded-md px-3 py-2 text-sm"
                />
              </div>
              <div className="sm:col-span-2 flex items-end gap-2">
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 bg-green-600 text-white rounded-md text-sm font-medium hover:bg-green-700 disabled:opacity-50"
                >
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Adicionar'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="px-4 py-2 border border-gray-200 text-gray-700 rounded-md text-sm font-medium hover:bg-gray-50"
                >
                  Cancelar
                </button>
              </div>
            </form>
          </div>
        )}

        <div className="bg-white rounded-lg border border-gray-200 overflow-hidden shadow-sm">
          <p className="px-4 py-2 text-xs text-gray-500 border-b bg-gray-50">
            O equipamento DICOM (raio-X) consulta esta worklist na porta 104. Adicione entradas com status <strong>Agendado</strong> para que apareçam no equipamento.
          </p>
          {loading ? (
            <div className="flex justify-center py-16">
              <Loader2 className="w-8 h-8 animate-spin text-green-600" />
            </div>
          ) : items.length === 0 ? (
            <div className="py-16 text-center text-gray-500">
              <ListChecks className="w-12 h-12 mx-auto mb-2 opacity-50" />
              <p>Nenhuma entrada na worklist.</p>
              <p className="text-sm mt-1">Clique em &quot;Nova entrada&quot; para adicionar.</p>
            </div>
          ) : (
            <div className="overflow-x-auto max-h-[70vh] overflow-y-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50 sticky top-0">
                  <tr>
                    <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Paciente</th>
                    <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Procedimento</th>
                    <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Modal.</th>
                    <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Data/Hora</th>
                    <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Estado</th>
                    <th className="px-4 py-2 text-right text-xs font-medium text-gray-500 uppercase">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {items.map((r) => (
                    <tr key={r.id} className="hover:bg-gray-50">
                      <td className="px-4 py-3 text-sm">
                        <div className="font-medium text-gray-900">{r.patient_name}</div>
                        <div className="text-gray-500">{r.patient_id}</div>
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-700">{r.procedure_description}</td>
                      <td className="px-4 py-3 text-sm text-gray-700">{r.modality}</td>
                      <td className="px-4 py-3 text-sm text-gray-700">
                        {formatDate(r.scheduled_date)} {r.scheduled_time?.slice(0, 5)}
                      </td>
                      <td className="px-4 py-3">
                        <select
                          value={r.status}
                          onChange={(e) => handleStatus(r.id, e.target.value)}
                          className={`text-sm border border-gray-200 rounded px-2 py-1 ${
                            STATUS_OPTIONS.find((o) => o.value === r.status)?.color ?? ''
                          }`}
                        >
                          {STATUS_OPTIONS.map((o) => (
                            <option key={o.value} value={o.value}>
                              {o.label}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => handleDelete(r.id)}
                          className="p-2 text-red-600 hover:bg-red-50 rounded-md"
                          title="Remover"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
