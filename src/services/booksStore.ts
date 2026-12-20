import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore'
import { db } from '../lib/firebase'
import type {
  ClassBookEntry,
  ClassBookEntryInput,
  ClassSchedule,
  ClassScheduleInput,
  FormativeGradeInput,
  FormativeGradeRecord,
  StoredBookType,
} from '../types/books'
import type { StudentStatus } from '../types/student'

function assertDb() {
  if (!db) {
    throw new Error('Layanan penyimpanan belum tersedia.')
  }
  return db
}

function toDate(value: unknown): Date | null {
  if (value instanceof Timestamp) return value.toDate()
  if (value instanceof Date) return value
  return null
}

export interface BookScopeOptions {
  npsn?: string
  maxDocs?: number
}

// --- Jadwal Pelajaran ---
export function subscribeSchedules(
  onData: (items: ClassSchedule[]) => void,
  onError: (err: Error) => void,
  options?: BookScopeOptions,
): Unsubscribe {
  const firestore = assertDb()
  const scopedNpsn = options?.npsn?.trim()
  const cap = options?.maxDocs ?? (scopedNpsn ? 500 : 300)
  const q = scopedNpsn
    ? query(collection(firestore, 'class_schedules'), where('npsn', '==', scopedNpsn), limit(cap))
    : query(collection(firestore, 'class_schedules'), orderBy('createdAt', 'asc'), limit(cap))
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((item) => {
          const data = item.data()
          return {
            id: item.id,
            hari: (data.hari ?? 'Senin') as ClassSchedule['hari'],
            jamKe: String(data.jamKe ?? ''),
            waktu: String(data.waktu ?? ''),
            kelas: String(data.kelas ?? ''),
            mapel: String(data.mapel ?? ''),
            guru: String(data.guru ?? ''),
            ruang: String(data.ruang ?? ''),
            npsn: typeof data.npsn === 'string' ? data.npsn : '',
            isDummy: Boolean(data.isDummy),
            createdBy: typeof data.createdBy === 'string' ? data.createdBy : undefined,
            createdAt: toDate(data.createdAt),
          }
        }),
      )
    },
    (err) => onError(err),
  )
}

export async function createSchedule(input: ClassScheduleInput, uid?: string): Promise<void> {
  const firestore = assertDb()
  await addDoc(collection(firestore, 'class_schedules'), {
    ...input,
    npsn: (input.npsn ?? '').trim(),
    isDummy: Boolean(input.isDummy),
    createdBy: uid ?? '',
    createdAt: serverTimestamp(),
  })
}

export async function deleteSchedule(id: string): Promise<void> {
  const firestore = assertDb()
  await deleteDoc(doc(firestore, 'class_schedules', id))
}

// --- Unified Class Books (13 Administrasi Books) ---
export function subscribeClassBooks(
  onData: (items: ClassBookEntry[]) => void,
  onError: (err: Error) => void,
  options?: BookScopeOptions,
): Unsubscribe {
  const firestore = assertDb()
  const scopedNpsn = options?.npsn?.trim()
  const cap = options?.maxDocs ?? (scopedNpsn ? 800 : 300)
  const q = scopedNpsn
    ? query(collection(firestore, 'class_books'), where('npsn', '==', scopedNpsn), limit(cap))
    : query(collection(firestore, 'class_books'), orderBy('createdAt', 'desc'), limit(cap))
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((item) => {
          const data = item.data()
          const rawBookType = String(data.bookType ?? 'refleksi')
          const normalizedBookType = (rawBookType === 'tamu' ? 'buku_tamu' : rawBookType) as StoredBookType
          return {
            id: item.id,
            bookType: normalizedBookType,
            tanggal: String(data.tanggal ?? ''),
            kelas: String(data.kelas ?? ''),
            judul: String(data.judul ?? ''),
            subjek: String(data.subjek ?? ''),
            kategori: String(data.kategori ?? ''),
            status: String(data.status ?? ''),
            nominal: typeof data.nominal === 'number' ? data.nominal : undefined,
            jumlah: typeof data.jumlah === 'number' ? data.jumlah : undefined,
            detail: String(data.detail ?? ''),
            tindakLanjut: String(data.tindakLanjut ?? ''),
            metadata:
              data.metadata && typeof data.metadata === 'object'
                ? (data.metadata as Record<string, string>)
                : undefined,
            npsn: typeof data.npsn === 'string' ? data.npsn : '',
            isDummy: Boolean(data.isDummy),
            createdBy: typeof data.createdBy === 'string' ? data.createdBy : undefined,
            createdAt: toDate(data.createdAt),
          }
        }),
      )
    },
    (err) => onError(err),
  )
}

