import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
} from 'firebase/auth'
import { AnimatePresence, motion } from 'framer-motion'
import { useState, type FormEvent } from 'react'
import { auth, googleProvider } from '../lib/firebase'
import { notifyNewRegistration } from '../lib/notifications'
import { submitPublicRegistrationProfile } from '../services/muriaStore'
import {
  PUBLIC_REGISTRATION_ROLES,
  type PublicRegistrationRole,
} from '../types/muria'
import { getFriendlyErrorMessage } from '../utils/format'
import { KudusSchoolPicker, type KudusSelection } from './KudusSchoolPicker'
import { MuriaLogo } from './MuriaLogo'
import { Icon } from './ui/Icon'

interface AuthViewProps {
  onOpenGuide: () => void
}

const EMPTY_SCHOOL: KudusSelection = {
  npsn: '',
  namaSekolah: '',
  bentukSekolah: '',
  kecamatan: '',
  desa: '',
  kodePos: '',
  alamatSekolah: '',
}

export function AuthView({ onOpenGuide }: AuthViewProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)

  // Public registration fields
  const [nama, setNama] = useState('')
  const [nip, setNip] = useState('')
  const [role, setRole] = useState<PublicRegistrationRole>('Guru Kelas')
  const [school, setSchool] = useState<KudusSelection>(EMPTY_SCHOOL)

  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!auth) return

    setError(null)
    if (mode === 'register') {
      if (!nama.trim()) {
        setError('Nama lengkap wajib diisi.')
        return
      }
      if (!school.namaSekolah.trim() || !school.kecamatan.trim()) {
        setError('Pilih sekolah (NPSN) atau isi nama sekolah serta kecamatan.')
        return
      }
    }

    setSubmitting(true)
    try {
      if (mode === 'login') {
        const rawId = email.trim().toLowerCase()
        const isFullEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawId)
        const cleanUser = rawId.replace(/[^a-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '')
        const resolvedEmail = isFullEmail ? rawId : `${cleanUser}@edumuria.id`
        await signInWithEmailAndPassword(auth, resolvedEmail, password)
      } else {
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password)
        await submitPublicRegistrationProfile(cred.user.uid, {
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
          email: email.trim(),
        })
        void notifyNewRegistration({
          applicantName: nama.trim(),
          schoolName: school.namaSekolah.trim(),
          requestedRole: role,
        })
      }
    } catch (err) {
      setError(getFriendlyErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  async function handleGoogleAuth() {
    if (!auth || !googleProvider) return
    setError(null)
    setSubmitting(true)
    try {
      await signInWithPopup(auth, googleProvider)
    } catch (err) {
      setError(getFriendlyErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="auth-canvas flex min-h-[100dvh] w-full flex-col items-center justify-center bg-[var(--color-canvas)] px-4 py-6 text-[var(--color-ink)] pt-safe pb-safe sm:px-6 sm:py-10">
      <motion.div
        layout
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
        className={`w-full ${mode === 'register' ? 'max-w-lg' : 'max-w-[420px]'}`}
      >
        <div className="rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface)] p-5 shadow-sm sm:p-7">
          {/* Centered Brand Header */}
          <div className="mb-5 flex flex-col items-center text-center">
            <MuriaLogo size="md" subtitle="Portal Pendidikan Terpadu" />
            <h1 className="mt-4 text-xl font-bold tracking-tight text-[var(--color-ink)] sm:text-2xl">
              {mode === 'login' ? 'Masuk ke EduMuria' : 'Daftar Akun Sekolah'}
            </h1>
            <p className="mt-1 max-w-xs text-xs leading-relaxed text-[var(--color-ink-muted)]">
              {mode === 'login'
                ? 'Gunakan akun terdaftar untuk membuka ruang kerja sekolah Anda.'
                : 'Pilih satuan pendidikan dan ajukan verifikasi Super Admin.'}
            </p>
          </div>

          {/* Mode Switcher — 44px touch target */}
          <div
            role="tablist"
            aria-label="Mode autentikasi"
            className="relative mb-5 grid grid-cols-2 rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] p-1"
          >
            {(['login', 'register'] as const).map((tab) => {
              const active = mode === tab
              return (
                <button
                  key={tab}
                  id={tab === 'login' ? 'auth-tab-login' : 'auth-tab-register'}
                  role="tab"
                  aria-selected={active}
                  type="button"
                  onClick={() => {
                    setMode(tab)
                    setError(null)
                  }}
                  className={`relative z-10 min-h-[42px] rounded-lg px-3 text-xs font-semibold transition-colors ${
                    active
                      ? 'text-[var(--color-brand-ink)]'
                      : 'text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="auth-mode-pill"
                      transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                      className="absolute inset-0 -z-10 rounded-lg bg-[var(--color-brand)]"
                    />
                  )}
                  {tab === 'login' ? 'Masuk' : 'Daftar Sekolah'}
                </button>
              )
            })}
          </div>

          {/* Inline Error Summary */}
          <AnimatePresence mode="wait">
            {error && (
              <motion.div
                key="auth-error"
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                role="alert"
                aria-live="polite"
                className="mb-4 rounded-xl border border-[var(--color-ink)] bg-[var(--color-surface-muted)] px-3.5 py-2.5 text-xs font-medium leading-relaxed text-[var(--color-ink)]"
              >
                {error}
              </motion.div>
            )}
          </AnimatePresence>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className="space-y-3.5"
              >
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="reg-nama"
                      className="mb-1.5 block text-xs font-medium text-[var(--color-ink-muted)]"
                    >
                      Nama Lengkap *
                    </label>
                    <input
                      id="reg-nama"
                      type="text"
                      required
                      autoComplete="name"
                      value={nama}
                      onChange={(e) => setNama(e.target.value)}
                      placeholder="Nama lengkap & gelar"
                      className="min-h-[44px] w-full rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] px-3.5 text-base outline-none transition focus:border-[var(--color-ink)] sm:text-sm"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="reg-role"
                      className="mb-1.5 block text-xs font-medium text-[var(--color-ink-muted)]"
                    >
                      Peran Diajukan *
                    </label>
                    <select
                      id="reg-role"
                      value={role}
                      onChange={(e) => setRole(e.target.value as PublicRegistrationRole)}
                      className="min-h-[44px] w-full rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] px-3.5 text-base outline-none transition focus:border-[var(--color-ink)] sm:text-sm"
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
                  <label
                    htmlFor="reg-nip"
                    className="mb-1.5 block text-xs font-medium text-[var(--color-ink-muted)]"
                  >
                    NIP / NUPTK (Opsional)
                  </label>
                  <input
                    id="reg-nip"
                    type="text"
                    inputMode="numeric"
                    value={nip}
                    onChange={(e) => setNip(e.target.value)}
                    placeholder="Nomor induk pegawai / NUPTK"
                    className="font-mono-num min-h-[44px] w-full rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] px-3.5 text-base outline-none transition focus:border-[var(--color-ink)] sm:text-sm"
                  />
                </div>

                <KudusSchoolPicker value={school} onChange={setSchool} />
              </motion.div>
            )}

            <div className={mode === 'register' ? 'grid grid-cols-1 gap-3 sm:grid-cols-2' : 'space-y-3.5'}>
              <div>
                <label
                  htmlFor="auth-email"
                  className="mb-1.5 block text-xs font-medium text-[var(--color-ink-muted)]"
                >
                  {mode === 'login' ? 'Username atau Email *' : 'Email *'}
                </label>
                <input
                  id="auth-email"
                  type={mode === 'login' ? 'text' : 'email'}
                  required
                  inputMode={mode === 'login' ? 'text' : 'email'}
                  autoComplete="username"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={
                    mode === 'login' ? 'admin atau nama@sekolah.sch.id' : 'nama@sekolah.sch.id'
                  }
                  className="min-h-[44px] w-full rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] px-3.5 text-base outline-none transition focus:border-[var(--color-ink)] sm:text-sm"
                />
              </div>

              <div>
                <label
                  htmlFor="auth-password"
                  className="mb-1.5 block text-xs font-medium text-[var(--color-ink-muted)]"
                >
                  Kata Sandi *
                </label>
                <div className="relative">
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimal 6 karakter"
                    className="min-h-[44px] w-full rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] py-2 pr-12 pl-3.5 text-base outline-none transition focus:border-[var(--color-ink)] sm:text-sm"
                  />
                  <button
                    id="toggle-password-btn"
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                    className="absolute top-1/2 right-1 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-lg text-[var(--color-ink-subtle)] transition hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-ink)]"
                  >
                    <Icon name={showPassword ? 'eyeOff' : 'eye'} size={16} />
                  </button>
                </div>
              </div>
            </div>

            {mode === 'register' && (
              <p className="rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--color-ink-muted)]">
                Pendaftaran baru masuk ke daftar <strong>Menunggu Persetujuan</strong> dan
                otomatis aktif setelah disetujui oleh Super Admin EduMuria.
              </p>
            )}

            <button
              id="auth-submit-btn"
              type="submit"
              disabled={submitting}
              className="btn-primary flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60"
            >
              <span>
                {submitting
                  ? 'Memproses...'
                  : mode === 'login'
                    ? 'Masuk'
                    : 'Ajukan Pendaftaran'}
              </span>
              {!submitting && <Icon name="arrowRight" size={16} />}
            </button>
          </form>

          {mode === 'login' && (
            <>
              <div className="my-4 flex items-center gap-3">
                <div className="h-px flex-1 bg-[var(--color-line)]" />
                <span className="text-[11px] font-medium text-[var(--color-ink-subtle)]">
                  atau lanjutkan dengan
                </span>
                <div className="h-px flex-1 bg-[var(--color-line)]" />
              </div>

              <button
                id="auth-google-btn"
                type="button"
                disabled={submitting}
                onClick={handleGoogleAuth}
                className="flex min-h-[46px] w-full items-center justify-center gap-2.5 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] px-4 text-sm font-semibold text-[var(--color-ink)] transition hover:bg-[var(--color-surface-muted)] disabled:opacity-60"
              >
                <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="currentColor"
                    d="M12.24 10.285V14.4h6.806c-.275 1.765-2.056 5.174-6.806 5.174-4.095 0-7.439-3.389-7.439-7.574s3.345-7.574 7.439-7.574c2.33 0 3.891.989 4.785 1.849l3.254-3.138C18.189 1.186 15.479 0 12.24 0c-6.635 0-12 5.365-12 12s5.365 12 12 12c6.926 0 11.52-4.869 11.52-11.726 0-.788-.085-1.39-.189-1.989H12.24z"
                  />
                </svg>
                Masuk dengan Google
              </button>
            </>
          )}

          <div className="mt-5 flex items-center justify-between border-t border-[var(--color-line)] pt-4 text-xs">
            <span className="flex items-center gap-1.5 text-[var(--color-ink-subtle)]">
              <Icon name="shield" size={14} className="text-[var(--color-ink)]" />
              EduMuria · Portal Pendidikan Terpadu
            </span>
            <button
              id="open-public-guide-btn"
              type="button"
              onClick={onOpenGuide}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-2 font-medium text-[var(--color-ink)] underline-offset-4 transition hover:bg-[var(--color-surface-muted)] hover:underline"
            >
              <Icon name="book" size={14} />
              Panduan
            </button>
          </div>
        </div>

        <p className="mt-4 text-center text-[11px] text-[var(--color-ink-subtle)]">
          Ruang kerja pendidikan terpadu · TA 2026 / 2027
        </p>
      </motion.div>
    </main>
  )
}
