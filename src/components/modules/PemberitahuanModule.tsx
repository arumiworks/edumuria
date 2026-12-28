import { Bell, Send, Trash2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import {
  ANNOUNCEMENT_CATEGORIES,
  type AnnouncementCategory,
  type AnnouncementInput,
  type AnnouncementItem,
} from '../../types/muria'

interface PemberitahuanModuleProps {
  announcements: AnnouncementItem[]
  senderName: string
  onCreate: (input: AnnouncementInput) => Promise<void>
  onDelete: (id: string) => Promise<void>
}

export function PemberitahuanModule({
  announcements,
  senderName,
  onCreate,
  onDelete,
}: PemberitahuanModuleProps) {
  const [judul, setJudul] = useState('')
  const [isi, setIsi] = useState('')
  const [kategori, setKategori] = useState<AnnouncementCategory>('Pengumuman')
  const [saving, setSaving] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!judul.trim() || !isi.trim()) return
    setSaving(true)
    try {
      await onCreate({
        judul: judul.trim(),
        isi: isi.trim(),
        kategori,
        pengirim: senderName,
      })
      setJudul('')
      setIsi('')
    } catch {
      // App sudah menampilkan galat. Draf pemberitahuan tetap terisi.
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[var(--color-ink)]">
          Pemberitahuan &amp; Broadcast
        </h1>
        <p className="mt-1 text-sm text-[var(--color-ink-muted)]">
          Kirim pengumuman sekolah, pesan admin, atau perbarui Quote EduMuria hari ini di
          Beranda.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <form
          onSubmit={handleSubmit}
          className="space-y-3.5 rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface)] p-5 shadow-xs lg:col-span-5"
        >
          <h2 className="text-base font-bold text-[var(--color-ink)]">
            Tulis Pemberitahuan Baru
          </h2>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--color-ink-muted)]">
              Kategori
            </label>
            <select
              value={kategori}
              onChange={(e) => setKategori(e.target.value as AnnouncementCategory)}
              className="w-full rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] px-3 py-2 text-sm text-[var(--color-ink)] outline-none"
            >
              {ANNOUNCEMENT_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--color-ink-muted)]">
              Judul *
            </label>
            <input
              type="text"
              required
              value={judul}
              onChange={(e) => setJudul(e.target.value)}
              placeholder="Contoh: Jadwal Penilaian Akhir Semester"
              className="w-full rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] px-3 py-2 text-sm text-[var(--color-ink)] outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--color-ink-muted)]">
              Isi Pesan / Quote *
            </label>
            <textarea
              rows={4}
              required
              value={isi}
              onChange={(e) => setIsi(e.target.value)}
              placeholder="Tulis informasi untuk guru dan staf sekolah..."
              className="w-full rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] px-3 py-2 text-sm text-[var(--color-ink)] outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--color-brand)] px-4 py-2.5 text-sm font-semibold text-[var(--color-brand-ink)] transition hover:bg-[var(--color-brand-hover)] disabled:opacity-50"
          >
            <Send className="h-4 w-4" aria-hidden="true" />
            {saving ? 'Mengirim...' : 'Publikasikan'}
          </button>
        </form>

        <section className="space-y-3 lg:col-span-7">
          {announcements.length === 0 ? (
            <div className="rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface)] p-10 text-center text-sm text-[var(--color-ink-muted)]">
              <Bell className="mx-auto mb-2 h-6 w-6 opacity-50" aria-hidden="true" />
              Belum ada pemberitahuan atau broadcast tersimpan.
            </div>
          ) : (
            announcements.map((item) => (
              <article
                key={item.id}
                className="rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface)] p-4 shadow-xs"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="inline-block rounded-md bg-[var(--color-brand-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--color-brand)]">
                      {item.kategori}
                    </span>
                    <h3 className="mt-1.5 text-base font-bold text-[var(--color-ink)]">
                      {item.judul}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => void onDelete(item.id)}
                    aria-label={`Hapus ${item.judul}`}
                    className="rounded-lg p-1.5 text-[var(--color-ink-subtle)] hover:bg-rose-500/10 hover:text-rose-600"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
                <p className="mt-2 whitespace-pre-line text-sm text-[var(--color-ink-muted)]">
                  {item.isi}
                </p>
                <p className="mt-2.5 text-xs text-[var(--color-ink-subtle)]">
                  Oleh: {item.pengirim}
                </p>
              </article>
            ))
          )}
        </section>
      </div>
    </div>
  )
}
