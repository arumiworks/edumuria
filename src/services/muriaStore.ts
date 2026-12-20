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
  type DocumentData,
  type Unsubscribe,
} from 'firebase/firestore'
import { db } from '../lib/firebase'
import type {
  AnnouncementCategory,
  AnnouncementInput,
  AnnouncementItem,
  ApprovalStatus,
  AttendanceRecord,
  AttendanceStatus,
  BootstrapConfig,
  ChangelogEntry,
  CustomKaldikEvent,
  CustomKaldikEventInput,
  DifficultyLevel,
  GradeInput,
  GradeRecord,
  LjkTemplateProfile,
  PushNotificationLog,
  QuestionInput,
  QuestionItem,
  QuestionType,
  RegistrationPayload,
  RpmModule,
  RpmModuleInput,
  StudentFaceProfile,
  TeachingJournal,
  TeachingJournalInput,
  UserProfile,
  UserRole,
} from '../types/muria'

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

function mapDocToUserProfile(
  uid: string,
  data: DocumentData | undefined,
  fallbackEmail = '',
  fallbackName = '',
): UserProfile {
  const statusRaw = String(data?.approvalStatus ?? '')
  const approvalStatus: ApprovalStatus =
    statusRaw === 'approved' || statusRaw === 'rejected' || statusRaw === 'pending'
      ? statusRaw
      : 'pending'

  return {
    uid,
    nama: String(data?.nama ?? (fallbackName || fallbackEmail.split('@')[0] || 'Pengguna EduMuria')),
    nip: String(data?.nip ?? ''),
    role: (data?.role ?? 'Guru Kelas') as UserRole,
    requestedRole: (data?.requestedRole ?? data?.role ?? 'Guru Kelas') as UserRole,
    approvalStatus,
    approvalNote: typeof data?.approvalNote === 'string' ? data.approvalNote : '',
    npsn: String(data?.npsn ?? ''),
    namaSekolah: String(data?.namaSekolah ?? ''),
    bentukSekolah: String(data?.bentukSekolah ?? ''),
    kecamatan: String(data?.kecamatan ?? ''),
    desa: String(data?.desa ?? ''),
    kodePos: String(data?.kodePos ?? ''),
    alamatSekolah: String(data?.alamatSekolah ?? ''),
    kelasAmpuan: String(data?.kelasAmpuan ?? ''),
    mataPelajaran: String(data?.mataPelajaran ?? ''),
    geminiApiKey: String(data?.geminiApiKey ?? ''),
    geminiModel: typeof data?.geminiModel === 'string' ? data.geminiModel : '',
    binaanNpsn: Array.isArray(data?.binaanNpsn)
      ? data.binaanNpsn.map((v: unknown) => String(v))
      : [],
    excludedBinaanNpsn: Array.isArray(data?.excludedBinaanNpsn)
      ? data.excludedBinaanNpsn.map((v: unknown) => String(v))
      : [],
    dailyReminderEnabled: Boolean(data?.dailyReminderEnabled),
    schoolLogoUrl: typeof data?.schoolLogoUrl === 'string' ? data.schoolLogoUrl : '',
    isDummy: Boolean(data?.isDummy),
    email: String(data?.email ?? fallbackEmail),
    createdAt: toDate(data?.createdAt),
    approvedAt: toDate(data?.approvedAt),
    approvedBy: typeof data?.approvedBy === 'string' ? data.approvedBy : undefined,
  }
}

export function computeFinalGrade(
  input: Pick<GradeInput, 'formatif' | 'sumatif' | 'pts' | 'pas'>,
) {
  const avg = Math.round(
    input.formatif * 0.25 + input.sumatif * 0.25 + input.pts * 0.25 + input.pas * 0.25,
  )
  const predikat = avg >= 90 ? 'A' : avg >= 80 ? 'B' : avg >= 70 ? 'C' : 'D'
  return { nilaiAkhir: avg, predikat }
}

export interface StoreScopeOptions {
  npsn?: string
  maxDocs?: number
}

