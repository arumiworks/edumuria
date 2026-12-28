import { useMemo, useState, type FormEvent } from 'react'
import type {
  ClassBookEntry,
  ClassBookEntryInput,
  StoredBookType,
} from '../../types/books'
import type { UserProfile } from '../../types/muria'
import type { Student, StudentStatus } from '../../types/student'
import {
  exportClassBooksExcel,
  exportClassBooksPdf,
} from '../../utils/exportDocuments'
import { formatIndonesianDate } from '../../utils/format'
import { Icon } from '../ui/Icon'
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  Select,
  Textarea,
} from '../ui/primitives'

interface BookSchema {
  title: string
  subtitle: string
  judulLabel: string
  judulPlaceholder: string
  subjekLabel: string
  subjekPlaceholder: string
  useStudentSelect?: boolean
  kategoriLabel: string
  kategoriOptions: string[]
  statusLabel?: string
  statusOptions?: string[]
  showNominal?: boolean
  showJumlah?: boolean
  detailLabel: string
  detailPlaceholder: string
  tindakLanjutLabel: string
  tindakLanjutPlaceholder: string
}

const BOOK_SCHEMAS: Record<Exclude<StoredBookType, 'kenaikan'>, BookSchema> = {
  refleksi: {
    title: 'Refleksi Pembelajaran',
    subtitle: 'Evaluasi hal yang berjalan baik, kendala di kelas, dan rencana perbaikan.',
    judulLabel: 'Topik / Materi Pembelajaran *',
    judulPlaceholder: 'Contoh: Pecahan Senilai Pertemuan 2',
    subjekLabel: 'Mata Pelajaran',
    subjekPlaceholder: 'Contoh: Matematika',
    kategoriLabel: 'Ketercapaian Tujuan',
    kategoriOptions: ['Tercapai Penuh', 'Tercapai Sebagian', 'Perlu Penguatan'],
    detailLabel: 'Hal Baik & Kendala di Kelas *',
    detailPlaceholder: 'Catat respons siswa, bagian yang mudah/sulit dipahami...',
    tindakLanjutLabel: 'Rencana Tindak Lanjut',
    tindakLanjutPlaceholder: 'Strategi perbaikan untuk pertemuan berikutnya...',
  },
  piket: {
    title: 'Jadwal Piket Kelas',
    subtitle: 'Pembagian regu piket kebersihan dan ketertiban harian Senin–Sabtu.',
    judulLabel: 'Nama Regu / Hari Piket *',
    judulPlaceholder: 'Contoh: Regu Senin — Kelompok 1',
    subjekLabel: 'Daftar Siswa Petugas',
    subjekPlaceholder: 'Contoh: Nadia, Raka, Dimas, Sinta',
    kategoriLabel: 'Hari Piket',
    kategoriOptions: ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'],
    statusLabel: 'Status Pelaksanaan',
    statusOptions: ['Aktif', 'Selesai', 'Perlu Evaluasi'],
    detailLabel: 'Rincian Tugas Kebersihan',
    detailPlaceholder: 'Menyapu kelas, merapikan meja, membersihkan papan tulis...',
    tindakLanjutLabel: 'Catatan Koordinator',
    tindakLanjutPlaceholder: 'Catatan kehadiran atau perlengkapan piket...',
  },
  keuangan: {
    title: 'Keuangan Kelas & Tabungan Siswa',
    subtitle: 'Catat setoran/penarikan tabungan siswa serta pemasukan/pengeluaran kas kelas.',
    judulLabel: 'Uraian Transaksi *',
    judulPlaceholder: 'Contoh: Setoran Tabungan / Beli Spidol Papan Tulis',
    subjekLabel: 'Nama Siswa / Pihak Terkait',
    subjekPlaceholder: 'Pilih atau tulis nama siswa',
    useStudentSelect: true,
    kategoriLabel: 'Jenis Transaksi',
    kategoriOptions: [
      'Tabungan Setor',
      'Tabungan Tarik',
      'Kas Masuk',
      'Kas Keluar',
    ],
    statusLabel: 'Metode',
    statusOptions: ['Tunai', 'Transfer', 'Lunas'],
    showNominal: true,
    detailLabel: 'Keterangan Transaksi',
    detailPlaceholder: 'Nomor kwitansi atau keterangan tambahan...',
    tindakLanjutLabel: 'Penanggung Jawab / Bendahara',
    tindakLanjutPlaceholder: 'Nama guru atau bendahara kelas',
  },
  anekdot: {
    title: 'Catatan Anekdot Siswa',
    subtitle: 'Dokumentasi peristiwa khusus, perilaku menonjol, dan penguatan karakter siswa.',
    judulLabel: 'Peristiwa / Kejadian *',
    judulPlaceholder: 'Contoh: Membantu teman yang kesulitan membaca',
    subjekLabel: 'Nama Siswa *',
    subjekPlaceholder: 'Pilih siswa',
    useStudentSelect: true,
    kategoriLabel: 'Kategori Sikap',
    kategoriOptions: ['Positif / Teladan', 'Perlu Pembinaan', 'Sosial Emosional', 'Disiplin'],
    detailLabel: 'Kronologi & Tempat Kejadian *',
    detailPlaceholder: 'Uraikan situasi, waktu, dan perilaku yang diamati...',
    tindakLanjutLabel: 'Tindak Lanjut Guru',
    tindakLanjutPlaceholder: 'Apresiasi, pendampingan, atau komunikasi orang tua...',
  },
  bimbingan: {
    title: 'Bimbingan & Konseling (BK)',
    subtitle: 'Catatan layanan bimbingan belajar, pribadi, sosial, dan konsultasi orang tua.',
    judulLabel: 'Topik Bimbingan / Permasalahan *',
    judulPlaceholder: 'Contoh: Kesulitan fokus saat pembelajaran matematika',
    subjekLabel: 'Nama Siswa *',
    subjekPlaceholder: 'Pilih siswa',
    useStudentSelect: true,
    kategoriLabel: 'Bidang Layanan',
    kategoriOptions: ['Belajar', 'Pribadi', 'Sosial', 'Karier / Minat'],
    statusLabel: 'Status Layanan',
    statusOptions: ['Dalam Pendampingan', 'Selesai', 'Perlu Tindak Lanjut'],
    detailLabel: 'Uraian Permasalahan & Penanganan *',
    detailPlaceholder: 'Ringkasan sesi konseling dan kesepakatan bersama siswa...',
    tindakLanjutLabel: 'Hasil & Rencana Pemantauan',
    tindakLanjutPlaceholder: 'Jadwal evaluasi lanjutan atau kolaborasi orang tua...',
  },
  prestasi: {
    title: 'Catatan Prestasi Siswa',
    subtitle: 'Arsip kejuaraan akademik, non-akademik, seni, olahraga, dan keagamaan.',
    judulLabel: 'Nama Lomba / Prestasi *',
    judulPlaceholder: 'Contoh: Juara 1 Olimpiade Matematika Tingkat Kecamatan',
    subjekLabel: 'Nama Siswa *',
    subjekPlaceholder: 'Pilih siswa',
    useStudentSelect: true,
    kategoriLabel: 'Tingkat',
    kategoriOptions: ['Sekolah', 'Kecamatan', 'Kabupaten', 'Provinsi', 'Nasional'],
    statusLabel: 'Bidang',
    statusOptions: ['Akademik', 'Olahraga', 'Seni & Budaya', 'Keagamaan', 'Keterampilan'],
    detailLabel: 'Penyelenggara & Keterangan',
    detailPlaceholder: 'Nama panitia penyelenggara, lokasi, dan nomor piagam...',
    tindakLanjutLabel: 'Pembina / Pendamping',
    tindakLanjutPlaceholder: 'Nama guru pembina',
  },
  asesmen_awal: {
    title: 'Asesmen Awal (Diagnostik)',
    subtitle: 'Pemetaan kesiapan belajar, gaya belajar, dan kebutuhan diferensiasi kelas.',
    judulLabel: 'Judul / Materi Asesmen Awal *',
    judulPlaceholder: 'Contoh: Diagnostik Literasi Membaca Bab 1',
    subjekLabel: 'Mata Pelajaran / Siswa',
    subjekPlaceholder: 'Contoh: Bahasa Indonesia (Kelas 4)',
    kategoriLabel: 'Jenis Diagnostik',
    kategoriOptions: ['Kognitif', 'Non-Kognitif', 'Gaya Belajar', 'Kesiapan Literasi/Numerasi'],
    statusLabel: 'Tingkat Kesiapan',
    statusOptions: ['Mahir', 'Berkembang', 'Perlu Bimbingan Khusus'],
    detailLabel: 'Hasil Pemetaan Kelas *',
    detailPlaceholder: 'Ringkasan kelompok kesiapan siswa (mahir, cakap, butuh pendampingan)...',
    tindakLanjutLabel: 'Strategi Pembelajaran Berdiferensiasi',
    tindakLanjutPlaceholder: 'Penyesuaian konten, proses, atau produk belajar...',
  },
  mutasi: {
    title: 'Buku Mutasi Siswa',
    subtitle: 'Pencatatan resmi siswa pindah masuk dan pindah keluar sekolah.',
    judulLabel: 'Asal / Tujuan Sekolah *',
    judulPlaceholder: 'Contoh: Pindah ke SD 2 Bae Kudus',
    subjekLabel: 'Nama Siswa & NIS *',
    subjekPlaceholder: 'Pilih siswa atau tulis nama + NIS',
    useStudentSelect: true,
    kategoriLabel: 'Jenis Mutasi',
    kategoriOptions: ['Mutasi Masuk', 'Mutasi Keluar'],
    statusLabel: 'Kelengkapan Berkas',
    statusOptions: ['Lengkap', 'Proses Surat Pindah'],
    detailLabel: 'Alasan Mutasi & Nomor Surat',
    detailPlaceholder: 'Kepindahan tugas orang tua, nomor surat rekomendasi...',
    tindakLanjutLabel: 'Keterangan Dapodik / Buku Induk',
    tindakLanjutPlaceholder: 'Sudah diverifikasi operator sekolah...',
  },
  buku_tamu: {
    title: 'Buku Tamu Kelas & Sekolah',
    subtitle: 'Daftar kunjungan orang tua, pengawas, dinas pendidikan, dan tamu instansi.',
    judulLabel: 'Keperluan Kunjungan *',
    judulPlaceholder: 'Contoh: Supervisi administrasi pembelajaran semester gasal',
    subjekLabel: 'Nama Tamu & Instansi *',
    subjekPlaceholder: 'Contoh: Drs. Ahmad — Pengawas Kec. Bae',
    kategoriLabel: 'Asal Tamu',
    kategoriOptions: ['Orang Tua / Wali', 'Pengawas / Dinas', 'Komite Sekolah', 'Instansi / Umum'],
    detailLabel: 'Ringkasan Kunjungan & Pesan',
    detailPlaceholder: 'Pesan, saran, atau pokok bahasan selama kunjungan...',
    tindakLanjutLabel: 'Diterima Oleh',
    tindakLanjutPlaceholder: 'Nama guru atau kepala sekolah penerima',
  },
  humas: {
    title: 'Buku Humas & Kemitraan',
    subtitle: 'Dokumentasi komunikasi sekolah dengan orang tua, komite, puskesmas, dan mitra.',
    judulLabel: 'Nama Kegiatan / Kerja Sama *',
    judulPlaceholder: 'Contoh: Sosialisasi Program Pembelajaran Semester 1',
    subjekLabel: 'Pihak / Mitra Terkait *',
    subjekPlaceholder: 'Contoh: Paguyuban Orang Tua Kelas 4 / Puskesmas',
    kategoriLabel: 'Jenis Kegiatan',
    kategoriOptions: ['Paguyuban Orang Tua', 'Komite Sekolah', 'Kemitraan Instansi', 'Kegiatan Masyarakat'],
    statusLabel: 'Status',
    statusOptions: ['Terlaksana', 'Terjadwal', 'Berjalan'],
    detailLabel: 'Uraian & Hasil Kegiatan',
    detailPlaceholder: 'Kesepakatan dan dukungan yang dihasilkan...',
    tindakLanjutLabel: 'Penanggung Jawab',
    tindakLanjutPlaceholder: 'Nama koordinator humas / wali kelas',
  },
  notulen: {
    title: 'Notulen Rapat',
    subtitle: 'Arsip risalah rapat dewan guru, rapat kelas, dan pertemuan wali murid.',
    judulLabel: 'Agenda Rapat *',
    judulPlaceholder: 'Contoh: Rapat Persiapan Sumatif Tengah Semester',
    subjekLabel: 'Pimpinan & Peserta Rapat',
    subjekPlaceholder: 'Contoh: Kepala Sekolah & Dewan Guru (18 peserta)',
    kategoriLabel: 'Jenis Rapat',
    kategoriOptions: ['Rapat Dewan Guru', 'Rapat Wali Murid', 'Rapat KKG', 'Rapat Panitia'],
    detailLabel: 'Pokok Pembahasan *',
    detailPlaceholder: 'Poin-poin pembahasan selama rapat...',
    tindakLanjutLabel: 'Keputusan & Tindak Lanjut',
    tindakLanjutPlaceholder: 'Keputusan rapat dan pembagian tugas...',
  },
  inventaris: {
    title: 'Inventaris Kelas & Aset',
    subtitle: 'Pencatatan sarana prasarana, meja kursi, alat peraga, dan kondisi barang kelas.',
    judulLabel: 'Nama Barang / Aset *',
    judulPlaceholder: 'Contoh: Meja Siswa Kayu Jati / Proyektor LCD',
    subjekLabel: 'Kode Barang / Sumber Dana',
    subjekPlaceholder: 'Contoh: INV-KLS4-01 · Dana BOS',
    kategoriLabel: 'Kondisi Barang',
    kategoriOptions: ['Baik', 'Rusak Ringan', 'Rusak Berat'],
    statusLabel: 'Sumber Pengadaan',
    statusOptions: ['Dana BOS', 'APBD / Dinas', 'Bantuan / Hibah', 'Swadaya'],
    showJumlah: true,
    detailLabel: 'Spesifikasi & Lokasi',
    detailPlaceholder: 'Tahun pengadaan, bahan, ruang kelas...',
    tindakLanjutLabel: 'Catatan Pemeliharaan',
    tindakLanjutPlaceholder: 'Jadwal perawatan atau usulan perbaikan...',
  },
}

