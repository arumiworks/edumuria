import { jsPDF } from 'jspdf'
import QrScanner from 'qr-scanner'
import QRCode from 'qrcode'
import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react'
import type { FormativeGradeInput } from '../../types/books'
import type { LjkTemplateProfile, UserProfile } from '../../types/muria'
import type { Student } from '../../types/student'
import { Icon } from '../ui/Icon'
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input, Select } from '../ui/primitives'

interface ScannerLjkModuleProps {
  profile: UserProfile
  students: Student[]
  templates: LjkTemplateProfile[]
  onCreateTemplate: (
    input: Omit<LjkTemplateProfile, 'id' | 'createdAt' | 'createdBy'>,
  ) => Promise<void>
  onDeleteTemplate: (id: string) => Promise<void>
  onSaveFormative: (input: FormativeGradeInput) => Promise<void>
  onNotify: (text: string, tone?: 'success' | 'error') => void
}

type LjkTab = 'scan' | 'cetak' | 'kalibrasi'

interface DetectedAnswer {
  nomor: number
  detected: string // 'A'..'E' | '' | 'GANDA'
  ratios: number[]
  status: 'benar' | 'salah' | 'kosong' | 'ganda'
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E'] as const

const BUILTIN_TEMPLATES: LjkTemplateProfile[] = [
  {
    id: 'builtin-muria-20-4',
    nama: 'LJK Resmi EduMuria · 20 Soal (A–D)',
    mode: 'edumuria',
    jumlahSoal: 20,
    opsiCount: 4,
    kolomCount: 2,
    gridBounds: { x: 0.1, y: 0.28, width: 0.8, height: 0.56 },
    createdAt: null,
  },
  {
    id: 'builtin-muria-30-4',
    nama: 'LJK Resmi EduMuria · 30 Soal (A–D)',
    mode: 'edumuria',
    jumlahSoal: 30,
    opsiCount: 4,
    kolomCount: 2,
    gridBounds: { x: 0.1, y: 0.28, width: 0.8, height: 0.6 },
    createdAt: null,
  },
  {
    id: 'builtin-muria-40-5',
    nama: 'LJK Resmi EduMuria · 40 Soal (A–E)',
    mode: 'edumuria',
    jumlahSoal: 40,
    opsiCount: 5,
    kolomCount: 2,
    gridBounds: { x: 0.08, y: 0.27, width: 0.84, height: 0.62 },
    createdAt: null,
  },
  {
    id: 'builtin-muria-50-4',
    nama: 'LJK Resmi EduMuria · 50 Soal (A–D)',
    mode: 'edumuria',
    jumlahSoal: 50,
    opsiCount: 4,
    kolomCount: 2,
    gridBounds: { x: 0.08, y: 0.26, width: 0.84, height: 0.65 },
    createdAt: null,
  },
]

function computeBubbleCenter(
  qIndex: number,
  optIndex: number,
  template: Pick<LjkTemplateProfile, 'jumlahSoal' | 'opsiCount' | 'kolomCount' | 'gridBounds'>,
) {
  const perCol = Math.ceil(template.jumlahSoal / template.kolomCount)
  const col = Math.floor(qIndex / perCol)
  const row = qIndex % perCol

  const colW = template.gridBounds.width / template.kolomCount
  const colGap = template.kolomCount > 1 ? 0.04 : 0
  const innerColW = colW - colGap
  const numLabelOffset = innerColW * 0.18
  const optAreaW = innerColW - numLabelOffset
  const optStep = optAreaW / template.opsiCount
  const rowStep = template.gridBounds.height / perCol

  const cx =
    template.gridBounds.x +
    col * colW +
    numLabelOffset +
    (optIndex + 0.5) * optStep
  const cy = template.gridBounds.y + (row + 0.5) * rowStep
  const radius = Math.min(optStep, rowStep) * 0.34
  return { cx, cy, radius }
}

function analyzeLjkCanvas(
  canvas: HTMLCanvasElement,
  template: Pick<LjkTemplateProfile, 'jumlahSoal' | 'opsiCount' | 'kolomCount' | 'gridBounds'>,
  answerKey: string[],
  darkThreshold: number,
): DetectedAnswer[] {
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) return []
  const { width, height } = canvas
  const imgData = ctx.getImageData(0, 0, width, height)
  const pixels = imgData.data

