import { onAuthStateChanged, signOut, type User } from 'firebase/auth'
import { AnimatePresence, motion } from 'motion/react'
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { Toaster, toast } from 'sonner'
import { AuthView } from './components/AuthView'
import { CommandPalette } from './components/CommandPalette'
import { DeleteConfirmModal } from './components/DeleteConfirmModal'
import { MuriaLogo } from './components/MuriaLogo'
import { PendingApprovalScreen } from './components/PendingApprovalScreen'
import { PortalHub } from './components/PortalHub'
import { SetupGuideScreen } from './components/SetupGuideScreen'
import { StudentFormModal } from './components/StudentFormModal'
import { Icon, type IconName } from './components/ui/Icon'
import { PageTransition } from './components/ui/MotionPrimitives'
import { Button, Skeleton } from './components/ui/primitives'

const AbsensiKiosModule = lazy(() =>
  import('./components/modules/AbsensiKiosModule').then((m) => ({ default: m.AbsensiKiosModule })),
)
const AdministrasiModule = lazy(() =>
  import('./components/modules/AdministrasiModule').then((m) => ({ default: m.AdministrasiModule })),
)
const ArsipSekolahModule = lazy(() =>
  import('./components/modules/ArsipSekolahModule').then((m) => ({ default: m.ArsipSekolahModule })),
)
const BankSoalModule = lazy(() =>
  import('./components/modules/BankSoalModule').then((m) => ({ default: m.BankSoalModule })),
)
const KalenderModule = lazy(() =>
  import('./components/modules/KalenderModule').then((m) => ({ default: m.KalenderModule })),
)
const KartuSiswaModule = lazy(() =>
  import('./components/modules/KartuSiswaModule').then((m) => ({ default: m.KartuSiswaModule })),
)
const KurikulumModule = lazy(() =>
  import('./components/modules/KurikulumModule').then((m) => ({ default: m.KurikulumModule })),
)
const PanduanModule = lazy(() =>
  import('./components/modules/PanduanModule').then((m) => ({ default: m.PanduanModule })),
)
const PemberitahuanModule = lazy(() =>
  import('./components/modules/PemberitahuanModule').then((m) => ({ default: m.PemberitahuanModule })),
)
const PengaturanModule = lazy(() =>
  import('./components/modules/PengaturanModule').then((m) => ({ default: m.PengaturanModule })),
)
const PenilaianModule = lazy(() =>
  import('./components/modules/PenilaianModule').then((m) => ({ default: m.PenilaianModule })),
)
const PetaFiturModule = lazy(() =>
  import('./components/modules/PetaFiturModule').then((m) => ({ default: m.PetaFiturModule })),
)
const RpmModuleView = lazy(() =>
  import('./components/modules/RpmModuleView').then((m) => ({ default: m.RpmModuleView })),
)
const ScannerLjkModule = lazy(() =>
  import('./components/modules/ScannerLjkModule').then((m) => ({ default: m.ScannerLjkModule })),
)
const SuperAdminModule = lazy(() =>
  import('./components/modules/SuperAdminModule').then((m) => ({ default: m.SuperAdminModule })),
)

function ModuleLoadingFallback() {
  return (
    <div className="space-y-4 py-4">
      <div className="space-y-2">
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-7 w-72" />
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Skeleton className="h-24 rounded-2xl" />
        <Skeleton className="h-24 rounded-2xl" />
        <Skeleton className="h-24 rounded-2xl" />
      </div>
      <Skeleton className="h-64 w-full rounded-2xl" />
    </div>
  )
}
import { auth, isFirebaseConfigured } from './lib/firebase'
import {
  notifyApprovalDecision,
  notifyNewRegistration,
  subscribeForegroundPush,
} from './lib/notifications'
import {
  applyStudentPromotion,
  createClassBookEntry,
  createSchedule,
  deleteClassBookEntry,
  deleteFormativeGrade,
  deleteSchedule,
  saveFormativeGrade,
  subscribeClassBooks,
  subscribeFormativeGrades,
  subscribeSchedules,
} from './services/booksStore'
import { loadKudusSchools } from './services/kudusData'
import {
  claimInitialSuperAdmin,
  createAnnouncement,
  createChangelogEntry,
  createCustomKaldikEvent,
  createJournal,
  createLjkTemplate,
  createPushLog,
  createQuestion,
  createRpmModule,
  deleteAnnouncement,
  deleteCustomKaldikEvent,
  deleteGrade,
  deleteJournal,
  deleteLjkTemplate,
  deleteQuestion,
  deleteRpmModule,
  deleteStudentFaceProfile,
  deleteUserProfile,
  recordKioskAttendance,
  saveAttendance,
  saveGrade,
  saveStudentFaceProfile,
  saveUserProfile,
  submitPublicRegistrationProfile,
  subscribeAllUsers,
  subscribeAnnouncements,
  subscribeAttendance,
  subscribeBootstrapConfig,
  subscribeChangelogEntries,
  subscribeCustomKaldikEvents,
  subscribeGrades,
  subscribeJournals,
  subscribeLjkTemplates,
  subscribePushLogs,
  subscribeQuestions,
  subscribeRpmModules,
  subscribeStudentFaces,
  subscribeUserProfile,
  updateChangelogEntryStatus,
  updatePengawasBinaan,
  updateUserApprovalAndRole,
} from './services/muriaStore'
import {
  clearLegacyBundleCaches,
  fetchGlobalLegacySummary,
  fetchSchoolLegacyData,
  getSchoolLogoUrl,
  type GlobalLegacySummaryBundle,
  type SchoolLegacyCoreBundle,
} from './services/r2Storage'
import { matchesSchoolScope, resolveAllowedNpsns } from './services/schoolScope'
import {
  createStudent,
  deleteStudent,
  subscribeStudents,
  updateStudent,
  updateStudentPhoto,
} from './services/students'
import type {
  ClassBookEntry,
  ClassBookEntryInput,
  ClassSchedule,
  ClassScheduleInput,
  FormativeGradeInput,
  FormativeGradeRecord,
} from './types/books'
import type { KudusSchool } from './types/kudus'
import type { KurikulumItem } from './types/kurikulum'
import type {
  AnnouncementInput,
  AnnouncementItem,
  ApprovalStatus,
  AttendanceRecord,
  AttendanceStatus,
  BootstrapConfig,
  ChangelogEntry,
  CustomKaldikEvent,
  CustomKaldikEventInput,
  GradeInput,
  GradeRecord,
  LjkTemplateProfile,
  MuriaModule,
  PushNotificationLog,
  QuestionInput,
  QuestionItem,
  RegistrationPayload,
  RpmModule,
  RpmModuleInput,
  StudentFaceProfile,
  TeachingJournal,
  TeachingJournalInput,
  UserProfile,
  UserRole,
} from './types/muria'
import type { Student, StudentInput, StudentStatus } from './types/student'
import { getFriendlyErrorMessage } from './utils/format'

interface NavGroup {
  heading: string
  items: Array<{
    id: MuriaModule
    label: string
    icon: IconName
    adminOnly?: boolean
  }>
}

const NAV_GROUPS: NavGroup[] = [
  {
    heading: 'Utama',
    items: [{ id: 'beranda', label: 'Beranda', icon: 'home' }],
  },
  {
    heading: 'Kehadiran & Identitas',
    items: [
      { id: 'absensi-kios', label: 'Absensi Kios QR/Wajah', icon: 'face' },
      { id: 'kartu-siswa', label: 'Kartu Siswa QR', icon: 'idCard' },
    ],
  },
  {
    heading: 'Akademik & Evaluasi',
    items: [
      { id: 'administrasi', label: 'Administrasi Kelas', icon: 'folder' },
      { id: 'arsip-sekolah', label: 'Arsip & Supervisi', icon: 'archive' },
      { id: 'scanner-ljk', label: 'Scanner LJK', icon: 'ljk' },
      { id: 'penilaian', label: 'Penilaian (SANDI)', icon: 'clipboard' },
      { id: 'rpm', label: 'Generator RPM', icon: 'sparkles' },
      { id: 'bank-soal', label: 'Bank Soal', icon: 'book' },
    ],
  },
  {
    heading: 'Referensi',
    items: [
      { id: 'kurikulum', label: 'Kurikulum CP/TP/ATP', icon: 'layers' },
      { id: 'kalender', label: 'Kalender Pendidikan', icon: 'calendar' },
      { id: 'pemberitahuan', label: 'Pemberitahuan', icon: 'bell' },
      { id: 'peta-fitur', label: 'Peta Fitur EduMuria', icon: 'checklist' },
    ],
  },
  {
    heading: 'Pengelolaan',
    items: [
      { id: 'superadmin', label: 'Super Admin', icon: 'shield', adminOnly: true },
      { id: 'pengaturan', label: 'Pengaturan', icon: 'settings' },
      { id: 'panduan', label: 'Panduan', icon: 'file' },
    ],
  },
]

const MODULE_TITLES: Record<MuriaModule, string> = {
  beranda: 'Beranda',
  administrasi: 'Administrasi Kelas',
  'arsip-sekolah': 'Arsip & Supervisi Sekolah',
  'absensi-kios': 'Absensi Kios QR & Wajah',
  'kartu-siswa': 'Kartu Siswa QR (CR80)',
  'scanner-ljk': 'Scanner Lembar Jawab (LJK)',
  kurikulum: 'Kurikulum CP / TP / ATP',
  kalender: 'Kalender Pendidikan',
  rpm: 'Generator RPM',
  'bank-soal': 'Bank Soal',
  penilaian: 'Penilaian (SANDI)',
  pemberitahuan: 'Pemberitahuan',
  'peta-fitur': 'Peta Fitur EduMuria',
  superadmin: 'Super Admin',
  pengaturan: 'Pengaturan',
  panduan: 'Panduan',
}

