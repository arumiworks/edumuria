import { Download, Printer, Sparkles, Trash2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { generateRpmWithGemini } from '../../services/gemini'
import type { RpmModule, RpmModuleInput, UserProfile } from '../../types/muria'
import { exportRpmPdf } from '../../utils/exportDocuments'
import { R2ArchivePanel } from '../R2ArchivePanel'

interface RpmModuleViewProps {
  profile?: UserProfile
  activeNpsn?: string
  modules: RpmModule[]
  geminiApiKey: string
  geminiModel?: string
  initialDraft?: Partial<RpmModuleInput> | null
  onCreate: (input: RpmModuleInput) => Promise<void>
  onDelete: (id: string) => Promise<void>
  onNotify: (text: string, tone?: 'success' | 'error') => void
}

const EMPTY_RPM: RpmModuleInput = {
  judul: '',
  mapel: '',
  fase: 'Fase A',
  kelas: '1',
  alokasiWaktu: '2 x 35 menit',
  dimensiProfil: '',
  praktikPedagogis: '',
  capaianPembelajaran: '',
  tujuanPembelajaran: '',
  langkahKegiatan: '',
  asesmen: '',
}

export function RpmModuleView({
  profile,
  activeNpsn,
  modules,
  geminiApiKey,
  geminiModel,
  initialDraft,
  onCreate,
  onDelete,
  onNotify,
}: RpmModuleViewProps) {
  const [form, setForm] = useState<RpmModuleInput>(() => ({
    ...EMPTY_RPM,
    ...initialDraft,
  }))
  const [generating, setGenerating] = useState(false)
  const [saving, setSaving] = useState(false)
  const [selected, setSelected] = useState<RpmModule | null>(null)

  async function handleGenerateAi() {
    if (!geminiApiKey.trim()) {
      onNotify(
        'Masukkan kunci Gemini gratis pribadi Anda di menu Pengaturan untuk menggunakan penyusun RPM otomatis.',
        'error',
      )
      return
    }
    if (!form.judul.trim() || !form.mapel.trim()) {
      onNotify('Isi Judul/Topik dan Mata Pelajaran terlebih dahulu.', 'error')
      return
    }
    setGenerating(true)
    try {
      const aiDraft = await generateRpmWithGemini(geminiApiKey, form, geminiModel)
      setForm((prev) => ({ ...prev, ...aiDraft }))
      onNotify('Draf RPM Pembelajaran Mendalam berhasil disusun oleh Gemini. Silakan tinjau lalu simpan.')
    } catch (error) {
      onNotify(
        error instanceof Error ? error.message : 'Gagal menghubungi layanan Asisten AI.',
        'error',
      )
    } finally {
      setGenerating(false)
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!form.judul.trim() || !form.mapel.trim()) return
    setSaving(true)
    try {
      await onCreate(form)
      setForm(EMPTY_RPM)
    } catch {
      // App sudah menampilkan galat. Draf RPM tetap terisi.
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--color-ink)]">
            Generator RPM (Modul Ajar)
          </h1>
          <p className="mt-1 text-sm text-[var(--color-ink-muted)]">
            Susun Rencana Pembelajaran Mendalam secara manual atau berbantuan Asisten AI,
            tersimpan otomatis lengkap unduh PDF resmi.
          </p>
        </div>
        {selected && (
          <div className="no-print flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                exportRpmPdf(selected, profile)
                onNotify(`PDF Modul Ajar "${selected.judul}" berhasil diunduh.`)
              }}
              className="btn-primary inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              Unduh PDF
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--color-ink)] hover:bg-[var(--color-surface-muted)]"
            >
              <Printer className="h-4 w-4" aria-hidden="true" />
              Cetak
            </button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <form
          onSubmit={handleSubmit}
          className="no-print space-y-3.5 rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface)] p-5 shadow-xs lg:col-span-5"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[var(--color-ink)]">
              Buat Modul Ajar Baru
            </h2>
            <button
              id="generate-rpm-ai-btn"
              type="button"
              disabled={generating}
              onClick={handleGenerateAi}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--color-brand-soft)] px-3 py-1.5 text-xs font-semibold text-[var(--color-brand)] transition hover:opacity-85 disabled:opacity-50"
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              {generating ? 'Menyusun...' : 'Bantu AI'}
            </button>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--color-ink-muted)]">
              Topik / Judul Modul *
            </label>
            <input
              type="text"
              required
              value={form.judul}
              onChange={(e) => setForm({ ...form, judul: e.target.value })}
              placeholder="Contoh: Sistem Persamaan Linear Dua Variabel"
              className="w-full rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] px-3 py-2 text-sm text-[var(--color-ink)] outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--color-ink-muted)]">
                Mata Pelajaran *
              </label>
              <input
                type="text"
                required
                value={form.mapel}
                onChange={(e) => setForm({ ...form, mapel: e.target.value })}
                placeholder="Matematika"
                className="w-full rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] px-3 py-2 text-sm text-[var(--color-ink)] outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--color-ink-muted)]">
                Alokasi Waktu
              </label>
              <input
                type="text"
                value={form.alokasiWaktu}
                onChange={(e) => setForm({ ...form, alokasiWaktu: e.target.value })}
                className="w-full rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] px-3 py-2 text-sm text-[var(--color-ink)] outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--color-ink-muted)]">
                Fase
              </label>
              <input
                type="text"
                value={form.fase}
                onChange={(e) => setForm({ ...form, fase: e.target.value })}
                className="w-full rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] px-3 py-2 text-sm text-[var(--color-ink)] outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--color-ink-muted)]">
                Kelas
              </label>
              <input
                type="text"
                value={form.kelas}
                onChange={(e) => setForm({ ...form, kelas: e.target.value })}
                className="w-full rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] px-3 py-2 text-sm text-[var(--color-ink)] outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--color-ink-muted)]">
              Capaian Pembelajaran (CP)
            </label>
            <textarea
              rows={2}
              value={form.capaianPembelajaran}
              onChange={(e) =>
                setForm({ ...form, capaianPembelajaran: e.target.value })
              }
              className="w-full rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] px-3 py-2 text-sm text-[var(--color-ink)] outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--color-ink-muted)]">
              Tujuan Pembelajaran (TP)
            </label>
            <textarea
              rows={2}
              value={form.tujuanPembelajaran}
              onChange={(e) =>
                setForm({ ...form, tujuanPembelajaran: e.target.value })
              }
              className="w-full rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] px-3 py-2 text-sm text-[var(--color-ink)] outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--color-ink-muted)]">
              Langkah Kegiatan Pembelajaran
            </label>
            <textarea
              rows={3}
              value={form.langkahKegiatan}
              onChange={(e) => setForm({ ...form, langkahKegiatan: e.target.value })}
              className="w-full rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] px-3 py-2 text-sm text-[var(--color-ink)] outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--color-ink-muted)]">
              Asesmen
            </label>
            <textarea
              rows={2}
              value={form.asesmen}
              onChange={(e) => setForm({ ...form, asesmen: e.target.value })}
              className="w-full rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] px-3 py-2 text-sm text-[var(--color-ink)] outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-xl bg-[var(--color-brand)] px-4 py-2.5 text-sm font-semibold text-[var(--color-brand-ink)] transition hover:bg-[var(--color-brand-hover)] disabled:opacity-50"
          >
            {saving ? 'Menyimpan...' : 'Simpan Modul Ajar'}
          </button>
        </form>

        <section className="space-y-4 lg:col-span-7">
          {selected && (
            <article className="rounded-2xl border border-[var(--color-brand)]/40 bg-[var(--color-surface)] p-6 shadow-xs">
              <div className="flex items-start justify-between gap-3 border-b border-[var(--color-line)] pb-3">
                <div>
                  <p className="text-xs font-semibold text-[var(--color-brand)] uppercase">
                    {selected.mapel} · {selected.fase} · Kelas {selected.kelas} ·{' '}
                    {selected.alokasiWaktu}
                  </p>
                  <h2 className="mt-1 text-xl font-bold text-[var(--color-ink)]">
                    {selected.judul}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="no-print text-xs font-semibold text-[var(--color-ink-subtle)] hover:text-[var(--color-ink)]"
                >
                  Tutup
                </button>
              </div>
              <div className="mt-4 space-y-3 text-sm">
                {selected.capaianPembelajaran && (
                  <div>
                    <h3 className="text-xs font-bold tracking-wide text-[var(--color-ink-subtle)] uppercase">
                      Capaian Pembelajaran
                    </h3>
                    <p className="mt-1 whitespace-pre-line text-[var(--color-ink)]">
                      {selected.capaianPembelajaran}
                    </p>
                  </div>
                )}
                {selected.tujuanPembelajaran && (
                  <div>
                    <h3 className="text-xs font-bold tracking-wide text-[var(--color-ink-subtle)] uppercase">
                      Tujuan Pembelajaran
                    </h3>
                    <p className="mt-1 whitespace-pre-line text-[var(--color-ink)]">
                      {selected.tujuanPembelajaran}
                    </p>
                  </div>
                )}
                {selected.langkahKegiatan && (
                  <div>
                    <h3 className="text-xs font-bold tracking-wide text-[var(--color-ink-subtle)] uppercase">
                      Langkah Kegiatan
                    </h3>
                    <p className="mt-1 whitespace-pre-line text-[var(--color-ink)]">
                      {selected.langkahKegiatan}
                    </p>
                  </div>
                )}
                {selected.asesmen && (
                  <div>
                    <h3 className="text-xs font-bold tracking-wide text-[var(--color-ink-subtle)] uppercase">
                      Asesmen
                    </h3>
                    <p className="mt-1 whitespace-pre-line text-[var(--color-ink)]">
                      {selected.asesmen}
                    </p>
                  </div>
                )}
              </div>
            </article>
          )}

          <div className="no-print space-y-3">
            {modules.length === 0 ? (
              <div className="rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface)] p-10 text-center text-sm text-[var(--color-ink-muted)]">
                Belum ada Modul Ajar / RPM tersimpan.
              </div>
            ) : (
              modules.map((item) => (
                <div
                  key={item.id}
                  className="flex items-start justify-between gap-3 rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface)] p-4 shadow-xs"
                >
                  <button
                    type="button"
                    onClick={() => setSelected(item)}
                    className="flex-1 text-left"
                  >
                    <p className="text-xs font-semibold text-[var(--color-brand)]">
                      {item.mapel} · {item.fase} · Kelas {item.kelas}
                    </p>
                    <h3 className="mt-0.5 text-base font-bold text-[var(--color-ink)] hover:text-[var(--color-brand)]">
                      {item.judul}
                    </h3>
                    <p className="mt-1 line-clamp-2 text-xs text-[var(--color-ink-muted)]">
                      {item.tujuanPembelajaran || item.capaianPembelajaran || 'Klik untuk pratinjau lengkap'}
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (selected?.id === item.id) setSelected(null)
                      void onDelete(item.id)
                    }}
                    aria-label={`Hapus modul ${item.judul}`}
                    className="rounded-lg p-1.5 text-[var(--color-ink-subtle)] hover:bg-rose-500/10 hover:text-rose-600"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      <R2ArchivePanel npsn={activeNpsn || profile?.npsn} kind="rpm" onNotify={onNotify} />
    </div>
  )
}
