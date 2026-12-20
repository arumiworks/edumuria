import fs from 'node:fs'
import path from 'node:path'
import {
  deepRebrand,
  FirebaseRestClient,
  rebrandText,
  sanitizeDocId,
  toFirestoreFields,
} from './firebase-rest.mjs'

const ROOT = path.resolve(import.meta.dirname, '..', '..')
const WORKSPACE_ROOT = path.resolve(ROOT, '..')
const DATA_ROOT = path.join(WORKSPACE_ROOT, 'edunexa-clone-data', 'data')
const MAP_PATH = path.join(WORKSPACE_ROOT, 'institution-npsn-map.json')
const DEFAULT_SA_PATH = path.join(
  WORKSPACE_ROOT,
  'edumuriaapp-firebase-adminsdk-fbsvc-c4fce34174.json',
)

const args = process.argv.slice(2)
const APPLY = args.includes('--apply')
const INCLUDE_LARGE = args.includes('--include-large')
const SPARK_STUBS = args.includes('--spark-stubs')
const ONLY_ARG = args.find((a) => a.startsWith('--only='))
const ONLY_SET = ONLY_ARG
  ? new Set(ONLY_ARG.slice('--only='.length).split(',').map((s) => s.trim()).filter(Boolean))
  : null
const LIMIT_ARG = args.find((a) => a.startsWith('--limit='))
const LIMIT_PER_COLLECTION = LIMIT_ARG ? Number(LIMIT_ARG.slice('--limit='.length)) : Infinity
const DB_ARG = args.find((a) => a.startsWith('--db='))
const DATABASE_ID = DB_ARG ? DB_ARG.slice('--db='.length) : 'default'
const SA_ARG = args.find((a) => a.startsWith('--sa='))
const SA_PATH = SA_ARG ? SA_ARG.slice('--sa='.length) : DEFAULT_SA_PATH
const BATCH_SIZE = 200

const SKIP_TEST_IDS = new Set(['sd-endunexa', 'sdcoba', 'test', 'user'])

function shouldRun(collectionName, isLarge = false) {
  if (ONLY_SET) return ONLY_SET.has(collectionName)
  if (isLarge && !INCLUDE_LARGE) return false
  return true
}

function readJson(relPath) {
  return JSON.parse(fs.readFileSync(path.join(DATA_ROOT, relPath), 'utf8'))
}

function toIsoDate(val) {
  if (!val) return new Date().toISOString()
  if (typeof val === 'number') {
    const d = new Date(val > 1e12 ? val : val * 1000)
    return Number.isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString()
  }
  const d = new Date(String(val))
  return Number.isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString()
}

function minutesToHHMM(mins) {
  const m = Number(mins)
  if (!Number.isFinite(m) || m < 0) return ''
  const h = Math.floor(m / 60)
  const mm = m % 60
  return `${String(h).padStart(2, '0')}:${String(mm).padStart(2, '0')}`
}

function normalizeGender(jk) {
  const s = String(jk || '').trim().toUpperCase()
  if (s === 'P' || s.startsWith('PEREMPUAN') || s === 'W' || s === 'F') return 'P'
  return 'L'
}

function normalizeClassLevel(raw) {
  const s = String(raw || '').trim()
  if (!s) return 'Kelas 1'
  return s.slice(0, 40)
}

function loadInstitutionMap() {
  if (!fs.existsSync(MAP_PATH)) {
    throw new Error(`File mapping tidak ditemukan: ${MAP_PATH}. Jalankan build-school-directory.mjs dulu.`)
  }
  return JSON.parse(fs.readFileSync(MAP_PATH, 'utf8'))
}

function resolveSchool(instMap, instId, fallbackName = '') {
  const id = String(instId || '').trim()
  if (!id || SKIP_TEST_IDS.has(id)) return null
  const m = instMap[id]
  if (m) return m
  return {
    institutionId: id,
    npsn: id === 'edunexa' ? 'edumuria-demo' : id,
    nama: rebrandText(fallbackName || id),
    kabupaten: '',
    kecamatan: '',
    desa: '',
    kode_pos: '',
    alamat: '',
  }
}

