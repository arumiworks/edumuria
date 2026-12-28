import { Icon } from '../ui/Icon'
import { useEffect, useMemo, useState } from 'react'
import { LIBUR_NASIONAL_DATA } from '../../data/liburNasional'
import { loadKurikulumDataset, loadStrukturAlokasi } from '../../services/kurikulum'
import type { KurikulumItem, StrukturAlokasiDataset } from '../../types/kurikulum'
import { formatIndonesianDate } from '../../utils/format'

type KurikulumTab = 'cp-tp-atp' | 'prota-promes' | 'alokasi' | 'libur'

interface KurikulumModuleProps {
  onSendToRpm: (item: KurikulumItem) => void
  onSendToBankSoal: (item: KurikulumItem) => void
}

export function KurikulumModule({
  onSendToRpm,
  onSendToBankSoal,
}: KurikulumModuleProps) {
  const [tab, setTab] = useState<KurikulumTab>('cp-tp-atp')
  const [items, setItems] = useState<KurikulumItem[]>([])
  const [alokasi, setAlokasi] = useState<StrukturAlokasiDataset | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [kelasFilter, setKelasFilter] = useState<string>('1')
  const [semesterFilter, setSemesterFilter] = useState<string>('ALL')
  const [mapelFilter, setMapelFilter] = useState<string>('ALL')
  const [searchQuery, setSearchQuery] = useState('')
  const [alokasiKelas, setAlokasiKelas] = useState<string>('ALL')
  const [holidayYear, setHolidayYear] = useState<string>(
    LIBUR_NASIONAL_DATA[0].tahunAjaran,
  )

  useEffect(() => {
    let active = true
    Promise.all([loadKurikulumDataset(), loadStrukturAlokasi()])
      .then(([kurikulumData, alokasiData]) => {
        if (!active) return
        setItems(kurikulumData)
        setAlokasi(alokasiData)
        setLoading(false)
      })
      .catch((err) => {
        if (!active) return
        setError(err instanceof Error ? err.message : 'Gagal memuat data kurikulum.')
        setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  const kelasOptions = useMemo(() => {
    const unique = Array.from(new Set(items.map((i) => i.Kelas))).sort((a, b) => a - b)
    return unique
  }, [items])

  const mapelOptions = useMemo(() => {
    const filteredByKelas =
      kelasFilter === 'ALL'
        ? items
        : items.filter((i) => String(i.Kelas) === kelasFilter)
    return Array.from(
      new Set(filteredByKelas.map((i) => i['Mata Pelajaran']).filter(Boolean)),
    ).sort((a, b) => a.localeCompare(b, 'id'))
  }, [items, kelasFilter])

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return items.filter((item) => {
      if (kelasFilter !== 'ALL' && String(item.Kelas) !== kelasFilter) return false
      if (semesterFilter !== 'ALL' && item.Semester !== semesterFilter) return false
      if (mapelFilter !== 'ALL' && item['Mata Pelajaran'] !== mapelFilter) return false
      if (!q) return true
      const tpJoined = (item.Data_Tujuan?.tujuan_pembelajaran ?? []).join(' ').toLowerCase()
      const fokusJoined = (item.Fokus_Materi ?? []).join(' ').toLowerCase()
      return (
        item['Materi Pokok'].toLowerCase().includes(q) ||
        item['Mata Pelajaran'].toLowerCase().includes(q) ||
        (item.Elemen ?? '').toLowerCase().includes(q) ||
        (item['Capaian Pembelajaran'] ?? '').toLowerCase().includes(q) ||
        tpJoined.includes(q) ||
        fokusJoined.includes(q)
      )
    })
  }, [items, kelasFilter, semesterFilter, mapelFilter, searchQuery])

  const filteredAlokasi = useMemo(() => {
    if (!alokasi) return []
    if (alokasiKelas === 'ALL') return alokasi.alokasi
    return alokasi.alokasi.filter((row) => String(row.kelas) === alokasiKelas)
  }, [alokasi, alokasiKelas])

  const activeHolidayBlock = useMemo(
    () =>
      LIBUR_NASIONAL_DATA.find((b) => b.tahunAjaran === holidayYear) ??
      LIBUR_NASIONAL_DATA[0],
    [holidayYear],
  )

  return (
    <div className="space-y-5 animate-fade-in">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--color-ink)]">
            Kurikulum CP, TP &amp; ATP
          </h1>
          <p className="mt-1 text-sm text-[var(--color-ink-muted)]">
            Master Kurikulum Merdeka ({alokasi?.versi ?? 'KM-SD-2026-R2'}):{' '}
            <strong className="font-mono-num text-[var(--color-ink)]">
              {items.length}
            </strong>{' '}
            topik CP/TP/ATP, struktur alokasi JP, dan kalender libur nasional.
          </p>
        </div>

        <div className="inline-flex flex-wrap rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] p-1">
          <button
            id="kurikulum-tab-cp"
            type="button"
            onClick={() => setTab('cp-tp-atp')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              tab === 'cp-tp-atp'
                ? 'bg-[var(--color-brand)] text-[var(--color-brand-ink)]'
                : 'text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
            }`}
          >
            <Icon name="layers" size={14} className="h-3.5 w-3.5" />
            CP / TP / ATP
          </button>
          <button
            id="kurikulum-tab-prota"
            type="button"
            onClick={() => setTab('prota-promes')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              tab === 'prota-promes'
                ? 'bg-[var(--color-brand)] text-[var(--color-brand-ink)]'
                : 'text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
            }`}
          >
            <Icon name="clock" size={14} className="h-3.5 w-3.5" />
            Prota &amp; Promes
          </button>
          <button
            id="kurikulum-tab-alokasi"
            type="button"
            onClick={() => setTab('alokasi')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              tab === 'alokasi'
                ? 'bg-[var(--color-brand)] text-[var(--color-brand-ink)]'
                : 'text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
            }`}
          >
            <Icon name="clock" size={14} className="h-3.5 w-3.5" />
            Alokasi JP
          </button>
          <button
            id="kurikulum-tab-libur"
            type="button"
            onClick={() => setTab('libur')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              tab === 'libur'
                ? 'bg-[var(--color-brand)] text-[var(--color-brand-ink)]'
                : 'text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
            }`}
          >
            <Icon name="calendar" size={14} className="h-3.5 w-3.5" />
            Libur Nasional
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          {error}
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center gap-3 rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface)] py-16 text-sm text-[var(--color-ink-muted)]">
          <div className="h-4 w-4 animate-spin rounded-full border-2 border-[var(--color-brand)] border-t-transparent" />
          Memuat daftar Kurikulum CP / TP / ATP...
        </div>
      ) : (
        <>
          {tab === 'cp-tp-atp' && (
            <div className="space-y-4">
              <div className="flex flex-col gap-3 rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface)] p-4 shadow-xs lg:flex-row lg:items-center">
                <div className="relative flex-1">
                  <Icon name="search" size={16} className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--color-ink-subtle)]" />
                  <input
                    id="search-kurikulum-input"
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari materi pokok, elemen, CP, TP, atau fokus materi..."
                    className="w-full rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] py-2 pr-3.5 pl-9 text-sm text-[var(--color-ink)] outline-none focus:border-[var(--color-brand)]"
                  />
                </div>

                <div className="flex flex-wrap gap-2">
                  <select
                    aria-label="Filter kelas kurikulum"
                    value={kelasFilter}
                    onChange={(e) => {
                      setKelasFilter(e.target.value)
                      setMapelFilter('ALL')
                    }}
                    className="rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] px-3 py-2 text-xs font-semibold text-[var(--color-ink)] outline-none"
                  >
                    <option value="ALL">Semua Kelas</option>
                    {kelasOptions.map((k) => (
                      <option key={k} value={String(k)}>
                        Kelas {k}
                      </option>
                    ))}
                  </select>

                  <select
                    aria-label="Filter semester"
                    value={semesterFilter}
                    onChange={(e) => setSemesterFilter(e.target.value)}
                    className="rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] px-3 py-2 text-xs font-semibold text-[var(--color-ink)] outline-none"
                  >
                    <option value="ALL">Semua Semester</option>
                    <option value="Ganjil (1)">Ganjil (1)</option>
                    <option value="Genap (2)">Genap (2)</option>
                  </select>

                  <select
                    aria-label="Filter mata pelajaran"
                    value={mapelFilter}
                    onChange={(e) => setMapelFilter(e.target.value)}
                    className="max-w-[230px] rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] px-3 py-2 text-xs font-semibold text-[var(--color-ink)] outline-none"
                  >
                    <option value="ALL">Semua Mapel ({mapelOptions.length})</option>
                    {mapelOptions.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <p className="text-xs text-[var(--color-ink-subtle)]">
                Menampilkan{' '}
                <strong className="font-mono-num text-[var(--color-ink)]">
                  {Math.min(filteredItems.length, 40)}
                </strong>{' '}
                dari{' '}
                <strong className="font-mono-num text-[var(--color-ink)]">
                  {filteredItems.length}
                </strong>{' '}
                topik cocok. Gunakan filter Kelas / Mapel / kata kunci untuk mempersempit.
              </p>

              <div className="space-y-4">
                {filteredItems.slice(0, 40).map((item) => {
                  const tujuanList = item.Data_Tujuan?.tujuan_pembelajaran ?? []
                  const atp = item.Data_ATP
                  const fokusList = item.Data_Fokus ?? []
                  return (
                    <article
                      key={item.ID_Kurikulum}
                      className="rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface)] p-5 shadow-xs"
                    >
                      <div className="flex flex-col gap-3 border-b border-[var(--color-line)] pb-3.5 sm:flex-row sm:items-start sm:justify-between">
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
                            <span className="rounded-md bg-[var(--color-brand-soft)] px-2 py-0.5 text-[var(--color-brand)]">
                              {item['Mata Pelajaran']}
                            </span>
                            <span className="rounded-md bg-[var(--color-surface-muted)] px-2 py-0.5 text-[var(--color-ink-muted)]">
                              Kelas {item.Kelas} · Fase {item.Fase}
                            </span>
                            <span className="rounded-md bg-[var(--color-surface-muted)] px-2 py-0.5 text-[var(--color-ink-muted)]">
                              {item.Semester}
                            </span>
                            {atp?.alokasi_jp && (
                              <span className="font-mono-num rounded-md bg-[var(--color-surface-muted)] px-2 py-0.5 text-[var(--color-ink)]">
                                {atp.alokasi_jp} JP
                                {atp.minggu_mulai && atp.minggu_selesai
                                  ? ` · Mg ${atp.minggu_mulai}-${atp.minggu_selesai}`
                                  : ''}
                              </span>
                            )}
                          </div>
                          <h2 className="mt-2 text-lg font-bold text-[var(--color-ink)]">
                            {item['Materi Pokok']}
                          </h2>
                          <p className="font-mono-num mt-0.5 text-[11px] text-[var(--color-ink-subtle)]">
                            {item.ID_Kurikulum}
                            {atp?.kode_atp ? ` · ${atp.kode_atp}` : ''}
                            {item.Elemen ? ` · Elemen: ${item.Elemen}` : ''}
                          </p>
                        </div>

                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => onSendToRpm(item)}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--color-brand)] px-3 py-1.5 text-xs font-semibold text-[var(--color-brand-ink)] transition hover:bg-[var(--color-brand-hover)]"
                          >
                            <Icon name="sparkles" size={14} className="h-3.5 w-3.5" />
                            Pakai ke RPM
                          </button>
                          <button
                            type="button"
                            onClick={() => onSendToBankSoal(item)}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--color-line)] px-3 py-1.5 text-xs font-semibold text-[var(--color-ink)] transition hover:bg-[var(--color-surface-muted)]"
                          >
                            <Icon name="bookMarked" size={14} className="h-3.5 w-3.5" />
                            Buat Soal
                          </button>
                        </div>
                      </div>

                      <div className="mt-3.5 grid grid-cols-1 gap-4 lg:grid-cols-12">
                        <div className="space-y-3 lg:col-span-6">
                          {item['Capaian Pembelajaran'] && (
                            <div>
                              <h3 className="text-[11px] font-bold tracking-wide text-[var(--color-ink-subtle)] uppercase">
                                Capaian Pembelajaran (CP)
                              </h3>
                              <p className="mt-1 text-xs leading-relaxed text-[var(--color-ink-muted)]">
                                {item['Capaian Pembelajaran']}
                              </p>
                            </div>
                          )}

                          {item.Referensi?.sumber_cp && (
                            <p className="text-[11px] text-[var(--color-ink-subtle)]">
                              Sumber: {item.Referensi.sumber_cp}
                            </p>
                          )}
                        </div>

                        <div className="space-y-3 lg:col-span-6">
                          {tujuanList.length > 0 && (
                            <div>
                              <h3 className="text-[11px] font-bold tracking-wide text-[var(--color-ink-subtle)] uppercase">
                                Tujuan Pembelajaran (TP / ATP)
                              </h3>
                              <ol className="mt-1 list-decimal space-y-1 pl-4 text-xs leading-relaxed text-[var(--color-ink)]">
                                {tujuanList.map((tp, idx) => (
                                  <li key={idx}>{tp}</li>
                                ))}
                              </ol>
                            </div>
                          )}

                          {fokusList.length > 0 && (
                            <div>
                              <h3 className="text-[11px] font-bold tracking-wide text-[var(--color-ink-subtle)] uppercase">
                                Fokus Materi &amp; Estimasi JP
                              </h3>
                              <div className="mt-1.5 flex flex-wrap gap-1.5">
                                {fokusList.map((f, idx) => (
                                  <span
                                    key={f.kode_fokus ?? idx}
                                    className="rounded-lg border border-[var(--color-line)] bg-[var(--color-canvas)] px-2.5 py-1 text-[11px] text-[var(--color-ink-muted)]"
                                  >
                                    {f.fokus}
                                    {f.estimasi_jp ? ` (${f.estimasi_jp} JP)` : ''}
                                  </span>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    </article>
                  )
                })}
              </div>
            </div>
          )}

          {tab === 'prota-promes' && alokasi && (
            <section className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] p-4">
                <div className="text-xs text-[var(--color-ink-muted)]">
                  Distribusi Program Tahunan (Prota) &amp; Program Semester (Promes) per
                  mata pelajaran.
                </div>
                <div className="flex items-center gap-2">
                  <select
                    aria-label="Filter kelas Prota Promes"
                    value={alokasiKelas}
                    onChange={(e) => setAlokasiKelas(e.target.value)}
                    className="rounded-lg border border-[var(--color-line)] bg-[var(--color-canvas)] px-3 py-1.5 text-xs font-semibold text-[var(--color-ink)] outline-none"
                  >
                    <option value="ALL">Semua Kelas (1–6)</option>
                    {[1, 2, 3, 4, 5, 6].map((k) => (
                      <option key={k} value={String(k)}>
                        Kelas {k}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="no-print rounded-lg border border-[var(--color-line)] px-3 py-1.5 text-xs font-semibold text-[var(--color-ink)] hover:bg-[var(--color-surface-muted)]"
                  >
                    Cetak
                  </button>
                </div>
              </div>

              <div className="space-y-3">
                {filteredAlokasi.map((row, idx) => {
                  const sem1 = row.distribusi_topik?.semester_1 ?? []
                  const sem2 = row.distribusi_topik?.semester_2 ?? []
                  return (
                    <article
                      key={`prota-${row.kelas}-${row.mata_pelajaran}-${idx}`}
                      className="rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-line)] pb-2.5">
                        <div>
                          <h2 className="text-sm font-bold text-[var(--color-ink)]">
                            {row.mata_pelajaran} — Kelas {row.kelas} (Fase {row.fase})
                          </h2>
                          <p className="font-mono-num text-[11px] text-[var(--color-ink-subtle)]">
                            {row.jp_per_minggu} JP/minggu · Total {row.jp_per_tahun} JP/tahun
                          </p>
                        </div>
                        <span className="rounded border border-[var(--color-line)] bg-[var(--color-surface-muted)] px-2 py-0.5 text-[11px] font-medium">
                          {row.status}
                        </span>
                      </div>

                      <div className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-2">
                        <div>
                          <p className="mb-1.5 text-[11px] font-bold tracking-wide text-[var(--color-ink-subtle)] uppercase">
                            Semester 1 ({row.semester_1?.jp ?? 0} JP ·{' '}
                            {row.semester_1?.minggu_efektif ?? 18} Mg)
                          </p>
                          {sem1.length === 0 ? (
                            <p className="text-xs text-[var(--color-ink-subtle)]">
                              Mengacu daftar ATP Semester Ganjil pada tab CP / TP / ATP.
                            </p>
                          ) : (
                            <ol className="list-decimal space-y-1 pl-4 text-xs text-[var(--color-ink-muted)]">
                              {sem1.map((t) => (
                                <li key={`${t.urutan}-${t.materi_pokok}`}>
                                  <span className="font-medium text-[var(--color-ink)]">
                                    {t.materi_pokok}
                                  </span>{' '}
                                  <span className="font-mono-num text-[11px]">
                                    ({t.jp} JP)
                                  </span>
                                </li>
                              ))}
                            </ol>
                          )}
                        </div>
                        <div>
                          <p className="mb-1.5 text-[11px] font-bold tracking-wide text-[var(--color-ink-subtle)] uppercase">
                            Semester 2 ({row.semester_2?.jp ?? 0} JP ·{' '}
                            {row.semester_2?.minggu_efektif ?? 18} Mg)
                          </p>
                          {sem2.length === 0 ? (
                            <p className="text-xs text-[var(--color-ink-subtle)]">
                              Mengacu daftar ATP Semester Genap pada tab CP / TP / ATP.
                            </p>
                          ) : (
                            <ol className="list-decimal space-y-1 pl-4 text-xs text-[var(--color-ink-muted)]">
                              {sem2.map((t) => (
                                <li key={`${t.urutan}-${t.materi_pokok}`}>
                                  <span className="font-medium text-[var(--color-ink)]">
                                    {t.materi_pokok}
                                  </span>{' '}
                                  <span className="font-mono-num text-[11px]">
                                    ({t.jp} JP)
                                  </span>
                                </li>
                              ))}
                            </ol>
                          )}
                        </div>
                      </div>
                    </article>
                  )
                })}
              </div>
            </section>
          )}

          {tab === 'alokasi' && alokasi && (
            <section className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface)] p-4 shadow-xs">
                <div className="text-xs text-[var(--color-ink-muted)]">
                  Versi <strong className="font-mono-num text-[var(--color-ink)]">{alokasi.versi}</strong> · 1 JP ={' '}
                  <strong className="font-mono-num text-[var(--color-ink)]">{alokasi.jp_menit} menit</strong>
                </div>
                <select
                  aria-label="Filter kelas alokasi JP"
                  value={alokasiKelas}
                  onChange={(e) => setAlokasiKelas(e.target.value)}
                  className="rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] px-3 py-1.5 text-xs font-semibold text-[var(--color-ink)] outline-none"
                >
                  <option value="ALL">Semua Kelas (1–6)</option>
                  {[1, 2, 3, 4, 5, 6].map((k) => (
                    <option key={k} value={String(k)}>
                      Kelas {k}
                    </option>
                  ))}
                </select>
              </div>

              <div className="overflow-hidden rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface)] shadow-xs">
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-[var(--color-line)] bg-[var(--color-canvas)] text-xs font-semibold text-[var(--color-ink-subtle)] uppercase">
                        <th className="px-4 py-3">Kelas</th>
                        <th className="px-4 py-3">Mata Pelajaran</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3 text-center">JP/Mg</th>
                        <th className="px-4 py-3 text-center">Sem 1</th>
                        <th className="px-4 py-3 text-center">Sem 2</th>
                        <th className="px-4 py-3 text-center">Total/Thn</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--color-line)]">
                      {filteredAlokasi.map((row, idx) => (
                        <tr key={`${row.kelas}-${row.mata_pelajaran}-${idx}`}>
                          <td className="font-mono-num whitespace-nowrap px-4 py-2.5 text-xs font-semibold">
                            Kls {row.kelas} (Fase {row.fase})
                          </td>
                          <td className="px-4 py-2.5 font-medium text-[var(--color-ink)]">
                            {row.mata_pelajaran}
                          </td>
                          <td className="px-4 py-2.5 text-xs text-[var(--color-ink-muted)]">
                            {row.status}
                          </td>
                          <td className="font-mono-num px-4 py-2.5 text-center text-xs">
                            {row.jp_per_minggu}
                          </td>
                          <td className="font-mono-num px-4 py-2.5 text-center text-xs text-[var(--color-ink-muted)]">
                            {row.semester_1 ? `${row.semester_1.jp} JP` : '—'}
                          </td>
                          <td className="font-mono-num px-4 py-2.5 text-center text-xs text-[var(--color-ink-muted)]">
                            {row.semester_2 ? `${row.semester_2.jp} JP` : '—'}
                          </td>
                          <td className="font-mono-num px-4 py-2.5 text-center text-xs font-bold text-[var(--color-brand)]">
                            {row.jp_per_tahun} JP
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </section>
          )}

          {tab === 'libur' && (
            <section className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface)] p-4 shadow-xs">
                <div className="text-xs text-[var(--color-ink-muted)]">
                  Sumber: <strong className="text-[var(--color-ink)]">{activeHolidayBlock.sumber}</strong>
                </div>
                <select
                  aria-label="Pilih tahun ajaran"
                  value={holidayYear}
                  onChange={(e) => setHolidayYear(e.target.value)}
                  className="rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] px-3 py-1.5 text-xs font-semibold text-[var(--color-ink)] outline-none"
                >
                  {LIBUR_NASIONAL_DATA.map((b) => (
                    <option key={b.tahunAjaran} value={b.tahunAjaran}>
                      Tahun Ajaran {b.tahunAjaran}
                    </option>
                  ))}
                </select>
              </div>

              <div className="overflow-hidden rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface)] shadow-xs">
                <ul className="divide-y divide-[var(--color-line)]">
                  {activeHolidayBlock.hari.map((item) => (
                    <li
                      key={`${item.tanggal}-${item.nama}`}
                      className="flex items-center justify-between gap-3 px-4 py-3 text-sm"
                    >
                      <div>
                        <p className="font-semibold text-[var(--color-ink)]">{item.nama}</p>
                        <p className="font-mono-num text-xs text-[var(--color-ink-subtle)]">
                          {formatIndonesianDate(item.tanggal)}
                        </p>
                      </div>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          item.jenis === 'nasional'
                            ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                            : 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                        }`}
                      >
                        {item.jenis === 'nasional' ? 'Libur Nasional' : 'Cuti Bersama'}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          )}
        </>
      )}
    </div>
  )
}
