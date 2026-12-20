import { MuriaLogo } from './MuriaLogo'
import { Icon } from './ui/Icon'

export function SetupGuideScreen() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[var(--color-canvas)] px-4 py-10 text-[var(--color-ink)]">
      <div className="animate-fade-in w-full max-w-md rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] p-6 text-center shadow-2xs sm:p-8">
        <div className="mb-5 flex justify-center">
          <MuriaLogo size="lg" subtitle="Portal Pendidikan Terpadu" />
        </div>
        <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--color-line)] bg-[var(--color-surface-muted)]">
          <Icon name="settings" size={18} />
        </div>
        <h1 className="text-base font-bold tracking-tight">
          Layanan Sedang Disiapkan
        </h1>
        <p className="mt-1.5 text-xs leading-relaxed text-[var(--color-ink-muted)]">
          Portal EduMuria sedang dalam tahap penyiapan awal oleh administrator. Silakan
          muat ulang halaman beberapa saat lagi.
        </p>
      </div>
    </main>
  )
}
