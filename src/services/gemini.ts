import type { QuestionInput, RpmModuleInput } from '../types/muria'

export const DEFAULT_GEMINI_MODEL = 'gemini-flash-latest'

export const GEMINI_FREE_TIER_MODELS = [
  { id: 'gemini-flash-latest', label: 'Gemini Flash Terbaru (Rekomendasi Gratis)' },
  { id: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash-Lite (Cepat & Hemat Kuota)' },
  { id: 'gemini-3.8-flash', label: 'Gemini 3.8 Flash (Kualitas Seimbang)' },
  { id: 'gemini-3-flash-preview', label: 'Gemini 3 Flash Preview' },
  { id: 'gemini-4-hydrogen', label: 'Gemini 4 Hydrogen (Gratis Terbaru)' },
] as const

interface GeminiResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: string }>
    }
  }>
  error?: { message?: string; status?: string; code?: number }
}

interface GeminiModelsResponse {
  models?: Array<{
    name?: string
    displayName?: string
    supportedGenerationMethods?: string[]
  }>
  error?: { message?: string }
}

export async function listAvailableGeminiModels(
  apiKey: string,
): Promise<Array<{ id: string; label: string }>> {
  const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models', {
    method: 'GET',
    headers: { 'x-goog-api-key': apiKey.trim() },
  })
  const payload = (await res.json()) as GeminiModelsResponse
  if (!res.ok) {
    throw new Error(payload.error?.message || `Gagal memuat daftar model (${res.status}).`)
  }
  const list = (payload.models ?? [])
    .filter((m) => (m.supportedGenerationMethods ?? []).includes('generateContent'))
    .map((m) => {
      const id = String(m.name ?? '').replace(/^models\//, '')
      return { id, label: m.displayName ? `${m.displayName} (${id})` : id }
    })
    .filter((m) => m.id.includes('gemini'))
  return list
}

async function callGeminiJson(
  apiKey: string,
  prompt: string,
  model?: string,
): Promise<string> {
  const chosenModel = (model || DEFAULT_GEMINI_MODEL).trim() || DEFAULT_GEMINI_MODEL
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(chosenModel)}:generateContent`
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey.trim(),
    },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        responseMimeType: 'application/json',
        temperature: 0.5,
      },
    }),
  })
  const payload = (await res.json()) as GeminiResponse
  if (!res.ok) {
    if (res.status === 429) {
      throw new Error(
        'Kuota gratis Gemini sedang penuh untuk sementara (429). Tunggu 1 menit atau ganti ke model Gemini Flash-Lite di Pengaturan.',
      )
    }
    throw new Error(payload.error?.message || `Permintaan Asisten AI gagal (${res.status}).`)
  }
  const text = payload.candidates?.[0]?.content?.parts?.[0]?.text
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
