import { motion } from 'framer-motion'
import { useMemo, useState } from 'react'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { FormativeGradeRecord } from '../types/books'
import type {
  AnnouncementItem,
  GradeRecord,
  MuriaModule,
  UserProfile,
} from '../types/muria'
import type { Student } from '../types/student'
import { Icon, type IconName } from './ui/Icon'
import { NanoVisualStage, StaggerGrid, StaggerItem } from './ui/MotionPrimitives'
import { Button } from './ui/primitives'

interface PortalHubProps {
  profile: UserProfile
  isSuperAdmin: boolean
  students: Student[]
  grades: GradeRecord[]
  formativeGrades: FormativeGradeRecord[]
  counts: {
    students: number
    activeStudents: number
    journals: number
    bookEntries: number
    rpm: number
    questions: number
    grades: number
    formativeGrades: number
    announcements: number
    pendingUsers: number
  }
  quote: AnnouncementItem | null
  onSelectModule: (module: MuriaModule) => void
  onOpenCommandPalette: () => void
  onExportStudentsExcel: () => void
  onExportStudentsPdf: () => void
  onExportGradesExcel: () => void
}

const SERVICES: Array<{
  id: MuriaModule
  title: string
  category: string
  subtitle: string
  icon: IconName
}> = [
  {
    id: 'administrasi',
    title: 'Administrasi Kelas',
    category: '17 Buku Kelas',
    subtitle:
      'Siswa, Jadwal, Absensi, Jurnal, Refleksi, Piket, Keuangan, Anekdot, BK, Prestasi, Asesmen Awal, Mutasi, Kenaikan, Tamu, Humas, Notulen, Inventaris.',
    icon: 'folder',
  },
  {
    id: 'arsip-sekolah',
    title: 'Arsip & Supervisi Sekolah',
    category: 'Tata Kelola',
    subtitle:
      'Pengesahan dokumen digital, program & hasil supervisi, dokumen Kepala Sekolah, kokurikuler, dan rekam aktivitas guru.',
    icon: 'archive',
  },
  {
    id: 'absensi-kios',
    title: 'Absensi Kios QR & Wajah',
    category: 'Kios Kehadiran',
    subtitle: 'Mode kios pintu kelas di HP/tablet guru dengan pindai QR kartu & pengenalan wajah asli.',
    icon: 'face',
  },
  {
    id: 'kartu-siswa',
    title: 'Kartu Siswa QR (CR80)',
    category: 'Identitas',
    subtitle: 'Cetak kartu pelajar ukuran KTP depan-belakang lengkap foto, logo sekolah, & PDF A4.',
    icon: 'idCard',
  },
  {
    id: 'scanner-ljk',
    title: 'Scanner Lembar Jawab (LJK)',
    category: 'Koreksi Otomatis',
    subtitle: 'Foto LJK resmi EduMuria maupun LJK pabrikan terkalibrasi, nilai langsung masuk SANDI.',
    icon: 'ljk',
  },
  {
    id: 'kurikulum',
    title: 'Kurikulum CP / TP / ATP',
    category: 'Referensi',
    subtitle: '581 topik Kurikulum Merdeka SD, struktur alokasi JP, Prota & Promes.',
    icon: 'layers',
  },
  {
    id: 'kalender',
    title: 'Kalender Pendidikan',
    category: 'Referensi',
    subtitle: 'Kaldik 2026–2028, libur nasional SKB 3 Menteri, & agenda sekolah.',
    icon: 'calendar',
  },
  {
    id: 'rpm',
    title: 'Generator RPM',
    category: 'Perencanaan',
    subtitle: 'Susun Modul Ajar dari CP/TP atau Gemini gratis pribadi lengkap unduh PDF.',
    icon: 'sparkles',
  },
  {
    id: 'bank-soal',
    title: 'Bank Soal',
    category: 'Evaluasi',
    subtitle: 'Butir soal pilihan ganda & uraian lengkap kunci jawaban & lembar PDF.',
    icon: 'book',
  },
  {
    id: 'penilaian',
    title: 'Penilaian (SANDI)',
    category: 'Evaluasi',
    subtitle: 'Formatif TP1–TP8, Sumatif, Remedial, Konversi, Excel & e-Rapor PDF.',
    icon: 'clipboard',
  },
  {
    id: 'pemberitahuan',
    title: 'Pemberitahuan',
    category: 'Komunikasi',
    subtitle: 'Quote harian, pengumuman sekolah, dan pesan koordinasi tim.',
    icon: 'bell',
  },
  {
    id: 'peta-fitur',
    title: 'Peta Fitur EduMuria',
    category: 'Inventaris',
    subtitle: 'Pelacak lengkap seluruh fitur aktif EduMuria, status versi, dan pintasan cepat.',
    icon: 'checklist',
  },
  {
    id: 'pengaturan',
    title: 'Pengaturan',
    category: 'Akun & Sekolah',
    subtitle: 'Profil guru & NPSN sekolah, kunci Gemini gratis, notifikasi HP, dan tema.',
    icon: 'settings',
  },
  {
    id: 'panduan',
    title: 'Panduan Pengguna',
    category: 'Bantuan',
    subtitle: 'Dokumentasi langkah demi langkah seluruh modul EduMuria.',
    icon: 'file',
  },
]

