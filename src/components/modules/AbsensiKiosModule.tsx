import QrScanner from 'qr-scanner'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { AttendanceRecord, StudentFaceProfile, UserProfile } from '../../types/muria'
import type { Student } from '../../types/student'
import { Icon } from '../ui/Icon'
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input, Select } from '../ui/primitives'

interface AbsensiKiosModuleProps {
  profile: UserProfile
  students: Student[]
  attendance: AttendanceRecord[]
  faceProfiles: StudentFaceProfile[]
  onRecordKioskAttendance: (params: {
    tanggal: string
    kelas: string
    npsn: string
    studentId: string
    method: 'qr' | 'wajah'
    confidence?: number
  }) => Promise<void>
  onSaveFaceProfile: (
    profile: Omit<StudentFaceProfile, 'id' | 'updatedAt'>,
  ) => Promise<void>
  onDeleteFaceProfile: (studentId: string) => Promise<void>
  onNotify: (text: string, tone?: 'success' | 'error') => void
}

type KiosMode = 'qr' | 'wajah' | 'enroll'

interface ScanEvent {
  id: string
  studentName: string
  nis: string
  kelas: string
  method: 'qr' | 'wajah'
  time: string
  confidence?: number
}

function getTodayIso(): string {
  return new Date().toISOString().slice(0, 10)
}

function playSuccessBeep() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    const ctx = new AudioCtx()
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(880, ctx.currentTime)
    osc.frequency.exponentialRampToValueAtTime(1320, ctx.currentTime + 0.12)
    gain.gain.setValueAtTime(0.14, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.22)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start()
    osc.stop(ctx.currentTime + 0.22)
  } catch {
    // Abaikan bila audio diblokir browser
  }
}

function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length === 0 || a.length !== b.length) return 0
  let dot = 0
  let normA = 0
  let normB = 0
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i]
    normA += a[i] * a[i]
    normB += b[i] * b[i]
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB)
  return denom > 0 ? dot / denom : 0
}

function averageEmbeddings(samples: number[][]): number[] {
  if (samples.length === 0) return []
  const len = samples[0].length
  const out = new Array<number>(len).fill(0)
  for (const s of samples) {
    for (let i = 0; i < len; i++) {
      out[i] += s[i] ?? 0
    }
  }
  let norm = 0
  for (let i = 0; i < len; i++) {
    out[i] /= samples.length
    norm += out[i] * out[i]
  }
  const mag = Math.sqrt(norm) || 1
  return out.map((v) => Number((v / mag).toFixed(6)))
}

// Lazy-loaded @vladmandic/human singleton so initial bundle stays tiny
type HumanInstance = {
  load: () => Promise<void>
  warmup: () => Promise<void>
  detect: (input: HTMLVideoElement | HTMLCanvasElement) => Promise<{
    face?: Array<{
      embedding?: number[]
      box?: [number, number, number, number]
      real?: number
      live?: number
      score?: number
    }>
  }>
}

let cachedHumanPromise: Promise<HumanInstance> | null = null

async function getHumanEngine(): Promise<HumanInstance> {
  if (!cachedHumanPromise) {
    cachedHumanPromise = (async () => {
      const mod = await import('@vladmandic/human')
      const HumanCtor = mod.Human ?? mod.default
      const instance = new HumanCtor({
        modelBasePath: 'https://cdn.jsdelivr.net/npm/@vladmandic/human@3.3.6/models/',
        backend: 'webgl',
        cacheModels: true,
        filter: { enabled: true, equalization: true },
        face: {
          enabled: true,
          detector: { rotation: false, maxDetected: 1, minConfidence: 0.55 },
          mesh: { enabled: true },
          description: { enabled: true },
          antispoof: { enabled: true },
          liveness: { enabled: true },
          iris: { enabled: false },
          emotion: { enabled: false },
        },
        body: { enabled: false },
        hand: { enabled: false },
        object: { enabled: false },
        gesture: { enabled: false },
      }) as unknown as HumanInstance
      await instance.load()
      await instance.warmup()
      return instance
    })()
  }
  return cachedHumanPromise
}

