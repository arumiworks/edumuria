import path from 'node:path'

// Pekerjaan migrasi terpisah dari pemasangan, pengujian, pembangunan dan rilis.
const input = process.env.EDUMURIA_LEGACY_ROOT?.trim()
if (!input || !path.isAbsolute(input) || process.env.CI) {
  throw new Error('Migrasi lama nonaktif. Jangan jalankan skrip ini dalam tugas agen atau CI.')
}
export const legacyRoot = path.resolve(input)
