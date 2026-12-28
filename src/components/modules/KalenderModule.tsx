import { Calendar, ChevronLeft, ChevronRight, Download, Plus, Printer, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { loadKalenderPendidikan } from '../../services/kudusData'
import type {
  KaldikAgendaItem,
  KaldikJenis,
  KalenderPendidikanDataset,
} from '../../types/kudus'
import type {
  CustomKaldikEvent,
  CustomKaldikEventInput,
  UserProfile,
} from '../../types/muria'
import { exportKaldikExcel, exportKaldikPdf } from '../../utils/exportDocuments'
import { formatIndonesianDate } from '../../utils/format'

interface KalenderModuleProps {
  profile?: UserProfile
  customEvents: CustomKaldikEvent[]
  onCreateEvent: (input: CustomKaldikEventInput) => Promise<void>
  onDeleteEvent: (id: string) => Promise<void>
  onNotify?: (text: string, tone?: 'success' | 'error') => void
}

const MONTH_NAMES = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
]
const DAY_HEADERS = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab']

const JENIS_META: Record<KaldikJenis, { label: string; symbol: string }> = {
  holiday: { label: 'Hari Libur', symbol: '●' },
  pts: { label: 'STS / PTS', symbol: '▲' },
  sas: { label: 'SAS / PAS', symbol: '■' },
  other: { label: 'Kegiatan Sekolah', symbol: '◆' },
}

