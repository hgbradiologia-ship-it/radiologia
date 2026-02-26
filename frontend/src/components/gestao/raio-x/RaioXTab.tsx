'use client'

import React, { useState, useEffect, useCallback, useMemo } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { getApiUrl, getBackendBaseUrl } from '@/config/api'
import { toast } from '@/components/ui/Toast'
import { RaioXTabContent, type RaioXImagem } from './RaioXTabContent'
import QRCode from 'qrcode'

const MODALIDADES_OCULTAS = ['SR']

function getPatientDisplayName(img: RaioXImagem): string {
  if (img.paciente?.nome) return img.paciente.nome
  const meta = img.metadata as Record<string, unknown> | null | undefined
  if (!meta) return '—'
  const name = meta.PatientName ?? meta.patientName
  const s = typeof name === 'string' ? name.trim() : ''
  return s || '—'
}

function getPatientIdDisplay(img: RaioXImagem): string {
  if (img.paciente) {
    const p = img.paciente as { id?: number; nif?: string }
    const parts: string[] = []
    if (p.id != null) parts.push(`ID ${p.id}`)
    if (p.nif) parts.push(`NIF ${p.nif}`)
    return parts.length ? parts.join(' · ') : '—'
  }
  const meta = img.metadata as Record<string, unknown> | null | undefined
  const pid = meta?.PatientID ?? (meta as Record<string, unknown> | undefined)?.patientID
  if (typeof pid === 'string' && pid.trim()) return `Nº Paciente: ${pid.trim()}`
  return '—'
}

