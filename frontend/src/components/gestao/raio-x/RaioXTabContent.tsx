'use client'

import React from 'react'
import { createPortal } from 'react-dom'

/** Botão Sincronizar sempre visível na página Raio-X (importar exames do Orthanc). */
function showSyncButton(): boolean {
  return true
}
import { formatDate } from '@/utils'
import {
  ScanLine, Eye, Download, CheckCircle, Loader2, X, RefreshCw,
  User, Image, ChevronDown, ChevronRight, Trash2, ZoomIn, ZoomOut,
  RotateCcw, RotateCw, Maximize2, Minimize2, Contrast, Printer, Copy, QrCode,
  Calendar, SlidersHorizontal
} from 'lucide-react'
import { toast } from '@/components/ui/Toast'

export interface RaioXImagem {
  id: number
  orthanc_instance_id: string
  orthanc_study_id?: string | null
  orthanc_series_id?: string | null
  study_instance_uid?: string | null
  series_instance_uid?: string | null
  modality: string | null
  descricao: string | null
  data_exame: string | null
  hora_exame: string | null
  processado: boolean
  metadata: Record<string, unknown> | null
  paciente?: { id: number; nome: string; nif: string } | null
  hospital?: { id: number; nome: string } | null
  consulta?: { id: number; data_consulta: string } | null
  preview_url?: string
  download_url?: string
  created_at: string
}

function getPatientDisplayName(img: RaioXImagem): string {
  if (img.paciente?.nome) return img.paciente.nome
  const meta = img.metadata as Record<string, unknown> | null | undefined
  if (!meta) return '—'
  const name = meta.PatientName ?? meta.patientName
  const s = typeof name === 'string' ? name.trim() : ''
  return s || '—'
}

