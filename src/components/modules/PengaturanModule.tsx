import { linkWithPopup, updatePassword } from 'firebase/auth'
import { Icon } from '../ui/Icon'
import { useState, type FormEvent } from 'react'
import { auth, googleProvider } from '../../lib/firebase'
import {
  enableDevicePushNotifications,
  getNotificationPermissionState,
  isIosSafariWithoutInstall,
} from '../../lib/notifications'
import {
  DEFAULT_GEMINI_MODEL,
  GEMINI_FREE_TIER_MODELS,
  listAvailableGeminiModels,
  testGeminiConnection,
} from '../../services/gemini'
import type { UserProfile } from '../../types/muria'
import { KudusSchoolPicker } from '../KudusSchoolPicker'

interface PengaturanModuleProps {
  profile: UserProfile
  geminiKey: string
  onGeminiKeyChange: (value: string) => void
  theme: 'light' | 'dark'
  onToggleTheme: () => void
  onSaveProfile: (profile: UserProfile) => Promise<void>
  onNotify?: (text: string, tone?: 'success' | 'error') => void
}

export function PengaturanModule({
  profile,
  geminiKey,
  onGeminiKeyChange,
  theme,
  onToggleTheme,
  onSaveProfile,
  onNotify,
}: PengaturanModuleProps) {
  const [form, setForm] = useState<UserProfile>({
    ...profile,
    geminiModel: profile.geminiModel || DEFAULT_GEMINI_MODEL,
  })
  const [showKey, setShowKey] = useState(false)
  const [saving, setSaving] = useState(false)
  const [testingAi, setTestingAi] = useState(false)
  const [loadingModels, setLoadingModels] = useState(false)
  const [dynamicModels, setDynamicModels] = useState<Array<{ id: string; label: string }>>([])
  const [activatingPush, setActivatingPush] = useState(false)
  const [notifPermission, setNotifPermission] = useState(getNotificationPermissionState)
  const [linkingGoogle, setLinkingGoogle] = useState(false)
  const [googleLinkedEmail, setGoogleLinkedEmail] = useState<string>(() => {
    const gp = auth?.currentUser?.providerData.find((p) => p.providerId === 'google.com')
    return gp?.email ?? ''
  })
  const [newPassword, setNewPassword] = useState('')
  const [changingPassword, setChangingPassword] = useState(false)

  const iosNeedsHomeScreen = isIosSafariWithoutInstall()

  const modelOptions = [...(dynamicModels.length > 0 ? dynamicModels : GEMINI_FREE_TIER_MODELS)]
  if (form.geminiModel && !modelOptions.some((m) => m.id === form.geminiModel)) {
    modelOptions.unshift({ id: form.geminiModel, label: form.geminiModel })
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    try {
      await onSaveProfile(form)
    } catch {
      // App sudah menampilkan galat.
    } finally {
      setSaving(false)
    }
  }

  async function handleTestAiKey() {
    if (!geminiKey.trim()) {
      onNotify?.('Masukkan kunci Gemini terlebih dahulu.', 'error')
      return
    }
    setTestingAi(true)
    try {
      const msg = await testGeminiConnection(geminiKey, form.geminiModel)
      onNotify?.(msg)
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Gagal menguji kunci Gemini.', 'error')
    } finally {
      setTestingAi(false)
    }
  }

  async function handleLoadModels() {
    if (!geminiKey.trim()) {
      onNotify?.('Masukkan kunci Gemini terlebih dahulu untuk memuat daftar model.', 'error')
      return
    }
    setLoadingModels(true)
    try {
      const list = await listAvailableGeminiModels(geminiKey)
      if (list.length > 0) {
        setDynamicModels(list)
        onNotify?.(`Berhasil memuat ${list.length} model Gemini dari akun Anda.`)
      } else {
        onNotify?.('Tidak ditemukan model yang mendukung generateContent.', 'error')
      }
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Gagal memuat daftar model.', 'error')
    } finally {
      setLoadingModels(false)
    }
  }

  async function handleActivatePush() {
    setActivatingPush(true)
    try {
      const res = await enableDevicePushNotifications(form)
      setNotifPermission(getNotificationPermissionState())
      onNotify?.(res.message, res.ok ? 'success' : 'error')
    } finally {
      setActivatingPush(false)
    }
  }

  async function handleLinkGoogle() {
    if (!auth?.currentUser || !googleProvider) {
      onNotify?.('Layanan autentikasi belum siap.', 'error')
      return
    }
    setLinkingGoogle(true)
    try {
      const cred = await linkWithPopup(auth.currentUser, googleProvider)
      const gp = cred.user.providerData.find((p) => p.providerId === 'google.com')
      setGoogleLinkedEmail(gp?.email || cred.user.email || 'Tertaut')
      onNotify?.(
        'Akun Google berhasil ditautkan! Mulai sekarang Anda bisa masuk langsung memakai tombol Google tanpa membuat akun baru.',
      )
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal menautkan akun Google.'
      onNotify?.(
        msg.includes('credential-already-in-use')
          ? 'Email Google tersebut sudah dipakai di akun lain. Gunakan email Google lain atau minta Super Admin menggabungkan akun.'
          : msg,
        'error',
      )
    } finally {
      setLinkingGoogle(false)
    }
  }

  async function handleChangePassword() {
    if (!auth?.currentUser) return
    if (newPassword.trim().length < 6) {
      onNotify?.('Kata sandi baru minimal 6 karakter.', 'error')
      return
    }
    setChangingPassword(true)
    try {
      await updatePassword(auth.currentUser, newPassword.trim())
      setNewPassword('')
      onNotify?.('Kata sandi akun EduMuria berhasil diperbarui.')
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal mengubah kata sandi.'
      onNotify?.(
        msg.includes('requires-recent-login')
          ? 'Demi keamanan, silakan keluar lalu masuk kembali sebelum mengganti kata sandi.'
          : msg,
        'error',
      )
    } finally {
      setChangingPassword(false)
    }
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col gap-3 border-b border-[var(--color-line)] pb-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--color-ink)]">
            Pengaturan Akun, AI &amp; Notifikasi
          </h1>
          <p className="mt-1 text-sm text-[var(--color-ink-muted)]">
            Kelola identitas guru, satuan pendidikan, keamanan login &amp; tautan Google, kunci
            Gemini gratis pribadi, notifikasi HP, serta tema Terang/Gelap.
          </p>
        </div>

        <button
          type="button"
          onClick={onToggleTheme}
          className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--color-ink)] transition hover:bg-[var(--color-surface-muted)]"
        >
          {theme === 'dark' ? (
            <Icon name="sun" size={14} className="h-3.5 w-3.5" />
          ) : (
            <Icon name="moon" size={14} className="h-3.5 w-3.5" />
          )}
          Mode {theme === 'dark' ? 'Terang' : 'Gelap'}
        </button>
      </div>

      <form
        onSubmit={handleSubmit}
        className="max-w-2xl space-y-5 rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface)] p-5 shadow-xs sm:p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] px-3.5 py-2.5 text-xs">
          <div className="flex items-center gap-2">
            <Icon name="shield" size={14} className="h-3.5 w-3.5 text-[var(--color-ink)]" />
            <span className="text-[var(--color-ink-muted)]">Peran Akun:</span>
            <strong className="text-[var(--color-ink)]">{profile.role}</strong>
          </div>
          <span className="text-[11px] text-[var(--color-ink-subtle)]">
            Perubahan peran dikelola oleh Super Admin
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">
              Nama Lengkap *
            </label>
            <input
              type="text"
              required
              value={form.nama}
              onChange={(e) => setForm({ ...form, nama: e.target.value })}
              className="min-h-[44px] w-full rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] px-3 text-base outline-none focus:border-[var(--color-ink)] sm:text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">
              NIP / NUPTK
            </label>
            <input
              type="text"
              inputMode="numeric"
              value={form.nip}
              onChange={(e) => setForm({ ...form, nip: e.target.value })}
              placeholder="Opsional"
              className="font-mono-num min-h-[44px] w-full rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] px-3 text-base outline-none focus:border-[var(--color-ink)] sm:text-sm"
            />
          </div>
        </div>

        <KudusSchoolPicker
          value={{
            npsn: form.npsn,
            namaSekolah: form.namaSekolah,
            bentukSekolah: form.bentukSekolah,
            kecamatan: form.kecamatan,
            desa: form.desa,
            kodePos: form.kodePos,
            alamatSekolah: form.alamatSekolah,
          }}
          onChange={(next) =>
            setForm((prev) => ({
              ...prev,
              npsn: next.npsn,
              namaSekolah: next.namaSekolah,
              bentukSekolah: next.bentukSekolah,
              kecamatan: next.kecamatan,
              desa: next.desa,
              kodePos: next.kodePos,
              alamatSekolah: next.alamatSekolah,
            }))
          }
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">
              Kelas Ampuan
            </label>
            <input
              type="text"
              value={form.kelasAmpuan}
              onChange={(e) => setForm({ ...form, kelasAmpuan: e.target.value })}
              placeholder="Contoh: Kelas 4A"
              className="min-h-[44px] w-full rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] px-3 text-base outline-none focus:border-[var(--color-ink)] sm:text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">
              Mata Pelajaran
            </label>
            <input
              type="text"
              value={form.mataPelajaran}
              onChange={(e) => setForm({ ...form, mataPelajaran: e.target.value })}
              placeholder="Contoh: Guru Kelas / Matematika"
              className="min-h-[44px] w-full rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] px-3 text-base outline-none focus:border-[var(--color-ink)] sm:text-sm"
            />
          </div>
        </div>

        {/* Gemini Free Tier BYOK Section */}
        <div className="space-y-3 rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor="settings-gemini-key"
              className="flex items-center gap-1.5 text-xs font-semibold text-[var(--color-ink)]"
            >
              <Icon name="key" size={14} className="h-3.5 w-3.5" />
              Kunci Gemini pribadi untuk RPM dan Bank Soal
            </label>
            <a
              href="https://aistudio.google.com/apikey"
              target="_blank"
              rel="noreferrer"
              className="text-[11px] font-semibold text-[var(--color-ink)] underline underline-offset-4"
            >
              Buka Google AI Studio →
            </a>
          </div>
          <p className="text-xs leading-relaxed text-[var(--color-ink-subtle)]">
            Kunci langsung aktif di tab ini dan terhapus saat Anda memuat ulang halaman atau keluar.
            EduMuria meneruskan permintaan ke Google melalui server tanpa menyimpan kunci di profil.
            Hindari memasukkan data pribadi siswa.
          </p>

          <div className="relative">
            <input
              id="settings-gemini-key"
              type={showKey ? 'text' : 'password'}
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              maxLength={256}
              value={geminiKey}
              onChange={(e) => {
                setDynamicModels([])
                onGeminiKeyChange(e.target.value.trim())
              }}
              placeholder="Tempel kunci Gemini (AIza...)"
              className="font-mono-num min-h-[44px] w-full rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] py-2 pr-11 pl-3 text-xs outline-none focus:border-[var(--color-ink)]"
            />
            <button
              type="button"
              onClick={() => setShowKey((prev) => !prev)}
              aria-label="Tampilkan atau sembunyikan kunci Gemini"
              className="absolute top-1/2 right-1.5 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-[var(--color-ink-subtle)] hover:text-[var(--color-ink)]"
            >
              {showKey ? (
                <Icon name="eyeOff" size={16} className="h-4 w-4" />
              ) : (
                <Icon name="eye" size={16} className="h-4 w-4" />
              )}
            </button>
          </div>

          {geminiKey && (
            <button
              type="button"
              className="text-xs font-semibold underline underline-offset-4"
              onClick={() => {
                setShowKey(false)
                setDynamicModels([])
                onGeminiKeyChange('')
              }}
            >
              Hapus kunci dari sesi ini
            </button>
          )}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
            <select
              aria-label="Model Gemini Free Tier"
              value={form.geminiModel || DEFAULT_GEMINI_MODEL}
              onChange={(e) => setForm({ ...form, geminiModel: e.target.value })}
              className="min-h-[42px] rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] px-3 text-xs font-medium outline-none sm:col-span-6"
            >
              {modelOptions.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={loadingModels}
              onClick={() => void handleLoadModels()}
              className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] px-3 text-xs font-semibold text-[var(--color-ink)] hover:bg-[var(--color-surface-muted)] disabled:opacity-50 sm:col-span-3"
            >
              <Icon name="refresh" size={14} className={`h-3.5 w-3.5 ${loadingModels ? 'animate-spin' : ''}`} />
              Muat Model
            </button>
            <button
              type="button"
              disabled={testingAi}
              onClick={() => void handleTestAiKey()}
              className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-[var(--color-ink)] bg-[var(--color-surface)] px-3 text-xs font-semibold text-[var(--color-ink)] hover:bg-[var(--color-surface-muted)] disabled:opacity-50 sm:col-span-3"
            >
              <Icon name="sparkles" size={14} className="h-3.5 w-3.5" />
              {testingAi ? 'Menguji...' : 'Uji Kunci'}
            </button>
          </div>
        </div>

        {/* Mobile Push Notification & Daily Reminder Section */}
        <div className="space-y-3 rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--color-ink)]">
              <Icon name="bell" size={14} className="h-3.5 w-3.5" />
              Notifikasi HP &amp; Pengingat Harian
            </div>
            <span className="inline-flex items-center gap-1 rounded-md border border-[var(--color-line)] bg-[var(--color-surface)] px-2 py-0.5 text-[11px] font-medium">
              {notifPermission === 'granted' ? (
                <>
                  <Icon name="check" size={12} className="h-3 w-3 text-emerald-600" />
                  Aktif
                </>
              ) : notifPermission === 'denied' ? (
                'Diblokir Browser'
              ) : (
                'Belum Aktif'
              )}
            </span>
          </div>

          <p className="text-xs leading-relaxed text-[var(--color-ink-subtle)]">
            Terima pengumuman langsung dari Super Admin, pemberitahuan persetujuan akun, serta
            pengingat harian absensi &amp; jurnal mengajar langsung di HP Anda.
          </p>

          {iosNeedsHomeScreen && (
            <p className="rounded-lg border border-[var(--color-line-strong)] bg-[var(--color-surface)] px-3 py-2 text-xs text-[var(--color-ink)]">
              <strong>Pengguna iPhone/iPad:</strong> Ketuk ikon <em>Bagikan</em> lalu pilih{' '}
              <strong>Tambahkan ke Layar Utama</strong>, kemudian buka EduMuria dari ikon di Layar
              Utama agar notifikasi HP bisa diaktifkan.
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="flex items-center gap-2 text-xs font-medium text-[var(--color-ink)]">
              <input
                type="checkbox"
                checked={Boolean(form.dailyReminderEnabled)}
                onChange={(e) =>
                  setForm({ ...form, dailyReminderEnabled: e.target.checked })
                }
                className="h-4 w-4 accent-[var(--color-brand)]"
              />
              Aktifkan pengingat absensi &amp; jurnal harian (Senin–Jumat, 07:00 WIB)
            </label>

            <button
              type="button"
              disabled={activatingPush}
              onClick={() => void handleActivatePush()}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--color-line-strong)] bg-[var(--color-surface)] px-3.5 text-xs font-semibold text-[var(--color-ink)] transition hover:bg-[var(--color-surface-muted)] disabled:opacity-50"
            >
              <Icon name="bell" size={14} className="h-3.5 w-3.5" />
              {activatingPush ? 'Mengaktifkan...' : 'Aktifkan Notifikasi HP'}
            </button>
          </div>
        </div>

        <div className="space-y-3 rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--color-ink)]">
              <Icon name="link" size={14} className="h-3.5 w-3.5" />
              Keamanan Login &amp; Tautan Akun Google
            </div>
            {googleLinkedEmail && (
              <span className="inline-flex items-center gap-1 rounded-md border border-[var(--color-line)] bg-[var(--color-surface)] px-2 py-0.5 text-[11px] font-medium">
                <Icon name="check" size={12} className="h-3 w-3 text-emerald-600" />
                Google: {googleLinkedEmail}
              </span>
            )}
          </div>

          <p className="text-xs leading-relaxed text-[var(--color-ink-subtle)]">
            Tautkan akun Google pribadi Anda ke akun EduMuria ini agar login berikutnya cukup 1 klik
            tombol Google tanpa membuat akun ganda, dan ubah kata sandi bawaan demi keamanan.
          </p>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="flex items-end">
              <button
                type="button"
                disabled={linkingGoogle || Boolean(googleLinkedEmail)}
                onClick={() => void handleLinkGoogle()}
                className="inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl border border-[var(--color-line-strong)] bg-[var(--color-surface)] px-3.5 text-xs font-semibold text-[var(--color-ink)] transition hover:bg-[var(--color-surface-muted)] disabled:opacity-50"
              >
                <Icon name="link" size={14} className="h-3.5 w-3.5" />
                {googleLinkedEmail
                  ? 'Akun Google Sudah Tertaut'
                  : linkingGoogle
                    ? 'Menautkan Google...'
                    : 'Tautkan Akun Google'}
              </button>
            </div>

            <div className="flex items-end gap-2">
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Kata sandi baru (min. 6 karakter)"
                className="min-h-[40px] flex-1 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] px-3 text-xs outline-none focus:border-[var(--color-ink)]"
              />
              <button
                type="button"
                disabled={changingPassword || newPassword.trim().length < 6}
                onClick={() => void handleChangePassword()}
                className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl border border-[var(--color-line-strong)] bg-[var(--color-surface)] px-3 text-xs font-semibold text-[var(--color-ink)] transition hover:bg-[var(--color-surface-muted)] disabled:opacity-50"
              >
                <Icon name="lock" size={14} className="h-3.5 w-3.5" />
                {changingPassword ? 'Menyimpan...' : 'Ubah Sandi'}
              </button>
            </div>
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="btn-primary inline-flex min-h-[46px] items-center gap-2 rounded-xl px-5 text-sm font-semibold transition disabled:opacity-50"
        >
          <Icon name="save" size={16} className="h-4 w-4" />
          {saving ? 'Menyimpan...' : 'Simpan Pengaturan'}
        </button>
      </form>
    </div>
  )
}
