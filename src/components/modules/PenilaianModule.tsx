import { useMemo, useState, type FormEvent } from 'react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { computeFinalGrade } from '../../services/muriaStore'
import type { FormativeGradeInput, FormativeGradeRecord } from '../../types/books'
import type { GradeInput, GradeRecord, UserProfile } from '../../types/muria'
import type { Student } from '../../types/student'
import { exportGradesExcel, exportGradesPdf } from '../../utils/exportDocuments'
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
} from '../ui/primitives'

type PenilaianTab = 'formatif' | 'sumatif' | 'remedial' | 'konversi' | 'rapor'

interface PenilaianModuleProps {
  profile?: UserProfile
  students: Student[]
  grades: GradeRecord[]
  formativeGrades: FormativeGradeRecord[]
  onSaveGrade: (input: GradeInput) => Promise<void>
  onDeleteGrade: (id: string) => Promise<void>
  onSaveFormative: (input: FormativeGradeInput) => Promise<void>
  onDeleteFormative: (id: string) => Promise<void>
  onNotify?: (text: string, tone?: 'success' | 'error') => void
}

const TARGET_CODES = ['TP1', 'TP2', 'TP3', 'TP4', 'TP5', 'TP6', 'TP7', 'TP8']

function buildRaporDescription(mapel: string, predikat: string): string {
  if (predikat === 'A') {
    return `Sangat baik dalam menguasai seluruh tujuan pembelajaran ${mapel} secara mandiri dan konsisten.`
  }
  if (predikat === 'B') {
    return `Baik dalam memahami dan menerapkan konsep utama pada mata pelajaran ${mapel}.`
  }
  if (predikat === 'C') {
    return `Cukup memahami materi dasar ${mapel}, perlu penguatan latihan pada beberapa tujuan pembelajaran.`
  }
  return `Memerlukan bimbingan dan pendampingan lanjutan untuk mencapai ketuntasan pada mata pelajaran ${mapel}.`
}

