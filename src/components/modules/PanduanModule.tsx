import { useMemo, useState } from 'react'
import { Icon, type IconName } from '../ui/Icon'
import { NanoVisualStage, StaggerGrid, StaggerItem } from '../ui/MotionPrimitives'
import { Button, Card, CardContent, Input } from '../ui/primitives'

interface PanduanModuleProps {
  onBack?: () => void
  standalone?: boolean
}

const GUIDE_CHAPTERS: Array<{
  id: string
  step: string
  icon: IconName
  title: string
  content: string
}> = [
  {
    id: 'daftar',
    step: '01',
    icon: 'shield',
    title: 'Pendaftaran Umum & Persetujuan Super Admin',
    content:
      'Guru, Kepala Sekolah, dan Pengawas di Kabupaten Kudus dapat mendaftar melalui tab Pendaftaran Umum dengan memilih sekolah (NPSN), kecamatan, desa/kelurahan, dan kode pos. Akun baru otomatis masuk ke antrean persetujuan dan aktif segera setelah diverifikasi Super Admin EduMuria.',
  },
  {
    id: 'profil',
    step: '02',
    icon: 'settings',
    title: 'Profil Sekolah & Kode Akses Asisten AI',
    content:
      'Buka menu Pengaturan untuk melengkapi nama, NIP/NUPTK, data sekolah Kudus, kelas ampuan, mata pelajaran, mode Terang/Gelap, serta Kode Akses Asisten AI opsional guna mengaktifkan penyusun otomatis pada Generator RPM dan Bank Soal.',
  },
  {
    id: 'administrasi',
    step: '03',
    icon: 'folder',
    title: 'Administrasi Kelas Lengkap (17 Buku)',
    content:
      'Seluruh 17 administrasi kelas tertata dalam 4 kelompok: Persiapan (Data Siswa, Jadwal), Harian (Absensi, Jurnal, Refleksi, Piket, Keuangan), Perkembangan (Anekdot, BK, Prestasi, Asesmen Awal, Mutasi, Kenaikan), serta Buku Kelas (Tamu, Humas, Notulen, Inventaris).',
  },
  {
    id: 'kurikulum',
    step: '04',
    icon: 'layers',
    title: 'Kurikulum CP / TP / ATP, Prota & Kaldik',
    content:
      'Telusuri 581 topik CP, TP, ATP, Fokus Materi, Struktur Alokasi JP, Prota/Promes, dan Kalender Pendidikan resmi. Klik Pakai ke RPM atau Buat Soal untuk langsung memindahkan CP & TP terpilih ke Generator RPM atau Bank Soal.',
  },
  {
    id: 'rpm-soal',
    step: '05',
    icon: 'sparkles',
    title: 'Generator RPM & Bank Soal',
    content:
      'Susun Modul Ajar (RPM) secara terstruktur atau berbantuan Asisten AI, simpan arsipnya, dan unduh sebagai PDF resmi. Pada Bank Soal, kelola soal Pilihan Ganda dan Uraian beserta kunci jawaban, lalu sembunyikan kunci sebelum mengunduh lembar soal siswa.',
  },
  {
    id: 'penilaian',
    step: '06',
    icon: 'clipboard',
    title: 'Penilaian Formatif, Sumatif & e-Rapor',
    content:
      'Catat nilai Formatif per Target Pembelajaran (TP1–TP8) dengan KKTP otomatis yang mengelompokkan siswa ke daftar Remedial dan Pengayaan. Gunakan tab Sumatif dan Nilai Rapor untuk menghitung nilai akhir, predikat, deskripsi capaian otomatis, dan unduh Excel atau PDF.',
  },
  {
    id: 'pintasan',
    step: '07',
    icon: 'search',
    title: 'Pencarian Cepat (⌘K) & Ekspor Excel/PDF',
    content:
      'Tekan Ctrl+K atau ⌘K kapan saja untuk melompat cepat ke seluruh 11 modul dan 17 buku kelas. Seluruh data siswa, presensi, jurnal, buku administrasi, nilai, modul ajar, dan soal mendukung ekspor langsung ke format Excel (.xlsx) maupun dokumen PDF resmi.',
  },
  {
    id: 'akses-cepat',
    step: '08',
    icon: 'home',
    title: 'Akses Layar Penuh di HP & Komputer',
    content:
      'EduMuria dapat ditambahkan ke layar utama HP maupun bilah pintasan komputer melalui menu Tambah ke Layar Utama pada peramban Anda, sehingga portal terbuka lebih cepat dengan tampilan layar penuh yang nyaman.',
  },
  {
    id: 'superadmin',
    step: '09',
    icon: 'users',
    title: 'Pengelolaan Super Admin & Verifikasi',
    content:
      'Super Admin dapat meninjau antrean pendaftaran umum, memverifikasi sekolah NPSN Kabupaten Kudus, menetapkan peran pengguna (Guru Kelas, Guru Mapel, Kepala Sekolah, Pengawas), dan memantau seluruh akun aktif secara real-time.',
  },
]

