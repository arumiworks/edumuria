import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { gemini } from '../worker/gemini.ts'

const apiKey = 'synthetic_key_only_000000000'
const action = { operation: 'generate', model: 'gemini-test-001', apiKey, prompt: 'Contoh soal.' }
const endpoint = 'https://generativelanguage.googleapis.com/v1beta/models'

function request(data, options = {}) {
  return new Request('https://local.test/api/ai/gemini', {
    method: 'POST',
    headers: { authorization: 'Bearer synthetic', 'content-type': 'application/json' },
    body: JSON.stringify(data),
    ...options,
  })
}

test('generation forwards only the session key and bounded Gemini JSON configuration', async (t) => {
  const text = JSON.stringify({ status: 'ok' })
  const mock = t.mock.method(globalThis, 'fetch', async () => Response.json({
    candidates: [{ content: { parts: [{ text }] } }], extra: apiKey,
  }))
  const result = await gemini(request(action))
  assert.equal(result.status, 200)
  assert.match(result.headers.get('cache-control'), /no-store/)
  assert.deepEqual(await result.json(), { text })
  const [url, init] = mock.mock.calls[0].arguments
  assert.equal(url, endpoint + '/gemini-test-001:generateContent')
  assert.equal(init.method, 'POST')
  assert.equal(init.redirect, 'error')
  assert.deepEqual(init.headers, { 'x-goog-api-key': apiKey, 'Content-Type': 'application/json' })
  assert.ok(!init.body.includes(apiKey))
  const payload = JSON.parse(init.body)
  assert.equal(payload.contents[0].parts[0].text, action.prompt)
  assert.equal(payload.generationConfig.responseMimeType, 'application/json')
})

test('model discovery filters unsupported responses and never exposes Google metadata', async (t) => {
  const methods = ['generateContent']
  const mock = t.mock.method(globalThis, 'fetch', async () => Response.json({ models: [
    { name: 'models/gemini-test', supportedGenerationMethods: methods, displayName: apiKey },
    { name: 'models/gemini-embed', supportedGenerationMethods: ['embedContent'] },
    { name: 'models/gemini-test/other', supportedGenerationMethods: methods },
  ] }))
  const result = await gemini(request({ operation: 'models', apiKey }))
  assert.deepEqual(await result.json(), { models: [{ id: 'gemini-test', label: 'gemini-test' }] })
  const [url, init] = mock.mock.calls[0].arguments
  assert.equal(url, endpoint)
  assert.equal(init.method, 'GET')
  assert.equal(init.body, undefined)
})

test('invalid and oversized payloads never reach Google', async (t) => {
  const mock = t.mock.method(globalThis, 'fetch', async () => Response.error())
  for (const body of [
    null, [], {}, { ...action, operation: 'delete' }, { ...action, apiKey: '' },
    { ...action, prompt: ' ' }, { ...action, prompt: apiKey }, { ...action, model: 'gemini-../bad' },
    { ...action, model: 'gemini-a?test' }, { ...action, url: 'https://local.test/' },
  ]) {
    assert.equal((await gemini(request(body))).status, 400)
  }
  assert.equal((await gemini(request({}, { body: '{' }))).status, 400)
  assert.equal((await gemini(request({}, { method: 'GET', body: undefined }))).status, 405)
  assert.equal((await gemini(request(action, { headers: {} }))).status, 415)
  assert.equal((await gemini(request({ ...action, prompt: 'a'.repeat(65536) }))).status, 413)
  assert.equal(mock.mock.callCount(), 0)
})

test('upstream failures, invalid JSON and key echoes are redacted', async (t) => {
  const responses = [Response.json({ error: apiKey }, { status: 429 })]
  for (const text of ['broken', JSON.stringify({ message: apiKey })]) {
    responses.push(Response.json({ candidates: [{ content: { parts: [{ text }] } }] }))
  }
  t.mock.method(globalThis, 'fetch', async () => {
    if (responses.length) return responses.shift()
    throw new Error(apiKey)
  })
  for (const status of [429, 502, 502, 502]) {
    const result = await gemini(request(action))
    assert.equal(result.status, status)
    assert.ok(!(await result.text()).includes(apiKey))
  }
})

test('application never maps a legacy key or persists a new key to user profiles', () => {
  const load = (path) => readFileSync(new URL(path, import.meta.url), 'utf8')
  const store = load('../src/services/muriaStore.ts')
  assert.doesNotMatch(store, /\.geminiApiKey/)
  assert.doesNotMatch(store.slice(store.indexOf('function submitPublicRegistrationProfile')), /geminiApiKey/)
  const client = load('../src/services/gemini.ts')
  assert.doesNotMatch(client, /generativelanguage\.googleapis|localStorage|sessionStorage/)
  assert.match(client, /fetch\('\/api\/ai\/gemini'/)
})
