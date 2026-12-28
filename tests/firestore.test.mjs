import test from 'node:test'
import assert from 'node:assert/strict'
import { ConflictError, firestore, normalizeDatabaseId } from '../worker/firestore.ts'

const root = 'projects/demo/databases/default/documents' // pragma: allowlist secret
const url = 'https://firestore.googleapis.com/v1/' + root
const version = '2026-01-01T12:00:00.123456Z'
const db = firestore('demo', '(default)', 'example')
const doc = {
  name: root + '/class_books/sample', updateTime: version,
  fields: {
    createdAt: { timestampValue: version },
    items: { arrayValue: { values: [
      { nullValue: null }, { booleanValue: false }, { integerValue: '0' },
      { doubleValue: 2.5 }, { stringValue: '' }, { mapValue: { fields: { count: { integerValue: '3' } } } },
    ] } },
    empty: { mapValue: {} }, list: { arrayValue: {} },
  },
}
const data = {
  createdAt: { $timestamp: version }, items: [null, false, 0, 2.5, '', { count: 3 }], empty: {}, list: [],
}
function http(t, responses) {
  const calls = []
  t.mock.method(globalThis, 'fetch', async (endpoint, options) => {
    assert.equal(options.headers.Authorization, 'Bearer example')
    assert.equal(options.redirect, 'error')
    calls.push({ endpoint, method: options.method, body: options.body && JSON.parse(options.body) })
    const result = responses.shift()
    assert.ok(result, 'unexpected HTTP request')
    return result instanceof Response ? result : Response.json(result)
  })
  return calls
}

test('reads ordinary JSON values and timestamp precision, escapes document paths and handles absence', async t => {
  const calls = http(t, [doc, new Response(null, { status: 404 })])
  assert.deepEqual(await db.get('class_books', 'sample'), { id: 'sample', data, version })
  assert.equal(await db.get('class_books', 'kelas 1?#%'), null)
  assert.equal(calls[1].endpoint, url + '/class_books/kelas%201%3F%23%25')
  assert.equal(calls[1].method, 'GET')
})

test('rejects malformed IDs, incomplete writes and invalid limits before any HTTP request', async t => {
  const calls = http(t, [])
  for (const id of ['', '..', '.', 'bad/path', '__name__', 'control\n', 'x'.repeat(1501)]) {
    await assert.rejects(db.get('students', id), TypeError)
    await assert.rejects(db.list(id, { limit: 5 }), TypeError)
    await assert.rejects(db.commit([{ op: 'delete', collection: 'students', id }]), TypeError)
  }
  assert.throws(() => firestore('https://example.invalid', 'demo', 'stub'), TypeError)
  await assert.rejects(db.list('students', { limit: 0 }), RangeError)
  await assert.rejects(db.list('students', { limit: 1501 }), RangeError)
  await assert.rejects(db.list('institutions', { limit: 5, startAfter: 'bad/path' }), TypeError)
  await assert.rejects(db.list('students', { limit: 5, npsn: 'A', npsnIn: ['A'] }), TypeError)
  await assert.rejects(db.list('students', { limit: 5, npsnIn: [] }), RangeError)
  await assert.rejects(db.list('students', { limit: 5, npsnIn: Array.from({ length: 31 }, (_, i) => 'S' + i) }), RangeError)
  await assert.rejects(db.getMany('students', ['ok', 'bad/path']), TypeError)
  await assert.rejects(db.commit([
    { op: 'create', collection: 'students', id: 'first', data: {} },
    { op: 'update', collection: 'students', id: 'second', data: { times: [{ $serverTime: true }] } },
  ]), TypeError)
  assert.equal(calls.length, 0)
})

