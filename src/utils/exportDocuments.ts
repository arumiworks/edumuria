import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'
import * as XLSX from 'xlsx'
import type { ClassBookEntry, FormativeGradeRecord } from '../types/books'
import type {
  AttendanceRecord,
  GradeRecord,
  QuestionItem,
  RpmModule,
  TeachingJournal,
  UserProfile,
} from '../types/muria'
import type { Student, StudentInput, StudentStatus } from '../types/student'

function stampDate(): string {
  return new Date().toISOString().slice(0, 10)
}

function safeFileSlug(text: string): string {
  return (
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'dokumen'
  )
}

function buildWorkbookAndDownload(
  sheets: Array<{ name: string; rows: Record<string, string | number>[] }>,
  fileName: string,
) {
  const wb = XLSX.utils.book_new()
  for (const sheet of sheets) {
    const ws = XLSX.utils.json_to_sheet(
      sheet.rows.length > 0 ? sheet.rows : [{ Keterangan: 'Belum ada data tercatat' }],
    )
    const keys = sheet.rows.length > 0 ? Object.keys(sheet.rows[0]) : ['Keterangan']
    ws['!cols'] = keys.map((k) => {
      const maxLen = Math.max(
        k.length,
        ...sheet.rows.slice(0, 100).map((r) => String(r[k] ?? '').length),
      )
      return { wch: Math.min(Math.max(maxLen + 4, 12), 46) }
    })
    XLSX.utils.book_append_sheet(wb, ws, sheet.name.slice(0, 31))
  }
  XLSX.writeFile(wb, `${fileName}-${stampDate()}.xlsx`)
}

function createOfficialPdf(
  title: string,
  subtitle: string,
  profile?: Partial<UserProfile>,
  orientation: 'portrait' | 'landscape' = 'portrait',
): { doc: jsPDF; startY: number } {
  const doc = new jsPDF({ orientation, unit: 'mm', format: 'a4' })
  const pageWidth = doc.internal.pageSize.getWidth()

  // Crisp monochrome header bar
  doc.setFillColor(12, 12, 12)
  doc.rect(14, 12, 6, 14, 'F')

  doc.setTextColor(12, 12, 12)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(13)
  doc.text('EDUMURIA — PORTAL PENDIDIKAN KABUPATEN KUDUS', 23, 17.5)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.setTextColor(80, 80, 86)
  const schoolLine = [
    profile?.namaSekolah || 'Satuan Pendidikan Kabupaten Kudus',
    profile?.npsn ? `NPSN ${profile.npsn}` : '',
    profile?.kecamatan ? `Kec. ${profile.kecamatan}` : '',
  ]
    .filter(Boolean)
    .join(' · ')
  doc.text(schoolLine, 23, 22.5)
  doc.text(`Tanggal Cetak: ${stampDate()}`, pageWidth - 14, 17.5, { align: 'right' })

  doc.setDrawColor(210, 210, 215)
  doc.setLineWidth(0.4)
  doc.line(14, 29, pageWidth - 14, 29)

  doc.setTextColor(0, 0, 0)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(12)
  doc.text(title, 14, 36.5)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.setTextColor(82, 82, 91)
  doc.text(subtitle, 14, 41.5)

  return { doc, startY: 46 }
}

function appendSignatureFooter(doc: jsPDF, profile?: Partial<UserProfile>) {
  const pageWidth = doc.internal.pageSize.getWidth()
  const pageHeight = doc.internal.pageSize.getHeight()
  const lastY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable
    ?.finalY
  let y = (lastY ?? 80) + 14
  if (y > pageHeight - 36) {
    doc.addPage()
    y = 24
  }

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.setTextColor(40, 40, 44)
  doc.text(`Kudus, ${stampDate()}`, pageWidth - 65, y)
  doc.text(profile?.role || 'Guru Kelas', pageWidth - 65, y + 5)

  doc.setFont('helvetica', 'bold')
  doc.text(profile?.nama || '_______________________', pageWidth - 65, y + 22)
  if (profile?.nip) {
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.text(`NIP. ${profile.nip}`, pageWidth - 65, y + 26.5)
  }
}

