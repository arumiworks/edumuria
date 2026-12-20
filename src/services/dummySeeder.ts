import {
  collection,
  doc,
  getDocs,
  query,
  serverTimestamp,
  where,
  writeBatch,
} from 'firebase/firestore'
import { db } from '../lib/firebase'
import { computeFinalGrade } from './muriaStore'

function assertDb() {
  if (!db) throw new Error('Layanan penyimpanan belum tersedia.')
  return db
}

export const DEMO_SCHOOLS = [
  {
    npsn: '20317901',
    namaSekolah: 'SD 1 BARONGAN',
    bentukSekolah: 'SD',
    kecamatan: 'Kota Kudus',
    desa: 'Barongan',
    kodePos: '59312',
    alamatSekolah: 'Jl. Sosrokartono No. 12, Barongan, Kec. Kota Kudus',
  },
  {
    npsn: '20317845',
    namaSekolah: 'SD 1 BAE',
    bentukSekolah: 'SD',
    kecamatan: 'Bae',
    desa: 'Bae',
    kodePos: '59327',
    alamatSekolah: 'Jl. Kapten Ali Mahmudi No. 4, Bae, Kec. Bae',
  },
  {
    npsn: '20317782',
    namaSekolah: 'SD 1 JATI WETAN',
    bentukSekolah: 'SD',
    kecamatan: 'Jati',
    desa: 'Jati Wetan',
    kodePos: '59346',
    alamatSekolah: 'Jl. Raya Kudus–Purwodadi Km. 3, Jati Wetan, Kec. Jati',
  },
] as const

export interface DummySeedSummary {
  users: number
  students: number
  schedules: number
  attendance: number
  journals: number
  books: number
  rpm: number
  questions: number
  grades: number
  formative: number
  announcements: number
  kaldik: number
  ljkTemplates: number
}

function isoDateDaysAgo(daysAgo: number): string {
  const d = new Date()
  d.setDate(d.getDate() - daysAgo)
  return d.toISOString().slice(0, 10)
}

