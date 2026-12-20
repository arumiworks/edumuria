import { useMemo, useState } from 'react'
import type { MuriaModule } from '../../types/muria'
import { Icon, type IconName } from '../ui/Icon'
import { Badge, Button, Card, CardContent, Input } from '../ui/primitives'

interface PetaFiturModuleProps {
  isSuperAdmin: boolean
  onSelectModule: (mod: MuriaModule) => void
}

interface FeatureItem {
  id: string
  name: string
  category:
    | 'Administrasi Kelas'
    | 'Absensi & Kartu Siswa'
    | 'Penilaian & LJK'
    | 'Perencanaan & AI'
    | 'Kurikulum & Kaldik'
    | 'Multi-Sekolah & Admin'
    | 'Komunikasi & Otomasi'
  module: MuriaModule
  icon: IconName
  status: 'Aktif' | 'Baru v2.0' | 'Baru v3.0'
  version: string
  summary: string
  highlights: string[]
  adminOnly?: boolean
}

const FEATURES_CATALOG: FeatureItem[] = [
  {
    id: 'ft-siswa',
    name: 'Buku Induk & Data Siswa',
    category: 'Administrasi Kelas',
    module: 'administrasi',
    icon: 'users',
    status: 'Aktif',
    version: 'v1.5',
    summary: 'Pengelolaan profil lengkap siswa, impor/ekspor Excel & PDF, serta pemisahan data per NPSN sekolah.',
    highlights: ['Impor massal Excel', 'Ekspor Excel & PDF resmi', 'Foto siswa untuk kartu pelajar'],
  },
  {
    id: 'ft-17-buku',
    name: '17 Buku Administrasi Kelas Lengkap',
    category: 'Administrasi Kelas',
    module: 'administrasi',
    icon: 'folder',
    status: 'Aktif',
    version: 'v1.5',
    summary: 'Jadwal, Absensi, Jurnal, Refleksi, Piket, Keuangan, Anekdot, BK, Prestasi, Asesmen Awal, Mutasi, Kenaikan Kelas, Buku Tamu, Humas, Notulen, Inventaris.',
    highlights: ['Kenaikan kelas & kelulusan otomatis', 'Rekap persentase kehadiran', 'Cetak & ekspor dokumen'],
  },
  {
    id: 'ft-kartu-qr',
    name: 'Generator Kartu Siswa QR (CR80)',
    category: 'Absensi & Kartu Siswa',
    module: 'kartu-siswa',
    icon: 'idCard',
    status: 'Baru v2.0',
    version: 'v2.0',
    summary: 'Desain kartu pelajar ukuran KTP depan-belakang lengkap foto siswa, logo sekolah, dan kode QR unik.',
    highlights: ['Cetak PDF A4 isi 8 kartu/halaman', 'Sisi belakang otomatis cermin untuk cetak bolak-balik', 'Garis potong presisi'],
  },
  {
    id: 'ft-kios-qr',
    name: 'Absensi Kios Pintu Kelas (Scan QR)',
    category: 'Absensi & Kartu Siswa',
    module: 'absensi-kios',
    icon: 'qr',
    status: 'Baru v2.0',
    version: 'v2.0',
    summary: 'Ubah HP atau tablet guru menjadi kios absensi. Siswa cukup memindai QR kartu pelajar secara bergantian.',
    highlights: ['Mode layar penuh + bunyi konfirmasi', 'Pelindung scan ganda 12 detik', 'Input cepat NIS cadangan'],
  },
  {
    id: 'ft-kios-wajah',
    name: 'Absensi Pengenalan Wajah Asli (Di Perangkat)',
    category: 'Absensi & Kartu Siswa',
    module: 'absensi-kios',
    icon: 'face',
    status: 'Baru v2.0',
    version: 'v2.0',
    summary: 'Pengenalan wajah 1:N langsung di browser/HP menggunakan model jaringan saraf lokal dengan cek keaslian wajah.',
    highlights: ['Pendaftaran 3 sampel wajah per siswa', 'Menyimpan vektor numerik saja (patuh UU PDP)', 'Ambang kemiripan dapat disesuaikan'],
  },
  {
    id: 'ft-ljk-resmi',
    name: 'Scanner Lembar Jawab (LJK Resmi EduMuria)',
    category: 'Penilaian & LJK',
    module: 'scanner-ljk',
    icon: 'ljk',
    status: 'Baru v2.0',
    version: 'v2.0',
    summary: 'Cetak LJK ber-QR & penanda sudut, pindai dengan kamera HP, koreksi otomatis, lalu kirim skor langsung ke SANDI.',
    highlights: ['20/30/40/50 soal opsi A–D & A–E', 'Verifikasi visual per bulatan & ketuk ubah manual', '1-klik simpan ke Penilaian Formatif'],
  },
  {
    id: 'ft-ljk-pabrikan',
    name: 'Kalibrasi LJK Pabrikan / Format Bebas',
    category: 'Penilaian & LJK',
    module: 'scanner-ljk',
    icon: 'scan',
    status: 'Baru v2.0',
    version: 'v2.0',
    summary: 'Foto LJK kosong dari penerbit mana pun, selaraskan grid bulatan sekali pakai, simpan untuk koreksi otomatis seterusnya.',
    highlights: ['1–4 kolom fleksibel', 'Pratinjau lingkaran real-time di atas foto', 'Tersimpan di profil sekolah'],
  },
  {
    id: 'ft-sandi',
    name: 'Penilaian (SANDI) & e-Rapor PDF',
    category: 'Penilaian & LJK',
    module: 'penilaian',
    icon: 'clipboard',
    status: 'Aktif',
    version: 'v1.5',
    summary: 'Formatif TP1–TP8, Sumatif, Remedial otomatis, Pengayaan, Kalkulator Konversi, dan cetak e-Rapor PDF.',
    highlights: ['Deteksi otomatis siswa di bawah KKTP', 'Deskripsi capaian rapor otomatis', 'Ekspor Excel & PDF'],
  },
  {
    id: 'ft-rpm-byok',
    name: 'Generator RPM BYOK (Gemini Free Tier)',
    category: 'Perencanaan & AI',
    module: 'rpm',
    icon: 'sparkles',
    status: 'Baru v2.0',
    version: 'v2.0',
    summary: 'Susun Rencana Pembelajaran Mendalam (RPM) lengkap menggunakan kunci Gemini gratis pribadi guru.',
    highlights: ['Pilihan model Gemini gratis terbaru & muat otomatis', 'Tombol uji kunci langsung di Pengaturan', 'Ekspor PDF Modul Ajar siap cetak'],
  },
  {
    id: 'ft-bank-soal',
    name: 'Bank Soal & Asisten Penyusun Soal',
    category: 'Perencanaan & AI',
    module: 'bank-soal',
    icon: 'book',
    status: 'Aktif',
    version: 'v1.5',
    summary: 'Kelola butir soal Pilihan Ganda dan Uraian lengkap tingkat kesulitan, kunci, pembahasan, dan cetak lembar soal.',
    highlights: ['Terhubung 1-klik dari Kurikulum CP/TP', 'Bantuan AI opsional dengan kunci pribadi', 'Filter mapel, kelas & kesulitan'],
  },
  {
    id: 'ft-kurikulum',
    name: 'Kurikulum Merdeka CP / TP / ATP (581 Topik)',
    category: 'Kurikulum & Kaldik',
    module: 'kurikulum',
    icon: 'layers',
    status: 'Aktif',
    version: 'v1.4',
    summary: 'Daftar lengkap CP, TP, ATP, serta struktur alokasi JP untuk Prota & Promes SD.',
    highlights: ['Kirim 1-klik ke Generator RPM', 'Kirim 1-klik ke Bank Soal', 'Struktur JP terverifikasi'],
  },
  {
    id: 'ft-kaldik',
    name: 'Kalender Pendidikan (Kaldik) 2026–2028',
    category: 'Kurikulum & Kaldik',
    module: 'kalender',
    icon: 'calendar',
    status: 'Aktif',
    version: 'v1.4',
    summary: 'Kalender bulanan interaktif, libur nasional SKB 3 Menteri, jadwal PTS/SAS, serta agenda kustom sekolah.',
    highlights: ['Agenda kustom per sekolah', 'Tampilan kalender responsif mobile', 'Penanda jenis kegiatan'],
  },
  {
    id: 'ft-multischool',
    name: 'Isolasi Multi-Sekolah Lintas Wilayah & Binaan Pengawas',
    category: 'Multi-Sekolah & Admin',
    module: 'superadmin',
    icon: 'building',
    status: 'Baru v3.0',
    version: 'v3.0',
    summary: 'Tiap sekolah terpisah rapi berdasarkan NPSN/ID sekolah lintas kabupaten/kota; Pengawas memantau kecamatan + binaan kustom; Super Admin memantau semua.',
    highlights: ['Peralihan filter sekolah di bilah atas', 'Kelola daftar binaan Pengawas di Super Admin', 'Mendukung sekolah di semua kabupaten/kota'],
    adminOnly: true,
  },
  {
    id: 'ft-superadmin',
    name: 'Panel Super Admin, ACC Pendaftar & Data Contoh',
    category: 'Multi-Sekolah & Admin',
    module: 'superadmin',
    icon: 'shield',
    status: 'Baru v2.0',
    version: 'v2.0',
    summary: 'Antrean persetujuan pendaftar baru, manajemen pengguna, pratinjau peran, serta muat/hapus Data Contoh 1-klik.',
    highlights: ['ACC / Tolak pendaftar & atur peran', 'Mode pratinjau peran Guru/Kepsek/Pengawas', 'Hapus data contoh tanpa ganggu data asli'],
    adminOnly: true,
  },
  {
    id: 'ft-push',
    name: 'Notifikasi HP (Push) & Pengingat Harian',
    category: 'Komunikasi & Otomasi',
    module: 'pengaturan',
    icon: 'bell',
    status: 'Baru v2.0',
    version: 'v2.0',
    summary: 'Notifikasi langsung ke HP ketika aplikasi dipasang: broadcast Super Admin, pendaftar baru, ACC akun, dan pengingat 07:00 WIB.',
    highlights: ['Kirim langsung ke semua / per peran / per sekolah', 'Panduan otomatis iPhone/iPad Layar Utama', 'Papan Pemberitahuan & Quote Harian'],
  },
  {
    id: 'ft-changelog',
    name: 'Catatan Perubahan & Riwayat Rilis EduMuria',
    category: 'Komunikasi & Otomasi',
    module: 'superadmin',
    icon: 'checklist',
    status: 'Baru v3.0',
    version: 'v3.0',
    summary: 'Catat riwayat pembaruan fitur, integrasi data, dan pengumuman rilis sistem langsung dari panel Super Admin EduMuria.',
    highlights: ['Riwayat versi terstruktur', 'Log perubahan tampil di Super Admin', 'Status rilis & pembaruan terkendali'],
    adminOnly: true,
  },
]