function buildScopedQuery(
  collectionName: string,
  orderField: string,
  orderDir: 'asc' | 'desc',
  options?: StoreScopeOptions,
  defaultScopedCap = 500,
  defaultGlobalCap = 250,
) {
  const firestore = assertDb()
  const ref = collection(firestore, collectionName)
  const scopedNpsn = options?.npsn?.trim()
  const cap = options?.maxDocs ?? (scopedNpsn ? defaultScopedCap : defaultGlobalCap)
  return scopedNpsn
    ? query(ref, where('npsn', '==', scopedNpsn), limit(cap))
    : query(ref, orderBy(orderField, orderDir), limit(cap))
}

// --- Super Admin Bootstrap ---
export function subscribeBootstrapConfig(
  onData: (config: BootstrapConfig | null) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const firestore = assertDb()
  return onSnapshot(
    doc(firestore, 'system_config', 'bootstrap'),
    (snap) => {
      if (!snap.exists()) {
        onData(null)
        return
      }
      const data = snap.data()
      onData({
        superAdminUid: String(data.superAdminUid ?? ''),
        superAdminEmail: String(data.superAdminEmail ?? ''),
      })
    },
    (err) => onError(err),
  )
}

export async function claimInitialSuperAdmin(
  uid: string,
  email: string,
  nama: string,
): Promise<void> {
  const firestore = assertDb()
  await setDoc(doc(firestore, 'system_config', 'bootstrap'), {
    superAdminUid: uid,
    superAdminEmail: email,
    initializedAt: serverTimestamp(),
  })
  await setDoc(
    doc(firestore, 'users', uid),
    {
      nama: nama.trim() || email.split('@')[0] || 'Super Admin',
      email: email.trim(),
      role: 'Super Admin',
      requestedRole: 'Super Admin',
      approvalStatus: 'approved',
      approvalNote: 'Super Admin Utama',
      approvedBy: email,
      approvedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  )
}

// --- User Profile & Public Registration ---
export async function submitPublicRegistrationProfile(
  uid: string,
  payload: RegistrationPayload,
): Promise<void> {
  const firestore = assertDb()
  await setDoc(doc(firestore, 'users', uid), {
    nama: payload.nama.trim(),
    nip: payload.nip.trim(),
    role: payload.role,
    requestedRole: payload.role,
    approvalStatus: 'pending',
    approvalNote: '',
    npsn: payload.npsn.trim(),
    namaSekolah: payload.namaSekolah.trim(),
    bentukSekolah: payload.bentukSekolah.trim(),
    kecamatan: payload.kecamatan.trim(),
    desa: payload.desa.trim(),
    kodePos: payload.kodePos.trim(),
    alamatSekolah: payload.alamatSekolah.trim(),
    kelasAmpuan: '',
    mataPelajaran: '',
    geminiApiKey: '',
    geminiModel: '',
    binaanNpsn: [],
    excludedBinaanNpsn: [],
    dailyReminderEnabled: false,
    email: payload.email.trim(),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  })
}

export function subscribeUserProfile(
  uid: string,
  fallbackEmail: string,
  fallbackName: string,
  onData: (profile: UserProfile | null, exists: boolean) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const firestore = assertDb()
  const ref = doc(firestore, 'users', uid)
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onData(null, false)
        return
      }
      onData(mapDocToUserProfile(uid, snap.data(), fallbackEmail, fallbackName), true)
    },
    (err) => onError(err),
  )
}

export function subscribeAllUsers(
  onData: (users: UserProfile[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const firestore = assertDb()
  const q = query(collection(firestore, 'users'), orderBy('updatedAt', 'desc'), limit(1200))
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((item) => mapDocToUserProfile(item.id, item.data())))
    },
    (err) => onError(err),
  )
}

export async function saveUserProfile(profile: UserProfile): Promise<void> {
  const firestore = assertDb()
  await updateDoc(doc(firestore, 'users', profile.uid), {
    nama: profile.nama.trim(),
    nip: profile.nip.trim(),
    npsn: profile.npsn.trim(),
    namaSekolah: profile.namaSekolah.trim(),
    bentukSekolah: profile.bentukSekolah.trim(),
    kecamatan: profile.kecamatan.trim(),
    desa: profile.desa.trim(),
    kodePos: profile.kodePos.trim(),
    alamatSekolah: profile.alamatSekolah.trim(),
    kelasAmpuan: profile.kelasAmpuan.trim(),
    mataPelajaran: profile.mataPelajaran.trim(),
    geminiApiKey: profile.geminiApiKey.trim(),
    geminiModel: (profile.geminiModel ?? '').trim(),
    dailyReminderEnabled: Boolean(profile.dailyReminderEnabled),
    schoolLogoUrl: profile.schoolLogoUrl ?? '',
    updatedAt: serverTimestamp(),
  })
}

