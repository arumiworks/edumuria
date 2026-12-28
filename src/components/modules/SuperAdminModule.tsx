import { Icon, type IconName } from '../ui/Icon'
import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { sendAdminPushNotification } from '../../lib/notifications'
import { loadKudusSchools, loadKudusWilayah } from '../../services/kudusData'
import type { KudusSchool, KudusWilayahDataset } from '../../types/kudus'
import {
  USER_ROLES,
  type AnnouncementInput,
  type ApprovalStatus,
  type ChangelogEntry,
  type PushNotificationLog,
  type UserProfile,
  type UserRole,
} from '../../types/muria'

type AdminSubTab = 'pending' | 'users' | 'notif' | 'dummy' | 'changelog' | 'schools'

interface SuperAdminModuleProps {
  currentUid: string
  currentEmail: string
  users: UserProfile[]
  pushLogs: PushNotificationLog[]
  changelogEntries: ChangelogEntry[]
  dummyCounts: { users: number; students: number; total: number }
  previewUserUid: string | null
  onSetPreviewUser: (uid: string | null) => void
  onUpdateUser: (
    targetUid: string,
    status: ApprovalStatus,
    role: UserRole,
    note?: string,
  ) => Promise<void>
  onUpdatePengawasBinaan: (
    targetUid: string,
    binaanNpsn: string[],
    excludedBinaanNpsn: string[],
  ) => Promise<void>
  onDeleteUser: (targetUid: string) => Promise<void>
  onCreateAnnouncement: (input: AnnouncementInput) => Promise<void>
  onCreatePushLog: (input: Omit<PushNotificationLog, 'id' | 'createdAt'>) => Promise<void>
  onCreateChangelog: (input: Omit<ChangelogEntry, 'id' | 'createdAt'>) => Promise<void>
  onUpdateChangelogStatus: (id: string, status: ChangelogEntry['status']) => Promise<void>
  onNotify: (text: string, tone?: 'success' | 'error') => void
}

interface StaticChangelogJson {
  lastCheckedAt?: string
  releases?: ChangelogEntry[]
}

