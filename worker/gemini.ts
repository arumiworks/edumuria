const modelsUrl = 'https://generativelanguage.googleapis.com/v1beta/models'
const modelId = /^gemini-[a-z0-9][a-z0-9._-]{0,95}$/
const maxInputBytes = 64 * 1024

function reply(status: number, data: object = { error: 'Gemini request failed' }) {
  return Response.json(data, {
    status,
    headers: { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' },
  })
}

async function readJson(message: Request | Response, maxBytes: number) {
  if (Number(message.headers.get('content-length')) > maxBytes) throw new RangeError()
  const reader = message.body?.getReader()
  if (!reader) throw new SyntaxError()
  const decoder = new TextDecoder('utf-8', { fatal: true })
  let size = 0
  let text = ''
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.byteLength
    if (size > maxBytes) {
      await reader.cancel()
      throw new RangeError()
    }
    text += decoder.decode(value, { stream: true })
  }
  return JSON.parse(text + decoder.decode()) as Record<string, unknown>
}

// The Hono route checks Firebase authentication and approval before invoking this handler.
// Never forward caller headers, URLs, generation options or upstream error bodies.
export async function gemini(request: Request): Promise<Response> {
  if (request.method !== 'POST') return reply(405)
  if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    return reply(415)
  }
  let data: Record<string, unknown>
  try {
    data = await readJson(request, maxInputBytes)
  } catch (error) {
    return reply(error instanceof RangeError ? 413 : 400)
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) return reply(400)
  const { operation, apiKey, model, prompt } = data
  if (typeof apiKey !== 'string' || !/^[a-zA-Z0-9_-]{20,256}$/.test(apiKey)) return reply(400)

  let url = modelsUrl
  const init: RequestInit = {
    method: 'GET',
    redirect: 'error',
    headers: { 'x-goog-api-key': apiKey },
    signal: AbortSignal.timeout(45_000),
  }
  if (operation === 'generate') {
    if (Object.keys(data).length !== 4 || typeof model !== 'string' || !modelId.test(model)
      || typeof prompt !== 'string' || !prompt.trim() || prompt.includes(apiKey)) return reply(400)
    url += `/${model}:generateContent`
    init.method = 'POST'
    init.headers = { 'x-goog-api-key': apiKey, 'Content-Type': 'application/json' }
    init.body = JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { responseMimeType: 'application/json', temperature: 0.5, maxOutputTokens: 8192 },
    })
  } else if (operation !== 'models' || Object.keys(data).length !== 2) {
    return reply(400)
  }

  try {
    const upstream = await fetch(url, init)
    if (!upstream.ok) {
      await upstream.body?.cancel()
      return reply([400, 403, 404, 429].includes(upstream.status) ? upstream.status : 502)
    }
    const payload = await readJson(upstream, 1024 * 1024)
    if (operation === 'models') {
      if (!Array.isArray(payload.models)) return reply(502)
      const models = []
      for (const item of payload.models) {
        if (typeof item?.name !== 'string' || !item.name.startsWith('models/')) continue
        const id = item.name.slice('models/'.length)
        if (!modelId.test(id) || id.includes(apiKey) || !Array.isArray(item.supportedGenerationMethods)
          || !item.supportedGenerationMethods.includes('generateContent')) continue
        models.push({ id, label: id })
      }
      return reply(200, { models })
    }
    const candidates = payload.candidates
    const text = Array.isArray(candidates) && candidates[0]?.content?.parts?.[0]?.text
    if (typeof text !== 'string' || text.includes(apiKey)) return reply(502)
    const parsed = JSON.parse(text)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return reply(502)
    return reply(200, { text })
  } catch {
    return reply(init.signal?.aborted ? 504 : 502)
  }
}