export function exportStudentsExcel(students: Student[], profile?: Partial<UserProfile>) {
  const rows = students.map((s, idx) => ({
    No: idx + 1,
    'NIS / NISN': s.nis,
    'Nama Lengkap': s.nama,
    Kelas: s.kelas,
    'L/P': s.jenisKelamin,
    'Tanggal Lahir': s.tanggalLahir || '-',
    'Orang Tua / Wali': s.namaWali || '-',
    Telepon: s.telepon || '-',
    Alamat: s.alamat || '-',
    Status: s.status,
  }))
  buildWorkbookAndDownload(
    [{ name: 'Data Siswa', rows }],
    `edumuria-data-siswa-${safeFileSlug(profile?.namaSekolah || 'kudus')}`,
  )
}

export function exportStudentsPdf(students: Student[], profile?: Partial<UserProfile>) {
  const { doc, startY } = createOfficialPdf(
    'DAFTAR INDUK PESERTA DIDIK',
    `Total ${students.length} siswa tercatat · Aktif: ${students.filter((s) => s.status === 'Aktif').length}`,
    profile,
    'landscape',
  )
  autoTable(doc, {
    startY,
    head: [['No', 'NIS', 'Nama Lengkap', 'Kelas', 'L/P', 'Tgl Lahir', 'Wali', 'Telepon', 'Status']],
    body: students.map((s, idx) => [
      String(idx + 1),
      s.nis,
      s.nama,
      s.kelas,
      s.jenisKelamin,
      s.tanggalLahir || '-',
      s.namaWali || '-',
      s.telepon || '-',
      s.status,
    ]),
    styles: { fontSize: 8.5, cellPadding: 2.5, textColor: [20, 20, 22] },
    headStyles: { fillColor: [18, 18, 20], textColor: [255, 255, 255], fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [248, 248, 249] },
    theme: 'grid',
  })
  appendSignatureFooter(doc, profile)
  doc.save(`edumuria-data-siswa-${stampDate()}.pdf`)
}

export async function importStudentsFromExcel(file: File): Promise<StudentInput[]> {
  const buffer = await file.arrayBuffer()
  const wb = XLSX.read(buffer, { type: 'array' })
  const firstSheet = wb.Sheets[wb.SheetNames[0]]
  if (!firstSheet) return []
  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(firstSheet, {
    defval: '',
  })

  const parsed: StudentInput[] = []
  for (const row of rawRows) {
    const getVal = (...keys: string[]) => {
      for (const k of keys) {
        const match = Object.keys(row).find(
          (rk) => rk.trim().toLowerCase() === k.toLowerCase(),
        )
        if (match && String(row[match] ?? '').trim()) {
          return String(row[match]).trim()
        }
      }
      return ''
    }

    const nama = getVal('Nama Lengkap', 'Nama', 'Nama Siswa', 'nama')
    const nis = getVal('NIS / NISN', 'NIS', 'NISN', 'nis')
    if (!nama || !nis) continue

    const jkRaw = getVal('L/P', 'JK', 'Jenis Kelamin', 'jenisKelamin').toUpperCase()
    const statusRaw = getVal('Status', 'status')
    const validStatuses: StudentStatus[] = ['Aktif', 'Cuti', 'Lulus', 'Pindah']
    const status = validStatuses.includes(statusRaw as StudentStatus)
      ? (statusRaw as StudentStatus)
      : 'Aktif'

    parsed.push({
      nis,
      nama,
      kelas: getVal('Kelas', 'Rombel', 'kelas') || 'Kelas 1',
      jenisKelamin: jkRaw.startsWith('P') ? 'P' : 'L',
      tanggalLahir: getVal('Tanggal Lahir', 'Tgl Lahir', 'tanggalLahir'),
      namaWali: getVal('Orang Tua / Wali', 'Nama Wali', 'Wali', 'namaWali'),
      telepon: getVal('Telepon', 'HP', 'No HP', 'telepon'),
      alamat: getVal('Alamat', 'alamat'),
      status,
    })
  }
  return parsed
}