export function SuperAdminModule({
  currentUid,
  currentEmail,
  users,
  pushLogs,
  changelogEntries,
  dummyCounts,
  previewUserUid,
  onSetPreviewUser,
  onUpdateUser,
  onUpdatePengawasBinaan,
  onDeleteUser,
  onCreateAnnouncement,
  onCreatePushLog,
  onCreateChangelog,
  onUpdateChangelogStatus,
  onNotify,
}: SuperAdminModuleProps) {
  const [tab, setTab] = useState<AdminSubTab>('pending')
  const [roleDrafts, setRoleDrafts] = useState<Record<string, UserRole>>({})
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({})
  const [busyUid, setBusyUid] = useState<string | null>(null)
  const [userSearch, setUserSearch] = useState('')
  const [editingBinaanUid, setEditingBinaanUid] = useState<string | null>(null)
  const [binaanInputNpsn, setBinaanInputNpsn] = useState('')

  // Push Notification Broadcast state
  const [pushTitle, setPushTitle] = useState('')
  const [pushBody, setPushBody] = useState('')
  const [pushScope, setPushScope] = useState<'all' | 'role' | 'school'>('all')
  const [pushTargetRole, setPushTargetRole] = useState<UserRole>('Guru Kelas')
  const [pushTargetNpsn, setPushTargetNpsn] = useState('')
  const [sendingPush, setSendingPush] = useState(false)

  // Dummy Seeder state
  const [seedingDummy, setSeedingDummy] = useState(false)
  const [clearingDummy, setClearingDummy] = useState(false)

  // Changelog state
  const [staticChangelog, setStaticChangelog] = useState<StaticChangelogJson>({})
  const [clVersion, setClVersion] = useState('2.0.1')
  const [clTitle, setClTitle] = useState('')
  const [clSummary, setClSummary] = useState('')
  const [clChangesText, setClChangesText] = useState('')
  const [savingCl, setSavingCl] = useState(false)

  // Kudus directory
  const [schools, setSchools] = useState<KudusSchool[]>([])
  const [wilayah, setWilayah] = useState<KudusWilayahDataset | null>(null)
  const [schoolSearch, setSchoolSearch] = useState('')
  const [kecFilter, setKecFilter] = useState('ALL')

  useEffect(() => {
    let active = true
    Promise.all([
      loadKudusSchools(),
      loadKudusWilayah(),
      fetch('/changelog.json')
        .then((r) => (r.ok ? r.json() : {}))
        .catch(() => ({})),
    ])
      .then(([s, w, cl]) => {
        if (!active) return
        setSchools(s)
        setWilayah(w)
        setStaticChangelog(cl as StaticChangelogJson)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])

  const pendingUsers = useMemo(
    () => users.filter((u) => u.approvalStatus === 'pending'),
    [users],
  )

  const managedUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase()
    return users
      .filter((u) => u.approvalStatus !== 'pending')
      .filter((u) => {
        if (!q) return true
        return (
          u.nama.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          u.namaSekolah.toLowerCase().includes(q) ||
          u.npsn.toLowerCase().includes(q) ||
          u.kecamatan.toLowerCase().includes(q) ||
          u.role.toLowerCase().includes(q)
        )
      })
  }, [users, userSearch])

  const filteredSchools = useMemo(() => {
    const q = schoolSearch.trim().toLowerCase()
    return schools
      .filter((s) => kecFilter === 'ALL' || s.kecamatan === kecFilter)
      .filter((s) => {
        if (!q) return true
        return (
          s.npsn.toLowerCase().includes(q) ||
          s.nama.toLowerCase().includes(q) ||
          s.desa.toLowerCase().includes(q) ||
          s.kode_pos.includes(q)
        )
      })
  }, [schools, schoolSearch, kecFilter])

  const mergedChangelogs = useMemo(() => {
    const fromStatic = [...(staticChangelog.releases ?? [])]
    return [...changelogEntries, ...fromStatic]
  }, [changelogEntries, staticChangelog])

  async function handleAction(
    u: UserProfile,
    nextStatus: ApprovalStatus,
    nextRole?: UserRole,
  ) {
    setBusyUid(u.uid)
    try {
      await onUpdateUser(
        u.uid,
        nextStatus,
        nextRole ?? roleDrafts[u.uid] ?? u.requestedRole ?? u.role,
        noteDrafts[u.uid] ?? '',
      )
    } catch {
      // App sudah menampilkan galat.
    } finally {
      setBusyUid(null)
    }
  }

  async function handleSendBroadcast(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!pushTitle.trim() || !pushBody.trim()) return
    const targetValue =
      pushScope === 'role' ? pushTargetRole : pushScope === 'school' ? pushTargetNpsn.trim() : ''

    setSendingPush(true)
    try {
      // 1. Always post to in-app announcements so everyone sees it even without push permission
      await onCreateAnnouncement({
        judul: pushTitle.trim(),
        isi: pushBody.trim(),
        kategori: 'Pesan Admin',
        pengirim: 'Super Admin EduMuria',
        targetScope: pushScope,
        targetValue,
        npsn: pushScope === 'school' ? targetValue : '',
      })

      // 2. Call serverless FCM push broadcaster (/api/push)
      const res = await sendAdminPushNotification({
        title: pushTitle.trim(),
        body: pushBody.trim(),
        targetScope: pushScope,
        targetValue,
        link: '/?modul=pemberitahuan',
      })

      await onCreatePushLog({
        title: pushTitle.trim(),
        body: pushBody.trim(),
        targetScope: pushScope,
        targetValue: targetValue || 'Semua Pengguna',
        sentCount: res.sentCount,
        failedCount: res.failedCount,
        sentBy: currentEmail,
      })

      setPushTitle('')
      setPushBody('')
      if (res.ok) {
        onNotify(
          `Notifikasi dikirim ke papan pemberitahuan & ${res.sentCount} perangkat HP aktif.`,
        )
      } else {
        onNotify(
          `Tercatat di papan pemberitahuan. Push HP: ${res.message || 'belum ada perangkat terdaftar.'}`,
        )
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal mengirim pemberitahuan.', 'error')
    } finally {
      setSendingPush(false)
    }
  }

  async function handleSeedDummy() {
    setSeedingDummy(true)
    try {
      const { seedCompleteDummyData } = await import('../../services/dummySeeder')
      const sum = await seedCompleteDummyData(currentUid)
      onNotify(
        `Data contoh lengkap berhasil dimuat: ${sum.users} profil peran, ${sum.students} siswa (3 sekolah), ${sum.books} buku kelas, ${sum.rpm} RPM, ${sum.questions} soal, & ${sum.grades + sum.formative} nilai.`,
      )
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal memuat data contoh.', 'error')
    } finally {
      setSeedingDummy(false)
    }
  }

  async function handleClearDummy() {
    setClearingDummy(true)
    try {
      const { clearAllDummyData } = await import('../../services/dummySeeder')
      const removed = await clearAllDummyData()
      onSetPreviewUser(null)
      onNotify(`Berhasil menghapus ${removed} dokumen Data Contoh tanpa menyentuh data asli.`)
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal menghapus data contoh.', 'error')
    } finally {
      setClearingDummy(false)
    }
  }

  async function handleAddChangelog(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!clTitle.trim()) return
    setSavingCl(true)
    try {
      await onCreateChangelog({
        version: clVersion.trim() || '2.0',
        date: new Date().toISOString().slice(0, 10),
        source: 'manual',
        title: clTitle.trim(),
        summary: clSummary.trim(),
        changes: clChangesText
          .split('\n')
          .map((l) => l.trim())
          .filter(Boolean),
        status: 'rilis',
      })
      setClTitle('')
      setClSummary('')
      setClChangesText('')
      onNotify('Catatan perubahan berhasil ditambahkan.')
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal menyimpan catatan perubahan.', 'error')
    } finally {
      setSavingCl(false)
    }
  }

  return (
    <div className="space-y-5 animate-fade-in">
      <div className="flex flex-col gap-3 border-b border-[var(--color-line)] pb-4">
        <div>
          <div className="flex items-center gap-1.5 text-xs font-semibold tracking-wider text-[var(--color-ink-subtle)] uppercase">
            <Icon name="shield" size={14} className="h-3.5 w-3.5" />
            Pusat Kendali Super Admin
          </div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[var(--color-ink)]">
            Persetujuan, Pengguna, Notifikasi &amp; Catatan Perubahan
          </h1>
          <p className="mt-1 text-sm text-[var(--color-ink-muted)]">
            Kelola antrean pendaftar baru, binaan Pengawas, kirim notifikasi langsung ke HP,
            kelola data contoh, dan pantau catatan pembaruan sistem EduMuria.
          </p>
        </div>

        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {[
            { id: 'pending' as const, label: `Antrean (${pendingUsers.length})`, icon: 'clock' as IconName },
            { id: 'users' as const, label: `Pengguna (${users.length - pendingUsers.length})`, icon: 'users' as IconName },
            { id: 'notif' as const, label: 'Kirim Notif', icon: 'bell' as IconName },
            { id: 'dummy' as const, label: `Data Contoh (${dummyCounts.total})`, icon: 'database' as IconName },
            { id: 'changelog' as const, label: 'Catatan Perubahan', icon: 'file' as IconName },
            { id: 'schools' as const, label: `Sekolah (${schools.length})`, icon: 'building' as IconName },
          ].map((item) => {
            return (
              <button
                key={item.id}
                id={`superadmin-tab-${item.id}`}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition ${
                  tab === item.id
                    ? 'border-[var(--color-brand)] bg-[var(--color-brand)] text-[var(--color-brand-ink)]'
                    : 'border-[var(--color-line)] bg-[var(--color-surface)] text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
                }`}
              >
                <Icon name={item.icon} size={14} className="h-3.5 w-3.5" />
                {item.label}
              </button>
            )
          })}
        </div>
      </div>

      {/* TAB 1: PENDING APPROVALS */}
      {tab === 'pending' && (
        <section className="space-y-3">
          {pendingUsers.length === 0 ? (
            <div className="rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface)] p-10 text-center">
              <p className="text-sm font-semibold text-[var(--color-ink)]">
                Tidak ada pendaftar yang menunggu persetujuan
              </p>
              <p className="mt-1 text-xs text-[var(--color-ink-muted)]">
                Setiap akun baru yang mendaftar melalui form Daftar Sekolah akan otomatis muncul di
                antrean ini dan mengirimkan notifikasi ke perangkat Super Admin.
              </p>
            </div>
          ) : (
            pendingUsers.map((u) => {
              const selectedRole = roleDrafts[u.uid] ?? u.requestedRole ?? u.role
              const busy = busyUid === u.uid
              return (
                <article
                  key={u.uid}
                  className="rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface)] p-5 shadow-xs"
                >
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded border border-[var(--color-ink)] px-2 py-0.5 text-[10px] font-bold uppercase">
                          Menunggu Verifikasi
                        </span>
                        {u.isDummy && (
                          <span className="rounded border border-[var(--color-line-strong)] px-2 py-0.5 text-[10px] font-semibold">
                            Data Contoh
                          </span>
                        )}
                        <h2 className="text-base font-bold text-[var(--color-ink)]">{u.nama}</h2>
                        <span className="font-mono-num text-xs text-[var(--color-ink-subtle)]">
                          {u.email}
                        </span>
                      </div>
                      <p className="text-xs text-[var(--color-ink-muted)]">
                        <strong>Sekolah:</strong> {u.namaSekolah || '—'}{' '}
                        {u.npsn && <span className="font-mono-num">(NPSN {u.npsn})</span>}{' '}
                        {u.bentukSekolah && `· ${u.bentukSekolah}`}
                      </p>
                      <p className="text-xs text-[var(--color-ink-muted)]">
                        <strong>Wilayah Kudus:</strong>{' '}
                        {[u.desa, u.kecamatan && `Kec. ${u.kecamatan}`, u.kodePos]
                          .filter(Boolean)
                          .join(', ') || '—'}
                        {u.nip ? ` · NIP/NUPTK: ${u.nip}` : ''}
                      </p>
                    </div>

                    <div className="flex flex-col gap-2 sm:min-w-[290px]">
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <select
                          aria-label={`Tetapkan peran untuk ${u.nama}`}
                          value={selectedRole}
                          onChange={(e) =>
                            setRoleDrafts((prev) => ({
                              ...prev,
                              [u.uid]: e.target.value as UserRole,
                            }))
                          }
                          className="min-h-[40px] rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] px-2.5 text-xs font-medium outline-none"
                        >
                          {USER_ROLES.map((r) => (
                            <option key={r} value={r}>
                              {r}
                            </option>
                          ))}
                        </select>
                        <input
                          type="text"
                          value={noteDrafts[u.uid] ?? ''}
                          onChange={(e) =>
                            setNoteDrafts((prev) => ({ ...prev, [u.uid]: e.target.value }))
                          }
                          placeholder="Catatan (opsional)"
                          className="min-h-[40px] rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] px-2.5 text-xs outline-none"
                        />
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleAction(u, 'approved', selectedRole)}
                          className="btn-primary inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-semibold transition disabled:opacity-50"
                        >
                          <Icon name="tick" size={14} className="h-3.5 w-3.5" />
                          Setujui (ACC)
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleAction(u, 'rejected', selectedRole)}
                          className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] px-3 text-xs font-semibold text-[var(--color-ink)] transition hover:bg-[var(--color-surface-muted)] disabled:opacity-50"
                        >
                          <Icon name="close" size={14} className="h-3.5 w-3.5" />
                          Tolak
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              )
            })
          )}
        </section>
      )}

      {/* TAB 2: USERS + PENGAWAS BINAAN + ROLE PREVIEW */}
      {tab === 'users' && (
        <section className="overflow-hidden rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface)]">
          <div className="flex flex-col gap-2 border-b border-[var(--color-line)] p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1 max-w-md">
              <Icon name="search" size={14} className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[var(--color-ink-subtle)]" />
              <input
                type="search"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Cari pengguna, peran, NPSN, sekolah, atau kecamatan..."
                className="min-h-[40px] w-full rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] py-1.5 pr-3 pl-9 text-xs outline-none focus:border-[var(--color-ink)]"
              />
            </div>

            {previewUserUid && (
              <button
                type="button"
                onClick={() => onSetPreviewUser(null)}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[var(--color-ink)] bg-[var(--color-surface-muted)] px-3 text-xs font-semibold"
              >
                <Icon name="close" size={14} className="h-3.5 w-3.5" />
                Hentikan Pratinjau Peran
              </button>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--color-line)] bg-[var(--color-canvas)] font-semibold text-[var(--color-ink-subtle)] uppercase">
                  <th className="px-4 py-3">Pengguna</th>
                  <th className="px-4 py-3">Sekolah / NPSN</th>
                  <th className="px-4 py-3">Wilayah Kudus</th>
                  <th className="px-4 py-3">Peran</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-line)]">
                {managedUsers.map((u) => {
                  const isSelf = u.uid === currentUid
                  const isPreviewing = previewUserUid === u.uid
                  return (
                    <tr key={u.uid}>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5 font-semibold text-[var(--color-ink)]">
                          <span>{u.nama}</span>
                          {u.isDummy && (
                            <span className="rounded border border-[var(--color-line-strong)] px-1.5 py-0.5 text-[10px] font-medium">
                              Contoh
                            </span>
                          )}
                        </div>
                        <div className="font-mono-num text-[11px] text-[var(--color-ink-subtle)]">
                          {u.email}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium">{u.namaSekolah || '—'}</div>
                        <div className="font-mono-num text-[11px] text-[var(--color-ink-subtle)]">
                          {u.npsn || '—'}
                        </div>
                        {u.role === 'Pengawas' && (
                          <div className="mt-1">
                            <button
                              type="button"
                              onClick={() =>
                                setEditingBinaanUid(editingBinaanUid === u.uid ? null : u.uid)
                              }
                              className="text-[11px] font-semibold underline underline-offset-2"
                            >
                              Kelola Binaan (+{u.binaanNpsn?.length ?? 0} NPSN)
                            </button>
                            {editingBinaanUid === u.uid && (
                              <div className="mt-2 space-y-1.5 rounded-lg border border-[var(--color-line)] bg-[var(--color-canvas)] p-2">
                                <p className="text-[10px] text-[var(--color-ink-subtle)]">
                                  Otomatis: semua sekolah Kec. {u.kecamatan || '—'}. Tambah NPSN
                                  lintas kecamatan:
                                </p>
                                <div className="flex gap-1">
                                  <input
                                    type="text"
                                    value={binaanInputNpsn}
                                    onChange={(e) => setBinaanInputNpsn(e.target.value)}
                                    placeholder="NPSN (8 digit)"
                                    className="font-mono-num w-28 rounded border border-[var(--color-line)] bg-[var(--color-surface)] px-2 py-1 text-[11px]"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const code = binaanInputNpsn.trim()
                                      if (!code) return
                                      const next = Array.from(
                                        new Set([...(u.binaanNpsn ?? []), code]),
                                      )
                                      void onUpdatePengawasBinaan(
                                        u.uid,
                                        next,
                                        (u.excludedBinaanNpsn ?? []).filter((x) => x !== code),
                                      )
                                      setBinaanInputNpsn('')
                                    }}
                                    className="btn-primary rounded px-2 py-1 text-[10px] font-semibold"
                                  >
                                    Tambah
                                  </button>
                                </div>
                                {(u.binaanNpsn ?? []).length > 0 && (
                                  <div className="flex flex-wrap gap-1 pt-1">
                                    {(u.binaanNpsn ?? []).map((code) => (
                                      <span
                                        key={code}
                                        className="font-mono-num inline-flex items-center gap-1 rounded border border-[var(--color-line)] bg-[var(--color-surface)] px-1.5 py-0.5 text-[10px]"
                                      >
                                        {code}
                                        <button
                                          type="button"
                                          onClick={() =>
                                            void onUpdatePengawasBinaan(
                                              u.uid,
                                              (u.binaanNpsn ?? []).filter((x) => x !== code),
                                              u.excludedBinaanNpsn ?? [],
                                            )
                                          }
                                          aria-label={`Hapus binaan ${code}`}
                                        >
                                          ×
                                        </button>
                                      </span>
                                    ))}
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-[var(--color-ink-muted)]">
                        {[u.desa, u.kecamatan, u.kodePos].filter(Boolean).join(', ') || '—'}
                      </td>
                      <td className="px-4 py-3">
                        <select
                          disabled={isSelf || busyUid === u.uid}
                          value={u.role}
                          onChange={(e) =>
                            void handleAction(u, u.approvalStatus, e.target.value as UserRole)
                          }
                          className="rounded-lg border border-[var(--color-line)] bg-[var(--color-canvas)] px-2 py-1 text-xs outline-none disabled:opacity-60"
                        >
                          {USER_ROLES.map((r) => (
                            <option key={r} value={r}>
                              {r}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-4 py-3">
                        <span className="inline-flex items-center rounded border border-[var(--color-line)] bg-[var(--color-surface-muted)] px-2 py-0.5 text-[11px] font-medium">
                          {u.approvalStatus === 'approved' ? 'Disetujui' : 'Ditolak'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        {!isSelf && (
                          <div className="inline-flex items-center gap-1.5">
                            {u.approvalStatus === 'approved' && (
                              <button
                                type="button"
                                onClick={() => onSetPreviewUser(isPreviewing ? null : u.uid)}
                                title="Lihat portal dengan sudut pandang peran ini"
                                className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px] font-medium ${
                                  isPreviewing
                                    ? 'border-[var(--color-brand)] bg-[var(--color-brand)] text-[var(--color-brand-ink)]'
                                    : 'border-[var(--color-line)] hover:bg-[var(--color-surface-muted)]'
                                }`}
                              >
                                <Icon name="eye" size={12} className="h-3 w-3" />
                                {isPreviewing ? 'Aktif' : 'Pratinjau'}
                              </button>
                            )}
                            {u.approvalStatus !== 'approved' ? (
                              <button
                                type="button"
                                onClick={() => void handleAction(u, 'approved', u.role)}
                                className="btn-primary rounded px-2 py-1 text-[11px] font-semibold"
                              >
                                Aktifkan
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => void handleAction(u, 'rejected', u.role)}
                                className="rounded border border-[var(--color-line)] px-2 py-1 text-[11px] font-medium hover:bg-[var(--color-surface-muted)]"
                              >
                                Tangguhkan
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => void onDeleteUser(u.uid)}
                              aria-label={`Hapus profil ${u.nama}`}
                              className="rounded p-1 text-[var(--color-ink-subtle)] hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-ink)]"
                            >
                              <Icon name="trash" size={14} className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* TAB 3: DIRECT PUSH NOTIFICATION BROADCAST */}
      {tab === 'notif' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <form
            onSubmit={handleSendBroadcast}
            className="space-y-4 rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface)] p-5 lg:col-span-6"
          >
            <div>
              <h2 className="text-base font-bold text-[var(--color-ink)]">
                Kirim Notifikasi Langsung ke HP
              </h2>
              <p className="mt-0.5 text-xs text-[var(--color-ink-muted)]">
                Pesan dikirim ke notifikasi HP pengguna yang telah memasang aplikasi dan otomatis
                ditampilkan di menu Pemberitahuan.
              </p>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">
                Target Penerima
              </label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'all' as const, label: 'Semua' },
                  { id: 'role' as const, label: 'Per Peran' },
                  { id: 'school' as const, label: 'Per Sekolah' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setPushScope(opt.id)}
                    className={`min-h-[40px] rounded-xl border text-xs font-semibold transition ${
                      pushScope === opt.id
                        ? 'border-[var(--color-brand)] bg-[var(--color-brand)] text-[var(--color-brand-ink)]'
                        : 'border-[var(--color-line)] bg-[var(--color-canvas)] text-[var(--color-ink-muted)]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {pushScope === 'role' && (
              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">
                  Pilih Peran
                </label>
                <select
                  value={pushTargetRole}
                  onChange={(e) => setPushTargetRole(e.target.value as UserRole)}
                  className="min-h-[42px] w-full rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] px-3 text-xs font-medium"
                >
                  {USER_ROLES.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {pushScope === 'school' && (
              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">
                  NPSN Sekolah Tujuan
                </label>
                <input
                  type="text"
                  required
                  value={pushTargetNpsn}
                  onChange={(e) => setPushTargetNpsn(e.target.value)}
                  placeholder="Contoh: 20317901"
                  className="font-mono-num min-h-[42px] w-full rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] px-3 text-xs"
                />
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">
                Judul Notifikasi *
              </label>
              <input
                type="text"
                required
                value={pushTitle}
                onChange={(e) => setPushTitle(e.target.value)}
                placeholder="Contoh: Jadwal Pengumpulan Rapor Semester Ganjil"
                className="min-h-[44px] w-full rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] px-3 text-sm outline-none focus:border-[var(--color-ink)]"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">
                Isi Pesan *
              </label>
              <textarea
                rows={4}
                required
                value={pushBody}
                onChange={(e) => setPushBody(e.target.value)}
                placeholder="Tulis pengumuman singkat yang langsung muncul di layar HP guru/kepala sekolah..."
                className="w-full rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] p-3 text-sm outline-none focus:border-[var(--color-ink)]"
              />
            </div>

            <button
              type="submit"
              disabled={sendingPush}
              className="btn-primary inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold disabled:opacity-50"
            >
              <Icon name="send" size={16} className="h-4 w-4" />
              {sendingPush ? 'Mengirim Notifikasi...' : 'Kirim Notifikasi Sekarang'}
            </button>
          </form>

          <div className="rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface)] p-5 lg:col-span-6">
            <h2 className="text-base font-bold text-[var(--color-ink)]">
              Riwayat Pengiriman Notifikasi ({pushLogs.length})
            </h2>
            <div className="mt-3 max-h-[420px] space-y-2.5 overflow-y-auto">
              {pushLogs.length === 0 ? (
                <p className="py-10 text-center text-xs text-[var(--color-ink-subtle)]">
                  Belum ada riwayat pengiriman notifikasi langsung.
                </p>
              ) : (
                pushLogs.map((log) => (
                  <div
                    key={log.id}
                    className="rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] p-3.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-bold text-[var(--color-ink)]">{log.title}</p>
                      <span className="font-mono-num rounded border border-[var(--color-line)] px-2 py-0.5 text-[10px]">
                        Terkirim: {log.sentCount}
                      </span>
                    </div>
                    <p className="mt-1 text-[var(--color-ink-muted)]">{log.body}</p>
                    <p className="mt-1.5 text-[10px] text-[var(--color-ink-subtle)]">
                      Target: {log.targetScope} ({log.targetValue}) · Oleh {log.sentBy}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: DUMMY DATA MANAGER */}
      {tab === 'dummy' && (
        <section className="space-y-4 rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface)] p-6">
          <div>
            <h2 className="text-lg font-bold text-[var(--color-ink)]">
              Pengelola Data Contoh Lengkap (Kabupaten Kudus)
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[var(--color-ink-muted)]">
              Muat paket data simulasi lengkap untuk pengujian dan demo: 3 sekolah nyata Kab.
              Kudus (SD 1 Barongan, SD 1 Bae, SD 1 Jati Wetan), 6 profil seluruh peran (termasuk 1
              pendaftar baru di Antrean), 24 siswa, jadwal, absensi, jurnal, seluruh 17 buku
              administrasi kelas, RPM, bank soal, nilai formatif/sumatif, kalender, dan template
              LJK. Semua ditandai label <strong>Data Contoh</strong> sehingga bisa dihapus bersih
              kapan saja tanpa menyentuh data asli.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] p-4">
              <p className="text-xs text-[var(--color-ink-subtle)]">Profil Peran Contoh</p>
              <p className="font-mono-num mt-1 text-2xl font-bold">{dummyCounts.users}</p>
            </div>
            <div className="rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] p-4">
              <p className="text-xs text-[var(--color-ink-subtle)]">Siswa Contoh</p>
              <p className="font-mono-num mt-1 text-2xl font-bold">{dummyCounts.students}</p>
            </div>
            <div className="rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] p-4">
              <p className="text-xs text-[var(--color-ink-subtle)]">Total Dokumen Contoh</p>
              <p className="font-mono-num mt-1 text-2xl font-bold">{dummyCounts.total}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={seedingDummy}
              onClick={() => void handleSeedDummy()}
              className="btn-primary inline-flex min-h-[44px] items-center gap-2 rounded-xl px-5 text-xs font-semibold disabled:opacity-50"
            >
              <Icon name="plus" size={16} className="h-4 w-4" />
              {seedingDummy ? 'Memuat Data Contoh...' : 'Muat Data Contoh Lengkap'}
            </button>

            <button
              type="button"
              disabled={clearingDummy || dummyCounts.total === 0}
              onClick={() => void handleClearDummy()}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[var(--color-ink)] bg-[var(--color-surface)] px-5 text-xs font-semibold text-[var(--color-ink)] transition hover:bg-[var(--color-surface-muted)] disabled:opacity-40"
            >
              <Icon name="trash" size={16} className="h-4 w-4" />
              {clearingDummy ? 'Menghapus...' : 'Hapus Semua Data Contoh'}
            </button>
          </div>
        </section>
      )}

      {/* TAB 5: CHANGELOG */}
      {tab === 'changelog' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] px-4 py-3 text-xs">
              <div>
                <p className="font-semibold text-[var(--color-ink)]">
                  Catatan Pembaruan &amp; Riwayat Rilis EduMuria
                </p>
                <p className="text-[11px] text-[var(--color-ink-subtle)]">
                  Pembaruan terakhir:{' '}
                  <span className="font-mono-num">
                    {staticChangelog.lastCheckedAt
                      ? new Date(staticChangelog.lastCheckedAt).toLocaleString('id-ID')
                      : 'Terbaru'}
                  </span>
                </p>
              </div>
              <span className="rounded-lg border border-[var(--color-line)] bg-[var(--color-canvas)] px-2.5 py-1 text-[11px] font-semibold">
                {mergedChangelogs.length} Catatan
              </span>
            </div>

            {mergedChangelogs.map((entry) => (
              <article
                key={entry.id}
                className="rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface)] p-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono-num rounded bg-[var(--color-brand)] px-2 py-0.5 text-[10px] font-bold text-[var(--color-brand-ink)]">
                      {entry.version}
                    </span>
                    <span className="rounded border border-[var(--color-line)] px-2 py-0.5 text-[10px] font-semibold uppercase">
                      {entry.source === 'manual' ? 'Catatan Admin' : 'Rilis EduMuria'}
                    </span>
                    <span className="font-mono-num text-[11px] text-[var(--color-ink-subtle)]">
                      {entry.date}
                    </span>
                  </div>

                  {entry.source === 'manual' && (
                    <select
                      value={entry.status}
                      onChange={(e) =>
                        void onUpdateChangelogStatus(
                          entry.id,
                          e.target.value as ChangelogEntry['status'],
                        )
                      }
                      className="rounded-lg border border-[var(--color-line)] bg-[var(--color-canvas)] px-2 py-1 text-[11px]"
                    >
                      <option value="tercatat">Tercatat</option>
                      <option value="diadaptasi">Diadaptasi</option>
                      <option value="rilis">Rilis</option>
                    </select>
                  )}
                </div>

                <h3 className="mt-2.5 text-sm font-bold text-[var(--color-ink)]">{entry.title}</h3>
                {entry.summary && (
                  <p className="mt-1 text-xs leading-relaxed text-[var(--color-ink-muted)]">
                    {entry.summary}
                  </p>
                )}
                {entry.changes.length > 0 && (
                  <ul className="mt-2.5 list-disc space-y-1 pl-4 text-xs text-[var(--color-ink-muted)]">
                    {entry.changes.map((c) => (
                      <li key={c}>{c}</li>
                    ))}
                  </ul>
                )}
              </article>
            ))}
          </div>

          <form
            onSubmit={handleAddChangelog}
            className="h-fit space-y-3.5 rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface)] p-5 lg:col-span-5"
          >
            <h2 className="text-sm font-bold text-[var(--color-ink)]">
              Tambah Catatan Perubahan Manual
            </h2>
            <div className="grid grid-cols-3 gap-2">
              <input
                type="text"
                value={clVersion}
                onChange={(e) => setClVersion(e.target.value)}
                placeholder="Versi"
                className="font-mono-num min-h-[40px] rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] px-3 text-xs"
              />
              <input
                type="text"
                required
                value={clTitle}
                onChange={(e) => setClTitle(e.target.value)}
                placeholder="Judul pembaruan *"
                className="col-span-2 min-h-[40px] rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] px-3 text-xs"
              />
            </div>
            <input
              type="text"
              value={clSummary}
              onChange={(e) => setClSummary(e.target.value)}
              placeholder="Ringkasan singkat pembaruan"
              className="min-h-[40px] w-full rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] px-3 text-xs"
            />
            <textarea
              rows={4}
              value={clChangesText}
              onChange={(e) => setClChangesText(e.target.value)}
              placeholder="Daftar poin perubahan (1 baris per poin)..."
              className="w-full rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] p-3 text-xs"
            />
            <button
              type="submit"
              disabled={savingCl}
              className="btn-primary min-h-[42px] w-full rounded-xl text-xs font-semibold disabled:opacity-50"
            >
              {savingCl ? 'Menyimpan...' : 'Simpan Catatan Perubahan'}
            </button>
          </form>
        </div>
      )}

      {/* TAB 6: KUDUS SCHOOLS DIRECTORY */}
      {tab === 'schools' && (
        <section className="overflow-hidden rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface)]">
          <div className="flex flex-col gap-2.5 border-b border-[var(--color-line)] p-4 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Icon name="search" size={14} className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[var(--color-ink-subtle)]" />
              <input
                type="search"
                value={schoolSearch}
                onChange={(e) => setSchoolSearch(e.target.value)}
                placeholder="Cari NPSN, nama sekolah, kabupaten, kecamatan, atau desa..."
                className="min-h-[40px] w-full rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] py-1.5 pr-3 pl-9 text-xs outline-none focus:border-[var(--color-ink)]"
              />
            </div>
            <select
              aria-label="Filter kecamatan"
              value={kecFilter}
              onChange={(e) => setKecFilter(e.target.value)}
              className="min-h-[40px] rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] px-3 text-xs font-semibold outline-none"
            >
              <option value="ALL">Semua Kecamatan</option>
              {Array.from(
                new Set([
                  ...(wilayah?.kecamatan ?? []),
                  ...schools.map((s) => s.kecamatan).filter(Boolean),
                ]),
              )
                .sort((a, b) => a.localeCompare(b, 'id'))
                .map((k) => (
                  <option key={k} value={k}>
                    Kec. {k}
                  </option>
                ))}
            </select>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--color-line)] bg-[var(--color-canvas)] font-semibold text-[var(--color-ink-subtle)] uppercase">
                  <th className="px-4 py-3">NPSN</th>
                  <th className="px-4 py-3">Nama Sekolah</th>
                  <th className="px-4 py-3">Jenjang</th>
                  <th className="px-4 py-3">Kecamatan / Desa</th>
                  <th className="px-4 py-3">Kode Pos</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-line)]">
                {filteredSchools.slice(0, 80).map((s) => (
                  <tr key={s.npsn}>
                    <td className="font-mono-num whitespace-nowrap px-4 py-2.5 font-medium">
                      {s.npsn}
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="font-semibold text-[var(--color-ink)]">{s.nama}</div>
                      <div className="text-[11px] text-[var(--color-ink-subtle)]">{s.alamat}</div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5">
                      {s.bentuk} · {s.status}
                    </td>
                    <td className="px-4 py-2.5 text-[var(--color-ink-muted)]">
                      {s.kabupaten ? `${s.kabupaten} · ` : ''}
                      {s.kecamatan ? `Kec. ${s.kecamatan}` : '—'}
                      {s.desa ? `, ${s.desa}` : ''}
                    </td>
                    <td className="font-mono-num whitespace-nowrap px-4 py-2.5">
                      {s.kode_pos || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="border-t border-[var(--color-line)] px-4 py-2.5 text-[11px] text-[var(--color-ink-subtle)]">
            Menampilkan {Math.min(filteredSchools.length, 80)} dari {filteredSchools.length}{' '}
            sekolah terdaftar di direktori EduMuria.
          </div>
        </section>
      )}
    </div>
  )
}