const VALID_URL_MODULES = new Set<MuriaModule>(Object.keys(MODULE_TITLES) as MuriaModule[])

const DELETED_LEGACY_KEY = 'edumuria_deleted_legacy_ids'

function parseIsoDate(iso?: string | null): Date | null {
  if (!iso) return null
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? null : d
}

function loadDeletedLegacyIds(): Set<string> {
  try {
    const raw = window.localStorage.getItem(DELETED_LEGACY_KEY)
    if (!raw) return new Set()
    const arr = JSON.parse(raw)
    return Array.isArray(arr) ? new Set(arr.map(String)) : new Set()
  } catch {
    return new Set()
  }
}

function mergeById<T extends { id: string }>(
  firestoreItems: T[],
  legacyItems: T[],
  deletedIds: Set<string>,
): T[] {
  const map = new Map<string, T>()
  for (const item of legacyItems) {
    if (!deletedIds.has(item.id)) map.set(item.id, item)
  }
  for (const item of firestoreItems) {
    if (!deletedIds.has(item.id)) map.set(item.id, item)
  }
  return Array.from(map.values())
}

function loadInitialTheme(): 'light' | 'dark' {
  try {
    const saved = window.localStorage.getItem('edumuria_theme')
    if (saved === 'dark' || saved === 'light') return saved
  } catch {
    // Abaikan jika storage tidak tersedia
  }
  return 'light'
}

function loadInitialModule(): MuriaModule {
  try {
    const param = new URLSearchParams(window.location.search).get('modul') as MuriaModule | null
    if (param && VALID_URL_MODULES.has(param)) {
      return param
    }
  } catch {
    // Abaikan
  }
  return 'beranda'
}

