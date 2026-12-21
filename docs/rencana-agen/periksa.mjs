// Jalankan dengan Node dari lokasi mana pun. Hanya membaca dokumen lokal.
import { readFileSync, existsSync, readdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = dirname(fileURLToPath(import.meta.url))
const read = file => readFileSync(resolve(root, file), 'utf8')
const check = (ok, message) => { if (!ok) throw new Error(message) }
const numbered = (prefix, n) => Array.from({length: n}, (_, i) => prefix + String(i + 1).padStart(2, '0'))
const rows = file => read(file).split(/\r?\n/).filter(x => x.startsWith('| ')).map(x => x.split('|').slice(1, -1).map(c => c.trim()))
const unique = (xs, expected, label) => {
  check(xs.length === expected.length && new Set(xs).size === xs.length &&
    expected.every(x => xs.includes(x)), label + ' tidak lengkap atau ganda')
}
const audits = new Map()
const statuses = { Tersedia: 0, Parsial: 0, 'Belum ditemukan': 0, 'Perlu verifikasi': 0 }
for (const [file, prefix, n] of [['portal', 'A', 63], ['kelas', 'K', 66], ['pembelajaran', 'P', 50]]) {
  const items = rows('audit-' + file + '.md').filter(r => /^[AKP]\d/.test(r[0]))
  unique(items.map(r => r[0]), numbered(prefix, n), file)
  for (const row of items) {
    const [id, , status] = row
    check(row.length === 5 && row.every(Boolean) && Object.hasOwn(statuses, status), 'Baris audit ' + id)
    statuses[status]++
    audits.set(id, { status, row })
  }
}
const linkId = label => label === '[S00](bukti/S00.md)' ? 'S00'
  : label.match(/^\[((?:S|PRE-)\d+)\]\(sesi\/\1\.md\)$/)?.[1]
const prep = numbered('PRE-', 3)
const sessions = [...prep, 'S00', ...numbered('S', 38)]
const cardPath = id => (id === 'S00' ? 'bukti/' : 'sesi/') + id + '.md'
const table = rows('README.md').filter(r => linkId(r[0]))
const state = rows('status.md').filter(r => linkId(r[0]))
unique(table.map(r => linkId(r[0])), sessions, 'Daftar sesi')
unique(state.map(r => linkId(r[0])), sessions, 'Status')
const cards = sessions.filter(id => id !== 'S00')
unique(readdirSync(resolve(root, 'sesi')).filter(f => f.endsWith('.md')), cards.map(id => id + '.md'), 'Kartu')
const statusOf = k => state.find(r => linkId(r[0]) === k)[2]
const prerequisites = new Map()
const features = rows('sesi/PRE-01.md').filter(r => /^F\d\d /.test(r[0]))
unique(features.map(r => r[0].slice(0, 3)), numbered('F', 18), 'Temuan tambahan')
for (const [id, owner, test] of features) {
  check(owner?.match(/^\[(S\d\d)\]\(\1\.md\)/) && test, 'Pemilik dan uji ' + id)
}
const owners = new Map()
const technical = new Set()
const expand = spec => spec.split(' · ').flatMap(part => {
  if (!part.includes('-')) return [part]
  const [a,b] = part.split('-')
  check(a[0] === b[0] && +a.slice(1) < +b.slice(1), 'Rentang salah ' + part)
  return numbered(a[0], +b.slice(1)).slice(+a.slice(1) - 1)
})
for (const [label, name, deps, spec] of table) {
  const key = linkId(label)
  const report = state.find(r => r[0] === label)
  check(report?.[1] === name && ['Siap','Menunggu','Berjalan','Lanjut','Terblokir','Lulus'].includes(report[2]), 'Status ' + key)
  if (report[2] === 'Lulus') check(existsSync(resolve(root, 'bukti', key + '.md')), 'Bukti ' + key)
  const body = read(cardPath(key))
  const req = deps === 'Awal' ? [] : deps.split(', ')
  prerequisites.set(key, req)
  const pos = sessions.indexOf(key)
  if (pos <= sessions.indexOf('S01')) {
    unique(req, pos ? [sessions[pos - 1]] : [], 'Urutan ' + key)
  } else {
    check(req.length && req.every(d => /^S\d\d$/.test(d) && sessions.includes(d) && d < key), 'Prasyarat ' + key)
  }
  if (['Siap','Berjalan','Lanjut','Lulus'].includes(report[2])) {
    check(req.every(d => statusOf(d) === 'Lulus'), 'Prasyarat belum lulus untuk ' + key)
  }
  if (key === 'S00') continue
  check(body.startsWith('# ' + key + ' · ' + name), 'Judul ' + key)
  const depLine = body.split('\n').find(l => l.startsWith('**Prasyarat**'))
  unique(depLine.match(/(?:PRE-|S)\d{2}/g) ?? [], req, 'Dependensi ' + key)
  if (prep.includes(key)) {
    check(body.includes('LOKAL') && body.includes('CLOUD'), 'Lokasi ' + key)
    check(body.includes('node docs/rencana-agen/periksa.mjs ' + key), 'Perintah ' + key)
  } else {
    const ids = body.match(/\*\*Cakupan\*\* ([A-Z0-9 ]+)\./)[1].split(' ')
    unique(ids, expand(spec), 'Cakupan ' + key)
    const auditIds = ids.filter(id => !id.startsWith('T'))
    if (auditIds.length) check(body.includes('node docs/rencana-agen/periksa.mjs ' + key), 'Perintah ' + key)
    for (const id of ids) {
      if (id.startsWith('T')) { technical.add(id); continue }
      check(audits.has(id) && !owners.has(id), 'Penanggung jawab ' + id)
      owners.set(id, key)
    }
  }
  unique([...body.matchAll(/^### ((?:PRE-|S)\d+-[ABC])\r?$/gm)].map(m => m[1]), ['A','B','C'].map(a => key + '-' + a), 'Subagen ' + key)
  const lanes = body.split('\n').filter(l => l.startsWith('- **Hak edit**')).map(l =>
    [...l.matchAll(/\x60([^\x60]+)\x60/g)].map(m => m[1].toLowerCase().replace(/\/$/, '')))
  check(lanes.length === 3 && lanes.every(l => l.length >= 2), 'Hak edit ' + key)
  for (const [i,lane] of lanes.entries()) for (const p of lane) {
    for (const q of lanes.slice(i + 1).flat()) {
      check(p !== q && !p.startsWith(q + '/') && !q.startsWith(p + '/'), 'Benturan ' + key + ' ' + p)
    }
  }
}
unique([...technical], numbered('T', 10), 'Rekomendasi')
unique([...owners.keys()], [...audits.keys()], 'Pemilik butir')
const index = rows('indeks.md').filter(r => /^[APK]\d/.test(r[0]))
unique(index.map(r => r[0]), [...audits.keys()], 'Indeks')
for (const [id,status,link] of index) {
  check(owners.get(id) === linkId(link) && status === audits.get(id).status, 'Indeks ' + id)
}
const totals = rows('README.md').find(r => r[0].includes('Total butir'))
check([...Object.values(statuses),audits.size].every((n,i) => Number(totals[i+1].replaceAll('*','')) === n), 'Jumlah di README')
let links = 0
for (const file of readdirSync(root, {recursive: true}).filter(f => f.endsWith('.md'))) {
  for (const [,ref] of read(file).matchAll(/\]\(([^)\n]+)\)/g)) {
    if (/^https?:|^#/.test(ref)) continue
    check(existsSync(resolve(root, dirname(file), ref.split('#')[0])), 'Tautan ' + file + ' ke ' + ref)
    links++
  }
}
const key = process.argv[2]?.toUpperCase()
if (!key) {
  console.log('OK', {butir: audits.size, ...statuses, rincianPRE: features.length, kartu: cards.length, subagenKartu: cards.length * 3, teknis: technical.size, tautanLokal: links})
} else {
  check(sessions.includes(key), 'Pilih PRE-01 sampai PRE-03 atau S00 sampai S38')
  const pending = prerequisites.get(key).filter(d => statusOf(d) !== 'Lulus')
  console.log('Status', statusOf(key), '· Prasyarat tertunda', pending.join(', ') || 'tidak ada')
  console.log(read(cardPath(key)))
  for (const row of features) {
    if (row[1].includes('[' + key + ']')) console.log(row.join(' | '))
  }
  for (const [id, owner] of owners) {
    if (owner === key) {
      const [, source, status, evidence, acceptance] = audits.get(id).row
      console.log([id + ' · ' + status, source, evidence, acceptance, ''].join('\n'))
    }
  }
}
