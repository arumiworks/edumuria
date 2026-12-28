import {
  Activity,
  Award,
  BookOpen,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  Layers,
  Loader2,
  Mail,
  RefreshCw,
  Search,
  Users,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import {
  fetchSchoolLegacyArchive,
  type GlobalLegacySummaryBundle,
  type SchoolLegacyArchiveBundle,
} from '../../services/r2Storage'
import type { UserProfile } from '../../types/muria'
import { formatIndonesianDate } from '../../utils/format'

type ArchiveTab =
  | 'pengesahan'
  | 'supervisi'
  | 'kepsek'
  | 'kokurikuler'
  | 'aktivitas'
  | 'guru'
  | 'pesan'

interface ArsipSekolahModuleProps {
  profile: UserProfile
  activeNpsn?: string
  isSuperAdmin: boolean
  globalSummary: GlobalLegacySummaryBundle | null
}

export function ArsipSekolahModule({
  profile,
  activeNpsn,
  isSuperAdmin,
  globalSummary,
}: ArsipSekolahModuleProps) {
  const targetNpsn = (activeNpsn || profile.npsn || '').trim()
  const [tab, setTab] = useState<ArchiveTab>('pengesahan')
  const [search, setSearch] = useState('')
  const [visibleCount, setVisibleCount] = useState(40)
  const [archiveState, setArchiveState] = useState<{
    npsn: string
    data: SchoolLegacyArchiveBundle | null
  }>({ npsn: '', data: null })

  const canReadArchive = isSuperAdmin || profile.role === 'Kepala Sekolah'
  const loading = Boolean(targetNpsn) && archiveState.npsn !== targetNpsn
  const archive = archiveState.npsn === targetNpsn ? archiveState.data : null

  useEffect(() => {
    if (!targetNpsn || !canReadArchive) return
    let active = true
    fetchSchoolLegacyArchive(targetNpsn)
      .then((res) => {
        if (!active) return
        setArchiveState({ npsn: targetNpsn, data: res })
        setVisibleCount(40)
      })
      .catch(() => {
        if (!active) return
        setArchiveState({ npsn: targetNpsn, data: null })
      })
    return () => {
      active = false
    }
  }, [targetNpsn, canReadArchive])

  const filteredPengesahan = useMemo(() => {
    const list = archive?.pengesahanDokumen ?? []
    const q = search.trim().toLowerCase()
    if (!q) return list
    return list.filter(
      (item) =>
        item.judul.toLowerCase().includes(q) ||
        (item.guruNama ?? '').toLowerCase().includes(q) ||
        (item.mapel ?? '').toLowerCase().includes(q) ||
        (item.kelas ?? '').toLowerCase().includes(q) ||
        (item.kode ?? '').toLowerCase().includes(q) ||
        (item.status ?? '').toLowerCase().includes(q),
    )
  }, [archive, search])

  const filteredPrincipalRecords = useMemo(() => {
    const list = archive?.principalRecords ?? []
    const q = search.trim().toLowerCase()
    if (!q) return list
    return list.filter(
      (item) =>
        item.entity.toLowerCase().includes(q) ||
        item.id.toLowerCase().includes(q) ||
        (item.createdByName ?? '').toLowerCase().includes(q),
    )
  }, [archive, search])

  const filteredAssessments = useMemo(() => {
    const list = archive?.supervisionAssessments ?? []
    const q = search.trim().toLowerCase()
    if (!q) return list
    return list.filter(
      (item) =>
        (item.teacherName ?? '').toLowerCase().includes(q) ||
        (item.instrumentType ?? '').toLowerCase().includes(q) ||
        (item.predicate ?? '').toLowerCase().includes(q),
    )
  }, [archive, search])

  const transferList = useMemo(() => {
    if (archive && targetNpsn) return archive.transferRequests
    return globalSummary?.transferRequests ?? []
  }, [archive, targetNpsn, globalSummary])

  const adminMessageList = useMemo(() => {
    if (archive && targetNpsn) return archive.adminMessages
    return globalSummary?.adminMessages ?? []
  }, [archive, targetNpsn, globalSummary])

  const tabs: Array<{ id: ArchiveTab; label: string; count: number; icon: typeof FileText }> = [
    {
      id: 'pengesahan',
      label: 'Pengesahan Digital',
      count: archive?.pengesahanDokumen.length ?? (isSuperAdmin ? globalSummary?.totals.pengesahan ?? 0 : 0),
      icon: CheckCircle2,
    },
    {
      id: 'supervisi',
      label: 'Supervisi Akademik',
      count:
        (archive?.supervisionPrograms.length ?? 0) +
        (archive?.supervisionAssessments.length ??
          (isSuperAdmin ? globalSummary?.totals.supervisionAssessments ?? 0 : 0)),
      icon: ClipboardCheck,
    },
    {
      id: 'kepsek',
      label: 'Dokumen Kepsek',
      count: archive?.principalRecords.length ?? (isSuperAdmin ? globalSummary?.totals.principalRecords ?? 0 : 0),
      icon: FileText,
    },
    {
      id: 'kokurikuler',
      label: 'Kokurikuler',
      count: archive?.cocurricularPlans.length ?? (isSuperAdmin ? globalSummary?.totals.cocurricularPlans ?? 0 : 0),
      icon: Layers,
    },
    {
      id: 'aktivitas',
      label: 'Aktivitas Harian',
      count:
        archive?.dailyActivity.totalRecords ??
        (isSuperAdmin ? globalSummary?.totals.dailyActivityRecords ?? 0 : 0),
      icon: Activity,
    },
    {
      id: 'guru',
      label: 'Direktori Guru',
      count: archive?.members.length ?? 0,
      icon: Users,
    },
    {
      id: 'pesan',
      label: 'Mutasi & Pesan Admin',
      count: transferList.length + adminMessageList.length,
      icon: Mail,
    },
  ]

  if (!canReadArchive) {
    return (
      <div className="rounded-2xl border border-dashed border-[var(--color-line)] bg-[var(--color-surface)] p-8 text-center">
        <p className="text-sm font-semibold text-[var(--color-ink)]">Akses arsip dibatasi</p>
        <p className="mt-1 text-xs text-[var(--color-ink-muted)]">
          Arsip sekolah hanya terbuka untuk Kepala Sekolah dan Super Admin.
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-5 animate-fade-in">
      <div className="flex flex-col gap-3 border-b border-[var(--color-line)] pb-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold tracking-wider text-[var(--color-ink-subtle)] uppercase">
            Arsip Terpadu Sekolah · Data Historis Lengkap
          </p>
          <h1 className="mt-0.5 text-2xl font-bold tracking-tight text-[var(--color-ink)]">
            Arsip, Pengesahan &amp; Supervisi Sekolah
          </h1>
          <p className="mt-1 text-sm text-[var(--color-ink-muted)]">
            {targetNpsn
              ? `Menampilkan seluruh arsip sekolah ${archive?.institution?.nama || profile.namaSekolah || `NPSN ${targetNpsn}`} (${targetNpsn}) yang telah disinkronkan.`
              : 'Pilih satu sekolah pada filter bilah atas untuk menelusuri seluruh pengesahan, supervisi, kokurikuler, dan rekam aktivitas guru.'}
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
              setVisibleCount(40)
            }}
            placeholder="Cari judul, guru, kode, status..."
            className="min-h-[40px] w-full rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] py-1.5 pr-3 pl-9 text-xs outline-none focus:border-[var(--color-ink)]"
          />
        </div>
      </div>

      {/* Sub-tabs */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {tabs.map((item) => {
          const IconComp = item.icon
          const active = tab === item.id
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setTab(item.id)
                setVisibleCount(40)
              }}
              className={`inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition ${
                active
                  ? 'border-[var(--color-brand)] bg-[var(--color-brand)] text-[var(--color-brand-ink)]'
                  : 'border-[var(--color-line)] bg-[var(--color-surface)] text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
              }`}
            >
              <IconComp className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{item.label}</span>
              <span className="font-mono-num rounded bg-black/10 px-1.5 py-0.5 text-[10px]">
                {item.count.toLocaleString('id-ID')}
              </span>
            </button>
          )
        })}
      </div>

      {!targetNpsn && tab !== 'pesan' ? (
        <div className="rounded-2xl border border-dashed border-[var(--color-line)] bg-[var(--color-surface)] p-8 text-center">
          <Building2 className="mx-auto h-7 w-7 text-[var(--color-ink-subtle)]" />
          <p className="mt-2 text-sm font-semibold text-[var(--color-ink)]">
            Pilih Sekolah dari Filter Atas
          </p>
          <p className="mt-1 text-xs text-[var(--color-ink-muted)]">
            Total lintas {globalSummary?.totals.schools ?? 168} sekolah:{' '}
            {(globalSummary?.totals.pengesahan ?? 0).toLocaleString('id-ID')} pengesahan digital ·{' '}
            {(globalSummary?.totals.principalRecords ?? 0).toLocaleString('id-ID')} dokumen kepsek ·{' '}
            {(globalSummary?.totals.supervisionAssessments ?? 0).toLocaleString('id-ID')} supervisi ·{' '}
            {(globalSummary?.totals.dailyActivityRecords ?? 0).toLocaleString('id-ID')} aktivitas harian.
          </p>
        </div>
      ) : loading ? (
        <div className="flex items-center justify-center gap-2 rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface)] py-16 text-xs text-[var(--color-ink-muted)]">
          <Loader2 className="h-4 w-4 animate-spin" />
          Memuat arsip lengkap sekolah...
        </div>
      ) : (
        <>
          {/* TAB: PENGESAHAN DIGITAL */}
          {tab === 'pengesahan' && (
            <section className="overflow-hidden rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface)]">
              <div className="border-b border-[var(--color-line)] px-4 py-3 text-xs font-semibold text-[var(--color-ink-subtle)] uppercase">
                Daftar Pengesahan Dokumen ({filteredPengesahan.length.toLocaleString('id-ID')})
              </div>
              {filteredPengesahan.length === 0 ? (
                <p className="py-12 text-center text-xs text-[var(--color-ink-muted)]">
                  Belum ada catatan pengesahan dokumen untuk sekolah ini.
                </p>
              ) : (
                <>
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-left text-xs">
                      <thead>
                        <tr className="border-b border-[var(--color-line)] bg-[var(--color-canvas)] font-semibold text-[var(--color-ink-subtle)] uppercase">
                          <th className="px-4 py-3">Dokumen</th>
                          <th className="px-4 py-3">Guru &amp; Kelas</th>
                          <th className="px-4 py-3">Kode</th>
                          <th className="px-4 py-3">Status &amp; Pengesah</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--color-line)]">
                        {filteredPengesahan.slice(0, visibleCount).map((item) => (
                          <tr key={item.id}>
                            <td className="px-4 py-3">
                              <p className="font-semibold text-[var(--color-ink)]">{item.judul}</p>
                              <p className="text-[11px] text-[var(--color-ink-subtle)]">
                                {[item.mapel, item.subjudul, item.tahunAjaran]
                                  .filter(Boolean)
                                  .join(' · ')}
                              </p>
                            </td>
                            <td className="px-4 py-3">
                              <p className="font-medium text-[var(--color-ink)]">
                                {item.guruNama || item.ownerUsername || '—'}
                              </p>
                              <p className="text-[11px] text-[var(--color-ink-subtle)]">
                                {[item.kelas, item.semester ? `Sem ${item.semester}` : '']
                                  .filter(Boolean)
                                  .join(' · ')}
                              </p>
                            </td>
                            <td className="font-mono-num whitespace-nowrap px-4 py-3 text-[11px] text-[var(--color-ink-muted)]">
                              {item.kode || '—'}
                            </td>
                            <td className="px-4 py-3">
                              <span className="inline-flex rounded-md border border-[var(--color-line)] bg-[var(--color-canvas)] px-2 py-0.5 text-[10px] font-semibold uppercase">
                                {item.status || 'tercatat'}
                              </span>
                              {item.disahkanOleh && (
                                <p className="mt-1 text-[11px] text-[var(--color-ink-subtle)]">
                                  Oleh: {item.disahkanOleh}
                                </p>
                              )}
                              {item.diajukanPada && (
                                <p className="font-mono-num text-[10px] text-[var(--color-ink-subtle)]">
                                  {formatIndonesianDate(item.diajukanPada.slice(0, 10))}
                                </p>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {filteredPengesahan.length > visibleCount && (
                    <div className="border-t border-[var(--color-line)] p-3 text-center">
                      <button
                        type="button"
                        onClick={() => setVisibleCount((prev) => prev + 50)}
                        className="rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] px-4 py-2 text-xs font-semibold text-[var(--color-ink)] hover:bg-[var(--color-surface-muted)]"
                      >
                        Tampilkan lebih banyak ({visibleCount} / {filteredPengesahan.length})
                      </button>
                    </div>
                  )}
                </>
              )}
            </section>
          )}

          {/* TAB: SUPERVISI AKADEMIK */}
          {tab === 'supervisi' && (
            <div className="space-y-4">
              {(archive?.supervisionPrograms.length ?? 0) > 0 && (
                <section className="rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface)] p-5">
                  <h2 className="text-sm font-bold text-[var(--color-ink)]">
                    Program Supervisi Akademik ({archive?.supervisionPrograms.length})
                  </h2>
                  <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
                    {archive?.supervisionPrograms.map((prog) => (
                      <div
                        key={prog.id}
                        className="rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] p-3.5 text-xs"
                      >
                        <p className="font-semibold text-[var(--color-ink)]">
                          TA {prog.academicYear} · {prog.place}
                        </p>
                        <p className="mt-1 text-[var(--color-ink-muted)]">
                          Supervisor: {prog.supervisorName}
                          {prog.supervisorNip ? ` (NIP ${prog.supervisorNip})` : ''}
                        </p>
                        <p className="mt-1 text-[11px] text-[var(--color-ink-subtle)]">
                          Instrumen: {(prog.instruments ?? []).join(', ') || '—'} ·{' '}
                          {prog.teacherUsernames?.length ?? 0} guru
                        </p>
                        {prog.notes && (
                          <p className="mt-1.5 text-[var(--color-ink-muted)]">{prog.notes}</p>
                        )}
                      </div>
                    ))}
                  </div>
                </section>
              )}

              <section className="overflow-hidden rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface)]">
                <div className="border-b border-[var(--color-line)] px-4 py-3 text-xs font-semibold text-[var(--color-ink-subtle)] uppercase">
                  Hasil Penilaian Supervisi ({filteredAssessments.length})
                </div>
                {filteredAssessments.length === 0 ? (
                  <p className="py-12 text-center text-xs text-[var(--color-ink-muted)]">
                    Belum ada hasil penilaian supervisi untuk sekolah ini.
                  </p>
                ) : (
                  <ul className="divide-y divide-[var(--color-line)]">
                    {filteredAssessments.map((item) => (
                      <li key={item.id} className="space-y-1.5 px-4 py-3.5 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <Award className="h-4 w-4 text-[var(--color-brand)]" />
                            <span className="text-sm font-bold text-[var(--color-ink)]">
                              {item.teacherName || item.teacherUsername}
                            </span>
                            <span className="rounded border border-[var(--color-line)] bg-[var(--color-canvas)] px-2 py-0.5 text-[10px] font-semibold uppercase">
                              {item.instrumentType}
                            </span>
                          </div>
                          <div className="font-mono-num flex items-center gap-2 font-bold text-[var(--color-ink)]">
                            <span>
                              {item.earned}/{item.maximum} ({Math.round(item.percentage ?? 0)}%)
                            </span>
                            <span className="rounded-md bg-[var(--color-brand)] px-2 py-0.5 text-[10px] text-[var(--color-brand-ink)]">
                              {item.predicate || item.status}
                            </span>
                          </div>
                        </div>
                        {item.generalNotes && (
                          <p className="text-[var(--color-ink-muted)]">
                            <strong>Catatan Supervisor:</strong> {item.generalNotes}
                          </p>
                        )}
                        {item.adminRecommendation && (
                          <p className="text-[var(--color-ink-muted)]">
                            <strong>Rekomendasi:</strong> {item.adminRecommendation}
                          </p>
                        )}
                        {item.teacherResponse && (
                          <p className="text-[var(--color-ink-subtle)]">
                            <strong>Tanggapan Guru:</strong> {item.teacherResponse}
                          </p>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
          )}

          {/* TAB: DOKUMEN KEPALA SEKOLAH */}
          {tab === 'kepsek' && (
            <section className="overflow-hidden rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface)]">
              <div className="border-b border-[var(--color-line)] px-4 py-3 text-xs font-semibold text-[var(--color-ink-subtle)] uppercase">
                Dokumen &amp; Snapshot Kepala Sekolah ({filteredPrincipalRecords.length})
              </div>
              {filteredPrincipalRecords.length === 0 ? (
                <p className="py-12 text-center text-xs text-[var(--color-ink-muted)]">
                  Belum ada dokumen Kepala Sekolah tersimpan.
                </p>
              ) : (
                <ul className="divide-y divide-[var(--color-line)]">
                  {filteredPrincipalRecords.slice(0, visibleCount).map((rec) => (
                    <li key={rec.id} className="space-y-1.5 px-4 py-3.5 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-[var(--color-ink)]">
                          {rec.entity.replace(/_/g, ' ').toUpperCase()}
                        </span>
                        <span className="font-mono-num text-[11px] text-[var(--color-ink-subtle)]">
                          {rec.updatedAt ? formatIndonesianDate(rec.updatedAt.slice(0, 10)) : ''}
                        </span>
                      </div>
                      <p className="text-[11px] text-[var(--color-ink-subtle)]">
                        ID: {rec.id} {rec.createdByName ? `· Oleh: ${rec.createdByName}` : ''}
                      </p>
                      <details className="rounded-lg border border-[var(--color-line)] bg-[var(--color-canvas)] p-2">
                        <summary className="cursor-pointer text-[11px] font-semibold text-[var(--color-ink)]">
                          Lihat Rincian Data
                        </summary>
                        <pre className="mt-2 max-h-64 overflow-auto text-[11px] text-[var(--color-ink-muted)]">
                          {JSON.stringify(rec.data, null, 2)}
                        </pre>
                      </details>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}

          {/* TAB: KOKURIKULER */}
          {tab === 'kokurikuler' && (
            <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {(archive?.cocurricularPlans.length ?? 0) === 0 ? (
                <div className="col-span-full rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface)] py-12 text-center text-xs text-[var(--color-ink-muted)]">
                  Belum ada rencana kokurikuler tersimpan untuk sekolah ini.
                </div>
              ) : (
                archive?.cocurricularPlans.map((plan) => (
                  <article
                    key={plan.id}
                    className="rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface)] p-4 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2 border-b border-[var(--color-line)] pb-2.5">
                      <h3 className="flex items-center gap-1.5 text-sm font-bold text-[var(--color-ink)]">
                        <BookOpen className="h-4 w-4 text-[var(--color-brand)]" />
                        {plan.className} · TA {plan.academicYear}
                      </h3>
                      <span className="text-[11px] text-[var(--color-ink-subtle)]">
                        {plan.items?.length ?? 0} kegiatan
                      </span>
                    </div>
                    <ul className="mt-3 space-y-2">
                      {(plan.items ?? []).map((it, idx) => (
                        <li
                          key={idx}
                          className="rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] p-2.5"
                        >
                          <p className="font-semibold text-[var(--color-ink)]">
                            {it.activity || it.theme}
                          </p>
                          {it.theme && it.activity && (
                            <p className="text-[11px] text-[var(--color-ink-muted)]">
                              Tema: {it.theme}
                            </p>
                          )}
                          <p className="mt-1 text-[10px] text-[var(--color-ink-subtle)]">
                            {it.targetJpTahunan ? `${it.targetJpTahunan} JP/tahun · ` : ''}
                            {(it.dimensions ?? []).join(', ')}
                          </p>
                        </li>
                      ))}
                    </ul>
                  </article>
                ))
              )}
            </section>
          )}

          {/* TAB: AKTIVITAS HARIAN */}
          {tab === 'aktivitas' && (
            <div className="space-y-4">
              <section className="overflow-hidden rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface)]">
                <div className="border-b border-[var(--color-line)] px-4 py-3 text-xs font-semibold text-[var(--color-ink-subtle)] uppercase">
                  Rekap Aktivitas per Guru ({archive?.dailyActivity.byTeacher.length ?? 0} guru ·{' '}
                  {(archive?.dailyActivity.totalRecords ?? 0).toLocaleString('id-ID')} catatan ·{' '}
                  {archive?.dailyActivity.totalDays ?? 0} hari)
                </div>
                {(archive?.dailyActivity.byTeacher.length ?? 0) === 0 ? (
                  <p className="py-12 text-center text-xs text-[var(--color-ink-muted)]">
                    Belum ada riwayat aktivitas harian untuk sekolah ini.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-left text-xs">
                      <thead>
                        <tr className="border-b border-[var(--color-line)] bg-[var(--color-canvas)] font-semibold text-[var(--color-ink-subtle)] uppercase">
                          <th className="px-4 py-3">Guru</th>
                          <th className="px-4 py-3 text-center">Hari Aktif</th>
                          <th className="px-4 py-3 text-center">Absensi Terisi</th>
                          <th className="px-4 py-3">Aktivitas Terakhir</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--color-line)]">
                        {archive?.dailyActivity.byTeacher.map((t) => (
                          <tr key={t.username}>
                            <td className="px-4 py-3">
                              <p className="font-semibold text-[var(--color-ink)]">{t.fullName}</p>
                              <p className="font-mono-num text-[11px] text-[var(--color-ink-subtle)]">
                                @{t.username}
                              </p>
                            </td>
                            <td className="font-mono-num px-4 py-3 text-center font-bold">
                              {t.activeDays}
                            </td>
                            <td className="font-mono-num px-4 py-3 text-center">
                              {t.attendanceFilledDays}
                            </td>
                            <td className="px-4 py-3">
                              <p className="text-[var(--color-ink)]">{t.lastActivity || '—'}</p>
                              <p className="font-mono-num text-[10px] text-[var(--color-ink-subtle)]">
                                {formatIndonesianDate(t.lastDate)}
                              </p>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </div>
          )}

          {/* TAB: DIREKTORI GURU */}
          {tab === 'guru' && (
            <section className="overflow-hidden rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface)]">
              <div className="border-b border-[var(--color-line)] px-4 py-3 text-xs font-semibold text-[var(--color-ink-subtle)] uppercase">
                Anggota &amp; Pendidik Sekolah ({archive?.members.length ?? 0})
              </div>
              {(archive?.members.length ?? 0) === 0 ? (
                <p className="py-12 text-center text-xs text-[var(--color-ink-muted)]">
                  Belum ada data anggota sekolah.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-[var(--color-line)] bg-[var(--color-canvas)] font-semibold text-[var(--color-ink-subtle)] uppercase">
                        <th className="px-4 py-3">Nama &amp; Username</th>
                        <th className="px-4 py-3">Peran</th>
                        <th className="px-4 py-3">Kelas</th>
                        <th className="px-4 py-3">NIP</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--color-line)]">
                      {archive?.members.map((m) => (
                        <tr key={m.username}>
                          <td className="px-4 py-3">
                            <p className="font-semibold text-[var(--color-ink)]">{m.fullName}</p>
                            <p className="font-mono-num text-[11px] text-[var(--color-ink-subtle)]">
                              @{m.username}
                            </p>
                          </td>
                          <td className="px-4 py-3">{m.role}</td>
                          <td className="px-4 py-3">{m.className || '—'}</td>
                          <td className="font-mono-num px-4 py-3 text-[var(--color-ink-muted)]">
                            {m.nip || '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}

          {/* TAB: MUTASI & PESAN ADMIN */}
          {tab === 'pesan' && (
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              <section className="overflow-hidden rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface)]">
                <div className="flex items-center gap-2 border-b border-[var(--color-line)] px-4 py-3 text-xs font-semibold text-[var(--color-ink-subtle)] uppercase">
                  <RefreshCw className="h-3.5 w-3.5" />
                  Riwayat Pindah Kelas / Instansi ({transferList.length})
                </div>
                {transferList.length === 0 ? (
                  <p className="py-10 text-center text-xs text-[var(--color-ink-muted)]">
                    Belum ada riwayat pengajuan pindah kelas/instansi.
                  </p>
                ) : (
                  <ul className="max-h-[480px] divide-y divide-[var(--color-line)] overflow-y-auto">
                    {transferList.map((trf) => (
                      <li key={trf.id} className="space-y-1 px-4 py-3 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-[var(--color-ink)]">
                            {trf.fullName || trf.requestedBy}
                          </span>
                          <span className="rounded border border-[var(--color-line)] bg-[var(--color-canvas)] px-2 py-0.5 text-[10px] font-semibold uppercase">
                            {trf.status || 'selesai'}
                          </span>
                        </div>
                        <p className="text-[var(--color-ink-muted)]">
                          {trf.namaSekolah} · {trf.dari?.kelasDisplay || '—'} →{' '}
                          {trf.ke?.kelasDisplay || '—'}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section className="overflow-hidden rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface)]">
                <div className="flex items-center gap-2 border-b border-[var(--color-line)] px-4 py-3 text-xs font-semibold text-[var(--color-ink-subtle)] uppercase">
                  <Mail className="h-3.5 w-3.5" />
                  Kotak Pesan Admin ({adminMessageList.length})
                </div>
                {adminMessageList.length === 0 ? (
                  <p className="py-10 text-center text-xs text-[var(--color-ink-muted)]">
                    Belum ada pesan admin untuk sekolah ini.
                  </p>
                ) : (
                  <ul className="max-h-[480px] divide-y divide-[var(--color-line)] overflow-y-auto">
                    {adminMessageList.map((msg) => (
                      <li key={msg.id} className="space-y-1 px-4 py-3 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-[var(--color-ink)]">
                            {msg.guruNama || msg.guru}
                          </span>
                          <span className="font-mono-num text-[10px] text-[var(--color-ink-subtle)]">
                            {msg.createdAt ? formatIndonesianDate(msg.createdAt.slice(0, 10)) : ''}
                          </span>
                        </div>
                        <p className="text-[var(--color-ink-muted)]">{msg.pesan}</p>
                        {msg.balasan && (
                          <p className="rounded-lg border border-[var(--color-line)] bg-[var(--color-canvas)] px-2.5 py-1.5 text-[11px] text-[var(--color-ink)]">
                            <strong>Balasan Admin:</strong> {msg.balasan}
                          </p>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
          )}
        </>
      )}
    </div>
  )
}
