import { jsPDF } from 'jspdf'
import QRCode from 'qrcode'
import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react'
import type { UserProfile } from '../../types/muria'
import type { Student } from '../../types/student'
import { Icon } from '../ui/Icon'
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input, Select } from '../ui/primitives'

interface KartuSiswaModuleProps {
  profile: UserProfile
  students: Student[]
  onUpdateStudentPhoto: (studentId: string, photoUrl: string) => Promise<void>
  onSaveSchoolLogo: (logoUrl: string) => Promise<void>
  onNotify: (text: string, tone?: 'success' | 'error') => void
}

function encodeStudentQrPayload(student: Student, fallbackNpsn = ''): string {
  const npsn = (student.npsn || fallbackNpsn || 'EDUMURIA').trim()
  return `EDUMURIA|v1|${npsn}|${student.id}|${student.nis}`
}

async function compressImageFile(file: File, maxW: number, maxH: number): Promise<string> {
  const bitmapUrl = URL.createObjectURL(file)
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image()
      el.onload = () => resolve(el)
      el.onerror = () => reject(new Error('Gagal membaca file gambar.'))
      el.src = bitmapUrl
    })
    const scale = Math.min(maxW / img.width, maxH / img.height, 1)
    const w = Math.max(1, Math.round(img.width * scale))
    const h = Math.max(1, Math.round(img.height * scale))
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Canvas tidak tersedia.')
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, w, h)
    ctx.drawImage(img, 0, 0, w, h)
    return canvas.toDataURL('image/jpeg', 0.82)
  } finally {
    URL.revokeObjectURL(bitmapUrl)
  }
}

