import assert from 'node:assert/strict'
import * as fs from 'node:fs'
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import * as XLSX from 'xlsx'

XLSX.set_fs(fs)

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

const { exportAttendanceExcel, exportClassBooksExcel, exportGradesExcel, exportStudentsExcel } = await import(
  '../src/utils/exportDocuments.ts'
)

function sheetText(dir, fileName) {
  const workbook = XLSX.read(readFileSync(join(dir, fileName)))
  return workbook.SheetNames.map((name) => XLSX.utils.sheet_to_csv(workbook.Sheets[name])).join('\n')
}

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
    exportClassBooksExcel(
      [
        {
          id: 'buku-1',
          bookType: 'kenaikan',
          tanggal: '2026-06-20',
          kelas: '1A',
          judul: 'Kenaikan sintetis',
          subjek: 'Siti Contoh',
          kategori: 'Naik',
          status: 'Selesai',
          detail: 'Data sintetis',
          tindakLanjut: '-',
          npsn: '20100001',
          isDummy: true,
          createdAt: null,
        },
      ],
      'Kenaikan Kelas',
      { namaSekolah: 'SD Contoh' },
    )
    const files = readdirSync(dir).filter((name) => name.endsWith('.xlsx'))
    assert.equal(files.length, 4)
    const studentsFile = files.find((name) => name.includes('data-siswa'))
    const attendanceFile = files.find((name) => name.includes('presensi'))
    const gradesFile = files.find((name) => name.includes('penilaian'))
    const booksFile = files.find((name) => name.includes('kenaikan-kelas'))
    assert.ok(studentsFile && attendanceFile && gradesFile && booksFile)
    assert.match(sheetText(dir, studentsFile), /Siti Contoh/)
    assert.match(sheetText(dir, attendanceFile), /Hadir/)
    assert.match(sheetText(dir, gradesFile), /Matematika/)
    assert.match(sheetText(dir, booksFile), /Kenaikan sintetis/)
  } finally {
    process.chdir(previous)
    rmSync(dir, { recursive: true, force: true })
  }
})
