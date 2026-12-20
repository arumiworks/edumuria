import { auth } from '../lib/firebase'
import type { QuestionInput, RpmModuleInput } from '../types/muria'

export const DEFAULT_GEMINI_MODEL = 'gemini-flash-latest'

export const GEMINI_FREE_TIER_MODELS = [
  { id: DEFAULT_GEMINI_MODEL, label: 'Gemini Flash' },
] as const

type GeminiAction = { operation: 'models' } | { operation: 'generate'; model: string; prompt: string }

async function requestGemini(apiKey: string, action: GeminiAction) {
  const user = auth?.currentUser
  if (!user) throw new Error('Silakan masuk kembali untuk menggunakan Gemini.')
  const token = await user.getIdToken()
  if (user !== auth?.currentUser) throw new Error('Sesi pengguna berubah. Silakan ulangi.')
  const res = await fetch('/api/ai/gemini', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ ...action, apiKey: apiKey.trim() }),
    cache: 'no-store',
    redirect: 'error',
    mode: 'same-origin',
  })
  if (user !== auth?.currentUser) throw new Error('Sesi pengguna berubah. Silakan ulangi.')
  if (!res.ok) {
    switch (res.status) {
      case 401: throw new Error('Sesi kedaluwarsa. Silakan masuk kembali.')
      case 403: throw new Error('Akses ditolak. Periksa izin akun, kunci dan model Gemini.')
      case 400:
      case 404: throw new Error('Periksa kunci Gemini, model yang tersedia dan masukan Anda.')
      case 413: throw new Error('Masukan terlalu panjang. Ringkas materi dan coba lagi.')
      case 429: throw new Error('Kuota Gemini sementara habis. Coba lagi nanti atau ganti model.')
      default: throw new Error('Layanan Gemini belum dapat dihubungi. Silakan coba lagi.')
    }
  }
  return (await res.json()) as { models?: Array<{ id: string; label: string }>; text?: string }
}

export async function listAvailableGeminiModels(
  apiKey: string,
): Promise<Array<{ id: string; label: string }>> {
  const payload = await requestGemini(apiKey, { operation: 'models' })
  return payload.models ?? []
}

async function callGeminiJson(
  apiKey: string,
  prompt: string,
  model?: string,
): Promise<string> {
  const chosenModel = (model || DEFAULT_GEMINI_MODEL).trim() || DEFAULT_GEMINI_MODEL
  const { text } = await requestGemini(apiKey, { operation: 'generate', model: chosenModel, prompt })
  if (!text) {
    throw new Error('Respons Asisten AI kosong. Silakan coba ulangi lagi.')
  }
  return text
}

export async function testGeminiConnection(apiKey: string, model?: string): Promise<string> {
  const chosenModel = (model || DEFAULT_GEMINI_MODEL).trim() || DEFAULT_GEMINI_MODEL
  const raw = await callGeminiJson(
    apiKey,
    'Kembalikan JSON {"status":"ok","pesan":"Koneksi Gemini EduMuria berhasil."}',
    chosenModel,
  )
  const parsed = JSON.parse(raw) as Record<string, unknown>
  return String(parsed.pesan ?? `Koneksi berhasil menggunakan ${chosenModel}.`)
}

export async function generateRpmWithGemini(
  apiKey: string,
  seed: Pick<RpmModuleInput, 'judul' | 'mapel' | 'fase' | 'kelas' | 'alokasiWaktu'>,
  model?: string,
): Promise<
  Pick<
    RpmModuleInput,
    | 'dimensiProfil'
    | 'praktikPedagogis'
    | 'capaianPembelajaran'
    | 'tujuanPembelajaran'
    | 'langkahKegiatan'
    | 'asesmen'
  >
> {
  const prompt = `Anda adalah ahli penyusun Rencana Pembelajaran Mendalam (RPM) Kurikulum Merdeka Indonesia.
Buatkan draf RPM lengkap, konkret, dan siap diterapkan guru untuk:
- Topik/Judul: ${seed.judul}
- Mata Pelajaran: ${seed.mapel}
- Fase: ${seed.fase}
- Kelas: ${seed.kelas}
- Alokasi Waktu: ${seed.alokasiWaktu}

Kembalikan JSON dengan tepat 6 field string berbahasa Indonesia:
{
  "dimensiProfil": "Sebutkan 2-3 Dimensi Profil Lulusan relevan (mis. Penalaran Kritis, Kreativitas, Kolaborasi, Kemandirian)",
  "praktikPedagogis": "Model/strategi pembelajaran mendalam (mis. Pembelajaran Berbasis Masalah / Inkuiri / Proyek) beserta lingkungan & pemanfaatan digital",
  "capaianPembelajaran": "...",
  "tujuanPembelajaran": "1. ...\n2. ...\n3. ...",
  "langkahKegiatan": "Awal (Berkesadaran):\n- ...\n\nInti (Memahami, Mengaplikasi, Merefleksi secara Bermakna & Menggembirakan):\n- ...\n\nPenutup:\n- ...",
  "asesmen": "Asesmen Awal: ...\nAsesmen Proses (Formatif): ...\nAsesmen Akhir (Sumatif) & Rubrik Singkat: ..."
}`

  const raw = await callGeminiJson(apiKey, prompt, model)
  const parsed = JSON.parse(raw) as Record<string, unknown>
  return {
    dimensiProfil: String(parsed.dimensiProfil ?? ''),
    praktikPedagogis: String(parsed.praktikPedagogis ?? ''),
    capaianPembelajaran: String(parsed.capaianPembelajaran ?? ''),
    tujuanPembelajaran: String(parsed.tujuanPembelajaran ?? ''),
    langkahKegiatan: String(parsed.langkahKegiatan ?? ''),
    asesmen: String(parsed.asesmen ?? ''),
  }
}

export async function generateQuestionWithGemini(
  apiKey: string,
  seed: Pick<QuestionInput, 'mapel' | 'kelas' | 'tipe' | 'tingkat'> & { topik: string },
  model?: string,
): Promise<
  Pick<QuestionInput, 'pertanyaan' | 'opsiA' | 'opsiB' | 'opsiC' | 'opsiD' | 'kunci' | 'pembahasan'>
> {
  const prompt = `Anda adalah pembuat soal ujian sekolah Indonesia (Kurikulum Merdeka).
Buatkan 1 soal bermutu dengan spesifikasi:
- Mata Pelajaran: ${seed.mapel}
- Kelas: ${seed.kelas}
- Topik: ${seed.topik}
- Tipe Soal: ${seed.tipe}
- Tingkat Kesulitan: ${seed.tingkat}

Kembalikan JSON dengan tepat 7 field string berbahasa Indonesia:
{
  "pertanyaan": "...",
  "opsiA": "(kosongkan jika Uraian)",
  "opsiB": "(kosongkan jika Uraian)",
  "opsiC": "(kosongkan jika Uraian)",
  "opsiD": "(kosongkan jika Uraian)",
  "kunci": "A/B/C/D atau jawaban singkat untuk Uraian",
  "pembahasan": "..."
}`

  const raw = await callGeminiJson(apiKey, prompt, model)
  const parsed = JSON.parse(raw) as Record<string, unknown>
  return {
    pertanyaan: String(parsed.pertanyaan ?? ''),
    opsiA: String(parsed.opsiA ?? ''),
    opsiB: String(parsed.opsiB ?? ''),
    opsiC: String(parsed.opsiC ?? ''),
    opsiD: String(parsed.opsiD ?? ''),
    kunci: String(parsed.kunci ?? ''),
    pembahasan: String(parsed.pembahasan ?? ''),
  }
}
