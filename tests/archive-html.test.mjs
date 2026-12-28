import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'

const srcRoot = join(fileURLToPath(new URL('.', import.meta.url)), '../src')

function loadSanitizer() {
  const src = readFileSync(join(srcRoot, 'services/r2Storage.ts'), 'utf8')
  const start = src.indexOf('const BLOCKED_ARCHIVE_TAGS')
  const end = src.indexOf('\nfunction safeKeySegment')
  assert.ok(start >= 0 && end > start, 'sanitizeRebrandHtml helpers must stay exported from r2Storage.ts')
  const ts = src.slice(start, end).replace(/^export /gm, '')
  const js = stripTypeScriptTypes(ts)
  return new Function(`${js}\nreturn sanitizeRebrandHtml;`)()
}

const sanitizeRebrandHtml = loadSanitizer()

test('sanitizeRebrandHtml stays exported', () => {
  const src = readFileSync(join(srcRoot, 'services/r2Storage.ts'), 'utf8')
  assert.match(src, /export function sanitizeRebrandHtml\(html: string\): string/)
})

test('script tags are removed', () => {
  const out = sanitizeRebrandHtml('<p>aman</p><script>alert(1)</script><p>lanjut</p>')
  assert.equal(out.includes('<script'), false)
  assert.equal(out.includes('alert(1)'), false)
  assert.match(out, /<p>aman<\/p>/)
  assert.match(out, /<p>lanjut<\/p>/)
})

test('onclick and onerror attributes are removed', () => {
  const out = sanitizeRebrandHtml(
    '<p onclick="alert(1)">klik</p><img src="logo.png" onerror="alert(2)" alt="x">',
  )
  assert.equal(/onclick/i.test(out), false)
  assert.equal(/onerror/i.test(out), false)
  assert.equal(out.includes('alert(1)'), false)
  assert.equal(out.includes('alert(2)'), false)
  assert.match(out, /<p>klik<\/p>/)
  assert.match(out, /src="logo.png"/)
})

test('javascript: href is removed or neutralized', () => {
  const out = sanitizeRebrandHtml('<a href="javascript:alert(1)">tautan</a>')
  assert.equal(/javascript:/i.test(out), false)
  assert.equal(out.includes('alert(1)'), false)
  assert.match(out, /tautan/)
})

test('iframe tags are removed', () => {
  const out = sanitizeRebrandHtml('<p>isi</p><iframe src="https://evil.test"></iframe>')
  assert.equal(/<\/?iframe/i.test(out), false)
  assert.equal(out.includes('https://evil.test'), false)
  assert.match(out, /<p>isi<\/p>/)
})

test('product rename still works', () => {
  const out = sanitizeRebrandHtml('<p>EduNexa dan MuriaEdu</p>')
  assert.match(out, /EduMuria/)
  assert.equal(out.includes('EduNexa'), false)
  assert.equal(out.includes('MuriaEdu'), false)
})

test('ordinary text and simple tags like p and table remain', () => {
  const html =
    '<p>Ringkasan modul</p><table><tr><th>Kolom</th></tr><tr><td>Nilai</td></tr></table>'
  const out = sanitizeRebrandHtml(html)
  assert.equal(out, html)
})

test('object embed link meta and base tags are removed', () => {
  const out = sanitizeRebrandHtml(
    '<base href="https://evil.test/"><meta http-equiv="refresh" content="0"><link rel="stylesheet" href="x.css"><object data="x"></object><embed src="x">',
  )
  assert.equal(/<\/?(?:base|meta|link|object|embed)\b/i.test(out), false)
})

test('data:text/html src is removed or neutralized', () => {
  const out = sanitizeRebrandHtml('<img src="data:text/html,<script>alert(1)</script>">')
  assert.equal(/data:text\/html/i.test(out), false)
})

test('mixed-case javascript href is removed', () => {
  const out = sanitizeRebrandHtml('<a href="JavaScript:alert(1)">tautan</a>')
  assert.equal(/javascript:/i.test(out), false)
  assert.equal(out.includes('alert(1)'), false)
})

test('encoded javascript href is removed', () => {
  const out = sanitizeRebrandHtml('<a href="java&#115;cript:alert(1)">tautan</a>')
  assert.equal(out.includes('alert(1)'), false)
  assert.equal(/href\s*=/i.test(out), false)
})

test('style tags and their CSS are removed', () => {
  const out = sanitizeRebrandHtml(
    '<p>aman</p><style>body{background:red} .x{color:blue}</style><p>lanjut</p>',
  )
  assert.equal(/<\/?style/i.test(out), false)
  assert.equal(out.includes('background:red'), false)
  assert.match(out, /<p>aman<\/p>/)
  assert.match(out, /<p>lanjut<\/p>/)
})

test('unclosed style tags cannot keep CSS payload', () => {
  const out = sanitizeRebrandHtml('<p>awal</p><style>@import url(https://evil.test/x.css);')
  assert.equal(/<\/?style/i.test(out), false)
  assert.equal(out.includes('@import'), false)
  assert.match(out, /<p>awal<\/p>/)
})

test('CSS expression and javascript url in style attributes are neutralized', () => {
  const expression = sanitizeRebrandHtml('<p style="width:expression(alert(1))">teks</p>')
  assert.equal(/expression/i.test(expression), false)
  assert.equal(expression.includes('alert(1)'), false)
  assert.match(expression, /teks/)

  const jsUrl = sanitizeRebrandHtml(
    '<div style="background:url(javascript:alert(1))">kotak</div>',
  )
  assert.equal(/javascript:/i.test(jsUrl), false)
  assert.equal(jsUrl.includes('alert(1)'), false)
  assert.match(jsUrl, /kotak/)
})

test('safe inline style attributes remain', () => {
  const html = '<p style="color:#111;font-weight:bold">Ringkas</p>'
  assert.equal(sanitizeRebrandHtml(html), html)
})

test('archive preview iframe sandbox omits allow-same-origin', () => {
  const panel = readFileSync(join(srcRoot, 'components/R2ArchivePanel.tsx'), 'utf8')
  assert.match(panel, /sandbox="allow-modals"/)
  assert.equal(panel.includes('allow-same-origin'), false)
  assert.match(panel, /sanitizeRebrandHtml\(rawHtml\)/)
})