export function KartuSiswaModule({
  profile,
  students,
  onUpdateStudentPhoto,
  onSaveSchoolLogo,
  onNotify,
}: KartuSiswaModuleProps) {
  const [search, setSearch] = useState('')
  const [kelasFilter, setKelasFilter] = useState('ALL')
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [previewStudentId, setPreviewStudentId] = useState<string>('')
  const [cardSide, setCardSide] = useState<'front' | 'back'>('front')
  const [qrMap, setQrMap] = useState<Record<string, string>>({})
  const [schoolLogo, setSchoolLogo] = useState<string>(profile.schoolLogoUrl || '')
  const [kepsekName, setKepsekName] = useState('Kepala Sekolah')
  const [validYear, setValidYear] = useState('TA 2026 / 2027')
  const [exportingPdf, setExportingPdf] = useState(false)
  const [uploadingPhotoFor, setUploadingPhotoFor] = useState<string | null>(null)
  const photoInputRef = useRef<HTMLInputElement | null>(null)
  const logoInputRef = useRef<HTMLInputElement | null>(null)

  const classes = useMemo(
    () => Array.from(new Set(students.map((s) => s.kelas).filter(Boolean))).sort(),
    [students],
  )

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase()
    return students.filter((s) => {
      if (kelasFilter !== 'ALL' && s.kelas !== kelasFilter) return false
      if (!q) return true
      return (
        s.nama.toLowerCase().includes(q) ||
        s.nis.toLowerCase().includes(q) ||
        s.kelas.toLowerCase().includes(q)
      )
    })
  }, [students, search, kelasFilter])

  const previewStudent = useMemo(
    () =>
      filteredStudents.find((s) => s.id === previewStudentId) ??
      students.find((s) => s.id === previewStudentId) ??
      filteredStudents[0] ??
      students[0] ??
      null,
    [filteredStudents, students, previewStudentId],
  )

  useEffect(() => {
    if (!previewStudent) return
    const payload = encodeStudentQrPayload(previewStudent, profile.npsn)
    if (qrMap[previewStudent.id]) return
    let active = true
    QRCode.toDataURL(payload, { width: 220, margin: 1, errorCorrectionLevel: 'M' })
      .then((url) => {
        if (active) {
          setQrMap((prev) => ({ ...prev, [previewStudent.id]: url }))
        }
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [previewStudent, profile.npsn, qrMap])

  function toggleSelect(id: string) {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  }

  function selectAllFiltered() {
    if (selectedIds.length === filteredStudents.length) {
      setSelectedIds([])
    } else {
      setSelectedIds(filteredStudents.map((s) => s.id))
    }
  }

  async function handleStudentPhotoChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file || !uploadingPhotoFor) return
    try {
      const dataUrl = await compressImageFile(file, 220, 280)
      await onUpdateStudentPhoto(uploadingPhotoFor, dataUrl)
      onNotify('Foto siswa berhasil disimpan ke kartu pelajar.')
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal memproses foto siswa.', 'error')
    } finally {
      setUploadingPhotoFor(null)
    }
  }

  async function handleLogoChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    try {
      const dataUrl = await compressImageFile(file, 160, 160)
      setSchoolLogo(dataUrl)
      await onSaveSchoolLogo(dataUrl)
      onNotify('Logo sekolah berhasil diperbarui untuk cetak kartu.')
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal memuat logo sekolah.', 'error')
    }
  }

  async function handleExportBatchPdf() {
    const targets =
      selectedIds.length > 0
        ? students.filter((s) => selectedIds.includes(s.id))
        : filteredStudents
    if (targets.length === 0) {
      onNotify('Pilih minimal 1 siswa untuk mencetak kartu.', 'error')
      return
    }
    setExportingPdf(true)
    try {
      // CR80 KTP dimensions: 85.6mm x 53.98mm -> 2 columns x 4 rows = 8 cards per A4 page
      const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
      const cardW = 85.6
      const cardH = 54.0
      const gapX = 10
      const gapY = 10
      const marginX = (210 - (cardW * 2 + gapX)) / 2
      const marginY = (297 - (cardH * 4 + gapY * 3)) / 2
      const perPage = 8

      const qrUrls: Record<string, string> = { ...qrMap }
      for (const s of targets) {
        if (!qrUrls[s.id]) {
          qrUrls[s.id] = await QRCode.toDataURL(encodeStudentQrPayload(s, profile.npsn), {
            width: 220,
            margin: 1,
            errorCorrectionLevel: 'M',
          })
        }
      }

      const schoolName = (profile.namaSekolah || 'SEKOLAH EDUMURIA').toUpperCase()
      const schoolSub = `NPSN ${profile.npsn || '—'}${profile.kecamatan ? ` · Kec. ${profile.kecamatan}` : ''} · ${validYear}`

      const drawCropMarks = (x: number, y: number) => {
        doc.setDrawColor(180, 180, 180)
        doc.setLineWidth(0.15)
        const m = 2.2
        doc.line(x - m, y, x - 0.5, y)
        doc.line(x, y - m, x, y - 0.5)
        doc.line(x + cardW + 0.5, y, x + cardW + m, y)
        doc.line(x + cardW, y - m, x + cardW, y - 0.5)
        doc.line(x - m, y + cardH, x - 0.5, y + cardH)
        doc.line(x, y + cardH + 0.5, x, y + cardH + m)
        doc.line(x + cardW + 0.5, y + cardH, x + cardW + m, y + cardH)
        doc.line(x + cardW, y + cardH + 0.5, x + cardW, y + cardH + m)
      }

      for (let pageStart = 0; pageStart < targets.length; pageStart += perPage) {
        const chunk = targets.slice(pageStart, pageStart + perPage)
        if (pageStart > 0) doc.addPage()

        // FRONT SHEET
        doc.setFontSize(7.5)
        doc.setTextColor(110)
        doc.text(
          `EduMuria · Kartu Pelajar CR80 (Sisi Depan) · Halaman ${Math.floor(pageStart / perPage) + 1}`,
          marginX,
          marginY - 4,
        )

        chunk.forEach((student, idx) => {
          const col = idx % 2
          const row = Math.floor(idx / 2)
          const x = marginX + col * (cardW + gapX)
          const y = marginY + row * (cardH + gapY)

          drawCropMarks(x, y)

          // Card border
          doc.setDrawColor(20, 20, 20)
          doc.setLineWidth(0.35)
          doc.setFillColor(255, 255, 255)
          doc.roundedRect(x, y, cardW, cardH, 2.5, 2.5, 'FD')

          // Black header bar
          doc.setFillColor(12, 12, 12)
          doc.roundedRect(x, y, cardW, 12.5, 2.5, 2.5, 'F')
          doc.rect(x, y + 9, cardW, 3.5, 'F')

          // School Logo
          if (schoolLogo) {
            try {
              doc.addImage(schoolLogo, 'JPEG', x + 2.8, y + 2.2, 8, 8)
            } catch {
              // ignore invalid image
            }
          }

          const titleX = schoolLogo ? x + 12.5 : x + 3.5
          doc.setTextColor(255, 255, 255)
          doc.setFont('helvetica', 'bold')
          doc.setFontSize(7.2)
          doc.text(schoolName.slice(0, 34), titleX, y + 5.6)
          doc.setFont('helvetica', 'normal')
          doc.setFontSize(5.5)
          doc.text(schoolSub, titleX, y + 9.4)
          doc.setFontSize(5.2)
          doc.text('KARTU PELAJAR', x + cardW - 3, y + 5.6, { align: 'right' })

          // Student Photo box (left)
          const photoX = x + 3.2
          const photoY = y + 15.5
          const photoW = 19
          const photoH = 24
          doc.setDrawColor(200)
          doc.setFillColor(244, 244, 245)
          doc.roundedRect(photoX, photoY, photoW, photoH, 1.5, 1.5, 'FD')
          if (student.photoUrl) {
            try {
              doc.addImage(student.photoUrl, 'JPEG', photoX + 0.3, photoY + 0.3, photoW - 0.6, photoH - 0.6)
            } catch {
              // fallback initials below
            }
          } else {
            doc.setTextColor(60)
            doc.setFont('helvetica', 'bold')
            doc.setFontSize(12)
            const initials = student.nama
              .split(' ')
              .slice(0, 2)
              .map((w) => w[0]?.toUpperCase() ?? '')
              .join('')
            doc.text(initials || 'S', photoX + photoW / 2, photoY + 13.5, { align: 'center' })
          }

          // Student Details (middle)
          const infoX = x + 24.5
          doc.setTextColor(12)
          doc.setFont('helvetica', 'bold')
          doc.setFontSize(8.2)
          doc.text(student.nama.slice(0, 26), infoX, y + 19.5)

          doc.setFont('helvetica', 'normal')
          doc.setFontSize(6.2)
          doc.setTextColor(70)
          doc.text(`NIS / NISN : ${student.nis}`, infoX, y + 24.2)
          doc.text(`Kelas       : ${student.kelas}`, infoX, y + 28.0)
          doc.text(
            `JK / Lahir  : ${student.jenisKelamin === 'L' ? 'Laki-laki' : 'Perempuan'}${student.tanggalLahir ? ` · ${student.tanggalLahir}` : ''}`,
            infoX,
            y + 31.8,
          )
          doc.text(`Status      : ${student.status}`, infoX, y + 35.6)

          // QR Code (right)
          const qrX = x + cardW - 22.5
          const qrY = y + 16.2
          if (qrUrls[student.id]) {
            doc.addImage(qrUrls[student.id], 'PNG', qrX, qrY, 19.5, 19.5)
          }
          doc.setFontSize(4.8)
          doc.setTextColor(100)
          doc.text('SCAN ABSENSI', qrX + 9.75, qrY + 21.5, { align: 'center' })

          // Bottom bar
          doc.setDrawColor(230)
          doc.line(x + 3, y + cardH - 8.5, x + cardW - 3, y + cardH - 8.5)
          doc.setFontSize(5.4)
          doc.setTextColor(90)
          doc.text(
            `Berlaku selama menjadi peserta didik aktif · ${student.namaSekolah || profile.namaSekolah || 'EduMuria'}`,
            x + 3.2,
            y + cardH - 4.2,
          )
        })

        // BACK SHEET (mirrored column order so duplex print aligns!)
        doc.addPage()
        doc.setFontSize(7.5)
        doc.setTextColor(110)
        doc.text(
          `EduMuria · Kartu Pelajar CR80 (Sisi Belakang — Cetak Bolak-Balik) · Halaman ${Math.floor(pageStart / perPage) + 1}`,
          marginX,
          marginY - 4,
        )

        chunk.forEach((student, idx) => {
          const origCol = idx % 2
          const col = origCol === 0 ? 1 : 0 // mirror for duplex flip on long edge
          const row = Math.floor(idx / 2)
          const x = marginX + col * (cardW + gapX)
          const y = marginY + row * (cardH + gapY)

          drawCropMarks(x, y)
          doc.setDrawColor(20, 20, 20)
          doc.setLineWidth(0.35)
          doc.setFillColor(250, 250, 250)
          doc.roundedRect(x, y, cardW, cardH, 2.5, 2.5, 'FD')

          doc.setTextColor(12)
          doc.setFont('helvetica', 'bold')
          doc.setFontSize(7)
          doc.text('KETENTUAN PENGGUNAAN KARTU', x + 4, y + 7.5)
          doc.setDrawColor(215)
          doc.line(x + 4, y + 9.5, x + cardW - 4, y + 9.5)

          doc.setFont('helvetica', 'normal')
          doc.setFontSize(5.7)
          doc.setTextColor(65)
          const rules = [
            '1. Kartu wajib dibawa setiap hari sekolah untuk absensi QR & layanan sekolah.',
            '2. Kartu bersifat pribadi dan tidak dapat dipindahtangankan.',
            '3. Bila menemukan kartu ini harap mengembalikan ke kantor tata usaha sekolah.',
          ]
          rules.forEach((r, i) => {
            doc.text(r, x + 4, y + 13.8 + i * 3.8, { maxWidth: cardW - 8 })
          })

          doc.setDrawColor(225)
          doc.line(x + 4, y + 27.5, x + cardW - 4, y + 27.5)

          doc.setFontSize(5.8)
          doc.setTextColor(35)
          doc.text(`Wali Murid : ${student.namaWali || '—'}`, x + 4, y + 32)
          doc.text(`Kontak     : ${student.telepon || '—'}`, x + 4, y + 35.8)
          doc.text(`Alamat     : ${(student.alamat || profile.alamatSekolah || '—').slice(0, 42)}`, x + 4, y + 39.6)

          // Signature block right
          doc.setFontSize(5.5)
          doc.setTextColor(80)
          doc.text(`${profile.kecamatan || 'EduMuria'}, ${validYear}`, x + cardW - 4, y + 33, { align: 'right' })
          doc.setFont('helvetica', 'bold')
          doc.setTextColor(15)
          doc.text(kepsekName, x + cardW - 4, y + 47, { align: 'right' })
          doc.setFont('helvetica', 'normal')
          doc.setFontSize(5)
          doc.setTextColor(100)
          doc.text('EduMuria Verified ID', x + 4, y + 49)
        })
      }

      doc.save(`kartu-siswa-cr80-${kelasFilter === 'ALL' ? 'semua' : kelasFilter}.pdf`)
      onNotify(`Berhasil mengunduh PDF ${targets.length} Kartu Siswa (depan & belakang, CR80 A4).`)
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal membuat PDF kartu siswa.', 'error')
    } finally {
      setExportingPdf(false)
    }
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <input
        ref={photoInputRef}
        type="file"
        accept="image/*"
        capture="user"
        onChange={handleStudentPhotoChange}
        className="hidden"
      />
      <input
        ref={logoInputRef}
        type="file"
        accept="image/*"
        onChange={handleLogoChange}
        className="hidden"
      />

      <div className="flex flex-col gap-3 border-b border-[var(--color-line)] pb-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-1.5 text-xs font-semibold tracking-wider text-[var(--color-ink-subtle)] uppercase">
            <Icon name="idCard" size={14} />
            Identitas &amp; QR Absensi
          </div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[var(--color-ink)]">
            Generator Kartu Siswa QR (CR80)
          </h1>
          <p className="mt-1 text-sm text-[var(--color-ink-muted)]">
            Cetak kartu pelajar ukuran KTP depan-belakang lengkap foto siswa, logo sekolah, dan
            QR Code siap pindai di Kios Absensi (8 kartu/halaman A4).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => logoInputRef.current?.click()}
            className="min-h-[40px]"
          >
            <Icon name="camera" size={14} />
            {schoolLogo ? 'Ganti Logo Sekolah' : 'Unggah Logo Sekolah'}
          </Button>
          <Button
            size="sm"
            disabled={exportingPdf || filteredStudents.length === 0}
            onClick={() => void handleExportBatchPdf()}
            className="min-h-[40px]"
          >
            <Icon name="download" size={14} />
            {exportingPdf
              ? 'Menyusun PDF...'
              : `Unduh PDF A4 (${selectedIds.length > 0 ? selectedIds.length : filteredStudents.length} Kartu)`}
          </Button>
        </div>
      </div>

      {/* Live CR80 Interactive Preview + Print Options */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3">
            <div>
              <CardTitle>Pratinjau Kartu CR80 (85,6 × 54 mm)</CardTitle>
              <p className="mt-0.5 text-xs text-[var(--color-ink-subtle)]">
                {previewStudent
                  ? `${previewStudent.nama} · NIS ${previewStudent.nis}`
                  : 'Belum ada data siswa'}
              </p>
            </div>
            <div className="inline-flex rounded-lg border border-[var(--color-line)] bg-[var(--color-canvas)] p-0.5">
              {(['front', 'back'] as const).map((side) => (
                <button
                  key={side}
                  type="button"
                  onClick={() => setCardSide(side)}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                    cardSide === side
                      ? 'bg-[var(--color-brand)] text-[var(--color-brand-ink)]'
                      : 'text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
                  }`}
                >
                  {side === 'front' ? 'Depan' : 'Belakang'}
                </button>
              ))}
            </div>
          </CardHeader>

          <CardContent className="flex flex-col items-center gap-4">
            {previewStudent ? (
              <div className="w-full max-w-[440px]">
                {cardSide === 'front' ? (
                  <div className="aspect-[85.6/54] w-full overflow-hidden rounded-2xl border-2 border-neutral-900 bg-white text-neutral-950 shadow-md">
                    {/* Header */}
                    <div className="flex items-center justify-between bg-neutral-950 px-4 py-2.5 text-white">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <img
                          src={schoolLogo || '/favicon.svg'}
                          alt="Logo sekolah"
                          className="h-8 w-8 shrink-0 rounded-md bg-white object-contain p-0.5"
                        />
                        <div className="min-w-0">
                          <p className="truncate text-[11px] font-bold tracking-wide uppercase">
                            {previewStudent.namaSekolah || profile.namaSekolah || 'EduMuria'}
                          </p>
                          <p className="font-mono-num truncate text-[9px] text-neutral-300">
                            NPSN {previewStudent.npsn || profile.npsn || '—'} · {validYear}
                          </p>
                        </div>
                      </div>
                      <span className="shrink-0 rounded border border-white/25 px-1.5 py-0.5 text-[9px] font-semibold tracking-wider">
                        KARTU PELAJAR
                      </span>
                    </div>

                    {/* Body */}
                    <div className="grid grid-cols-12 items-center gap-3 p-3.5">
                      <div className="col-span-3">
                        <div className="relative flex aspect-[3/4] w-full items-center justify-center overflow-hidden rounded-lg border border-neutral-300 bg-neutral-100">
                          {previewStudent.photoUrl ? (
                            <img
                              src={previewStudent.photoUrl}
                              alt={previewStudent.nama}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <span className="text-lg font-bold text-neutral-500">
                              {previewStudent.nama
                                .split(' ')
                                .slice(0, 2)
                                .map((w) => w[0]?.toUpperCase() ?? '')
                                .join('')}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="col-span-6 space-y-1 text-[11px]">
                        <p className="truncate text-sm font-bold text-neutral-950">
                          {previewStudent.nama}
                        </p>
                        <p className="font-mono-num text-[10px] text-neutral-700">
                          NIS: <strong>{previewStudent.nis}</strong>
                        </p>
                        <p className="text-[10px] text-neutral-700">
                          Kelas: <strong>{previewStudent.kelas}</strong>
                        </p>
                        <p className="text-[10px] text-neutral-600">
                          {previewStudent.jenisKelamin === 'L' ? 'Laki-laki' : 'Perempuan'}
                          {previewStudent.tanggalLahir ? ` · ${previewStudent.tanggalLahir}` : ''}
                        </p>
                        <span className="inline-block rounded bg-neutral-900 px-1.5 py-0.5 text-[9px] font-semibold text-white">
                          {previewStudent.status}
                        </span>
                      </div>

                      <div className="col-span-3 flex flex-col items-center">
                        {qrMap[previewStudent.id] ? (
                          <img
                            src={qrMap[previewStudent.id]}
                            alt={`QR ${previewStudent.nama}`}
                            className="h-20 w-20 rounded border border-neutral-200 p-0.5"
                          />
                        ) : (
                          <div className="h-20 w-20 animate-pulse rounded bg-neutral-200" />
                        )}
                        <span className="mt-1 text-[8px] font-semibold tracking-wider text-neutral-500">
                          SCAN ABSENSI
                        </span>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="flex aspect-[85.6/54] w-full flex-col justify-between rounded-2xl border-2 border-neutral-900 bg-neutral-50 p-4 text-neutral-900 shadow-md">
                    <div>
                      <p className="border-b border-neutral-300 pb-1.5 text-[10px] font-bold tracking-wider uppercase">
                        Ketentuan Penggunaan Kartu
                      </p>
                      <ol className="mt-2 list-decimal space-y-1 pl-3.5 text-[10px] leading-snug text-neutral-700">
                        <li>Wajib dibawa setiap hari untuk absensi QR dan layanan sekolah.</li>
                        <li>Kartu bersifat pribadi dan tidak dapat dipindahtangankan.</li>
                        <li>Bila menemukan kartu ini, mohon kembalikan ke kantor sekolah.</li>
                      </ol>
                    </div>

                    <div className="flex items-end justify-between border-t border-neutral-300 pt-2.5 text-[10px]">
                      <div className="space-y-0.5 text-neutral-700">
                        <p>
                          <strong>Wali:</strong> {previewStudent.namaWali || '—'}
                        </p>
                        <p>
                          <strong>Kontak:</strong> {previewStudent.telepon || '—'}
                        </p>
                        <p className="max-w-[200px] truncate">
                          <strong>Alamat:</strong> {previewStudent.alamat || profile.alamatSekolah || '—'}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-[9px] text-neutral-500">{profile.kecamatan || 'EduMuria'}, {validYear}</p>
                        <p className="mt-4 font-bold text-neutral-900">{kepsekName}</p>
                      </div>
                    </div>
                  </div>
                )}

                <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setUploadingPhotoFor(previewStudent.id)
                      photoInputRef.current?.click()
                    }}
                  >
                    <Icon name="camera" size={14} />
                    {previewStudent.photoUrl ? 'Ganti Foto Siswa' : 'Pasang Foto Siswa'}
                  </Button>
                </div>
              </div>
            ) : (
              <p className="py-10 text-sm text-[var(--color-ink-subtle)]">
                Tambahkan siswa di Administrasi Kelas atau muat Data Contoh di Super Admin.
              </p>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>Pengaturan Cetak Kartu</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3.5">
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">
                Tahun Ajaran / Masa Berlaku
              </label>
              <Input value={validYear} onChange={(e) => setValidYear(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">
                Nama Pejabat Penanda Tangan (Sisi Belakang)
              </label>
              <Input value={kepsekName} onChange={(e) => setKepsekName(e.target.value)} />
            </div>
            <div className="rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] p-3.5 text-xs leading-relaxed text-[var(--color-ink-muted)]">
              <p className="font-semibold text-[var(--color-ink)]">Tips Cetak Bolak-Balik</p>
              <ul className="mt-1.5 list-disc space-y-1 pl-4">
                <li>Gunakan kertas PVC / Art Paper 260gsm ukuran A4.</li>
                <li>Cetak dengan skala <strong>100% (Actual Size)</strong>, flip on long edge.</li>
                <li>Garis potong tipis sudah disiapkan otomatis di setiap sudut kartu.</li>
              </ul>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Student Selector Table */}
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-1 flex-col gap-2 sm:flex-row">
            <Input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama atau NIS siswa..."
              className="sm:max-w-xs"
            />
            <Select
              value={kelasFilter}
              onChange={(e) => setKelasFilter(e.target.value)}
              className="sm:w-44"
            >
              <option value="ALL">Semua Kelas ({students.length})</option>
              {classes.map((k) => (
                <option key={k} value={k}>
                  {k}
                </option>
              ))}
            </Select>
          </div>
          <Button variant="outline" size="sm" onClick={selectAllFiltered}>
            {selectedIds.length === filteredStudents.length && filteredStudents.length > 0
              ? 'Batal Pilih Semua'
              : `Pilih Semua (${filteredStudents.length})`}
          </Button>
        </CardHeader>

        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-y border-[var(--color-line)] bg-[var(--color-canvas)] text-[var(--color-ink-subtle)] uppercase">
                  <th className="w-10 px-4 py-3">Pilih</th>
                  <th className="px-4 py-3">Siswa</th>
                  <th className="px-4 py-3">NIS</th>
                  <th className="px-4 py-3">Kelas</th>
                  <th className="px-4 py-3">Foto</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-line)]">
                {filteredStudents.map((student) => {
                  const checked = selectedIds.includes(student.id)
                  const isPreview = previewStudent?.id === student.id
                  return (
                    <tr
                      key={student.id}
                      className={isPreview ? 'bg-[var(--color-surface-muted)]/60' : undefined}
                    >
                      <td className="px-4 py-2.5">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleSelect(student.id)}
                          aria-label={`Pilih kartu ${student.nama}`}
                          className="h-4 w-4 accent-[var(--color-brand)]"
                        />
                      </td>
                      <td className="px-4 py-2.5 font-semibold text-[var(--color-ink)]">
                        {student.nama}
                        {student.isDummy && (
                          <Badge variant="outline" className="ml-2 text-[10px]">
                            Data Contoh
                          </Badge>
                        )}
                      </td>
                      <td className="font-mono-num px-4 py-2.5 text-[var(--color-ink-muted)]">
                        {student.nis}
                      </td>
                      <td className="px-4 py-2.5">{student.kelas}</td>
                      <td className="px-4 py-2.5">
                        {student.photoUrl ? (
                          <Badge variant="default">Ada Foto</Badge>
                        ) : (
                          <Badge variant="outline">Inisial</Badge>
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setPreviewStudentId(student.id)}
                          >
                            Pratinjau
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setUploadingPhotoFor(student.id)
                              photoInputRef.current?.click()
                            }}
                          >
                            <Icon name="camera" size={13} />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
                {filteredStudents.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-[var(--color-ink-subtle)]">
                      Tidak ada siswa yang sesuai pencarian.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