test('builds filtered runQuery and ignores metadata rows', async t => {
  const calls = http(t, [[{ readTime: version }, { document: doc }], [], []])
  const rows = await db.list('class_books', {
    npsn: '00000001', dummy: false, order: 'createdAt', dir: 'desc', limit: 12,
  })
  assert.deepEqual(rows, [{ id: 'sample', data, version }])
  assert.equal(calls[0].endpoint, url + ':runQuery')
  assert.deepEqual(calls[0].body.structuredQuery, {
    from: [{ collectionId: 'class_books' }], limit: 12,
    where: { compositeFilter: { op: 'AND', filters: [
      { fieldFilter: { field: { fieldPath: 'npsn' }, op: 'EQUAL', value: { stringValue: '00000001' } } },
      { fieldFilter: { field: { fieldPath: 'isDummy' }, op: 'EQUAL', value: { booleanValue: false } } },
    ] } },
    orderBy: [{ field: { fieldPath: 'createdAt' }, direction: 'DESCENDING' }],
  })
  await db.list('users', { limit: 2 })
  await db.list('students', { dummy: true, limit: 3 })
  assert.deepEqual(calls[1].body.structuredQuery, { from: [{ collectionId: 'users' }], limit: 2 })
  assert.equal(calls[2].body.structuredQuery.where.fieldFilter.value.booleanValue, true)
})

test('commits atomically and uses distinct replacement, update and deep merge semantics', async t => {
  const calls = http(t, [{}])
  const collection = 'attendance'
  const values = { entries: { 's.01': 'Hadir' }, meta: { time: { $serverTime: true } } }
  await db.commit([
    { collection, op: 'create', id: 'a', data },
    { collection, op: 'replace', id: 'b', version, data: { updatedAt: { $serverTime: true } } },
    { collection, op: 'merge', id: 'c', version, data: values },
    { collection, op: 'update', id: 'd', data: values },
    { collection, op: 'delete', id: 'e', version },
  ])
  assert.equal(calls.length, 1)
  assert.equal(calls[0].endpoint, url + ':commit')
  const [create, replace, merge, update, del] = calls[0].body.writes
  assert.deepEqual(create.currentDocument, { exists: false })
  assert.deepEqual(create.update.fields.items, doc.fields.items)
  assert.deepEqual(create.update.fields.createdAt, doc.fields.createdAt)
  assert.deepEqual(replace.currentDocument, { updateTime: version })
  assert.equal(replace.updateMask, undefined)
  assert.deepEqual(replace.updateTransforms, [{ fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }])
  assert.deepEqual(merge.currentDocument, { updateTime: version })
  assert.deepEqual(merge.updateMask.fieldPaths, ['entries.`s.01`'])
  assert.deepEqual(merge.updateTransforms, [{ fieldPath: 'meta.time', setToServerValue: 'REQUEST_TIME' }])
  assert.deepEqual(update.currentDocument, { exists: true })
  assert.deepEqual(update.updateMask.fieldPaths, ['entries', 'meta'])
  assert.deepEqual(del, { delete: root + '/attendance/e', currentDocument: { updateTime: version } })
})

test('maps write conflicts to 409 and does not expose provider messages', async t => {
  http(t, [
    new Response(null, { status: 409 }),
    Response.json({ error: { status: 'FAILED_PRECONDITION' } }, { status: 400 }),
    Response.json({ error: { message: 'private' } }, { status: 403 }),
  ])
  for (let i = 0; i < 2; i++) {
    await assert.rejects(db.commit([{ op: 'delete', collection: 'students', id: 'x', version }]),
      error => error instanceof ConflictError && error.status === 409)
  }
  await assert.rejects(db.get('students', 'x'), error => !error.message.includes('private'))
})

test('does not retry a failed Firestore commit, so a commit is attempted once', async t => {
  const calls = http(t, [
    Response.json({ error: { message: 'temporary' } }, { status: 503 }),
    Response.json({ error: { status: 'ABORTED' } }, { status: 409 }),
  ])
  await assert.rejects(db.commit([{ op: 'delete', collection: 'students', id: 'x', version }]),
    /Firestore gagal/)
  assert.equal(calls.length, 1)
  await assert.rejects(db.commit([{ op: 'delete', collection: 'students', id: 'y', version }]),
    error => error instanceof ConflictError)
  assert.equal(calls.length, 2)
})

