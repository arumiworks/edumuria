import test from 'node:test'
import assert from 'node:assert/strict'
import { exportJWK, exportPKCS8, generateKeyPair, jwtVerify, SignJWT } from 'jose'
import { expandSupervisorSchools, serviceToken, toPrincipal, verifyIdentity } from '../worker/auth.ts'

const project = 'demo-school'
const provider = 'https://securetoken.google.com/' + project
const oauth = 'https://oauth2.googleapis.com/token'
const { privateKey, publicKey } = await generateKeyPair('RS256', { extractable: true })

test('verifyIdentity accepts only Firebase ID tokens for the configured project', async t => {
  const jwk = await exportJWK(publicKey)
  const requests = []
  t.mock.method(globalThis, 'fetch', async url => {
    requests.push(String(url))
    return Response.json({ keys: [{ ...jwk, kid: 'demo', alg: 'RS256', use: 'sig' }] })
  })
  const now = Math.floor(Date.now() / 1000)
  const sign = (patch = {}, kid = 'demo') => new SignJWT({
    iss: provider, aud: project, sub: 'teacher-1', iat: now, auth_time: now, exp: now + 600, ...patch,
  }).setProtectedHeader({ alg: 'RS256', kid }).sign(privateKey)
  const verify = token => verifyIdentity(new Request('https://app.test/', {
    headers: { Authorization: 'Bearer ' + token },
  }), project)
  assert.equal(await verify('invalid'), null)
  assert.equal(await verify(await sign({}, '')), null)
  assert.deepEqual(requests, [])
  assert.equal(await verify(await sign()), 'teacher-1')
  for (const patch of [
    { exp: now - 60 }, { iat: now + 120 }, { iss: 'other' }, { aud: 'other' },
    { auth_time: now + 120 }, { sub: '' }, { sub: 'user/path' }, { auth_time: undefined },
  ]) assert.equal(await verify(await sign(patch)), null)
  assert.deepEqual(requests, [
    'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com',
  ])
})

test('serviceToken pins OAuth endpoint, limits scope, caches results and hides failures', async t => {
  const secret = {
    client_email: 'service@example.test',
    private_key: await exportPKCS8(privateKey),
    project_id: project,
    token_uri: 'https://untrusted.test/',
  }
  const account = JSON.stringify(secret)
  const requests = []
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    requests.push({ url, init })
    if (requests.length > 1) return Response.json({ error: 'sensitive example' }, { status: 400 })
    return Response.json({ access_token: 'sample-token', expires_in: 3600 })
  })
  await assert.rejects(serviceToken(account, 'wrong-project'), /Autentikasi layanan/)
  await assert.rejects(serviceToken('{', project), /Autentikasi layanan/)
  assert.equal(requests.length, 0)
  assert.equal(await serviceToken(account, project), 'sample-token')
  assert.equal(await serviceToken(account, project), 'sample-token')
  assert.equal(requests.length, 1)
  const { url, init } = requests[0]
  assert.equal(url, oauth)
  assert.equal(init.redirect, 'error')
  assert.equal(init.method, 'POST')
  const { payload } = await jwtVerify(init.body.get('assertion'), publicKey, {
    audience: oauth, issuer: secret.client_email, algorithms: ['RS256'],
  })
  assert.equal(payload.scope, 'https://www.googleapis.com/auth/datastore')
  assert.ok(payload.exp - payload.iat <= 3600)
  await assert.rejects(serviceToken(JSON.stringify({ ...secret, private_key_id: 'rotated' }), project),
    { message: 'Autentikasi layanan Firestore gagal.' })
  assert.equal(requests.length, 2)
})

test('bootstrap allows initial admin. Pending, rejected or missing ordinary profiles have no access', () => {
  const bootstrap = { superAdminUid: 'root' }
  assert.equal(toPrincipal('root', undefined, bootstrap).admin, true)
  assert.equal(toPrincipal('other', undefined, bootstrap).approved, false)
  const profile = { approvalStatus: 'approved', role: 'Super Admin' }
  assert.equal(toPrincipal('other', profile, bootstrap).admin, true)
  for (const approvalStatus of ['pending', 'rejected', 'disabled']) {
    const user = toPrincipal('root', { ...profile, approvalStatus }, bootstrap)
    assert.equal(user.approved, false)
    assert.equal(user.admin, false)
    assert.equal(user.status, approvalStatus)
  }
  assert.equal(toPrincipal('t', { ...profile, role: 'Unknown' }).approved, false)
})