export async function createClassBookEntry(
  input: ClassBookEntryInput,
  uid?: string,
): Promise<void> {
  const firestore = assertDb()
  await addDoc(collection(firestore, 'class_books'), {
    ...input,
    npsn: (input.npsn ?? '').trim(),
    isDummy: Boolean(input.isDummy),
    createdBy: uid ?? '',
    createdAt: serverTimestamp(),
  })
}

export async function deleteClassBookEntry(id: string): Promise<void> {
  const firestore = assertDb()
  await deleteDoc(doc(firestore, 'class_books', id))
}

// --- Kenaikan Kelas / Kelulusan helper ---
export async function applyStudentPromotion(
  studentId: string,
  nextKelas: string,
  nextStatus: StudentStatus,
  logEntry: ClassBookEntryInput,
  uid?: string,
): Promise<void> {
  const firestore = assertDb()
  await updateDoc(doc(firestore, 'students', studentId), {
    kelas: nextKelas.trim(),
    status: nextStatus,
    updatedAt: serverTimestamp(),
  })
  await addDoc(collection(firestore, 'class_books'), {
    ...logEntry,
    npsn: (logEntry.npsn ?? '').trim(),
    isDummy: Boolean(logEntry.isDummy),
    createdBy: uid ?? '',
    createdAt: serverTimestamp(),
  })
}

// --- Penilaian Formatif, Remedial & Pengayaan ---
export function subscribeFormativeGrades(
  onData: (items: FormativeGradeRecord[]) => void,
  onError: (err: Error) => void,
  options?: BookScopeOptions,
): Unsubscribe {
  const firestore = assertDb()
  const scopedNpsn = options?.npsn?.trim()
  const cap = options?.maxDocs ?? (scopedNpsn ? 800 : 300)
  const q = scopedNpsn
    ? query(collection(firestore, 'formative_grades'), where('npsn', '==', scopedNpsn), limit(cap))
    : query(collection(firestore, 'formative_grades'), orderBy('updatedAt', 'desc'), limit(cap))
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((item) => {
          const data = item.data()
          const nilai = Number(data.nilai ?? 0)
          const kktp = Number(data.kktp ?? 75)
          const remedialNilai =
            typeof data.remedialNilai === 'number' ? data.remedialNilai : undefined
          const effectiveScore = Math.max(nilai, remedialNilai ?? 0)
          return {
            id: item.id,
            studentId: String(data.studentId ?? ''),
            nis: String(data.nis ?? ''),
            namaSiswa: String(data.namaSiswa ?? ''),
            kelas: String(data.kelas ?? ''),
            mapel: String(data.mapel ?? ''),
            semester: String(data.semester ?? 'Ganjil'),
            targetKode: String(data.targetKode ?? 'TP1'),
            materi: String(data.materi ?? ''),
            nilai,
            kktp,
            catatan: String(data.catatan ?? ''),
            remedialNilai,
            pengayaanCatatan:
              typeof data.pengayaanCatatan === 'string' ? data.pengayaanCatatan : '',
            npsn: typeof data.npsn === 'string' ? data.npsn : '',
            isDummy: Boolean(data.isDummy),
            tuntas: effectiveScore >= kktp,
            updatedBy: typeof data.updatedBy === 'string' ? data.updatedBy : undefined,
            updatedAt: toDate(data.updatedAt),
          }
        }),
      )
    },
    (err) => onError(err),
  )
}

export async function saveFormativeGrade(
  input: FormativeGradeInput,
  uid?: string,
): Promise<void> {
  const firestore = assertDb()
  const safeMapel = input.mapel.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '_')
  const docId = `${input.studentId}__${safeMapel}__${input.semester.toLowerCase()}__${input.targetKode.toLowerCase()}`
  const effectiveScore = Math.max(input.nilai, input.remedialNilai ?? 0)
  await setDoc(doc(firestore, 'formative_grades', docId), {
    ...input,
    mapel: input.mapel.trim(),
    npsn: (input.npsn ?? '').trim(),
    isDummy: Boolean(input.isDummy),
    tuntas: effectiveScore >= input.kktp,
    updatedBy: uid ?? '',
    updatedAt: serverTimestamp(),
  })
}

export async function deleteFormativeGrade(id: string): Promise<void> {
  const firestore = assertDb()
  await deleteDoc(doc(firestore, 'formative_grades', id))
}
