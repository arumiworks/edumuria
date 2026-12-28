import { useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import type {
  AdminBookKey,
  ClassBookEntry,
  ClassBookEntryInput,
  ClassSchedule,
  ClassScheduleInput,
} from '../../types/books'
import {
  ATTENDANCE_STATUSES,
  type AttendanceRecord,
  type AttendanceStatus,
  type TeachingJournal,
  type TeachingJournalInput,
  type UserProfile,
} from '../../types/muria'
import {
  STUDENT_STATUSES,
  type Student,
  type StudentInput,
  type StudentStatus,
} from '../../types/student'
import {
  exportAttendanceExcel,
  exportJournalsExcel,
  exportJournalsPdf,
  exportStudentsExcel,
  exportStudentsPdf,
  importStudentsFromExcel,
} from '../../utils/exportDocuments'
import { exportStudentsToCsv, formatIndonesianDate } from '../../utils/format'
import { StatusBadge } from '../StatusBadge'
import { Icon, type IconName } from '../ui/Icon'
import { StaggerGrid, StaggerItem } from '../ui/MotionPrimitives'
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  Select,
  Skeleton,
  Textarea,
} from '../ui/primitives'
import { ClassroomBooksPanel } from './ClassroomBooksPanel'

interface AdministrasiModuleProps {
  profile?: UserProfile
  students: Student[]
  schedules: ClassSchedule[]
  attendance: AttendanceRecord[]
  journals: TeachingJournal[]
  bookEntries: ClassBookEntry[]
  loadingStudents: boolean
  onAddStudent: () => void
  onEditStudent: (student: Student) => void
  onDeleteStudent: (student: Student) => void
  onImportStudents?: (rows: StudentInput[]) => Promise<void>
  onCreateSchedule: (input: ClassScheduleInput) => Promise<void>
  onDeleteSchedule: (id: string) => Promise<void>
  onSaveAttendance: (
    tanggal: string,
    kelas: string,
    entries: Record<string, AttendanceStatus>,
  ) => Promise<void>
  onCreateJournal: (input: TeachingJournalInput) => Promise<void>
  onDeleteJournal: (id: string) => Promise<void>
  onCreateBookEntry: (input: ClassBookEntryInput) => Promise<void>
  onDeleteBookEntry: (id: string) => Promise<void>
  onPromoteStudent: (
    studentId: string,
    nextKelas: string,
    nextStatus: StudentStatus,
    logEntry: ClassBookEntryInput,
  ) => Promise<void>
  onNotify?: (text: string, tone?: 'success' | 'error') => void
}

const BOOK_GROUPS: Array<{
  group: string
  items: Array<{ id: AdminBookKey; label: string; desc: string; icon: IconName }>
}> = [
  {
    group: 'Persiapan',
    items: [
      { id: 'siswa', label: 'Data Siswa', desc: 'Buku induk, impor & ekspor Excel/PDF', icon: 'users' },
      { id: 'jadwal', label: 'Jadwal Pelajaran', desc: 'Alokasi jam pelajaran mingguan kelas', icon: 'clock' },
    ],
  },
  {
    group: 'Harian',
    items: [
      { id: 'absensi', label: 'Absensi & Rekap', desc: 'Daftar hadir harian dan rekap persentase', icon: 'userCheck' },
      { id: 'jurnal', label: 'Jurnal Mengajar', desc: 'Catatan materi & kegiatan harian guru', icon: 'book' },
      { id: 'refleksi', label: 'Refleksi Pembelajaran', desc: 'Evaluasi capaian & perbaikan mengajar', icon: 'message' },
      { id: 'piket', label: 'Jadwal Piket', desc: 'Pembagian piket kebersihan harian siswa', icon: 'cleaning' },
      { id: 'keuangan', label: 'Keuangan & Tabungan', desc: 'Kas kelas dan tabungan peserta didik', icon: 'wallet' },
    ],
  },
  {
    group: 'Perkembangan',
    items: [
      { id: 'anekdot', label: 'Catatan Anekdot', desc: 'Observasi sikap & peristiwa bermakna', icon: 'note' },
      { id: 'bimbingan', label: 'Bimbingan & BK', desc: 'Konseling siswa dan tindak lanjut wali', icon: 'users' },
      { id: 'prestasi', label: 'Buku Prestasi', desc: 'Pencapaian akademik & non-akademik', icon: 'award' },
      { id: 'asesmen_awal', label: 'Asesmen Awal', desc: 'Pemetaan kesiapan & gaya belajar siswa', icon: 'check' },
      { id: 'mutasi', label: 'Mutasi Siswa', desc: 'Catatan siswa masuk dan keluar sekolah', icon: 'exchange' },
      { id: 'kenaikan', label: 'Kenaikan & Kelulusan', desc: 'Penetapan kenaikan kelas otomatis', icon: 'trending' },
    ],
  },
  {
    group: 'Buku Kelas',
    items: [
      { id: 'buku_tamu', label: 'Buku Tamu', desc: 'Kunjungan wali murid, komite, & pengawas', icon: 'file' },
      { id: 'humas', label: 'Buku Humas', desc: 'Komunikasi orang tua & kemitraan sekolah', icon: 'handshake' },
      { id: 'notulen', label: 'Notulen Rapat', desc: 'Ringkasan keputusan rapat kelas/dewan guru', icon: 'clipboard' },
      { id: 'inventaris', label: 'Inventaris Kelas', desc: 'Pendataan sarana, kondisi, & jumlah barang', icon: 'archive' },
    ],
  },
]

