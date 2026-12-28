import assert from 'node:assert/strict'
import { mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (
      String(context.parentURL).includes('/src/') &&
      (specifier.startsWith('./') || specifier.startsWith('../')) &&
      !/\.(?:[cm]?js|ts|json)$/.test(specifier)
    ) {
      return nextResolve(`${specifier}.ts`, context)
    }
    return nextResolve(specifier, context)
  },
})

if (typeof globalThis.atob !== 'function') {
  globalThis.atob = (value) => Buffer.from(value, 'base64').toString('binary')
}
if (typeof globalThis.btoa !== 'function') {
  globalThis.btoa = (value) => Buffer.from(value, 'binary').toString('base64')
}
if (typeof globalThis.window === 'undefined') {
  globalThis.window = globalThis
}

const { exportAttendanceExcel, exportGradesExcel, exportStudentsExcel } = await import(
  '../src/utils/exportDocuments.ts'
)

const student = {
  id: 'siswa-sintetis',
  nis: '1001',
  nama: 'Siti Contoh',
  kelas: '1A',
  jenisKelamin: 'P',
  tanggalLahir: '2018-01-02',
  namaWali: 'Wali Contoh',
  telepon: '0800000000',
  alamat: 'Alamat sintetis',
  status: 'Aktif',
  npsn: '20100001',
  namaSekolah: 'SD Contoh',
  isDummy: true,
  createdAt: null,
  updatedAt: null,
}

test('synthetic export writes excel files from in-memory rows only', () => {
  const dir = mkdtempSync(join(tmpdir(), 'edumuria-export-'))
  const previous = process.cwd()
  process.chdir(dir)
  try {
    exportStudentsExcel([student], { namaSekolah: 'SD Contoh' })
    exportAttendanceExcel(
      [
        {
          id: 'hari-1',
          tanggal: '2026-01-05',
          kelas: '1A',
          npsn: '20100001',
          entries: { 'siswa-sintetis': 'Hadir' },
          updatedAt: null,
        },
      ],
      [student],
      { namaSekolah: 'SD Contoh' },
    )
    exportGradesExcel(
      [
        {
          id: 'nilai-1',
          studentId: 'siswa-sintetis',
          nis: '1001',
          namaSiswa: 'Siti Contoh',
          kelas: '1A',
          mapel: 'Matematika',
          semester: 'Ganjil',
          formatif: 80,
          sumatif: 82,
          pts: 78,
          pas: 84,
          nilaiAkhir: 81,
          predikat: 'B',
          npsn: '20100001',
          updatedAt: null,
        },
      ],
      [],
      { namaSekolah: 'SD Contoh' },
    )
    const files = readdirSync(dir).filter((name) => name.endsWith('.xlsx'))
    assert.equal(files.length, 3)
  } finally {
    process.chdir(previous)
    rmSync(dir, { recursive: true, force: true })
  }
})