export function PanduanModule({ onBack, standalone = false }: PanduanModuleProps) {
  const [query, setQuery] = useState('')

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return GUIDE_CHAPTERS
    return GUIDE_CHAPTERS.filter(
      (item) =>
        item.title.toLowerCase().includes(q) || item.content.toLowerCase().includes(q),
    )
  }, [query])

  return (
    <div
      className={
        standalone
          ? 'min-h-screen bg-[var(--color-canvas)] px-4 py-8 text-[var(--color-ink)] sm:px-6'
          : ''
      }
    >
      <div className="mx-auto max-w-6xl space-y-6">
        <NanoVisualStage
          src="/visuals/banner-muria.jpg"
          alt="Banner Panduan EduMuria"
          className="min-h-[140px]"
          imgClassName="absolute inset-0 opacity-55"
          overlay={
            <div className="relative z-10 flex min-h-[140px] flex-col justify-between gap-4 bg-gradient-to-r from-primary/95 via-primary/80 to-primary/45 p-6 text-primary-foreground sm:flex-row sm:items-end">
              <div>
                <p className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-primary-foreground/80 uppercase">
                  <Icon name="book" size={14} />
                  Panduan Pengguna EduMuria
                </p>
                <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-primary-foreground">
                  Tutorial Penggunaan Portal EduMuria
                </h1>
              </div>

              {onBack && (
                <Button
                  variant="outline"
                  onClick={onBack}
                  className="border-primary-foreground/25 bg-primary-foreground/10 text-primary-foreground hover:bg-primary-foreground/20"
                >
                  <Icon name="arrowLeft" size={14} />
                  Kembali
                </Button>
              )}
            </div>
          }
        />

        <div className="relative">
          <Icon
            name="search"
            size={15}
            className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-[var(--color-ink-subtle)]"
          />
          <Input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari topik panduan (misal: Absensi, Excel, PDF, Keuangan, Formatif, RPM)..."
            className="pl-10"
          />
        </div>

        <StaggerGrid className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((chapter) => (
            <StaggerItem key={chapter.id}>
              <Card className="vercel-card h-full">
                <CardContent className="flex h-full flex-col justify-between p-5">
                  <div>
                    <div className="flex items-center justify-between">
                      <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--color-line)] bg-[var(--color-canvas)] text-[var(--color-ink)]">
                        <Icon name={chapter.icon} size={15} />
                      </div>
                      <span className="font-mono-num text-[11px] font-semibold text-[var(--color-ink-subtle)]">
                        {chapter.step}
                      </span>
                    </div>
                    <h2 className="mt-3.5 text-sm font-bold text-[var(--color-ink)]">
                      {chapter.title}
                    </h2>
                    <p className="mt-1.5 text-xs leading-relaxed text-[var(--color-ink-muted)]">
                      {chapter.content}
                    </p>
                  </div>
                </CardContent>
              </Card>
            </StaggerItem>
          ))}
        </StaggerGrid>
      </div>
    </div>
  )
}