export function exportAttendanceExcel(
  attendance: AttendanceRecord[],
  students: Student[],
  profile?: Partial<UserProfile>,
) {
  const studentMap = new Map(students.map((s) => [s.id, s]))
  const rows: Record<string, string | number>[] = []
  for (const rec of attendance) {
    for (const [sid, status] of Object.entries(rec.entries)) {
      const s = studentMap.get(sid)
      rows.push({
        Tanggal: rec.tanggal,
        Kelas: rec.kelas,
        NIS: s?.nis || '-',
        'Nama Siswa': s?.nama || sid,
        Kehadiran: status,
      })
    }
  }
  buildWorkbookAndDownload(
    [{ name: 'Rekap Presensi', rows }],
    `edumuria-presensi-${safeFileSlug(profile?.namaSekolah || 'kudus')}`,
  )
}

export function exportJournalsExcel(
  journals: TeachingJournal[],
  profile?: Partial<UserProfile>,
) {
  const rows = journals.map((j, idx) => ({
    No: idx + 1,
    Tanggal: j.tanggal,
    Kelas: j.kelas,
    'Mata Pelajaran': j.mapel,
    Materi: j.materi,
    'Kegiatan Pembelajaran': j.kegiatan,
    Catatan: j.catatan || '-',
  }))
  buildWorkbookAndDownload(
    [{ name: 'Jurnal Mengajar', rows }],
    `edumuria-jurnal-${safeFileSlug(profile?.namaSekolah || 'kudus')}`,
  )
}

export function exportJournalsPdf(
  journals: TeachingJournal[],
  profile?: Partial<UserProfile>,
) {
  const { doc, startY } = createOfficialPdf(
    'JURNAL MENGAJAR HARIAN',
    `Total ${journals.length} catatan kegiatan pembelajaran`,
    profile,
    'landscape',
  )
  autoTable(doc, {
    startY,
    head: [['No', 'Tanggal', 'Kelas', 'Mapel', 'Materi', 'Kegiatan', 'Catatan']],
    body: journals.map((j, idx) => [
      String(idx + 1),
      j.tanggal,
      j.kelas,
      j.mapel,
      j.materi,
      j.kegiatan,
      j.catatan || '-',
    ]),
    styles: { fontSize: 8, cellPadding: 2.5, textColor: [20, 20, 22] },
    headStyles: { fillColor: [18, 18, 20], textColor: [255, 255, 255] },
    alternateRowStyles: { fillColor: [248, 248, 249] },
    theme: 'grid',
  })
  appendSignatureFooter(doc, profile)
  doc.save(`edumuria-jurnal-mengajar-${stampDate()}.pdf`)
}

export function exportClassBooksExcel(
  entries: ClassBookEntry[],
  bookTitle: string,
  profile?: Partial<UserProfile>,
) {
  const rows = entries.map((item, idx) => ({
    No: idx + 1,
    Tanggal: item.tanggal,
    Kelas: item.kelas,
    Judul: item.judul,
    'Subjek / Siswa': item.subjek || '-',
    Kategori: item.kategori || '-',
    Status: item.status || '-',
    Nominal: item.nominal ?? 0,
    Jumlah: item.jumlah ?? 0,
    Uraian: item.detail || '-',
    'Tindak Lanjut': item.tindakLanjut || '-',
  }))
  buildWorkbookAndDownload(
    [{ name: bookTitle.slice(0, 31), rows }],
    `edumuria-${safeFileSlug(bookTitle)}-${safeFileSlug(profile?.namaSekolah || 'kudus')}`,
  )
}

export function exportClassBooksPdf(
  entries: ClassBookEntry[],
  bookTitle: string,
  profile?: Partial<UserProfile>,
) {
  const { doc, startY } = createOfficialPdf(
    `BUKU ADMINISTRASI: ${bookTitle.toUpperCase()}`,
    `Total ${entries.length} catatan tersimpan`,
    profile,
    'landscape',
  )
  autoTable(doc, {
    startY,
    head: [['No', 'Tanggal', 'Kelas', 'Judul', 'Subjek', 'Kategori', 'Status', 'Uraian', 'Tindak Lanjut']],
    body: entries.map((item, idx) => [
      String(idx + 1),
      item.tanggal,
      item.kelas,
      item.judul,
      item.subjek || '-',
      item.kategori || '-',
      item.status || '-',
      item.detail || '-',
      item.tindakLanjut || '-',
    ]),
    styles: { fontSize: 8, cellPadding: 2.3, textColor: [20, 20, 22] },
    headStyles: { fillColor: [18, 18, 20], textColor: [255, 255, 255] },
    alternateRowStyles: { fillColor: [248, 248, 249] },
    theme: 'grid',
  })
  appendSignatureFooter(doc, profile)
  doc.save(`edumuria-${safeFileSlug(bookTitle)}-${stampDate()}.pdf`)
}

