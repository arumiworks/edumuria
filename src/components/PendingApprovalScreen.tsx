import { motion } from 'framer-motion'
import { useState, type FormEvent } from 'react'
import {
  PUBLIC_REGISTRATION_ROLES,
  type BootstrapConfig,
  type PublicRegistrationRole,
  type RegistrationPayload,
  type UserProfile,
} from '../types/muria'
import { KudusSchoolPicker, type KudusSelection } from './KudusSchoolPicker'
import { MuriaLogo } from './MuriaLogo'
import { Icon } from './ui/Icon'
import { NanoVisualStage } from './ui/MotionPrimitives'

interface PendingApprovalScreenProps {
  email: string
  displayName: string
  profile: UserProfile | null
  profileExists: boolean
  bootstrap: BootstrapConfig | null
  bootstrapReady: boolean
  bootstrapFailed: boolean
  onClaimSuperAdmin: (nama: string) => Promise<void>
  onSubmitProfile: (payload: RegistrationPayload) => Promise<void>
  onSignOut: () => Promise<void>
}

export function PendingApprovalScreen({
  email,
  displayName,
  profile,
  profileExists,
  bootstrap,
  bootstrapReady,
  bootstrapFailed,
  onClaimSuperAdmin,
  onSubmitProfile,
  onSignOut,
}: PendingApprovalScreenProps) {
  const [adminName, setAdminName] = useState(
    profile?.nama || displayName || email.split('@')[0] || 'Super Admin',
  )
  const [claiming, setClaiming] = useState(false)

  const [nama, setNama] = useState(displayName || '')
  const [nip, setNip] = useState('')
  const [role, setRole] = useState<PublicRegistrationRole>('Guru Kelas')
  const [school, setSchool] = useState<KudusSelection>({
    npsn: '',
    namaSekolah: '',
    bentukSekolah: '',
    kecamatan: '',
    desa: '',
    kodePos: '',
    alamatSekolah: '',
  })
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  async function handleClaim() {
    setClaiming(true)
    try {
      await onClaimSuperAdmin(adminName)
    } catch {
      // App sudah menampilkan galat.
    } finally {
      setClaiming(false)
    }
  }

  async function handleCompleteRegistration(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!nama.trim()) {
      setFormError('Nama lengkap wajib diisi.')
      return
    }
    if (!school.namaSekolah.trim() || !school.kecamatan.trim()) {
      setFormError('Pilih sekolah (NPSN) atau lengkapi nama sekolah dan kecamatan.')
      return
    }
    setFormError(null)
    setSubmitting(true)
    try {
      await onSubmitProfile({
        nama,
        nip,
        role,
        npsn: school.npsn,
        namaSekolah: school.namaSekolah,
        bentukSekolah: school.bentukSekolah,
        kecamatan: school.kecamatan,
        desa: school.desa,
        kodePos: school.kodePos,
        alamatSekolah: school.alamatSekolah,
        email,
      })
    } catch {
      // App sudah menampilkan galat.
    } finally {
      setSubmitting(false)
    }
  }

  const canClaimInitialAdmin = bootstrapReady && !bootstrapFailed && bootstrap === null

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[var(--color-canvas)] px-4 py-10 text-[var(--color-ink)]">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
        className="w-full max-w-xl space-y-4"
      >
        <div className="flex items-center justify-between">
          <MuriaLogo size="sm" />
          <button
            id="pending-signout-btn"
            type="button"
            onClick={() => void onSignOut()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] px-3 py-1.5 text-xs font-medium text-[var(--color-ink)] transition hover:bg-[var(--color-surface-muted)]"
          >
            <Icon name="logout" size={14} />
            Keluar
          </button>
        </div>

        <NanoVisualStage
          src="/visuals/banner-muria.jpg"
          alt="Siluet Gunung Muria"
          className="h-24 w-full"
        />

        {canClaimInitialAdmin && (
          <section className="rounded-2xl border-2 border-[var(--color-ink)] bg-[var(--color-surface)] p-6 shadow-xs">
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--color-brand)] text-[var(--color-brand-ink)]">
                <Icon name="shield" size={16} />
              </div>
              <div className="flex-1">
                <span className="font-mono-num text-[11px] font-semibold tracking-wider text-[var(--color-ink-subtle)] uppercase">
                  Aktivasi Admin Utama
                </span>
                <h1 className="mt-0.5 text-base font-bold text-[var(--color-ink)]">
                  Aktifkan Akun Anda sebagai Super Admin Utama
                </h1>
                <p className="mt-1 text-xs leading-relaxed text-[var(--color-ink-muted)]">
                  Belum ada Super Admin terdaftar di portal EduMuria ini. Aktifkan akses
                  Super Admin untuk akun <strong className="text-[var(--color-ink)]">{email}</strong>.
                  Setelah aktif, seluruh pendaftar baru wajib menunggu persetujuan Anda.
                </p>

                <div className="mt-4 flex flex-col gap-2.5 sm:flex-row">
                  <input
                    id="initial-admin-name"
                    type="text"
                    value={adminName}
                    onChange={(e) => setAdminName(e.target.value)}
                    placeholder="Nama Super Admin"
                    className="flex-1 rounded-lg border border-[var(--color-line)] bg-[var(--color-canvas)] px-3 py-2 text-sm text-[var(--color-ink)] outline-none focus:border-[var(--color-ink)]"
                  />
                  <button
                    id="claim-superadmin-btn"
                    type="button"
                    disabled={claiming}
                    onClick={() => void handleClaim()}
                    className="btn-primary rounded-xl px-4 py-2 text-xs font-semibold disabled:opacity-50"
                  >
                    {claiming ? 'Mengaktifkan...' : 'Aktifkan Super Admin'}
                  </button>
                </div>
              </div>
            </div>
          </section>
        )}

        {!profileExists ? (
          <section className="rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface)] p-6 shadow-xs">
            <h2 className="text-base font-bold text-[var(--color-ink)]">
              Lengkapi Pendaftaran Akun Sekolah
            </h2>
            <p className="mt-1 text-xs text-[var(--color-ink-muted)]">
              Data Anda akan masuk ke daftar antrean persetujuan Super Admin sebelum akses
              portal dibuka.
            </p>

            <div className="mt-3 rounded-xl border border-[var(--color-line-strong)] bg-[var(--color-canvas)] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--color-ink-muted)]">
              <strong className="text-[var(--color-ink)]">Sudah punya akun lama?</strong> Jika Anda
              tadi langsung masuk memakai Google dengan email baru, klik <strong>Keluar</strong> di
              pojok kanan atas lalu masuk terlebih dahulu dengan{' '}
              <strong>Username + kata sandi bawaan (edumuria)</strong>, kemudian klik{' '}
              <strong>Tautkan Akun Google</strong> di menu <strong>Pengaturan</strong> agar tidak
              membuat akun ganda.
            </div>

            {formError && (
              <div
                role="alert"
                className="mt-4 rounded-lg border border-[var(--color-ink)] bg-[var(--color-surface-muted)] px-3 py-2 text-xs font-medium text-[var(--color-ink)]"
              >
                {formError}
              </div>
            )}

            <form onSubmit={handleCompleteRegistration} className="mt-4 space-y-3.5">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">
                    Nama Lengkap *
                  </label>
                  <input
                    type="text"
                    required
                    value={nama}
                    onChange={(e) => setNama(e.target.value)}
                    placeholder="Nama lengkap & gelar"
                    className="w-full rounded-lg border border-[var(--color-line)] bg-[var(--color-canvas)] px-3 py-2 text-sm outline-none focus:border-[var(--color-ink)]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">
                    Peran Diajukan *
                  </label>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value as PublicRegistrationRole)}
                    className="w-full rounded-lg border border-[var(--color-line)] bg-[var(--color-canvas)] px-3 py-2 text-sm outline-none focus:border-[var(--color-ink)]"
                  >
                    {PUBLIC_REGISTRATION_ROLES.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">
                  NIP / NUPTK (Opsional)
                </label>
                <input
                  type="text"
                  value={nip}
                  onChange={(e) => setNip(e.target.value)}
                  placeholder="18 digit NIP atau NUPTK"
                  className="font-mono-num w-full rounded-lg border border-[var(--color-line)] bg-[var(--color-canvas)] px-3 py-2 text-sm outline-none focus:border-[var(--color-ink)]"
                />
              </div>

              <KudusSchoolPicker value={school} onChange={setSchool} />

              <button
                type="submit"
                disabled={submitting}
                className="btn-primary w-full rounded-xl px-4 py-2.5 text-sm font-semibold disabled:opacity-50"
              >
                {submitting ? 'Mengirim Pengajuan...' : 'Kirim Pengajuan Pendaftaran'}
              </button>
            </form>
          </section>
        ) : (
          <section className="rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface)] p-6 shadow-xs">
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-muted)] text-[var(--color-ink)]">
                <Icon
                  name={profile?.approvalStatus === 'rejected' ? 'close' : 'clock'}
                  size={16}
                />
              </div>
              <div className="flex-1">
                <span className="inline-flex items-center rounded-md border border-[var(--color-line)] bg-[var(--color-surface-muted)] px-2 py-0.5 text-[11px] font-semibold uppercase">
                  {profile?.approvalStatus === 'rejected'
                    ? 'Pengajuan Ditolak'
                    : 'Menunggu Persetujuan Super Admin'}
                </span>
                <h1 className="mt-2 text-lg font-bold tracking-tight text-[var(--color-ink)]">
                  {profile?.approvalStatus === 'rejected'
                    ? 'Pendaftaran Akun Belum Disetujui'
                    : 'Pendaftaran Anda Sudah Masuk Antrean'}
                </h1>
                <p className="mt-1 text-xs leading-relaxed text-[var(--color-ink-muted)]">
                  {profile?.approvalStatus === 'rejected'
                    ? profile.approvalNote ||
                      'Hubungi Super Admin EduMuria untuk verifikasi ulang data sekolah Anda.'
                    : 'Super Admin EduMuria akan meninjau data sekolah (NPSN) dan peran Anda. Halaman ini otomatis terbuka begitu akun Anda disetujui.'}
                </p>
              </div>
            </div>

            {profile && (
              <dl className="mt-5 grid grid-cols-1 gap-3 rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] p-4 text-xs sm:grid-cols-2">
                <div>
                  <dt className="text-[var(--color-ink-subtle)]">Nama / Email</dt>
                  <dd className="mt-0.5 font-semibold text-[var(--color-ink)]">
                    {profile.nama} ({profile.email})
                  </dd>
                </div>
                <div>
                  <dt className="text-[var(--color-ink-subtle)]">Peran Diajukan</dt>
                  <dd className="mt-0.5 font-semibold text-[var(--color-ink)]">
                    {profile.requestedRole ?? profile.role}
                  </dd>
                </div>
                <div>
                  <dt className="text-[var(--color-ink-subtle)]">Sekolah &amp; NPSN</dt>
                  <dd className="mt-0.5 font-semibold text-[var(--color-ink)]">
                    {profile.namaSekolah || '—'}{' '}
                    {profile.npsn && (
                      <span className="font-mono-num text-[var(--color-ink-muted)]">
                        ({profile.npsn})
                      </span>
                    )}
                  </dd>
                </div>
                <div>
                  <dt className="text-[var(--color-ink-subtle)]">Wilayah</dt>
                  <dd className="mt-0.5 font-semibold text-[var(--color-ink)]">
                    {[profile.desa, profile.kecamatan, profile.kodePos]
                      .filter(Boolean)
                      .join(', ') || '—'}
                  </dd>
                </div>
              </dl>
            )}
          </section>
        )}
      </motion.div>
    </main>
  )
}
