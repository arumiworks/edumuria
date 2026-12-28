import { Download, Eye, EyeOff, Printer, Sparkles, Trash2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { generateQuestionWithGemini } from '../../services/gemini'
import {
  DIFFICULTY_LEVELS,
  QUESTION_TYPES,
  type DifficultyLevel,
  type QuestionInput,
  type QuestionItem,
  type QuestionType,
  type UserProfile,
} from '../../types/muria'
import { exportBankSoalPdf } from '../../utils/exportDocuments'
import { R2ArchivePanel } from '../R2ArchivePanel'

interface BankSoalModuleProps {
  profile?: UserProfile
  activeNpsn?: string
  questions: QuestionItem[]
  geminiApiKey: string
  geminiModel?: string
  initialSeed?: { mapel: string; kelas: string; topik: string } | null
  onCreate: (input: QuestionInput) => Promise<void>
  onDelete: (id: string) => Promise<void>
  onNotify: (text: string, tone?: 'success' | 'error') => void
}

const EMPTY_QUESTION: QuestionInput = {
  mapel: '',
  kelas: '',
  tipe: 'Pilihan Ganda',
  tingkat: 'Sedang',
  pertanyaan: '',
  opsiA: '',
  opsiB: '',
  opsiC: '',
  opsiD: '',
  kunci: 'A',
  pembahasan: '',
}

export function BankSoalModule({
  profile,
  activeNpsn,
  questions,
  geminiApiKey,
  geminiModel,
  initialSeed,
  onCreate,
  onDelete,
  onNotify,
}: BankSoalModuleProps) {
  const [form, setForm] = useState<QuestionInput>(() => ({
    ...EMPTY_QUESTION,
    mapel: initialSeed?.mapel ?? '',
    kelas: initialSeed?.kelas ?? '',
  }))
  const [aiTopic, setAiTopic] = useState(() => initialSeed?.topik ?? '')
  const [generating, setGenerating] = useState(false)
  const [saving, setSaving] = useState(false)
  const [showAnswers, setShowAnswers] = useState(true)

  async function handleGenerateAi() {
    if (!geminiApiKey.trim()) {
      onNotify(
        'Masukkan kunci Gemini gratis pribadi di menu Pengaturan untuk membuat soal otomatis.',
        'error',
      )
      return
    }
    if (!form.mapel.trim() || !aiTopic.trim()) {
      onNotify('Isi Mata Pelajaran dan Topik Soal terlebih dahulu.', 'error')
      return
    }
    setGenerating(true)
    try {
      const draft = await generateQuestionWithGemini(
        geminiApiKey,
        {
          mapel: form.mapel,
          kelas: form.kelas || 'Umum',
          tipe: form.tipe,
          tingkat: form.tingkat,
          topik: aiTopic,
        },
        geminiModel,
      )
      setForm((prev) => ({ ...prev, ...draft }))
      onNotify('Butir soal berhasil disusun oleh Asisten AI.')
    } catch (error) {
      onNotify(
        error instanceof Error ? error.message : 'Gagal membuat soal dengan Asisten AI.',
        'error',
      )
    } finally {
      setGenerating(false)
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!form.pertanyaan.trim() || !form.mapel.trim()) return
    setSaving(true)
    try {
      await onCreate(form)
      setForm({ ...EMPTY_QUESTION, mapel: form.mapel, kelas: form.kelas })
    } catch {
      // App sudah menampilkan galat. Draf soal tetap terisi.
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--color-ink)]">
            Bank Soal
          </h1>
          <p className="mt-1 text-sm text-[var(--color-ink-muted)]">
            Kelola koleksi soal Pilihan Ganda dan Uraian beserta kunci jawaban lengkap ekspor PDF.
          </p>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowAnswers((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] px-3 py-2 text-xs font-semibold text-[var(--color-ink)]"
          >
            {showAnswers ? (
              <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            {showAnswers ? 'Sembunyikan Kunci' : 'Tampilkan Kunci'}
          </button>
          <button
            type="button"
            disabled={questions.length === 0}
            onClick={() => {
              exportBankSoalPdf(questions, showAnswers, profile)
              onNotify(
                showAnswers
                  ? 'PDF Bank Soal & Kunci Jawaban berhasil diunduh.'
                  : 'PDF Lembar Soal Siswa berhasil diunduh.',
              )
            }}
            className="btn-primary inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Unduh PDF
          </button>
          <button
            type="button"
            disabled={questions.length === 0}
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] px-3 py-2 text-xs font-semibold text-[var(--color-ink)] disabled:opacity-50"
          >
            <Printer className="h-3.5 w-3.5" aria-hidden="true" />
            Cetak
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <form
          onSubmit={handleSubmit}
          className="no-print space-y-3.5 rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface)] p-5 shadow-xs lg:col-span-5"
        >
          <h2 className="text-base font-bold text-[var(--color-ink)]">
            Tambah Butir Soal
          </h2>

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
                placeholder="IPA / Bahasa Indonesia"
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
                placeholder="XI / VIII"
                className="w-full rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] px-3 py-2 text-sm text-[var(--color-ink)] outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--color-ink-muted)]">
                Tipe Soal
              </label>
              <select
                value={form.tipe}
                onChange={(e) => setForm({ ...form, tipe: e.target.value as QuestionType })}
                className="w-full rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] px-3 py-2 text-sm text-[var(--color-ink)] outline-none"
              >
                {QUESTION_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--color-ink-muted)]">
                Tingkat Kesulitan
              </label>
              <select
                value={form.tingkat}
                onChange={(e) =>
                  setForm({ ...form, tingkat: e.target.value as DifficultyLevel })
                }
                className="w-full rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] px-3 py-2 text-sm text-[var(--color-ink)] outline-none"
              >
                {DIFFICULTY_LEVELS.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {lvl}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              value={aiTopic}
              onChange={(e) => setAiTopic(e.target.value)}
              placeholder="Topik untuk bantu AI (opsional)..."
              className="flex-1 rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] px-3 py-2 text-xs text-[var(--color-ink)] outline-none"
            />
            <button
              type="button"
              disabled={generating}
              onClick={handleGenerateAi}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--color-brand-soft)] px-3 py-2 text-xs font-semibold text-[var(--color-brand)]"
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              {generating ? '...' : 'AI'}
            </button>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--color-ink-muted)]">
              Pertanyaan *
            </label>
            <textarea
              rows={3}
              required
              value={form.pertanyaan}
              onChange={(e) => setForm({ ...form, pertanyaan: e.target.value })}
              className="w-full rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] px-3 py-2 text-sm text-[var(--color-ink)] outline-none"
            />
          </div>

          {form.tipe === 'Pilihan Ganda' && (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {(['opsiA', 'opsiB', 'opsiC', 'opsiD'] as const).map((field, idx) => (
                <input
                  key={field}
                  type="text"
                  value={form[field]}
                  onChange={(e) => setForm({ ...form, [field]: e.target.value })}
                  placeholder={`Opsi ${String.fromCharCode(65 + idx)}`}
                  className="rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] px-3 py-1.5 text-xs text-[var(--color-ink)] outline-none"
                />
              ))}
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--color-ink-muted)]">
                Kunci Jawaban
              </label>
              <input
                type="text"
                value={form.kunci}
                onChange={(e) => setForm({ ...form, kunci: e.target.value })}
                placeholder="A / B / C / D atau uraian"
                className="w-full rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] px-3 py-2 text-sm text-[var(--color-ink)] outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--color-ink-muted)]">
                Pembahasan Singkat
              </label>
              <input
                type="text"
                value={form.pembahasan}
                onChange={(e) => setForm({ ...form, pembahasan: e.target.value })}
                className="w-full rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] px-3 py-2 text-sm text-[var(--color-ink)] outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-xl bg-[var(--color-brand)] px-4 py-2.5 text-sm font-semibold text-[var(--color-brand-ink)] transition hover:bg-[var(--color-brand-hover)] disabled:opacity-50"
          >
            {saving ? 'Menyimpan...' : 'Simpan ke Bank Soal'}
          </button>
        </form>

        <section className="space-y-3 lg:col-span-7">
          {questions.length === 0 ? (
            <div className="rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface)] p-10 text-center text-sm text-[var(--color-ink-muted)]">
              Belum ada butir soal tersimpan.
            </div>
          ) : (
            questions.map((item, idx) => (
              <article
                key={item.id}
                className="rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface)] p-4 shadow-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-mono-num font-bold text-[var(--color-brand)]">
                      #{idx + 1}
                    </span>
                    <span className="font-semibold text-[var(--color-ink)]">
                      {item.mapel} {item.kelas && `· ${item.kelas}`}
                    </span>
                    <span className="rounded-md bg-[var(--color-surface-muted)] px-2 py-0.5 text-[11px] text-[var(--color-ink-muted)]">
                      {item.tipe}
                    </span>
                    <span className="rounded-md bg-[var(--color-surface-muted)] px-2 py-0.5 text-[11px] text-[var(--color-ink-muted)]">
                      {item.tingkat}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => void onDelete(item.id)}
                    aria-label="Hapus soal"
                    className="no-print rounded-lg p-1 text-[var(--color-ink-subtle)] hover:bg-rose-500/10 hover:text-rose-600"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>

                <p className="mt-2 whitespace-pre-line text-sm font-medium text-[var(--color-ink)]">
                  {item.pertanyaan}
                </p>

                {item.tipe === 'Pilihan Ganda' && (
                  <ul className="mt-2.5 grid grid-cols-1 gap-1 text-xs text-[var(--color-ink-muted)] sm:grid-cols-2">
                    {item.opsiA && <li>A. {item.opsiA}</li>}
                    {item.opsiB && <li>B. {item.opsiB}</li>}
                    {item.opsiC && <li>C. {item.opsiC}</li>}
                    {item.opsiD && <li>D. {item.opsiD}</li>}
                  </ul>
                )}

                {showAnswers && (item.kunci || item.pembahasan) && (
                  <div className="mt-3 rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] px-3 py-2 text-xs">
                    <span className="font-semibold text-[var(--color-brand)]">
                      Kunci: {item.kunci}
                    </span>
                    {item.pembahasan && (
                      <p className="mt-0.5 text-[var(--color-ink-muted)]">
                        {item.pembahasan}
                      </p>
                    )}
                  </div>
                )}
              </article>
            ))
          )}
        </section>
      </div>

      <R2ArchivePanel npsn={activeNpsn || profile?.npsn} kind="soal" onNotify={onNotify} />
    </div>
  )
}