export function AbsensiKiosModule({
  profile,
  students,
  attendance,
  faceProfiles,
  onRecordKioskAttendance,
  onSaveFaceProfile,
  onDeleteFaceProfile,
  onNotify,
}: AbsensiKiosModuleProps) {
  const [mode, setMode] = useState<KiosMode>('qr')
  const [tanggal, setTanggal] = useState(getTodayIso)
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment')
  const [cameraActive, setCameraActive] = useState(false)
  const [manualCode, setManualCode] = useState('')
  const [lastScan, setLastScan] = useState<ScanEvent | null>(null)
  const [recentScans, setRecentScans] = useState<ScanEvent[]>([])
  const [kioskFullscreen, setKioskFullscreen] = useState(false)

  // Face engine state
  const [faceEngineStatus, setFaceEngineStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>(
    'idle',
  )
  const [faceStatusMsg, setFaceStatusMsg] = useState('')
  const [similarityThreshold, setSimilarityThreshold] = useState(0.58)

  // Enrollment state
  const [enrollStudentId, setEnrollStudentId] = useState('')
  const [consentChecked, setConsentChecked] = useState(false)
  const [enrollSamples, setEnrollSamples] = useState<number[][]>([])
  const [capturingSample, setCapturingSample] = useState(false)

  const qrVideoRef = useRef<HTMLVideoElement | null>(null)
  const qrScannerRef = useRef<QrScanner | null>(null)
  const faceVideoRef = useRef<HTMLVideoElement | null>(null)
  const faceStreamRef = useRef<MediaStream | null>(null)
  const faceLoopRef = useRef<number | null>(null)
  const cooldownMapRef = useRef<Map<string, number>>(new Map())

  const activeStudents = useMemo(
    () => students.filter((s) => s.status === 'Aktif'),
    [students],
  )

  const todayCount = useMemo(() => {
    let count = 0
    for (const rec of attendance) {
      if (rec.tanggal === tanggal) {
        count += Object.values(rec.entries).filter((s) => s === 'Hadir').length
      }
    }
    return count
  }, [attendance, tanggal])

  const markStudentPresent = useCallback(
    async (student: Student, method: 'qr' | 'wajah', confidence?: number) => {
      const now = Date.now()
      const lastTs = cooldownMapRef.current.get(student.id) ?? 0
      if (now - lastTs < 12000) {
        return // Hindari pencatatan ganda dalam 12 detik
      }
      cooldownMapRef.current.set(student.id, now)

      try {
        await onRecordKioskAttendance({
          tanggal,
          kelas: student.kelas,
          npsn: student.npsn || profile.npsn,
          studentId: student.id,
          method,
          confidence,
        })
        playSuccessBeep()
        const evt: ScanEvent = {
          id: `${student.id}-${now}`,
          studentName: student.nama,
          nis: student.nis,
          kelas: student.kelas,
          method,
          time: new Date().toLocaleTimeString('id-ID', {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
          }),
          confidence,
        }
        setLastScan(evt)
        setRecentScans((prev) => [evt, ...prev].slice(0, 30))
      } catch (err) {
        onNotify(err instanceof Error ? err.message : 'Gagal menyimpan kehadiran.', 'error')
      }
    },
    [onRecordKioskAttendance, tanggal, profile.npsn, onNotify],
  )

  const resolveQrPayload = useCallback(
    (raw: string) => {
      const trimmed = raw.trim()
      if (!trimmed) return
      let found: Student | undefined
      if (trimmed.startsWith('EDUMURIA|') || trimmed.startsWith('MURIAEDU|')) {
        const parts = trimmed.split('|')
        const studentId = parts[3]
        const nis = parts[4]
        found =
          students.find((s) => s.id === studentId) ??
          students.find((s) => s.nis.trim().toLowerCase() === (nis ?? '').toLowerCase())
      } else {
        found = students.find(
          (s) =>
            s.nis.trim().toLowerCase() === trimmed.toLowerCase() ||
            s.id === trimmed,
        )
      }

      if (found) {
        void markStudentPresent(found, 'qr')
      } else {
        onNotify(`QR / NIS "${trimmed}" tidak cocok dengan siswa di sekolah ini.`, 'error')
      }
    },
    [students, markStudentPresent, onNotify],
  )

  const stopAllCameras = useCallback(() => {
    if (qrScannerRef.current) {
      qrScannerRef.current.stop()
      qrScannerRef.current.destroy()
      qrScannerRef.current = null
    }
    if (faceLoopRef.current) {
      window.clearInterval(faceLoopRef.current)
      faceLoopRef.current = null
    }
    if (faceStreamRef.current) {
      faceStreamRef.current.getTracks().forEach((t) => t.stop())
      faceStreamRef.current = null
    }
    setCameraActive(false)
  }, [])

  useEffect(() => {
    return () => stopAllCameras()
  }, [stopAllCameras])

  async function startQrCamera() {
    stopAllCameras()
    if (!qrVideoRef.current) return
    try {
      const scanner = new QrScanner(
        qrVideoRef.current,
        (result) => {
          resolveQrPayload(result.data)
        },
        {
          preferredCamera: facingMode,
          highlightScanRegion: true,
          highlightCodeOutline: true,
          maxScansPerSecond: 6,
        },
      )
      qrScannerRef.current = scanner
      await scanner.start()
      setCameraActive(true)
    } catch (err) {
      onNotify(
        err instanceof Error
          ? `Kamera QR gagal dibuka: ${err.message}`
          : 'Kamera tidak dapat diakses. Berikan izin kamera di browser.',
        'error',
      )
    }
  }

  async function startFaceCamera(forEnroll: boolean) {
    stopAllCameras()
    if (!faceVideoRef.current) return
    try {
      setFaceEngineStatus('loading')
      setFaceStatusMsg('Menyiapkan kamera & model pengenalan wajah di perangkat...')
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: forEnroll ? 'user' : facingMode,
          width: { ideal: 640 },
          height: { ideal: 480 },
        },
        audio: false,
      })
      faceStreamRef.current = stream
      faceVideoRef.current.srcObject = stream
      await faceVideoRef.current.play()
      setCameraActive(true)

      const human = await getHumanEngine()
      setFaceEngineStatus('ready')
      setFaceStatusMsg(
        forEnroll
          ? 'Model siap. Posisikan wajah siswa di tengah lalu tekan Ambil Sampel (3×).'
          : `Model siap (${faceProfiles.length} wajah terdaftar). Arahkan wajah siswa ke kamera.`,
      )

      if (!forEnroll) {
        faceLoopRef.current = window.setInterval(async () => {
          const video = faceVideoRef.current
          if (!video || video.readyState < 2 || faceProfiles.length === 0) return
          try {
            const res = await human.detect(video)
            const face = res.face?.[0]
            if (!face || !face.embedding || face.embedding.length === 0) {
              setFaceStatusMsg('Menunggu wajah siswa masuk bingkai...')
              return
            }
            const realScore = face.real ?? 1
            if (realScore < 0.35) {
              setFaceStatusMsg('Peringatan: wajah terdeteksi kurang alami (cek pencahayaan/bukan foto).')
              return
            }

            let bestProfile: StudentFaceProfile | null = null
            let bestSim = 0
            for (const fp of faceProfiles) {
              const sim = cosineSimilarity(face.embedding, fp.embedding)
              if (sim > bestSim) {
                bestSim = sim
                bestProfile = fp
              }
            }

            if (bestProfile && bestSim >= similarityThreshold) {
              const student = students.find((s) => s.id === bestProfile.studentId)
              if (student) {
                const pct = Math.round(bestSim * 100)
                setFaceStatusMsg(`Cocok: ${student.nama} (${pct}%)`)
                await markStudentPresent(student, 'wajah', pct)
              }
            } else {
              setFaceStatusMsg(
                `Wajah terdeteksi, kemiripan tertinggi ${Math.round(bestSim * 100)}% (ambang ${Math.round(similarityThreshold * 100)}%).`,
              )
            }
          } catch {
            // abaikan 1 frame gagal
          }
        }, 900)
      }
    } catch (err) {
      setFaceEngineStatus('error')
      setFaceStatusMsg('Gagal memuat kamera atau model wajah.')
      onNotify(
        err instanceof Error ? err.message : 'Gagal memulai pengenalan wajah di perangkat.',
        'error',
      )
    }
  }

  async function handleCaptureEnrollSample() {
    if (!faceVideoRef.current) return
    setCapturingSample(true)
    try {
      const human = await getHumanEngine()
      const res = await human.detect(faceVideoRef.current)
      const face = res.face?.[0]
      if (!face?.embedding || face.embedding.length === 0) {
        onNotify('Wajah belum terdeteksi jelas. Hadapkan wajah ke cahaya & coba lagi.', 'error')
        return
      }
      setEnrollSamples((prev) => [...prev, Array.from(face.embedding ?? [])])
      playSuccessBeep()
      onNotify(`Sampel wajah #${enrollSamples.length + 1} berhasil direkam.`)
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal merekam sampel wajah.', 'error')
    } finally {
      setCapturingSample(false)
    }
  }

  async function handleSaveEnrolledFace() {
    const target = students.find((s) => s.id === enrollStudentId)
    if (!target) {
      onNotify('Pilih siswa terlebih dahulu.', 'error')
      return
    }
    if (!consentChecked) {
      onNotify('Centang persetujuan pendaftaran data biometrik terlebih dahulu.', 'error')
      return
    }
    if (enrollSamples.length < 2) {
      onNotify('Rekam minimal 2–3 sampel wajah agar pengenalan akurat.', 'error')
      return
    }
    const avg = averageEmbeddings(enrollSamples)
    try {
      await onSaveFaceProfile({
        studentId: target.id,
        nis: target.nis,
        nama: target.nama,
        kelas: target.kelas,
        npsn: target.npsn || profile.npsn,
        embedding: avg,
        sampleCount: enrollSamples.length,
        consentGiven: true,
      })
      setEnrollSamples([])
      onNotify(`Profil wajah ${target.nama} berhasil disimpan (hanya vektor numerik).`)
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal menyimpan profil wajah.', 'error')
    }
  }

  function switchMode(next: KiosMode) {
    stopAllCameras()
    setMode(next)
    setFaceStatusMsg('')
  }

  return (
    <div
      className={
        kioskFullscreen
          ? 'fixed inset-0 z-50 overflow-y-auto bg-[var(--color-canvas)] p-4 sm:p-6'
          : 'space-y-6 animate-fade-in'
      }
    >
      <div className="flex flex-col gap-3 border-b border-[var(--color-line)] pb-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-1.5 text-xs font-semibold tracking-wider text-[var(--color-ink-subtle)] uppercase">
            <Icon name="scan" size={14} />
            Mode Kios Pintu Kelas
          </div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[var(--color-ink)]">
            Absensi Kios QR &amp; Wajah Siswa
          </h1>
          <p className="mt-1 text-sm text-[var(--color-ink-muted)]">
            Gunakan HP atau tablet guru di pintu kelas. Siswa cukup memindai QR Kartu Pelajar
            atau menghadapkan wajah ke kamera untuk tercatat hadir otomatis.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Input
            type="date"
            value={tanggal}
            onChange={(e) => setTanggal(e.target.value)}
            className="w-40"
            aria-label="Tanggal absensi"
          />
          <Button
            variant="outline"
            size="sm"
            onClick={() => setKioskFullscreen((prev) => !prev)}
            className="min-h-[40px]"
          >
            <Icon name={kioskFullscreen ? 'close' : 'scan'} size={14} />
            {kioskFullscreen ? 'Keluar Layar Penuh' : 'Mode Kios Penuh'}
          </Button>
        </div>
      </div>

      {/* Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] p-1">
          {[
            { id: 'qr' as const, label: 'Scan QR Kartu', icon: 'qr' as const },
            { id: 'wajah' as const, label: 'Absensi Wajah Asli', icon: 'face' as const },
            { id: 'enroll' as const, label: `Daftar Wajah (${faceProfiles.length})`, icon: 'camera' as const },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => switchMode(item.id)}
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold transition ${
                mode === item.id
                  ? 'bg-[var(--color-brand)] text-[var(--color-brand-ink)]'
                  : 'text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
              }`}
            >
              <Icon name={item.icon} size={14} />
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 text-xs">
          <Badge variant="solid">Hadir Hari Ini: {todayCount}</Badge>
          <Badge variant="outline">Siswa Aktif: {activeStudents.length}</Badge>
        </div>
      </div>

      {/* Live Confirmation Banner */}
      {lastScan && (
        <div className="flex items-center justify-between gap-3 rounded-2xl border-2 border-[var(--color-ink)] bg-[var(--color-surface)] px-4 py-3 shadow-xs">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--color-brand)] text-[var(--color-brand-ink)]">
              <Icon name="check" size={18} />
            </div>
            <div>
              <p className="text-sm font-bold text-[var(--color-ink)]">
                {lastScan.studentName} — Tercatat HADIR
              </p>
              <p className="font-mono-num text-xs text-[var(--color-ink-muted)]">
                NIS {lastScan.nis} · {lastScan.kelas} · {lastScan.time} · Via{' '}
                {lastScan.method === 'qr' ? 'QR Kartu' : `Wajah (${lastScan.confidence ?? 0}%)`}
              </p>
            </div>
          </div>
          <Badge variant="solid">Tersimpan</Badge>
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left: Camera Stage */}
        <Card className="lg:col-span-7">
          <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3">
            <CardTitle>
              {mode === 'qr'
                ? 'Kamera Pindai QR Kartu Siswa'
                : mode === 'wajah'
                  ? 'Kamera Pengenalan Wajah (Di Perangkat)'
                  : 'Pendaftaran Vektor Wajah Siswa'}
            </CardTitle>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                stopAllCameras()
                setFacingMode((prev) => (prev === 'environment' ? 'user' : 'environment'))
              }}
            >
              Kamera: {facingMode === 'environment' ? 'Belakang' : 'Depan'}
            </Button>
          </CardHeader>

          <CardContent className="space-y-4">
            <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl border border-[var(--color-line)] bg-black">
              {mode === 'qr' ? (
                <video
                  ref={qrVideoRef}
                  playsInline
                  muted
                  className="h-full w-full object-cover"
                />
              ) : (
                <video
                  ref={faceVideoRef}
                  playsInline
                  muted
                  className="h-full w-full object-cover"
                />
              )}

              {!cameraActive && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-neutral-950/90 p-6 text-center text-white">
                  <Icon name={mode === 'qr' ? 'qr' : 'face'} size={36} className="opacity-80" />
                  <p className="text-sm font-semibold">
                    {mode === 'qr'
                      ? 'Kamera Kios QR Siap Diaktifkan'
                      : 'Kamera Pengenalan Wajah Siap Diaktifkan'}
                  </p>
                  <p className="max-w-xs text-xs text-neutral-400">
                    {mode === 'qr'
                      ? 'Pindai QR dari Kartu Pelajar siswa satu per satu secara bergantian.'
                      : 'Proses pengenalan berjalan langsung di HP/browser tanpa mengirim foto ke server.'}
                  </p>
                </div>
              )}

              {cameraActive && mode !== 'qr' && (
                <div className="pointer-events-none absolute inset-x-3 bottom-3 rounded-xl bg-black/75 px-3.5 py-2 text-xs text-white backdrop-blur-xs">
                  {faceEngineStatus === 'loading' ? 'Memuat model wajah...' : faceStatusMsg}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {!cameraActive ? (
                <Button
                  onClick={() =>
                    mode === 'qr'
                      ? void startQrCamera()
                      : void startFaceCamera(mode === 'enroll')
                  }
                  className="min-h-[44px] flex-1"
                >
                  <Icon name="camera" size={15} />
                  {mode === 'qr'
                    ? 'Mulai Kios Scan QR'
                    : mode === 'wajah'
                      ? 'Mulai Kios Wajah Asli'
                      : 'Buka Kamera Pendaftaran'}
                </Button>
              ) : (
                <Button
                  variant="outline"
                  onClick={stopAllCameras}
                  className="min-h-[44px] flex-1"
                >
                  <Icon name="close" size={15} />
                  Hentikan Kamera
                </Button>
              )}

              {mode === 'enroll' && cameraActive && faceEngineStatus === 'ready' && (
                <Button
                  disabled={capturingSample}
                  onClick={() => void handleCaptureEnrollSample()}
                  className="min-h-[44px] flex-1"
                >
                  <Icon name="face" size={15} />
                  {capturingSample
                    ? 'Merekam...'
                    : `Ambil Sampel (${enrollSamples.length}/3)`}
                </Button>
              )}
            </div>

            {mode === 'qr' && (
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  resolveQrPayload(manualCode)
                  setManualCode('')
                }}
                className="flex gap-2 border-t border-[var(--color-line)] pt-3"
              >
                <Input
                  value={manualCode}
                  onChange={(e) => setManualCode(e.target.value)}
                  placeholder="Atau ketik / tempel NIS siswa secara cepat..."
                  className="min-h-[42px]"
                />
                <Button type="submit" variant="outline" className="min-h-[42px] shrink-0">
                  Catat Hadir
                </Button>
              </form>
            )}

            {mode === 'wajah' && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] px-3.5 py-2.5 text-xs">
                <span className="text-[var(--color-ink-muted)]">
                  Ambang kemiripan wajah: <strong className="font-mono-num">{Math.round(similarityThreshold * 100)}%</strong>
                </span>
                <input
                  type="range"
                  min={0.45}
                  max={0.78}
                  step={0.02}
                  value={similarityThreshold}
                  onChange={(e) => setSimilarityThreshold(Number(e.target.value))}
                  aria-label="Ambang kemiripan wajah"
                  className="w-36 accent-[var(--color-brand)]"
                />
              </div>
            )}
          </CardContent>
        </Card>

        {/* Right: Enrollment Form OR Today's Scan Log */}
        <Card className="lg:col-span-5">
          {mode === 'enroll' ? (
            <>
              <CardHeader>
                <CardTitle>Simpan Profil Wajah Siswa</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">
                    Pilih Siswa *
                  </label>
                  <Select
                    value={enrollStudentId}
                    onChange={(e) => {
                      setEnrollStudentId(e.target.value)
                      setEnrollSamples([])
                    }}
                  >
                    <option value="">-- Pilih siswa --</option>
                    {activeStudents.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.nama} ({s.kelas} · {s.nis})
                      </option>
                    ))}
                  </Select>
                </div>

                <label className="flex items-start gap-2.5 rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] p-3 text-xs leading-relaxed text-[var(--color-ink-muted)]">
                  <input
                    type="checkbox"
                    checked={consentChecked}
                    onChange={(e) => setConsentChecked(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-[var(--color-brand)]"
                  />
                  <span>
                    Saya memastikan persetujuan wali murid (UU PDP) untuk menyimpan{' '}
                    <strong>vektor numerik wajah saja</strong> (tanpa menyimpan foto mentah).
                  </span>
                </label>

                <Button
                  disabled={!enrollStudentId || !consentChecked || enrollSamples.length < 2}
                  onClick={() => void handleSaveEnrolledFace()}
                  className="min-h-[44px] w-full"
                >
                  Simpan Profil Wajah ({enrollSamples.length} Sampel)
                </Button>

                <div className="border-t border-[var(--color-line)] pt-3">
                  <p className="mb-2 text-xs font-semibold text-[var(--color-ink)]">
                    Wajah Terdaftar ({faceProfiles.length})
                  </p>
                  <div className="max-h-56 space-y-2 overflow-y-auto">
                    {faceProfiles.map((fp) => (
                      <div
                        key={fp.id}
                        className="flex items-center justify-between rounded-lg border border-[var(--color-line)] bg-[var(--color-canvas)] px-3 py-2 text-xs"
                      >
                        <div>
                          <p className="font-semibold text-[var(--color-ink)]">{fp.nama}</p>
                          <p className="font-mono-num text-[11px] text-[var(--color-ink-subtle)]">
                            {fp.kelas} · NIS {fp.nis} · {fp.sampleCount} sampel
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => void onDeleteFaceProfile(fp.studentId)}
                          aria-label={`Hapus profil wajah ${fp.nama}`}
                          className="rounded p-1.5 text-[var(--color-ink-subtle)] hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-ink)]"
                        >
                          <Icon name="trash" size={14} />
                        </button>
                      </div>
                    ))}
                    {faceProfiles.length === 0 && (
                      <p className="text-xs text-[var(--color-ink-subtle)]">
                        Belum ada siswa yang mendaftarkan profil wajah.
                      </p>
                    )}
                  </div>
                </div>
              </CardContent>
            </>
          ) : (
            <>
              <CardHeader>
                <CardTitle>Log Scan Kios Sesi Ini ({recentScans.length})</CardTitle>
              </CardHeader>
              <CardContent>
                {recentScans.length === 0 ? (
                  <p className="py-10 text-center text-xs text-[var(--color-ink-subtle)]">
                    Belum ada siswa yang dipindai pada sesi ini. Aktifkan kamera untuk memulai
                    mode kios.
                  </p>
                ) : (
                  <div className="max-h-[380px] space-y-2 overflow-y-auto">
                    {recentScans.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] px-3.5 py-2.5 text-xs"
                      >
                        <div>
                          <p className="font-semibold text-[var(--color-ink)]">
                            {item.studentName}
                          </p>
                          <p className="font-mono-num text-[11px] text-[var(--color-ink-subtle)]">
                            {item.kelas} · NIS {item.nis}
                          </p>
                        </div>
                        <div className="text-right">
                          <Badge variant="outline">
                            {item.method === 'qr' ? 'QR' : `Wajah ${item.confidence ?? 0}%`}
                          </Badge>
                          <p className="font-mono-num mt-0.5 text-[10px] text-[var(--color-ink-subtle)]">
                            {item.time}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </>
          )}
        </Card>
      </div>
    </div>
  )
}