const CATEGORIES = [
  'Semua',
  'Administrasi Kelas',
  'Absensi & Kartu Siswa',
  'Penilaian & LJK',
  'Perencanaan & AI',
  'Kurikulum & Kaldik',
  'Multi-Sekolah & Admin',
  'Komunikasi & Otomasi',
] as const

export function PetaFiturModule({ isSuperAdmin, onSelectModule }: PetaFiturModuleProps) {
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>('Semua')

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return FEATURES_CATALOG.filter((f) => {
      if (category !== 'Semua' && f.category !== category) return false
      if (!q) return true
      return (
        f.name.toLowerCase().includes(q) ||
        f.summary.toLowerCase().includes(q) ||
        f.highlights.some((h) => h.toLowerCase().includes(q))
      )
    })
  }, [search, category])

  const newCount = FEATURES_CATALOG.filter((f) => f.status === 'Baru v2.0').length

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col gap-3 border-b border-[var(--color-line)] pb-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-1.5 text-xs font-semibold tracking-wider text-[var(--color-ink-subtle)] uppercase">
            <Icon name="checklist" size={14} />
            Inventaris Produk EduMuria
          </div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[var(--color-ink)]">
            Peta &amp; Pelacak Fitur EduMuria
          </h1>
          <p className="mt-1 text-sm text-[var(--color-ink-muted)]">
            Daftar lengkap seluruh kemampuan EduMuria yang aktif saat ini beserta status versi
            dan akses langsung ke tiap modul.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="default">{FEATURES_CATALOG.length} Modul &amp; Fitur Aktif</Badge>
          <Badge variant="outline">{newCount} Baru di v2.0</Badge>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`min-h-[36px] rounded-lg border px-3 text-xs font-semibold transition ${
                category === cat
                  ? 'border-[var(--color-brand)] bg-[var(--color-brand)] text-[var(--color-brand-ink)]'
                  : 'border-[var(--color-line)] bg-[var(--color-surface)] text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <Input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Cari fitur EduMuria..."
          className="sm:max-w-xs"
        />
      </div>

      {/* Feature Grid */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {filtered.map((feat) => {
          const canJump = !feat.adminOnly || isSuperAdmin
          return (
            <Card key={feat.id} className="flex flex-col justify-between">
              <CardContent className="flex h-full flex-col justify-between gap-4 p-5">
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] text-[var(--color-ink)]">
                        <Icon name={feat.icon} size={17} />
                      </div>
                      <div>
                        <p className="text-[11px] font-medium text-[var(--color-ink-subtle)]">
                          {feat.category}
                        </p>
                        <h2 className="text-sm font-bold text-[var(--color-ink)]">{feat.name}</h2>
                      </div>
                    </div>
                    <Badge variant={feat.status === 'Baru v2.0' ? 'default' : 'outline'}>
                      {feat.status}
                    </Badge>
                  </div>

                  <p className="text-xs leading-relaxed text-[var(--color-ink-muted)]">
                    {feat.summary}
                  </p>

                  <ul className="space-y-1 text-xs text-[var(--color-ink-muted)]">
                    {feat.highlights.map((h) => (
                      <li key={h} className="flex items-center gap-2">
                        <Icon name="check" size={13} className="shrink-0 text-[var(--color-ink)]" />
                        <span>{h}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="flex items-center justify-between border-t border-[var(--color-line)] pt-3">
                  <span className="font-mono-num text-[11px] text-[var(--color-ink-subtle)]">
                    Versi {feat.version}
                  </span>
                  {canJump ? (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => onSelectModule(feat.module)}
                    >
                      Buka Fitur
                      <Icon name="arrowRight" size={13} />
                    </Button>
                  ) : (
                    <span className="text-[11px] text-[var(--color-ink-subtle)]">
                      Khusus Super Admin
                    </span>
                  )}
                </div>
              </CardContent>
            </Card>
          )
        })}
      </div>
    </div>
  )
}