function getHospitalDisplayName(img: RaioXImagem): string {
  const meta = img.metadata as Record<string, unknown> | null | undefined
  if (!meta || typeof meta !== 'object') return '—'
  const keys = ['InstitutionName', 'institutionName', '0008,0080', 'Institution Name']
  for (const k of keys) {
    const v = (meta as Record<string, unknown>)[k]
    if (typeof v === 'string' && v.trim()) return v.trim()
  }
  return '—'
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

export interface RaioXTabContentProps {
  imagens: RaioXImagem[]
  loading: boolean
  perPage: number
  pagination: { current_page: number; last_page: number; per_page: number; total: number }
  filters: { processado: string; paciente_id: string; paciente_nome: string; data_inicio: string; data_fim: string }
  groupedByPatient: { patientKey: string; patientName: string; patientIdDisplay: string; imagens: RaioXImagem[] }[]
  collapsedPatients: Set<string>
  previewId: number | null
  previewBlobUrl: string | null
  previewError: string | null
  loadingPreview: boolean
  previewZoom: number
  previewRotation: number
  previewFullscreen: boolean
  previewInvert: boolean
  previewFitScreen: boolean
  previewPan: { x: number; y: number }
  previewIsDragging: boolean
  previewImagem: RaioXImagem | null
  qrModalData: { img: RaioXImagem; dataUrl: string; url: string } | null
  qrGeneratingId: number | null
  processandoId: number | null
  apagandoId: number | null
  syncInstanceId: string
  syncing: boolean
  syncingTodos: boolean
  onSetFilters: React.Dispatch<React.SetStateAction<{ processado: string; paciente_id: string; paciente_nome: string; data_inicio: string; data_fim: string }>>
  onSetPerPage: (n: number) => void
  onSyncInstanceId: (v: string) => void
  onTogglePatient: (key: string) => void
  onFetchImagens: (page?: number) => void
  onOpenPreview: (id: number) => void
  onClosePreview: () => void
  onHandlePreviewMouseDown: (e: React.MouseEvent) => void
  onHandlePreviewMouseMove: (e: React.MouseEvent) => void
  onHandlePreviewMouseUp: () => void
  onHandlePreviewMouseLeave: () => void
  onHandleShowQr: (img: RaioXImagem) => void
  onCloseQrModal: () => void
  onTogglePreviewFullscreen: () => void
  onSetPreviewZoom: React.Dispatch<React.SetStateAction<number>>
  onSetPreviewRotation: React.Dispatch<React.SetStateAction<number>>
  onSetPreviewPan: React.Dispatch<React.SetStateAction<{ x: number; y: number }>>
  onSetPreviewInvert: React.Dispatch<React.SetStateAction<boolean>>
  onSetPreviewFitScreen: React.Dispatch<React.SetStateAction<boolean>>
  onHandleDownload: (id: number) => void
  onHandleProcessar: (id: number) => void
  onHandleApagar: (id: number) => void
  onHandleApagarTodos: () => void
  apagandoTodos: boolean
  onHandleSincronizarTodos: () => void
  onHandleSincronizar: (e: React.FormEvent) => void
  didDragRef: React.MutableRefObject<boolean>
}

export function RaioXTabContent(props: RaioXTabContentProps) {
  const {
    imagens,
    loading,
    perPage,
    pagination,
    filters,
    groupedByPatient,
    collapsedPatients,
    previewId,
    previewBlobUrl,
    previewError,
    loadingPreview,
    previewZoom,
    previewRotation,
    previewFullscreen,
    previewInvert,
    previewFitScreen,
    previewPan,
    previewIsDragging,
    previewImagem,
    qrModalData,
    qrGeneratingId,
    processandoId,
    apagandoId,
    syncInstanceId,
    syncing,
    syncingTodos,
    onSetFilters,
    onSetPerPage,
    onSyncInstanceId,
    onTogglePatient,
    onFetchImagens,
    onOpenPreview,
    onClosePreview,
    onHandlePreviewMouseDown,
    onHandlePreviewMouseMove,
    onHandlePreviewMouseUp,
    onHandlePreviewMouseLeave,
    onHandleShowQr,
    onCloseQrModal,
    onTogglePreviewFullscreen,
    onSetPreviewZoom,
    onSetPreviewRotation,
    onSetPreviewInvert,
    onSetPreviewFitScreen,
    onSetPreviewPan,
    onHandleDownload,
    onHandleProcessar,
    onHandleApagar,
    onHandleApagarTodos,
    apagandoTodos,
    onHandleSincronizarTodos,
    onHandleSincronizar,
    didDragRef,
  } = props

  const activeTab: 'pendentes' | 'concluidos' | 'todos' =
    filters.processado === '0' ? 'pendentes' : filters.processado === '1' ? 'concluidos' : 'todos'

  const setTab = (tab: 'pendentes' | 'concluidos' | 'todos') => {
    const processado = tab === 'todos' ? '' : tab === 'pendentes' ? '0' : '1'
    onSetFilters((f) => ({ ...f, processado }))
    onFetchImagens(1)
  }

  return (
    <div>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <h1 className="text-2xl font-semibold text-gray-900 flex items-center gap-2">
            <ScanLine className="w-7 h-7 text-green-600" />
            Raio-X (Orthanc)
          </h1>
        </div>

        <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
          <div className="px-5 py-4 bg-gradient-to-r from-gray-50 to-white border-b border-gray-100">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div>
                <h3 className="text-sm font-semibold text-gray-800">Abas</h3>
                <p className="text-xs text-gray-500">Pendentes, concluídos ou todos</p>
              </div>
              <div className="inline-flex rounded-lg border border-gray-200 bg-white p-1">
                <button
                  type="button"
                  onClick={() => setTab('pendentes')}
                  className={`px-3 py-1.5 text-sm rounded-md transition-colors ${
                    activeTab === 'pendentes' ? 'bg-green-600 text-white' : 'text-gray-700 hover:bg-gray-50'
                  }`}
                >
                  Pendentes
                </button>
                <button
                  type="button"
                  onClick={() => setTab('concluidos')}
                  className={`px-3 py-1.5 text-sm rounded-md transition-colors ${
                    activeTab === 'concluidos' ? 'bg-green-600 text-white' : 'text-gray-700 hover:bg-gray-50'
                  }`}
                >
                  Concluídos
                </button>
                <button
                  type="button"
                  onClick={() => setTab('todos')}
                  className={`px-3 py-1.5 text-sm rounded-md transition-colors ${
                    activeTab === 'todos' ? 'bg-green-600 text-white' : 'text-gray-700 hover:bg-gray-50'
                  }`}
                >
                  Todos
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg border border-gray-200 p-3">
          <div className="flex flex-col sm:flex-row sm:items-center gap-2">
            <div className="flex-1 min-w-[220px]">
              <label className="block text-xs text-gray-500 mb-1">Pesquisar por nome</label>
              <div className="relative">
                <input
                  type="text"
                  placeholder="Ex: Maria..."
                  className="w-full border border-gray-200 rounded-md px-3 py-2 text-sm bg-gray-50/50 focus:bg-white focus:ring-2 focus:ring-green-500/20 focus:border-green-500 transition-colors"
                  value={filters.paciente_nome}
                  onChange={(e) => onSetFilters((f) => ({ ...f, paciente_nome: e.target.value }))}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') onFetchImagens(1)
                  }}
                />
              </div>
            </div>

            <div className="min-w-[160px]">
              <label className="block text-xs text-gray-500 mb-1">Itens por página</label>
              <select
                className="w-full border border-gray-200 rounded-md px-3 py-2 text-sm bg-gray-50/50 hover:bg-gray-50 focus:bg-white focus:ring-2 focus:ring-green-500/20 focus:border-green-500 transition-colors"
                value={String(perPage)}
                onChange={(e) => onSetPerPage(Number(e.target.value))}
              >
                <option value="15">15</option>
                <option value="25">25</option>
                <option value="40">40</option>
                <option value="50">50</option>
              </select>
            </div>

            <div className="flex items-end gap-2">
              <button
                type="button"
                onClick={() => onFetchImagens(1)}
                className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-green-600 text-white rounded-md text-sm font-medium hover:bg-green-700 disabled:opacity-50"
                disabled={loading}
              >
                <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                Pesquisar
              </button>
              {showSyncButton() && (
                <button
                  type="button"
                  onClick={onHandleSincronizarTodos}
                  disabled={syncingTodos}
                  title="Importar todos os exames do Orthanc para a lista (a sincronização automática também corre no servidor a cada 20s)"
                  className="inline-flex items-center justify-center gap-2 px-3 py-2 bg-green-50 border border-green-200 text-green-800 rounded-md text-sm font-medium hover:bg-green-100 disabled:opacity-50"
                >
                  {syncingTodos ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
                  <span>Sincronizar</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  onSetFilters((f) => ({ ...f, paciente_nome: '', data_inicio: '', data_fim: '' }))
                  onFetchImagens(1)
                }}
                className="inline-flex items-center gap-2 px-4 py-2 border border-gray-200 text-gray-700 rounded-md text-sm font-medium hover:bg-gray-50"
                disabled={loading}
              >
                <X className="w-4 h-4" />
                Limpar
              </button>
              {imagens.length > 0 && (
                <button
                  type="button"
                  onClick={onHandleApagarTodos}
                  disabled={apagandoTodos || loading}
                  title="Apagar todos os exames da lista e do Orthanc"
                  className="inline-flex items-center justify-center gap-2 px-3 py-2 bg-red-50 border border-red-200 text-red-800 rounded-md text-sm font-medium hover:bg-red-100 disabled:opacity-50"
                >
                  {apagandoTodos ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                  <span>Apagar todos</span>
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
          {imagens.length > 0 && (
            <p className="px-4 py-2 text-xs text-gray-500 border-b border-gray-100 bg-gray-50/80">
              Agrupado por <strong>paciente</strong>. Cada grupo mostra o nome e o ID do paciente; abaixo listam-se apenas as imagens.
            </p>
          )}
          {loading ? (
            <div className="flex items-center justify-center py-16">
              <Loader2 className="w-8 h-8 animate-spin text-green-600" />
            </div>
          ) : imagens.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-gray-500">
              <Image className="w-12 h-12 mb-2 opacity-50" />
              <p>Nenhuma imagem de raio-X encontrada.</p>
              <p className="text-sm mt-1">Use o botão &quot;Sincronizar&quot; acima para importar os exames, ou aguarde a atualização automática (a lista atualiza sozinha a cada 5s quando há novos exames).</p>
            </div>
          ) : (
            <>
              <div className="max-h-[70vh] overflow-auto">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50 sticky top-0 z-10">
                    <tr>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase w-8" />
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Data</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Modalidade</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Paciente</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Hospital</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Estado</th>
                      <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {groupedByPatient.map(({ patientKey, patientName, patientIdDisplay, imagens: groupImagens }) => {
                      const isCollapsed = collapsedPatients.has(patientKey)
                      const n = groupImagens.length
                      return (
                        <React.Fragment key={patientKey}>
                          <tr
                            className="bg-gray-100/80 hover:bg-gray-100 border-y border-gray-200 cursor-pointer"
                            onClick={() => onTogglePatient(patientKey)}
                          >
                            <td className="px-2 py-2 text-gray-600">
                              <span className="inline-flex p-1 rounded hover:bg-gray-200">
                                {isCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                              </span>
                            </td>
                            <td colSpan={6} className="px-4 py-2 text-sm">
                              <span className="inline-flex items-center gap-2 font-medium text-gray-800">
                                <User className="w-4 h-4 text-gray-500" />
                                {patientName}
                                {patientIdDisplay !== '—' && (
                                  <span className="text-gray-600 font-normal">({patientIdDisplay})</span>
                                )}
                                <span className="text-gray-500 font-normal">— {n} imagem{n !== 1 ? 'ns' : ''}</span>
                              </span>
                            </td>
                          </tr>
                          {!isCollapsed &&
                            groupImagens.map((img) => (
                              <tr key={img.id} className="hover:bg-gray-50">
                                <td className="px-4 py-3 w-8 pl-6" />
                                <td className="px-4 py-3 text-sm text-gray-900">
                                  {img.data_exame ? formatDate(img.data_exame) : '—'}
                                  {img.hora_exame && <span className="text-gray-500 ml-1">{img.hora_exame}</span>}
                                </td>
                                <td className="px-4 py-3 text-sm text-gray-700">{img.modality ?? '—'}</td>
                                <td className="px-4 py-3 text-sm text-gray-700">
                                  {getPatientDisplayName(img) !== '—' ? (
                                    <div className="flex flex-col gap-0.5">
                                      <span className="flex items-center gap-1">
                                        <User className="w-3.5 h-3.5" />
                                        {getPatientDisplayName(img)}
                                      </span>
                                      {getPatientIdDisplay(img) !== '—' && (
                                        <span className="text-xs text-gray-500 pl-5">{getPatientIdDisplay(img)}</span>
                                      )}
                                    </div>
                                  ) : (
                                    '—'
                                  )}
                                </td>
                                <td className="px-4 py-3 text-sm text-gray-700 max-w-[160px] truncate" title={getHospitalDisplayName(img) !== '—' ? getHospitalDisplayName(img) : undefined}>
                                  {getHospitalDisplayName(img)}
                                </td>
                                <td className="px-4 py-3">
                                  {img.processado ? (
                                    <span className="inline-flex items-center gap-1 text-green-700 text-sm">
                                      <CheckCircle className="w-4 h-4" />
                                      Processado
                                    </span>
                                  ) : (
                                    <span className="text-amber-600 text-sm">Pendente</span>
                                  )}
                                </td>
                                <td className="px-4 py-3 text-right">
                                  <div className="flex items-center justify-end gap-1">
                                    <button type="button" onClick={() => onOpenPreview(img.id)} className="p-2 text-gray-600 hover:bg-gray-100 rounded-md" title="Ver preview">
                                      <Eye className="w-4 h-4" />
                                    </button>
                                    <button type="button" onClick={() => onHandleShowQr(img)} disabled={qrGeneratingId === img.id} className="p-2 text-indigo-600 hover:bg-indigo-50 rounded-md disabled:opacity-50" title="Gerar QR code">
                                      {qrGeneratingId === img.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <QrCode className="w-4 h-4" />}
                                    </button>
                                    <button type="button" onClick={() => onHandleDownload(img.id)} className="p-2 text-gray-600 hover:bg-gray-100 rounded-md" title="Descarregar DICOM">
                                      <Download className="w-4 h-4" />
                                    </button>
                                    {!img.processado && (
                                      <button type="button" onClick={() => onHandleProcessar(img.id)} disabled={processandoId === img.id} className="p-2 text-green-600 hover:bg-green-50 rounded-md disabled:opacity-50" title="Marcar como processado">
                                        {processandoId === img.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle className="w-4 h-4" />}
                                      </button>
                                    )}
                                    <button type="button" onClick={() => onHandleApagar(img.id)} disabled={apagandoId === img.id} className="p-2 text-red-600 hover:bg-red-50 rounded-md disabled:opacity-50" title="Apagar registo">
                                      {apagandoId === img.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            ))}
                        </React.Fragment>
                      )
                    })}
                  </tbody>
                </table>
              </div>
              {pagination.last_page > 1 && (
                <div className="px-4 py-3 border-t border-gray-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-sm">
                  <span className="text-gray-600">
                    Página {pagination.current_page} de {pagination.last_page} ({pagination.total} registos)
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={pagination.current_page <= 1}
                      onClick={() => onFetchImagens(1)}
                      className="px-3 py-1 border border-gray-300 rounded-md disabled:opacity-50"
                    >
                      Primeira
                    </button>
                    <button
                      type="button"
                      disabled={pagination.current_page <= 1}
                      onClick={() => onFetchImagens(pagination.current_page - 1)}
                      className="px-3 py-1 border border-gray-300 rounded-md disabled:opacity-50"
                    >
                      Anterior
                    </button>

                    {(() => {
                      const current = pagination.current_page
                      const last = pagination.last_page
                      const windowSize = 2
                      const start = Math.max(1, current - windowSize)
                      const end = Math.min(last, current + windowSize)
                      const pages: number[] = []
                      for (let p = start; p <= end; p++) pages.push(p)
                      return pages.map((p) => (
                        <button
                          key={p}
                          type="button"
                          onClick={() => onFetchImagens(p)}
                          className={`px-3 py-1 border rounded-md ${
                            p === current
                              ? 'border-green-600 bg-green-600 text-white'
                              : 'border-gray-300 hover:bg-gray-50'
                          }`}
                        >
                          {p}
                        </button>
                      ))
                    })()}

                    <button
                      type="button"
                      disabled={pagination.current_page >= pagination.last_page}
                      onClick={() => onFetchImagens(pagination.current_page + 1)}
                      className="px-3 py-1 border border-gray-300 rounded-md disabled:opacity-50"
                    >
                      Próxima
                    </button>
                    <button
                      type="button"
                      disabled={pagination.current_page >= pagination.last_page}
                      onClick={() => onFetchImagens(pagination.last_page)}
                      className="px-3 py-1 border border-gray-300 rounded-md disabled:opacity-50"
                    >
                      Última
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {previewId !== null && typeof document !== 'undefined' && createPortal(
          <div id="raio-x-preview-modal" className="fixed inset-0 z-[9999] flex flex-col w-screen min-w-full min-h-screen bg-black/90 backdrop-blur-md" style={{ top: 0, left: 0, right: 0, bottom: 0 }} role="dialog" aria-modal="true">
            <div className="flex items-center justify-between gap-4 p-2 bg-gray-900 text-white shrink-0">
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium">Visualizador Raio-X</span>
                {previewImagem && (
                  <span className="text-xs text-gray-400 truncate max-w-[200px]">
                    {getPatientDisplayName(previewImagem)} · {previewImagem.modality ?? '—'} · {previewImagem.data_exame ? formatDate(previewImagem.data_exame) : '—'}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1">
                <button type="button" onClick={() => onSetPreviewZoom((z) => Math.min(z + 0.25, 4))} className="p-2 hover:bg-gray-700 rounded-md" title="Aumentar zoom"><ZoomIn className="w-5 h-5" /></button>
                <button type="button" onClick={() => onSetPreviewZoom((z) => Math.max(z - 0.25, 0.5))} className="p-2 hover:bg-gray-700 rounded-md" title="Reduzir zoom"><ZoomOut className="w-5 h-5" /></button>
                <button type="button" onClick={() => onSetPreviewZoom(1)} className="px-2 py-1 text-xs hover:bg-gray-700 rounded-md" title="Reset zoom">{Math.round(previewZoom * 100)}%</button>
                <div className="w-px h-6 bg-gray-600" />
                <button type="button" onClick={() => onSetPreviewRotation((r) => (r - 90 + 360) % 360)} className="p-2 hover:bg-gray-700 rounded-md" title="Rodar 90° esquerda"><RotateCcw className="w-5 h-5" /></button>
                <button type="button" onClick={() => onSetPreviewRotation((r) => (r + 90) % 360)} className="p-2 hover:bg-gray-700 rounded-md" title="Rodar 90° direita"><RotateCw className="w-5 h-5" /></button>
                <button type="button" onClick={() => { onSetPreviewRotation(0); onSetPreviewPan({ x: 0, y: 0 }); }} className="px-2 py-1 text-xs hover:bg-gray-700 rounded-md" title="Reset rotação e posição">Reset</button>
                <div className="w-px h-6 bg-gray-600" />
                <button type="button" onClick={() => onSetPreviewInvert((v) => !v)} className={`p-2 rounded-md ${previewInvert ? 'bg-gray-600' : 'hover:bg-gray-700'}`} title="Inverter cores"><Contrast className="w-5 h-5" /></button>
                <button type="button" onClick={() => onSetPreviewFitScreen((v) => !v)} className={`p-2 rounded-md ${previewFitScreen ? 'bg-gray-600' : 'hover:bg-gray-700'}`} title={previewFitScreen ? 'Tamanho original' : 'Ajustar ao ecrã'}><Image className="w-5 h-5" /></button>
                <button type="button" onClick={() => { const el = document.getElementById('raio-x-preview-modal'); if (el) window.print(); }} className="p-2 hover:bg-gray-700 rounded-md" title="Imprimir"><Printer className="w-5 h-5" /></button>
                {previewBlobUrl && (
                  <button type="button" onClick={async () => { try { const r = await fetch(previewBlobUrl!); const blob = await r.blob(); await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]); toast.success('Imagem copiada.'); } catch { toast.error('Não foi possível copiar.'); } }} className="p-2 hover:bg-gray-700 rounded-md" title="Copiar imagem"><Copy className="w-5 h-5" /></button>
                )}
                <div className="w-px h-6 bg-gray-600" />
                <button type="button" onClick={onTogglePreviewFullscreen} className="p-2 hover:bg-gray-700 rounded-md" title={previewFullscreen ? 'Sair do ecrã inteiro' : 'Ecrã inteiro'}>{previewFullscreen ? <Minimize2 className="w-5 h-5" /> : <Maximize2 className="w-5 h-5" />}</button>
                {previewId && <button type="button" onClick={() => { onHandleDownload(previewId); toast.success('Download iniciado.'); }} className="p-2 hover:bg-gray-700 rounded-md" title="Descarregar DICOM"><Download className="w-5 h-5" /></button>}
                <button type="button" onClick={onClosePreview} className="p-2 hover:bg-red-600 rounded-md" title="Fechar (Esc)"><X className="w-5 h-5" /></button>
              </div>
            </div>
            <div
              className="flex-1 overflow-auto flex items-center justify-center p-4"
              onClick={(e) => { if (e.target !== e.currentTarget) return; if (didDragRef.current) { didDragRef.current = false; return }; onClosePreview() }}
              onMouseDown={onHandlePreviewMouseDown}
              onMouseMove={onHandlePreviewMouseMove}
              onMouseUp={onHandlePreviewMouseUp}
              onMouseLeave={onHandlePreviewMouseLeave}
              style={{ cursor: previewBlobUrl ? (previewIsDragging ? 'grabbing' : 'grab') : 'default' }}
            >
              {loadingPreview ? (
                <Loader2 className="w-16 h-16 animate-spin text-green-500" />
              ) : previewBlobUrl ? (
                <img
                  src={previewBlobUrl}
                  alt="Preview raio-X"
                  className={`select-none ${previewFitScreen ? 'max-w-full max-h-full object-contain' : 'w-auto h-auto'}`}
                  style={{ transform: `translate(${previewPan.x}px, ${previewPan.y}px) scale(${previewZoom}) rotate(${previewRotation}deg)`, transition: previewIsDragging ? 'none' : 'transform 0.15s ease-out', filter: previewInvert ? 'invert(1)' : 'none' }}
                  draggable={false}
                />
              ) : (
                <div className="text-center max-w-md text-gray-300">
                  <p className="font-medium">Preview não disponível</p>
                  <p className="text-sm mt-2">{previewError ?? 'Erro ao carregar imagem.'}</p>
                  <p className="text-xs mt-2 text-gray-500">Alguns exames (ex.: relatórios, ECG) não geram imagem. Pode usar &quot;Descarregar DICOM&quot; para obter o ficheiro original.</p>
                  <button type="button" onClick={onClosePreview} className="mt-4 px-4 py-2 bg-gray-700 hover:bg-gray-600 rounded-md text-sm">Fechar</button>
                </div>
              )}
            </div>
            {previewImagem && previewBlobUrl && (
              <details className="shrink-0 border-t border-gray-700 bg-gray-900/80 text-gray-300">
                <summary className="px-4 py-2 cursor-pointer text-sm hover:bg-gray-800">Ver metadados</summary>
                <div className="px-4 pb-3 pt-1 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs max-h-32 overflow-auto">
                  <div><span className="text-gray-500">Paciente:</span> {getPatientDisplayName(previewImagem)}</div>
                  <div><span className="text-gray-500">Nº:</span> {getPatientIdDisplay(previewImagem)}</div>
                  <div><span className="text-gray-500">Data:</span> {previewImagem.data_exame ? formatDate(previewImagem.data_exame) : '—'}</div>
                  <div><span className="text-gray-500">Hora:</span> {previewImagem.hora_exame ?? '—'}</div>
                  <div><span className="text-gray-500">Modalidade:</span> {previewImagem.modality ?? '—'}</div>
                  <div><span className="text-gray-500">Descrição:</span> {previewImagem.descricao ?? '—'}</div>
                  <div><span className="text-gray-500">Hospital:</span> {getHospitalDisplayName(previewImagem)}</div>
                  {previewImagem.metadata && typeof previewImagem.metadata === 'object' && (
                    <>
                      <div><span className="text-gray-500">StudyDescription:</span> {(previewImagem.metadata as Record<string, unknown>).StudyDescription ?? '—'}</div>
                      <div><span className="text-gray-500">SeriesDescription:</span> {(previewImagem.metadata as Record<string, unknown>).SeriesDescription ?? '—'}</div>
                    </>
                  )}
                </div>
              </details>
            )}
          </div>,
          document.body
        )}

        {qrModalData && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4" onClick={onCloseQrModal}>
            <div className="bg-white rounded-lg shadow-2xl w-full max-w-md overflow-hidden" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center justify-between p-4 border-b">
                <div>
                  <p className="text-sm font-semibold text-gray-900">QR code do exame #{qrModalData.img.id}</p>
                  <p className="text-xs text-gray-500">{getPatientDisplayName(qrModalData.img)}</p>
                </div>
                <button type="button" onClick={onCloseQrModal} className="p-2 text-gray-500 hover:bg-gray-100 rounded-md"><X className="w-4 h-4" /></button>
              </div>
              <div className="p-4 flex flex-col items-center gap-4">
                <img src={qrModalData.dataUrl} alt="QR code" className="w-64 h-64 border border-gray-200 rounded-md shadow-sm" />
                <div className="w-full text-xs bg-gray-100 rounded-md p-2 break-all text-gray-700">{qrModalData.url}</div>
                <div className="flex flex-wrap gap-2 w-full">
                  <button type="button" onClick={() => { if (typeof navigator !== 'undefined' && navigator.clipboard) { navigator.clipboard.writeText(qrModalData.url).then(() => toast.success('URL copiada.')).catch(() => toast.error('Não foi possível copiar a URL.')); } else { toast.error('Clipboard não disponível neste dispositivo.'); } }} className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2 bg-gray-900 text-white rounded-md text-sm font-medium hover:bg-gray-800"><Copy className="w-4 h-4" />Copiar URL</button>
                  <button type="button" onClick={() => { const link = document.createElement('a'); link.href = qrModalData.dataUrl; link.download = `raio-x-${qrModalData.img.id}-qr.png`; document.body.appendChild(link); link.click(); link.remove(); }} className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 hover:bg-gray-50"><Download className="w-4 h-4" />Baixar QR</button>
                  <button
                    type="button"
                    onClick={() => {
                      try {
                        const w = window.open('', '_blank', 'width=520,height=720')
                        if (!w) {
                          toast.error('Popup bloqueado. Permita popups para imprimir.')
                          return
                        }
                        const title = `QR exame #${qrModalData.img.id}`
                        const paciente = getPatientDisplayName(qrModalData.img)
                        const data = qrModalData.img.data_exame ? formatDate(qrModalData.img.data_exame) : '—'
                        const modalidade = qrModalData.img.modality ?? '—'
                        w.document.open()
                        w.document.write(`<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${title}</title>
    <style>
      body { font-family: Arial, sans-serif; margin: 24px; color: #111827; }
      .wrap { display: flex; flex-direction: column; align-items: center; gap: 14px; }
      .qr { width: 320px; height: 320px; border: 1px solid #e5e7eb; border-radius: 8px; padding: 10px; }
      .meta { width: 100%; max-width: 420px; font-size: 12px; line-height: 1.4; color: #374151; }
      .meta strong { color: #111827; }
      .url { width: 100%; max-width: 420px; font-size: 10px; word-break: break-all; color: #6b7280; }
      @media print { body { margin: 0; } .qr { border: none; } }
    </style>
  </head>
  <body>
    <div class="wrap">
      <h2 style="margin:0;font-size:16px;">${title}</h2>
      <div class="meta">
        <div><strong>Paciente:</strong> ${paciente}</div>
        <div><strong>Data:</strong> ${data}</div>
        <div><strong>Modalidade:</strong> ${modalidade}</div>
      </div>
      <img class="qr" src="${qrModalData.dataUrl}" alt="QR" />
      <div class="url">${qrModalData.url}</div>
    </div>
    <script>
      window.onload = () => { window.print(); setTimeout(() => window.close(), 250); };
    </script>
  </body>
</html>`)
                        w.document.close()
                      } catch {
                        toast.error('Não foi possível imprimir o QR.')
                      }
                    }}
                    className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 hover:bg-gray-50"
                  >
                    <Printer className="w-4 h-4" />
                    Imprimir QR
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