export async function seedCompleteDummyData(adminUid: string): Promise<DummySeedSummary> {
  const firestore = assertDb()
  const batch = writeBatch(firestore)

  // 1. Dummy Users across every role + 1 pending applicant for testing Super Admin ACC
  const demoUsers = [
    {
      id: 'dummy-user-guru-kelas-1',
      nama: 'Siti Rahmawati, S.Pd.',
      nip: '198705142010012008',
      role: 'Guru Kelas',
      requestedRole: 'Guru Kelas',
      approvalStatus: 'approved',
      approvalNote: 'Data Contoh — Guru Kelas 4A',
      ...DEMO_SCHOOLS[0],
      kelasAmpuan: 'Kelas 4A',
      mataPelajaran: 'Guru Kelas',
      email: 'guru.kelas@demo.edumuria.id',
    },
    {
      id: 'dummy-user-guru-mapel-1',
      nama: 'Ahmad Fauzi, S.Pd.I.',
      nip: '199003212015021003',
      role: 'Guru Mapel',
      requestedRole: 'Guru Mapel',
      approvalStatus: 'approved',
      approvalNote: 'Data Contoh — Guru Mapel PJOK & PAI',
      ...DEMO_SCHOOLS[0],
      kelasAmpuan: 'Kelas 1A–6A',
      mataPelajaran: 'Pendidikan Agama Islam',
      email: 'guru.mapel@demo.edumuria.id',
    },
    {
      id: 'dummy-user-kepsek-1',
      nama: 'Drs. Bambang Sutrisno, M.Pd.',
      nip: '197208101996031004',
      role: 'Kepala Sekolah',
      requestedRole: 'Kepala Sekolah',
      approvalStatus: 'approved',
      approvalNote: 'Data Contoh — Kepala SD 1 Barongan',
      ...DEMO_SCHOOLS[0],
      kelasAmpuan: 'Semua Kelas',
      mataPelajaran: 'Manajemen Sekolah',
      email: 'kepsek.barongan@demo.edumuria.id',
    },
    {
      id: 'dummy-user-pengawas-1',
      nama: 'Hj. Sri Lestari, M.Pd.',
      nip: '196911051993032006',
      role: 'Pengawas',
      requestedRole: 'Pengawas',
      approvalStatus: 'approved',
      approvalNote: 'Data Contoh — Pengawas Kec. Kota Kudus + Binaan SD 1 Bae',
      ...DEMO_SCHOOLS[0],
      binaanNpsn: [DEMO_SCHOOLS[1].npsn],
      excludedBinaanNpsn: [],
      kelasAmpuan: '',
      mataPelajaran: 'Pengawas Bina',
      email: 'pengawas.kota@demo.edumuria.id',
    },
    {
      id: 'dummy-user-guru-bae',
      nama: 'Nurul Hidayah, S.Pd.',
      nip: '199207182019022011',
      role: 'Guru Kelas',
      requestedRole: 'Guru Kelas',
      approvalStatus: 'approved',
      approvalNote: 'Data Contoh — Guru SD 1 Bae',
      ...DEMO_SCHOOLS[1],
      kelasAmpuan: 'Kelas 5A',
      mataPelajaran: 'Guru Kelas',
      email: 'guru.bae@demo.edumuria.id',
    },
    {
      id: 'dummy-user-pending-1',
      nama: 'Rizky Pratama, S.Pd.',
      nip: '199601122023211005',
      role: 'Guru Kelas',
      requestedRole: 'Guru Kelas',
      approvalStatus: 'pending',
      approvalNote: '',
      ...DEMO_SCHOOLS[2],
      kelasAmpuan: 'Kelas 6A',
      mataPelajaran: 'Guru Kelas',
      email: 'pendaftar.jati@demo.edumuria.id',
    },
  ]

  for (const u of demoUsers) {
    batch.set(doc(firestore, 'users', u.id), {
      ...u,
      geminiApiKey: '',
      geminiModel: 'gemini-flash-latest',
      dailyReminderEnabled: true,
      isDummy: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    })
  }

  // 2. Dummy Students (24 students across 3 Kudus schools)
  const studentSeeds = [
    // SD 1 Barongan (12 students: Kelas 4A & Kelas 5A)
    { id: 'dummy-stu-01', npsn: DEMO_SCHOOLS[0].npsn, namaSekolah: DEMO_SCHOOLS[0].namaSekolah, nis: '20260401', nama: 'Aisyah Putri Ramadhani', kelas: 'Kelas 4A', jenisKelamin: 'P', tanggalLahir: '2016-06-14', namaWali: 'Hendra Wijaya', telepon: '081228101001', alamat: 'Barongan RT 02 RW 01, Kota Kudus', status: 'Aktif' },
    { id: 'dummy-stu-02', npsn: DEMO_SCHOOLS[0].npsn, namaSekolah: DEMO_SCHOOLS[0].namaSekolah, nis: '20260402', nama: 'Muhammad Rafa Alfarizi', kelas: 'Kelas 4A', jenisKelamin: 'L', tanggalLahir: '2016-03-22', namaWali: 'Slamet Riyadi', telepon: '081228101002', alamat: 'Demaan RT 01 RW 03, Kota Kudus', status: 'Aktif' },
    { id: 'dummy-stu-03', npsn: DEMO_SCHOOLS[0].npsn, namaSekolah: DEMO_SCHOOLS[0].namaSekolah, nis: '20260403', nama: 'Nadia Safira Kusuma', kelas: 'Kelas 4A', jenisKelamin: 'P', tanggalLahir: '2016-09-05', namaWali: 'Agus Santoso', telepon: '081228101003', alamat: 'Wergu Kulon RT 04 RW 02, Kota Kudus', status: 'Aktif' },
    { id: 'dummy-stu-04', npsn: DEMO_SCHOOLS[0].npsn, namaSekolah: DEMO_SCHOOLS[0].namaSekolah, nis: '20260404', nama: 'Bagas Prakoso Putra', kelas: 'Kelas 4A', jenisKelamin: 'L', tanggalLahir: '2016-01-19', namaWali: 'Dwi Hartono', telepon: '081228101004', alamat: 'Mlati Norowito RT 03 RW 01, Kota Kudus', status: 'Aktif' },
    { id: 'dummy-stu-05', npsn: DEMO_SCHOOLS[0].npsn, namaSekolah: DEMO_SCHOOLS[0].namaSekolah, nis: '20260405', nama: 'Zahra Amelia Hasanah', kelas: 'Kelas 4A', jenisKelamin: 'P', tanggalLahir: '2016-11-11', namaWali: 'Nur Khamid', telepon: '081228101005', alamat: 'Barongan RT 05 RW 02, Kota Kudus', status: 'Aktif' },
    { id: 'dummy-stu-06', npsn: DEMO_SCHOOLS[0].npsn, namaSekolah: DEMO_SCHOOLS[0].namaSekolah, nis: '20260406', nama: 'Fajar Nugroho Saputra', kelas: 'Kelas 4A', jenisKelamin: 'L', tanggalLahir: '2016-04-27', namaWali: 'Tri Widodo', telepon: '081228101006', alamat: 'Panjunan RT 02 RW 04, Kota Kudus', status: 'Aktif' },
    { id: 'dummy-stu-07', npsn: DEMO_SCHOOLS[0].npsn, namaSekolah: DEMO_SCHOOLS[0].namaSekolah, nis: '20260407', nama: 'Khansa Maulida Azzahra', kelas: 'Kelas 4A', jenisKelamin: 'P', tanggalLahir: '2016-07-30', namaWali: 'Imam Syafi’i', telepon: '081228101007', alamat: 'Kaliputu RT 01 RW 02, Kota Kudus', status: 'Aktif' },
    { id: 'dummy-stu-08', npsn: DEMO_SCHOOLS[0].npsn, namaSekolah: DEMO_SCHOOLS[0].namaSekolah, nis: '20260408', nama: 'Dimas Arya Pratama', kelas: 'Kelas 4A', jenisKelamin: 'L', tanggalLahir: '2016-08-03', namaWali: 'Eko Prasetyo', telepon: '081228101008', alamat: 'Burikan RT 02 RW 01, Kota Kudus', status: 'Pindah' },
    { id: 'dummy-stu-09', npsn: DEMO_SCHOOLS[0].npsn, namaSekolah: DEMO_SCHOOLS[0].namaSekolah, nis: '20260501', nama: 'Naufal Zaki Ramadhan', kelas: 'Kelas 5A', jenisKelamin: 'L', tanggalLahir: '2015-05-12', namaWali: 'Budi Utomo', telepon: '081228101009', alamat: 'Sunggingan RT 03 RW 02, Kota Kudus', status: 'Aktif' },
    { id: 'dummy-stu-10', npsn: DEMO_SCHOOLS[0].npsn, namaSekolah: DEMO_SCHOOLS[0].namaSekolah, nis: '20260502', nama: 'Salma Khoirunnisa', kelas: 'Kelas 5A', jenisKelamin: 'P', tanggalLahir: '2015-02-17', namaWali: 'M. Sholeh', telepon: '081228101010', alamat: 'Rendeng RT 04 RW 01, Kota Kudus', status: 'Aktif' },
    { id: 'dummy-stu-11', npsn: DEMO_SCHOOLS[0].npsn, namaSekolah: DEMO_SCHOOLS[0].namaSekolah, nis: '20260503', nama: 'Raka Mahendra Wijaya', kelas: 'Kelas 5A', jenisKelamin: 'L', tanggalLahir: '2015-10-28', namaWali: 'Yanto Susilo', telepon: '081228101011', alamat: 'Glantengan RT 01 RW 01, Kota Kudus', status: 'Aktif' },
    { id: 'dummy-stu-12', npsn: DEMO_SCHOOLS[0].npsn, namaSekolah: DEMO_SCHOOLS[0].namaSekolah, nis: '20260504', nama: 'Keisha Aulia Putri', kelas: 'Kelas 5A', jenisKelamin: 'P', tanggalLahir: '2015-12-09', namaWali: 'Wahyu Hidayat', telepon: '081228101012', alamat: 'Barongan RT 01 RW 03, Kota Kudus', status: 'Aktif' },
    // SD 1 Bae (6 students)
    { id: 'dummy-stu-13', npsn: DEMO_SCHOOLS[1].npsn, namaSekolah: DEMO_SCHOOLS[1].namaSekolah, nis: '20261501', nama: 'Alvaro Kenzie Pratama', kelas: 'Kelas 5A', jenisKelamin: 'L', tanggalLahir: '2015-04-04', namaWali: 'Sugeng Riyanto', telepon: '081326202001', alamat: 'Bae RT 02 RW 01, Kec. Bae', status: 'Aktif' },
    { id: 'dummy-stu-14', npsn: DEMO_SCHOOLS[1].npsn, namaSekolah: DEMO_SCHOOLS[1].namaSekolah, nis: '20261502', nama: 'Aqila Syafa Azzahra', kelas: 'Kelas 5A', jenisKelamin: 'P', tanggalLahir: '2015-08-19', namaWali: 'Heri Purnomo', telepon: '081326202002', alamat: 'Dersalam RT 03 RW 02, Kec. Bae', status: 'Aktif' },
    { id: 'dummy-stu-15', npsn: DEMO_SCHOOLS[1].npsn, namaSekolah: DEMO_SCHOOLS[1].namaSekolah, nis: '20261503', nama: 'Gilang Ramadhan', kelas: 'Kelas 5A', jenisKelamin: 'L', tanggalLahir: '2015-06-25', namaWali: 'Supriyadi', telepon: '081326202003', alamat: 'Gondangmanis RT 01 RW 04, Kec. Bae', status: 'Aktif' },
    { id: 'dummy-stu-16', npsn: DEMO_SCHOOLS[1].npsn, namaSekolah: DEMO_SCHOOLS[1].namaSekolah, nis: '20261504', nama: 'Hana Luthfia Salsabila', kelas: 'Kelas 5A', jenisKelamin: 'P', tanggalLahir: '2015-11-02', namaWali: 'Abdul Rozaq', telepon: '081326202004', alamat: 'Pedawang RT 02 RW 03, Kec. Bae', status: 'Aktif' },
    { id: 'dummy-stu-17', npsn: DEMO_SCHOOLS[1].npsn, namaSekolah: DEMO_SCHOOLS[1].namaSekolah, nis: '20261505', nama: 'Ilham Akbar Maulana', kelas: 'Kelas 5A', jenisKelamin: 'L', tanggalLahir: '2015-01-13', namaWali: 'Taufik Hidayat', telepon: '081326202005', alamat: 'Peganjaran RT 04 RW 01, Kec. Bae', status: 'Aktif' },
    { id: 'dummy-stu-18', npsn: DEMO_SCHOOLS[1].npsn, namaSekolah: DEMO_SCHOOLS[1].namaSekolah, nis: '20261506', nama: 'Syahla Nabila Putri', kelas: 'Kelas 5A', jenisKelamin: 'P', tanggalLahir: '2015-09-29', namaWali: 'Joko Susanto', telepon: '081326202006', alamat: 'Karangbener RT 01 RW 02, Kec. Bae', status: 'Aktif' },
    // SD 1 Jati Wetan (6 students)
    { id: 'dummy-stu-19', npsn: DEMO_SCHOOLS[2].npsn, namaSekolah: DEMO_SCHOOLS[2].namaSekolah, nis: '20262601', nama: 'Bima Sakti Nugraha', kelas: 'Kelas 6A', jenisKelamin: 'L', tanggalLahir: '2014-03-10', namaWali: 'Sutikno', telepon: '085225303001', alamat: 'Jati Wetan RT 01 RW 01, Kec. Jati', status: 'Aktif' },
    { id: 'dummy-stu-20', npsn: DEMO_SCHOOLS[2].npsn, namaSekolah: DEMO_SCHOOLS[2].namaSekolah, nis: '20262602', nama: 'Citra Kirana Dewi', kelas: 'Kelas 6A', jenisKelamin: 'P', tanggalLahir: '2014-07-08', namaWali: 'Suprapto', telepon: '085225303002', alamat: 'Jati Kulon RT 02 RW 03, Kec. Jati', status: 'Aktif' },
    { id: 'dummy-stu-21', npsn: DEMO_SCHOOLS[2].npsn, namaSekolah: DEMO_SCHOOLS[2].namaSekolah, nis: '20262603', nama: 'Danendra Putra Wibowo', kelas: 'Kelas 6A', jenisKelamin: 'L', tanggalLahir: '2014-10-15', namaWali: 'Purnomo', telepon: '085225303003', alamat: 'Getas Pejaten RT 04 RW 02, Kec. Jati', status: 'Aktif' },
    { id: 'dummy-stu-22', npsn: DEMO_SCHOOLS[2].npsn, namaSekolah: DEMO_SCHOOLS[2].namaSekolah, nis: '20262604', nama: 'Farah Diba Oktaviani', kelas: 'Kelas 6A', jenisKelamin: 'P', tanggalLahir: '2014-10-21', namaWali: 'M. Ali', telepon: '085225303004', alamat: 'Lorong Wetan RT 03 RW 01, Kec. Jati', status: 'Aktif' },
    { id: 'dummy-stu-23', npsn: DEMO_SCHOOLS[2].npsn, namaSekolah: DEMO_SCHOOLS[2].namaSekolah, nis: '20262605', nama: 'Hafiz Al-Ghifari', kelas: 'Kelas 6A', jenisKelamin: 'L', tanggalLahir: '2014-05-01', namaWali: 'Ahmad Yani', telepon: '085225303005', alamat: 'Megawon RT 02 RW 02, Kec. Jati', status: 'Aktif' },
    { id: 'dummy-stu-24', npsn: DEMO_SCHOOLS[2].npsn, namaSekolah: DEMO_SCHOOLS[2].namaSekolah, nis: '20262606', nama: 'Laila Nurul Iman', kelas: 'Kelas 6A', jenisKelamin: 'P', tanggalLahir: '2014-12-18', namaWali: 'H. Mustofa', telepon: '085225303006', alamat: 'Tanjungkarang RT 01 RW 04, Kec. Jati', status: 'Lulus' },
  ] as const

  for (const s of studentSeeds) {
    batch.set(doc(firestore, 'students', s.id), {
      ...s,
      photoUrl: '',
      isDummy: true,
      createdBy: adminUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    })
  }

  // 3. Class Schedules
  const schedules = [
    { id: 'dummy-sch-1', hari: 'Senin', jamKe: '1–2', waktu: '07:15–08:25', kelas: 'Kelas 4A', mapel: 'Matematika', guru: 'Siti Rahmawati, S.Pd.', ruang: 'Ruang 4A', npsn: DEMO_SCHOOLS[0].npsn },
    { id: 'dummy-sch-2', hari: 'Senin', jamKe: '3–4', waktu: '08:25–09:35', kelas: 'Kelas 4A', mapel: 'Bahasa Indonesia', guru: 'Siti Rahmawati, S.Pd.', ruang: 'Ruang 4A', npsn: DEMO_SCHOOLS[0].npsn },
    { id: 'dummy-sch-3', hari: 'Selasa', jamKe: '1–2', waktu: '07:15–08:25', kelas: 'Kelas 4A', mapel: 'IPAS', guru: 'Siti Rahmawati, S.Pd.', ruang: 'Ruang 4A', npsn: DEMO_SCHOOLS[0].npsn },
    { id: 'dummy-sch-4', hari: 'Rabu', jamKe: '1–2', waktu: '07:15–08:25', kelas: 'Kelas 4A', mapel: 'Pendidikan Agama Islam', guru: 'Ahmad Fauzi, S.Pd.I.', ruang: 'Ruang 4A', npsn: DEMO_SCHOOLS[0].npsn },
    { id: 'dummy-sch-5', hari: 'Senin', jamKe: '1–2', waktu: '07:15–08:25', kelas: 'Kelas 5A', mapel: 'Matematika', guru: 'Nurul Hidayah, S.Pd.', ruang: 'Ruang 5A', npsn: DEMO_SCHOOLS[1].npsn },
  ]
  for (const sch of schedules) {
    batch.set(doc(firestore, 'class_schedules', sch.id), {
      ...sch,
      isDummy: true,
      createdBy: adminUid,
      createdAt: serverTimestamp(),
    })
  }

  // 4. Attendance (3 recent days for Kelas 4A + today for Kelas 5A Bae)
  const attRecords = [
    {
      id: `dummy-att-${DEMO_SCHOOLS[0].npsn}-${isoDateDaysAgo(0)}-4A`,
      tanggal: isoDateDaysAgo(0),
      kelas: 'Kelas 4A',
      npsn: DEMO_SCHOOLS[0].npsn,
      entries: {
        'dummy-stu-01': 'Hadir',
        'dummy-stu-02': 'Hadir',
        'dummy-stu-03': 'Hadir',
        'dummy-stu-04': 'Hadir',
        'dummy-stu-05': 'Sakit',
        'dummy-stu-06': 'Hadir',
        'dummy-stu-07': 'Hadir',
      },
      methods: {
        'dummy-stu-01': { method: 'qr', time: '06:52' },
        'dummy-stu-02': { method: 'wajah', time: '06:54', confidence: 91 },
        'dummy-stu-03': { method: 'qr', time: '06:56' },
      },
    },
    {
      id: `dummy-att-${DEMO_SCHOOLS[0].npsn}-${isoDateDaysAgo(1)}-4A`,
      tanggal: isoDateDaysAgo(1),
      kelas: 'Kelas 4A',
      npsn: DEMO_SCHOOLS[0].npsn,
      entries: {
        'dummy-stu-01': 'Hadir',
        'dummy-stu-02': 'Hadir',
        'dummy-stu-03': 'Izin',
        'dummy-stu-04': 'Hadir',
        'dummy-stu-05': 'Hadir',
        'dummy-stu-06': 'Hadir',
        'dummy-stu-07': 'Hadir',
      },
    },
    {
      id: `dummy-att-${DEMO_SCHOOLS[1].npsn}-${isoDateDaysAgo(0)}-5A`,
      tanggal: isoDateDaysAgo(0),
      kelas: 'Kelas 5A',
      npsn: DEMO_SCHOOLS[1].npsn,
      entries: {
        'dummy-stu-13': 'Hadir',
        'dummy-stu-14': 'Hadir',
        'dummy-stu-15': 'Hadir',
        'dummy-stu-16': 'Hadir',
        'dummy-stu-17': 'Sakit',
        'dummy-stu-18': 'Hadir',
      },
    },
  ]
  for (const att of attRecords) {
    batch.set(doc(firestore, 'attendance', att.id), {
      ...att,
      isDummy: true,
      updatedBy: adminUid,
      updatedAt: serverTimestamp(),
    })
  }

  // 5. Teaching Journals
  const journals = [
    {
      id: 'dummy-jrn-1',
      tanggal: isoDateDaysAgo(0),
      kelas: 'Kelas 4A',
      mapel: 'Matematika',
      materi: 'Pecahan Senilai dan Perbandingan Pecahan',
      kegiatan: 'Eksplorasi lipatan kertas pecahan berkelompok dan latihan kontekstual.',
      catatan: '85% siswa mampu menyederhanakan pecahan dengan tepat.',
      npsn: DEMO_SCHOOLS[0].npsn,
    },
    {
      id: 'dummy-jrn-2',
      tanggal: isoDateDaysAgo(1),
      kelas: 'Kelas 4A',
      mapel: 'IPAS',
      materi: 'Fotosintesis pada Tumbuhan Hijau',
      kegiatan: 'Pengamatan daun segar di halaman sekolah & diskusi alur energi.',
      catatan: 'Siswa sangat antusias saat praktikum sederhana.',
      npsn: DEMO_SCHOOLS[0].npsn,
    },
    {
      id: 'dummy-jrn-3',
      tanggal: isoDateDaysAgo(0),
      kelas: 'Kelas 5A',
      mapel: 'Bahasa Indonesia',
      materi: 'Menentukan Ide Pokok Paragraf Eksposisi',
      kegiatan: 'Membaca teks kearifan lokal Kudus dan memetakan kalimat utama.',
      catatan: 'Perlu pendampingan tambahan bagi 2 siswa.',
      npsn: DEMO_SCHOOLS[1].npsn,
    },
  ]
  for (const j of journals) {
    batch.set(doc(firestore, 'journals', j.id), {
      ...j,
      isDummy: true,
      createdBy: adminUid,
      createdAt: serverTimestamp(),
    })
  }

  // 6. All 13 Classroom Books (complete coverage!)
  const books = [
    { id: 'dummy-bk-1', bookType: 'refleksi', tanggal: isoDateDaysAgo(0), kelas: 'Kelas 4A', judul: 'Refleksi Pembelajaran Pecahan', subjek: 'Matematika', kategori: 'Efektif', status: 'Tercapai', detail: 'Media kertas lipat sangat membantu pemahaman visual siswa.', tindakLanjut: 'Tambahkan soal cerita pecahan pada pertemuan berikutnya.', npsn: DEMO_SCHOOLS[0].npsn },
    { id: 'dummy-bk-2', bookType: 'piket', tanggal: isoDateDaysAgo(0), kelas: 'Kelas 4A', judul: 'Regu Piket Senin', subjek: 'Aisyah, Rafa, Nadia, Bagas', kategori: 'Senin', status: 'Terlaksana', detail: 'Menyapu kelas, merapikan pojok baca, dan menyiram tanaman depan kelas.', tindakLanjut: 'Apresiasi bintang kebersihan.', npsn: DEMO_SCHOOLS[0].npsn },
    { id: 'dummy-bk-3', bookType: 'keuangan', tanggal: isoDateDaysAgo(1), kelas: 'Kelas 4A', judul: 'Kas Kelas Mingguan', subjek: 'Bendahara Kelas 4A', kategori: 'Pemasukan', status: 'Lunas', nominal: 140000, detail: 'Iuran sukarela untuk pembelian spidol papan tulis dan tisu kelas.', tindakLanjut: 'Saldo tercatat rapi di buku kas.', npsn: DEMO_SCHOOLS[0].npsn },
    { id: 'dummy-bk-4', bookType: 'anekdot', tanggal: isoDateDaysAgo(1), kelas: 'Kelas 4A', judul: 'Sikap Gotong Royong', subjek: 'Muhammad Rafa Alfarizi', kategori: 'Positif', status: 'Dicatat', detail: 'Membantu teman yang kesulitan membawa tumpukan buku paket ke perpustakaan.', tindakLanjut: 'Diberikan pujian di depan kelas.', npsn: DEMO_SCHOOLS[0].npsn },
    { id: 'dummy-bk-5', bookType: 'bimbingan', tanggal: isoDateDaysAgo(2), kelas: 'Kelas 4A', judul: 'Pendampingan Fokus Belajar', subjek: 'Fajar Nugroho Saputra', kategori: 'Belajar', status: 'Dipantau', detail: 'Sering melamun saat jam terakhir; koordinasi posisi duduk di barisan depan.', tindakLanjut: 'Komunikasi ramah dengan orang tua.', npsn: DEMO_SCHOOLS[0].npsn },
    { id: 'dummy-bk-6', bookType: 'prestasi', tanggal: isoDateDaysAgo(3), kelas: 'Kelas 4A', judul: 'Juara 1 Lomba Cerdas Cermat Kec. Kota Kudus', subjek: 'Aisyah Putri Ramadhani', kategori: 'Akademik', status: 'Tingkat Kecamatan', detail: 'Mewakili SD 1 Barongan pada ajang LCC SD se-Kecamatan Kota Kudus.', tindakLanjut: 'Persiapan pembinaan tingkat kabupaten.', npsn: DEMO_SCHOOLS[0].npsn },
    { id: 'dummy-bk-7', bookType: 'asesmen_awal', tanggal: isoDateDaysAgo(5), kelas: 'Kelas 4A', judul: 'Pemetaan Gaya Belajar Semester Ganjil', subjek: 'Seluruh Siswa 4A', kategori: 'Visual & Kinestetik', status: 'Selesai', detail: '12 siswa dominan visual, 9 kinestetik, 7 auditori.', tindakLanjut: 'Gunakan variasi media visual & praktik.', npsn: DEMO_SCHOOLS[0].npsn },
    { id: 'dummy-bk-8', bookType: 'mutasi', tanggal: isoDateDaysAgo(10), kelas: 'Kelas 4A', judul: 'Mutasi Keluar', subjek: 'Dimas Arya Pratama', kategori: 'Keluar', status: 'Selesai', detail: 'Pindah mengikuti tugas orang tua ke Kabupaten Pati.', tindakLanjut: 'Surat pindah dan rapor sudah diserahkan.', npsn: DEMO_SCHOOLS[0].npsn },
    { id: 'dummy-bk-9', bookType: 'buku_tamu', tanggal: isoDateDaysAgo(2), kelas: 'Kelas 4A', judul: 'Kunjungan Supervisi Pengawas', subjek: 'Hj. Sri Lestari, M.Pd.', kategori: 'Pengawas Bina', status: 'Hadir', detail: 'Monitoring keterlaksanaan Kurikulum Merdeka dan perangkat RPM.', tindakLanjut: 'Semua administrasi dinilai sangat baik.', npsn: DEMO_SCHOOLS[0].npsn },
    { id: 'dummy-bk-10', bookType: 'humas', tanggal: isoDateDaysAgo(4), kelas: 'Kelas 4A', judul: 'Koordinasi Paguyuban Wali Murid', subjek: 'Komite Kelas 4A', kategori: 'Pertemuan Wali', status: 'Terlaksana', detail: 'Sosialisasi program pojok baca dan jadwal PTS.', tindakLanjut: 'Orang tua menyepakati dukungan literasi rumah.', npsn: DEMO_SCHOOLS[0].npsn },
    { id: 'dummy-bk-11', bookType: 'notulen', tanggal: isoDateDaysAgo(4), kelas: 'Semua Kelas', judul: 'Rapat Dewan Guru Persiapan PTS', subjek: 'Kepala Sekolah & Guru', kategori: 'Rapat Rutin', status: 'Disahkan', detail: 'Penetapan jadwal PTS, format LJK EduMuria, dan pembagian pengawas ruang.', tindakLanjut: 'Distribusi kisi-kisi maksimal H-7.', npsn: DEMO_SCHOOLS[0].npsn },
    { id: 'dummy-bk-12', bookType: 'inventaris', tanggal: isoDateDaysAgo(6), kelas: 'Kelas 4A', judul: 'Meja & Kursi Siswa', subjek: 'Sarpras Kelas 4A', kategori: 'Baik', status: 'Aktif', jumlah: 28, detail: '28 set meja-kursi kayu jati kondisi kokoh, 1 proyektor kelas baik.', tindakLanjut: 'Pengecekan berkala akhir semester.', npsn: DEMO_SCHOOLS[0].npsn },
  ]
  for (const bk of books) {
    batch.set(doc(firestore, 'class_books', bk.id), {
      ...bk,
      isDummy: true,
      createdBy: adminUid,
      createdAt: serverTimestamp(),
    })
  }

  // 7. RPM Modules
  const rpms = [
    {
      id: 'dummy-rpm-1',
      judul: 'Pecahan Senilai dan Operasi Pecahan Sederhana',
      mapel: 'Matematika',
      fase: 'Fase B',
      kelas: '4',
      alokasiWaktu: '4 JP (4 x 35 menit)',
      dimensiProfil: 'Penalaran Kritis, Kolaborasi, Kemandirian',
      praktikPedagogis: 'Pembelajaran Berbasis Masalah (PBL) dengan alat peraga kertas lipat & kartu pecahan.',
      capaianPembelajaran: 'Peserta didik dapat membandingkan dan mengurutkan antar-pecahan serta mengenali pecahan senilai menggunakan gambar dan simbol matematika.',
      tujuanPembelajaran: '1. Menjelaskan konsep pecahan senilai melalui benda konkret.\n2. Menentukan minimal tiga pecahan senilai dari suatu pecahan.\n3. Menyelesaikan masalah sehari-hari terkait perbandingan pecahan.',
      langkahKegiatan: 'Awal (Berkesadaran):\n- Apersepsi membagi kue tradisional Kudus (jenang) secara adil.\n\nInti (Bermakna & Menggembirakan):\n- Eksplorasi lipatan kertas warna dalam kelompok kecil.\n- Presentasi temuan pola pembilang dan penyebut.\n\nPenutup:\n- Refleksi 3-2-1 dan kuis cepat.',
      asesmen: 'Asesmen Formatif: Observasi lembar kerja kelompok.\nAsesmen Sumatif: Tes tertulis 10 soal pilihan ganda via LJK EduMuria.',
      npsn: DEMO_SCHOOLS[0].npsn,
    },
    {
      id: 'dummy-rpm-2',
      judul: 'Proses Fotosintesis dan Peran Tumbuhan bagi Kehidupan',
      mapel: 'IPAS',
      fase: 'Fase B',
      kelas: '4',
      alokasiWaktu: '3 JP (3 x 35 menit)',
      dimensiProfil: 'Penalaran Kritis, Kreativitas, Kepedulian Lingkungan',
      praktikPedagogis: 'Pembelajaran Inkuiri Terbimbing di kebun sekolah.',
      capaianPembelajaran: 'Peserta didik memahami proses fotosintesis dan kaitannya dengan ketersediaan makanan serta oksigen di bumi.',
      tujuanPembelajaran: '1. Mengidentifikasi bahan dan hasil fotosintesis.\n2. Melakukan percobaan sederhana pelepasan oksigen pada daun.\n3. Menyajikan poster alur fotosintesis.',
      langkahKegiatan: 'Awal:\n- Pertanyaan pemantik mengapa tanaman layu bila diletakkan di tempat gelap.\n\nInti:\n- Percobaan daun dalam gelas air di bawah sinar matahari.\n- Diskusi kelompok & menggambar diagram fotosintesis.\n\nPenutup:\n- Umpan balik & komitmen merawat tanaman kelas.',
      asesmen: 'Asesmen Proses: Rubrik poster & keaktifan percobaan.\nAsesmen Akhir: Uraian singkat 5 nomor.',
      npsn: DEMO_SCHOOLS[0].npsn,
    },
  ]
  for (const r of rpms) {
    batch.set(doc(firestore, 'rpm_modules', r.id), {
      ...r,
      isDummy: true,
      createdBy: adminUid,
      createdAt: serverTimestamp(),
    })
  }

  // 8. Question Bank
  const questions = [
    { id: 'dummy-q-1', mapel: 'Matematika', kelas: 'Kelas 4', tipe: 'Pilihan Ganda', tingkat: 'Mudah', pertanyaan: 'Pecahan yang senilai dengan 1/2 adalah ...', opsiA: '2/4', opsiB: '2/5', opsiC: '3/5', opsiD: '4/6', kunci: 'A', pembahasan: 'Pembilang dan penyebut dikalikan 2: (1×2)/(2×2) = 2/4.', npsn: DEMO_SCHOOLS[0].npsn },
    { id: 'dummy-q-2', mapel: 'Matematika', kelas: 'Kelas 4', tipe: 'Pilihan Ganda', tingkat: 'Sedang', pertanyaan: 'Hasil penjumlahan 2/6 + 3/6 adalah ...', opsiA: '5/12', opsiB: '5/6', opsiC: '6/6', opsiD: '1/6', kunci: 'B', pembahasan: 'Penyebut sama (6), cukup jumlahkan pembilang: 2 + 3 = 5 sehingga 5/6.', npsn: DEMO_SCHOOLS[0].npsn },
    { id: 'dummy-q-3', mapel: 'IPAS', kelas: 'Kelas 4', tipe: 'Pilihan Ganda', tingkat: 'Mudah', pertanyaan: 'Gas yang dihasilkan tumbuhan saat berfotosintesis adalah ...', opsiA: 'Karbon dioksida', opsiB: 'Nitrogen', opsiC: 'Oksigen', opsiD: 'Argon', kunci: 'C', pembahasan: 'Fotosintesis menghasilkan glukosa (karbohidrat) dan gas oksigen (O2).', npsn: DEMO_SCHOOLS[0].npsn },
    { id: 'dummy-q-4', mapel: 'Bahasa Indonesia', kelas: 'Kelas 5', tipe: 'Uraian', tingkat: 'Sedang', pertanyaan: 'Jelaskan perbedaan kalimat utama dan kalimat penjelas dalam satu paragraf!', opsiA: '', opsiB: '', opsiC: '', opsiD: '', kunci: 'Kalimat utama memuat gagasan pokok paragraf, sedangkan kalimat penjelas merinci atau mendukung kalimat utama.', pembahasan: 'Gagasan pokok biasanya terletak di awal (deduktif) atau akhir paragraf (induktif).', npsn: DEMO_SCHOOLS[1].npsn },
  ]
  for (const q of questions) {
    batch.set(doc(firestore, 'question_bank', q.id), {
      ...q,
      isDummy: true,
      createdBy: adminUid,
      createdAt: serverTimestamp(),
    })
  }

  // 9. Formative & Summative Grades
  const formativeList = [
    { student: studentSeeds[0], mapel: 'Matematika', targetKode: 'TP1', materi: 'Pecahan Senilai', nilai: 94, kktp: 75, catatan: 'Sangat menguasai konsep pecahan.' },
    { student: studentSeeds[1], mapel: 'Matematika', targetKode: 'TP1', materi: 'Pecahan Senilai', nilai: 86, kktp: 75, catatan: 'Baik dalam latihan kelompok.' },
    { student: studentSeeds[2], mapel: 'Matematika', targetKode: 'TP1', materi: 'Pecahan Senilai', nilai: 90, kktp: 75, catatan: 'Teliti dan aktif bertanya.' },
    { student: studentSeeds[3], mapel: 'Matematika', targetKode: 'TP1', materi: 'Pecahan Senilai', nilai: 68, kktp: 75, catatan: 'Perlu remedial menyamakan penyebut.' },
    { student: studentSeeds[4], mapel: 'Matematika', targetKode: 'TP1', materi: 'Pecahan Senilai', nilai: 82, kktp: 75, catatan: 'Tuntas dengan baik.' },
    { student: studentSeeds[12], mapel: 'Bahasa Indonesia', targetKode: 'TP1', materi: 'Ide Pokok Paragraf', nilai: 88, kktp: 75, catatan: 'Mampu menemukan ide pokok dengan tepat.' },
  ]
  for (const f of formativeList) {
    const id = `dummy-fg-${f.student.id}-${f.targetKode}`
    batch.set(doc(firestore, 'formative_grades', id), {
      studentId: f.student.id,
      nis: f.student.nis,
      namaSiswa: f.student.nama,
      kelas: f.student.kelas,
      mapel: f.mapel,
      semester: 'Ganjil',
      targetKode: f.targetKode,
      materi: f.materi,
      nilai: f.nilai,
      kktp: f.kktp,
      catatan: f.catatan,
      npsn: f.student.npsn,
      tuntas: f.nilai >= f.kktp,
      isDummy: true,
      updatedBy: adminUid,
      updatedAt: serverTimestamp(),
    })
  }

  const summativeList = [
    { student: studentSeeds[0], mapel: 'Matematika', formatif: 94, sumatif: 92, pts: 90, pas: 95 },
    { student: studentSeeds[1], mapel: 'Matematika', formatif: 86, sumatif: 84, pts: 82, pas: 88 },
    { student: studentSeeds[2], mapel: 'Matematika', formatif: 90, sumatif: 88, pts: 86, pas: 90 },
    { student: studentSeeds[3], mapel: 'Matematika', formatif: 72, sumatif: 75, pts: 74, pas: 78 },
    { student: studentSeeds[0], mapel: 'IPAS', formatif: 92, sumatif: 90, pts: 88, pas: 94 },
    { student: studentSeeds[12], mapel: 'Bahasa Indonesia', formatif: 88, sumatif: 86, pts: 85, pas: 90 },
  ]
  for (const g of summativeList) {
    const { nilaiAkhir, predikat } = computeFinalGrade(g)
    const id = `dummy-gr-${g.student.id}-${g.mapel.toLowerCase().replace(/\s+/g, '_')}`
    batch.set(doc(firestore, 'grades', id), {
      studentId: g.student.id,
      nis: g.student.nis,
      namaSiswa: g.student.nama,
      kelas: g.student.kelas,
      mapel: g.mapel,
      semester: 'Ganjil',
      formatif: g.formatif,
      sumatif: g.sumatif,
      pts: g.pts,
      pas: g.pas,
      nilaiAkhir,
      predikat,
      npsn: g.student.npsn,
      isDummy: true,
      updatedBy: adminUid,
      updatedAt: serverTimestamp(),
    })
  }

  // 10. Announcements & Kaldik & LJK Template
  const announcements = [
    {
      id: 'dummy-ann-1',
      judul: 'Semangat Mengajar Hari Ini',
      isi: '“Setiap anak adalah bintang yang menunggu ruang yang tepat untuk bersinar.” — Selamat beraktivitas Bapak/Ibu Guru Kabupaten Kudus.',
      kategori: 'Quote Hari Ini',
      pengirim: 'Super Admin EduMuria',
      targetScope: 'all',
      targetValue: '',
      npsn: '',
    },
    {
      id: 'dummy-ann-2',
      judul: 'Jadwal Penilaian Tengah Semester (PTS) Ganjil',
      isi: 'Pelaksanaan PTS dimulai pekan depan. Mohon Bapak/Ibu guru menyiapkan kisi-kisi dan dapat mencetak LJK resmi langsung dari menu Scanner LJK.',
      kategori: 'Pengumuman',
      pengirim: 'Drs. Bambang Sutrisno, M.Pd.',
      targetScope: 'school',
      targetValue: DEMO_SCHOOLS[0].npsn,
      npsn: DEMO_SCHOOLS[0].npsn,
    },
  ]
  for (const ann of announcements) {
    batch.set(doc(firestore, 'announcements', ann.id), {
      ...ann,
      isDummy: true,
      createdBy: adminUid,
      createdAt: serverTimestamp(),
    })
  }

  const kaldikEvents = [
    {
      id: 'dummy-kaldik-1',
      awal: isoDateDaysAgo(-5),
      akhir: isoDateDaysAgo(-2),
      judul: 'Penilaian Tengah Semester (PTS) Ganjil',
      jenis: 'pts',
      catatan: 'Pelaksanaan ujian menggunakan LJK EduMuria.',
      npsn: DEMO_SCHOOLS[0].npsn,
    },
    {
      id: 'dummy-kaldik-2',
      awal: isoDateDaysAgo(-12),
      akhir: isoDateDaysAgo(-12),
      judul: 'Rapat Koordinasi KKG Gugus Kota Kudus',
      jenis: 'other',
      catatan: 'Penyusunan RPM Pembelajaran Mendalam bersama.',
      npsn: DEMO_SCHOOLS[0].npsn,
    },
  ]
  for (const ev of kaldikEvents) {
    batch.set(doc(firestore, 'kaldik_events', ev.id), {
      ...ev,
      isDummy: true,
      createdBy: adminUid,
      createdAt: serverTimestamp(),
    })
  }

  batch.set(doc(firestore, 'ljk_templates', 'dummy-ljk-pabrikan-1'), {
    nama: 'Contoh LJK Pabrikan 25 Soal (A–D)',
    npsn: DEMO_SCHOOLS[0].npsn,
    mode: 'pabrikan',
    jumlahSoal: 25,
    opsiCount: 4,
    kolomCount: 2,
    gridBounds: { x: 0.1, y: 0.25, width: 0.8, height: 0.62 },
    isDummy: true,
    createdBy: adminUid,
    createdAt: serverTimestamp(),
  })

  await batch.commit()

  return {
    users: demoUsers.length,
    students: studentSeeds.length,
    schedules: schedules.length,
    attendance: attRecords.length,
    journals: journals.length,
    books: books.length,
    rpm: rpms.length,
    questions: questions.length,
    grades: summativeList.length,
    formative: formativeList.length,
    announcements: announcements.length,
    kaldik: kaldikEvents.length,
    ljkTemplates: 1,
  }
}

const DUMMY_COLLECTIONS = [
  'users',
  'students',
  'class_schedules',
  'attendance',
  'journals',
  'class_books',
  'rpm_modules',
  'question_bank',
  'grades',
  'formative_grades',
  'announcements',
  'kaldik_events',
  'ljk_templates',
  'student_faces',
] as const

export async function clearAllDummyData(): Promise<number> {
  const firestore = assertDb()
  let deleted = 0

  for (const colName of DUMMY_COLLECTIONS) {
    const snap = await getDocs(
      query(collection(firestore, colName), where('isDummy', '==', true)),
    )
    if (snap.empty) continue
    const batch = writeBatch(firestore)
    snap.docs.forEach((d) => {
      batch.delete(d.ref)
      deleted += 1
    })
    await batch.commit()
  }

  return deleted
}
