import { gzipSync } from 'node:zlib'
import { md5, sha256 } from './banding.mjs'

export const SCHOOL_A = 'sekolah-rekaan-aruna'
export const SCHOOL_B = 'sekolah-rekaan-bayu'

export function gzipJson(value) {
  return gzipSync(Buffer.from(JSON.stringify(value)))
}

export function objectRecord({ id, name, body, schoolId, etag }) {
  const bytes = Buffer.isBuffer(body) ? body : Buffer.from(String(body))
  return {
    id,
    key: name,
    name,
    size: bytes.length,
    sha256: sha256(bytes),
    md5: md5(bytes),
    etag: etag ?? `"${md5(bytes)}"`,
    schoolId,
    bytes,
  }
}

export function correctPackage() {
  const moduleBody = JSON.stringify({
    v: 1,
    kind: 'rpm',
    record: { id: 'modul-rekaan-1', institutionId: SCHOOL_A, content: 'isi-rekaan' },
  })
  const moduleObject = objectRecord({
    id: 'modul-rekaan-1',
    name: 'modul-rekaan-1.bin',
    body: moduleBody,
    schoolId: SCHOOL_A,
  })
  const payload = {
    v: 1,
    schoolId: SCHOOL_A,
    students: [{ id: 'siswa-rekaan-1', schoolId: SCHOOL_A }],
    modules: [{ id: 'modul-rekaan-1', schoolId: SCHOOL_A }],
  }
  const packageBytes = gzipJson(payload)
  const packageObject = objectRecord({
    id: 'paket-rekaan-aruna',
    name: 'paket-rekaan-aruna.json.gz',
    body: packageBytes,
    schoolId: SCHOOL_A,
  })
  const index = [{ itemId: 'modul-rekaan-1', schoolId: SCHOOL_A }]
  return {
    expectedSchool: SCHOOL_A,
    packageBytes,
    index,
    objects: [packageObject, moduleObject],
    baselineIds: [packageObject.id, moduleObject.id],
    baselineContent: [packageObject, moduleObject].map(({ id, name, size, sha256: digest, md5: sum }) => ({
      id, name, size, sha256: digest, md5: sum,
    })),
    recoveryRequired: [
      { id: 'paket-rekaan-aruna', kind: 'package' },
      { id: 'modul-rekaan-1', kind: 'module' },
    ],
    recoveryRestored: [
      { id: 'paket-rekaan-aruna', kind: 'package', ok: true },
      { id: 'modul-rekaan-1', kind: 'module', ok: true },
    ],
    pages: [{
      cursor: null,
      objects: [packageObject, moduleObject],
      nextCursor: null,
      truncated: false,
      access: 'ok',
    }],
  }
}