const HARI_LIST: ClassScheduleInput['hari'][] = [
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
]

export function AdministrasiModule({
  profile,
  students,
  schedules,
  attendance,
  journals,
  bookEntries,
  loadingStudents,
  onAddStudent,
  onEditStudent,
  onDeleteStudent,
  onImportStudents,
  onCreateSchedule,
  onDeleteSchedule,
  onSaveAttendance,
  onCreateJournal,
  onDeleteJournal,
  onCreateBookEntry,
  onDeleteBookEntry,
  onPromoteStudent,
  onNotify,
}: AdministrasiModuleProps) {
  const [activeBook, setActiveBook] = useState<AdminBookKey>('siswa')
  const [showBookGrid, setShowBookGrid] = useState(false)
  const excelInputRef = useRef<HTMLInputElement | null>(null)
  const [importingExcel, setImportingExcel] = useState(false)

  // Student filters
  const [searchQuery, setSearchQuery] = useState('')
  const [classFilter, setClassFilter] = useState('ALL')
  const [statusFilter, setStatusFilter] = useState<'ALL' | StudentStatus>('ALL')
  const [journalSearch, setJournalSearch] = useState('')
  const [journalClassFilter, setJournalClassFilter] = useState('ALL')
  const [journalVisibleCount, setJournalVisibleCount] = useState(50)
  const [scheduleClassFilter, setScheduleClassFilter] = useState('ALL')

  // Schedule form
  const [scheduleForm, setScheduleForm] = useState<ClassScheduleInput>({
    hari: 'Senin',
    jamKe: '1-2',
    waktu: '07:00 - 08:10',
    kelas: '',
    mapel: '',
    guru: '',
    ruang: '',
  })
  const [savingSchedule, setSavingSchedule] = useState(false)

  // Attendance state
  const [attMode, setAttMode] = useState<'harian' | 'rekap'>('harian')
  const [attDate, setAttDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [attClass, setAttClass] = useState('')
  const [draftEntries, setDraftEntries] = useState<Record<string, AttendanceStatus>>({})
  const [savingAtt, setSavingAtt] = useState(false)

  // Journal form
  const [journalForm, setJournalForm] = useState<TeachingJournalInput>(() => ({
    tanggal: new Date().toISOString().slice(0, 10),
    kelas: '',
    mapel: '',
    materi: '',
    kegiatan: '',
    catatan: '',
  }))
  const [savingJournal, setSavingJournal] = useState(false)

  const classOptions = useMemo(() => {
    const unique = new Set(students.map((s) => s.kelas).filter(Boolean))
    return Array.from(unique).sort((a, b) => a.localeCompare(b, 'id'))
  }, [students])

  const selectedAttClass = attClass || classOptions[0] || ''

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return students.filter((student) => {
      if (classFilter !== 'ALL' && student.kelas !== classFilter) return false
      if (statusFilter !== 'ALL' && student.status !== statusFilter) return false
      if (!q) return true
      return (
        student.nama.toLowerCase().includes(q) ||
        student.nis.toLowerCase().includes(q) ||
        student.kelas.toLowerCase().includes(q) ||
        student.namaWali.toLowerCase().includes(q)
      )
    })
  }, [students, searchQuery, classFilter, statusFilter])

  const filteredSchedules = useMemo(
    () =>
      scheduleClassFilter === 'ALL'
        ? schedules
        : schedules.filter((s) => s.kelas === scheduleClassFilter),
    [schedules, scheduleClassFilter],
  )

  const filteredJournals = useMemo(() => {
    const q = journalSearch.trim().toLowerCase()
    return journals.filter((item) => {
      if (journalClassFilter !== 'ALL' && item.kelas !== journalClassFilter) return false
      if (!q) return true
      return (
        item.materi.toLowerCase().includes(q) ||
        item.mapel.toLowerCase().includes(q) ||
        item.kelas.toLowerCase().includes(q) ||
        item.kegiatan.toLowerCase().includes(q)
      )
    })
  }, [journals, journalSearch, journalClassFilter])

  const attStudents = useMemo(
    () =>
      students.filter(
        (s) => s.status === 'Aktif' && (!selectedAttClass || s.kelas === selectedAttClass),
      ),
    [students, selectedAttClass],
  )

  const existingAttendance = useMemo(
    () =>
      attendance.find(
        (item) => item.tanggal === attDate && item.kelas === selectedAttClass,
      ),
    [attendance, attDate, selectedAttClass],
  )

  const attendanceRecap = useMemo(() => {
    const relevant = attendance.filter(
      (rec) => !selectedAttClass || rec.kelas === selectedAttClass,
    )
    return attStudents.map((s) => {
      let Hadir = 0
      let Sakit = 0
      let Izin = 0
      let Alpa = 0
      for (const rec of relevant) {
        const st = rec.entries[s.id]
        if (st === 'Hadir') Hadir++
        else if (st === 'Sakit') Sakit++
        else if (st === 'Izin') Izin++
        else if (st === 'Alpa') Alpa++
      }
      return { student: s, Hadir, Sakit, Izin, Alpa }
    })
  }, [attendance, attStudents, selectedAttClass])

  function getStudentStatus(studentId: string): AttendanceStatus {
    return draftEntries[studentId] ?? existingAttendance?.entries[studentId] ?? 'Hadir'
  }

  async function handleExcelFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file || !onImportStudents) return
    setImportingExcel(true)
    try {
      const parsed = await importStudentsFromExcel(file)
      await onImportStudents(parsed)
    } catch {
      onNotify?.('Gagal membaca file Excel. Pastikan format kolom NIS dan Nama tersedia.', 'error')
    } finally {
      setImportingExcel(false)
    }
  }

  async function handleSubmitSchedule(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!scheduleForm.mapel.trim()) return
    setSavingSchedule(true)
    try {
      await onCreateSchedule({
        ...scheduleForm,
        kelas: scheduleForm.kelas.trim() || selectedAttClass || 'Umum',
      })
      setScheduleForm((prev) => ({ ...prev, mapel: '', guru: '' }))
    } catch {
      // App sudah menampilkan galat. Formulir tetap terisi.
    } finally {
      setSavingSchedule(false)
    }
  }

  async function handleSubmitAttendance() {
    if (!selectedAttClass || attStudents.length === 0) return
    setSavingAtt(true)
    try {
      const payload: Record<string, AttendanceStatus> = {}
      for (const s of attStudents) {
        payload[s.id] = getStudentStatus(s.id)
      }
      await onSaveAttendance(attDate, selectedAttClass, payload)
      setDraftEntries({})
    } catch {
      // App sudah menampilkan galat. Draf presensi tetap ada.
    } finally {
      setSavingAtt(false)
    }
  }

  async function handleSubmitJournal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!journalForm.materi.trim()) return
    setSavingJournal(true)
    try {
      await onCreateJournal({
        ...journalForm,
        kelas: journalForm.kelas.trim() || selectedAttClass || 'Umum',
      })
      setJournalForm({
        tanggal: new Date().toISOString().slice(0, 10),
        kelas: journalForm.kelas,
        mapel: journalForm.mapel,
        materi: '',
        kegiatan: '',
        catatan: '',
      })
    } catch {
      // App sudah menampilkan galat. Formulir jurnal tetap terisi.
    } finally {
      setSavingJournal(false)
    }
  }

  function countForBook(key: AdminBookKey): number {
    if (key === 'siswa') return students.length
    if (key === 'jadwal') return schedules.length
    if (key === 'absensi') return attendance.length
    if (key === 'jurnal') return journals.length
    return bookEntries.filter((b) => b.bookType === key).length
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 border-b border-[var(--color-line)] pb-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--color-ink)]">
            Administrasi Kelas
          </h1>
          <p className="mt-1 text-sm text-[var(--color-ink-muted)]">
            17 buku administrasi lengkap meliputi Persiapan, Kegiatan Harian, Perkembangan
            Siswa, dan Buku Kelas dengan ekspor Excel serta PDF resmi.
          </p>
        </div>

        <Button
          variant={showBookGrid ? 'default' : 'outline'}
          size="sm"
          className="no-print"
          onClick={() => setShowBookGrid((prev) => !prev)}
        >
          <Icon name="layers" size={14} />
          {showBookGrid ? 'Tutup Katalog 17 Buku' : 'Katalog 17 Buku (3 Kolom)'}
        </Button>
      </div>

      {/* 3-Column Bento Catalog for all 17 Classroom Books */}
      {showBookGrid && (
        <StaggerGrid className="no-print grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {BOOK_GROUPS.flatMap((grp) =>
            grp.items.map((item) => {
              const active = activeBook === item.id
              const count = countForBook(item.id)
              return (
                <StaggerItem key={item.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveBook(item.id)
                      setShowBookGrid(false)
                    }}
                    className={`vercel-card flex h-full w-full flex-col justify-between rounded-2xl p-4 text-left ${
                      active ? 'border-[var(--color-ink)] ring-1 ring-[var(--color-ink)]' : ''
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--color-line)] bg-[var(--color-canvas)] text-[var(--color-ink)]">
                        <Icon name={item.icon} size={15} />
                      </div>
                      <span className="font-mono-num rounded-md border border-[var(--color-line)] bg-[var(--color-canvas)] px-2 py-0.5 text-[10px] font-semibold text-[var(--color-ink-muted)]">
                        {count} data
                      </span>
                    </div>
                    <div className="mt-3">
                      <p className="text-[10px] font-semibold tracking-wider text-[var(--color-ink-subtle)] uppercase">
                        {grp.group}
                      </p>
                      <p className="mt-0.5 text-sm font-bold text-[var(--color-ink)]">
                        {item.label}
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-[var(--color-ink-muted)]">
                        {item.desc}
                      </p>
                    </div>
                  </button>
                </StaggerItem>
              )
            }),
          )}
        </StaggerGrid>
      )}

      {/* Grouped 17-Book Navigation Bar */}
      <div className="no-print space-y-2 rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface)] p-3.5">
        {BOOK_GROUPS.map((grp) => (
          <div key={grp.group} className="flex flex-wrap items-center gap-1.5">
            <span className="w-24 shrink-0 text-[10px] font-semibold tracking-wider text-[var(--color-ink-subtle)] uppercase">
              {grp.group}
            </span>
            <div className="flex flex-1 flex-wrap gap-1.5">
              {grp.items.map((item) => {
                const active = activeBook === item.id
                const count = countForBook(item.id)
                return (
                  <button
                    key={item.id}
                    id={`admin-tab-${item.id}`}
                    type="button"
                    onClick={() => setActiveBook(item.id)}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                      active
                        ? 'border-[var(--color-ink)] bg-[var(--color-brand)] text-[var(--color-brand-ink)]'
                        : 'border-[var(--color-line)] bg-[var(--color-canvas)] text-[var(--color-ink-muted)] hover:border-[var(--color-ink)]/40 hover:text-[var(--color-ink)]'
                    }`}
                  >
                    <Icon name={item.icon} size={13} />
                    <span>{item.label}</span>
                    {count > 0 && (
                      <span className="font-mono-num text-[10px] opacity-75">{count}</span>
                    )}
                  </button>
                )
              })}
            </div>
          </div>
        ))}
      </div>

      {activeBook === 'siswa' && (
        <Card>
          <div className="flex flex-col gap-3 border-b border-[var(--color-line)] p-4 lg:flex-row lg:items-center">
            <div className="relative flex-1">
              <Icon
                name="search"
                size={15}
                className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-[var(--color-ink-subtle)]"
              />
              <Input
                id="search-student-input"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari berdasarkan nama, NIS, kelas, atau wali..."
                className="pl-9"
              />
            </div>

            <div className="no-print flex flex-wrap items-center gap-2">
              <Select
                id="filter-kelas-select"
                aria-label="Filter kelas"
                value={classFilter}
                onChange={(e) => setClassFilter(e.target.value)}
                className="w-auto"
              >
                <option value="ALL">Semua Kelas</option>
                {classOptions.map((kelas) => (
                  <option key={kelas} value={kelas}>
                    {kelas}
                  </option>
                ))}
              </Select>

              <Select
                id="filter-status-select"
                aria-label="Filter status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'ALL' | StudentStatus)}
                className="w-auto"
              >
                <option value="ALL">Semua Status</option>
                {STUDENT_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </Select>

              {onImportStudents && (
                <>
                  <input
                    ref={excelInputRef}
                    type="file"
                    accept=".xlsx,.xls,.csv"
                    onChange={(e) => void handleExcelFileChange(e)}
                    className="hidden"
                  />
                  <Button
                    variant="outline"
                    disabled={importingExcel}
                    onClick={() => excelInputRef.current?.click()}
                  >
                    <Icon name="file" size={14} />
                    {importingExcel ? 'Mengimpor...' : 'Impor Excel'}
                  </Button>
                </>
              )}

              <Button
                id="export-excel-btn"
                variant="outline"
                disabled={filteredStudents.length === 0}
                onClick={() => {
                  exportStudentsExcel(filteredStudents, profile)
                  onNotify?.('File Excel Data Siswa (.xlsx) berhasil diunduh.')
                }}
              >
                <Icon name="download" size={14} />
                Excel
              </Button>
              <Button
                id="export-pdf-btn"
                variant="outline"
                disabled={filteredStudents.length === 0}
                onClick={() => {
                  exportStudentsPdf(filteredStudents, profile)
                  onNotify?.('Dokumen PDF Daftar Induk Siswa berhasil diunduh.')
                }}
              >
                <Icon name="printer" size={14} />
                PDF
              </Button>
              <Button
                id="export-csv-btn"
                variant="outline"
                disabled={filteredStudents.length === 0}
                onClick={() => exportStudentsToCsv(filteredStudents)}
              >
                CSV
              </Button>
              <Button id="add-student-btn" onClick={onAddStudent}>
                <Icon name="plus" size={14} />
                Tambah Siswa
              </Button>
            </div>
          </div>

          {loadingStudents ? (
            <div className="space-y-3 p-5" aria-label="Memuat data siswa">
              {[0, 1, 2, 3].map((row) => (
                <div key={row} className="grid grid-cols-12 items-center gap-3">
                  <Skeleton className="col-span-2 h-4" />
                  <Skeleton className="col-span-3 h-4" />
                  <Skeleton className="col-span-2 h-4" />
                  <Skeleton className="col-span-3 h-4" />
                  <Skeleton className="col-span-2 h-4" />
                </div>
              ))}
            </div>
          ) : filteredStudents.length === 0 ? (
            <div className="px-4 py-14 text-center">
              <p className="text-sm font-semibold text-[var(--color-ink)]">
                {students.length === 0
                  ? 'Belum ada data siswa terdaftar'
                  : 'Tidak ada data siswa yang cocok'}
              </p>
              <p className="mt-1 text-xs text-[var(--color-ink-muted)]">
                Tambahkan siswa pertama melalui tombol Tambah Siswa atau Impor Excel.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--color-line)] bg-[var(--color-canvas)] font-semibold tracking-wide text-[var(--color-ink-subtle)] uppercase">
                    <th className="px-4 py-3">NIS</th>
                    <th className="px-4 py-3">Nama Siswa</th>
                    <th className="px-4 py-3">Kelas</th>
                    <th className="px-4 py-3">L/P</th>
                    <th className="px-4 py-3">Wali &amp; Kontak</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="no-print px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-line)]">
                  {filteredStudents.map((student) => (
                    <tr
                      key={student.id}
                      className="transition-colors hover:bg-[var(--color-canvas)]/60"
                    >
                      <td className="font-mono-num whitespace-nowrap px-4 py-3 text-[var(--color-ink-muted)]">
                        {student.nis}
                      </td>
                      <td className="px-4 py-3">
                        <div className="text-sm font-semibold text-[var(--color-ink)]">
                          {student.nama}
                        </div>
                        <div className="text-[11px] text-[var(--color-ink-subtle)]">
                          Lahir: {formatIndonesianDate(student.tanggalLahir)}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-medium">
                        {student.kelas}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-[var(--color-ink-muted)]">
                        {student.jenisKelamin}
                      </td>
                      <td className="px-4 py-3">
                        <div>{student.namaWali || '—'}</div>
                        <div className="font-mono-num text-[11px] text-[var(--color-ink-subtle)]">
                          {student.telepon || '—'}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <StatusBadge status={student.status} />
                      </td>
                      <td className="no-print whitespace-nowrap px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => onEditStudent(student)}
                            aria-label={`Edit ${student.nama}`}
                          >
                            <Icon name="edit" size={14} />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => onDeleteStudent(student)}
                            aria-label={`Hapus ${student.nama}`}
                          >
                            <Icon name="trash" size={14} />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {activeBook === 'jadwal' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <Card className="no-print lg:col-span-4">
            <CardHeader>
              <CardTitle>Tambah Jadwal Pelajaran</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmitSchedule} className="space-y-3">
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">
                      Hari
                    </label>
                    <Select
                      value={scheduleForm.hari}
                      onChange={(e) =>
                        setScheduleForm({
                          ...scheduleForm,
                          hari: e.target.value as ClassScheduleInput['hari'],
                        })
                      }
                    >
                      {HARI_LIST.map((h) => (
                        <option key={h} value={h}>
                          {h}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">
                      Jam Ke
                    </label>
                    <Input
                      type="text"
                      value={scheduleForm.jamKe}
                      onChange={(e) =>
                        setScheduleForm({ ...scheduleForm, jamKe: e.target.value })
                      }
                      placeholder="1-2"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">
                      Waktu
                    </label>
                    <Input
                      type="text"
                      value={scheduleForm.waktu}
                      onChange={(e) =>
                        setScheduleForm({ ...scheduleForm, waktu: e.target.value })
                      }
                      placeholder="07:00 - 08:10"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">
                      Kelas
                    </label>
                    <Input
                      type="text"
                      value={scheduleForm.kelas}
                      onChange={(e) =>
                        setScheduleForm({ ...scheduleForm, kelas: e.target.value })
                      }
                      placeholder="Kelas 4"
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">
                    Mata Pelajaran *
                  </label>
                  <Input
                    type="text"
                    required
                    value={scheduleForm.mapel}
                    onChange={(e) =>
                      setScheduleForm({ ...scheduleForm, mapel: e.target.value })
                    }
                    placeholder="Contoh: Matematika"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">
                      Guru Pengampu
                    </label>
                    <Input
                      type="text"
                      value={scheduleForm.guru}
                      onChange={(e) =>
                        setScheduleForm({ ...scheduleForm, guru: e.target.value })
                      }
                      placeholder="Nama guru"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">
                      Ruang
                    </label>
                    <Input
                      type="text"
                      value={scheduleForm.ruang}
                      onChange={(e) =>
                        setScheduleForm({ ...scheduleForm, ruang: e.target.value })
                      }
                      placeholder="R. Kelas 4"
                    />
                  </div>
                </div>
                <Button type="submit" disabled={savingSchedule} className="w-full">
                  <Icon name="plus" size={14} />
                  {savingSchedule ? 'Menyimpan...' : 'Simpan Jadwal'}
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card className="lg:col-span-8">
            <CardHeader className="flex-row flex-wrap items-center justify-between gap-2">
              <CardTitle>Jadwal Pelajaran Mingguan ({filteredSchedules.length})</CardTitle>
              <div className="no-print flex items-center gap-2">
                {classOptions.length > 0 && (
                  <Select
                    aria-label="Filter kelas jadwal"
                    value={scheduleClassFilter}
                    onChange={(e) => setScheduleClassFilter(e.target.value)}
                    className="h-8 w-auto text-xs"
                  >
                    <option value="ALL">Semua Kelas</option>
                    {classOptions.map((k) => (
                      <option key={k} value={k}>
                        {k}
                      </option>
                    ))}
                  </Select>
                )}
                <Button variant="outline" size="sm" onClick={() => window.print()}>
                  <Icon name="printer" size={13} />
                  Cetak
                </Button>
              </div>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {HARI_LIST.map((hari) => {
                const items = filteredSchedules.filter((s) => s.hari === hari)
                return (
                  <div
                    key={hari}
                    className="rounded-lg border border-[var(--color-line)] bg-[var(--color-canvas)] p-3"
                  >
                    <p className="mb-2 text-xs font-bold tracking-wide text-[var(--color-ink)] uppercase">
                      {hari}
                    </p>
                    {items.length === 0 ? (
                      <p className="text-[11px] text-[var(--color-ink-subtle)]">
                        Belum ada jadwal.
                      </p>
                    ) : (
                      <ul className="space-y-1.5">
                        {items.map((item) => (
                          <li
                            key={item.id}
                            className="flex items-start justify-between gap-2 rounded-md border border-[var(--color-line)] bg-[var(--color-surface)] px-2.5 py-2 text-xs"
                          >
                            <div>
                              <p className="font-mono-num text-[10px] text-[var(--color-ink-subtle)]">
                                Jam {item.jamKe} · {item.waktu} · {item.kelas}
                              </p>
                              <p className="font-semibold text-[var(--color-ink)]">
                                {item.mapel}
                              </p>
                              {(item.guru || item.ruang) && (
                                <p className="text-[11px] text-[var(--color-ink-muted)]">
                                  {[item.guru, item.ruang].filter(Boolean).join(' · ')}
                                </p>
                              )}
                            </div>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="no-print h-6 w-6"
                              onClick={() => void onDeleteSchedule(item.id)}
                              aria-label="Hapus jadwal"
                            >
                              <Icon name="trash" size={12} />
                            </Button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )
              })}
            </CardContent>
          </Card>
        </div>
      )}

      {activeBook === 'absensi' && (
        <Card>
          <CardHeader className="gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex flex-wrap items-end gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">
                  Tampilan
                </label>
                <div className="inline-flex rounded-lg border border-[var(--color-line)] bg-[var(--color-canvas)] p-0.5">
                  <button
                    type="button"
                    onClick={() => setAttMode('harian')}
                    className={`rounded-md px-3 py-1 text-xs font-semibold ${
                      attMode === 'harian'
                        ? 'bg-[var(--color-brand)] text-[var(--color-brand-ink)]'
                        : 'text-[var(--color-ink-muted)]'
                    }`}
                  >
                    Daftar Hadir
                  </button>
                  <button
                    type="button"
                    onClick={() => setAttMode('rekap')}
                    className={`rounded-md px-3 py-1 text-xs font-semibold ${
                      attMode === 'rekap'
                        ? 'bg-[var(--color-brand)] text-[var(--color-brand-ink)]'
                        : 'text-[var(--color-ink-muted)]'
                    }`}
                  >
                    Rekap Presensi
                  </button>
                </div>
              </div>

              {attMode === 'harian' && (
                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">
                    Tanggal
                  </label>
                  <Input
                    type="date"
                    value={attDate}
                    onChange={(e) => {
                      setAttDate(e.target.value)
                      setDraftEntries({})
                    }}
                  />
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">
                  Kelas
                </label>
                <Select
                  value={selectedAttClass}
                  onChange={(e) => {
                    setAttClass(e.target.value)
                    setDraftEntries({})
                  }}
                >
                  {classOptions.length === 0 && <option value="">Belum ada kelas</option>}
                  {classOptions.map((kelas) => (
                    <option key={kelas} value={kelas}>
                      {kelas}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            {attMode === 'harian' ? (
              <Button
                id="save-attendance-btn"
                disabled={savingAtt || attStudents.length === 0}
                onClick={handleSubmitAttendance}
              >
                <Icon name="check" size={14} />
                {savingAtt ? 'Menyimpan...' : 'Simpan Daftar Hadir'}
              </Button>
            ) : (
              <div className="no-print flex items-center gap-2">
                <Button
                  variant="outline"
                  disabled={attendance.length === 0}
                  onClick={() => {
                    exportAttendanceExcel(attendance, students, profile)
                    onNotify?.('File Excel Rekap Presensi (.xlsx) berhasil diunduh.')
                  }}
                >
                  <Icon name="download" size={14} />
                  Excel
                </Button>
                <Button variant="outline" onClick={() => window.print()}>
                  <Icon name="printer" size={14} />
                  Cetak Rekap
                </Button>
              </div>
            )}
          </CardHeader>

          <CardContent>
            {attStudents.length === 0 ? (
              <p className="py-10 text-center text-xs text-[var(--color-ink-muted)]">
                Tambahkan siswa berstatus Aktif di tab Siswa terlebih dahulu.
              </p>
            ) : attMode === 'harian' ? (
              <ul className="divide-y divide-[var(--color-line)]">
                {attStudents.map((student) => {
                  const current = getStudentStatus(student.id)
                  return (
                    <li
                      key={student.id}
                      className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div>
                        <p className="text-sm font-semibold text-[var(--color-ink)]">
                          {student.nama}
                        </p>
                        <p className="font-mono-num text-[11px] text-[var(--color-ink-subtle)]">
                          NIS {student.nis} · {student.kelas}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {ATTENDANCE_STATUSES.map((status) => (
                          <button
                            key={status}
                            type="button"
                            onClick={() =>
                              setDraftEntries((prev) => ({ ...prev, [student.id]: status }))
                            }
                            className={`rounded-md border px-3 py-1 text-xs font-semibold transition ${
                              current === status
                                ? 'border-[var(--color-ink)] bg-[var(--color-brand)] text-[var(--color-brand-ink)]'
                                : 'border-[var(--color-line)] text-[var(--color-ink-muted)] hover:bg-[var(--color-surface-muted)]'
                            }`}
                          >
                            {status}
                          </button>
                        ))}
                      </div>
                    </li>
                  )
                })}
              </ul>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[var(--color-line)] bg-[var(--color-canvas)] font-semibold text-[var(--color-ink-subtle)] uppercase">
                      <th className="px-3 py-2.5">Siswa</th>
                      <th className="px-3 py-2.5 text-center">Hadir</th>
                      <th className="px-3 py-2.5 text-center">Sakit</th>
                      <th className="px-3 py-2.5 text-center">Izin</th>
                      <th className="px-3 py-2.5 text-center">Alpa</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--color-line)]">
                    {attendanceRecap.map((row) => (
                      <tr key={row.student.id}>
                        <td className="px-3 py-2.5">
                          <div className="font-semibold text-[var(--color-ink)]">
                            {row.student.nama}
                          </div>
                          <div className="font-mono-num text-[11px] text-[var(--color-ink-subtle)]">
                            {row.student.nis}
                          </div>
                        </td>
                        <td className="font-mono-num px-3 py-2.5 text-center font-semibold">
                          {row.Hadir}
                        </td>
                        <td className="font-mono-num px-3 py-2.5 text-center">{row.Sakit}</td>
                        <td className="font-mono-num px-3 py-2.5 text-center">{row.Izin}</td>
                        <td className="font-mono-num px-3 py-2.5 text-center">{row.Alpa}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {activeBook === 'jurnal' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <Card className="no-print lg:col-span-5">
            <CardHeader>
              <CardTitle>Catat Jurnal Mengajar</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmitJournal} className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">
                      Tanggal
                    </label>
                    <Input
                      type="date"
                      required
                      value={journalForm.tanggal}
                      onChange={(e) =>
                        setJournalForm({ ...journalForm, tanggal: e.target.value })
                      }
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">
                      Kelas
                    </label>
                    <Input
                      type="text"
                      required
                      value={journalForm.kelas}
                      onChange={(e) =>
                        setJournalForm({ ...journalForm, kelas: e.target.value })
                      }
                      placeholder="Contoh: Kelas 4"
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">
                    Mata Pelajaran
                  </label>
                  <Input
                    type="text"
                    required
                    value={journalForm.mapel}
                    onChange={(e) =>
                      setJournalForm({ ...journalForm, mapel: e.target.value })
                    }
                    placeholder="Contoh: Matematika"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">
                    Materi Pokok *
                  </label>
                  <Input
                    type="text"
                    required
                    value={journalForm.materi}
                    onChange={(e) =>
                      setJournalForm({ ...journalForm, materi: e.target.value })
                    }
                    placeholder="Topik yang diajarkan"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">
                    Ringkasan Kegiatan &amp; Catatan
                  </label>
                  <Textarea
                    rows={3}
                    value={journalForm.kegiatan}
                    onChange={(e) =>
                      setJournalForm({ ...journalForm, kegiatan: e.target.value })
                    }
                    placeholder="Aktivitas belajar, kendala, atau tindak lanjut..."
                  />
                </div>
                <Button type="submit" disabled={savingJournal} className="w-full">
                  <Icon name="plus" size={14} />
                  {savingJournal ? 'Menyimpan...' : 'Simpan Jurnal Mengajar'}
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card className="lg:col-span-7">
            <CardHeader className="flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <CardTitle>Daftar Jurnal Mengajar ({filteredJournals.length})</CardTitle>
              <div className="no-print flex flex-wrap items-center gap-1.5">
                <input
                  type="search"
                  value={journalSearch}
                  onChange={(e) => {
                    setJournalSearch(e.target.value)
                    setJournalVisibleCount(50)
                  }}
                  placeholder="Cari mapel/materi..."
                  className="h-8 rounded-lg border border-[var(--color-line)] bg-[var(--color-canvas)] px-2.5 text-xs outline-none focus:border-[var(--color-ink)]"
                />
                {classOptions.length > 0 && (
                  <Select
                    aria-label="Filter kelas jurnal"
                    value={journalClassFilter}
                    onChange={(e) => {
                      setJournalClassFilter(e.target.value)
                      setJournalVisibleCount(50)
                    }}
                    className="h-8 w-auto text-xs"
                  >
                    <option value="ALL">Semua Kelas</option>
                    {classOptions.map((k) => (
                      <option key={k} value={k}>
                        {k}
                      </option>
                    ))}
                  </Select>
                )}
                <Button
                  variant="outline"
                  size="sm"
                  disabled={filteredJournals.length === 0}
                  onClick={() => {
                    exportJournalsExcel(filteredJournals, profile)
                    onNotify?.('File Excel Jurnal Mengajar (.xlsx) berhasil diunduh.')
                  }}
                >
                  <Icon name="download" size={13} />
                  Excel
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={filteredJournals.length === 0}
                  onClick={() => {
                    exportJournalsPdf(filteredJournals, profile)
                    onNotify?.('Dokumen PDF Jurnal Mengajar berhasil diunduh.')
                  }}
                >
                  <Icon name="printer" size={13} />
                  PDF
                </Button>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              {filteredJournals.length === 0 ? (
                <p className="py-12 text-center text-xs text-[var(--color-ink-muted)]">
                  Belum ada catatan jurnal mengajar tersimpan.
                </p>
              ) : (
                <>
                <ul className="divide-y divide-[var(--color-line)]">
                  {filteredJournals.slice(0, journalVisibleCount).map((item) => (
                    <li key={item.id} className="flex items-start justify-between gap-3 px-4 py-3.5 text-xs">
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge variant="outline">{item.mapel}</Badge>
                          <span className="font-mono-num text-[11px] text-[var(--color-ink-subtle)]">
                            {formatIndonesianDate(item.tanggal)} · {item.kelas}
                          </span>
                        </div>
                        <p className="mt-1.5 text-sm font-semibold text-[var(--color-ink)]">
                          {item.materi}
                        </p>
                        {item.kegiatan && (
                          <p className="mt-1 whitespace-pre-line text-[var(--color-ink-muted)]">
                            {item.kegiatan}
                          </p>
                        )}
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="no-print shrink-0"
                        onClick={() => void onDeleteJournal(item.id)}
                        aria-label={`Hapus jurnal ${item.materi}`}
                      >
                        <Icon name="trash" size={14} />
                      </Button>
                    </li>
                  ))}
                </ul>
                {filteredJournals.length > journalVisibleCount && (
                  <div className="no-print border-t border-[var(--color-line)] p-3 text-center">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setJournalVisibleCount((prev) => prev + 60)}
                    >
                      Tampilkan lebih banyak ({journalVisibleCount} / {filteredJournals.length})
                    </Button>
                  </div>
                )}
                </>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {activeBook !== 'siswa' &&
        activeBook !== 'jadwal' &&
        activeBook !== 'absensi' &&
        activeBook !== 'jurnal' && (
          <ClassroomBooksPanel
            key={activeBook}
            profile={profile}
            bookType={activeBook}
            students={students}
            entries={bookEntries}
            onCreateEntry={onCreateBookEntry}
            onDeleteEntry={onDeleteBookEntry}
            onPromoteStudent={onPromoteStudent}
            onNotify={onNotify}
          />
        )}
    </div>
  )
}
