import { legacyRoot as WORKSPACE_ROOT } from './migrate/legacy-input.mjs'
import fs from 'node:fs'
import path from 'node:path'

const ROOT = path.resolve(import.meta.dirname, '..')
const DATA_ROOT = path.join(WORKSPACE_ROOT, 'data')
const KUDUS_PATH = path.join(ROOT, 'public', 'data_npsn_kudus.json')
const OUT_PUBLIC_PATH = path.join(ROOT, 'public', 'data_sekolah_referensi.json')
const OUT_MAP_PATH = path.join(WORKSPACE_ROOT, 'institution-npsn-map.json')

const SKIP_TEST_IDS = new Set(['sd-endunexa', 'sdcoba', 'test', 'user'])

function norm(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/\bsd\s*negeri\b/g, 'sd')
    .replace(/\bsdn\b/g, 'sd')
    .replace(/\bsd\s*n\b/g, 'sd')
    .replace(/\bsd\s*it\b/g, 'sdit')
    .replace(/\b0+(\d)/g, '$1')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

function cleanCity(raw) {
  const s = String(raw || '').trim()
  if (!s || /^edunexa$/i.test(s) || /^kota$/i.test(s)) return ''
  if (/kudus/i.test(s)) return 'Kab. Kudus'
  if (/pati/i.test(s)) return 'Kab. Pati'
  if (/jepara/i.test(s)) return 'Kab. Jepara'
  if (/brebes/i.test(s)) return 'Kab. Brebes'
  if (/blora/i.test(s)) return 'Kab. Blora'
  if (/klaten/i.test(s)) return 'Kab. Klaten'
  if (/grobogan/i.test(s)) return 'Kab. Grobogan'
  if (/wonogiri/i.test(s)) return 'Kab. Wonogiri'
  return s
}

function cleanDistrict(raw) {
  const s = String(raw || '').trim()
  if (!s || /^edunexa$/i.test(s)) return ''
  return s.replace(/^kec\.?\s*/i, '').trim()
}

const kudusRaw = JSON.parse(fs.readFileSync(KUDUS_PATH, 'utf8'))
const instRaw = JSON.parse(fs.readFileSync(path.join(DATA_ROOT, 'rtdb', 'rtdb_institutions.json'), 'utf8'))
const usersRaw = JSON.parse(fs.readFileSync(path.join(DATA_ROOT, 'rtdb', 'users_tanpa_kredensial.json'), 'utf8'))

const byNpsn = new Map()
const kudusByNorm = new Map()

for (const s of kudusRaw) {
  const entry = {
    npsn: String(s.npsn).trim(),
    nama: String(s.nama).trim(),
    bentuk: String(s.bentuk || 'SD').trim(),
    status: s.status === 'Swasta' ? 'Swasta' : 'Negeri',
    kabupaten: 'Kab. Kudus',
    kecamatan: String(s.kecamatan || '').trim(),
    desa: String(s.desa || '').trim(),
    kode_pos: String(s.kode_pos || '').trim(),
    alamat: String(s.alamat || '').trim(),
  }
  byNpsn.set(entry.npsn, entry)
  kudusByNorm.set(norm(entry.nama), entry)
}

// Collect NPSN & address metadata from users_tanpa_kredensial.json
const userMetaByInst = new Map()
for (const u of Object.values(usersRaw)) {
  const instId = String(u.institutionId || '').trim()
  if (!instId) continue
  const cur = userMetaByInst.get(instId) || {}
  const pp = u.principalProfile || {}
  const pr = u.profile || {}
  const cleanNpsn = String(pp.schoolNpsn || '').replace(/\D/g, '')
  if (cleanNpsn.length >= 6 && !cur.npsn) cur.npsn = cleanNpsn
  if (!cur.kecamatan) cur.kecamatan = cleanDistrict(pp.district || pr.kecamatan)
  if (!cur.kabupaten) cur.kabupaten = cleanCity(pp.city || pr.kota)
  if (!cur.desa && pp.village) cur.desa = String(pp.village).trim()
  if (!cur.alamat) cur.alamat = String(pp.address || pr.alamat || '').trim()
  if (!cur.kode_pos && pp.postalCode) cur.kode_pos = String(pp.postalCode).trim()
  if (!cur.status && pp.schoolStatus) {
    cur.status = /swasta/i.test(pp.schoolStatus) ? 'Swasta' : 'Negeri'
  }
  userMetaByInst.set(instId, cur)
}