test('retries GET and runQuery on temporary HTTP errors and then succeeds', async t => {
  const calls = http(t, [
    Response.json({ error: { message: 'quota' } }, { status: 429 }),
    Response.json({ error: { message: 'down' } }, { status: 500 }),
    doc,
    Response.json({ error: { message: 'bad gateway' } }, { status: 502 }),
    Response.json({ error: { message: 'unavailable' } }, { status: 503 }),
    [{ document: doc }],
  ])
  assert.deepEqual(await db.get('class_books', 'sample'), { id: 'sample', data, version })
  assert.equal(calls.length, 3)
  assert.deepEqual(await db.list('class_books', { limit: 2 }), [{ id: 'sample', data, version }])
  assert.equal(calls.length, 6)
})

test('stops retrying GET and runQuery after three extra attempts', async t => {
  const calls = http(t, [
    Response.json({ error: { message: 'a' } }, { status: 503 }),
    Response.json({ error: { message: 'b' } }, { status: 503 }),
    Response.json({ error: { message: 'c' } }, { status: 503 }),
    Response.json({ error: { message: 'd' } }, { status: 503 }),
    Response.json({ error: { message: 'e' } }, { status: 429 }),
    Response.json({ error: { message: 'f' } }, { status: 429 }),
    Response.json({ error: { message: 'g' } }, { status: 429 }),
    Response.json({ error: { message: 'h' } }, { status: 429 }),
  ])
  await assert.rejects(db.get('students', 'x'), /Firestore gagal/)
  assert.equal(calls.length, 4)
  await assert.rejects(db.list('students', { npsn: 'A', limit: 5 }), /Firestore gagal/)
  assert.equal(calls.length, 8)
})

test('does not retry a missing document or a permanent read error', async t => {
  const calls = http(t, [
    new Response(null, { status: 404 }),
    Response.json({ error: { message: 'bad' } }, { status: 400 }),
    Response.json({ error: { message: 'quota' } }, { status: 429 }),
  ])
  assert.equal(await db.get('students', 'hilang'), null)
  assert.equal(calls.length, 1)
  await assert.rejects(db.get('students', 'rusak'), /Firestore gagal/)
  assert.equal(calls.length, 2)
  await assert.rejects(db.commit([{ op: 'delete', collection: 'students', id: 'x', version }]),
    /Firestore gagal/)
  assert.equal(calls.length, 3)
})

test('list npsnIn reads up to 30 schools in one runQuery', async t => {
  const calls = http(t, [[]])
  await db.list('students', { limit: 1500, npsnIn: ['A', 'C'] })
  assert.equal(calls.length, 1)
  assert.deepEqual(calls[0].body.structuredQuery.where, {
    fieldFilter: {
      field: { fieldPath: 'npsn' }, op: 'IN',
      value: { arrayValue: { values: [{ stringValue: 'A' }, { stringValue: 'C' }] } },
    },
  })
})

test('list uses one runQuery and keeps the caller limit, including the 1500 directory cap', async t => {
  const calls = http(t, [[], []])
  assert.deepEqual(await db.list('institutions', { limit: 1500 }), [])
  assert.equal(calls.length, 1)
  assert.equal(calls[0].body.structuredQuery.limit, 1500)
  await db.list('students', { npsn: 'A', limit: 500 })
  assert.equal(calls.length, 2)
  assert.equal(calls[1].body.structuredQuery.limit, 500)
})

test('list without startAfter keeps the previous unordered query', async t => {
  const calls = http(t, [[]])
  await db.list('institutions', { limit: 1500 })
  assert.deepEqual(calls[0].body.structuredQuery, { from: [{ collectionId: 'institutions' }], limit: 1500 })
})