export default function RaioXTab() {
  const { token } = useAuth()
  const [imagens, setImagens] = useState<RaioXImagem[]>([])
  const [loading, setLoading] = useState(true)
  const [perPage, setPerPage] = useState(40)
  const lastSyncEventIdRef = React.useRef(0)
  const [pagination, setPagination] = useState({
    current_page: 1,
    last_page: 1,
    per_page: 40,
    total: 0,
  })
  const [filters, setFilters] = useState({
    processado: '',
    paciente_id: '',
    paciente_nome: '',
    data_inicio: '',
    data_fim: '',
  })
  const [previewId, setPreviewId] = useState<number | null>(null)
  const [previewBlobUrl, setPreviewBlobUrl] = useState<string | null>(null)
  const [previewError, setPreviewError] = useState<string | null>(null)
  const [loadingPreview, setLoadingPreview] = useState(false)
  const [previewZoom, setPreviewZoom] = useState(1)
  const [previewRotation, setPreviewRotation] = useState(0)
  const [previewFullscreen, setPreviewFullscreen] = useState(false)
  const [previewInvert, setPreviewInvert] = useState(false)
  const [previewFitScreen, setPreviewFitScreen] = useState(true)
  const [previewPan, setPreviewPan] = useState({ x: 0, y: 0 })
  const [previewIsDragging, setPreviewIsDragging] = useState(false)
  const dragStartRef = React.useRef<{ clientX: number; clientY: number; panX: number; panY: number } | null>(null)
  const didDragRef = React.useRef(false)
  const [qrModalData, setQrModalData] = useState<{ img: RaioXImagem; dataUrl: string; url: string } | null>(null)
  const [qrGeneratingId, setQrGeneratingId] = useState<number | null>(null)
  const [processandoId, setProcessandoId] = useState<number | null>(null)
  const [apagandoId, setApagandoId] = useState<number | null>(null)
  const [syncInstanceId, setSyncInstanceId] = useState('')
  const [syncing, setSyncing] = useState(false)
  const [syncingTodos, setSyncingTodos] = useState(false)
  const [apagandoTodos, setApagandoTodos] = useState(false)
  const [collapsedPatients, setCollapsedPatients] = useState<Set<string>>(new Set())
  const didInitCollapseRef = React.useRef(false)

  const apiUrl = getApiUrl()

  const groupedByPatient = useMemo(() => {
    const imagensFiltradas = imagens.filter((img) => {
      const mod = (img.modality ?? '').trim().toUpperCase()
      return !MODALIDADES_OCULTAS.includes(mod)
    })
    const patientMap = new Map<string, RaioXImagem[]>()
    for (const img of imagensFiltradas) {
      const meta = img.metadata as Record<string, unknown> | null | undefined
      const patientId = img.paciente?.id
      const patientKey =
        patientId != null
          ? `p_${patientId}`
          : (typeof meta?.PatientID === 'string' && meta.PatientID.trim()
              ? `ext_${String(meta.PatientID).trim()}`
              : typeof meta?.PatientName === 'string' && (meta.PatientName as string).trim()
                ? `ext_${String(meta.PatientName).trim()}`
                : '_no_patient')
      if (!patientMap.has(patientKey)) patientMap.set(patientKey, [])
      patientMap.get(patientKey)!.push(img)
    }
    const result: { patientKey: string; patientName: string; patientIdDisplay: string; imagens: RaioXImagem[] }[] = []
    for (const [patientKey, list] of patientMap.entries()) {
      const first = list[0]
      const patientName = first ? getPatientDisplayName(first) : '—'
      const patientIdDisplay = first ? getPatientIdDisplay(first) : '—'
      list.sort((a, b) => {
        const dateA = a.data_exame ?? a.created_at ?? ''
        const dateB = b.data_exame ?? b.created_at ?? ''
        return String(dateB).localeCompare(String(dateA))
      })
      result.push({ patientKey, patientName, patientIdDisplay, imagens: list })
    }
    result.sort((a, b) => a.patientName.toLowerCase().localeCompare(b.patientName.toLowerCase()))
    return result
  }, [imagens])

  // Por padrão, começar com todos os pacientes colapsados.
  // Depois da inicialização, não re-expandir/re-colapsar automaticamente o que o utilizador já mexeu:
  // - novos pacientes que apareçam (novo fetch/filtros) entram colapsados
  useEffect(() => {
    if (groupedByPatient.length === 0) return
    setCollapsedPatients((prev) => {
      const next = new Set(prev)

      if (!didInitCollapseRef.current) {
        // Primeira carga: colapsar todos os grupos
        for (const g of groupedByPatient) next.add(g.patientKey)
        didInitCollapseRef.current = true
        return next
      }

      // Atualizações seguintes: colapsar apenas grupos novos
      for (const g of groupedByPatient) {
        if (!prev.has(g.patientKey)) {
          next.add(g.patientKey)
        }
      }
      return next
    })
  }, [groupedByPatient])

  const togglePatient = (key: string) => {
    setCollapsedPatients((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  const fetchImagens = useCallback(async (page = 1, perPageOverride?: number) => {
    if (!token) return
    setLoading(true)
    try {
      const per = perPageOverride ?? perPage
      const params = new URLSearchParams()
      params.set('per_page', String(per))
      params.set('page', String(page))
      if (filters.processado !== '') params.set('processado', filters.processado)
      if (filters.paciente_id) params.set('paciente_id', filters.paciente_id)
      if (filters.paciente_nome) params.set('paciente_nome', filters.paciente_nome)
      if (filters.data_inicio) params.set('data_inicio', filters.data_inicio)
      if (filters.data_fim) params.set('data_fim', filters.data_fim)
      const res = await fetch(`${apiUrl}/raio-x?${params}`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (!res.ok) throw new Error(res.statusText)
      const data = await res.json()
      setImagens(data.data ?? [])
      setPagination({
        current_page: data.current_page ?? 1,
        last_page: data.last_page ?? 1,
        per_page: data.per_page ?? 15,
        total: data.total ?? 0,
      })
      if (typeof data.per_page === 'number' && data.per_page > 0) {
        setPerPage(data.per_page)
      }
    } catch {
      toast.error('Erro ao carregar imagens de raio-X.')
      setImagens([])
    } finally {
      setLoading(false)
    }
  }, [token, apiUrl, perPage, filters.processado, filters.paciente_id, filters.paciente_nome, filters.data_inicio, filters.data_fim])

  useEffect(() => {
    fetchImagens(pagination.current_page)
  }, [fetchImagens])

  // Sincronização automática: verificar se surgiram novos exames e notificar (toast).
  // Implementação simples via polling (sem websockets).
  useEffect(() => {
    if (!token) return

    let cancelled = false
    let interval: number | undefined

    const fetchLatestCursor = async () => {
      try {
        const res = await fetch(`${apiUrl}/raio-x/sync-eventos?latest=1`, {
          headers: { Authorization: `Bearer ${token}` },
        })
        if (!res.ok) return
        const data = await res.json().catch(() => ({} as any))
        const id = Number(data?.event?.id ?? 0)
        if (!cancelled && id > 0) {
          lastSyncEventIdRef.current = id
        }
      } catch {
        // ignore
      }
    }

    const poll = async () => {
      const sinceId = lastSyncEventIdRef.current
      try {
        const res = await fetch(`${apiUrl}/raio-x/sync-eventos?since_id=${sinceId}`, {
          headers: { Authorization: `Bearer ${token}` },
        })
        if (!res.ok) return
        const data = await res.json().catch(() => ({} as any))
        const ev = data?.event
        const id = Number(ev?.id ?? 0)
        const criados = Number(ev?.criados ?? 0)
        const fonte = typeof ev?.fonte === 'string' ? (ev.fonte as string) : ''
        if (!cancelled && id > 0 && id !== sinceId) {
          lastSyncEventIdRef.current = id
          if (criados > 0 && fonte === 'auto') {
            toast.info(`Novos exames importados automaticamente: ${criados}.`)
            fetchImagens(1)
          }
        }
      } catch {
        // ignore
      }
    }

    // Inicializar cursor para não disparar notificações antigas no carregamento.
    fetchLatestCursor().then(() => {
      if (cancelled) return
      interval = window.setInterval(poll, 5_000) // a cada 5s (sync no servidor é a cada 20s)
    })

    return () => {
      cancelled = true
      if (interval) window.clearInterval(interval)
    }
  }, [token, apiUrl, fetchImagens])

  const openPreview = async (id: number) => {
    if (!token) return
    setPreviewId(id)
    setPreviewBlobUrl(null)
    setPreviewError(null)
    setLoadingPreview(true)
    try {
      const res = await fetch(`${apiUrl}/raio-x/${id}/preview`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (!res.ok) {
        const contentType = res.headers.get('content-type')
        let message = 'Não foi possível carregar o preview.'
        if (contentType?.includes('application/json')) {
          try {
            const data = await res.json()
            message = data.message ?? message
          } catch {
            // ignore
          }
        }
        setPreviewError(message)
        return
      }
      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      setPreviewBlobUrl(url)
    } catch {
      setPreviewError('Erro de ligação. Tente novamente.')
      toast.error('Não foi possível carregar o preview.')
    } finally {
      setLoadingPreview(false)
    }
  }

  const closePreview = useCallback(() => {
    if (previewFullscreen && document.exitFullscreen) document.exitFullscreen().catch(() => {})
    if (previewBlobUrl) URL.revokeObjectURL(previewBlobUrl)
    setPreviewId(null)
    setPreviewBlobUrl(null)
    setPreviewError(null)
    setPreviewZoom(1)
    setPreviewRotation(0)
    setPreviewFullscreen(false)
    setPreviewInvert(false)
    setPreviewFitScreen(true)
    setPreviewPan({ x: 0, y: 0 })
  }, [previewBlobUrl, previewFullscreen])

  const handlePreviewMouseDown = useCallback((e: React.MouseEvent) => {
    if (!previewBlobUrl) return
    e.preventDefault()
    didDragRef.current = false
    setPreviewIsDragging(true)
    dragStartRef.current = { clientX: e.clientX, clientY: e.clientY, panX: previewPan.x, panY: previewPan.y }
  }, [previewBlobUrl, previewPan])

  const handlePreviewMouseMove = useCallback((e: React.MouseEvent) => {
    if (!dragStartRef.current) return
    didDragRef.current = true
    const dx = e.clientX - dragStartRef.current.clientX
    const dy = e.clientY - dragStartRef.current.clientY
    setPreviewPan({ x: dragStartRef.current.panX + dx, y: dragStartRef.current.panY + dy })
  }, [])

  const handlePreviewMouseUp = useCallback(() => {
    setPreviewIsDragging(false)
    dragStartRef.current = null
  }, [])

  const handlePreviewMouseLeave = useCallback(() => {
    if (dragStartRef.current) {
      setPreviewIsDragging(false)
      dragStartRef.current = null
    }
  }, [])

  const handleShowQr = useCallback(async (img: RaioXImagem) => {
    const backendBase = getBackendBaseUrl()
    const origin = typeof window !== 'undefined' ? window.location.origin : ''
    const base =
      backendBase && /^https?:\/\//i.test(backendBase)
        ? backendBase
        : origin || backendBase
    const qrToken = token ? encodeURIComponent(token) : ''
    const previewUrl = qrToken
      ? `${base}/api/raio-x/${img.id}/preview-qr?token=${qrToken}`
      : `${base}/api/raio-x/${img.id}/preview`
    setQrGeneratingId(img.id)
    try {
      const dataUrl = await QRCode.toDataURL(previewUrl, {
        width: 360,
        margin: 1,
        color: { dark: '#0f172a', light: '#ffffff' },
      })
      setQrModalData({ img, dataUrl, url: previewUrl })
    } catch (error) {
      console.error('Erro ao gerar QR code', error)
      toast.error('Não foi possível gerar o QR code.')
    } finally {
      setQrGeneratingId(null)
    }
  }, [token])

  const closeQrModal = useCallback(() => setQrModalData(null), [])

  const togglePreviewFullscreen = useCallback(() => {
    const el = document.getElementById('raio-x-preview-modal')
    if (!el) return
    if (previewFullscreen) {
      document.exitFullscreen?.().then(() => setPreviewFullscreen(false)).catch(() => {})
    } else {
      el.requestFullscreen?.().then(() => setPreviewFullscreen(true)).catch(() => {})
    }
  }, [previewFullscreen])

  const previewImagem = useMemo(() => imagens.find((i) => i.id === previewId) ?? null, [imagens, previewId])

  useEffect(() => {
    if (previewId === null) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closePreview()
      else if (e.key === '+' || e.key === '=') setPreviewZoom((z) => Math.min(z + 0.25, 4))
      else if (e.key === '-') setPreviewZoom((z) => Math.max(z - 0.25, 0.5))
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [previewId, closePreview])

  const handleDownload = async (id: number) => {
    if (!token) return
    try {
      const res = await fetch(`${apiUrl}/raio-x/${id}/download`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (!res.ok) throw new Error('Download não disponível')
      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `raio-x-${id}.dcm`
      a.click()
      URL.revokeObjectURL(url)
      toast.success('Download iniciado.')
    } catch {
      toast.error('Erro ao descarregar ficheiro DICOM.')
    }
  }

  const handleProcessar = async (id: number) => {
    if (!token) return
    setProcessandoId(id)
    try {
      const res = await fetch(`${apiUrl}/raio-x/${id}/processar`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({}),
      })
      if (!res.ok) throw new Error(await res.text())
      const updated = await res.json()
      setImagens((prev) => prev.map((i) => (i.id === id ? { ...i, ...updated } : i)))
      toast.success('Imagem marcada como processada.')
    } catch {
      toast.error('Erro ao marcar como processada.')
    } finally {
      setProcessandoId(null)
    }
  }

  const handleApagar = async (id: number) => {
    if (!token) return
    if (!window.confirm('Apagar este registo da lista? O ficheiro DICOM será removido do Orthanc.')) return
    setApagandoId(id)
    try {
      const res = await fetch(`${apiUrl}/raio-x/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.message || res.statusText)
      }
      setImagens((prev) => prev.filter((i) => i.id !== id))
      toast.success('Registo apagado.')
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Erro ao apagar.')
    } finally {
      setApagandoId(null)
    }
  }

  const handleApagarTodos = async () => {
    if (!token) return
    if (!window.confirm('Apagar TODOS os exames da lista? Os ficheiros DICOM serão removidos do Orthanc. Esta ação não pode ser desfeita.')) return
    setApagandoTodos(true)
    try {
      const res = await fetch(`${apiUrl}/raio-x/apagar-todos`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.message || res.statusText)
      toast.success(data.message ?? 'Exames apagados.')
      setImagens([])
      fetchImagens(1)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Erro ao apagar todos.')
    } finally {
      setApagandoTodos(false)
    }
  }

  const handleSincronizarTodos = async () => {
    if (!token) {
      toast.error('Faça login para sincronizar com o Orthanc.')
      return
    }
    setSyncingTodos(true)
    try {
      const res = await fetch(`${apiUrl}/raio-x/sincronizar-todos`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ limit: 500 }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.message || res.statusText)
      toast.success(data.message ?? `${data.criados ?? 0} exame(s) importado(s).`)
      fetchImagens(1)
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Erro ao importar do Orthanc.')
    } finally {
      setSyncingTodos(false)
    }
  }

  const handleSincronizar = async (e: React.FormEvent) => {
    e.preventDefault()
    const id = syncInstanceId.trim()
    if (!id || !token) return
    setSyncing(true)
    try {
      const res = await fetch(`${apiUrl}/raio-x/sincronizar`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ orthanc_instance_id: id }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.message || res.statusText)
      toast.success('Instância registada com sucesso.')
      setSyncInstanceId('')
      fetchImagens(1)
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Erro ao sincronizar.')
    } finally {
      setSyncing(false)
    }
  }

  return (
    <RaioXTabContent
      imagens={imagens}
      loading={loading}
      perPage={perPage}
      pagination={pagination}
      filters={filters}
      groupedByPatient={groupedByPatient}
      collapsedPatients={collapsedPatients}
      previewId={previewId}
      previewBlobUrl={previewBlobUrl}
      previewError={previewError}
      loadingPreview={loadingPreview}
      previewZoom={previewZoom}
      previewRotation={previewRotation}
      previewFullscreen={previewFullscreen}
      previewInvert={previewInvert}
      previewFitScreen={previewFitScreen}
      previewPan={previewPan}
      previewIsDragging={previewIsDragging}
      previewImagem={previewImagem}
      qrModalData={qrModalData}
      qrGeneratingId={qrGeneratingId}
      processandoId={processandoId}
      apagandoId={apagandoId}
      syncInstanceId={syncInstanceId}
      syncing={syncing}
      syncingTodos={syncingTodos}
      onSetFilters={setFilters}
      onSetPerPage={(n) => {
        const next = Math.max(1, Math.min(Number(n) || 40, 50))
        setPerPage(next)
        fetchImagens(1, next)
      }}
      onSyncInstanceId={setSyncInstanceId}
      onTogglePatient={togglePatient}
      onFetchImagens={fetchImagens}
      onOpenPreview={openPreview}
      onClosePreview={closePreview}
      onHandlePreviewMouseDown={handlePreviewMouseDown}
      onHandlePreviewMouseMove={handlePreviewMouseMove}
      onHandlePreviewMouseUp={handlePreviewMouseUp}
      onHandlePreviewMouseLeave={handlePreviewMouseLeave}
      onHandleShowQr={handleShowQr}
      onCloseQrModal={closeQrModal}
      onTogglePreviewFullscreen={togglePreviewFullscreen}
      onSetPreviewZoom={setPreviewZoom}
      onSetPreviewRotation={setPreviewRotation}
      onSetPreviewPan={setPreviewPan}
      onSetPreviewInvert={setPreviewInvert}
      onSetPreviewFitScreen={setPreviewFitScreen}
      onHandleDownload={handleDownload}
      onHandleProcessar={handleProcessar}
      onHandleApagar={handleApagar}
      onHandleApagarTodos={handleApagarTodos}
      apagandoTodos={apagandoTodos}
      onHandleSincronizarTodos={handleSincronizarTodos}
      onHandleSincronizar={handleSincronizar}
      didDragRef={didDragRef}
    />
  )
}