const institutionMap = {}
let addedNonKudus = 0
let skippedTest = 0

for (const [instId, data] of Object.entries(instRaw)) {
  if (SKIP_TEST_IDS.has(instId)) {
    skippedTest++
    continue
  }

  const sp = data.schoolProfile || {}
  const um = userMetaByInst.get(instId) || {}
  const isLegacyDemo = instId === 'edunexa'
  const rawName = isLegacyDemo
    ? 'SD Demo EduMuria'
    : String(sp.namaSekolah || data.name || instId)
        .replace(/edunexa/gi, 'EduMuria')
        .replace(/muriaedu/gi, 'EduMuria')
        .trim()

  let resolvedNpsn = ''
  let matchedBy = ''
  let refEntry = null

  if (isLegacyDemo) {
    resolvedNpsn = 'edumuria-demo'
    matchedBy = 'rebranded-demo'
  } else if (um.npsn) {
    resolvedNpsn = um.npsn
    matchedBy = 'principalProfile'
    refEntry = byNpsn.get(resolvedNpsn) || null
  } else {
    const k = kudusByNorm.get(norm(rawName)) || kudusByNorm.get(norm(instId))
    if (k) {
      resolvedNpsn = k.npsn
      matchedBy = 'kudusNameMatch'
      refEntry = k
    } else {
      resolvedNpsn = instId
      matchedBy = 'institutionId'
    }
  }

  const kabupaten =
    cleanCity(sp.kabupatenKota) || um.kabupaten || refEntry?.kabupaten || ''
  const kecamatan =
    cleanDistrict(sp.kecamatan) || um.kecamatan || refEntry?.kecamatan || ''
  const desa = String(sp.desaKelurahan || um.desa || refEntry?.desa || '').trim()
  const kode_pos = String(sp.kodePos || um.kode_pos || refEntry?.kode_pos || '').trim()
  const alamat = String(sp.alamatLengkap || um.alamat || refEntry?.alamat || '').trim()
  const bentuk = refEntry?.bentuk || (/mi\b/i.test(rawName) ? 'MI' : /smp/i.test(rawName) ? 'SMP' : 'SD')
  const status =
    refEntry?.status ||
    um.status ||
    (/sdit|swasta|muhammadiyah|islam|kristen|katolik/i.test(rawName) ? 'Swasta' : 'Negeri')

  institutionMap[instId] = {
    institutionId: instId,
    npsn: resolvedNpsn,
    nama: refEntry?.nama || rawName,
    bentuk,
    status,
    kabupaten,
    kecamatan,
    desa,
    kode_pos,
    alamat,
    matchedBy,
  }

  if (!byNpsn.has(resolvedNpsn)) {
    byNpsn.set(resolvedNpsn, {
      npsn: resolvedNpsn,
      nama: rawName,
      bentuk,
      status,
      kabupaten,
      kecamatan,
      desa,
      kode_pos,
      alamat,
    })
    addedNonKudus++
  }
}

const mergedDirectory = Array.from(byNpsn.values()).sort((a, b) =>
  a.nama.localeCompare(b.nama, 'id'),
)

fs.writeFileSync(OUT_PUBLIC_PATH, JSON.stringify(mergedDirectory, null, 2), 'utf8')
fs.writeFileSync(OUT_MAP_PATH, JSON.stringify(institutionMap, null, 2), 'utf8')

console.log(
  JSON.stringify(
    {
      kudusBaseCount: kudusRaw.length,
      totalInstitutionsInLocal: Object.keys(instRaw).length,
      mappedInstitutions: Object.keys(institutionMap).length,
      skippedTest,
      addedNonKudusToDirectory: addedNonKudus,
      totalDirectoryEntries: mergedDirectory.length,
      outPublic: OUT_PUBLIC_PATH,
      outMap: OUT_MAP_PATH,
    },
    null,
    2,
  ),
)