export async function updateUserApprovalAndRole(
  targetUid: string,
  approvalStatus: ApprovalStatus,
  role: UserRole,
  approverEmail: string,
  approvalNote = '',
): Promise<void> {
  const firestore = assertDb()
  await updateDoc(doc(firestore, 'users', targetUid), {
    approvalStatus,
    role,
    approvalNote: approvalNote.trim(),
    approvedBy: approverEmail,
    approvedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  })
}

export async function updatePengawasBinaan(
  targetUid: string,
  binaanNpsn: string[],
  excludedBinaanNpsn: string[],
): Promise<void> {
  const firestore = assertDb()
  await updateDoc(doc(firestore, 'users', targetUid), {
    binaanNpsn,
    excludedBinaanNpsn,
    updatedAt: serverTimestamp(),
  })
}

export async function deleteUserProfile(targetUid: string): Promise<void> {
  const firestore = assertDb()
  await deleteDoc(doc(firestore, 'users', targetUid))
}

// --- Attendance ---
export function subscribeAttendance(
  onData: (items: AttendanceRecord[]) => void,
  onError: (err: Error) => void,
  options?: StoreScopeOptions,
): Unsubscribe {
  const q = buildScopedQuery('attendance', 'tanggal', 'desc', options, 500, 200)
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((item) => {
          const data = item.data()
          return {
            id: item.id,
            tanggal: String(data.tanggal ?? ''),
            kelas: String(data.kelas ?? ''),
            npsn: typeof data.npsn === 'string' ? data.npsn : '',
            entries: (data.entries ?? {}) as Record<string, AttendanceStatus>,
            methods:
              data.methods && typeof data.methods === 'object'
                ? (data.methods as AttendanceRecord['methods'])
                : undefined,
            isDummy: Boolean(data.isDummy),
            updatedBy: typeof data.updatedBy === 'string' ? data.updatedBy : undefined,
            updatedAt: toDate(data.updatedAt),
          }
        }),
      )
    },
    (err) => onError(err),
  )
}

export async function saveAttendance(
  tanggal: string,
  kelas: string,
  entries: Record<string, AttendanceStatus>,
  uid?: string,
  npsn = '',
): Promise<void> {
  const firestore = assertDb()
  const safeKelas = kelas.trim().replace(/[^a-zA-Z0-9_-]/g, '_')
  const prefix = npsn.trim() ? `${npsn.trim()}__` : ''
  const docId = `${prefix}${tanggal}__${safeKelas}`
  await setDoc(
    doc(firestore, 'attendance', docId),
    {
      tanggal,
      kelas: kelas.trim(),
      npsn: npsn.trim(),
      entries,
      updatedBy: uid ?? '',
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  )
}

export async function recordKioskAttendance(params: {
  tanggal: string
  kelas: string
  npsn: string
  studentId: string
  status?: AttendanceStatus
  method: 'qr' | 'wajah'
  confidence?: number
  uid?: string
}): Promise<void> {
  const firestore = assertDb()
  const safeKelas = params.kelas.trim().replace(/[^a-zA-Z0-9_-]/g, '_')
  const prefix = params.npsn.trim() ? `${params.npsn.trim()}__` : ''
  const docId = `${prefix}${params.tanggal}__${safeKelas}`
  const time = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })

  await setDoc(
    doc(firestore, 'attendance', docId),
    {
      tanggal: params.tanggal,
      kelas: params.kelas.trim(),
      npsn: params.npsn.trim(),
      entries: {
        [params.studentId]: params.status ?? 'Hadir',
      },
      methods: {
        [params.studentId]: {
          method: params.method,
          time,
          ...(params.confidence !== undefined ? { confidence: params.confidence } : {}),
        },
      },
      updatedBy: params.uid ?? '',
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  )
}