export function exportGradesExcel(
  grades: GradeRecord[],
  formativeGrades: FormativeGradeRecord[],
  profile?: Partial<UserProfile>,
) {
  const sumatifRows = grades.map((g, idx) => ({
    No: idx + 1,
    NIS: g.nis,
    'Nama Siswa': g.namaSiswa,
    Kelas: g.kelas,
    'Mata Pelajaran': g.mapel,
    Semester: g.semester,
    Formatif: g.formatif,
    Sumatif: g.sumatif,
    PTS: g.pts,
    PAS: g.pas,
    'Nilai Akhir': g.nilaiAkhir,
    Predikat: g.predikat,
  }))
  const formatifRows = formativeGrades.map((f, idx) => ({
    No: idx + 1,
    NIS: f.nis,
    'Nama Siswa': f.namaSiswa,
    Kelas: f.kelas,
    'Mata Pelajaran': f.mapel,
    Semester: f.semester,
    Target: f.targetKode,
    Materi: f.materi,
    Nilai: f.nilai,
    KKTP: f.kktp,
    Status: f.tuntas ? 'Tuntas' : 'Perlu Remedial',
    'Nilai Remedial': f.remedialNilai ?? '-',
    Catatan: f.catatan || '-',
  }))
  buildWorkbookAndDownload(
    [
      { name: 'Nilai Sumatif & Rapor', rows: sumatifRows },
      { name: 'Nilai Formatif TP', rows: formatifRows },
    ],
    `edumuria-penilaian-${safeFileSlug(profile?.namaSekolah || 'kudus')}`,
  )
}

export function exportGradesPdf(
  grades: GradeRecord[],
  profile?: Partial<UserProfile>,
) {
  const { doc, startY } = createOfficialPdf(
    'LEGER PENILAIAN SUMATIF & RAPOR (SANDI)',
    `Total ${grades.length} data nilai tersimpan`,
    profile,
    'landscape',
  )
  autoTable(doc, {
    startY,
    head: [['No', 'NIS', 'Nama Siswa', 'Kelas', 'Mapel', 'Sem', 'Form', 'Sum', 'PTS', 'PAS', 'Akhir', 'Pred']],
    body: grades.map((g, idx) => [
      String(idx + 1),
      g.nis,
      g.namaSiswa,
      g.kelas,
      g.mapel,
      g.semester,
      String(g.formatif),
      String(g.sumatif),
      String(g.pts),
      String(g.pas),
      String(g.nilaiAkhir),
      g.predikat,
    ]),
    styles: { fontSize: 8.5, cellPadding: 2.3, textColor: [20, 20, 22] },
    headStyles: { fillColor: [18, 18, 20], textColor: [255, 255, 255] },
    alternateRowStyles: { fillColor: [248, 248, 249] },
    theme: 'grid',
  })
  appendSignatureFooter(doc, profile)
  doc.save(`edumuria-leger-nilai-${stampDate()}.pdf`)
}

export function exportRpmPdf(module: RpmModule, profile?: Partial<UserProfile>) {
  const { doc, startY } = createOfficialPdf(
    `MODUL AJAR / RPM: ${module.judul}`,
    `${module.mapel} · ${module.fase} · Kelas ${module.kelas} · Alokasi ${module.alokasiWaktu}`,
    profile,
    'portrait',
  )
  autoTable(doc, {
    startY,
    head: [['Komponen Modul Ajar', 'Uraian']],
    body: [
      ['Judul / Materi Pokok', module.judul],
      ['Mata Pelajaran', module.mapel],
      ['Fase / Kelas', `${module.fase} / Kelas ${module.kelas}`],
      ['Alokasi Waktu', module.alokasiWaktu],
      ['Capaian Pembelajaran (CP)', module.capaianPembelajaran || '-'],
      ['Tujuan Pembelajaran (TP)', module.tujuanPembelajaran || '-'],
      ['Langkah Kegiatan Pembelajaran', module.langkahKegiatan || '-'],
      ['Asesmen & Refleksi', module.asesmen || '-'],
    ],
    columnStyles: { 0: { cellWidth: 50, fontStyle: 'bold' } },
    styles: { fontSize: 9, cellPadding: 3, textColor: [20, 20, 22] },
    headStyles: { fillColor: [18, 18, 20], textColor: [255, 255, 255] },
    alternateRowStyles: { fillColor: [248, 248, 249] },
    theme: 'grid',
  })
  appendSignatureFooter(doc, profile)
  doc.save(`edumuria-rpm-${safeFileSlug(module.judul)}-${stampDate()}.pdf`)
}