export function KalenderModule({
  profile,
  customEvents,
  onCreateEvent,
  onDeleteEvent,
  onNotify,
}: KalenderModuleProps) {
  const [dataset, setDataset] = useState<KalenderPendidikanDataset | null>(null)
  const [selectedYear, setSelectedYear] = useState('2026/2027')
  const [jenisFilter, setJenisFilter] = useState<'ALL' | KaldikJenis>('ALL')

  const [viewMonth, setViewMonth] = useState(() => {
    const now = new Date()
    return { year: now.getFullYear(), month: now.getMonth() }
  })

  const [form, setForm] = useState<CustomKaldikEventInput>(() => {
    const today = new Date().toISOString().slice(0, 10)
    return { awal: today, akhir: today, judul: '', jenis: 'other', catatan: '' }
  })
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let active = true
    loadKalenderPendidikan()
      .then((d) => {
        if (active) setDataset(d)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])

  const activeTa = useMemo(
    () =>
      dataset?.tahun_ajaran.find((t) => t.nama === selectedYear) ??
      dataset?.tahun_ajaran[0] ??
      null,
    [dataset, selectedYear],
  )

  const combinedAgenda = useMemo(() => {
    const official: Array<KaldikAgendaItem & { id: string; isCustom: boolean; catatan?: string }> =
      (activeTa?.agenda ?? []).map((item, idx) => ({
        ...item,
        id: `official-${idx}`,
        isCustom: false,
      }))
    const custom = customEvents.map((item) => ({
      id: item.id,
      awal: item.awal,
      akhir: item.akhir,
      judul: item.judul,
      jenis: item.jenis,
      catatan: item.catatan,
      isCustom: true,
    }))
    return [...official, ...custom]
      .filter((item) => jenisFilter === 'ALL' || item.jenis === jenisFilter)
      .sort((a, b) => a.awal.localeCompare(b.awal))
  }, [activeTa, customEvents, jenisFilter])

  const monthCells = useMemo(() => {
    const { year, month } = viewMonth
    const firstDay = new Date(year, month, 1).getDay()
    const daysInMonth = new Date(year, month + 1, 0).getDate()
    const cells: Array<{ iso: string | null; day: number | null }> = []
    for (let i = 0; i < firstDay; i++) cells.push({ iso: null, day: null })
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
      cells.push({ iso, day: d })
    }
    return cells
  }, [viewMonth])

  function getEventsForIso(iso: string) {
    return combinedAgenda.filter((item) => iso >= item.awal && iso <= item.akhir)
  }

  function shiftMonth(delta: number) {
    setViewMonth((prev) => {
      const next = new Date(prev.year, prev.month + delta, 1)
      return { year: next.getFullYear(), month: next.getMonth() }
    })
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!form.judul.trim()) return
    setSaving(true)
    try {
      await onCreateEvent(form)
      setForm((prev) => ({ ...prev, judul: '', catatan: '' }))
    } catch {
      // App sudah menampilkan galat. Formulir agenda tetap terisi.
    } finally {
      setSaving(false)
    }
  }

  function buildExportRows() {
    return combinedAgenda.map((ev) => ({
      awal: ev.awal,
      akhir: ev.akhir,
      judul: ev.judul,
      sumber: ev.isCustom ? 'Agenda Sekolah' : JENIS_META[ev.jenis].label,
      catatan: ev.catatan,
    }))
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col gap-3 border-b border-[var(--color-line)] pb-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--color-ink)]">
            Kalender Pendidikan (Kaldik)
          </h1>
          <p className="mt-1 text-sm text-[var(--color-ink-muted)]">
            Hari libur nasional SKB 3 Menteri, agenda semester, dan kegiatan sekolah
            lengkap ekspor Excel dan PDF.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Pilih tahun ajaran"
            value={selectedYear}
            onChange={(e) => setSelectedYear(e.target.value)}
            className="rounded-lg border border-[var(--color-line)] bg-[var(--color-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--color-ink)] outline-none"
          >
            {(dataset?.tahun_ajaran ?? []).map((ta) => (
              <option key={ta.nama} value={ta.nama}>
                TA {ta.nama}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter jenis agenda"
            value={jenisFilter}
            onChange={(e) => setJenisFilter(e.target.value as 'ALL' | KaldikJenis)}
            className="rounded-lg border border-[var(--color-line)] bg-[var(--color-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--color-ink)] outline-none"
          >
            <option value="ALL">Semua Jenis</option>
            {(['holiday', 'pts', 'sas', 'other'] as KaldikJenis[]).map((j) => (
              <option key={j} value={j}>
                {JENIS_META[j].symbol} {JENIS_META[j].label}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => {
              exportKaldikExcel(buildExportRows(), profile)
              onNotify?.('File Excel Kalender Pendidikan berhasil diunduh.')
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--color-line)] bg-[var(--color-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--color-ink)] hover:bg-[var(--color-surface-muted)]"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Excel
          </button>
          <button
            type="button"
            onClick={() => {
              exportKaldikPdf(buildExportRows(), profile)
              onNotify?.('Dokumen PDF Kalender Pendidikan berhasil diunduh.')
            }}
            className="btn-primary inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold"
          >
            <Printer className="h-3.5 w-3.5" aria-hidden="true" />
            PDF
          </button>
        </div>
      </div>

      {activeTa && (
        <section className="grid grid-cols-1 divide-y divide-[var(--color-line)] rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface)] sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          <div className="p-4">
            <p className="text-[11px] font-semibold tracking-wider text-[var(--color-ink-subtle)] uppercase">
              Semester 1 (Gasal)
            </p>
            <p className="font-mono-num mt-1 text-sm font-semibold text-[var(--color-ink)]">
              {formatIndonesianDate(activeTa.semester_1.mulai)} —{' '}
              {formatIndonesianDate(activeTa.semester_1.selesai)}
            </p>
            <p className="mt-0.5 text-xs text-[var(--color-ink-muted)]">
              Target {activeTa.semester_1.minggu_efektif} minggu efektif
            </p>
          </div>
          <div className="p-4">
            <p className="text-[11px] font-semibold tracking-wider text-[var(--color-ink-subtle)] uppercase">
              Semester 2 (Genap)
            </p>
            <p className="font-mono-num mt-1 text-sm font-semibold text-[var(--color-ink)]">
              {formatIndonesianDate(activeTa.semester_2.mulai)} —{' '}
              {formatIndonesianDate(activeTa.semester_2.selesai)}
            </p>
            <p className="mt-0.5 text-xs text-[var(--color-ink-muted)]">
              Target {activeTa.semester_2.minggu_efektif} minggu efektif
            </p>
          </div>
          <div className="p-4">
            <p className="text-[11px] font-semibold tracking-wider text-[var(--color-ink-subtle)] uppercase">
              Total Agenda Terjadwal
            </p>
            <p className="font-mono-num mt-1 text-xl font-bold text-[var(--color-ink)]">
              {combinedAgenda.length}
            </p>
            <p className="mt-0.5 text-xs text-[var(--color-ink-muted)]">
              {customEvents.length} agenda khusus sekolah
            </p>
          </div>
        </section>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] p-4 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-bold text-[var(--color-ink)]">
              <Calendar className="h-4 w-4" aria-hidden="true" />
              {MONTH_NAMES[viewMonth.month]} {viewMonth.year}
            </h2>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => shiftMonth(-1)}
                aria-label="Bulan sebelumnya"
                className="rounded-lg border border-[var(--color-line)] p-1.5 text-[var(--color-ink)] hover:bg-[var(--color-surface-muted)]"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => shiftMonth(1)}
                aria-label="Bulan berikutnya"
                className="rounded-lg border border-[var(--color-line)] p-1.5 text-[var(--color-ink)] hover:bg-[var(--color-surface-muted)]"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-[var(--color-ink-subtle)]">
            {DAY_HEADERS.map((d) => (
              <div key={d} className="py-1">
                {d}
              </div>
            ))}
          </div>

          <div className="mt-1 grid grid-cols-7 gap-1">
            {monthCells.map((cell, idx) => {
              if (!cell.iso || cell.day === null) {
                return <div key={`empty-${idx}`} className="h-14 rounded-lg bg-transparent" />
              }
              const dayEvents = getEventsForIso(cell.iso)
              const isSunday = idx % 7 === 0
              const hasHoliday = dayEvents.some((e) => e.jenis === 'holiday')
              return (
                <div
                  key={cell.iso}
                  title={dayEvents.map((e) => e.judul).join(' · ')}
                  className={`flex h-14 flex-col justify-between rounded-lg border p-1.5 text-left transition ${
                    hasHoliday
                      ? 'border-[var(--color-ink)] bg-[var(--color-brand)] text-[var(--color-brand-ink)]'
                      : dayEvents.length > 0
                        ? 'border-[var(--color-ink)]/50 bg-[var(--color-surface-muted)] text-[var(--color-ink)]'
                        : 'border-[var(--color-line)] bg-[var(--color-canvas)]/50 text-[var(--color-ink)]'
                  }`}
                >
                  <span
                    className={`font-mono-num text-[11px] font-semibold ${
                      isSunday && !hasHoliday ? 'text-[var(--color-ink-subtle)]' : ''
                    }`}
                  >
                    {cell.day}
                  </span>
                  {dayEvents.length > 0 && (
                    <span className="truncate text-[9px] font-medium">
                      {JENIS_META[dayEvents[0].jenis].symbol} {dayEvents[0].judul}
                    </span>
                  )}
                </div>
              )
            })}
          </div>

          <div className="mt-4 flex flex-wrap gap-3 border-t border-[var(--color-line)] pt-3 text-[11px] text-[var(--color-ink-muted)]">
            {(['holiday', 'pts', 'sas', 'other'] as KaldikJenis[]).map((j) => (
              <span key={j}>
                <strong>{JENIS_META[j].symbol}</strong> {JENIS_META[j].label}
              </span>
            ))}
          </div>
        </section>

        <div className="space-y-4 lg:col-span-5">
          <form
            onSubmit={handleSubmit}
            className="space-y-3 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] p-4"
          >
            <h2 className="text-sm font-bold text-[var(--color-ink)]">
              Tambah Agenda Kaldik Sekolah
            </h2>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-[11px] font-medium text-[var(--color-ink-muted)]">
                  Tanggal Mulai
                </label>
                <input
                  type="date"
                  required
                  value={form.awal}
                  onChange={(e) => setForm({ ...form, awal: e.target.value })}
                  className="w-full rounded-lg border border-[var(--color-line)] bg-[var(--color-canvas)] px-2.5 py-1.5 text-xs outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-[var(--color-ink-muted)]">
                  Tanggal Selesai
                </label>
                <input
                  type="date"
                  required
                  value={form.akhir}
                  onChange={(e) => setForm({ ...form, akhir: e.target.value })}
                  className="w-full rounded-lg border border-[var(--color-line)] bg-[var(--color-canvas)] px-2.5 py-1.5 text-xs outline-none"
                />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              <div className="col-span-2">
                <label className="mb-1 block text-[11px] font-medium text-[var(--color-ink-muted)]">
                  Nama Agenda *
                </label>
                <input
                  type="text"
                  required
                  value={form.judul}
                  onChange={(e) => setForm({ ...form, judul: e.target.value })}
                  placeholder="Contoh: Rapat Dewan Guru / Classmeeting"
                  className="w-full rounded-lg border border-[var(--color-line)] bg-[var(--color-canvas)] px-2.5 py-1.5 text-xs outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-[var(--color-ink-muted)]">
                  Jenis
                </label>
                <select
                  value={form.jenis}
                  onChange={(e) =>
                    setForm({ ...form, jenis: e.target.value as KaldikJenis })
                  }
                  className="w-full rounded-lg border border-[var(--color-line)] bg-[var(--color-canvas)] px-2 py-1.5 text-xs outline-none"
                >
                  <option value="other">Kegiatan</option>
                  <option value="holiday">Libur</option>
                  <option value="pts">STS/PTS</option>
                  <option value="sas">SAS/PAS</option>
                </select>
              </div>
            </div>
            <button
              type="submit"
              disabled={saving}
              className="btn-primary inline-flex w-full items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              {saving ? 'Menyimpan...' : 'Simpan Agenda Kaldik'}
            </button>
          </form>

          <section className="overflow-hidden rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)]">
            <div className="border-b border-[var(--color-line)] px-4 py-2.5 text-xs font-semibold text-[var(--color-ink-subtle)] uppercase">
              Daftar Agenda ({combinedAgenda.length})
            </div>
            <ul className="max-h-80 divide-y divide-[var(--color-line)] overflow-y-auto">
              {combinedAgenda.map((item) => (
                <li
                  key={item.id}
                  className="flex items-start justify-between gap-2 px-4 py-2.5 text-xs"
                >
                  <div>
                    <p className="font-semibold text-[var(--color-ink)]">
                      {JENIS_META[item.jenis].symbol} {item.judul}
                    </p>
                    <p className="font-mono-num mt-0.5 text-[11px] text-[var(--color-ink-subtle)]">
                      {formatIndonesianDate(item.awal)}
                      {item.akhir !== item.awal
                        ? ` – ${formatIndonesianDate(item.akhir)}`
                        : ''}{' '}
                      · {item.isCustom ? 'Agenda Sekolah' : 'Kaldik Resmi'}
                    </p>
                  </div>
                  {item.isCustom && (
                    <button
                      type="button"
                      onClick={() => void onDeleteEvent(item.id)}
                      aria-label={`Hapus agenda ${item.judul}`}
                      className="rounded p-1 text-[var(--color-ink-subtle)] hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-ink)]"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </div>
  )
}