export function PortalHub({
  profile,
  isSuperAdmin,
  students,
  grades,
  formativeGrades,
  counts,
  quote,
  onSelectModule,
  onOpenCommandPalette,
  onExportStudentsExcel,
  onExportStudentsPdf,
  onExportGradesExcel,
}: PortalHubProps) {
  const [chartView, setChartView] = useState<'kelas' | 'nilai'>('kelas')

  const kpis = [
    {
      label: 'Siswa Aktif',
      value: counts.activeStudents.toLocaleString('id-ID'),
      sub: `dari ${counts.students.toLocaleString('id-ID')} total peserta didik`,
      target: 'administrasi' as MuriaModule,
    },
    {
      label: 'Catatan Administrasi',
      value: (counts.journals + counts.bookEntries).toLocaleString('id-ID'),
      sub: `${counts.journals.toLocaleString('id-ID')} jurnal · ${counts.bookEntries.toLocaleString('id-ID')} buku kelas`,
      target: 'administrasi' as MuriaModule,
    },
    {
      label: 'Modul RPM & Soal',
      value: (counts.rpm + counts.questions).toLocaleString('id-ID'),
      sub: `${counts.rpm.toLocaleString('id-ID')} RPM · ${counts.questions.toLocaleString('id-ID')} bank soal`,
      target: 'rpm' as MuriaModule,
    },
    {
      label: isSuperAdmin ? 'Antrean Pendaftaran' : 'Rekap Penilaian',
      value: (
        isSuperAdmin ? counts.pendingUsers : counts.grades + counts.formativeGrades
      ).toLocaleString('id-ID'),
      sub: isSuperAdmin
        ? 'menunggu persetujuan'
        : `${counts.formativeGrades.toLocaleString('id-ID')} formatif · ${counts.grades.toLocaleString('id-ID')} sumatif`,
      target: (isSuperAdmin ? 'superadmin' : 'penilaian') as MuriaModule,
    },
  ]

  const classChartData = useMemo(() => {
    const map = new Map<string, { kelas: string; aktif: number; total: number }>()
    for (const s of students) {
      const key = s.kelas || 'Umum'
      const prev = map.get(key) ?? { kelas: key, aktif: 0, total: 0 }
      prev.total += 1
      if (s.status === 'Aktif') prev.aktif += 1
      map.set(key, prev)
    }
    const sorted = Array.from(map.values()).sort((a, b) =>
      a.kelas.localeCompare(b.kelas, 'id'),
    )
    if (sorted.length > 0) return sorted.slice(0, 8)
    return [
      { kelas: 'Kelas 1', aktif: 0, total: 0 },
      { kelas: 'Kelas 2', aktif: 0, total: 0 },
      { kelas: 'Kelas 3', aktif: 0, total: 0 },
      { kelas: 'Kelas 4', aktif: 0, total: 0 },
      { kelas: 'Kelas 5', aktif: 0, total: 0 },
      { kelas: 'Kelas 6', aktif: 0, total: 0 },
    ]
  }, [students])

  const gradeChartData = useMemo(() => {
    const map = new Map<string, { mapel: string; sum: number; count: number }>()
    for (const g of grades) {
      const key = g.mapel.slice(0, 12)
      const prev = map.get(key) ?? { mapel: key, sum: 0, count: 0 }
      prev.sum += g.nilaiAkhir
      prev.count += 1
      map.set(key, prev)
    }
    for (const f of formativeGrades) {
      const key = f.mapel.slice(0, 12)
      const prev = map.get(key) ?? { mapel: key, sum: 0, count: 0 }
      prev.sum += f.nilai
      prev.count += 1
      map.set(key, prev)
    }
    const rows = Array.from(map.values()).map((item) => ({
      mapel: item.mapel,
      rata: Math.round(item.sum / item.count),
    }))
    if (rows.length > 0) return rows.slice(0, 8)
    return [
      { mapel: 'Matematika', rata: 0 },
      { mapel: 'B. Indonesia', rata: 0 },
      { mapel: 'IPAS', rata: 0 },
      { mapel: 'PPKn', rata: 0 },
      { mapel: 'PJOK', rata: 0 },
    ]
  }, [grades, formativeGrades])

  return (
    <div className="space-y-6">
      {/* Vercel Monochrome Hero Banner + Nano Banana Artwork */}
      <NanoVisualStage
        src="/visuals/banner-muria.jpg"
        alt="Ilustrasi pegunungan Muria monokrom"
        className="min-h-[196px] border-[var(--color-line)]"
        imgClassName="absolute inset-0 opacity-60"
        overlay={
          <div className="relative z-10 flex min-h-[196px] flex-col justify-between gap-5 bg-gradient-to-r from-primary/95 via-primary/80 to-primary/40 p-6 text-primary-foreground sm:flex-row sm:items-end sm:p-8">
            <div className="max-w-2xl">
              <div className="flex flex-wrap items-center gap-2 text-xs text-primary-foreground/80">
                <span className="font-semibold text-primary-foreground">{profile.role}</span>
                <span>/</span>
                <span>{profile.namaSekolah || 'EduMuria'}</span>
                {profile.npsn && (
                  <>
                    <span>/</span>
                    <span className="font-mono-num">NPSN {profile.npsn}</span>
                  </>
                )}
              </div>
              <h1 className="mt-2 text-2xl font-bold tracking-tight text-primary-foreground sm:text-3xl">
                Selamat datang, {profile.nama}
              </h1>
              <p className="mt-1.5 text-sm leading-relaxed text-primary-foreground/80">
                {quote?.isi ||
                  'Seluruh administrasi kelas, kurikulum CP/TP/ATP, kalender pendidikan, dan penilaian siap dikelola.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onOpenCommandPalette}
                className="inline-flex items-center gap-2 rounded-xl border border-primary-foreground/20 bg-primary-foreground/10 px-3.5 py-2 text-xs font-semibold text-primary-foreground backdrop-blur-xs transition hover:bg-primary-foreground/20"
              >
                <Icon name="search" size={14} />
                <span>Cari Cepat</span>
                <kbd className="font-mono-num rounded border border-primary-foreground/20 px-1.5 py-0.5 text-[10px]">
                  ⌘K
                </kbd>
              </button>
              {isSuperAdmin && (
                <button
                  type="button"
                  onClick={() => onSelectModule('superadmin')}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-primary-foreground/20 bg-primary-foreground/10 px-3.5 py-2 text-xs font-semibold text-primary-foreground transition hover:bg-primary-foreground/20"
                >
                  <Icon name="shield" size={14} />
                  Super Admin
                  {counts.pendingUsers > 0 && (
                    <span className="font-mono-num rounded bg-primary-foreground px-1.5 py-0.5 text-[10px] font-bold text-primary">
                      {counts.pendingUsers}
                    </span>
                  )}
                </button>
              )}
              <button
                type="button"
                onClick={() => onSelectModule('administrasi')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-primary-foreground px-4 py-2 text-xs font-semibold text-primary transition hover:bg-primary-foreground/90"
              >
                Buka Administrasi
                <Icon name="arrowUpRight" size={14} />
              </button>
            </div>
          </div>
        }
      />

      {/* 4-Column Hairline KPI Strip */}
      <section
        aria-label="Ringkasan statistik portal"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        {kpis.map((kpi, idx) => (
          <motion.button
            key={kpi.label}
            type="button"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.28, delay: idx * 0.05 }}
            onClick={() => onSelectModule(kpi.target)}
            className="group rounded-xl border bg-card p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md"
          >
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-muted-foreground">{kpi.label}</p>
              <span className="flex size-8 items-center justify-center rounded-md bg-accent text-accent-foreground">
                <Icon name="arrowUpRight" size={14} />
              </span>
            </div>
            <p className="font-mono-num mt-4 text-3xl font-semibold tracking-tight text-foreground">
              {kpi.value}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">{kpi.sub}</p>
          </motion.button>
        ))}
      </section>

      {/* 3-Column Bento Analytics + Nano Banana Sculpture & Document Export Row */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="flex flex-col justify-between rounded-xl border bg-card p-5 shadow-sm lg:col-span-2">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                Analitik Ruang Kerja
              </p>
              <h2 className="mt-0.5 text-base font-semibold text-foreground">
                {chartView === 'kelas'
                  ? 'Distribusi Peserta Didik per Kelas'
                  : 'Rata-rata Nilai per Mata Pelajaran'}
              </h2>
            </div>

            <div className="flex rounded-lg border bg-muted p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setChartView('kelas')}
                className={`rounded-md px-3 py-1 font-medium transition ${
                  chartView === 'kelas'
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                Sebaran Kelas
              </button>
              <button
                type="button"
                onClick={() => setChartView('nilai')}
                className={`rounded-md px-3 py-1 font-medium transition ${
                  chartView === 'nilai'
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                Capaian Nilai
              </button>
            </div>
          </div>

          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              {chartView === 'kelas' ? (
                <BarChart data={classChartData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--color-line)" vertical={false} />
                  <XAxis
                    dataKey="kelas"
                    tick={{ fontSize: 11, fill: 'var(--color-ink-subtle)' }}
                    axisLine={{ stroke: 'var(--color-line)' }}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fontSize: 11, fill: 'var(--color-ink-subtle)' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'var(--color-surface)',
                      borderColor: 'var(--color-line-strong)',
                      borderRadius: '10px',
                      fontSize: '12px',
                      color: 'var(--color-ink)',
                    }}
                  />
                  <Bar
                    dataKey="aktif"
                    name="Siswa Aktif"
                    fill="var(--color-ink)"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={42}
                  />
                </BarChart>
              ) : (
                <AreaChart data={gradeChartData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                  <defs>
                    <linearGradient id="muriaMonoGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="var(--color-ink)" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="var(--color-ink)" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--color-line)" vertical={false} />
                  <XAxis
                    dataKey="mapel"
                    tick={{ fontSize: 11, fill: 'var(--color-ink-subtle)' }}
                    axisLine={{ stroke: 'var(--color-line)' }}
                    tickLine={false}
                  />
                  <YAxis
                    domain={[0, 100]}
                    tick={{ fontSize: 11, fill: 'var(--color-ink-subtle)' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'var(--color-surface)',
                      borderColor: 'var(--color-line-strong)',
                      borderRadius: '10px',
                      fontSize: '12px',
                      color: 'var(--color-ink)',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="rata"
                    name="Rata-rata"
                    stroke="var(--color-ink)"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#muriaMonoGrad)"
                  />
                </AreaChart>
              )}
            </ResponsiveContainer>
          </div>
        </div>

        {/* Col 3: Nano Banana 3D Sculpture + Quick Excel/PDF Export Hub */}
        <div className="vercel-card flex flex-col justify-between overflow-hidden rounded-2xl">
          <NanoVisualStage
            src="/visuals/sculpture-muria.jpg"
            alt="Visual arsitektural dokumen pendidikan EduMuria"
            className="h-36 rounded-none border-0 border-b border-[var(--color-line)]"
          />
          <div className="flex flex-1 flex-col justify-between p-5">
            <div>
              <p className="text-[11px] font-semibold tracking-wider text-[var(--color-ink-subtle)] uppercase">
                Pusat Dokumen Resmi
              </p>
              <h3 className="mt-0.5 text-sm font-bold text-[var(--color-ink)]">
                Ekspor Cepat Excel &amp; PDF
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-[var(--color-ink-muted)]">
                Unduh laporan siap cetak lengkap kop satuan pendidikan dan blok tanda tangan.
              </p>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-2">
              <Button variant="outline" size="sm" onClick={onExportStudentsExcel} className="justify-between">
                <span className="flex items-center gap-2">
                  <Icon name="download" size={14} />
                  Data Siswa (.xlsx)
                </span>
                <span className="font-mono-num text-[10px] text-[var(--color-ink-subtle)]">Excel</span>
              </Button>
              <Button variant="outline" size="sm" onClick={onExportStudentsPdf} className="justify-between">
                <span className="flex items-center gap-2">
                  <Icon name="printer" size={14} />
                  Daftar Induk Siswa (.pdf)
                </span>
                <span className="font-mono-num text-[10px] text-[var(--color-ink-subtle)]">PDF</span>
              </Button>
              <Button variant="outline" size="sm" onClick={onExportGradesExcel} className="justify-between">
                <span className="flex items-center gap-2">
                  <Icon name="clipboard" size={14} />
                  Rekap Penilaian (.xlsx)
                </span>
                <span className="font-mono-num text-[10px] text-[var(--color-ink-subtle)]">Excel</span>
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* 3-Column Bento Services Workspace */}
      <section>
        <div className="mb-3.5 flex items-center justify-between">
          <div>
            <h2 className="text-xs font-semibold tracking-wider text-[var(--color-ink-subtle)] uppercase">
              Layanan &amp; Modul EduMuria
            </h2>
          </div>
          <span className="font-mono-num text-xs text-[var(--color-ink-subtle)]">
            {SERVICES.length} ruang kerja · tata letak 3 kolom
          </span>
        </div>

        <StaggerGrid className="grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-3">
          {SERVICES.map((service) => (
            <StaggerItem key={service.id}>
              <motion.button
                id={`portal-card-${service.id}`}
                type="button"
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.99 }}
                onClick={() => onSelectModule(service.id)}
                className="vercel-card group flex h-full w-full flex-col justify-between rounded-2xl p-5 text-left"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] text-[var(--color-ink)] transition group-hover:bg-[var(--color-brand)] group-hover:text-[var(--color-brand-ink)]">
                      <Icon name={service.icon} size={17} />
                    </div>
                    <Icon
                      name="arrowUpRight"
                      size={15}
                      className="text-[var(--color-ink-subtle)] transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[var(--color-ink)]"
                    />
                  </div>
                  <p className="mt-4 text-[10px] font-semibold tracking-wider text-[var(--color-ink-subtle)] uppercase">
                    {service.category}
                  </p>
                  <h3 className="mt-0.5 text-sm font-bold text-[var(--color-ink)]">
                    {service.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[var(--color-ink-muted)]">
                    {service.subtitle}
                  </p>
                </div>
              </motion.button>
            </StaggerItem>
          ))}
        </StaggerGrid>
      </section>
    </div>
  )
}