function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount)
}

interface ClassroomBooksPanelProps {
  profile?: UserProfile
  bookType: StoredBookType
  students: Student[]
  entries: ClassBookEntry[]
  onCreateEntry: (input: ClassBookEntryInput) => Promise<void>
  onDeleteEntry: (id: string) => Promise<void>
  onPromoteStudent: (
    studentId: string,
    nextKelas: string,
    nextStatus: StudentStatus,
    logEntry: ClassBookEntryInput,
  ) => Promise<void>
  onNotify?: (text: string, tone?: 'success' | 'error') => void
}

export function ClassroomBooksPanel({
  profile,
  bookType,
  students,
  entries,
  onCreateEntry,
  onDeleteEntry,
  onPromoteStudent,
  onNotify,
}: ClassroomBooksPanelProps) {
  const [search, setSearch] = useState('')
  const [visibleCount, setVisibleCount] = useState(50)
  const [saving, setSaving] = useState(false)

  // Standard book form state
  const schema = bookType === 'kenaikan' ? null : BOOK_SCHEMAS[bookType]
  const [tanggal, setTanggal] = useState(() => new Date().toISOString().slice(0, 10))
  const [kelas, setKelas] = useState('')
  const [judul, setJudul] = useState('')
  const [subjek, setSubjek] = useState('')
  const [kategori, setKategori] = useState('')
  const [status, setStatus] = useState('')
  const [nominal, setNominal] = useState(0)
  const [jumlah, setJumlah] = useState(1)
  const [detail, setDetail] = useState('')
  const [tindakLanjut, setTindakLanjut] = useState('')

  // Promotion (Kenaikan) state
  const [promoStudentId, setPromoStudentId] = useState('')
  const [promoDecision, setPromoDecision] = useState<'Naik Kelas' | 'Tinggal Kelas' | 'Lulus'>('Naik Kelas')
  const [promoTargetKelas, setPromoTargetKelas] = useState('')
  const [promoNote, setPromoNote] = useState('')

  const bookEntries = useMemo(() => {
    const q = search.trim().toLowerCase()
    return entries
      .filter((e) => e.bookType === bookType)
      .filter((e) => {
        if (!q) return true
        return (
          e.judul.toLowerCase().includes(q) ||
          e.subjek.toLowerCase().includes(q) ||
          e.kelas.toLowerCase().includes(q) ||
          e.detail.toLowerCase().includes(q)
        )
      })
  }, [entries, bookType, search])

  const keuanganSummary = useMemo(() => {
    if (bookType !== 'keuangan') return null
    let tabungan = 0
    let kas = 0
    for (const item of entries.filter((e) => e.bookType === 'keuangan')) {
      const val = item.nominal ?? 0
      if (item.kategori === 'Tabungan Setor') tabungan += val
      else if (item.kategori === 'Tabungan Tarik') tabungan -= val
      else if (item.kategori === 'Kas Masuk') kas += val
      else if (item.kategori === 'Kas Keluar') kas -= val
    }
    return { tabungan, kas, total: tabungan + kas }
  }, [entries, bookType])

  const inventarisTotal = useMemo(() => {
    if (bookType !== 'inventaris') return 0
    return entries
      .filter((e) => e.bookType === 'inventaris')
      .reduce((acc, item) => acc + (item.jumlah ?? 1), 0)
  }, [entries, bookType])

  function exportBookCsv() {
    const headers = [
      'Tanggal',
      'Kelas',
      'Judul',
      'Subjek',
      'Kategori',
      'Status',
      'Nominal/Jumlah',
      'Detail',
      'Tindak Lanjut',
    ]
    const rows = bookEntries.map((item) => [
      item.tanggal,
      item.kelas,
      item.judul,
      item.subjek,
      item.kategori,
      item.status,
      String(item.nominal ?? item.jumlah ?? ''),
      item.detail,
      item.tindakLanjut,
    ])
    const csv = [
      headers.join(','),
      ...rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')),
    ].join('\r\n')
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `edumuria-${bookType}-${new Date().toISOString().slice(0, 10)}.csv`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  }

  async function handleSubmitStandard(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!schema || !judul.trim()) return
    setSaving(true)
    try {
      await onCreateEntry({
        bookType,
        tanggal,
        kelas: kelas.trim() || 'Umum',
        judul: judul.trim(),
        subjek: subjek.trim(),
        kategori: kategori || schema.kategoriOptions[0],
        status: status || schema.statusOptions?.[0] || '',
        nominal: schema.showNominal ? nominal : undefined,
        jumlah: schema.showJumlah ? jumlah : undefined,
        detail: detail.trim(),
        tindakLanjut: tindakLanjut.trim(),
      })
      setJudul('')
      setDetail('')
      setTindakLanjut('')
      setNominal(0)
      setJumlah(1)
    } catch {
      // App sudah menampilkan galat. Formulir catatan tetap terisi.
    } finally {
      setSaving(false)
    }
  }

  async function handleSubmitPromotion(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const targetStudent = students.find((s) => s.id === promoStudentId) ?? students[0]
    if (!targetStudent) return
    const nextStatus: StudentStatus = promoDecision === 'Lulus' ? 'Lulus' : 'Aktif'
    const nextKelas =
      promoDecision === 'Naik Kelas'
        ? promoTargetKelas.trim() || targetStudent.kelas
        : targetStudent.kelas

    setSaving(true)
    try {
      await onPromoteStudent(targetStudent.id, nextKelas, nextStatus, {
        bookType: 'kenaikan',
        tanggal,
        kelas: targetStudent.kelas,
        judul: `${promoDecision} — ${targetStudent.nama}`,
        subjek: `${targetStudent.nama} (NIS ${targetStudent.nis})`,
        kategori: promoDecision,
        status: `${targetStudent.kelas} → ${promoDecision === 'Lulus' ? 'Lulus' : nextKelas}`,
        detail: promoNote.trim() || `Keputusan rapat kenaikan kelas: ${promoDecision}.`,
        tindakLanjut: nextStatus === 'Lulus' ? 'Arsip kelulusan' : `Terdaftar di kelas ${nextKelas}`,
      })
      setPromoNote('')
    } catch {
      // App sudah menampilkan galat. Catatan kenaikan tetap ada.
    } finally {
      setSaving(false)
    }
  }

  if (bookType === 'kenaikan') {
    const selectedStudent = students.find((s) => s.id === promoStudentId) ?? students[0]
    return (
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>Proses Kenaikan Kelas &amp; Kelulusan</CardTitle>
            <p className="text-xs text-[var(--color-ink-muted)]">
              Memperbarui kelas/status siswa di Buku Induk sekaligus mencatat riwayat resmi.
            </p>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmitPromotion} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">
                  Tanggal Penetapan
                </label>
                <Input
                  type="date"
                  required
                  value={tanggal}
                  onChange={(e) => setTanggal(e.target.value)}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">
                  Pilih Siswa
                </label>
                <Select
                  value={selectedStudent?.id ?? ''}
                  onChange={(e) => setPromoStudentId(e.target.value)}
                >
                  {students.length === 0 && <option value="">Belum ada data siswa</option>}
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.nama} — Kelas {s.kelas} ({s.status})
                    </option>
                  ))}
                </Select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">
                    Keputusan
                  </label>
                  <Select
                    value={promoDecision}
                    onChange={(e) =>
                      setPromoDecision(
                        e.target.value as 'Naik Kelas' | 'Tinggal Kelas' | 'Lulus',
                      )
                    }
                  >
                    <option value="Naik Kelas">Naik Kelas</option>
                    <option value="Tinggal Kelas">Tinggal Kelas</option>
                    <option value="Lulus">Lulus</option>
                  </Select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">
                    Kelas Tujuan
                  </label>
                  <Input
                    type="text"
                    disabled={promoDecision !== 'Naik Kelas'}
                    value={promoTargetKelas}
                    onChange={(e) => setPromoTargetKelas(e.target.value)}
                    placeholder="Contoh: Kelas 5"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">
                  Catatan Rapat Kenaikan
                </label>
                <Textarea
                  rows={2}
                  value={promoNote}
                  onChange={(e) => setPromoNote(e.target.value)}
                  placeholder="Nomor berita acara atau catatan wali kelas..."
                />
              </div>

              <Button
                type="submit"
                disabled={saving || !selectedStudent}
                className="w-full"
              >
                <Icon name="trending" size={14} />
                {saving ? 'Memproses...' : 'Tetapkan Kenaikan / Kelulusan'}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card className="lg:col-span-7">
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>Riwayat Kenaikan &amp; Kelulusan ({bookEntries.length})</CardTitle>
            <div className="no-print flex flex-wrap items-center gap-1.5">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  exportClassBooksExcel(bookEntries, 'Kenaikan & Kelulusan', profile)
                  onNotify?.('File Excel Kenaikan & Kelulusan berhasil diunduh.')
                }}
                disabled={bookEntries.length === 0}
              >
                <Icon name="download" size={14} />
                Excel
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  exportClassBooksPdf(bookEntries, 'Kenaikan & Kelulusan', profile)
                  onNotify?.('Dokumen PDF Kenaikan & Kelulusan berhasil diunduh.')
                }}
                disabled={bookEntries.length === 0}
              >
                <Icon name="printer" size={14} />
                PDF
              </Button>
              <Button variant="outline" size="sm" onClick={exportBookCsv} disabled={bookEntries.length === 0}>
                CSV
              </Button>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {bookEntries.length === 0 ? (
              <p className="py-12 text-center text-xs text-[var(--color-ink-muted)]">
                Belum ada riwayat kenaikan kelas atau kelulusan.
              </p>
            ) : (
              <>
              <ul className="divide-y divide-[var(--color-line)]">
                {bookEntries.slice(0, visibleCount).map((item) => (
                  <li key={item.id} className="flex items-start justify-between gap-3 px-4 py-3.5 text-xs">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="default">{item.kategori}</Badge>
                        <span className="font-mono-num text-[var(--color-ink-subtle)]">
                          {formatIndonesianDate(item.tanggal)}
                        </span>
                        <Badge variant="outline">{item.status}</Badge>
                      </div>
                      <p className="mt-1.5 text-sm font-semibold text-[var(--color-ink)]">
                        {item.subjek}
                      </p>
                      <p className="mt-0.5 text-[var(--color-ink-muted)]">{item.detail}</p>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => void onDeleteEntry(item.id)}
                      aria-label="Hapus riwayat"
                    >
                      <Icon name="trash" size={14} />
                    </Button>
                  </li>
                ))}
              </ul>
              {bookEntries.length > visibleCount && (
                <div className="no-print border-t border-[var(--color-line)] p-3 text-center">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setVisibleCount((prev) => prev + 60)}
                  >
                    Tampilkan lebih banyak ({visibleCount} / {bookEntries.length})
                  </Button>
                </div>
              )}
              </>
            )}
          </CardContent>
        </Card>
      </div>
    )
  }

  if (!schema) return null

  return (
    <div className="space-y-4">
      {keuanganSummary && (
        <div className="grid grid-cols-1 divide-y divide-[var(--color-line)] overflow-hidden rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          <div className="p-4">
            <p className="text-[11px] font-medium text-[var(--color-ink-subtle)]">
              Saldo Tabungan Siswa
            </p>
            <p className="font-mono-num mt-1 text-lg font-bold text-[var(--color-ink)]">
              {formatRupiah(keuanganSummary.tabungan)}
            </p>
          </div>
          <div className="p-4">
            <p className="text-[11px] font-medium text-[var(--color-ink-subtle)]">
              Saldo Kas Kelas
            </p>
            <p className="font-mono-num mt-1 text-lg font-bold text-[var(--color-ink)]">
              {formatRupiah(keuanganSummary.kas)}
            </p>
          </div>
          <div className="p-4">
            <p className="text-[11px] font-medium text-[var(--color-ink-subtle)]">
              Total Keuangan Kelas
            </p>
            <p className="font-mono-num mt-1 text-lg font-bold text-[var(--color-ink)]">
              {formatRupiah(keuanganSummary.total)}
            </p>
          </div>
        </div>
      )}

      {bookType === 'inventaris' && (
        <div className="flex items-center justify-between rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] px-4 py-3 text-xs">
          <span className="text-[var(--color-ink-muted)]">
            Total jenis barang: <strong className="font-mono-num text-[var(--color-ink)]">{bookEntries.length}</strong>
          </span>
          <span className="text-[var(--color-ink-muted)]">
            Total unit tercatat: <strong className="font-mono-num text-[var(--color-ink)]">{inventarisTotal}</strong> unit
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <Card className="no-print lg:col-span-5">
          <CardHeader>
            <CardTitle>{schema.title}</CardTitle>
            <p className="text-xs text-[var(--color-ink-muted)]">{schema.subtitle}</p>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmitStandard} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">
                    Tanggal
                  </label>
                  <Input
                    type="date"
                    required
                    value={tanggal}
                    onChange={(e) => setTanggal(e.target.value)}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">
                    Kelas
                  </label>
                  <Input
                    type="text"
                    value={kelas}
                    onChange={(e) => setKelas(e.target.value)}
                    placeholder="Contoh: Kelas 4"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">
                  {schema.judulLabel}
                </label>
                <Input
                  type="text"
                  required
                  value={judul}
                  onChange={(e) => setJudul(e.target.value)}
                  placeholder={schema.judulPlaceholder}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">
                  {schema.subjekLabel}
                </label>
                {schema.useStudentSelect && students.length > 0 ? (
                  <div className="space-y-1.5">
                    <Select
                      value={students.some((s) => `${s.nama} (${s.nis})` === subjek) ? subjek : ''}
                      onChange={(e) => {
                        if (e.target.value) setSubjek(e.target.value)
                      }}
                    >
                      <option value="">-- Pilih dari Buku Induk Siswa (opsional) --</option>
                      {students.map((s) => (
                        <option key={s.id} value={`${s.nama} (${s.nis})`}>
                          {s.nama} — Kelas {s.kelas} ({s.nis})
                        </option>
                      ))}
                    </Select>
                    <Input
                      type="text"
                      value={subjek}
                      onChange={(e) => setSubjek(e.target.value)}
                      placeholder={schema.subjekPlaceholder}
                    />
                  </div>
                ) : (
                  <Input
                    type="text"
                    value={subjek}
                    onChange={(e) => setSubjek(e.target.value)}
                    placeholder={schema.subjekPlaceholder}
                  />
                )}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">
                    {schema.kategoriLabel}
                  </label>
                  <Select
                    value={kategori || schema.kategoriOptions[0]}
                    onChange={(e) => setKategori(e.target.value)}
                  >
                    {schema.kategoriOptions.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </Select>
                </div>

                {schema.statusOptions && (
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">
                      {schema.statusLabel ?? 'Status'}
                    </label>
                    <Select
                      value={status || schema.statusOptions[0]}
                      onChange={(e) => setStatus(e.target.value)}
                    >
                      {schema.statusOptions.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </Select>
                  </div>
                )}

                {schema.showNominal && (
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">
                      Nominal (Rp)
                    </label>
                    <Input
                      type="number"
                      min={0}
                      step={500}
                      value={nominal}
                      onChange={(e) => setNominal(Number(e.target.value))}
                      className="font-mono-num"
                    />
                  </div>
                )}

                {schema.showJumlah && (
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">
                      Jumlah Unit
                    </label>
                    <Input
                      type="number"
                      min={1}
                      value={jumlah}
                      onChange={(e) => setJumlah(Number(e.target.value))}
                      className="font-mono-num"
                    />
                  </div>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">
                  {schema.detailLabel}
                </label>
                <Textarea
                  rows={2}
                  value={detail}
                  onChange={(e) => setDetail(e.target.value)}
                  placeholder={schema.detailPlaceholder}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">
                  {schema.tindakLanjutLabel}
                </label>
                <Input
                  type="text"
                  value={tindakLanjut}
                  onChange={(e) => setTindakLanjut(e.target.value)}
                  placeholder={schema.tindakLanjutPlaceholder}
                />
              </div>

              <Button type="submit" disabled={saving} className="w-full">
                <Icon name="plus" size={14} />
                {saving ? 'Menyimpan...' : `Simpan ${schema.title}`}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card className="lg:col-span-7">
          <CardHeader className="gap-3 sm:flex-row sm:items-center sm:justify-between">
            <CardTitle>
              Daftar {schema.title} ({bookEntries.length})
            </CardTitle>
            <div className="no-print flex flex-wrap items-center gap-2">
              <div className="relative">
                <Icon
                  name="search"
                  size={13}
                  className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-[var(--color-ink-subtle)]"
                />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value)
                    setVisibleCount(50)
                  }}
                  placeholder="Cari catatan..."
                  className="h-8 rounded-lg border border-[var(--color-line)] bg-[var(--color-canvas)] pr-2.5 pl-8 text-xs outline-none focus:border-[var(--color-ink)]"
                />
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  exportClassBooksExcel(bookEntries, schema.title, profile)
                  onNotify?.(`File Excel ${schema.title} (.xlsx) berhasil diunduh.`)
                }}
                disabled={bookEntries.length === 0}
              >
                <Icon name="download" size={13} />
                Excel
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  exportClassBooksPdf(bookEntries, schema.title, profile)
                  onNotify?.(`Dokumen PDF ${schema.title} berhasil diunduh.`)
                }}
                disabled={bookEntries.length === 0}
              >
                <Icon name="printer" size={13} />
                PDF
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={exportBookCsv}
                disabled={bookEntries.length === 0}
              >
                CSV
              </Button>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {bookEntries.length === 0 ? (
              <p className="py-12 text-center text-xs text-[var(--color-ink-muted)]">
                Belum ada data tersimpan pada {schema.title}.
              </p>
            ) : (
              <>
              <ul className="divide-y divide-[var(--color-line)]">
                {bookEntries.slice(0, visibleCount).map((item) => (
                  <li
                    key={item.id}
                    className="flex items-start justify-between gap-3 px-4 py-3.5 text-xs"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant="outline">{item.kategori}</Badge>
                        {item.status && <Badge variant="muted">{item.status}</Badge>}
                        <span className="font-mono-num text-[11px] text-[var(--color-ink-subtle)]">
                          {formatIndonesianDate(item.tanggal)} · {item.kelas}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <p className="text-sm font-semibold text-[var(--color-ink)]">
                          {item.judul}
                        </p>
                        {typeof item.nominal === 'number' && (
                          <span className="font-mono-num text-sm font-bold text-[var(--color-ink)]">
                            {formatRupiah(item.nominal)}
                          </span>
                        )}
                        {typeof item.jumlah === 'number' && (
                          <span className="font-mono-num text-xs font-bold text-[var(--color-ink)]">
                            {item.jumlah} unit
                          </span>
                        )}
                      </div>
                      {item.subjek && (
                        <p className="font-medium text-[var(--color-ink-muted)]">
                          {item.subjek}
                        </p>
                      )}
                      {item.detail && (
                        <p className="whitespace-pre-line text-[var(--color-ink-muted)]">
                          {item.detail}
                        </p>
                      )}
                      {item.tindakLanjut && (
                        <p className="text-[11px] text-[var(--color-ink-subtle)]">
                          Tindak lanjut: {item.tindakLanjut}
                        </p>
                      )}
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="no-print shrink-0"
                      onClick={() => void onDeleteEntry(item.id)}
                      aria-label={`Hapus ${item.judul}`}
                    >
                      <Icon name="trash" size={14} />
                    </Button>
                  </li>
                ))}
              </ul>
              {bookEntries.length > visibleCount && (
                <div className="no-print border-t border-[var(--color-line)] p-3 text-center">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setVisibleCount((prev) => prev + 60)}
                  >
                    Tampilkan lebih banyak ({visibleCount} / {bookEntries.length})
                  </Button>
                </div>
              )}
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
