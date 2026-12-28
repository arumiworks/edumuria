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
import { Button } from './ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card'
import { Icon } from './ui/Icon'
import { Input } from './ui/input'
import { Label } from './ui/label'
import { Separator } from './ui/separator'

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
    <main className="auth-canvas flex min-h-[100dvh] w-full flex-col items-center justify-center px-4 py-6 text-foreground pt-safe pb-safe sm:px-6 sm:py-10">
      <motion.div
        layout
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
        className={`w-full ${mode === 'register' ? 'max-w-lg' : 'max-w-md'}`}
      >
        <Card className="gap-6 py-6 shadow-lg">
          <CardHeader className="items-center gap-4 px-6 text-center">
            <div className="flex justify-center">
              <MuriaLogo size="md" subtitle="Portal Pendidikan Terpadu" />
            </div>
            <div>
              <CardTitle className="text-2xl font-semibold">
                {mode === 'login' ? 'Masuk ke EduMuria' : 'Daftar Akun Sekolah'}
              </CardTitle>
              <CardDescription className="mt-2 text-sm">
                {mode === 'login'
                  ? 'Gunakan akun terdaftar untuk membuka ruang kerja sekolah Anda.'
                  : 'Pilih satuan pendidikan dan ajukan verifikasi Super Admin.'}
              </CardDescription>
            </div>
          </CardHeader>

          <CardContent className="px-6">
          <div
            role="tablist"
            aria-label="Mode autentikasi"
            className="relative mb-5 grid grid-cols-2 rounded-lg border bg-muted p-1"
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
                  className={`relative z-10 min-h-[42px] rounded-md px-3 text-xs font-semibold transition-colors ${
                    active
                      ? 'text-primary-foreground'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="auth-mode-pill"
                      transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                      className="absolute inset-0 -z-10 rounded-md bg-primary"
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
                className="mb-4 rounded-lg border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs font-medium leading-relaxed text-destructive"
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
                    <Label htmlFor="reg-nama" className="mb-1.5">
                      Nama Lengkap *
                    </Label>
                    <Input
                      id="reg-nama"
                      type="text"
                      required
                      autoComplete="name"
                      value={nama}
                      onChange={(e) => setNama(e.target.value)}
                      placeholder="Nama lengkap & gelar"
                      className="min-h-[44px]"
                    />
                  </div>
                  <div>
                    <Label htmlFor="reg-role" className="mb-1.5">
                      Peran Diajukan *
                    </Label>
                    <select
                      id="reg-role"
                      value={role}
                      onChange={(e) => setRole(e.target.value as PublicRegistrationRole)}
                      className="flex min-h-[44px] w-full rounded-md border border-input bg-background px-3 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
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
                  <Label htmlFor="reg-nip" className="mb-1.5">
                    NIP / NUPTK (Opsional)
                  </Label>
                  <Input
                    id="reg-nip"
                    type="text"
                    inputMode="numeric"
                    value={nip}
                    onChange={(e) => setNip(e.target.value)}
                    placeholder="Nomor induk pegawai / NUPTK"
                    className="font-mono-num min-h-[44px]"
                  />
                </div>

                <KudusSchoolPicker value={school} onChange={setSchool} />
              </motion.div>
            )}

            <div className={mode === 'register' ? 'grid grid-cols-1 gap-3 sm:grid-cols-2' : 'space-y-3.5'}>
              <div>
                <Label htmlFor="auth-email" className="mb-1.5">
                  {mode === 'login' ? 'Username atau Email *' : 'Email *'}
                </Label>
                <Input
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
                  className="min-h-[44px]"
                />
              </div>

              <div>
                <Label htmlFor="auth-password" className="mb-1.5">
                  Kata Sandi *
                </Label>
                <div className="relative">
                  <Input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimal 6 karakter"
                    className="min-h-[44px] pr-12"
                  />
                  <button
                    id="toggle-password-btn"
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                    className="absolute top-1/2 right-1 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground transition hover:bg-accent hover:text-accent-foreground"
                  >
                    <Icon name={showPassword ? 'eyeOff' : 'eye'} size={16} />
                  </button>
                </div>
              </div>
            </div>

            {mode === 'register' && (
              <p className="rounded-lg border bg-muted px-3.5 py-2.5 text-xs leading-relaxed text-muted-foreground">
                Pendaftaran baru masuk ke daftar <strong>Menunggu Persetujuan</strong> dan
                otomatis aktif setelah disetujui oleh Super Admin EduMuria.
              </p>
            )}

            <Button
              id="auth-submit-btn"
              type="submit"
              disabled={submitting}
              className="min-h-[46px] w-full"
            >
              <span>
                {submitting
                  ? 'Memproses...'
                  : mode === 'login'
                    ? 'Masuk'
                    : 'Ajukan Pendaftaran'}
              </span>
              {!submitting && <Icon name="arrowRight" size={16} />}
            </Button>
          </form>

          {mode === 'login' && (
            <>
              <div className="my-4 flex items-center gap-3">
                <Separator className="flex-1" />
                <span className="text-[11px] font-medium text-muted-foreground">
                  atau lanjutkan dengan
                </span>
                <Separator className="flex-1" />
              </div>

              <Button
                id="auth-google-btn"
                type="button"
                variant="outline"
                disabled={submitting}
                onClick={handleGoogleAuth}
                className="min-h-[46px] w-full"
              >
                <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="currentColor"
                    d="M12.24 10.285V14.4h6.806c-.275 1.765-2.056 5.174-6.806 5.174-4.095 0-7.439-3.389-7.439-7.574s3.345-7.574 7.439-7.574c2.33 0 3.891.989 4.785 1.849l3.254-3.138C18.189 1.186 15.479 0 12.24 0c-6.635 0-12 5.365-12 12s5.365 12 12 12c6.926 0 11.52-4.869 11.52-11.726 0-.788-.085-1.39-.189-1.989H12.24z"
                  />
                </svg>
                Masuk dengan Google
              </Button>
            </>
          )}

          <div className="mt-5 flex items-center justify-between border-t pt-4 text-xs">
            <span className="flex items-center gap-1.5 text-muted-foreground">
              <Icon name="shield" size={14} className="text-foreground" />
              EduMuria · Portal Pendidikan Terpadu
            </span>
            <button
              id="open-public-guide-btn"
              type="button"
              onClick={onOpenGuide}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md px-2 font-medium underline-offset-4 transition hover:bg-accent hover:underline"
            >
              <Icon name="book" size={14} />
              Panduan
            </button>
          </div>
          </CardContent>
        </Card>

        <p className="mt-4 text-center text-[11px] text-muted-foreground">
          Ruang kerja pendidikan terpadu · TA 2026 / 2027
        </p>
      </motion.div>
    </main>
  )
}