function buildAllDatasets(instMap) {
  const datasets = []
  const nowIso = new Date().toISOString()

  // 1. institutions
  if (shouldRun('institutions')) {
    const rtdbInst = readJson('rtdb/rtdb_institutions.json')
    const docs = []
    for (const [instId, raw] of Object.entries(rtdbInst)) {
      const school = resolveSchool(instMap, instId, raw.name)
      if (!school) continue
      const sp = raw.schoolProfile || {}
      docs.push({
        id: sanitizeDocId(school.npsn),
        data: {
          npsn: school.npsn,
          sourceInstitutionId: instId,
          nama: school.nama,
          bentuk: school.bentuk || 'SD',
          status: school.status || 'Negeri',
          kabupaten: school.kabupaten || '',
          kecamatan: school.kecamatan || '',
          desa: school.desa || '',
          kodePos: school.kode_pos || '',
          alamat: school.alamat || '',
          emailSekolah: String(sp.emailSekolah || '').trim(),
          namaDinas: rebrandText(String(sp.namaDinas || '').trim()),
          hasLogo: Boolean(sp.logoSekolah),
          logoStoragePath: sp.logoSekolah ? `school_logos/${sanitizeDocId(school.npsn)}.png` : '',
          verifiedByPrincipal: Boolean(sp.verifiedByPrincipal),
          classCount: raw.classes ? Object.keys(raw.classes).length : 0,
          createdAt: { __timestamp: toIsoDate(sp.createdAt || nowIso) },
          updatedAt: { __timestamp: toIsoDate(sp.updatedAt || nowIso) },
        },
      })
    }
    datasets.push({ collection: 'institutions', docs })
  }

  // 2. students (from class_rosters.json)
  if (shouldRun('students')) {
    const rosters = readJson('firestore/class_rosters.json')
    const seenIds = new Set()
    const docs = []
    let skippedInvalid = 0
    for (const r of rosters) {
      const school = resolveSchool(instMap, r.institutionId, r.institution)
      if (!school) continue
      const kelas = normalizeClassLevel(r.className || r.classLevel || r.classId)
      const list = Array.isArray(r.students) ? r.students : []
      list.forEach((st, idx) => {
        const nama = rebrandText(String(st.nama || '').trim()).slice(0, 120)
        if (nama.length < 2) {
          skippedInvalid++
          return
        }
        let nis = String(st.nis || st.nisn || '').trim().slice(0, 30)
        if (nis.length < 2) {
          nis = `EM${String(st.no || idx + 1).padStart(4, '0')}`
        }
        const rawDocKey = `${school.npsn}__${r.classId || kelas}__${st.id || nis || idx}`
        const docId = sanitizeDocId(`stu_${rawDocKey}`)
        if (seenIds.has(docId)) return
        seenIds.add(docId)

        const wali = String(st.ayah || st.ibu || '').trim()
        const status = st.active === false ? 'Pindah' : 'Aktif'
        docs.push({
          id: docId,
          data: {
            nis,
            nisn: String(st.nisn || '').trim(),
            nama,
            kelas,
            jenisKelamin: normalizeGender(st.jk),
            tanggalLahir: String(st.tglahir || '').trim(),
            tempatLahir: String(st.tplahir || '').trim(),
            agama: String(st.agama || '').trim(),
            namaWali: wali,
            telepon: String(st.hp || '').trim(),
            alamat: String(st.alamat || '').trim(),
            status,
            npsn: school.npsn,
            namaSekolah: school.nama,
            academicYear: String(r.academicYear || '2026/2027'),
            photoUrl: '',
            isDummy: false,
            createdBy: 'edumuria-import',
            createdAt: { __timestamp: toIsoDate(st.importedAt || r._createTime || nowIso) },
            updatedAt: { __timestamp: toIsoDate(r._updateTime || nowIso) },
          },
        })
      })
    }
    datasets.push({ collection: 'students', docs, skippedInvalid })
  }

  // 3. class_schedules (from institution_jadwal_mapel.json)
  if (shouldRun('class_schedules')) {
    const jadwals = readJson('firestore/institution_jadwal_mapel.json')
    const docs = []
    for (const j of jadwals) {
      const school = resolveSchool(instMap, j.institutionId)
      if (!school) continue
      const classes = j.classes || {}
      for (const [classKey, cData] of Object.entries(classes)) {
        const kelas = classKey.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
        const slots = Array.isArray(cData?.slots) ? cData.slots : []
        slots.forEach((slot, idx) => {
          const waktu =
            slot.s != null && slot.e != null
              ? `${minutesToHHMM(slot.s)} - ${minutesToHHMM(slot.e)}`
              : ''
          const docId = sanitizeDocId(`sch_${school.npsn}_${classKey}_${idx}`)
          docs.push({
            id: docId,
            data: {
              hari: String(slot.d || 'Senin'),
              jamKe: String(idx + 1),
              waktu,
              kelas,
              mapel: rebrandText(String(slot.m || 'Umum')),
              guru: String(slot.k || '').replace(/^[um]:/, ''),
              npsn: school.npsn,
              academicYear: String(j.academicYear || '2026/2027'),
              isDummy: false,
              createdBy: 'edumuria-import',
              createdAt: { __timestamp: toIsoDate(j._createTime || nowIso) },
            },
          })
        })
      }
    }
    datasets.push({ collection: 'class_schedules', docs })
  }

  // 4. kaldik_events (from institution_kaldik.json)
  if (shouldRun('kaldik_events')) {
    const kaldiks = readJson('firestore/institution_kaldik.json')
    const docs = []
    for (const k of kaldiks) {
      const school = resolveSchool(instMap, k.institutionId, k.institution)
      if (!school) continue
      const items = Array.isArray(k.items) ? k.items : []
      items.forEach((it, idx) => {
        const awal = String(it.d || '').trim()
        const judul = rebrandText(String(it.n || '').trim())
        if (!awal || !judul) return
        const jenis = ['holiday', 'pts', 'sas', 'other'].includes(String(it.t))
          ? String(it.t)
          : 'other'
        docs.push({
          id: sanitizeDocId(`kld_${school.npsn}_${awal}_${idx}`),
          data: {
            awal,
            akhir: awal,
            judul,
            jenis,
            npsn: school.npsn,
            academicYear: String(k.academicYear || '2026/2027'),
            isDummy: false,
            createdBy: 'edumuria-import',
            createdAt: { __timestamp: toIsoDate(k._createTime || nowIso) },
          },
        })
      })
    }
    datasets.push({ collection: 'kaldik_events', docs })
  }

  // 5. class_books (from class_inventory.json, buku_tamu_sekolah.json, student_mutations.json)
  if (shouldRun('class_books')) {
    const docs = []
    const inventories = readJson('firestore/class_inventory.json')
    for (const inv of inventories) {
      const school = resolveSchool(instMap, inv.institutionId, inv.institution)
      if (!school) continue
      const items = Array.isArray(inv.items) ? inv.items : []
      items.forEach((it, idx) => {
        docs.push({
          id: sanitizeDocId(`inv_${inv._id}_${it.id || idx}`),
          data: {
            bookType: 'inventaris',
            tanggal: `${it.thn || '2026'}-01-01`,
            kelas: normalizeClassLevel(inv.className || 'Umum'),
            judul: rebrandText(String(it.nama || it.kategori || 'Inventaris')),
            subjek: String(it.sumber || ''),
            kategori: String(it.kategori || ''),
            status: String(it.kondisi || 'Baik'),
            jumlah: Number(it.jml) || 1,
            detail: rebrandText(String(it.ket || '')),
            tindakLanjut: '',
            npsn: school.npsn,
            isDummy: false,
            createdBy: 'edumuria-import',
            createdAt: { __timestamp: toIsoDate(inv._createTime || nowIso) },
          },
        })
      })
    }

    const tamuList = readJson('firestore/buku_tamu_sekolah.json')
    for (const t of tamuList) {
      const school = resolveSchool(instMap, t.institutionId)
      if (!school) continue
      docs.push({
        id: sanitizeDocId(`tamu_${t._id}`),
        data: {
          bookType: 'buku_tamu',
          tanggal: String(t.tgl || '').trim(),
          kelas: normalizeClassLevel(t.kelas || 'Umum'),
          judul: rebrandText(String(t.keperluan || 'Kunjungan Tamu')),
          subjek: String(t.nama || ''),
          kategori: String(t.kategori || t.jabatan || 'Umum'),
          status: 'Tercatat',
          detail: rebrandText(
            [t.bertemu ? `Bertemu: ${t.bertemu}` : '', t.keterangan || ''].filter(Boolean).join(' · '),
          ),
          tindakLanjut: '',
          npsn: school.npsn,
          isDummy: false,
          createdBy: 'edumuria-import',
          createdAt: { __timestamp: toIsoDate(t._createTime || nowIso) },
        },
      })
    }

    const mutations = readJson('firestore/student_mutations.json')
    for (const m of mutations) {
      const school = resolveSchool(instMap, m.institutionId)
      if (!school) continue
      docs.push({
        id: sanitizeDocId(`mut_${m._id}`),
        data: {
          bookType: 'mutasi',
          tanggal: String(m.effectiveDate || '').trim(),
          kelas: normalizeClassLevel(m.toClass || m.fromClass || 'Umum'),
          judul: `Mutasi: ${m.type || 'Perubahan Kelas'}`,
          subjek: String(m.studentName || ''),
          kategori: String(m.type || ''),
          status: String(m.savingsAction || 'Selesai'),
          detail: rebrandText(
            [m.fromClass ? `Dari: ${m.fromClass}` : '', m.toClass ? `Ke: ${m.toClass}` : '', m.note || '']
              .filter(Boolean)
              .join(' · '),
          ),
          tindakLanjut: '',
          npsn: school.npsn,
          isDummy: false,
          createdBy: 'edumuria-import',
          createdAt: { __timestamp: toIsoDate(m._createTime || nowIso) },
        },
      })
    }
    datasets.push({ collection: 'class_books', docs })
  }

  // 6. announcements (from rtdb_settings.json & principal_notifications.json)
  if (shouldRun('announcements')) {
    const docs = []
    const settings = readJson('rtdb/rtdb_settings.json')
    if (settings.broadcastMessage || settings.broadcast) {
      docs.push({
        id: 'ann_global_broadcast',
        data: {
          judul: rebrandText(String(settings.broadcastTitle || 'Informasi EduMuria')),
          isi: rebrandText(String(settings.broadcastMessage || settings.broadcast || '')),
          kategori: 'Pengumuman',
          pengirim: 'Super Admin EduMuria',
          targetScope: 'all',
          npsn: '',
          isDummy: false,
          createdBy: 'edumuria-import',
          createdAt: { __timestamp: nowIso },
        },
      })
    }
    const notifs = readJson('firestore/principal_notifications.json')
    for (const n of notifs) {
      const school = resolveSchool(instMap, n.institutionId)
      if (!school) continue
      docs.push({
        id: sanitizeDocId(`pnotif_${n._id}`),
        data: {
          judul: rebrandText(String(n.title || n.type || 'Notifikasi Sekolah')),
          isi: rebrandText(String(n.message || n.body || n.summary || '')),
          kategori: 'Pengumuman',
          pengirim: String(n.createdByName || 'Kepala Sekolah'),
          targetScope: 'school',
          targetValue: school.npsn,
          npsn: school.npsn,
          isDummy: false,
          createdBy: 'edumuria-import',
          createdAt: { __timestamp: toIsoDate(n.createdAt || n._createTime || nowIso) },
        },
      })
    }
    datasets.push({ collection: 'announcements', docs })
  }

  // 7. Additional school/principal collections (directly mapped with npsn + rebranded)
  const directCollections = [
    { file: 'firestore/principal_records.json', col: 'principal_records', large: false },
    { file: 'firestore/institution_notulen.json', col: 'institution_notulen', large: false },
    { file: 'firestore/school_assets.json', col: 'school_assets', large: false },
    { file: 'firestore/school_cocurricular_plans.json', col: 'school_cocurricular_plans', large: false },
    { file: 'firestore/supervision_programs.json', col: 'supervision_programs', large: false },
    { file: 'firestore/supervision_assessments.json', col: 'supervision_assessments', large: false },
    { file: 'firestore/academic_curriculum_versions.json', col: 'academic_curriculum_versions', large: false },
    { file: 'firestore/academic_reference_versions.json', col: 'academic_reference_versions', large: false },
    { file: 'firestore/pengesahan_dokumen.json', col: 'pengesahan_dokumen', large: true },
  ]

  for (const spec of directCollections) {
    if (!shouldRun(spec.col, spec.large)) continue
    const arr = readJson(spec.file)
    const docs = []
    for (const item of arr) {
      const instId = item.institutionId || String(item._id || '').split('__')[0]
      const school = spec.col.startsWith('academic_')
        ? { npsn: '', nama: 'EduMuria' }
        : resolveSchool(instMap, instId, item.institution || item.sekolah)
      if (!school) continue
      const cleaned = deepRebrand(item)
      delete cleaned._id
      delete cleaned._createTime
      delete cleaned._updateTime
      cleaned.npsn = school.npsn
      cleaned.namaSekolah = school.nama
      cleaned.createdAt = { __timestamp: toIsoDate(item._createTime || item.createdAt || nowIso) }
      cleaned.updatedAt = { __timestamp: toIsoDate(item._updateTime || item.updatedAt || nowIso) }
      docs.push({
        id: sanitizeDocId(item._id),
        data: cleaned,
      })
    }
    datasets.push({ collection: spec.col, docs })
  }

  // 8. admin_messages & transfer_requests from RTDB
  if (shouldRun('admin_messages')) {
    const raw = readJson('rtdb/rtdb_admin_messages.json')
    const docs = Object.entries(raw || {}).map(([id, m]) => ({
      id: sanitizeDocId(`msg_${id}`),
      data: {
        ...deepRebrand(m),
        npsn: '',
        createdAt: { __timestamp: toIsoDate(m?.timestamp || nowIso) },
      },
    }))
    datasets.push({ collection: 'admin_messages', docs })
  }

  if (shouldRun('transfer_requests')) {
    const raw = readJson('rtdb/rtdb_transfer_requests.json')
    const docs = []
    for (const [id, t] of Object.entries(raw || {})) {
      const school = resolveSchool(instMap, t?.institutionId, t?.institution)
      if (!school) continue
      docs.push({
        id: sanitizeDocId(`trf_${id}`),
        data: {
          ...deepRebrand(t),
          npsn: school.npsn,
          namaSekolah: school.nama,
          createdAt: { __timestamp: toIsoDate(t?.createdAt || nowIso) },
        },
      })
    }
    datasets.push({ collection: 'transfer_requests', docs })
  }

  // 9. Modul Ajar & Bank Soal:
  //    - Mode --spark-stubs: ambil maks 3 RPM + 2 Bank Soal representatif per sekolah (ringan, tanpa Storage, aman kuota Spark 20k/hari)
  //    - Mode --include-large: impor seluruh 24.480 metadata modul
  if (SPARK_STUBS || shouldRun('rpm_modules', true) || shouldRun('question_bank', true)) {
    const moduls = readJson('firestore/modul_konten.json')
    const rpmDocs = []
    const soalDocs = []
    const rpmPerSchool = new Map()
    const soalPerSchool = new Map()
    const MAX_RPM_STUBS = 500
    const MAX_SOAL_STUBS = 250
    const MAX_RPM_PER_SCHOOL = 3
    const MAX_SOAL_PER_SCHOOL = 2

    for (const m of moduls) {
      const school = resolveSchool(instMap, m.institutionId)
      if (!school) continue
      const isSoal = m.kind === 'soal' || String(m._id || '').includes('__soal__')
      const base = {
        mapel: rebrandText(String(m.mapel || 'Umum')),
        kelas: normalizeClassLevel(m.className || m.classId || 'Kelas 1'),
        npsn: school.npsn,
        storagePath: String(m.storagePath || ''),
        academicYear: String(m.academicYear || '2026/2027'),
        isDummy: false,
        createdBy: String(m.createdBy || 'edumuria-import'),
        createdAt: { __timestamp: toIsoDate(m._createTime || m.updatedAt || nowIso) },
      }
      if (isSoal) {
        if (!SPARK_STUBS && !shouldRun('question_bank', true)) continue
        if (SPARK_STUBS) {
          if (soalDocs.length >= MAX_SOAL_STUBS) continue
          const cnt = soalPerSchool.get(school.npsn) || 0
          if (cnt >= MAX_SOAL_PER_SCHOOL) continue
          soalPerSchool.set(school.npsn, cnt + 1)
        }
        soalDocs.push({
          id: sanitizeDocId(`soal_${m._id}`),
          data: {
            ...base,
            tipe: 'Pilihan Ganda',
            tingkat: 'Sedang',
            pertanyaan: rebrandText(String(m.title || 'Paket Soal Pembelajaran')),
            opsiA: 'Pilihan A (siap dilengkapi guru)',
            opsiB: 'Pilihan B (siap dilengkapi guru)',
            opsiC: 'Pilihan C (siap dilengkapi guru)',
            opsiD: 'Pilihan D (siap dilengkapi guru)',
            kunci: 'A',
            pembahasan: SPARK_STUBS
              ? 'Kerangka bank soal tersinkronisasi — siap dilengkapi atau digenerasi ulang menggunakan AI EduMuria.'
              : m.storagePath
                ? `Konten lengkap tersimpan di Storage: ${m.storagePath}`
                : '',
          },
        })
      } else {
        if (!SPARK_STUBS && !shouldRun('rpm_modules', true)) continue
        if (SPARK_STUBS) {
          if (rpmDocs.length >= MAX_RPM_STUBS) continue
          const cnt = rpmPerSchool.get(school.npsn) || 0
          if (cnt >= MAX_RPM_PER_SCHOOL) continue
          rpmPerSchool.set(school.npsn, cnt + 1)
        }
        const clsNum = Number(String(base.kelas).match(/\d/)?.[0] || 1)
        const fase = clsNum <= 2 ? 'Fase A' : clsNum <= 4 ? 'Fase B' : 'Fase C'
        rpmDocs.push({
          id: sanitizeDocId(`rpm_${m._id}`),
          data: {
            ...base,
            judul: rebrandText(String(m.title || 'Modul Ajar Pembelajaran')),
            fase,
            alokasiWaktu: '2 JP (2 x 35 menit)',
            capaianPembelajaran: `Capaian Pembelajaran ${base.mapel} (${base.kelas}) sesuai Kurikulum Merdeka EduMuria.`,
            tujuanPembelajaran: `Peserta didik mampu memahami dan menerapkan materi ${rebrandText(String(m.title || base.mapel))}.`,
            langkahKegiatan: SPARK_STUBS
              ? '1. Pendahuluan & apersepsi (10 menit)\n2. Kegiatan inti eksplorasi & diskusi (50 menit)\n3. Refleksi & penutup (10 menit)\n\n(Kerangka modul hemat storage — siap dilengkapi atau digenerasi ulang oleh guru.)'
              : m.storagePath
                ? `Arsip modul lengkap tersimpan di Storage: ${m.storagePath}`
                : '',
            asesmen: 'Asesmen formatif (observasi, tanya jawab, dan lembar kerja peserta didik).',
          },
        })
      }
    }
    if (SPARK_STUBS || shouldRun('rpm_modules', true)) {
      datasets.push({ collection: 'rpm_modules', docs: rpmDocs })
    }
    if (SPARK_STUBS || shouldRun('question_bank', true)) {
      datasets.push({ collection: 'question_bank', docs: soalDocs })
    }
  }

  // 10. LARGE: attendance_history -> attendance (latest per school/class/date summary)
  if (shouldRun('attendance', true)) {
    const hist = readJson('firestore/attendance_history.json')
    const docs = []
    for (const h of hist) {
      const school = resolveSchool(instMap, h.institutionId)
      if (!school) continue
      const dateStr = String(h.createdAt || h._createTime || '').slice(0, 10) || '2026-07-01'
      docs.push({
        id: sanitizeDocId(`att_${h._id}`),
        data: {
          tanggal: dateStr,
          kelas: normalizeClassLevel(h.sectionDocumentId || 'Umum'),
          npsn: school.npsn,
          entries: {},
          revision: Number(h.revision || 1),
          action: String(h.action || 'update'),
          isDummy: false,
          updatedBy: String(h.actor || 'edumuria-import'),
          updatedAt: { __timestamp: toIsoDate(h.createdAt || h._createTime || nowIso) },
        },
      })
    }
    datasets.push({ collection: 'attendance', docs })
  }

  return datasets
}