test('list can order by document name so the first directory page is a stable cursor', async t => {
  const calls = http(t, [[]])
  await db.list('institutions', { limit: 1500, order: '__name__' })
  assert.deepEqual(calls[0].body.structuredQuery, {
    from: [{ collectionId: 'institutions' }], limit: 1500,
    orderBy: [{ field: { fieldPath: '__name__' }, direction: 'ASCENDING' }],
  })
})

test('list startAfter pages by document name after the last id', async t => {
  const calls = http(t, [[]])
  await db.list('institutions', { limit: 1500, startAfter: 'batas-1500' })
  assert.equal(calls.length, 1)
  assert.equal(calls[0].body.structuredQuery.orderBy[0].field.fieldPath, '__name__')
  assert.equal(calls[0].body.structuredQuery.startAt.before, false)
  assert.equal(
    calls[0].body.structuredQuery.startAt.values[0].referenceValue,
    root + '/institutions/batas-1500',
  )
})

test('list startAfter with a field order reads the cursor document first', async t => {
  const cursor = {
    name: root + '/class_books/sample', updateTime: version,
    fields: { createdAt: { timestampValue: version } },
  }
  const calls = http(t, [cursor, []])
  await db.list('class_books', { limit: 12, order: 'createdAt', dir: 'desc', startAfter: 'sample' })
  assert.equal(calls.length, 2)
  assert.equal(calls[0].method, 'GET')
  assert.equal(calls[0].endpoint, url + '/class_books/sample')
  assert.deepEqual(calls[1].body.structuredQuery.orderBy, [
    { field: { fieldPath: 'createdAt' }, direction: 'DESCENDING' },
    { field: { fieldPath: '__name__' }, direction: 'DESCENDING' },
  ])
  assert.deepEqual(calls[1].body.structuredQuery.startAt, {
    values: [{ timestampValue: version }, { referenceValue: root + '/class_books/sample' }],
    before: false,
  })
})

test('getMany reads several documents in one batchGet and keeps caller order', async t => {
  const calls = http(t, [[
    { missing: root + '/students/hilang' },
    { found: { ...doc, name: root + '/students/b' } },
    { found: { ...doc, name: root + '/students/a' } },
  ]])
  const rows = await db.getMany('students', ['a', 'hilang', 'b', 'a'])
  assert.equal(calls.length, 1)
  assert.equal(calls[0].endpoint, url + ':batchGet')
  assert.deepEqual(calls[0].body.documents, [
    root + '/students/a', root + '/students/hilang', root + '/students/b',
  ])
  assert.equal(rows[0].id, 'a')
  assert.equal(rows[1], null)
  assert.equal(rows[2].id, 'b')
  assert.equal(rows[3].id, 'a')
})

test('getMany splits more than 300 ids and retries a temporary batchGet error', async t => {
  const ids = Array.from({ length: 301 }, (_, index) => 'id-' + index)
  const first = ids.slice(0, 300).map(id => ({ missing: root + '/students/' + id }))
  const second = [{ missing: root + '/students/id-300' }]
  const calls = http(t, [
    Response.json({ error: { message: 'quota' } }, { status: 429 }),
    first,
    second,
  ])
  const rows = await db.getMany('students', ids)
  assert.equal(calls.length, 3)
  assert.equal(calls[1].body.documents.length, 300)
  assert.equal(calls[2].body.documents.length, 1)
  assert.equal(rows.length, 301)
  assert.equal(rows.every(row => row === null), true)
})

test('normalizeDatabaseId maps Firestore aliases', () => {
  assert.equal(normalizeDatabaseId('default'), 'default') // pragma: allowlist secret
  assert.equal(normalizeDatabaseId('Default'), 'default') // pragma: allowlist secret
  assert.equal(normalizeDatabaseId('(default)'), 'default') // pragma: allowlist secret
  assert.equal(normalizeDatabaseId(' school-db '), 'school-db')
})