  // Estimate global paper luminance from margins
  let lumSum = 0
  let lumCount = 0
  for (let y = 0; y < height; y += 8) {
    for (let x = 0; x < width; x += 8) {
      const idx = (y * width + x) * 4
      const lum = 0.299 * pixels[idx] + 0.587 * pixels[idx + 1] + 0.114 * pixels[idx + 2]
      lumSum += lum
      lumCount += 1
    }
  }
  const avgLum = lumCount > 0 ? lumSum / lumCount : 210
  const darkCutoff = Math.max(70, Math.min(185, avgLum * 0.68))

  const results: DetectedAnswer[] = []

  for (let q = 0; q < template.jumlahSoal; q++) {
    const ratios: number[] = []
    for (let o = 0; o < template.opsiCount; o++) {
      const { cx, cy, radius } = computeBubbleCenter(q, o, template)
      const px = Math.round(cx * width)
      const py = Math.round(cy * height)
      const r = Math.max(3, Math.round(radius * Math.min(width, height)))

      let dark = 0
      let total = 0
      for (let dy = -r; dy <= r; dy++) {
        const yy = py + dy
        if (yy < 0 || yy >= height) continue
        for (let dx = -r; dx <= r; dx++) {
          if (dx * dx + dy * dy > r * r) continue
          const xx = px + dx
          if (xx < 0 || xx >= width) continue
          const idx = (yy * width + xx) * 4
          const lum = 0.299 * pixels[idx] + 0.587 * pixels[idx + 1] + 0.114 * pixels[idx + 2]
          if (lum < darkCutoff) dark += 1
          total += 1
        }
      }
      ratios.push(total > 0 ? dark / total : 0)
    }

    const sorted = ratios
      .map((val, idx) => ({ val, idx }))
      .sort((a, b) => b.val - a.val)

    const best = sorted[0]
    const second = sorted[1] ?? { val: 0, idx: -1 }
    let detected = ''
    if (best.val >= darkThreshold) {
      if (second.val >= darkThreshold && best.val < second.val * 1.35) {
        detected = 'GANDA'
      } else {
        detected = OPTION_LETTERS[best.idx] ?? ''
      }
    }

    const key = (answerKey[q] ?? '').toUpperCase()
    const status: DetectedAnswer['status'] =
      detected === ''
        ? 'kosong'
        : detected === 'GANDA'
          ? 'ganda'
          : key && detected === key
            ? 'benar'
            : 'salah'

    results.push({ nomor: q + 1, detected, ratios, status })
  }

  return results
}

function drawOverlay(
  canvas: HTMLCanvasElement,
  img: HTMLImageElement,
  template: Pick<LjkTemplateProfile, 'jumlahSoal' | 'opsiCount' | 'kolomCount' | 'gridBounds'>,
  answers?: DetectedAnswer[],
) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height)

  // Outer calibrated grid rectangle
  ctx.strokeStyle = '#2563eb'
  ctx.lineWidth = 2
  ctx.setLineDash([6, 4])
  ctx.strokeRect(
    template.gridBounds.x * canvas.width,
    template.gridBounds.y * canvas.height,
    template.gridBounds.width * canvas.width,
    template.gridBounds.height * canvas.height,
  )
  ctx.setLineDash([])

  for (let q = 0; q < template.jumlahSoal; q++) {
    const ans = answers?.[q]
    for (let o = 0; o < template.opsiCount; o++) {
      const { cx, cy, radius } = computeBubbleCenter(q, o, template)
      const px = cx * canvas.width
      const py = cy * canvas.height
      const r = Math.max(4, radius * Math.min(canvas.width, canvas.height))
      const letter = OPTION_LETTERS[o]

      ctx.beginPath()
      ctx.arc(px, py, r, 0, Math.PI * 2)
      if (ans && ans.detected === letter) {
        ctx.strokeStyle = ans.status === 'benar' ? '#16a34a' : '#dc2626'
        ctx.lineWidth = 3
        ctx.fillStyle = ans.status === 'benar' ? 'rgba(22,163,74,0.28)' : 'rgba(220,38,38,0.28)'
        ctx.fill()
      } else if (ans && ans.status === 'ganda') {
        ctx.strokeStyle = '#d97706'
        ctx.lineWidth = 2
      } else {
        ctx.strokeStyle = 'rgba(37,99,235,0.45)'
        ctx.lineWidth = 1.2
      }
      ctx.stroke()
    }
  }
}