async function main() {
  const instMap = loadInstitutionMap()
  const datasets = buildAllDatasets(instMap)

  const summary = datasets.map((d) => ({
    collection: d.collection,
    totalDocs: Math.min(d.docs.length, LIMIT_PER_COLLECTION),
    skippedInvalid: d.skippedInvalid || 0,
  }))
  const totalWrites = summary.reduce((a, b) => a + b.totalDocs, 0)

  console.log(
    JSON.stringify(
      {
        mode: APPLY ? 'APPLY (LIVE WRITE)' : 'DRY-RUN (NO WRITES)',
        databaseId: DATABASE_ID,
        includeLarge: INCLUDE_LARGE,
        totalWrites,
        collections: summary,
      },
      null,
      2,
    ),
  )

  if (!APPLY) {
    console.log('\nDry-run selesai. Jalankan dengan --apply untuk menulis ke Firestore.')
    return
  }

  const client = new FirebaseRestClient(SA_PATH, DATABASE_ID)
  const dbs = await client.listDatabases()
  if (!dbs.length) {
    throw new Error(
      `Belum ada database Firestore di proyek ${client.projectId}! Buat database '${DATABASE_ID}' dulu di Firebase Console.`,
    )
  }

  for (const ds of datasets) {
    const slice = ds.docs.slice(0, LIMIT_PER_COLLECTION)
    let okTotal = 0
    let failTotal = 0
    for (let i = 0; i < slice.length; i += BATCH_SIZE) {
      const chunk = slice.slice(i, i + BATCH_SIZE)
      const writes = chunk.map((item) => ({
        update: {
          name: client.docName(ds.collection, item.id),
          fields: toFirestoreFields(item.data),
        },
      }))
      const res = await client.batchWrite(writes)
      okTotal += res.ok
      failTotal += res.failed
      if ((i + chunk.length) % 1000 === 0 || i + chunk.length === slice.length) {
        console.log(`[${ds.collection}] ${i + chunk.length}/${slice.length} (ok=${okTotal}, fail=${failTotal})`)
      }
    }
  }
  console.log('\nMigrasi Firestore selesai!')
}

main().catch((err) => {
  console.error('ERROR:', err.message)
  process.exit(1)
})
