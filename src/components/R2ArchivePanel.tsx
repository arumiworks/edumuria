import { Archive, FileText, Loader2, Printer, Search, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  fetchModuleFromR2,
  fetchSchoolModuleIndex,
  sanitizeRebrandHtml,
  type R2ModuleIndexItem,
} from '../services/r2Storage'

const EMPTY_ITEMS: R2ModuleIndexItem[] = []

interface R2ArchivePanelProps {
  npsn?: string
  kind: 'rpm' | 'soal'
  onNotify: (text: string, tone?: 'success' | 'error') => void
}

export function R2ArchivePanel({ npsn, kind, onNotify }: R2ArchivePanelProps) {
  const cleanNpsn = (npsn ?? '').trim()
  const [loadedState, setLoadedState] = useState<{ npsn: string; items: R2ModuleIndexItem[] }>({
    npsn: '',
    items: [],
  })
  const [search, setSearch] = useState('')
  const [visibleCount, setVisibleCount] = useState(20)

  const [openingItem, setOpeningItem] = useState<R2ModuleIndexItem | null>(null)
  const [loadingDoc, setLoadingDoc] = useState(false)
  const [docHtml, setDocHtml] = useState<string>('')
  const [docJsonFallback, setDocJsonFallback] = useState<string>('')
  const iframeRef = useRef<HTMLIFrameElement | null>(null)

  const label = kind === 'soal' ? 'Bank Soal' : 'Modul Ajar (RPM)'
  const items = loadedState.npsn === cleanNpsn ? loadedState.items : EMPTY_ITEMS
  const loadingList = Boolean(cleanNpsn) && loadedState.npsn !== cleanNpsn

  useEffect(() => {
    if (!cleanNpsn) return
    let active = true
    fetchSchoolModuleIndex(cleanNpsn)
      .then((all) => {
        if (!active) return
        setLoadedState({ npsn: cleanNpsn, items: all.filter((it) => it.kind === kind) })
        setVisibleCount(20)
      })
      .catch(() => {
        if (!active) return
        setLoadedState({ npsn: cleanNpsn, items: [] })
      })
    return () => {
      active = false
    }
  }, [cleanNpsn, kind])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return items
    return items.filter(
      (it) =>
        it.title.toLowerCase().includes(q) ||
        it.mapel.toLowerCase().includes(q) ||
        it.kelas.toLowerCase().includes(q) ||
        it.createdBy.toLowerCase().includes(q),
    )
  }, [items, search])

  async function handleOpenItem(item: R2ModuleIndexItem) {
    setOpeningItem(item)
    setDocHtml('')
    setDocJsonFallback('')
    setLoadingDoc(true)
    try {
      const payload = await fetchModuleFromR2(item.storagePath, cleanNpsn)
      const recordContent =
        payload.record && typeof payload.record.content === 'string'
          ? payload.record.content
          : payload.record && typeof payload.record.html === 'string'
            ? payload.record.html
            : ''
      const rawHtml =
        typeof payload.viewHtml === 'string' && payload.viewHtml.trim()
          ? payload.viewHtml
          : recordContent.trim()
            ? recordContent
            : ''
      if (rawHtml) {
        setDocHtml(sanitizeRebrandHtml(rawHtml))
      } else {
        setDocJsonFallback(sanitizeRebrandHtml(JSON.stringify(payload.record ?? payload, null, 2)))
      }
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Gagal membuka konten dokumen dari R2.',
        'error',
      )
      setOpeningItem(null)
    } finally {
      setLoadingDoc(false)
    }
  }

  function handlePrintDoc() {
    const win = iframeRef.current?.contentWindow
    if (win) {
      win.focus()
      win.print()
    }
  }

  if (!npsn?.trim()) {
    return (
      <div className="no-print rounded-2xl border border-dashed border-[var(--color-line)] bg-[var(--color-surface)] p-5 text-xs text-[var(--color-ink-muted)]">
        Pilih salah satu sekolah pada filter bilah atas untuk menelusuri arsip {label} asli dari
        Cloudflare R2.
      </div>
    )
  }

  return (
    <section className="no-print space-y-4 rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface)] p-5 shadow-xs">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="flex items-center gap-2 text-base font-bold text-[var(--color-ink)]">
            <Archive className="h-4 w-4 text-[var(--color-brand)]" aria-hidden="true" />
            Arsip {label} Asli (Cloudflare R2)
          </h2>
          <p className="mt-0.5 text-xs text-[var(--color-ink-muted)]">
            {loadingList
              ? 'Memuat daftar arsip sekolah dari R2...'
              : `${items.length.toLocaleString('id-ID')} dokumen asli tersedia untuk NPSN ${npsn}.`}
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[var(--color-ink-subtle)]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              setVisibleCount(20)
            }}
            placeholder={`Cari judul, mapel, kelas, guru...`}
            className="w-full rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] py-2 pr-3 pl-9 text-xs text-[var(--color-ink)] outline-none focus:border-[var(--color-ink)]"
          />
        </div>
      </div>

      {openingItem && (
        <div className="rounded-2xl border border-[var(--color-brand)]/40 bg-[var(--color-canvas)] p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-line)] pb-3">
            <div>
              <p className="text-[11px] font-semibold text-[var(--color-brand)] uppercase">
                {openingItem.mapel} · {openingItem.kelas} · {openingItem.academicYear}
              </p>
              <h3 className="text-sm font-bold text-[var(--color-ink)]">{openingItem.title}</h3>
            </div>
            <div className="flex items-center gap-2">
              {docHtml && (
                <button
                  type="button"
                  onClick={handlePrintDoc}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--color-line)] bg-[var(--color-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--color-ink)] hover:bg-[var(--color-surface-muted)]"
                >
                  <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                  Cetak Dokumen
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setOpeningItem(null)
                  setDocHtml('')
                  setDocJsonFallback('')
                }}
                aria-label="Tutup pratinjau"
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--color-line)] bg-[var(--color-surface)] px-2.5 py-1.5 text-xs font-semibold text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                Tutup
              </button>
            </div>
          </div>

          {loadingDoc ? (
            <div className="flex items-center justify-center gap-2 py-12 text-xs text-[var(--color-ink-muted)]">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              Membuka &amp; mengekstrak dokumen asli dari Cloudflare R2...
            </div>
          ) : docHtml ? (
            <iframe
              ref={iframeRef}
              title={openingItem.title}
              sandbox="allow-same-origin allow-modals"
              srcDoc={`<!doctype html><html lang="id"><head><meta charset="utf-8" /><style>body{font-family:system-ui,-apple-system,sans-serif;padding:20px;color:#111;background:#fff;line-height:1.5;font-size:13px;}table{border-collapse:collapse;width:100%;margin:8px 0;}th,td{border:1px solid #d4d4d8;padding:6px 8px;text-align:left;vertical-align:top;}</style></head><body>${docHtml}</body></html>`}
              className="h-[560px] w-full rounded-xl border border-[var(--color-line)] bg-white"
            />
          ) : (
            <pre className="max-h-[460px] overflow-auto rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] p-4 text-xs text-[var(--color-ink)]">
              {docJsonFallback}
            </pre>
          )}
        </div>
      )}

      {!loadingList && filtered.length === 0 ? (
        <div className="rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] p-6 text-center text-xs text-[var(--color-ink-muted)]">
          Tidak ada arsip {label} yang cocok untuk sekolah ini.
        </div>
      ) : (
        <div className="space-y-2">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {filtered.slice(0, visibleCount).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => void handleOpenItem(item)}
                className="flex items-start gap-3 rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] p-3 text-left transition hover:border-[var(--color-ink)]"
              >
                <FileText
                  className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-brand)]"
                  aria-hidden="true"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[11px] font-semibold text-[var(--color-brand)]">
                    {item.mapel} · {item.kelas}
                  </p>
                  <p className="mt-0.5 line-clamp-2 text-xs font-bold text-[var(--color-ink)]">
                    {item.title}
                  </p>
                  <p className="mt-1 text-[10px] text-[var(--color-ink-subtle)]">
                    {item.createdBy ? `Penyusun: ${item.createdBy} · ` : ''}
                    {item.academicYear}
                  </p>
                </div>
              </button>
            ))}
          </div>

          {filtered.length > visibleCount && (
            <div className="pt-2 text-center">
              <button
                type="button"
                onClick={() => setVisibleCount((prev) => prev + 30)}
                className="rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] px-4 py-2 text-xs font-semibold text-[var(--color-ink)] hover:bg-[var(--color-surface-muted)]"
              >
                Tampilkan lebih banyak ({visibleCount} / {filtered.length})
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  )
}
