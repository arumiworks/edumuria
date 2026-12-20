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
  Timestamp,
  updateDoc,
  where,
  type DocumentData,
  type Unsubscribe,
} from 'firebase/firestore'
import { db } from '../lib/firebase'
import type { Gender, Student, StudentInput, StudentStatus } from '../types/student'

const STUDENTS_COLLECTION = 'students'

function assertDb() {
  if (!db) {
    throw new Error('Layanan penyimpanan belum tersedia.')
  }
  return db
}

function toDate(value: unknown): Date | null {
  if (value instanceof Timestamp) {
    return value.toDate()
  }
  if (value instanceof Date) {
    return value
  }
  return null
}

function mapDocToStudent(id: string, data: DocumentData): Student {
  return {
    id,
    nis: String(data.nis ?? ''),
    nama: String(data.nama ?? ''),
    kelas: String(data.kelas ?? ''),
    jenisKelamin: (data.jenisKelamin === 'P' ? 'P' : 'L') as Gender,
    tanggalLahir: String(data.tanggalLahir ?? ''),
    namaWali: String(data.namaWali ?? ''),
    telepon: String(data.telepon ?? ''),
    alamat: String(data.alamat ?? ''),
    status: (['Aktif', 'Cuti', 'Lulus', 'Pindah'].includes(String(data.status))
      ? data.status
      : 'Aktif') as StudentStatus,
    npsn: typeof data.npsn === 'string' ? data.npsn : '',
    namaSekolah: typeof data.namaSekolah === 'string' ? data.namaSekolah : '',
    photoUrl: typeof data.photoUrl === 'string' ? data.photoUrl : '',
    isDummy: Boolean(data.isDummy),
    createdAt: toDate(data.createdAt),
    updatedAt: toDate(data.updatedAt),
    createdBy: typeof data.createdBy === 'string' ? data.createdBy : undefined,
  }
}

export interface QueryScopeOptions {
  npsn?: string
  maxDocs?: number
}

export function subscribeStudents(
  onData: (students: Student[]) => void,
  onError: (error: Error) => void,
  options?: QueryScopeOptions,
): Unsubscribe {
  const firestore = assertDb()
  const studentsRef = collection(firestore, STUDENTS_COLLECTION)
  const scopedNpsn = options?.npsn?.trim()
  const cap = options?.maxDocs ?? (scopedNpsn ? 1500 : 500)
  const q = scopedNpsn
    ? query(studentsRef, where('npsn', '==', scopedNpsn), limit(cap))
    : query(studentsRef, orderBy('createdAt', 'desc'), limit(cap))

  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((item) => mapDocToStudent(item.id, item.data()))
      items.sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0))
      onData(items)
    },
    (error) => {
      onError(error)
    },
  )
}

export async function createStudent(input: StudentInput, userUid?: string): Promise<string> {
  const firestore = assertDb()
  const docRef = await addDoc(collection(firestore, STUDENTS_COLLECTION), {
    nis: input.nis.trim(),
    nama: input.nama.trim(),
    kelas: input.kelas.trim(),
    jenisKelamin: input.jenisKelamin,
    tanggalLahir: input.tanggalLahir.trim(),
    namaWali: input.namaWali.trim(),
    telepon: input.telepon.trim(),
    alamat: input.alamat.trim(),
    status: input.status,
    npsn: (input.npsn ?? '').trim(),
    namaSekolah: (input.namaSekolah ?? '').trim(),
    photoUrl: input.photoUrl ?? '',
    isDummy: Boolean(input.isDummy),
    createdBy: userUid ?? '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  })
  return docRef.id
}

export async function updateStudent(id: string, input: StudentInput): Promise<void> {
  const firestore = assertDb()
  const docRef = doc(firestore, STUDENTS_COLLECTION, id)
  await updateDoc(docRef, {
    nis: input.nis.trim(),
    nama: input.nama.trim(),
    kelas: input.kelas.trim(),
    jenisKelamin: input.jenisKelamin,
    tanggalLahir: input.tanggalLahir.trim(),
    namaWali: input.namaWali.trim(),
    telepon: input.telepon.trim(),
    alamat: input.alamat.trim(),
    status: input.status,
    ...(input.npsn !== undefined ? { npsn: input.npsn.trim() } : {}),
    ...(input.namaSekolah !== undefined ? { namaSekolah: input.namaSekolah.trim() } : {}),
    ...(input.photoUrl !== undefined ? { photoUrl: input.photoUrl } : {}),
    updatedAt: serverTimestamp(),
  })
}

export async function updateStudentPhoto(id: string, photoUrl: string): Promise<void> {
  const firestore = assertDb()
  await updateDoc(doc(firestore, STUDENTS_COLLECTION, id), {
    photoUrl,
    updatedAt: serverTimestamp(),
  })
}

export async function deleteStudent(id: string): Promise<void> {
  const firestore = assertDb()
  await deleteDoc(doc(firestore, STUDENTS_COLLECTION, id))
}