export function ScannerLjkModule({
  profile,
  students,
  templates,
  onCreateTemplate,
  onDeleteTemplate,
  onSaveFormative,
  onNotify,
}: ScannerLjkModuleProps) {
  const [tab, setTab] = useState<LjkTab>('scan')

  const allTemplates = useMemo(
    () => [...BUILTIN_TEMPLATES, ...templates],
    [templates],
  )

  // Scan state
  const [selectedTemplateId, setSelectedTemplateId] = useState(BUILTIN_TEMPLATES[0].id)
  const [keyText, setKeyText] = useState('ABCDABCDABCDABCDABCD')
  const [darkThreshold, setDarkThreshold] = useState(0.34)
  const [selectedStudentId, setSelectedStudentId] = useState('')
  const [mapel, setMapel] = useState('Matematika')
  const [semester, setSemester] = useState('Ganjil')
  const [targetKode, setTargetKode] = useState('TP1')
  const [materi, setMateri] = useState('Ulangan Harian LJK')
  const [answers, setAnswers] = useState<DetectedAnswer[]>([])
  const [loadedImage, setLoadedImage] = useState<HTMLImageElement | null>(null)
  const [savingGrade, setSavingGrade] = useState(false)
  const scanCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const scanFileRef = useRef<HTMLInputElement | null>(null)

  // Print LJK PDF state
  const [printExamTitle, setPrintExamTitle] = useState('PENILAIAN HARIAN / SUMATIF')
  const [printMapel, setPrintMapel] = useState('Matematika')
  const [printTemplateId, setPrintTemplateId] = useState(BUILTIN_TEMPLATES[0].id)
  const [printStudentId, setPrintStudentId] = useState('')

  // Calibration state (Pabrikan / Format Bebas)
  const [calName, setCalName] = useState('LJK Pabrikan Kertas Folio')
  const [calSoal, setCalSoal] = useState(25)
  const [calOpsi, setCalOpsi] = useState<4 | 5>(4)
  const [calKolom, setCalKolom] = useState(2)
  const [calBounds, setCalBounds] = useState({ x: 0.1, y: 0.26, width: 0.8, height: 0.62 })
  const [calImg, setCalImg] = useState<HTMLImageElement | null>(null)
  const [savingCal, setSavingCal] = useState(false)
  const calCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const calFileRef = useRef<HTMLInputElement | null>(null)

  const activeTemplate = useMemo(
    () => allTemplates.find((t) => t.id === selectedTemplateId) ?? BUILTIN_TEMPLATES[0],
    [allTemplates, selectedTemplateId],
  )

  const parsedKeys = useMemo(() => {
    const clean = keyText.toUpperCase().replace(/[^A-E]/g, '')
    return Array.from({ length: activeTemplate.jumlahSoal }, (_, i) => clean[i] ?? 'A')
  }, [keyText, activeTemplate.jumlahSoal])

  const summary = useMemo(() => {
    const total = activeTemplate.jumlahSoal
    const benar = answers.filter((a) => a.status === 'benar').length
    const salah = answers.filter((a) => a.status === 'salah').length
    const ganda = answers.filter((a) => a.status === 'ganda').length
    const kosong = answers.filter((a) => a.status === 'kosong').length
    const skor = total > 0 ? Math.round((benar / total) * 100) : 0
    return { total, benar, salah, ganda, kosong, skor }
  }, [answers, activeTemplate.jumlahSoal])

  // Re-run analysis when threshold / template / image changes
  useEffect(() => {
    if (!loadedImage || !scanCanvasRef.current) return
    const canvas = scanCanvasRef.current
    const targetW = 760
    const targetH = Math.round((loadedImage.height / loadedImage.width) * targetW)
    canvas.width = targetW
    canvas.height = targetH
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.drawImage(loadedImage, 0, 0, targetW, targetH)
    const detected = analyzeLjkCanvas(canvas, activeTemplate, parsedKeys, darkThreshold)
    setAnswers(detected)
    drawOverlay(canvas, loadedImage, activeTemplate, detected)
  }, [loadedImage, activeTemplate, parsedKeys, darkThreshold])

  // Redraw calibration preview
  useEffect(() => {
    if (!calImg || !calCanvasRef.current) return
    const canvas = calCanvasRef.current
    const targetW = 720
    const targetH = Math.round((calImg.height / calImg.width) * targetW)
    canvas.width = targetW
    canvas.height = targetH
    drawOverlay(canvas, calImg, {
      jumlahSoal: calSoal,
      opsiCount: calOpsi,
      kolomCount: calKolom,
      gridBounds: calBounds,
    })
  }, [calImg, calSoal, calOpsi, calKolom, calBounds])

  async function handleUploadLjkPhoto(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return

    // Try reading student QR code on the sheet automatically
    try {
      const qrResult = await QrScanner.scanImage(file, { returnDetailedScanResult: true })
      if (qrResult?.data?.startsWith('EDUMURIA|') || qrResult?.data?.startsWith('MURIAEDU|')) {
        const parts = qrResult.data.split('|')
        const sid = parts[3]
        const nis = parts[4]
        const matched =
          students.find((s) => s.id === sid) ??
          students.find((s) => s.nis === nis)
        if (matched) {
          setSelectedStudentId(matched.id)
          onNotify(`QR LJK terbaca otomatis: ${matched.nama} (${matched.kelas}).`)
        }
      }
    } catch {
      // LJK pabrikan / tanpa QR — lanjutkan normal
    }

    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      setLoadedImage(img)
      URL.revokeObjectURL(url)
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      onNotify('Gagal memuat gambar LJK.', 'error')
    }
    img.src = url
  }

  function handleUploadCalibrationPhoto(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      setCalImg(img)
      URL.revokeObjectURL(url)
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      onNotify('Gagal membaca foto LJK kosong.', 'error')
    }
    img.src = url
  }

  function handleManualOverride(nomor: number, letter: string) {
    setAnswers((prev) => {
      const next = prev.map((a) => {
        if (a.nomor !== nomor) return a
        const key = parsedKeys[nomor - 1] ?? ''
        const status: DetectedAnswer['status'] =
          letter === '' ? 'kosong' : key && letter === key ? 'benar' : 'salah'
        return { ...a, detected: letter, status }
      })
      if (loadedImage && scanCanvasRef.current) {
        drawOverlay(scanCanvasRef.current, loadedImage, activeTemplate, next)
      }
      return next
    })
  }

  async function handleSaveScoreToSandi() {
    const targetStudent = students.find((s) => s.id === selectedStudentId)
    if (!targetStudent) {
      onNotify('Pilih siswa terlebih dahulu sebelum menyimpan nilai.', 'error')
      return
    }
    setSavingGrade(true)
    try {
      await onSaveFormative({
        studentId: targetStudent.id,
        nis: targetStudent.nis,
        namaSiswa: targetStudent.nama,
        kelas: targetStudent.kelas,
        mapel: mapel.trim() || 'Umum',
        semester,
        targetKode,
        materi: `${materi.trim()} (${summary.benar}/${summary.total} benar)`,
        nilai: summary.skor,
        kktp: 75,
        catatan: `Hasil koreksi Scanner LJK (${activeTemplate.nama})`,
        npsn: targetStudent.npsn || profile.npsn,
      })
      onNotify(`Nilai ${targetStudent.nama} (${summary.skor}) berhasil masuk ke Penilaian (SANDI).`)
    } catch {
      // handleSaveFormative sudah menampilkan galat. Jangan tampilkan pesan sukses.
    } finally {
      setSavingGrade(false)
    }
  }

  async function handleExportLjkPdf() {
    const tpl =
      allTemplates.find((t) => t.id === printTemplateId) ?? BUILTIN_TEMPLATES[0]
    const targetStudent = students.find((s) => s.id === printStudentId)
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
    const W = 210
    const H = 297

    // 4 Corner fiducial markers (10x10mm solid black squares)
    const m = 10
    doc.setFillColor(0, 0, 0)
    doc.rect(8, 8, m, m, 'F')
    doc.rect(W - 18, 8, m, m, 'F')
    doc.rect(8, H - 18, m, m, 'F')
    doc.rect(W - 18, H - 18, m, m, 'F')

    // Header
    doc.setTextColor(0)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(13)
    doc.text(printExamTitle.toUpperCase(), W / 2, 16, { align: 'center' })
    doc.setFontSize(10)
    doc.setFont('helvetica', 'normal')
    doc.text(
      `${profile.namaSekolah || 'EduMuria'} · Mapel: ${printMapel}`,
      W / 2,
      22,
      { align: 'center' },
    )

    // Identity box
    doc.setDrawColor(40)
    doc.setLineWidth(0.35)
    doc.rect(20, 29, 132, 34)
    doc.setFontSize(9)
    doc.text(`Nama Siswa : ${targetStudent ? targetStudent.nama : '................................................'}`, 24, 37)
    doc.text(`NIS / NISN : ${targetStudent ? targetStudent.nis : '................................................'}`, 24, 44)
    doc.text(`Kelas      : ${targetStudent ? targetStudent.kelas : '.....................'}   Tanggal : ........................`, 24, 51)
    doc.setFontSize(7.5)
    doc.setTextColor(80)
    doc.text('Hitamkan penuh bulatan jawaban menggunakan pensil 2B atau pulpen hitam.', 24, 59)

    // Student QR Box right
    doc.rect(156, 29, 34, 34)
    if (targetStudent) {
      const qrPayload = `EDUMURIA|v1|${targetStudent.npsn || profile.npsn || 'EDUMURIA'}|${targetStudent.id}|${targetStudent.nis}`
      const qrData = await QRCode.toDataURL(qrPayload, { width: 180, margin: 1 })
      doc.addImage(qrData, 'PNG', 159, 31, 28, 28)
      doc.setFontSize(6.5)
      doc.text('QR IDENTITAS', 173, 61.5, { align: 'center' })
    } else {
      doc.setFontSize(7)
      doc.text('QR SISWA', 173, 47, { align: 'center' })
    }

    // Answer Grid matching exact normalized gridBounds!
    const gx = tpl.gridBounds.x * W
    const gy = tpl.gridBounds.y * H
    const gw = tpl.gridBounds.width * W
    const gh = tpl.gridBounds.height * H
    doc.setDrawColor(160)
    doc.rect(gx - 2, gy - 4, gw + 4, gh + 6)

    const letters = OPTION_LETTERS.slice(0, tpl.opsiCount)
    doc.setTextColor(0)
    for (let q = 0; q < tpl.jumlahSoal; q++) {
      const firstCenter = computeBubbleCenter(q, 0, tpl)
      const numX = firstCenter.cx * W - 9.5
      const numY = firstCenter.cy * H + 1.2
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(8.5)
      doc.text(`${String(q + 1).padStart(2, '0')}.`, numX, numY)

      for (let o = 0; o < tpl.opsiCount; o++) {
        const { cx, cy, radius } = computeBubbleCenter(q, o, tpl)
        const bx = cx * W
        const by = cy * H
        const br = Math.min(3.0, Math.max(2.1, radius * W * 0.42))
        doc.setDrawColor(25)
        doc.setLineWidth(0.3)
        doc.circle(bx, by, br, 'S')
        doc.setFont('helvetica', 'normal')
        doc.setFontSize(7)
        doc.text(letters[o], bx, by + 0.9, { align: 'center' })
      }
    }

    doc.setFontSize(7.5)
    doc.setTextColor(100)
    doc.text(`EduMuria LJK Resmi · ${tpl.nama}`, W / 2, H - 10, { align: 'center' })

    doc.save(`ljk-edumuria-${tpl.jumlahSoal}soal.pdf`)
    onNotify('Template PDF LJK resmi siap cetak berhasil diunduh.')
  }

  async function handleSaveCalibration() {
    if (!calName.trim()) {
      onNotify('Beri nama template LJK pabrikan terlebih dahulu.', 'error')
      return
    }
    setSavingCal(true)
    try {
      await onCreateTemplate({
        nama: calName.trim(),
        npsn: profile.npsn,
        mode: 'pabrikan',
        jumlahSoal: calSoal,
        opsiCount: calOpsi,
        kolomCount: calKolom,
        gridBounds: calBounds,
      })
      onNotify(`Kalibrasi "${calName}" disimpan dan siap digunakan untuk koreksi otomatis.`)
      setTab('scan')
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal menyimpan kalibrasi LJK.', 'error')
    } finally {
      setSavingCal(false)
    }
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <input
        ref={scanFileRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleUploadLjkPhoto}
        className="hidden"
      />
      <input
        ref={calFileRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleUploadCalibrationPhoto}
        className="hidden"
      />

      <div className="flex flex-col gap-3 border-b border-[var(--color-line)] pb-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-1.5 text-xs font-semibold tracking-wider text-[var(--color-ink-subtle)] uppercase">
            <Icon name="ljk" size={14} />
            Koreksi Lembar Jawab Otomatis
          </div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[var(--color-ink)]">
            Scanner Lembar Jawab (LJK)
          </h1>
          <p className="mt-1 text-sm text-[var(--color-ink-muted)]">
            Foto LJK resmi EduMuria maupun LJK pabrikan yang sudah dikalibrasi, periksa hasil
            secara visual, lalu simpan nilai langsung ke Penilaian (SANDI).
          </p>
        </div>

        <div className="inline-flex flex-wrap rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] p-1">
          {[
            { id: 'scan' as const, label: 'Pindai & Koreksi' },
            { id: 'cetak' as const, label: 'Cetak LJK EduMuria' },
            { id: 'kalibrasi' as const, label: `Kalibrasi Pabrikan (${templates.length})` },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`min-h-[38px] rounded-lg px-3 text-xs font-semibold transition ${
                tab === item.id
                  ? 'bg-[var(--color-brand)] text-[var(--color-brand-ink)]'
                  : 'text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {tab === 'scan' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Left: Setup & Photo */}
          <Card className="lg:col-span-5">
            <CardHeader>
              <CardTitle>Pengaturan Koreksi LJK</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">
                  Jenis / Template LJK
                </label>
                <Select
                  value={selectedTemplateId}
                  onChange={(e) => setSelectedTemplateId(e.target.value)}
                >
                  {allTemplates.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.nama} ({t.jumlahSoal} soal · A–{OPTION_LETTERS[t.opsiCount - 1]})
                    </option>
                  ))}
                </Select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">
                  Kunci Jawaban ({parsedKeys.length} nomor, tulis berurutan mis. ABCDABCD...)
                </label>
                <Input
                  value={keyText}
                  onChange={(e) => setKeyText(e.target.value.toUpperCase())}
                  placeholder="ABCDABCD..."
                  className="font-mono-num uppercase tracking-widest"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">
                    Siswa (otomatis jika ada QR)
                  </label>
                  <Select
                    value={selectedStudentId}
                    onChange={(e) => setSelectedStudentId(e.target.value)}
                  >
                    <option value="">-- Pilih Siswa --</option>
                    {students.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.nama} ({s.kelas})
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">
                    Mata Pelajaran
                  </label>
                  <Input value={mapel} onChange={(e) => setMapel(e.target.value)} />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">
                    Semester
                  </label>
                  <Select value={semester} onChange={(e) => setSemester(e.target.value)}>
                    <option value="Ganjil">Ganjil</option>
                    <option value="Genap">Genap</option>
                  </Select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">
                    Kode TP
                  </label>
                  <Select value={targetKode} onChange={(e) => setTargetKode(e.target.value)}>
                    {['TP1', 'TP2', 'TP3', 'TP4', 'TP5', 'TP6', 'TP7', 'TP8'].map((tp) => (
                      <option key={tp} value={tp}>
                        {tp}
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">
                    Kepekaan ({Math.round(darkThreshold * 100)}%)
                  </label>
                  <input
                    type="range"
                    min={0.18}
                    max={0.65}
                    step={0.02}
                    value={darkThreshold}
                    onChange={(e) => setDarkThreshold(Number(e.target.value))}
                    className="mt-2.5 w-full accent-[var(--color-brand)]"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">
                  Judul Ujian / Materi
                </label>
                <Input value={materi} onChange={(e) => setMateri(e.target.value)} />
              </div>

              <Button
                onClick={() => scanFileRef.current?.click()}
                className="min-h-[46px] w-full"
              >
                <Icon name="camera" size={16} />
                Foto / Unggah Lembar Jawab (LJK)
              </Button>
            </CardContent>
          </Card>

          {/* Right: Visual Verification & Score */}
          <Card className="lg:col-span-7">
            <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3">
              <CardTitle>Hasil Pindai &amp; Verifikasi Visual</CardTitle>
              {answers.length > 0 && (
                <Button
                  size="sm"
                  disabled={savingGrade}
                  onClick={() => void handleSaveScoreToSandi()}
                >
                  <Icon name="check" size={14} />
                  {savingGrade ? 'Menyimpan...' : `Simpan Nilai (${summary.skor}) ke SANDI`}
                </Button>
              )}
            </CardHeader>

            <CardContent className="space-y-4">
              {answers.length > 0 && (
                <div className="grid grid-cols-4 gap-2">
                  <div className="rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] p-3 text-center">
                    <p className="text-[11px] text-[var(--color-ink-subtle)]">Nilai</p>
                    <p className="font-mono-num text-xl font-bold text-[var(--color-ink)]">
                      {summary.skor}
                    </p>
                  </div>
                  <div className="rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] p-3 text-center">
                    <p className="text-[11px] text-[var(--color-ink-subtle)]">Benar</p>
                    <p className="font-mono-num text-xl font-bold text-emerald-600">
                      {summary.benar}
                    </p>
                  </div>
                  <div className="rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] p-3 text-center">
                    <p className="text-[11px] text-[var(--color-ink-subtle)]">Salah</p>
                    <p className="font-mono-num text-xl font-bold text-rose-600">
                      {summary.salah}
                    </p>
                  </div>
                  <div className="rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] p-3 text-center">
                    <p className="text-[11px] text-[var(--color-ink-subtle)]">Kosong/Ganda</p>
                    <p className="font-mono-num text-xl font-bold text-amber-600">
                      {summary.kosong + summary.ganda}
                    </p>
                  </div>
                </div>
              )}

              <div className="overflow-hidden rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)]">
                {loadedImage ? (
                  <canvas ref={scanCanvasRef} className="h-auto w-full" />
                ) : (
                  <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
                    <Icon name="ljk" size={34} className="text-[var(--color-ink-subtle)]" />
                    <p className="mt-3 text-sm font-semibold text-[var(--color-ink)]">
                      Belum ada foto LJK yang dipindai
                    </p>
                    <p className="mt-1 max-w-sm text-xs text-[var(--color-ink-muted)]">
                      Ambil foto tegak lurus di tempat terang agar keempat sudut LJK terlihat
                      jelas. Anda juga bisa mengetuk hasil per nomor untuk koreksi cepat.
                    </p>
                  </div>
                )}
              </div>

              {answers.length > 0 && (
                <div>
                  <p className="mb-2 text-xs font-semibold text-[var(--color-ink)]">
                    Rincian Jawaban (ketuk untuk ubah manual bila perlu)
                  </p>
                  <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 md:grid-cols-5">
                    {answers.map((ans) => (
                      <div
                        key={ans.nomor}
                        className="flex items-center justify-between rounded-lg border border-[var(--color-line)] bg-[var(--color-canvas)] px-2.5 py-1.5 text-xs"
                      >
                        <span className="font-mono-num text-[var(--color-ink-subtle)]">
                          #{ans.nomor}
                        </span>
                        <select
                          aria-label={`Jawaban nomor ${ans.nomor}`}
                          value={ans.detected === 'GANDA' ? '' : ans.detected}
                          onChange={(e) => handleManualOverride(ans.nomor, e.target.value)}
                          className="font-mono-num bg-transparent font-bold text-[var(--color-ink)] outline-none"
                        >
                          <option value="">—</option>
                          {OPTION_LETTERS.slice(0, activeTemplate.opsiCount).map((l) => (
                            <option key={l} value={l}>
                              {l}
                            </option>
                          ))}
                        </select>
                        <span
                          className={`text-[10px] font-bold ${
                            ans.status === 'benar'
                              ? 'text-emerald-600'
                              : ans.status === 'salah'
                                ? 'text-rose-600'
                                : 'text-amber-600'
                          }`}
                        >
                          {ans.status === 'benar' ? '✓' : ans.status === 'salah' ? '✕' : '!'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {tab === 'cetak' && (
        <Card className="max-w-2xl">
          <CardHeader>
            <CardTitle>Cetak Lembar Jawab Resmi EduMuria (PDF A4)</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-xs leading-relaxed text-[var(--color-ink-muted)]">
              Lembar jawab ini dilengkapi 4 penanda sudut hitam &amp; QR identitas siswa sehingga
              hasil pindai di HP menjadi paling cepat dan akurat.
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">
                  Judul Ujian
                </label>
                <Input
                  value={printExamTitle}
                  onChange={(e) => setPrintExamTitle(e.target.value)}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">
                  Mata Pelajaran
                </label>
                <Input value={printMapel} onChange={(e) => setPrintMapel(e.target.value)} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">
                  Jumlah Soal &amp; Opsi
                </label>
                <Select
                  value={printTemplateId}
                  onChange={(e) => setPrintTemplateId(e.target.value)}
                >
                  {BUILTIN_TEMPLATES.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.nama}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">
                  QR Identitas Siswa (Opsional)
                </label>
                <Select
                  value={printStudentId}
                  onChange={(e) => setPrintStudentId(e.target.value)}
                >
                  <option value="">Kosongkan (untuk fotokopi massal)</option>
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.nama} ({s.kelas} · {s.nis})
                    </option>
                  ))}
                </Select>
              </div>
            </div>
            <Button onClick={() => void handleExportLjkPdf()} className="min-h-[44px]">
              <Icon name="download" size={15} />
              Unduh PDF LJK Siap Cetak
            </Button>
          </CardContent>
        </Card>
      )}

      {tab === 'kalibrasi' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <Card className="lg:col-span-5">
            <CardHeader>
              <CardTitle>Kalibrasi LJK Pabrikan / Format Bebas</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3.5">
              <p className="text-xs leading-relaxed text-[var(--color-ink-muted)]">
                Unggah foto 1 lembar LJK kosong dari penerbit/pabrikan, lalu geser kotak biru agar
                lingkaran pas tepat di atas bulatan jawaban. Cukup sekali kalibrasi per jenis LJK!
              </p>

              <Button
                variant="outline"
                onClick={() => calFileRef.current?.click()}
                className="min-h-[44px] w-full"
              >
                <Icon name="camera" size={15} />
                Foto / Unggah LJK Kosong
              </Button>

              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">
                  Nama Profil LJK *
                </label>
                <Input value={calName} onChange={(e) => setCalName(e.target.value)} />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">
                    Jumlah Soal
                  </label>
                  <Input
                    type="number"
                    min={5}
                    max={60}
                    value={calSoal}
                    onChange={(e) => setCalSoal(Math.max(5, Math.min(60, Number(e.target.value))))}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">
                    Opsi
                  </label>
                  <Select
                    value={calOpsi}
                    onChange={(e) => setCalOpsi(Number(e.target.value) === 5 ? 5 : 4)}
                  >
                    <option value={4}>A – D</option>
                    <option value={5}>A – E</option>
                  </Select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">
                    Kolom
                  </label>
                  <Select
                    value={calKolom}
                    onChange={(e) => setCalKolom(Number(e.target.value))}
                  >
                    <option value={1}>1 Kolom</option>
                    <option value={2}>2 Kolom</option>
                    <option value={3}>3 Kolom</option>
                    <option value={4}>4 Kolom</option>
                  </Select>
                </div>
              </div>

              <div className="space-y-2 rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] p-3 text-xs">
                {(
                  [
                    ['x', 'Batas Kiri (X)', 0.01, 0.5],
                    ['y', 'Batas Atas (Y)', 0.05, 0.6],
                    ['width', 'Lebar Area', 0.3, 0.96],
                    ['height', 'Tinggi Area', 0.2, 0.9],
                  ] as const
                ).map(([field, label, min, max]) => (
                  <label key={field} className="flex items-center justify-between gap-3">
                    <span className="text-[var(--color-ink-muted)]">
                      {label}: <strong className="font-mono-num">{Math.round(calBounds[field] * 100)}%</strong>
                    </span>
                    <input
                      type="range"
                      min={min}
                      max={max}
                      step={0.01}
                      value={calBounds[field]}
                      onChange={(e) =>
                        setCalBounds((prev) => ({ ...prev, [field]: Number(e.target.value) }))
                      }
                      className="w-36 accent-[var(--color-brand)]"
                    />
                  </label>
                ))}
              </div>

              <Button
                disabled={savingCal}
                onClick={() => void handleSaveCalibration()}
                className="min-h-[44px] w-full"
              >
                {savingCal ? 'Menyimpan...' : 'Simpan Profil Kalibrasi'}
              </Button>

              {templates.length > 0 && (
                <div className="border-t border-[var(--color-line)] pt-3">
                  <p className="mb-2 text-xs font-semibold">Profil Tersimpan ({templates.length})</p>
                  <div className="space-y-1.5">
                    {templates.map((t) => (
                      <div
                        key={t.id}
                        className="flex items-center justify-between rounded-lg border border-[var(--color-line)] px-3 py-2 text-xs"
                      >
                        <div>
                          <p className="font-semibold">{t.nama}</p>
                          <p className="text-[11px] text-[var(--color-ink-subtle)]">
                            {t.jumlahSoal} soal · A–{OPTION_LETTERS[t.opsiCount - 1]} · {t.kolomCount} kolom
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => void onDeleteTemplate(t.id)}
                          aria-label={`Hapus template ${t.nama}`}
                          className="rounded p-1 text-[var(--color-ink-subtle)] hover:text-[var(--color-ink)]"
                        >
                          <Icon name="trash" size={14} />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="lg:col-span-7">
            <CardHeader>
              <CardTitle>Pratinjau Penjajaran Grid Kalibrasi</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="overflow-hidden rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)]">
                {calImg ? (
                  <canvas ref={calCanvasRef} className="h-auto w-full" />
                ) : (
                  <div className="py-20 text-center text-xs text-[var(--color-ink-subtle)]">
                    Unggah foto LJK kosong untuk melihat pratinjau penempatan lingkaran jawaban.
                  </div>
                )}
              </div>
              <div className="mt-3 flex items-center gap-2">
                <Badge variant="outline">Tip</Badge>
                <p className="text-xs text-[var(--color-ink-muted)]">
                  Pastikan setiap lingkaran biru tepat menutupi bulatan pilihan A–D/E pada foto LJK.
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  )
}