test('supervisor scope includes own school and explicit grants, exclusions always win', () => {
  const profile = {
    approvalStatus: 'approved', role: 'Pengawas', npsn: 'A',
    binaanNpsn: ['B', 'B', ' C ', 'D', 'bad/path', ''], excludedBinaanNpsn: ['B'],
  }
  assert.deepEqual(toPrincipal('supervisor', profile).schools, ['A', 'C', 'D'])
  const clipped = toPrincipal('supervisor', { ...profile, excludedBinaanNpsn: ['A', 'B'] })
  assert.equal(clipped.npsn, '')
  assert.deepEqual(clipped.schools, ['C', 'D'])
  assert.deepEqual(toPrincipal('t', { ...profile, role: 'Guru Mapel' }).schools, ['A'])
  assert.deepEqual(toPrincipal('s', { ...profile, approvalStatus: 'rejected' }).schools, [])
})

test('empty school id, blocked status and missing profile grant no school scope', () => {
  const empty = toPrincipal('guru', { approvalStatus: 'approved', role: 'Guru Kelas', npsn: '  ' })
  assert.equal(empty.approved, true)
  assert.equal(empty.npsn, '')
  assert.deepEqual(empty.schools, [])
  for (const approvalStatus of ['pending', 'rejected', 'disabled']) {
    const user = toPrincipal('guru', { approvalStatus, role: 'Guru Kelas', npsn: 'A' })
    assert.equal(user.approved, false)
    assert.equal(user.admin, false)
    assert.deepEqual(user.schools, [])
  }
  const absent = toPrincipal('guru', undefined, { superAdminUid: 'root' })
  assert.equal(absent.status, 'missing')
  assert.equal(absent.approved, false)
  assert.equal(absent.admin, false)
})

test('ordinary approved Super Admin profile is trusted only after server-side role assignment', () => {
  const claimed = toPrincipal('guru', { approvalStatus: 'approved', role: 'Super Admin', npsn: 'A' })
  assert.equal(claimed.admin, true)
  const pendingClaim = toPrincipal('guru', { approvalStatus: 'pending', role: 'Super Admin' })
  assert.equal(pendingClaim.admin, false)
  assert.equal(pendingClaim.approved, false)
  const bootstrap = toPrincipal('root', undefined, { superAdminUid: 'root' })
  assert.equal(bootstrap.admin, true)
  assert.equal(toPrincipal('other', undefined, { superAdminUid: 'root' }).admin, false)
})

test('supervisor kecamatan text does not add schools beyond npsn and binaan lists', () => {
  const profile = {
    approvalStatus: 'approved', role: 'Pengawas', npsn: 'A', kecamatan: 'Bae',
    binaanNpsn: ['C'], excludedBinaanNpsn: ['C'],
  }
  const principal = toPrincipal('pengawas', profile)
  assert.deepEqual(principal.schools, ['A'])
  assert.deepEqual(expandSupervisorSchools(principal, profile, []).schools, ['A'])
})

test('supervisor without npsn still merges binaan into user.schools', () => {
  const profile = {
    approvalStatus: 'approved', role: 'Pengawas', npsn: '  ',
    binaanNpsn: ['A', 'C', 'C'], excludedBinaanNpsn: ['C'],
  }
  const principal = toPrincipal('pengawas', profile)
  assert.equal(principal.npsn, '')
  assert.deepEqual(principal.schools, ['A'])
  const expanded = expandSupervisorSchools(principal, { ...profile, kecamatan: 'Bae' }, [
    { npsn: 'A', kecamatan: 'Bae' },
    { npsn: 'B', kecamatan: 'Bae' },
    { npsn: 'C', kecamatan: 'Bae' },
  ])
  assert.deepEqual(expanded.schools.sort(), ['A', 'B'])
  assert.equal(expanded.npsn, '')
})

test('supervisor kecamatan expands schools when a directory is provided', () => {
  const profile = {
    approvalStatus: 'approved', role: 'Pengawas', npsn: 'A', kecamatan: ' Bae ',
    binaanNpsn: ['C'], excludedBinaanNpsn: ['D'],
    kelasAmpuan: 'Kelas 4A', mataPelajaran: 'Matematika',
  }
  const principal = toPrincipal('pengawas', profile)
  assert.equal(principal.kelasAmpuan, 'Kelas 4A')
  assert.equal(principal.mataPelajaran, 'Matematika')
  const directory = [
    { npsn: 'A', kecamatan: 'Bae' },
    { id: 'B', data: { npsn: 'B', kecamatan: 'bae' } },
    { npsn: 'C', kecamatan: 'Jati' },
    { npsn: 'D', kecamatan: 'Bae' },
    { npsn: 'E', kecamatan: 'Jati' },
  ]
  assert.deepEqual(expandSupervisorSchools(principal, profile, directory).schools.sort(), ['A', 'B', 'C'])
  const admin = toPrincipal('root', { approvalStatus: 'approved', role: 'Super Admin', npsn: 'A' })
  assert.deepEqual(expandSupervisorSchools(admin, { ...profile, role: 'Super Admin' }, directory), admin)
})