export function exportBankSoalPdf(
  questions: QuestionItem[],
  includeAnswers: boolean,
  profile?: Partial<UserProfile>,
) {
  const { doc, startY } = createOfficialPdf(
    includeAnswers ? 'BANK SOAL & KUNCI JAWABAN' : 'LEMBAR SOAL EVALUASI PESERTA DIDIK',
    `Jumlah butir soal: ${questions.length}`,
    profile,
    'portrait',
  )

  const body = questions.map((q, idx) => {
    const opsi =
      q.tipe === 'Pilihan Ganda'
        ? `\nA. ${q.opsiA}\nB. ${q.opsiB}\nC. ${q.opsiC}\nD. ${q.opsiD}`
        : ''
    const base = [
      String(idx + 1),
      `${q.mapel}\n${q.kelas} (${q.tingkat})`,
      `${q.pertanyaan}${opsi}`,
    ]
    if (includeAnswers) {
      base.push(`Kunci: ${q.kunci}\n${q.pembahasan || ''}`)
    }
    return base
  })

  autoTable(doc, {
    startY,
    head: includeAnswers
      ? [['No', 'Identitas', 'Butir Soal', 'Kunci & Pembahasan']]
      : [['No', 'Identitas', 'Butir Soal']],
    body,
    columnStyles: {
      0: { cellWidth: 10 },
      1: { cellWidth: 32 },
    },
    styles: { fontSize: 8.5, cellPadding: 2.8, textColor: [20, 20, 22] },
    headStyles: { fillColor: [18, 18, 20], textColor: [255, 255, 255] },
    alternateRowStyles: { fillColor: [248, 248, 249] },
    theme: 'grid',
  })
  appendSignatureFooter(doc, profile)
  doc.save(
    `edumuria-${includeAnswers ? 'kunci-soal' : 'lembar-soal'}-${stampDate()}.pdf`,
  )
}

export function exportKaldikExcel(
  events: Array<{ awal: string; akhir: string; judul: string; sumber: string; catatan?: string }>,
  profile?: Partial<UserProfile>,
) {
  const rows = events.map((ev, idx) => ({
    No: idx + 1,
    'Tanggal Mulai': ev.awal,
    'Tanggal Selesai': ev.akhir,
    Kegiatan: ev.judul,
    Kategori: ev.sumber,
    Catatan: ev.catatan || '-',
  }))
  buildWorkbookAndDownload(
    [{ name: 'Kalender Pendidikan', rows }],
    `edumuria-kaldik-${safeFileSlug(profile?.namaSekolah || 'kudus')}`,
  )
}

export function exportKaldikPdf(
  events: Array<{ awal: string; akhir: string; judul: string; sumber: string; catatan?: string }>,
  profile?: Partial<UserProfile>,
) {
  const { doc, startY } = createOfficialPdf(
    'KALENDER PENDIDIKAN & AGENDA SEKOLAH',
    `Total ${events.length} agenda terjadwal`,
    profile,
    'portrait',
  )
  autoTable(doc, {
    startY,
    head: [['No', 'Mulai', 'Selesai', 'Kegiatan / Agenda', 'Kategori']],
    body: events.map((ev, idx) => [
      String(idx + 1),
      ev.awal,
      ev.akhir,
      ev.judul,
      ev.sumber,
    ]),
    styles: { fontSize: 8.5, cellPadding: 2.5, textColor: [20, 20, 22] },
    headStyles: { fillColor: [18, 18, 20], textColor: [255, 255, 255] },
    alternateRowStyles: { fillColor: [248, 248, 249] },
    theme: 'grid',
  })
  appendSignatureFooter(doc, profile)
  doc.save(`edumuria-kalender-pendidikan-${stampDate()}.pdf`)
}