export function PenilaianModule({
  profile,
  students,
  grades,
  formativeGrades,
  onSaveGrade,
  onDeleteGrade,
  onSaveFormative,
  onDeleteFormative,
  onNotify,
}: PenilaianModuleProps) {
  const [tab, setTab] = useState<PenilaianTab>('formatif')
  const [gradeSearch, setGradeSearch] = useState('')
  const [visibleRows, setVisibleRows] = useState(60)

  // Formatif form
  const [fStudentId, setFStudentId] = useState('')
  const [fMapel, setFMapel] = useState('')
  const [fSemester, setFSemester] = useState('Ganjil')
  const [fTarget, setFTarget] = useState('TP1')
  const [fMateri, setFMateri] = useState('')
  const [fNilai, setFNilai] = useState(80)
  const [fKktp, setFKktp] = useState(75)
  const [fCatatan, setFCatatan] = useState('')
  const [savingF, setSavingF] = useState(false)

  // Sumatif form
  const [studentId, setStudentId] = useState('')
  const [mapel, setMapel] = useState('')
  const [semester, setSemester] = useState('Ganjil')
  const [formatif, setFormatif] = useState(85)
  const [sumatif, setSumatif] = useState(85)
  const [pts, setPts] = useState(80)
  const [pas, setPas] = useState(85)
  const [savingS, setSavingS] = useState(false)

  // Remedial & Pengayaan inline drafts
  const [remDraft, setRemDraft] = useState<Record<string, number>>({})
  const [engDraft, setEngDraft] = useState<Record<string, string>>({})

  // Konversi calculator
  const [rawMax, setRawMax] = useState(40)
  const [rawScore, setRawScore] = useState(32)
  const [minScale, setMinScale] = useState(65)
  const [maxScale, setMaxScale] = useState(98)

  const selectedFStudent = students.find((s) => s.id === fStudentId) ?? students[0]
  const selectedSStudent = students.find((s) => s.id === studentId) ?? students[0]
  const sumatifPreview = computeFinalGrade({ formatif, sumatif, pts, pas })

  const filteredFormative = useMemo(() => {
    const q = gradeSearch.trim().toLowerCase()
    if (!q) return formativeGrades
    return formativeGrades.filter(
      (g) =>
        g.namaSiswa.toLowerCase().includes(q) ||
        g.mapel.toLowerCase().includes(q) ||
        g.kelas.toLowerCase().includes(q) ||
        g.targetKode.toLowerCase().includes(q),
    )
  }, [formativeGrades, gradeSearch])

  const filteredGrades = useMemo(() => {
    const q = gradeSearch.trim().toLowerCase()
    if (!q) return grades
    return grades.filter(
      (g) =>
        g.namaSiswa.toLowerCase().includes(q) ||
        g.mapel.toLowerCase().includes(q) ||
        g.kelas.toLowerCase().includes(q) ||
        g.semester.toLowerCase().includes(q),
    )
  }, [grades, gradeSearch])

  const remedialList = useMemo(
    () => filteredFormative.filter((g) => g.nilai < g.kktp),
    [filteredFormative],
  )

  const pengayaanList = useMemo(
    () => filteredFormative.filter((g) => g.nilai >= 90),
    [filteredFormative],
  )

  const convertedRawPercent =
    rawMax > 0 ? Math.min(100, Math.max(0, Math.round((rawScore / rawMax) * 100))) : 0
  const convertedScaled =
    rawMax > 0
      ? Math.round(minScale + (Math.min(rawScore, rawMax) / rawMax) * (maxScale - minScale))
      : minScale

  async function handleSubmitFormatif(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!selectedFStudent || !fMapel.trim()) return
    setSavingF(true)
    try {
      await onSaveFormative({
        studentId: selectedFStudent.id,
        nis: selectedFStudent.nis,
        namaSiswa: selectedFStudent.nama,
        kelas: selectedFStudent.kelas,
        mapel: fMapel.trim(),
        semester: fSemester,
        targetKode: fTarget,
        materi: fMateri.trim(),
        nilai: fNilai,
        kktp: fKktp,
        catatan: fCatatan.trim(),
      })
      setFCatatan('')
    } catch {
      // App sudah menampilkan galat. Catatan formatif tetap ada.
    } finally {
      setSavingF(false)
    }
  }

  async function handleSubmitSumatif(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!selectedSStudent || !mapel.trim()) return
    setSavingS(true)
    try {
      await onSaveGrade({
        studentId: selectedSStudent.id,
        nis: selectedSStudent.nis,
        namaSiswa: selectedSStudent.nama,
        kelas: selectedSStudent.kelas,
        mapel: mapel.trim(),
        semester,
        formatif,
        sumatif,
        pts,
        pas,
      })
    } catch {
      // App sudah menampilkan galat.
    } finally {
      setSavingS(false)
    }
  }

  function exportRaporCsv() {
    const headers = [
      'NIS',
      'Nama Siswa',
      'Kelas',
      'Mata Pelajaran',
      'Semester',
      'Formatif',
      'Sumatif',
      'STS',
      'SAS',
      'Nilai Rapor',
      'Predikat',
      'Deskripsi Capaian (e-Rapor)',
    ]
    const rows = grades.map((g) => [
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
      buildRaporDescription(g.mapel, g.predikat),
    ])
    const csv = [
      headers.join(','),
      ...rows.map((r) => r.map((v) => `"${v.replace(/"/g, '""')}"`).join(',')),
    ].join('\r\n')
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `nilai-erapor-edumuria-${new Date().toISOString().slice(0, 10)}.csv`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-5 animate-fade-in">
      <div className="flex flex-col gap-3 border-b border-[var(--color-line)] pb-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--color-ink)]">
            Penilaian (SANDI)
          </h1>
          <p className="mt-1 text-sm text-[var(--color-ink-muted)]">
            Kelola Penilaian Formatif (TP1–TP8), Sumatif, Konversi Nilai, Remedial &amp;
            Pengayaan, serta Rekap e-Rapor.
          </p>
        </div>

        <div className="no-print inline-flex flex-wrap rounded-lg border border-[var(--color-line)] bg-[var(--color-surface)] p-1">
          {[
            { id: 'formatif', label: `Formatif (${formativeGrades.length})` },
            { id: 'sumatif', label: `Sumatif (${grades.length})` },
            { id: 'remedial', label: `Remedial & Pengayaan` },
            { id: 'konversi', label: 'Konversi' },
            { id: 'rapor', label: 'Nilai Rapor' },
          ].map((item) => (
            <button
              key={item.id}
              id={`penilaian-tab-${item.id}`}
              type="button"
              onClick={() => setTab(item.id as PenilaianTab)}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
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

      {tab === 'formatif' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <Card className="no-print lg:col-span-4">
            <CardHeader>
              <CardTitle>Input Penilaian Formatif</CardTitle>
              <p className="text-xs text-[var(--color-ink-muted)]">
                Catat ketercapaian per Tujuan Pembelajaran (TP1–TP8) berdasarkan KKTP.
              </p>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmitFormatif} className="space-y-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">
                    Siswa
                  </label>
                  <Select
                    value={selectedFStudent?.id ?? ''}
                    onChange={(e) => setFStudentId(e.target.value)}
                  >
                    {students.length === 0 && <option value="">Belum ada siswa</option>}
                    {students.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.nama} ({s.kelas} · {s.nis})
                      </option>
                    ))}
                  </Select>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">
                      Mata Pelajaran *
                    </label>
                    <Input
                      type="text"
                      required
                      value={fMapel}
                      onChange={(e) => setFMapel(e.target.value)}
                      placeholder="Matematika"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">
                      Target TP
                    </label>
                    <Select value={fTarget} onChange={(e) => setFTarget(e.target.value)}>
                      {TARGET_CODES.map((code) => (
                        <option key={code} value={code}>
                          {code}
                        </option>
                      ))}
                    </Select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">
                      Semester
                    </label>
                    <Select value={fSemester} onChange={(e) => setFSemester(e.target.value)}>
                      <option value="Ganjil">Ganjil</option>
                      <option value="Genap">Genap</option>
                    </Select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">
                      Materi / Lingkup
                    </label>
                    <Input
                      type="text"
                      value={fMateri}
                      onChange={(e) => setFMateri(e.target.value)}
                      placeholder="Bab 1"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">
                      Nilai (0–100)
                    </label>
                    <Input
                      type="number"
                      min={0}
                      max={100}
                      value={fNilai}
                      onChange={(e) => setFNilai(Number(e.target.value))}
                      className="font-mono-num"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">
                      KKTP
                    </label>
                    <Input
                      type="number"
                      min={0}
                      max={100}
                      value={fKktp}
                      onChange={(e) => setFKktp(Number(e.target.value))}
                      className="font-mono-num"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">
                    Catatan Umpan Balik
                  </label>
                  <Input
                    type="text"
                    value={fCatatan}
                    onChange={(e) => setFCatatan(e.target.value)}
                    placeholder="Opsional..."
                  />
                </div>

                <Button
                  type="submit"
                  disabled={savingF || !selectedFStudent}
                  className="w-full"
                >
                  <Icon name="check" size={14} />
                  {savingF ? 'Menyimpan...' : 'Simpan Nilai Formatif'}
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card className="lg:col-span-8">
            <CardHeader className="flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <CardTitle>Daftar Penilaian Formatif ({filteredFormative.length})</CardTitle>
              <input
                type="search"
                value={gradeSearch}
                onChange={(e) => {
                  setGradeSearch(e.target.value)
                  setVisibleRows(60)
                }}
                placeholder="Cari siswa, mapel, kelas, TP..."
                className="no-print h-8 rounded-lg border border-[var(--color-line)] bg-[var(--color-canvas)] px-2.5 text-xs outline-none focus:border-[var(--color-ink)]"
              />
            </CardHeader>
            <CardContent className="p-0">
              {filteredFormative.length === 0 ? (
                <p className="py-12 text-center text-xs text-[var(--color-ink-muted)]">
                  Belum ada nilai formatif tersimpan.
                </p>
              ) : (
                <>
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-[var(--color-line)] bg-[var(--color-canvas)] font-semibold text-[var(--color-ink-subtle)] uppercase">
                        <th className="px-4 py-3">Siswa</th>
                        <th className="px-4 py-3">Mapel &amp; TP</th>
                        <th className="px-4 py-3 text-center">Nilai / KKTP</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--color-line)]">
                      {filteredFormative.slice(0, visibleRows).map((g) => (
                        <tr key={g.id}>
                          <td className="px-4 py-3">
                            <div className="font-semibold text-[var(--color-ink)]">
                              {g.namaSiswa}
                            </div>
                            <div className="font-mono-num text-[11px] text-[var(--color-ink-subtle)]">
                              {g.nis} · {g.kelas}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <div className="font-medium">
                              {g.mapel} · <span className="font-mono-num">{g.targetKode}</span>
                            </div>
                            <div className="text-[11px] text-[var(--color-ink-subtle)]">
                              {g.materi || `Semester ${g.semester}`}
                            </div>
                          </td>
                          <td className="font-mono-num px-4 py-3 text-center font-semibold">
                            {g.nilai} / {g.kktp}
                            {typeof g.remedialNilai === 'number' && (
                              <span className="block text-[10px] text-[var(--color-ink-subtle)]">
                                Rem: {g.remedialNilai}
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            <Badge variant={g.tuntas ? 'default' : 'outline'}>
                              {g.tuntas ? 'Tuntas' : 'Perlu Remedial'}
                            </Badge>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => void onDeleteFormative(g.id)}
                              aria-label="Hapus nilai formatif"
                            >
                              <Icon name="trash" size={14} />
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {filteredFormative.length > visibleRows && (
                  <div className="no-print border-t border-[var(--color-line)] p-3 text-center">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setVisibleRows((prev) => prev + 80)}
                    >
                      Tampilkan lebih banyak ({visibleRows} / {filteredFormative.length})
                    </Button>
                  </div>
                )}
                </>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {tab === 'sumatif' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <Card className="no-print lg:col-span-4">
            <CardHeader>
              <CardTitle>Input Penilaian Sumatif</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmitSumatif} className="space-y-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">
                    Pilih Siswa
                  </label>
                  <Select
                    value={selectedSStudent?.id ?? ''}
                    onChange={(e) => setStudentId(e.target.value)}
                  >
                    {students.length === 0 && <option value="">Belum ada siswa</option>}
                    {students.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.nama} ({s.kelas} · {s.nis})
                      </option>
                    ))}
                  </Select>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">
                      Mata Pelajaran *
                    </label>
                    <Input
                      type="text"
                      required
                      value={mapel}
                      onChange={(e) => setMapel(e.target.value)}
                      placeholder="Matematika"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">
                      Semester
                    </label>
                    <Select value={semester} onChange={(e) => setSemester(e.target.value)}>
                      <option value="Ganjil">Ganjil</option>
                      <option value="Genap">Genap</option>
                    </Select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  {[
                    { label: 'Formatif', value: formatif, set: setFormatif },
                    { label: 'Sumatif LM', value: sumatif, set: setSumatif },
                    { label: 'STS / PTS', value: pts, set: setPts },
                    { label: 'SAS / PAS', value: pas, set: setPas },
                  ].map((item) => (
                    <div key={item.label}>
                      <label className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">
                        {item.label}
                      </label>
                      <Input
                        type="number"
                        min={0}
                        max={100}
                        value={item.value}
                        onChange={(e) => item.set(Number(e.target.value))}
                        className="font-mono-num"
                      />
                    </div>
                  ))}
                </div>

                <div className="flex items-center justify-between rounded-lg border border-[var(--color-line)] bg-[var(--color-canvas)] px-3 py-2 text-xs">
                  <span className="text-[var(--color-ink-muted)]">Nilai Akhir</span>
                  <span className="font-mono-num font-bold text-[var(--color-ink)]">
                    {sumatifPreview.nilaiAkhir} ({sumatifPreview.predikat})
                  </span>
                </div>

                <Button
                  type="submit"
                  disabled={savingS || !selectedSStudent}
                  className="w-full"
                >
                  <Icon name="check" size={14} />
                  {savingS ? 'Menyimpan...' : 'Simpan Nilai Sumatif'}
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card className="lg:col-span-8">
            <CardHeader className="flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <CardTitle>Daftar Nilai Sumatif ({filteredGrades.length})</CardTitle>
              <input
                type="search"
                value={gradeSearch}
                onChange={(e) => {
                  setGradeSearch(e.target.value)
                  setVisibleRows(60)
                }}
                placeholder="Cari siswa, mapel, kelas..."
                className="no-print h-8 rounded-lg border border-[var(--color-line)] bg-[var(--color-canvas)] px-2.5 text-xs outline-none focus:border-[var(--color-ink)]"
              />
            </CardHeader>
            <CardContent className="p-0">
              {filteredGrades.length === 0 ? (
                <p className="py-12 text-center text-xs text-[var(--color-ink-muted)]">
                  Belum ada nilai sumatif tersimpan.
                </p>
              ) : (
                <>
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-[var(--color-line)] bg-[var(--color-canvas)] font-semibold text-[var(--color-ink-subtle)] uppercase">
                        <th className="px-4 py-3">Siswa</th>
                        <th className="px-4 py-3">Mapel</th>
                        <th className="px-4 py-3 text-center">F / SLM / STS / SAS</th>
                        <th className="px-4 py-3 text-center">Akhir</th>
                        <th className="px-4 py-3 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--color-line)]">
                      {filteredGrades.slice(0, visibleRows).map((g) => (
                        <tr key={g.id}>
                          <td className="px-4 py-3">
                            <div className="font-semibold text-[var(--color-ink)]">
                              {g.namaSiswa}
                            </div>
                            <div className="font-mono-num text-[11px] text-[var(--color-ink-subtle)]">
                              {g.nis} · {g.kelas}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <div className="font-medium">{g.mapel}</div>
                            <div className="text-[11px] text-[var(--color-ink-subtle)]">
                              Sem. {g.semester}
                            </div>
                          </td>
                          <td className="font-mono-num px-4 py-3 text-center text-[var(--color-ink-muted)]">
                            {g.formatif} / {g.sumatif} / {g.pts} / {g.pas}
                          </td>
                          <td className="font-mono-num px-4 py-3 text-center font-bold text-[var(--color-ink)]">
                            {g.nilaiAkhir} ({g.predikat})
                          </td>
                          <td className="px-4 py-3 text-right">
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => void onDeleteGrade(g.id)}
                              aria-label={`Hapus nilai ${g.namaSiswa}`}
                            >
                              <Icon name="trash" size={14} />
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {filteredGrades.length > visibleRows && (
                  <div className="no-print border-t border-[var(--color-line)] p-3 text-center">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setVisibleRows((prev) => prev + 80)}
                    >
                      Tampilkan lebih banyak ({visibleRows} / {filteredGrades.length})
                    </Button>
                  </div>
                )}
                </>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {tab === 'remedial' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Program Remedial ({remedialList.length})</CardTitle>
              <p className="text-xs text-[var(--color-ink-muted)]">
                Otomatis menampilkan siswa yang nilai formatif awalnya di bawah KKTP.
              </p>
            </CardHeader>
            <CardContent className="p-0">
              {remedialList.length === 0 ? (
                <p className="py-10 text-center text-xs text-[var(--color-ink-muted)]">
                  Semua siswa sudah memenuhi KKTP.
                </p>
              ) : (
                <ul className="divide-y divide-[var(--color-line)]">
                  {remedialList.slice(0, visibleRows).map((item) => (
                    <li key={item.id} className="space-y-2 px-4 py-3 text-xs">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="font-semibold text-[var(--color-ink)]">
                            {item.namaSiswa} ({item.kelas})
                          </p>
                          <p className="text-[11px] text-[var(--color-ink-subtle)]">
                            {item.mapel} · {item.targetKode} · Awal: {item.nilai} (KKTP {item.kktp})
                          </p>
                        </div>
                        <Badge variant={item.tuntas ? 'default' : 'outline'}>
                          {item.tuntas ? 'Tuntas Rem.' : 'Belum Tuntas'}
                        </Badge>
                      </div>
                      <div className="flex items-center gap-2">
                        <Input
                          type="number"
                          min={0}
                          max={100}
                          value={remDraft[item.id] ?? item.remedialNilai ?? item.kktp}
                          onChange={(e) =>
                            setRemDraft((prev) => ({
                              ...prev,
                              [item.id]: Number(e.target.value),
                            }))
                          }
                          className="font-mono-num h-8 w-28 text-xs"
                        />
                        <Button
                          size="sm"
                          onClick={() =>
                            void onSaveFormative({
                              studentId: item.studentId,
                              nis: item.nis,
                              namaSiswa: item.namaSiswa,
                              kelas: item.kelas,
                              mapel: item.mapel,
                              semester: item.semester,
                              targetKode: item.targetKode,
                              materi: item.materi,
                              nilai: item.nilai,
                              kktp: item.kktp,
                              catatan: item.catatan,
                              remedialNilai:
                                remDraft[item.id] ?? item.remedialNilai ?? item.kktp,
                              pengayaanCatatan: item.pengayaanCatatan,
                            })
                          }
                        >
                          Simpan Nilai Remedial
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Program Pengayaan ({pengayaanList.length})</CardTitle>
              <p className="text-xs text-[var(--color-ink-muted)]">
                Siswa dengan nilai formatif ≥ 90 untuk proyek atau tantangan lanjutan.
              </p>
            </CardHeader>
            <CardContent className="p-0">
              {pengayaanList.length === 0 ? (
                <p className="py-10 text-center text-xs text-[var(--color-ink-muted)]">
                  Belum ada siswa yang masuk kategori pengayaan (nilai ≥ 90).
                </p>
              ) : (
                <ul className="divide-y divide-[var(--color-line)]">
                  {pengayaanList.slice(0, visibleRows).map((item) => (
                    <li key={item.id} className="space-y-2 px-4 py-3 text-xs">
                      <div>
                        <p className="font-semibold text-[var(--color-ink)]">
                          {item.namaSiswa} ({item.kelas}) ·{' '}
                          <span className="font-mono-num">{item.nilai}</span>
                        </p>
                        <p className="text-[11px] text-[var(--color-ink-subtle)]">
                          {item.mapel} · {item.targetKode}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Input
                          type="text"
                          value={engDraft[item.id] ?? item.pengayaanCatatan ?? ''}
                          onChange={(e) =>
                            setEngDraft((prev) => ({
                              ...prev,
                              [item.id]: e.target.value,
                            }))
                          }
                          placeholder="Catatan proyek/tantangan pengayaan..."
                          className="h-8 text-xs"
                        />
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            void onSaveFormative({
                              studentId: item.studentId,
                              nis: item.nis,
                              namaSiswa: item.namaSiswa,
                              kelas: item.kelas,
                              mapel: item.mapel,
                              semester: item.semester,
                              targetKode: item.targetKode,
                              materi: item.materi,
                              nilai: item.nilai,
                              kktp: item.kktp,
                              catatan: item.catatan,
                              remedialNilai: item.remedialNilai,
                              pengayaanCatatan:
                                engDraft[item.id] ?? item.pengayaanCatatan ?? '',
                            })
                          }
                        >
                          Simpan
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {tab === 'konversi' && (
        <Card className="max-w-xl">
          <CardHeader>
            <CardTitle>Kalkulator Konversi Nilai</CardTitle>
            <p className="text-xs text-[var(--color-ink-muted)]">
              Konversi skor mentah soal ke skala 0–100 atau rentang kurva nilai sekolah.
            </p>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">
                  Skor Diperoleh
                </label>
                <Input
                  type="number"
                  min={0}
                  value={rawScore}
                  onChange={(e) => setRawScore(Number(e.target.value))}
                  className="font-mono-num"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">
                  Skor Maksimal
                </label>
                <Input
                  type="number"
                  min={1}
                  value={rawMax}
                  onChange={(e) => setRawMax(Number(e.target.value))}
                  className="font-mono-num"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">
                  Batas Bawah Konversi
                </label>
                <Input
                  type="number"
                  min={0}
                  max={100}
                  value={minScale}
                  onChange={(e) => setMinScale(Number(e.target.value))}
                  className="font-mono-num"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">
                  Batas Atas Konversi
                </label>
                <Input
                  type="number"
                  min={0}
                  max={100}
                  value={maxScale}
                  onChange={(e) => setMaxScale(Number(e.target.value))}
                  className="font-mono-num"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 divide-x divide-[var(--color-line)] rounded-lg border border-[var(--color-line)] bg-[var(--color-canvas)]">
              <div className="p-4">
                <p className="text-[11px] text-[var(--color-ink-subtle)]">Nilai Murni (0–100)</p>
                <p className="font-mono-num mt-1 text-2xl font-bold text-[var(--color-ink)]">
                  {convertedRawPercent}
                </p>
              </div>
              <div className="p-4">
                <p className="text-[11px] text-[var(--color-ink-subtle)]">Hasil Konversi Rentang</p>
                <p className="font-mono-num mt-1 text-2xl font-bold text-[var(--color-ink)]">
                  {convertedScaled}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {tab === 'rapor' && (
        <div className="space-y-4">
          {grades.length > 0 && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle>Distribusi Predikat Rapor</CardTitle>
              </CardHeader>
              <CardContent className="h-48">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={['A', 'B', 'C', 'D'].map((p) => ({
                      predikat: `Predikat ${p}`,
                      jumlah: grades.filter((g) => g.predikat === p).length,
                    }))}
                    margin={{ top: 8, right: 8, left: -20, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--color-line)" vertical={false} />
                    <XAxis
                      dataKey="predikat"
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
                      dataKey="jumlah"
                      name="Jumlah Nilai"
                      fill="var(--color-ink)"
                      radius={[6, 6, 0, 0]}
                      maxBarSize={48}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader className="gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle>Rekap Nilai Rapor &amp; Deskripsi e-Rapor</CardTitle>
                <p className="text-xs text-[var(--color-ink-muted)]">
                  Deskripsi capaian kompetensi disusun otomatis siap salin ke e-Rapor,
                  unduh Excel (.xlsx), atau cetak PDF resmi.
                </p>
              </div>
              <div className="no-print flex flex-wrap items-center gap-2">
                <Button
                  onClick={() => {
                    exportGradesExcel(grades, formativeGrades, profile)
                    onNotify?.('File Excel Rekap Penilaian (.xlsx) berhasil diunduh.')
                  }}
                  disabled={grades.length === 0 && formativeGrades.length === 0}
                >
                  <Icon name="download" size={14} />
                  Excel (.xlsx)
                </Button>
                <Button
                  variant="outline"
                  onClick={() => {
                    exportGradesPdf(grades, profile)
                    onNotify?.('Dokumen PDF Leger Nilai berhasil diunduh.')
                  }}
                  disabled={grades.length === 0}
                >
                  <Icon name="printer" size={14} />
                  PDF Leger
                </Button>
                <Button variant="outline" onClick={exportRaporCsv} disabled={grades.length === 0}>
                  <Icon name="file" size={14} />
                  CSV e-Rapor
                </Button>
                <Button variant="outline" onClick={() => window.print()} disabled={grades.length === 0}>
                  <Icon name="printer" size={14} />
                  Cetak
                </Button>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              {grades.length === 0 ? (
                <p className="py-12 text-center text-xs text-[var(--color-ink-muted)]">
                  Isi nilai pada tab Sumatif terlebih dahulu untuk menampilkan rekap rapor.
                </p>
              ) : (
                <>
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-[var(--color-line)] bg-[var(--color-canvas)] font-semibold text-[var(--color-ink-subtle)] uppercase">
                        <th className="px-4 py-3">Siswa</th>
                        <th className="px-4 py-3">Mapel &amp; Sem</th>
                        <th className="px-4 py-3 text-center">Nilai</th>
                        <th className="px-4 py-3">Deskripsi Capaian (e-Rapor)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--color-line)]">
                      {filteredGrades.slice(0, visibleRows).map((g) => (
                        <tr key={g.id}>
                          <td className="whitespace-nowrap px-4 py-3">
                            <div className="font-semibold text-[var(--color-ink)]">
                              {g.namaSiswa}
                            </div>
                            <div className="font-mono-num text-[11px] text-[var(--color-ink-subtle)]">
                              {g.nis} · {g.kelas}
                            </div>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3">
                            <div className="font-medium">{g.mapel}</div>
                            <div className="text-[11px] text-[var(--color-ink-subtle)]">
                              Sem. {g.semester}
                            </div>
                          </td>
                          <td className="font-mono-num whitespace-nowrap px-4 py-3 text-center font-bold">
                            {g.nilaiAkhir} ({g.predikat})
                          </td>
                          <td className="px-4 py-3 text-[var(--color-ink-muted)]">
                            {buildRaporDescription(g.mapel, g.predikat)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {filteredGrades.length > visibleRows && (
                  <div className="no-print border-t border-[var(--color-line)] p-3 text-center">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setVisibleRows((prev) => prev + 80)}
                    >
                      Tampilkan lebih banyak ({visibleRows} / {filteredGrades.length})
                    </Button>
                  </div>
                )}
                </>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  )
}