// --- Student Face Profiles (Biometric embeddings only, never raw photo required) ---
export function subscribeStudentFaces(
  onData: (items: StudentFaceProfile[]) => void,
  onError: (err: Error) => void,
  options?: StoreScopeOptions,
): Unsubscribe {
  const q = buildScopedQuery('student_faces', 'updatedAt', 'desc', options, 500, 200)
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((item) => {
          const data = item.data()
          return {
            id: item.id,
            studentId: String(data.studentId ?? item.id),
            nis: String(data.nis ?? ''),
            nama: String(data.nama ?? ''),
            kelas: String(data.kelas ?? ''),
            npsn: String(data.npsn ?? ''),
            embedding: Array.isArray(data.embedding)
              ? data.embedding.map((n: unknown) => Number(n))
              : [],
            sampleCount: Number(data.sampleCount ?? 1),
            consentGiven: Boolean(data.consentGiven),
            isDummy: Boolean(data.isDummy),
            updatedAt: toDate(data.updatedAt),
          }
        }),
      )
    },
    (err) => onError(err),
  )
}

export async function saveStudentFaceProfile(
  profile: Omit<StudentFaceProfile, 'id' | 'updatedAt'>,
): Promise<void> {
  const firestore = assertDb()
  await setDoc(doc(firestore, 'student_faces', profile.studentId), {
    ...profile,
    updatedAt: serverTimestamp(),
  })
}

export async function deleteStudentFaceProfile(studentId: string): Promise<void> {
  const firestore = assertDb()
  await deleteDoc(doc(firestore, 'student_faces', studentId))
}

