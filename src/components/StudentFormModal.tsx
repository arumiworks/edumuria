import { Icon } from './ui/Icon'
import { useEffect, useState, type FormEvent } from 'react'
import {
  STUDENT_STATUSES,
  type Gender,
  type Student,
  type StudentInput,
  type StudentStatus,
} from '../types/student'

interface StudentFormModalProps {
  open: boolean
  initialStudent: Student | null
  saving: boolean
  onClose: () => void
  onSubmit: (data: StudentInput) => Promise<void>
}

const EMPTY_FORM: StudentInput = {
  nis: '',
  nama: '',
  kelas: '',
  jenisKelamin: 'L',
  tanggalLahir: '',
  namaWali: '',
  telepon: '',
  alamat: '',
  status: 'Aktif',
}

function toFormValues(student: Student | null): StudentInput {
  if (!student) return EMPTY_FORM
  return {
    nis: student.nis,
    nama: student.nama,
    kelas: student.kelas,
    jenisKelamin: student.jenisKelamin,
    tanggalLahir: student.tanggalLahir,
    namaWali: student.namaWali,
    telepon: student.telepon,
    alamat: student.alamat,
    status: student.status,
  }
}

export function StudentFormModal({
  open,
  initialStudent,
  saving,
  onClose,
  onSubmit,
}: StudentFormModalProps) {
  const [form, setForm] = useState<StudentInput>(() => toFormValues(initialStudent))
  const [validationError, setValidationError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && !saving) {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [open, saving, onClose])

  if (!open) return null

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (form.nis.trim().length < 2) {
      setValidationError('NIS minimal terdiri dari 2 karakter.')
      return
    }
    if (form.nama.trim().length < 2) {
      setValidationError('Nama lengkap siswa minimal 2 karakter.')
      return
    }
    if (form.kelas.trim().length < 1) {
      setValidationError('Kelas wajib diisi.')
      return
    }
    setValidationError(null)
    try {
      await onSubmit(form)
    } catch {
      // App sudah menampilkan galat. Modal tetap terbuka.
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="student-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) {
          onClose()
        }
      }}
    >
      <div className="animate-fade-in max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface)] shadow-xl">
        <div className="flex items-center justify-between border-b border-[var(--color-line)] px-6 py-4">
          <div>
            <h2
              id="student-modal-title"
              className="text-lg font-bold tracking-tight text-[var(--color-ink)]"
            >
              {initialStudent ? 'Edit Data Siswa' : 'Tambah Siswa Baru'}
            </h2>
            <p className="text-xs text-[var(--color-ink-muted)]">
              Lengkapi identitas akademik dan kontak orang tua/wali siswa.
            </p>
          </div>
          <button
            id="close-student-modal-btn"
            type="button"
            disabled={saving}
            onClick={onClose}
            aria-label="Tutup form"
            className="rounded-lg p-1.5 text-[var(--color-ink-muted)] transition hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-ink)]"
          >
            <Icon name="close" size={20} className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 px-6 py-5">
          {validationError && (
            <div
              role="alert"
              className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800"
            >
              {validationError}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="student-nis"
                className="mb-1 block text-xs font-semibold text-[var(--color-ink)]"
              >
                NIS <span className="text-rose-600">*</span>
              </label>
              <input
                id="student-nis"
                type="text"
                required
                maxLength={30}
                value={form.nis}
                onChange={(e) => setForm({ ...form, nis: e.target.value })}
                placeholder="Contoh: 20260101"
                className="font-mono-num w-full rounded-lg border border-[var(--color-line)] bg-[var(--color-canvas)] px-3 py-2 text-sm text-[var(--color-ink)] outline-none transition focus:border-[var(--color-brand)] focus:ring-2 focus:ring-[var(--color-brand)]/15"
              />
            </div>

            <div>
              <label
                htmlFor="student-kelas"
                className="mb-1 block text-xs font-semibold text-[var(--color-ink)]"
              >
                Kelas <span className="text-rose-600">*</span>
              </label>
              <input
                id="student-kelas"
                type="text"
                required
                maxLength={40}
                value={form.kelas}
                onChange={(e) => setForm({ ...form, kelas: e.target.value })}
                placeholder="Contoh: XII IPA 1"
                className="w-full rounded-lg border border-[var(--color-line)] bg-[var(--color-canvas)] px-3 py-2 text-sm text-[var(--color-ink)] outline-none transition focus:border-[var(--color-brand)] focus:ring-2 focus:ring-[var(--color-brand)]/15"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="student-nama"
              className="mb-1 block text-xs font-semibold text-[var(--color-ink)]"
            >
              Nama Lengkap <span className="text-rose-600">*</span>
            </label>
            <input
              id="student-nama"
              type="text"
              required
              maxLength={120}
              value={form.nama}
              onChange={(e) => setForm({ ...form, nama: e.target.value })}
              placeholder="Nama lengkap sesuai ijazah"
              className="w-full rounded-lg border border-[var(--color-line)] bg-[var(--color-canvas)] px-3 py-2 text-sm text-[var(--color-ink)] outline-none transition focus:border-[var(--color-brand)] focus:ring-2 focus:ring-[var(--color-brand)]/15"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label
                htmlFor="student-gender"
                className="mb-1 block text-xs font-semibold text-[var(--color-ink)]"
              >
                Jenis Kelamin
              </label>
              <select
                id="student-gender"
                value={form.jenisKelamin}
                onChange={(e) =>
                  setForm({ ...form, jenisKelamin: e.target.value as Gender })
                }
                className="w-full rounded-lg border border-[var(--color-line)] bg-[var(--color-canvas)] px-3 py-2 text-sm text-[var(--color-ink)] outline-none transition focus:border-[var(--color-brand)] focus:ring-2 focus:ring-[var(--color-brand)]/15"
              >
                <option value="L">Laki-laki (L)</option>
                <option value="P">Perempuan (P)</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="student-dob"
                className="mb-1 block text-xs font-semibold text-[var(--color-ink)]"
              >
                Tanggal Lahir
              </label>
              <input
                id="student-dob"
                type="date"
                value={form.tanggalLahir}
                onChange={(e) => setForm({ ...form, tanggalLahir: e.target.value })}
                className="w-full rounded-lg border border-[var(--color-line)] bg-[var(--color-canvas)] px-3 py-2 text-sm text-[var(--color-ink)] outline-none transition focus:border-[var(--color-brand)] focus:ring-2 focus:ring-[var(--color-brand)]/15"
              />
            </div>

            <div>
              <label
                htmlFor="student-status"
                className="mb-1 block text-xs font-semibold text-[var(--color-ink)]"
              >
                Status
              </label>
              <select
                id="student-status"
                value={form.status}
                onChange={(e) =>
                  setForm({ ...form, status: e.target.value as StudentStatus })
                }
                className="w-full rounded-lg border border-[var(--color-line)] bg-[var(--color-canvas)] px-3 py-2 text-sm text-[var(--color-ink)] outline-none transition focus:border-[var(--color-brand)] focus:ring-2 focus:ring-[var(--color-brand)]/15"
              >
                {STUDENT_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="student-wali"
                className="mb-1 block text-xs font-semibold text-[var(--color-ink)]"
              >
                Nama Orang Tua / Wali
              </label>
              <input
                id="student-wali"
                type="text"
                maxLength={100}
                value={form.namaWali}
                onChange={(e) => setForm({ ...form, namaWali: e.target.value })}
                placeholder="Nama orang tua atau wali"
                className="w-full rounded-lg border border-[var(--color-line)] bg-[var(--color-canvas)] px-3 py-2 text-sm text-[var(--color-ink)] outline-none transition focus:border-[var(--color-brand)] focus:ring-2 focus:ring-[var(--color-brand)]/15"
              />
            </div>

            <div>
              <label
                htmlFor="student-phone"
                className="mb-1 block text-xs font-semibold text-[var(--color-ink)]"
              >
                No. Telepon
              </label>
              <input
                id="student-phone"
                type="tel"
                maxLength={30}
                value={form.telepon}
                onChange={(e) => setForm({ ...form, telepon: e.target.value })}
                placeholder="08xx-xxxx-xxxx"
                className="font-mono-num w-full rounded-lg border border-[var(--color-line)] bg-[var(--color-canvas)] px-3 py-2 text-sm text-[var(--color-ink)] outline-none transition focus:border-[var(--color-brand)] focus:ring-2 focus:ring-[var(--color-brand)]/15"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="student-address"
              className="mb-1 block text-xs font-semibold text-[var(--color-ink)]"
            >
              Alamat
            </label>
            <textarea
              id="student-address"
              rows={2}
              maxLength={250}
              value={form.alamat}
              onChange={(e) => setForm({ ...form, alamat: e.target.value })}
              placeholder="Alamat domisili siswa"
              className="w-full resize-none rounded-lg border border-[var(--color-line)] bg-[var(--color-canvas)] px-3 py-2 text-sm text-[var(--color-ink)] outline-none transition focus:border-[var(--color-brand)] focus:ring-2 focus:ring-[var(--color-brand)]/15"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-[var(--color-line)] pt-4">
            <button
              id="cancel-student-modal-btn"
              type="button"
              disabled={saving}
              onClick={onClose}
              className="rounded-lg border border-[var(--color-line)] bg-[var(--color-surface)] px-4 py-2 text-sm font-medium text-[var(--color-ink)] transition hover:bg-[var(--color-surface-muted)] disabled:opacity-50"
            >
              Batal
            </button>
            <button
              id="save-student-btn"
              type="submit"
              disabled={saving}
              className="rounded-lg bg-[var(--color-brand)] px-4 py-2 text-sm font-semibold text-[var(--color-brand-ink)] transition hover:bg-[var(--color-brand-hover)] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving
                ? 'Menyimpan...'
                : initialStudent
                  ? 'Simpan Perubahan'
                  : 'Simpan Data Siswa'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
