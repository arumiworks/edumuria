import { readdirSync, readFileSync, statSync } from 'node:fs'
import { extname, join, relative } from 'node:path'

const ABSOLUTE_PATH = /(?:^|[\s"'`=(])((?:\/Users\/|\/home\/|[A-Za-z]:\\)[^\s"'`]+)/g
const FILE_PACKAGE = /(?:^|[\s"'`])file:(?:\/\/)?[^\s"'`]+/g
const OUTSIDE_LOAD = /(?:^|[\s"'`=(])(\.\.\/(?:edunexa-clone-data|edunexa-scrape|OPENCODE|institution-npsn-map)[^\s"'`]*)/g
const HISTORICAL_HINT = /\b(historis|sejarah|kutipan|audit|OPENCODE|jangan jalankan|komputer asal|sumber asal|LOKAL)\b/i
const EXEC_EXT = new Set(['.mjs', '.js', '.ts', '.tsx', '.json', '.yml', '.yaml', '.toml', '.sh'])
const SKIP_DIR = new Set(['.git', 'node_modules', 'dist', 'coverage'])

function lineKind(filePath, line) {
  const ext = extname(filePath)
  const trimmed = line.trim()
  if (ext === '.md' || ext === '.txt') return 'historical'
  if (trimmed.startsWith('//') || trimmed.startsWith('#') || trimmed.startsWith('*') || trimmed.startsWith('/*')) {
    return HISTORICAL_HINT.test(line) ? 'historical' : 'comment'
  }
  if (HISTORICAL_HINT.test(line) && (ext === '.md' || /kutipan historis/i.test(line))) return 'historical'
  return 'active'
}

function collectMatches(line, regex) {
  const found = []
  regex.lastIndex = 0
  let match
  while ((match = regex.exec(line))) {
    found.push(match[1] || match[0].trim())
  }
  return found
}

export function scanText(filePath, text) {
  const findings = []
  const lines = String(text).split(/\r?\n/)
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index]
    const kind = lineKind(filePath, line)
    const hits = [
      ...collectMatches(line, ABSOLUTE_PATH),
      ...collectMatches(line, FILE_PACKAGE),
      ...collectMatches(line, OUTSIDE_LOAD),
    ]
    for (const hit of hits) {
      const blocking = kind === 'active' && EXEC_EXT.has(extname(filePath) || '.mjs')
      findings.push({
        path: filePath,
        line: index + 1,
        hit,
        kind,
        blocking,
      })
    }
  }
  return findings
}

export function scanRequiredExample(text) {
  return scanText('contoh/wajib.mjs', text).filter((item) => item.blocking)
}

export function scanHistoricalQuote(text) {
  return scanText('docs/kutipan-historis.md', text).filter((item) => item.blocking)
}

function walk(dir, files = []) {
  for (const name of readdirSync(dir)) {
    if (SKIP_DIR.has(name)) continue
    const full = join(dir, name)
    const info = statSync(full)
    if (info.isDirectory()) walk(full, files)
    else files.push(full)
  }
  return files
}

export function scanRepo(root) {
  const findings = []
  for (const file of walk(root)) {
    const rel = relative(root, file)
    if (!EXEC_EXT.has(extname(file)) && extname(file) !== '.md') continue
    findings.push(...scanText(rel, readFileSync(file, 'utf8')))
  }
  return findings
}

export function blockingFindings(findings) {
  return findings.filter((item) => item.blocking)
}