// --- LJK Calibration Templates ---
export function subscribeLjkTemplates(
  onData: (items: LjkTemplateProfile[]) => void,
  onError: (err: Error) => void,
  options?: StoreScopeOptions,
): Unsubscribe {
  const q = buildScopedQuery('ljk_templates', 'createdAt', 'desc', options, 200, 100)
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((item) => {
          const data = item.data()
          const bounds = (data.gridBounds ?? {}) as Record<string, unknown>
          return {
            id: item.id,
            nama: String(data.nama ?? 'Template LJK'),
            npsn: typeof data.npsn === 'string' ? data.npsn : '',
            mode: data.mode === 'pabrikan' ? 'pabrikan' : 'edumuria',
            jumlahSoal: Number(data.jumlahSoal ?? 20),
            opsiCount: Number(data.opsiCount) === 5 ? 5 : 4,
            kolomCount: Number(data.kolomCount ?? 2),
            gridBounds: {
              x: Number(bounds.x ?? 0.08),
              y: Number(bounds.y ?? 0.24),
              width: Number(bounds.width ?? 0.84),
              height: Number(bounds.height ?? 0.66),
            },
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

export async function createLjkTemplate(
  input: Omit<LjkTemplateProfile, 'id' | 'createdAt' | 'createdBy'>,
  uid?: string,
): Promise<void> {
  const firestore = assertDb()
  await addDoc(collection(firestore, 'ljk_templates'), {
    ...input,
    npsn: (input.npsn ?? '').trim(),
    isDummy: Boolean(input.isDummy),
    createdBy: uid ?? '',
    createdAt: serverTimestamp(),
  })
}

export async function deleteLjkTemplate(id: string): Promise<void> {
  const firestore = assertDb()
  await deleteDoc(doc(firestore, 'ljk_templates', id))
}

// --- Teaching Journals ---
export function subscribeJournals(
  onData: (items: TeachingJournal[]) => void,
  onError: (err: Error) => void,
  options?: StoreScopeOptions,
): Unsubscribe {
  const q = buildScopedQuery('journals', 'createdAt', 'desc', options, 500, 200)
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((item) => {
          const data = item.data()
          return {
            id: item.id,
            tanggal: String(data.tanggal ?? ''),
            kelas: String(data.kelas ?? ''),
            mapel: String(data.mapel ?? ''),
            materi: String(data.materi ?? ''),
            kegiatan: String(data.kegiatan ?? ''),
            catatan: String(data.catatan ?? ''),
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

export async function createJournal(input: TeachingJournalInput, uid?: string): Promise<void> {
  const firestore = assertDb()
  await addDoc(collection(firestore, 'journals'), {
    ...input,
    npsn: (input.npsn ?? '').trim(),
    isDummy: Boolean(input.isDummy),
    createdBy: uid ?? '',
    createdAt: serverTimestamp(),
  })
}

export async function deleteJournal(id: string): Promise<void> {
  const firestore = assertDb()
  await deleteDoc(doc(firestore, 'journals', id))
}

// --- RPM Modules ---
export function subscribeRpmModules(
  onData: (items: RpmModule[]) => void,
  onError: (err: Error) => void,
  options?: StoreScopeOptions,
): Unsubscribe {
  const q = buildScopedQuery('rpm_modules', 'createdAt', 'desc', options, 400, 200)
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((item) => {
          const data = item.data()
          return {
            id: item.id,
            judul: String(data.judul ?? ''),
            mapel: String(data.mapel ?? ''),
            fase: String(data.fase ?? ''),
            kelas: String(data.kelas ?? ''),
            alokasiWaktu: String(data.alokasiWaktu ?? ''),
            dimensiProfil: typeof data.dimensiProfil === 'string' ? data.dimensiProfil : '',
            praktikPedagogis:
              typeof data.praktikPedagogis === 'string' ? data.praktikPedagogis : '',
            capaianPembelajaran: String(data.capaianPembelajaran ?? ''),
            tujuanPembelajaran: String(data.tujuanPembelajaran ?? ''),
            langkahKegiatan: String(data.langkahKegiatan ?? ''),
            asesmen: String(data.asesmen ?? ''),
            npsn: typeof data.npsn === 'string' ? data.npsn : '',
            storagePath: typeof data.storagePath === 'string' ? data.storagePath : undefined,
            academicYear: typeof data.academicYear === 'string' ? data.academicYear : undefined,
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

export async function createRpmModule(input: RpmModuleInput, uid?: string): Promise<void> {
  const firestore = assertDb()
  await addDoc(collection(firestore, 'rpm_modules'), {
    ...input,
    npsn: (input.npsn ?? '').trim(),
    isDummy: Boolean(input.isDummy),
    createdBy: uid ?? '',
    createdAt: serverTimestamp(),
  })
}

export async function deleteRpmModule(id: string): Promise<void> {
  const firestore = assertDb()
  await deleteDoc(doc(firestore, 'rpm_modules', id))
}

// --- Question Bank ---
export function subscribeQuestions(
  onData: (items: QuestionItem[]) => void,
  onError: (err: Error) => void,
  options?: StoreScopeOptions,
): Unsubscribe {
  const q = buildScopedQuery('question_bank', 'createdAt', 'desc', options, 400, 200)
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((item) => {
          const data = item.data()
          return {
            id: item.id,
            mapel: String(data.mapel ?? ''),
            kelas: String(data.kelas ?? ''),
            tipe: (data.tipe === 'Uraian' ? 'Uraian' : 'Pilihan Ganda') as QuestionType,
            tingkat: (['Mudah', 'Sedang', 'Sulit'].includes(String(data.tingkat))
              ? data.tingkat
              : 'Sedang') as DifficultyLevel,
            pertanyaan: String(data.pertanyaan ?? ''),
            opsiA: String(data.opsiA ?? ''),
            opsiB: String(data.opsiB ?? ''),
            opsiC: String(data.opsiC ?? ''),
            opsiD: String(data.opsiD ?? ''),
            kunci: String(data.kunci ?? ''),
            pembahasan: String(data.pembahasan ?? ''),
            npsn: typeof data.npsn === 'string' ? data.npsn : '',
            storagePath: typeof data.storagePath === 'string' ? data.storagePath : undefined,
            academicYear: typeof data.academicYear === 'string' ? data.academicYear : undefined,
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

export async function createQuestion(input: QuestionInput, uid?: string): Promise<void> {
  const firestore = assertDb()
  await addDoc(collection(firestore, 'question_bank'), {
    ...input,
    npsn: (input.npsn ?? '').trim(),
    isDummy: Boolean(input.isDummy),
    createdBy: uid ?? '',
    createdAt: serverTimestamp(),
  })
}

export async function deleteQuestion(id: string): Promise<void> {
  const firestore = assertDb()
  await deleteDoc(doc(firestore, 'question_bank', id))
}

// --- Grades (Penilaian / SANDI) ---
export function subscribeGrades(
  onData: (items: GradeRecord[]) => void,
  onError: (err: Error) => void,
  options?: StoreScopeOptions,
): Unsubscribe {
  const q = buildScopedQuery('grades', 'updatedAt', 'desc', options, 800, 300)
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((item) => {
          const data = item.data()
          const formatif = Number(data.formatif ?? 0)
          const sumatif = Number(data.sumatif ?? 0)
          const pts = Number(data.pts ?? 0)
          const pas = Number(data.pas ?? 0)
          const computed = computeFinalGrade({ formatif, sumatif, pts, pas })
          return {
            id: item.id,
            studentId: String(data.studentId ?? ''),
            nis: String(data.nis ?? ''),
            namaSiswa: String(data.namaSiswa ?? ''),
            kelas: String(data.kelas ?? ''),
            mapel: String(data.mapel ?? ''),
            semester: String(data.semester ?? 'Ganjil'),
            formatif,
            sumatif,
            pts,
            pas,
            nilaiAkhir: Number(data.nilaiAkhir ?? computed.nilaiAkhir),
            predikat: String(data.predikat ?? computed.predikat),
            npsn: typeof data.npsn === 'string' ? data.npsn : '',
            isDummy: Boolean(data.isDummy),
            updatedBy: typeof data.updatedBy === 'string' ? data.updatedBy : undefined,
            updatedAt: toDate(data.updatedAt),
          }
        }),
      )
    },
    (err) => onError(err),
  )
}

export async function saveGrade(input: GradeInput, uid?: string): Promise<void> {
  const firestore = assertDb()
  const { nilaiAkhir, predikat } = computeFinalGrade(input)
  const safeMapel = input.mapel.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '_')
  const docId = `${input.studentId}__${safeMapel}__${input.semester.toLowerCase()}`
  await setDoc(doc(firestore, 'grades', docId), {
    ...input,
    mapel: input.mapel.trim(),
    npsn: (input.npsn ?? '').trim(),
    isDummy: Boolean(input.isDummy),
    nilaiAkhir,
    predikat,
    updatedBy: uid ?? '',
    updatedAt: serverTimestamp(),
  })
}

export async function deleteGrade(id: string): Promise<void> {
  const firestore = assertDb()
  await deleteDoc(doc(firestore, 'grades', id))
}

// --- Announcements / Pemberitahuan ---
export function subscribeAnnouncements(
  onData: (items: AnnouncementItem[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const firestore = assertDb()
  const q = query(collection(firestore, 'announcements'), orderBy('createdAt', 'desc'), limit(200))
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((item) => {
          const data = item.data()
          return {
            id: item.id,
            judul: String(data.judul ?? ''),
            isi: String(data.isi ?? ''),
            kategori: (['Quote Hari Ini', 'Pengumuman', 'Pesan Admin'].includes(
              String(data.kategori),
            )
              ? data.kategori
              : 'Pengumuman') as AnnouncementCategory,
            pengirim: String(data.pengirim ?? 'Admin EduMuria'),
            npsn: typeof data.npsn === 'string' ? data.npsn : '',
            targetScope: (data.targetScope ?? 'all') as AnnouncementItem['targetScope'],
            targetValue: typeof data.targetValue === 'string' ? data.targetValue : '',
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

export async function createAnnouncement(
  input: AnnouncementInput,
  uid?: string,
): Promise<void> {
  const firestore = assertDb()
  await addDoc(collection(firestore, 'announcements'), {
    ...input,
    npsn: (input.npsn ?? '').trim(),
    isDummy: Boolean(input.isDummy),
    createdBy: uid ?? '',
    createdAt: serverTimestamp(),
  })
}

export async function deleteAnnouncement(id: string): Promise<void> {
  const firestore = assertDb()
  await deleteDoc(doc(firestore, 'announcements', id))
}

// --- Custom School Kaldik Events ---
export function subscribeCustomKaldikEvents(
  onData: (items: CustomKaldikEvent[]) => void,
  onError: (err: Error) => void,
  options?: StoreScopeOptions,
): Unsubscribe {
  const q = buildScopedQuery('kaldik_events', 'awal', 'asc', options, 500, 200)
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((item) => {
          const data = item.data()
          const jenisRaw = String(data.jenis ?? 'other')
          return {
            id: item.id,
            awal: String(data.awal ?? ''),
            akhir: String(data.akhir ?? data.awal ?? ''),
            judul: String(data.judul ?? ''),
            jenis: (['holiday', 'pts', 'sas', 'other'].includes(jenisRaw)
              ? jenisRaw
              : 'other') as CustomKaldikEvent['jenis'],
            catatan: String(data.catatan ?? ''),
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

export async function createCustomKaldikEvent(
  input: CustomKaldikEventInput,
  uid?: string,
): Promise<void> {
  const firestore = assertDb()
  await addDoc(collection(firestore, 'kaldik_events'), {
    ...input,
    akhir: input.akhir || input.awal,
    npsn: (input.npsn ?? '').trim(),
    isDummy: Boolean(input.isDummy),
    createdBy: uid ?? '',
    createdAt: serverTimestamp(),
  })
}

export async function deleteCustomKaldikEvent(id: string): Promise<void> {
  const firestore = assertDb()
  await deleteDoc(doc(firestore, 'kaldik_events', id))
}

// --- Push Notification Logs ---
export function subscribePushLogs(
  onData: (items: PushNotificationLog[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const firestore = assertDb()
  const q = query(collection(firestore, 'notifications_log'), orderBy('createdAt', 'desc'))
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((item) => {
          const data = item.data()
          return {
            id: item.id,
            title: String(data.title ?? ''),
            body: String(data.body ?? ''),
            targetScope: (data.targetScope ?? 'all') as PushNotificationLog['targetScope'],
            targetValue: String(data.targetValue ?? ''),
            sentCount: Number(data.sentCount ?? 0),
            failedCount: Number(data.failedCount ?? 0),
            sentBy: String(data.sentBy ?? ''),
            createdAt: toDate(data.createdAt),
          }
        }),
      )
    },
    (err) => onError(err),
  )
}

export async function createPushLog(
  input: Omit<PushNotificationLog, 'id' | 'createdAt'>,
): Promise<void> {
  const firestore = assertDb()
  await addDoc(collection(firestore, 'notifications_log'), {
    ...input,
    createdAt: serverTimestamp(),
  })
}

// --- Super Admin Changelog Entries ---
export function subscribeChangelogEntries(
  onData: (items: ChangelogEntry[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const firestore = assertDb()
  const q = query(collection(firestore, 'changelog_entries'), orderBy('createdAt', 'desc'))
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((item) => {
          const data = item.data()
          return {
            id: item.id,
            version: String(data.version ?? '1.0'),
            date: String(data.date ?? ''),
            source: (data.source ?? 'manual') as ChangelogEntry['source'],
            title: String(data.title ?? ''),
            summary: String(data.summary ?? ''),
            changes: Array.isArray(data.changes) ? data.changes.map((c: unknown) => String(c)) : [],
            status: (data.status ?? 'rilis') as ChangelogEntry['status'],
            sourceUrl: typeof data.sourceUrl === 'string' ? data.sourceUrl : undefined,
            createdAt: toDate(data.createdAt),
          }
        }),
      )
    },
    (err) => onError(err),
  )
}

export async function createChangelogEntry(
  input: Omit<ChangelogEntry, 'id' | 'createdAt'>,
): Promise<void> {
  const firestore = assertDb()
  await addDoc(collection(firestore, 'changelog_entries'), {
    ...input,
    createdAt: serverTimestamp(),
  })
}

export async function updateChangelogEntryStatus(
  id: string,
  status: ChangelogEntry['status'],
): Promise<void> {
  const firestore = assertDb()
  await updateDoc(doc(firestore, 'changelog_entries', id), { status })
}