export default function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>(loadInitialTheme)
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [commandOpen, setCommandOpen] = useState(false)

  const [user, setUser] = useState<User | null>(null)
  const authUidRef = useRef<string | null>(null)
  const [authReady, setAuthReady] = useState(!isFirebaseConfigured)
  const [publicGuideOpen, setPublicGuideOpen] = useState(false)

  const [bootstrap, setBootstrap] = useState<BootstrapConfig | null>(null)
  const [bootstrapReady, setBootstrapReady] = useState(false)
  const [bootstrapFailed, setBootstrapFailed] = useState(false)

  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [geminiSession, setGeminiSession] = useState<{ uid: string; key: string } | null>(null)
  const geminiKey = geminiSession && geminiSession.uid === user?.uid ? geminiSession.key : ''
  const [profileExists, setProfileExists] = useState(false)
  const [profileReady, setProfileReady] = useState(false)

  const [activeModule, setActiveModule] = useState<MuriaModule>(loadInitialModule)
  const [kudusSchools, setKudusSchools] = useState<KudusSchool[]>([])
  const [superAdminSchoolFilter, setSuperAdminSchoolFilter] = useState('ALL')
  const [pengawasSchoolFilter, setPengawasSchoolFilter] = useState('ALL')
  const [previewUserUid, setPreviewUserUid] = useState<string | null>(null)
  const [legacyCoreState, setLegacyCoreState] = useState<{
    npsn: string
    data: SchoolLegacyCoreBundle | null
  }>({ npsn: '', data: null })
  const [globalLegacySummary, setGlobalLegacySummary] =
    useState<GlobalLegacySummaryBundle | null>(null)
  const [deletedLegacyIds, setDeletedLegacyIds] = useState<Set<string>>(loadDeletedLegacyIds)

  const [allUsers, setAllUsers] = useState<UserProfile[]>([])
  const [rawStudents, setRawStudents] = useState<Student[]>([])
  const [rawSchedules, setRawSchedules] = useState<ClassSchedule[]>([])
  const [rawBookEntries, setRawBookEntries] = useState<ClassBookEntry[]>([])
  const [loadedUid, setLoadedUid] = useState<string | null>(null)
  const [rawAttendance, setRawAttendance] = useState<AttendanceRecord[]>([])
  const [rawJournals, setRawJournals] = useState<TeachingJournal[]>([])
  const [rawRpmModules, setRawRpmModules] = useState<RpmModule[]>([])
  const [rawQuestions, setRawQuestions] = useState<QuestionItem[]>([])
  const [rawGrades, setRawGrades] = useState<GradeRecord[]>([])
  const [rawFormativeGrades, setRawFormativeGrades] = useState<FormativeGradeRecord[]>([])
  const [rawAnnouncements, setRawAnnouncements] = useState<AnnouncementItem[]>([])
  const [rawCustomKaldik, setRawCustomKaldik] = useState<CustomKaldikEvent[]>([])
  const [rawFaceProfiles, setRawFaceProfiles] = useState<StudentFaceProfile[]>([])
  const [rawLjkTemplates, setRawLjkTemplates] = useState<LjkTemplateProfile[]>([])
  const [pushLogs, setPushLogs] = useState<PushNotificationLog[]>([])
  const [changelogEntries, setChangelogEntries] = useState<ChangelogEntry[]>([])

  const [formOpen, setFormOpen] = useState(false)
  const [editingStudent, setEditingStudent] = useState<Student | null>(null)
  const [savingStudent, setSavingStudent] = useState(false)
  const [deletingTarget, setDeletingTarget] = useState<Student | null>(null)
  const [deletingBusy, setDeletingBusy] = useState(false)

  const [rpmDraftSeed, setRpmDraftSeed] = useState<{
    key: number
    draft: Partial<RpmModuleInput>
  } | null>(null)
  const [soalSeed, setSoalSeed] = useState<{
    key: number
    seed: { mapel: string; kelas: string; topik: string }
  } | null>(null)

  const isBootstrapAdmin = Boolean(
    user && bootstrap && bootstrap.superAdminUid === user.uid,
  )
  const isSuperAdmin = Boolean(
    isBootstrapAdmin ||
      (profile?.role === 'Super Admin' && profile?.approvalStatus === 'approved'),
  )
  const isApproved = Boolean(
    isSuperAdmin || profile?.approvalStatus === 'approved',
  )

  const loadingStudents =
    isFirebaseConfigured && Boolean(user) && isApproved && loadedUid !== user?.uid

  function markLegacyDeleted(id: string) {
    setDeletedLegacyIds((prev) => {
      if (prev.has(id)) return prev
      const next = new Set(prev)
      next.add(id)
      try {
        window.localStorage.setItem(DELETED_LEGACY_KEY, JSON.stringify(Array.from(next)))
      } catch {
        // Abaikan
      }
      return next
    })
  }

  function showToast(text: string, tone: 'success' | 'error' = 'success') {
    if (tone === 'error') {
      toast.error(text)
    } else {
      toast.success(text)
    }
  }

  function handleToggleTheme() {
    setTheme((prev) => {
      const next = prev === 'dark' ? 'light' : 'dark'
      try {
        window.localStorage.setItem('edumuria_theme', next)
      } catch {
        // Abaikan
      }
      return next
    })
  }

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    document.documentElement.classList.toggle('dark', theme === 'dark')
  }, [theme])

  useEffect(() => {
    const dropGeminiKey = () => setGeminiSession(null)
    window.addEventListener('pagehide', dropGeminiKey)
    return () => window.removeEventListener('pagehide', dropGeminiKey)
  }, [])

  useEffect(() => {
    loadKudusSchools()
      .then(setKudusSchools)
      .catch(() => {})
  }, [])

  useEffect(() => {
    return subscribeForegroundPush(({ title, body }) => {
      toast(title, { description: body })
    })
  }, [])

  function clearSchoolRows() {
    setAllUsers([])
    setRawStudents([])
    setRawSchedules([])
    setRawBookEntries([])
    setRawAttendance([])
    setRawJournals([])
    setRawRpmModules([])
    setRawQuestions([])
    setRawGrades([])
    setRawFormativeGrades([])
    setRawAnnouncements([])
    setRawCustomKaldik([])
    setRawFaceProfiles([])
    setRawLjkTemplates([])
    setPushLogs([])
    setChangelogEntries([])
    setLoadedUid(null)
  }

  function clearSchoolSessionState() {
    setBootstrap(null)
    setBootstrapReady(false)
    setBootstrapFailed(false)
    setProfile(null)
    setProfileExists(false)
    setProfileReady(false)
    clearSchoolRows()
    setPreviewUserUid(null)
    setPengawasSchoolFilter('ALL')
    setSuperAdminSchoolFilter('ALL')
    setLegacyCoreState({ npsn: '', data: null })
    setGlobalLegacySummary(null)
    clearLegacyBundleCaches()
  }

  useEffect(() => {
    if (!isFirebaseConfigured || !auth) return
    return onAuthStateChanged(auth, (currentUser) => {
      setGeminiSession((session) => session?.uid === currentUser?.uid ? session : null)
      const nextUid = currentUser?.uid ?? null
      const previousUid = authUidRef.current
      authUidRef.current = nextUid
      setUser(currentUser)
      if (previousUid !== nextUid) {
        clearSchoolSessionState()
      }
      setAuthReady(true)
    })
  }, [])

  useEffect(() => {
    if (!isFirebaseConfigured || !user) return

    const unsubBootstrap = subscribeBootstrapConfig(
      (cfg) => {
        setBootstrap(cfg)
        setBootstrapFailed(false)
        setBootstrapReady(true)
      },
      (error) => {
        setBootstrapFailed(true)
        setBootstrapReady(true)
        showToast(getFriendlyErrorMessage(error), 'error')
      },
    )

    const unsubProfile = subscribeUserProfile(
      user.uid,
      user.email ?? '',
      user.displayName ?? '',
      (nextProfile, exists) => {
        setProfile(nextProfile)
        setProfileExists(exists)
        setProfileReady(true)
      },
      (error) => {
        showToast(getFriendlyErrorMessage(error), 'error')
        setProfileReady(true)
      },
    )

    return () => {
      unsubBootstrap()
      unsubProfile()
    }
  }, [user])

  const ownProfile: UserProfile = useMemo(
    () =>
      profile ?? {
        uid: user?.uid ?? '',
        nama: user?.displayName || user?.email?.split('@')[0] || 'Pengguna EduMuria',
        nip: '',
        role: isBootstrapAdmin ? 'Super Admin' : 'Guru Kelas',
        approvalStatus: isBootstrapAdmin ? 'approved' : 'pending',
        npsn: '',
        namaSekolah: 'EduMuria',
        bentukSekolah: '',
        kecamatan: '',
        desa: '',
        kodePos: '',
        alamatSekolah: '',
        kelasAmpuan: '',
        mataPelajaran: '',
        geminiApiKey: '',
        email: user?.email ?? '',
      },
    [profile, user, isBootstrapAdmin],
  )

  const previewedProfile = useMemo(
    () => (isSuperAdmin && previewUserUid ? allUsers.find((u) => u.uid === previewUserUid) ?? null : null),
    [isSuperAdmin, previewUserUid, allUsers],
  )

  const baseEffectiveProfile = previewedProfile ?? ownProfile

  // Multi-school NPSN isolation per role
  const allowedNpsns = useMemo(
    () =>
      resolveAllowedNpsns(
        baseEffectiveProfile,
        kudusSchools,
        previewedProfile
          ? 'ALL'
          : isSuperAdmin
            ? superAdminSchoolFilter
            : baseEffectiveProfile.role === 'Pengawas' && pengawasSchoolFilter !== 'ALL'
              ? pengawasSchoolFilter
              : 'ALL',
      ),
    [baseEffectiveProfile, kudusSchools, previewedProfile, isSuperAdmin, superAdminSchoolFilter, pengawasSchoolFilter],
  )

  const activeSchoolNpsn = useMemo(() => {
    if (previewedProfile) return previewedProfile.npsn
    if (isSuperAdmin && superAdminSchoolFilter !== 'ALL') return superAdminSchoolFilter
    if (ownProfile.role === 'Pengawas' && pengawasSchoolFilter !== 'ALL') {
      return pengawasSchoolFilter
    }
    return ownProfile.npsn
  }, [previewedProfile, isSuperAdmin, superAdminSchoolFilter, ownProfile.role, pengawasSchoolFilter, ownProfile.npsn])

  const schoolLegacyCore = useMemo(
    () => (activeSchoolNpsn.trim() && legacyCoreState.npsn === activeSchoolNpsn.trim() ? legacyCoreState.data : null),
    [activeSchoolNpsn, legacyCoreState],
  )

  const effectiveProfile = useMemo(() => {
    if (baseEffectiveProfile.schoolLogoUrl) return baseEffectiveProfile
    const npsnKey = activeSchoolNpsn.trim() || baseEffectiveProfile.npsn.trim()
    if (npsnKey && schoolLegacyCore?.institution?.hasLogo) {
      return {
        ...baseEffectiveProfile,
        schoolLogoUrl: schoolLegacyCore.institution.logoUrl || getSchoolLogoUrl(npsnKey),
      }
    }
    return baseEffectiveProfile
  }, [baseEffectiveProfile, activeSchoolNpsn, schoolLegacyCore])

  const queryNpsn = useMemo(() => {
    if (previewedProfile) {
      if (previewedProfile.role === 'Super Admin' || previewedProfile.role === 'Pengawas') {
        return undefined
      }
      return previewedProfile.npsn.trim() || undefined
    }
    if (isSuperAdmin) {
      return superAdminSchoolFilter !== 'ALL' ? superAdminSchoolFilter : undefined
    }
    if (ownProfile.role === 'Pengawas') {
      return pengawasSchoolFilter !== 'ALL' ? pengawasSchoolFilter : undefined
    }
    return ownProfile.npsn.trim() || undefined
  }, [previewedProfile, isSuperAdmin, superAdminSchoolFilter, ownProfile.role, pengawasSchoolFilter, ownProfile.npsn])

  const canLoadGlobalLegacySummary = Boolean(
    isFirebaseConfigured && user && isApproved && isSuperAdmin,
  )
  const visibleGlobalLegacySummary = canLoadGlobalLegacySummary ? globalLegacySummary : null

  // Load global R2 summary (quote, broadcast, & 168-school totals) only for the administrator
  useEffect(() => {
    if (!canLoadGlobalLegacySummary) return
    let active = true
    fetchGlobalLegacySummary()
      .then((res) => {
        if (active) setGlobalLegacySummary(res)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [canLoadGlobalLegacySummary])

  // Load active school's complete legacy R2 bundle (students, schedules, attendance, journals, 13 books, grades, kaldik)
  useEffect(() => {
    if (!isFirebaseConfigured || !user || !isApproved) return
    const targetNpsn = activeSchoolNpsn.trim()
    if (!targetNpsn) return
    let active = true
    fetchSchoolLegacyData(targetNpsn)
      .then((res) => {
        if (active) setLegacyCoreState({ npsn: targetNpsn, data: res })
      })
      .catch(() => {
        if (active) setLegacyCoreState({ npsn: targetNpsn, data: null })
      })
    return () => {
      active = false
    }
  }, [user, isApproved, activeSchoolNpsn])

  useEffect(() => {
    if (!isFirebaseConfigured || !user || !isApproved) return

    const activeUid = user.uid
    const scopeOpts = queryNpsn ? { npsn: queryNpsn } : undefined
    const handleErr = (error: Error) => {
      showToast(getFriendlyErrorMessage(error), 'error')
      setLoadedUid(activeUid)
    }

    const unsubs = [
      subscribeStudents(
        (records) => {
          setRawStudents(records)
          setLoadedUid(activeUid)
        },
        handleErr,
        scopeOpts,
      ),
      subscribeSchedules(setRawSchedules, handleErr, scopeOpts),
      subscribeClassBooks(setRawBookEntries, handleErr, scopeOpts),
      subscribeAttendance(setRawAttendance, handleErr, scopeOpts),
      subscribeJournals(setRawJournals, handleErr, scopeOpts),
      subscribeRpmModules(setRawRpmModules, handleErr, scopeOpts),
      subscribeQuestions(setRawQuestions, handleErr, scopeOpts),
      subscribeGrades(setRawGrades, handleErr, scopeOpts),
      subscribeFormativeGrades(setRawFormativeGrades, handleErr, scopeOpts),
      subscribeAnnouncements(setRawAnnouncements, handleErr),
      subscribeCustomKaldikEvents(setRawCustomKaldik, handleErr, scopeOpts),
      subscribeStudentFaces(setRawFaceProfiles, handleErr, scopeOpts),
      subscribeLjkTemplates(setRawLjkTemplates, handleErr, scopeOpts),
      subscribePushLogs(setPushLogs, handleErr),
      subscribeChangelogEntries(setChangelogEntries, handleErr),
    ]

    if (isSuperAdmin) {
      unsubs.push(subscribeAllUsers(setAllUsers, handleErr))
    }

    return () => {
      for (const unsub of unsubs) unsub()
    }
  }, [user, isApproved, isSuperAdmin, queryNpsn])

  const students = useMemo(() => {
    const legacy: Student[] = (schoolLegacyCore?.students ?? []).map((s) => ({
      ...s,
      createdAt: parseIsoDate(s.createdAt),
      updatedAt: parseIsoDate(s.updatedAt),
    }))
    const merged = mergeById(rawStudents, legacy, deletedLegacyIds)
    return merged.filter((s) => matchesSchoolScope(s.npsn, allowedNpsns, effectiveProfile.npsn))
  }, [rawStudents, schoolLegacyCore, deletedLegacyIds, allowedNpsns, effectiveProfile.npsn])

  const schedules = useMemo(() => {
    const legacy: ClassSchedule[] = (schoolLegacyCore?.schedules ?? []).map((s) => ({
      ...s,
      createdAt: parseIsoDate(s.createdAt),
    }))
    const merged = mergeById(rawSchedules, legacy, deletedLegacyIds)
    return merged.filter((s) => matchesSchoolScope(s.npsn, allowedNpsns, effectiveProfile.npsn))
  }, [rawSchedules, schoolLegacyCore, deletedLegacyIds, allowedNpsns, effectiveProfile.npsn])

  const bookEntries = useMemo(() => {
    const legacy: ClassBookEntry[] = (schoolLegacyCore?.bookEntries ?? []).map((b) => ({
      ...b,
      createdAt: parseIsoDate(b.createdAt),
    }))
    const merged = mergeById(rawBookEntries, legacy, deletedLegacyIds)
    return merged.filter((b) => matchesSchoolScope(b.npsn, allowedNpsns, effectiveProfile.npsn))
  }, [rawBookEntries, schoolLegacyCore, deletedLegacyIds, allowedNpsns, effectiveProfile.npsn])

  const attendance = useMemo(() => {
    const legacy: AttendanceRecord[] = (schoolLegacyCore?.attendance ?? []).map((a) => ({
      ...a,
      updatedAt: parseIsoDate(a.updatedAt),
    }))
    const merged = mergeById(rawAttendance, legacy, deletedLegacyIds)
    return merged.filter((a) => matchesSchoolScope(a.npsn, allowedNpsns, effectiveProfile.npsn))
  }, [rawAttendance, schoolLegacyCore, deletedLegacyIds, allowedNpsns, effectiveProfile.npsn])

  const journals = useMemo(() => {
    const legacy: TeachingJournal[] = (schoolLegacyCore?.journals ?? []).map((j) => ({
      ...j,
      createdAt: parseIsoDate(j.createdAt),
    }))
    const merged = mergeById(rawJournals, legacy, deletedLegacyIds)
    return merged.filter((j) => matchesSchoolScope(j.npsn, allowedNpsns, effectiveProfile.npsn))
  }, [rawJournals, schoolLegacyCore, deletedLegacyIds, allowedNpsns, effectiveProfile.npsn])

  const rpmModules = useMemo(
    () => rawRpmModules.filter((r) => matchesSchoolScope(r.npsn, allowedNpsns, effectiveProfile.npsn)),
    [rawRpmModules, allowedNpsns, effectiveProfile.npsn],
  )
  const questions = useMemo(
    () => rawQuestions.filter((q) => matchesSchoolScope(q.npsn, allowedNpsns, effectiveProfile.npsn)),
    [rawQuestions, allowedNpsns, effectiveProfile.npsn],
  )

  const grades = useMemo(() => {
    const legacy: GradeRecord[] = (schoolLegacyCore?.grades ?? []).map((g) => ({
      ...g,
      updatedAt: parseIsoDate(g.updatedAt),
    }))
    const merged = mergeById(rawGrades, legacy, deletedLegacyIds)
    return merged.filter((g) => matchesSchoolScope(g.npsn, allowedNpsns, effectiveProfile.npsn))
  }, [rawGrades, schoolLegacyCore, deletedLegacyIds, allowedNpsns, effectiveProfile.npsn])

  const formativeGrades = useMemo(() => {
    const legacy: FormativeGradeRecord[] = (schoolLegacyCore?.formativeGrades ?? []).map((g) => ({
      ...g,
      updatedAt: parseIsoDate(g.updatedAt),
    }))
    const merged = mergeById(rawFormativeGrades, legacy, deletedLegacyIds)
    return merged.filter((g) => matchesSchoolScope(g.npsn, allowedNpsns, effectiveProfile.npsn))
  }, [rawFormativeGrades, schoolLegacyCore, deletedLegacyIds, allowedNpsns, effectiveProfile.npsn])

  const announcements = useMemo(() => {
    const legacyAnns: AnnouncementItem[] = [
      ...(visibleGlobalLegacySummary?.globalQuote
        ? [
            {
              ...visibleGlobalLegacySummary.globalQuote,
              createdAt: parseIsoDate(visibleGlobalLegacySummary.globalQuote.createdAt),
            },
          ]
        : []),
      ...(visibleGlobalLegacySummary?.globalBroadcast
        ? [
            {
              ...visibleGlobalLegacySummary.globalBroadcast,
              createdAt: parseIsoDate(visibleGlobalLegacySummary.globalBroadcast.createdAt),
            },
          ]
        : []),
      ...(schoolLegacyCore?.announcements ?? []).map((a) => ({
        ...a,
        createdAt: parseIsoDate(a.createdAt),
      })),
    ]
    const merged = mergeById(rawAnnouncements, legacyAnns, deletedLegacyIds)
    return merged.filter((a) => {
      if (!a.npsn && (!a.targetScope || a.targetScope === 'all')) return true
      if (a.targetScope === 'role' && a.targetValue) {
        return effectiveProfile.role === a.targetValue || isSuperAdmin
      }
      return matchesSchoolScope(a.npsn, allowedNpsns, effectiveProfile.npsn)
    })
  }, [
    rawAnnouncements,
    visibleGlobalLegacySummary,
    schoolLegacyCore,
    deletedLegacyIds,
    allowedNpsns,
    effectiveProfile,
    isSuperAdmin,
  ])

  const customKaldik = useMemo(() => {
    const legacy: CustomKaldikEvent[] = (schoolLegacyCore?.kaldikEvents ?? []).map((e) => ({
      ...e,
      createdAt: parseIsoDate(e.createdAt),
    }))
    const merged = mergeById(rawCustomKaldik, legacy, deletedLegacyIds)
    return merged.filter((e) => matchesSchoolScope(e.npsn, allowedNpsns, effectiveProfile.npsn))
  }, [rawCustomKaldik, schoolLegacyCore, deletedLegacyIds, allowedNpsns, effectiveProfile.npsn])
  const faceProfiles = useMemo(
    () => rawFaceProfiles.filter((f) => matchesSchoolScope(f.npsn, allowedNpsns, effectiveProfile.npsn)),
    [rawFaceProfiles, allowedNpsns, effectiveProfile.npsn],
  )
  const ljkTemplates = useMemo(
    () => rawLjkTemplates.filter((t) => matchesSchoolScope(t.npsn, allowedNpsns, effectiveProfile.npsn)),
    [rawLjkTemplates, allowedNpsns, effectiveProfile.npsn],
  )

  const distinctSchoolsInData = useMemo(() => {
    const map = new Map<string, string>()
    for (const sc of visibleGlobalLegacySummary?.schools ?? []) {
      if (sc.npsn) map.set(sc.npsn, sc.nama || `NPSN ${sc.npsn}`)
    }
    for (const s of rawStudents) {
      if (s.npsn && !map.has(s.npsn)) map.set(s.npsn, s.namaSekolah || `NPSN ${s.npsn}`)
    }
    for (const u of allUsers) {
      if (u.npsn && !map.has(u.npsn)) map.set(u.npsn, u.namaSekolah || `NPSN ${u.npsn}`)
    }
    for (const ref of kudusSchools) {
      if (ref.npsn && !map.has(ref.npsn)) {
        map.set(ref.npsn, ref.kabupaten ? `${ref.nama} (${ref.kabupaten})` : ref.nama)
      }
    }
    return Array.from(map.entries())
      .map(([npsn, nama]) => ({ npsn, nama }))
      .sort((a, b) => a.nama.localeCompare(b.nama, 'id'))
  }, [visibleGlobalLegacySummary, rawStudents, allUsers, kudusSchools])

  const pengawasSchools = useMemo(() => {
    if (ownProfile.role !== 'Pengawas') return []
    const allowedAll = resolveAllowedNpsns(ownProfile, kudusSchools, 'ALL')
    if (!allowedAll) return distinctSchoolsInData
    return distinctSchoolsInData.filter((s) => allowedAll.has(s.npsn))
  }, [ownProfile, kudusSchools, distinctSchoolsInData])

  const dummyCounts = useMemo(() => {
    const dUsers = allUsers.filter((u) => u.isDummy).length
    const dStudents = rawStudents.filter((s) => s.isDummy).length
    const total =
      dUsers +
      dStudents +
      rawSchedules.filter((x) => x.isDummy).length +
      rawAttendance.filter((x) => x.isDummy).length +
      rawJournals.filter((x) => x.isDummy).length +
      rawBookEntries.filter((x) => x.isDummy).length +
      rawRpmModules.filter((x) => x.isDummy).length +
      rawQuestions.filter((x) => x.isDummy).length +
      rawGrades.filter((x) => x.isDummy).length +
      rawFormativeGrades.filter((x) => x.isDummy).length +
      rawAnnouncements.filter((x) => x.isDummy).length +
      rawCustomKaldik.filter((x) => x.isDummy).length +
      rawLjkTemplates.filter((x) => x.isDummy).length
    return { users: dUsers, students: dStudents, total }
  }, [
    allUsers,
    rawStudents,
    rawSchedules,
    rawAttendance,
    rawJournals,
    rawBookEntries,
    rawRpmModules,
    rawQuestions,
    rawGrades,
    rawFormativeGrades,
    rawAnnouncements,
    rawCustomKaldik,
    rawLjkTemplates,
  ])

  const pendingUsersCount = useMemo(
    () => allUsers.filter((u) => u.approvalStatus === 'pending').length,
    [allUsers],
  )

  const latestQuote = useMemo(
    () => announcements.find((item) => item.kategori === 'Quote Hari Ini') ?? null,
    [announcements],
  )

  async function handleClaimSuperAdmin(nama: string) {
    if (!user) return
    try {
      await claimInitialSuperAdmin(user.uid, user.email ?? '', nama)
      showToast('Akun Anda resmi aktif sebagai Super Admin Utama EduMuria.')
    } catch (error) {
      showToast(getFriendlyErrorMessage(error), 'error')
    }
  }

  async function handleSubmitPendingProfile(payload: RegistrationPayload) {
    if (!user) return
    try {
      await submitPublicRegistrationProfile(user.uid, payload)
      void notifyNewRegistration({
        applicantName: payload.nama,
        schoolName: payload.namaSekolah,
        requestedRole: payload.role,
      })
      showToast('Pengajuan pendaftaran terkirim. Menunggu persetujuan Super Admin.')
    } catch (error) {
      showToast(getFriendlyErrorMessage(error), 'error')
    }
  }

  async function handleUpdateUserApproval(
    targetUid: string,
    status: ApprovalStatus,
    role: UserRole,
    note?: string,
  ) {
    try {
      await updateUserApprovalAndRole(
        targetUid,
        status,
        role,
        user?.email ?? 'Super Admin',
        note ?? '',
      )
      if (status === 'approved' || status === 'rejected') {
        void notifyApprovalDecision({
          targetUid,
          approved: status === 'approved',
          role,
          note,
        })
      }
      showToast(
        status === 'approved'
          ? `Akun disetujui dengan peran ${role}.`
          : 'Status pengguna berhasil diperbarui.',
      )
    } catch (error) {
      showToast(getFriendlyErrorMessage(error), 'error')
    }
  }

  async function handleUpdatePengawasBinaan(
    targetUid: string,
    binaanNpsn: string[],
    excludedBinaanNpsn: string[],
  ) {
    try {
      await updatePengawasBinaan(targetUid, binaanNpsn, excludedBinaanNpsn)
      showToast('Daftar sekolah binaan Pengawas berhasil diperbarui.')
    } catch (error) {
      showToast(getFriendlyErrorMessage(error), 'error')
    }
  }

  async function handleDeleteUser(targetUid: string) {
    try {
      await deleteUserProfile(targetUid)
      if (previewUserUid === targetUid) setPreviewUserUid(null)
      showToast('Profil pengguna dihapus dari daftar.')
    } catch (error) {
      showToast(getFriendlyErrorMessage(error), 'error')
    }
  }

  async function handleSaveStudent(input: StudentInput) {
    setSavingStudent(true)
    try {
      const enriched: StudentInput = {
        ...input,
        npsn: input.npsn || activeSchoolNpsn,
        namaSekolah: input.namaSekolah || effectiveProfile.namaSekolah,
      }
      if (editingStudent) {
        await updateStudent(editingStudent.id, enriched)
        showToast(`Data ${input.nama} berhasil diperbarui.`)
      } else {
        await createStudent(enriched, user?.uid)
        showToast(`Data ${input.nama} berhasil disimpan.`)
      }
      setFormOpen(false)
      setEditingStudent(null)
    } catch (error) {
      showToast(getFriendlyErrorMessage(error), 'error')
    } finally {
      setSavingStudent(false)
    }
  }

  async function handleImportStudents(rows: StudentInput[]) {
    if (rows.length === 0) {
      showToast('Tidak ada baris siswa valid pada file Excel tersebut.', 'error')
      return
    }
    let successCount = 0
    for (const row of rows) {
      try {
        await createStudent(
          {
            ...row,
            npsn: row.npsn || activeSchoolNpsn,
            namaSekolah: row.namaSekolah || effectiveProfile.namaSekolah,
          },
          user?.uid,
        )
        successCount += 1
      } catch {
        // Lanjutkan baris berikutnya
      }
    }
    if (successCount === 0) {
      showToast('Tidak ada siswa yang berhasil diimpor dari Excel.', 'error')
      return
    }
    if (successCount < rows.length) {
      showToast(
        `${successCount} dari ${rows.length} siswa berhasil diimpor dari Excel. Sebagian baris gagal disimpan.`,
        'error',
      )
      return
    }
    showToast(`${successCount} dari ${rows.length} siswa berhasil diimpor dari Excel.`)
  }

  async function handleConfirmDeleteStudent() {
    if (!deletingTarget) return
    setDeletingBusy(true)
    try {
      await deleteStudent(deletingTarget.id)
      showToast(`Data ${deletingTarget.nama} berhasil dihapus.`)
      setDeletingTarget(null)
    } catch (error) {
      showToast(getFriendlyErrorMessage(error), 'error')
    } finally {
      setDeletingBusy(false)
    }
  }

  async function handleCreateSchedule(input: ClassScheduleInput) {
    try {
      await createSchedule({ ...input, npsn: input.npsn || activeSchoolNpsn }, user?.uid)
      showToast(`Jadwal ${input.mapel} (${input.hari}) disimpan.`)
    } catch (error) {
      showToast(getFriendlyErrorMessage(error), 'error')
      throw error
    }
  }

  async function handleDeleteSchedule(id: string) {
    const live = rawSchedules.some((item) => item.id === id)
    try {
      await deleteSchedule(id)
      markLegacyDeleted(id)
      showToast('Jadwal dihapus.')
    } catch (error) {
      if (!live) {
        markLegacyDeleted(id)
        showToast('Jadwal dihapus.')
        return
      }
      showToast(getFriendlyErrorMessage(error), 'error')
    }
  }

  async function handleSaveAttendance(
    tanggal: string,
    kelas: string,
    entries: Record<string, AttendanceStatus>,
  ) {
    try {
      await saveAttendance(tanggal, kelas, entries, user?.uid, activeSchoolNpsn)
      showToast(`Daftar hadir kelas ${kelas} tanggal ${tanggal} tersimpan.`)
    } catch (error) {
      showToast(getFriendlyErrorMessage(error), 'error')
      throw error
    }
  }

  async function handleRecordKioskAttendance(params: {
    tanggal: string
    kelas: string
    npsn: string
    studentId: string
    method: 'qr' | 'wajah'
    confidence?: number
  }) {
    await recordKioskAttendance({ ...params, uid: user?.uid })
  }

  async function handleCreateJournal(input: TeachingJournalInput) {
    try {
      await createJournal({ ...input, npsn: input.npsn || activeSchoolNpsn }, user?.uid)
      showToast('Jurnal mengajar berhasil disimpan.')
    } catch (error) {
      showToast(getFriendlyErrorMessage(error), 'error')
      throw error
    }
  }

  async function handleDeleteJournal(id: string) {
    const live = rawJournals.some((item) => item.id === id)
    try {
      await deleteJournal(id)
      markLegacyDeleted(id)
      showToast('Jurnal mengajar dihapus.')
    } catch (error) {
      if (!live) {
        markLegacyDeleted(id)
        showToast('Jurnal mengajar dihapus.')
        return
      }
      showToast(getFriendlyErrorMessage(error), 'error')
    }
  }

  async function handleCreateBookEntry(input: ClassBookEntryInput) {
    try {
      await createClassBookEntry({ ...input, npsn: input.npsn || activeSchoolNpsn }, user?.uid)
      showToast(`Catatan "${input.judul}" berhasil disimpan.`)
    } catch (error) {
      showToast(getFriendlyErrorMessage(error), 'error')
      throw error
    }
  }

  async function handleDeleteBookEntry(id: string) {
    const live = rawBookEntries.some((item) => item.id === id)
    try {
      await deleteClassBookEntry(id)
      markLegacyDeleted(id)
      showToast('Catatan berhasil dihapus.')
    } catch (error) {
      if (!live) {
        markLegacyDeleted(id)
        showToast('Catatan berhasil dihapus.')
        return
      }
      showToast(getFriendlyErrorMessage(error), 'error')
    }
  }

  async function handlePromoteStudent(
    studentId: string,
    nextKelas: string,
    nextStatus: StudentStatus,
    logEntry: ClassBookEntryInput,
  ) {
    try {
      await applyStudentPromotion(
        studentId,
        nextKelas,
        nextStatus,
        { ...logEntry, npsn: logEntry.npsn || activeSchoolNpsn },
        user?.uid,
      )
      showToast('Kenaikan / kelulusan siswa berhasil ditetapkan.')
    } catch (error) {
      showToast(getFriendlyErrorMessage(error), 'error')
      throw error
    }
  }

  async function handleCreateRpm(input: RpmModuleInput) {
    try {
      await createRpmModule({ ...input, npsn: input.npsn || activeSchoolNpsn }, user?.uid)
      showToast('Modul Ajar / RPM berhasil disimpan.')
    } catch (error) {
      showToast(getFriendlyErrorMessage(error), 'error')
      throw error
    }
  }

  async function handleDeleteRpm(id: string) {
    try {
      await deleteRpmModule(id)
      showToast('Modul Ajar dihapus.')
    } catch (error) {
      showToast(getFriendlyErrorMessage(error), 'error')
    }
  }

  async function handleCreateQuestion(input: QuestionInput) {
    try {
      await createQuestion({ ...input, npsn: input.npsn || activeSchoolNpsn }, user?.uid)
      showToast('Butir soal berhasil disimpan ke Bank Soal.')
    } catch (error) {
      showToast(getFriendlyErrorMessage(error), 'error')
      throw error
    }
  }

  async function handleDeleteQuestion(id: string) {
    try {
      await deleteQuestion(id)
      showToast('Butir soal dihapus.')
    } catch (error) {
      showToast(getFriendlyErrorMessage(error), 'error')
    }
  }

  async function handleSaveGrade(input: GradeInput) {
    try {
      await saveGrade({ ...input, npsn: input.npsn || activeSchoolNpsn }, user?.uid)
      showToast(`Nilai sumatif ${input.namaSiswa} (${input.mapel}) disimpan.`)
    } catch (error) {
      showToast(getFriendlyErrorMessage(error), 'error')
      throw error
    }
  }

  async function handleDeleteGrade(id: string) {
    const live = rawGrades.some((item) => item.id === id)
    try {
      await deleteGrade(id)
      markLegacyDeleted(id)
      showToast('Nilai sumatif dihapus.')
    } catch (error) {
      if (!live) {
        markLegacyDeleted(id)
        showToast('Nilai sumatif dihapus.')
        return
      }
      showToast(getFriendlyErrorMessage(error), 'error')
    }
  }

  async function handleSaveFormative(input: FormativeGradeInput) {
    try {
      await saveFormativeGrade({ ...input, npsn: input.npsn || activeSchoolNpsn }, user?.uid)
      showToast(`Nilai formatif ${input.targetKode} (${input.namaSiswa}) disimpan.`)
    } catch (error) {
      showToast(getFriendlyErrorMessage(error), 'error')
      throw error
    }
  }

  async function handleDeleteFormative(id: string) {
    const live = rawFormativeGrades.some((item) => item.id === id)
    try {
      await deleteFormativeGrade(id)
      markLegacyDeleted(id)
      showToast('Nilai formatif dihapus.')
    } catch (error) {
      if (!live) {
        markLegacyDeleted(id)
        showToast('Nilai formatif dihapus.')
        return
      }
      showToast(getFriendlyErrorMessage(error), 'error')
    }
  }

  async function handleCreateAnnouncement(input: AnnouncementInput) {
    try {
      await createAnnouncement({ ...input, npsn: input.npsn ?? activeSchoolNpsn }, user?.uid)
      showToast('Pemberitahuan berhasil dipublikasikan.')
    } catch (error) {
      showToast(getFriendlyErrorMessage(error), 'error')
      throw error
    }
  }

  async function handleDeleteAnnouncement(id: string) {
    const live = rawAnnouncements.some((item) => item.id === id)
    try {
      await deleteAnnouncement(id)
      markLegacyDeleted(id)
      showToast('Pemberitahuan dihapus.')
    } catch (error) {
      if (!live) {
        markLegacyDeleted(id)
        showToast('Pemberitahuan dihapus.')
        return
      }
      showToast(getFriendlyErrorMessage(error), 'error')
    }
  }

  async function handleCreateKaldikEvent(input: CustomKaldikEventInput) {
    try {
      await createCustomKaldikEvent({ ...input, npsn: input.npsn || activeSchoolNpsn }, user?.uid)
      showToast('Agenda Kaldik sekolah berhasil ditambahkan.')
    } catch (error) {
      showToast(getFriendlyErrorMessage(error), 'error')
      throw error
    }
  }

  async function handleDeleteKaldikEvent(id: string) {
    const live = rawCustomKaldik.some((item) => item.id === id)
    try {
      await deleteCustomKaldikEvent(id)
      markLegacyDeleted(id)
      showToast('Agenda Kaldik dihapus.')
    } catch (error) {
      if (!live) {
        markLegacyDeleted(id)
        showToast('Agenda Kaldik dihapus.')
        return
      }
      showToast(getFriendlyErrorMessage(error), 'error')
    }
  }

  async function handleSaveProfile(nextProfile: UserProfile) {
    try {
      await saveUserProfile(nextProfile)
      showToast('Pengaturan profil EduMuria berhasil disimpan.')
    } catch (error) {
      showToast(getFriendlyErrorMessage(error), 'error')
      throw error
    }
  }

  async function handleSignOut() {
    setGeminiSession(null)
    if (!auth) return
    try {
      await signOut(auth)
      setActiveModule('beranda')
    } catch (error) {
      showToast(getFriendlyErrorMessage(error), 'error')
    }
  }

  async function handleExportStudentsExcel() {
    const { exportStudentsExcel } = await import('./utils/exportDocuments')
    exportStudentsExcel(students, effectiveProfile)
    showToast('File Excel Data Siswa (.xlsx) berhasil diunduh.')
  }

  async function handleExportStudentsPdf() {
    const { exportStudentsPdf } = await import('./utils/exportDocuments')
    exportStudentsPdf(students, effectiveProfile)
    showToast('Dokumen PDF Daftar Induk Siswa berhasil diunduh.')
  }

  async function handleExportGradesExcel() {
    const { exportGradesExcel } = await import('./utils/exportDocuments')
    exportGradesExcel(grades, formativeGrades, effectiveProfile)
    showToast('File Excel Rekap Penilaian (.xlsx) berhasil diunduh.')
  }

  if (!authReady || (user && (!profileReady || !bootstrapReady))) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-[var(--color-canvas)] px-6 text-[var(--color-ink)]">
        <div className="w-full max-w-md space-y-4">
          <div className="flex items-center gap-3">
            <Skeleton className="h-9 w-9 rounded-lg" />
            <div className="space-y-1.5">
              <Skeleton className="h-3.5 w-32" />
              <Skeleton className="h-2.5 w-44" />
            </div>
          </div>
          <Skeleton className="h-28 w-full rounded-2xl" />
          <div className="grid grid-cols-3 gap-3">
            <Skeleton className="h-16 rounded-xl" />
            <Skeleton className="h-16 rounded-xl" />
            <Skeleton className="h-16 rounded-xl" />
          </div>
        </div>
      </div>
    )
  }

  if (!isFirebaseConfigured) {
    return <SetupGuideScreen />
  }

  if (!user) {
    if (publicGuideOpen) {
      return (
        <Suspense fallback={<ModuleLoadingFallback />}>
          <PanduanModule standalone onBack={() => setPublicGuideOpen(false)} />
        </Suspense>
      )
    }
    return <AuthView onOpenGuide={() => setPublicGuideOpen(true)} />
  }

  if (!isApproved) {
    return (
      <PendingApprovalScreen
        email={user.email ?? ''}
        displayName={user.displayName ?? ''}
        profile={profile}
        profileExists={profileExists}
        bootstrap={bootstrap}
        bootstrapReady={bootstrapReady}
        bootstrapFailed={bootstrapFailed}
        onClaimSuperAdmin={handleClaimSuperAdmin}
        onSubmitProfile={handleSubmitPendingProfile}
        onSignOut={handleSignOut}
      />
    )
  }

  function selectModule(mod: MuriaModule) {
    setActiveModule(mod)
    setMobileNavOpen(false)
  }

  function renderSidebar(collapsed: boolean) {
    return (
      <div className="flex h-full flex-col bg-sidebar text-sidebar-foreground">
        <div
          className={`flex h-14 items-center border-b border-sidebar-border ${
            collapsed ? 'justify-center px-2' : 'justify-between px-4'
          }`}
        >
          {collapsed ? (
            <button
              type="button"
              onClick={() => selectModule('beranda')}
              aria-label="Beranda EduMuria"
              className="rounded-lg p-1 transition hover:bg-sidebar-accent"
            >
              <img src="/favicon.svg" alt="EduMuria" className="h-7 w-7 rounded-md" />
            </button>
          ) : (
            <button type="button" onClick={() => selectModule('beranda')} className="text-left">
              <MuriaLogo size="sm" subtitle="Portal Pendidikan" />
            </button>
          )}

          <Button
            variant="ghost"
            size="icon"
            onClick={() => setMobileNavOpen(false)}
            aria-label="Tutup navigasi"
            className="lg:hidden"
          >
            <Icon name="close" size={16} />
          </Button>
        </div>

        <nav
          aria-label="Navigasi Portal EduMuria"
          className="flex-1 space-y-5 overflow-y-auto px-2.5 py-4"
        >
          {NAV_GROUPS.map((group) => {
            const visibleItems = group.items.filter(
              (item) => !item.adminOnly || isSuperAdmin,
            )
            if (visibleItems.length === 0) return null
            return (
              <div key={group.heading}>
                {!collapsed && (
                  <p className="mb-1.5 px-2.5 text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
                    {group.heading}
                  </p>
                )}
                <div className="space-y-0.5">
                  {visibleItems.map((item) => {
                    const active = activeModule === item.id
                    return (
                      <button
                        key={item.id}
                        id={`nav-${item.id}`}
                        type="button"
                        title={collapsed ? item.label : undefined}
                        onClick={() => selectModule(item.id)}
                        className={`relative flex min-h-[40px] w-full items-center rounded-lg py-2 text-xs font-medium transition-colors ${
                          collapsed ? 'justify-center px-2' : 'justify-between px-2.5'
                        } ${
                          active
                            ? 'text-sidebar-primary-foreground'
                            : 'text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground'
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId={collapsed ? 'sidebar-pill-collapsed' : 'sidebar-pill'}
                            transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                            className="absolute inset-0 -z-0 rounded-lg bg-sidebar-primary"
                          />
                        )}
                        <span className="relative z-10 flex items-center gap-2.5">
                          <Icon name={item.icon} size={15} />
                          {!collapsed && <span>{item.label}</span>}
                        </span>
                        {!collapsed && item.id === 'superadmin' && pendingUsersCount > 0 && (
                          <span
                            className={`font-mono-num relative z-10 rounded px-1.5 py-0.5 text-[10px] font-bold ${
                              active
                                ? 'bg-[var(--color-brand-ink)] text-[var(--color-brand)]'
                                : 'bg-[var(--color-brand)] text-[var(--color-brand-ink)]'
                            }`}
                          >
                            {pendingUsersCount}
                          </span>
                        )}
                      </button>
                    )
                  })}
                </div>
              </div>
            )
          })}
        </nav>

        <div className="border-t border-sidebar-border p-2.5">
          {!collapsed && (
            <div className="mb-2 rounded-lg border border-sidebar-border bg-background px-3 py-2">
              <p className="truncate text-xs font-semibold text-sidebar-foreground">
                {effectiveProfile.nama}
              </p>
              <p className="truncate text-[11px] text-muted-foreground">
                {effectiveProfile.role}
                {effectiveProfile.namaSekolah ? ` · ${effectiveProfile.namaSekolah}` : ''}
              </p>
            </div>
          )}
          <button
            type="button"
            onClick={() => setSidebarCollapsed((prev) => !prev)}
            className="hidden w-full items-center justify-center gap-1.5 rounded-lg border border-sidebar-border py-1.5 text-[11px] font-medium text-muted-foreground transition hover:bg-sidebar-accent hover:text-sidebar-accent-foreground lg:flex"
            aria-label={collapsed ? 'Perluas bilah samping' : 'Ciutkan bilah samping'}
          >
            <Icon name={collapsed ? 'arrowRight' : 'arrowLeft'} size={13} />
            {!collapsed && <span>Ciutkan Menu</span>}
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="flex min-h-[100dvh] bg-background text-foreground">
      <a href="#main-content" className="skip-link">
        Lewati ke konten utama
      </a>

      <aside
        className={`no-print hidden shrink-0 border-r border-sidebar-border bg-sidebar transition-[width] duration-200 lg:sticky lg:top-0 lg:block lg:h-screen ${
          sidebarCollapsed ? 'w-[68px]' : 'w-64'
        }`}
      >
        {renderSidebar(sidebarCollapsed)}
      </aside>

      <AnimatePresence>
        {mobileNavOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="no-print fixed inset-0 z-50 flex bg-black/50 backdrop-blur-xs lg:hidden"
            onClick={(e) => {
              if (e.target === e.currentTarget) setMobileNavOpen(false)
            }}
          >
            <motion.div
              initial={{ x: -260 }}
              animate={{ x: 0 }}
              exit={{ x: -260 }}
              transition={{ type: 'spring', stiffness: 360, damping: 34 }}
              className="h-full w-72 max-w-[85vw] border-r border-sidebar-border bg-sidebar shadow-2xl"
            >
              {renderSidebar(false)}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="flex min-w-0 flex-1 flex-col">
        {previewedProfile && (
          <div className="no-print flex items-center justify-between gap-2 bg-primary px-4 py-2 text-xs text-primary-foreground">
            <span className="truncate font-medium">
              Mode Pratinjau Peran: <strong>{previewedProfile.nama}</strong> ({previewedProfile.role}
              {previewedProfile.namaSekolah ? ` · ${previewedProfile.namaSekolah}` : ''})
            </span>
            <button
              type="button"
              onClick={() => setPreviewUserUid(null)}
              className="shrink-0 rounded-md border border-current px-2.5 py-0.5 text-[11px] font-semibold"
            >
              Kembali ke Super Admin
            </button>
          </div>
        )}

        <header className="no-print sticky top-0 z-30 flex h-14 items-center justify-between gap-2 border-b bg-background/90 px-3 backdrop-blur-md sm:px-6">
          <div className="flex min-w-0 items-center gap-2">
            <Button
              variant="outline"
              size="icon"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Buka menu navigasi"
              className="h-10 w-10 shrink-0 lg:hidden"
            >
              <Icon name="menu" size={17} />
            </Button>
            <div className="flex min-w-0 items-center gap-1.5 text-xs">
              <span className="hidden font-semibold text-muted-foreground sm:inline">
                EduMuria
              </span>
              <span className="hidden text-muted-foreground sm:inline">/</span>
              <span className="truncate font-semibold text-foreground">
                {MODULE_TITLES[activeModule]}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            {isSuperAdmin && !previewedProfile && distinctSchoolsInData.length > 0 && (
              <select
                aria-label="Filter sekolah aktif"
                value={superAdminSchoolFilter}
                onChange={(e) => setSuperAdminSchoolFilter(e.target.value)}
                className="max-w-[155px] truncate rounded-md border border-input bg-background px-2 py-1.5 text-xs font-medium outline-none sm:max-w-[210px]"
              >
                <option value="ALL">Semua Sekolah ({distinctSchoolsInData.length})</option>
                {distinctSchoolsInData.map((s) => (
                  <option key={s.npsn} value={s.npsn}>
                    {s.nama} ({s.npsn})
                  </option>
                ))}
              </select>
            )}

            {!isSuperAdmin && !previewedProfile && ownProfile.role === 'Pengawas' && pengawasSchools.length > 0 && (
              <select
                aria-label="Filter sekolah binaan"
                value={pengawasSchoolFilter}
                onChange={(e) => setPengawasSchoolFilter(e.target.value)}
                className="max-w-[155px] truncate rounded-md border border-input bg-background px-2 py-1.5 text-xs font-medium outline-none sm:max-w-[210px]"
              >
                <option value="ALL">Semua Binaan ({pengawasSchools.length})</option>
                {pengawasSchools.map((s) => (
                  <option key={s.npsn} value={s.npsn}>
                    {s.nama} ({s.npsn})
                  </option>
                ))}
              </select>
            )}

            <button
              id="command-palette-trigger"
              type="button"
              onClick={() => setCommandOpen(true)}
              aria-label="Cari cepat"
              className="flex h-10 items-center gap-2 rounded-md border border-input bg-background px-2.5 text-xs text-muted-foreground transition hover:border-ring hover:text-foreground sm:h-9"
            >
              <Icon name="search" size={14} />
              <span className="hidden md:inline">Cari cepat...</span>
              <kbd className="font-mono-num hidden rounded border bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground sm:inline">
                ⌘K
              </kbd>
            </button>
            <Button
              variant="outline"
              size="icon"
              onClick={handleToggleTheme}
              aria-label="Ganti tema terang atau gelap"
              className="h-10 w-10 sm:h-9 sm:w-9"
            >
              <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={15} />
            </Button>
            <Button
              id="signout-btn"
              variant="outline"
              size="sm"
              onClick={() => void handleSignOut()}
              className="h-10 sm:h-9"
            >
              <Icon name="logout" size={14} />
              <span className="hidden sm:inline">Keluar</span>
            </Button>
          </div>
        </header>

        <main
          id="main-content"
          className="mx-auto w-full max-w-7xl flex-1 px-4 py-5 pb-mobile-nav sm:px-6 sm:py-7 lg:pb-8"
        >
          <AnimatePresence mode="wait">
            <PageTransition key={activeModule}>
              {activeModule === 'beranda' && (
                <PortalHub
                  profile={effectiveProfile}
                  isSuperAdmin={isSuperAdmin && !previewedProfile}
                  students={students}
                  grades={grades}
                  formativeGrades={formativeGrades}
                  counts={(() => {
                    const useGlobal =
                      isSuperAdmin &&
                      !previewedProfile &&
                      superAdminSchoolFilter === 'ALL' &&
                      visibleGlobalLegacySummary !== null
                    if (useGlobal && visibleGlobalLegacySummary) {
                      const t = visibleGlobalLegacySummary.totals
                      return {
                        students: Math.max(students.length, t.students),
                        activeStudents: Math.max(
                          students.filter((s) => s.status === 'Aktif').length,
                          t.students,
                        ),
                        journals: Math.max(journals.length, t.journals),
                        bookEntries: Math.max(bookEntries.length, t.bookEntries),
                        rpm: rpmModules.length + t.rpm,
                        questions: questions.length + t.soal,
                        grades: Math.max(grades.length, t.grades),
                        formativeGrades: Math.max(formativeGrades.length, t.formativeGrades),
                        announcements: announcements.length,
                        pendingUsers: pendingUsersCount,
                      }
                    }
                    return {
                      students: students.length,
                      activeStudents: students.filter((s) => s.status === 'Aktif').length,
                      journals: journals.length,
                      bookEntries: bookEntries.length,
                      rpm: rpmModules.length + (schoolLegacyCore?.moduleCounts.rpm ?? 0),
                      questions: questions.length + (schoolLegacyCore?.moduleCounts.soal ?? 0),
                      grades: grades.length,
                      formativeGrades: formativeGrades.length,
                      announcements: announcements.length,
                      pendingUsers: pendingUsersCount,
                    }
                  })()}
                  quote={latestQuote}
                  onSelectModule={selectModule}
                  onOpenCommandPalette={() => setCommandOpen(true)}
                  onExportStudentsExcel={handleExportStudentsExcel}
                  onExportStudentsPdf={handleExportStudentsPdf}
                  onExportGradesExcel={handleExportGradesExcel}
                />
              )}

              <Suspense fallback={<ModuleLoadingFallback />}>
              {activeModule === 'arsip-sekolah' && (
                <ArsipSekolahModule
                  profile={effectiveProfile}
                  activeNpsn={activeSchoolNpsn}
                  isSuperAdmin={isSuperAdmin && !previewedProfile}
                  globalSummary={visibleGlobalLegacySummary}
                />
              )}

              {activeModule === 'administrasi' && (
                <AdministrasiModule
                  profile={effectiveProfile}
                  students={students}
                  schedules={schedules}
                  attendance={attendance}
                  journals={journals}
                  bookEntries={bookEntries}
                  loadingStudents={loadingStudents}
                  onAddStudent={() => {
                    setEditingStudent(null)
                    setFormOpen(true)
                  }}
                  onEditStudent={(student) => {
                    setEditingStudent(student)
                    setFormOpen(true)
                  }}
                  onDeleteStudent={setDeletingTarget}
                  onImportStudents={handleImportStudents}
                  onCreateSchedule={handleCreateSchedule}
                  onDeleteSchedule={handleDeleteSchedule}
                  onSaveAttendance={handleSaveAttendance}
                  onCreateJournal={handleCreateJournal}
                  onDeleteJournal={handleDeleteJournal}
                  onCreateBookEntry={handleCreateBookEntry}
                  onDeleteBookEntry={handleDeleteBookEntry}
                  onPromoteStudent={handlePromoteStudent}
                  onNotify={showToast}
                />
              )}

              {activeModule === 'absensi-kios' && (
                <AbsensiKiosModule
                  profile={effectiveProfile}
                  students={students}
                  attendance={attendance}
                  faceProfiles={faceProfiles}
                  onRecordKioskAttendance={handleRecordKioskAttendance}
                  onSaveFaceProfile={saveStudentFaceProfile}
                  onDeleteFaceProfile={deleteStudentFaceProfile}
                  onNotify={showToast}
                />
              )}

              {activeModule === 'kartu-siswa' && (
                <KartuSiswaModule
                  profile={effectiveProfile}
                  students={students}
                  onUpdateStudentPhoto={updateStudentPhoto}
                  onSaveSchoolLogo={async (logoUrl) => {
                    await handleSaveProfile({ ...ownProfile, schoolLogoUrl: logoUrl })
                  }}
                  onNotify={showToast}
                />
              )}

              {activeModule === 'scanner-ljk' && (
                <ScannerLjkModule
                  profile={effectiveProfile}
                  students={students}
                  templates={ljkTemplates}
                  onCreateTemplate={async (input) => {
                    await createLjkTemplate(
                      { ...input, npsn: input.npsn || activeSchoolNpsn },
                      user?.uid,
                    )
                  }}
                  onDeleteTemplate={deleteLjkTemplate}
                  onSaveFormative={handleSaveFormative}
                  onNotify={showToast}
                />
              )}

              {activeModule === 'kurikulum' && (
                <KurikulumModule
                  onSendToRpm={(item: KurikulumItem) => {
                    const tpText = (item.Data_Tujuan?.tujuan_pembelajaran ?? [])
                      .map((tp, i) => `${i + 1}. ${tp}`)
                      .join('\n')
                    const jp = item.Data_ATP?.alokasi_jp
                    setRpmDraftSeed({
                      key: Date.now(),
                      draft: {
                        judul: item['Materi Pokok'],
                        mapel: item['Mata Pelajaran'],
                        fase: `Fase ${item.Fase}`,
                        kelas: String(item.Kelas),
                        alokasiWaktu: jp ? `${jp} JP (35 menit/JP)` : '2 x 35 menit',
                        capaianPembelajaran: item['Capaian Pembelajaran'] ?? '',
                        tujuanPembelajaran: tpText,
                      },
                    })
                    selectModule('rpm')
                    showToast(`CP & TP "${item['Materi Pokok']}" dimuat ke Generator RPM.`)
                  }}
                  onSendToBankSoal={(item: KurikulumItem) => {
                    setSoalSeed({
                      key: Date.now(),
                      seed: {
                        mapel: item['Mata Pelajaran'],
                        kelas: `Kelas ${item.Kelas}`,
                        topik: item['Materi Pokok'],
                      },
                    })
                    selectModule('bank-soal')
                    showToast(`Topik "${item['Materi Pokok']}" dimuat ke Bank Soal.`)
                  }}
                />
              )}

              {activeModule === 'kalender' && (
                <KalenderModule
                  profile={effectiveProfile}
                  customEvents={customKaldik}
                  onCreateEvent={handleCreateKaldikEvent}
                  onDeleteEvent={handleDeleteKaldikEvent}
                  onNotify={showToast}
                />
              )}

              {activeModule === 'rpm' && (
                <RpmModuleView
                  key={rpmDraftSeed?.key ?? 0}
                  profile={effectiveProfile}
                  activeNpsn={activeSchoolNpsn}
                  modules={rpmModules}
                  geminiApiKey={geminiKey}
                  geminiModel={ownProfile.geminiModel}
                  initialDraft={rpmDraftSeed?.draft ?? null}
                  onCreate={handleCreateRpm}
                  onDelete={handleDeleteRpm}
                  onNotify={showToast}
                />
              )}

              {activeModule === 'bank-soal' && (
                <BankSoalModule
                  key={soalSeed?.key ?? 0}
                  profile={effectiveProfile}
                  activeNpsn={activeSchoolNpsn}
                  questions={questions}
                  geminiApiKey={geminiKey}
                  geminiModel={ownProfile.geminiModel}
                  initialSeed={soalSeed?.seed ?? null}
                  onCreate={handleCreateQuestion}
                  onDelete={handleDeleteQuestion}
                  onNotify={showToast}
                />
              )}

              {activeModule === 'penilaian' && (
                <PenilaianModule
                  profile={effectiveProfile}
                  students={students}
                  grades={grades}
                  formativeGrades={formativeGrades}
                  onSaveGrade={handleSaveGrade}
                  onDeleteGrade={handleDeleteGrade}
                  onSaveFormative={handleSaveFormative}
                  onDeleteFormative={handleDeleteFormative}
                  onNotify={showToast}
                />
              )}

              {activeModule === 'pemberitahuan' && (
                <PemberitahuanModule
                  announcements={announcements}
                  senderName={effectiveProfile.nama}
                  onCreate={handleCreateAnnouncement}
                  onDelete={handleDeleteAnnouncement}
                />
              )}

              {activeModule === 'peta-fitur' && (
                <PetaFiturModule
                  isSuperAdmin={isSuperAdmin}
                  onSelectModule={selectModule}
                />
              )}

              {activeModule === 'superadmin' && isSuperAdmin && (
                <SuperAdminModule
                  currentUid={user.uid}
                  currentEmail={user.email ?? 'Super Admin'}
                  users={allUsers}
                  pushLogs={pushLogs}
                  changelogEntries={changelogEntries}
                  dummyCounts={dummyCounts}
                  previewUserUid={previewUserUid}
                  onSetPreviewUser={(uid) => {
                    setPreviewUserUid(uid)
                    if (uid) {
                      const target = allUsers.find((u) => u.uid === uid)
                      showToast(
                        `Menampilkan pratinjau peran ${target?.role ?? ''} (${target?.nama ?? ''}).`,
                      )
                    } else {
                      showToast('Kembali ke tampilan Super Admin.')
                    }
                  }}
                  onUpdateUser={handleUpdateUserApproval}
                  onUpdatePengawasBinaan={handleUpdatePengawasBinaan}
                  onDeleteUser={handleDeleteUser}
                  onCreateAnnouncement={handleCreateAnnouncement}
                  onCreatePushLog={createPushLog}
                  onCreateChangelog={createChangelogEntry}
                  onUpdateChangelogStatus={updateChangelogEntryStatus}
                  onNotify={showToast}
                />
              )}

              {activeModule === 'pengaturan' && (
                <PengaturanModule
                  key={`${ownProfile.uid}-${ownProfile.nama}-${ownProfile.npsn}-${ownProfile.geminiModel ?? ''}`}
                  geminiKey={geminiKey}
                  onGeminiKeyChange={(key) => {
                    if (auth?.currentUser?.uid === user.uid) {
                      setGeminiSession(key ? { uid: user.uid, key } : null)
                    }
                  }}
                  profile={ownProfile}
                  theme={theme}
                  onToggleTheme={handleToggleTheme}
                  onSaveProfile={handleSaveProfile}
                  onNotify={showToast}
                />
              )}

              {activeModule === 'panduan' && (
                <PanduanModule onBack={() => selectModule('beranda')} />
              )}
              </Suspense>
            </PageTransition>
          </AnimatePresence>
        </main>

        {/* Mobile Bottom Navigation Bar (5 thumb-friendly items, safe-area aware) */}
        <nav
          aria-label="Navigasi Cepat Mobile"
          className="no-print fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-[var(--color-line)] bg-[var(--color-surface)]/95 px-1 pt-1 backdrop-blur-md pb-safe lg:hidden"
        >
          {(
            [
              { id: 'beranda' as const, label: 'Beranda', icon: 'home' as IconName },
              { id: 'administrasi' as const, label: 'Kelas', icon: 'folder' as IconName },
              { id: 'absensi-kios' as const, label: 'Absensi', icon: 'face' as IconName },
              { id: 'scanner-ljk' as const, label: 'LJK', icon: 'ljk' as IconName },
            ] as const
          ).map((item) => {
            const active = activeModule === item.id
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => selectModule(item.id)}
                className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl text-[10px] font-semibold transition ${
                  active ? 'text-[var(--color-ink)]' : 'text-[var(--color-ink-subtle)]'
                }`}
              >
                <span
                  className={`flex h-7 w-11 items-center justify-center rounded-full transition ${
                    active ? 'bg-[var(--color-brand)] text-[var(--color-brand-ink)]' : ''
                  }`}
                >
                  <Icon name={item.icon} size={16} />
                </span>
                <span>{item.label}</span>
              </button>
            )
          })}

          <button
            type="button"
            onClick={() => setMobileNavOpen(true)}
            className="flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl text-[10px] font-semibold text-[var(--color-ink-subtle)] transition hover:text-[var(--color-ink)]"
          >
            <span className="flex h-7 w-11 items-center justify-center rounded-full">
              <Icon name="menu" size={16} />
            </span>
            <span>Menu</span>
          </button>
        </nav>
      </div>

      <CommandPalette
        open={commandOpen}
        onOpenChange={setCommandOpen}
        isSuperAdmin={isSuperAdmin}
        theme={theme}
        onSelectModule={selectModule}
        onAddStudent={() => {
          setEditingStudent(null)
          setFormOpen(true)
        }}
        onToggleTheme={handleToggleTheme}
        onExportStudentsExcel={handleExportStudentsExcel}
        onExportStudentsPdf={handleExportStudentsPdf}
        onExportGradesExcel={handleExportGradesExcel}
      />

      {formOpen && (
        <StudentFormModal
          key={editingStudent?.id ?? 'new'}
          open={formOpen}
          initialStudent={editingStudent}
          saving={savingStudent}
          onClose={() => {
            setFormOpen(false)
            setEditingStudent(null)
          }}
          onSubmit={handleSaveStudent}
        />
      )}

      <DeleteConfirmModal
        student={deletingTarget}
        deleting={deletingBusy}
        onCancel={() => setDeletingTarget(null)}
        onConfirm={handleConfirmDeleteStudent}
      />

      <Toaster
        position="bottom-right"
        theme={theme}
        toastOptions={{
          style: {
            background: 'var(--color-surface)',
            color: 'var(--color-ink)',
            border: '1px solid var(--color-line-strong)',
            borderRadius: '12px',
            fontSize: '12px',
          },
        }}
      />
    </div>
  )
}
