import { Icon } from './ui/Icon'
import type { Student } from '../types/student'

interface DeleteConfirmModalProps {
  student: Student | null
  deleting: boolean
  onCancel: () => void
  onConfirm: () => Promise<void>
}

export function DeleteConfirmModal({
  student,
  deleting,
  onCancel,
  onConfirm,
}: DeleteConfirmModalProps) {
  if (!student) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !deleting) {
          onCancel()
        }
      }}
    >
      <div className="animate-fade-in w-full max-w-md rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface)] p-6 shadow-xl">
        <div className="flex items-start gap-3.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-700">
            <Icon name="trash" size={20} className="h-5 w-5" />
          </div>
          <div>
            <h2
              id="delete-modal-title"
              className="text-base font-bold text-[var(--color-ink)]"
            >
              Hapus Data Siswa?
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-[var(--color-ink-muted)]">
              Anda akan menghapus data{' '}
              <span className="font-semibold text-[var(--color-ink)]">{student.nama}</span>{' '}
              (NIS <span className="font-mono-num">{student.nis}</span>). Tindakan ini
              tidak dapat dibatalkan.
            </p>
          </div>
        </div>

        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            id="cancel-delete-btn"
            type="button"
            disabled={deleting}
            onClick={onCancel}
            className="rounded-lg border border-[var(--color-line)] bg-[var(--color-surface)] px-4 py-2 text-sm font-medium text-[var(--color-ink)] transition hover:bg-[var(--color-surface-muted)] disabled:opacity-50"
          >
            Batal
          </button>
          <button
            id="confirm-delete-btn"
            type="button"
            disabled={deleting}
            onClick={onConfirm}
            className="rounded-lg bg-[var(--color-brand)] px-4 py-2 text-sm font-semibold text-[var(--color-brand-ink)] transition hover:bg-[var(--color-brand-hover)] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {deleting ? 'Menghapus...' : 'Ya, Hapus'}
          </button>
        </div>
      </div>
    </div>
  )
}
