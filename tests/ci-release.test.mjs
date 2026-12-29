import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import YAML from 'yaml'
import { checkCloudflareToken } from '../scripts/ci/check-cloudflare-token.mjs'
import { smokeProd } from '../scripts/ci/smoke-prod.mjs'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const read = (file) => readFileSync(resolve(root, file), 'utf8')
const parseYaml = (file) => YAML.parse(read(file))

const deployWorkflowRaw = read('.github/workflows/deploy-cloudflare.yml')
const deployWorkflow = parseYaml('.github/workflows/deploy-cloudflare.yml')
const pre02Workflow = parseYaml('.github/workflows/pre02-daily-firestore-sync.yml')
const dependabotConfig = parseYaml('.github/dependabot.yml')
const packageJson = JSON.parse(read('package.json'))
const wranglerToml = read('wrangler.toml')

const MAIN_ONLY_IF = "github.event_name == 'push' && github.ref == 'refs/heads/main'"
const FULL_SHA_USES = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_./-]+@[0-9a-f]{40}$/

const PR_EVENT = { event_name: 'pull_request', ref: 'refs/pull/1/merge' }
const MAIN_EVENT = { event_name: 'push', ref: 'refs/heads/main' }
const BRANCH_PUSH_EVENT = { event_name: 'push', ref: 'refs/heads/chore/ci-test' }
const DISPATCH_EVENT = { event_name: 'workflow_dispatch', ref: 'refs/heads/main' }

function evalAtom(atom, ctx) {
  const text = atom.trim()
  if (!text) return true
  const eq = text.match(/^(.+?)\s*(==|!=)\s*'([^']*)'$/)
  if (eq) {
    const left = ctx[eq[1].trim()] ?? ''
    return eq[2] === '==' ? left === eq[3] : left !== eq[3]
  }
  return Boolean(ctx[text])
}

function evalIf(expr, ctx) {
  if (!expr) return true
  return String(expr)
    .split('||')
    .some((orPart) => orPart.split('&&').every((andPart) => evalAtom(andPart, ctx)))
}

function jobsRunningFor(workflow, event) {
  const ctx = {
    'github.event_name': event.event_name,
    'github.ref': event.ref,
  }
  return Object.entries(workflow.jobs)
    .filter(([, job]) => evalIf(job.if, ctx))
    .map(([id]) => id)
}

function liveWranglerDeploySteps(workflow) {
  const matches = []
  for (const [jobId, job] of Object.entries(workflow.jobs)) {
    for (const step of job.steps ?? []) {
      const run = String(step.run ?? '')
      const hits = [...run.matchAll(/(?:^|\n)\s*(?:npx\s+)?wrangler\s+deploy\b([^\n]*)/g)]
      if (hits.some((m) => !/--dry-run\b/.test(m[1] ?? ''))) {
        matches.push({ jobId, step })
      }
    }
  }
  return matches
}

test('PR, branch push, and workflow_dispatch run only verify-ci without secrets or deploys', () => {
  assert.deepEqual(jobsRunningFor(deployWorkflow, PR_EVENT), ['verify-ci'])
  assert.deepEqual(jobsRunningFor(deployWorkflow, BRANCH_PUSH_EVENT), ['verify-ci'])
  assert.deepEqual(jobsRunningFor(deployWorkflow, DISPATCH_EVENT), ['verify-ci'])

  const verifyJob = deployWorkflow.jobs['verify-ci']
  assert.ok(verifyJob, 'verify-ci job harus ada')

  const verifySerialized = JSON.stringify(verifyJob)
  assert.doesNotMatch(verifySerialized, /\$\{\{\s*secrets\./)
  assert.doesNotMatch(verifySerialized, /\$\{\{\s*vars\./)
  assert.doesNotMatch(verifySerialized, /wrangler\s+(deploy|versions upload|pages|secret)/)
  assert.doesNotMatch(verifySerialized, /CLOUDFLARE_API_TOKEN|FIREBASE_SERVICE_ACCOUNT|CRON_PUSH_SECRET/)

  const runs = verifyJob.steps.map((s) => String(s.run ?? ''))
  assert.ok(runs.some((r) => r.includes('npm run verify')), 'verify-ci harus menjalankan npm run verify')
  assert.ok(
    runs.some((r) => r.includes('actionlint') && r.includes('sha256sum')),
    'verify-ci harus menjalankan actionlint dengan verifikasi checksum',
  )
  // No duplicate lint or ci-release steps
  assert.equal(runs.filter((r) => /\bnpm run lint\b/.test(r)).length, 0)
  assert.equal(runs.filter((r) => r.includes('tests/ci-release.test.mjs')).length, 0)

  assert.match(packageJson.scripts.verify, /\bnpm run lint\b/)
  assert.match(packageJson.scripts.verify, /\bnpm test\b/)
  assert.match(packageJson.scripts.verify, /\bnpm run test:pre02\b/)
  assert.match(packageJson.scripts.verify, /\bnpm run test:pre03\b/)
  assert.match(packageJson.scripts.verify, /wrangler deploy --dry-run/)
  assert.doesNotMatch(packageJson.scripts.verify, /wrangler deploy(?! --dry-run)/)
})

test('deploy jobs are gated strictly on push to main with single live wrangler deploy and smoke check after', () => {
  const deployJob = deployWorkflow.jobs['deploy-cloudflare']
  const firestoreJob = deployWorkflow.jobs['deploy-firebase-firestore']
  assert.ok(deployJob, 'deploy-cloudflare job harus ada')
  assert.ok(firestoreJob, 'deploy-firebase-firestore job harus ada')

  assert.equal(deployJob.if, MAIN_ONLY_IF)
  assert.equal(firestoreJob.if, MAIN_ONLY_IF)
  assert.deepEqual(jobsRunningFor(deployWorkflow, MAIN_EVENT), [
    'verify-ci',
    'deploy-cloudflare',
    'deploy-firebase-firestore',
  ])

  // Exactly one live wrangler deploy across the entire workflow, only in deploy-cloudflare
  const liveDeploys = liveWranglerDeploySteps(deployWorkflow)
  assert.equal(liveDeploys.length, 1)
  assert.equal(liveDeploys[0].jobId, 'deploy-cloudflare')
  assert.match(liveDeploys[0].step.run, /--var\s+"RELEASE_SHA:\$\{RELEASE_SHA\}"/)
  assert.equal(liveDeploys[0].step.env?.RELEASE_SHA, '${{ github.sha }}')

  // No duplicate lint in deploy-cloudflare
  const deploySteps = deployJob.steps
  assert.equal(deploySteps.filter((s) => /\bnpm run lint\b/.test(String(s.run ?? ''))).length, 0)

  // Validate token -> sync secrets bulk -> deploy -> smoke script order
  const checkIdx = deploySteps.findIndex((s) => String(s.run ?? '').includes('scripts/ci/check-cloudflare-token.mjs'))
  const secretsIdx = deploySteps.findIndex((s) => String(s.run ?? '').includes('wrangler secret bulk'))
  const deployIdx = deploySteps.findIndex((s) => s === liveDeploys[0].step)
  const smokeIdx = deploySteps.findIndex((s) => String(s.run ?? '').includes('scripts/ci/smoke-prod.mjs'))

  assert.ok(checkIdx >= 0, 'langkah check-cloudflare-token.mjs harus ada')
  assert.ok(secretsIdx > checkIdx, 'sinkronisasi secret bulk harus berjalan setelah validasi token')
  assert.ok(deployIdx > secretsIdx, 'wrangler deploy harus berjalan setelah sinkronisasi secret bulk')
  assert.ok(smokeIdx > deployIdx, 'smoke-prod.mjs harus berjalan setelah wrangler deploy')

  assert.equal(deploySteps[smokeIdx].env?.PRODUCTION_URL, 'https://edumuria.spensada.web.id')
  assert.equal(deploySteps[smokeIdx].env?.CLOUDFLARE_API_TOKEN, undefined)

  // Secrets are never written to $RUNNER_TEMP/cf_api_token and build does not receive FIREBASE_SERVICE_ACCOUNT
  assert.doesNotMatch(deployWorkflowRaw, /RUNNER_TEMP\/cf_api_token|RUNNER_TEMP\/cf_account_id/)
  const buildStep = deploySteps.find((s) => String(s.run ?? '').includes('npm run build'))
  assert.ok(buildStep, 'langkah npm run build harus ada')
  assert.equal(buildStep.env?.FIREBASE_SERVICE_ACCOUNT, undefined)

  // Secrets bulk step uses umask 077 and trap cleanup
  const secretsRun = String(deploySteps[secretsIdx].run ?? '')
  assert.match(secretsRun, /umask 077/)
  assert.match(secretsRun, /trap\s+'rm -f/)

  // Firestore rules job checks git diff with fetch-depth 2 and runs deploy-firestore-rules.mjs
  assert.equal(firestoreJob.name, 'Deploy Firestore Rules')
  const checkoutStep = firestoreJob.steps.find((s) => String(s.uses ?? '').startsWith('actions/checkout@'))
  assert.equal(checkoutStep?.with?.['fetch-depth'], 2)
  assert.ok(
    firestoreJob.steps.some((s) => String(s.run ?? '').includes('git diff') && String(s.run ?? '').includes('firestore.rules')),
    'job Firestore harus memeriksa perubahan firestore.rules/firestore.indexes.json',
  )
  assert.ok(
    firestoreJob.steps.some((s) => String(s.run ?? '').includes('scripts/migrate/deploy-firestore-rules.mjs')),
    'job Firestore harus menjalankan deploy-firestore-rules.mjs',
  )
})

test('no Pages, staging, or preview deploys exist anywhere in workflows or wrangler config', () => {
  assert.doesNotMatch(deployWorkflowRaw, /pages deploy|cloudflare\/pages|wrangler pages|CLOUDFLARE_PAGES_PROJECT/i)
  assert.doesNotMatch(deployWorkflowRaw, /staging/i)
  assert.doesNotMatch(deployWorkflowRaw, /preview_urls|workers-preview|--preview/i)
  assert.match(wranglerToml, /preview_urls = false/)
  assert.match(wranglerToml, /binding = "EDUMURIA_BUCKET"/)
  assert.match(wranglerToml, /bucket_name = "edumuria-assets"/)
})

test('all workflows pin actions to full commit SHAs, use .nvmrc, and set job timeouts', () => {
  const workflowDir = resolve(root, '.github/workflows')
  const files = readdirSync(workflowDir).filter((f) => f.endsWith('.yml') || f.endsWith('.yaml'))
  assert.ok(files.length >= 2)
  assert.equal(existsSync(resolve(workflowDir, 'daily-reminder.yml')), false)

  for (const file of files) {
    const wf = parseYaml(`.github/workflows/${file}`)
    for (const [jobId, job] of Object.entries(wf.jobs ?? {})) {
      assert.equal(typeof job['timeout-minutes'], 'number', `${file}:${jobId} wajib punya timeout-minutes`)
      assert.ok(job['timeout-minutes'] > 0)
      for (const step of job.steps ?? []) {
        if (step.uses) {
          assert.match(step.uses, FULL_SHA_USES, `${file}:${jobId} action harus di-pin ke SHA penuh: ${step.uses}`)
        }
        if (String(step.uses ?? '').startsWith('actions/setup-node@')) {
          assert.equal(step.with?.['node-version-file'], '.nvmrc', `${file}:${jobId} harus memakai .nvmrc`)
          assert.equal(step.with?.['node-version'], undefined, `${file}:${jobId} tidak boleh hard-code node-version`)
        }
      }
    }
  }

  assert.equal(deployWorkflow.jobs['verify-ci']['timeout-minutes'], 20)
  assert.equal(deployWorkflow.jobs['deploy-cloudflare']['timeout-minutes'], 20)
  assert.equal(deployWorkflow.jobs['deploy-firebase-firestore']['timeout-minutes'], 10)
  assert.equal(pre02Workflow.jobs['sync-r2-to-firestore']['timeout-minutes'], 60)

  // PRE-02 daily sync stays scheduled
  assert.equal(pre02Workflow.on?.schedule?.[0]?.cron, '15 8 * * *')
  assert.ok(pre02Workflow.on?.workflow_dispatch)

  // Dependabot configured for github-actions and npm weekly grouped minor/patch
  assert.equal(dependabotConfig.version, 2)
  const ecosystems = new Set(dependabotConfig.updates.map((u) => u['package-ecosystem']))
  assert.ok(ecosystems.has('github-actions'))
  assert.ok(ecosystems.has('npm'))
  for (const update of dependabotConfig.updates) {
    assert.equal(update.schedule?.interval, 'weekly')
    const groups = Object.values(update.groups ?? {})
    assert.ok(groups.length > 0)
  }
})

test('checkCloudflareToken verifies user token and Workers read in two calls without printing secrets', async () => {
  const calls = []
  const logs = []
  const fakeFetch = async (url, init) => {
    calls.push({ url, auth: init?.headers?.Authorization })
    if (url.endsWith('/user/tokens/verify')) {
      return new Response(JSON.stringify({ success: true, result: { status: 'active' } }), { status: 200 })
    }
    if (url.endsWith('/accounts/acc-secret-123/workers/scripts')) {
      return new Response(JSON.stringify({ success: true, result: [] }), { status: 200 })
    }
    return new Response('{}', { status: 404 })
  }

  const res = await checkCloudflareToken({
    env: { CLOUDFLARE_API_TOKEN: ' "tok-super-secret" ', CLOUDFLARE_ACCOUNT_ID: 'acc-secret-123' },
    fetchImpl: fakeFetch,
    log: (m) => logs.push(m),
  })

  assert.equal(res.ok, true)
  assert.equal(calls.length, 2)
  assert.equal(calls[0].auth, 'Bearer tok-super-secret')
  const joined = logs.join('\n')
  assert.doesNotMatch(joined, /tok-super-secret/)
  assert.doesNotMatch(joined, /acc-secret-123/)
})

test('smokeProd resolves subdomain once, polls health until RELEASE_SHA, and verifies SPA, asset, and 401 data', async () => {
  const logs = []
  let healthCalls = 0
  let subdomainCalls = 0
  let assetCalls = 0
  const fakeFetch = async (url, init) => {
    if (url.includes('/workers/subdomain')) {
      subdomainCalls++
      return new Response(JSON.stringify({ success: true, result: { subdomain: 'demo-sub' } }), { status: 200 })
    }
    if (url === 'https://edumuria.demo-sub.workers.dev/api/health') {
      healthCalls++
      const revision = healthCalls < 2 ? 'old-sha' : 'new-sha-123'
      return new Response(JSON.stringify({ ok: true, api: 'hono', revision }), { status: 200 })
    }
    if (url === 'https://edumuria.demo-sub.workers.dev/') {
      return new Response('<html><body><div id="root"></div><script src="/assets/index-abc.js"></script></body></html>', { status: 200 })
    }
    if (url === 'https://edumuria.demo-sub.workers.dev/assets/index-abc.js') {
      assetCalls++
      return new Response(assetCalls < 2 ? 'not ready' : 'console.log(1)', { status: assetCalls < 2 ? 404 : 200 })
    }
    if (url === 'https://edumuria.demo-sub.workers.dev/api/data' && init?.method === 'POST') {
      return new Response(JSON.stringify({ error: 'unauthorized' }), { status: 401 })
    }
    return new Response('not found', { status: 404 })
  }

  const res = await smokeProd({
    env: {
      CLOUDFLARE_API_TOKEN: 'tok-x',
      CLOUDFLARE_ACCOUNT_ID: 'acc-x',
      CLOUDFLARE_WORKER_NAME: 'edumuria',
      RELEASE_SHA: 'new-sha-123',
    },
    fetchImpl: fakeFetch,
    sleepImpl: async () => {},
    log: (m) => logs.push(m),
    maxAttempts: 3,
    delayMs: 0,
    assetMaxAttempts: 3,
    assetDelayMs: 0,
  })

  assert.equal(res.ok, true)
  assert.equal(subdomainCalls, 1)
  assert.equal(healthCalls, 2)
  assert.equal(assetCalls, 2)
  assert.ok(logs.includes('Worker URL: https://edumuria.demo-sub.workers.dev'))
  assert.ok(logs.includes('health revision=new-sha-123'))
  assert.ok(logs.includes('unauth data http=401'))
})

test('smokeProd uses PRODUCTION_URL directly without Cloudflare subdomain API calls', async () => {
  const logs = []
  const calledUrls = []
  const fakeFetch = async (url, init) => {
    calledUrls.push(url)
    if (url === 'https://edumuria.spensada.web.id/api/health') {
      return new Response(JSON.stringify({ ok: true, api: 'hono', revision: 'sha-custom-1' }), { status: 200 })
    }
    if (url === 'https://edumuria.spensada.web.id/') {
      return new Response('<html><body><div id="root"></div><script src="/assets/index-xyz.js"></script></body></html>', { status: 200 })
    }
    if (url === 'https://edumuria.spensada.web.id/assets/index-xyz.js') {
      return new Response('console.log(1)', { status: 200 })
    }
    if (url === 'https://edumuria.spensada.web.id/api/data' && init?.method === 'POST') {
      return new Response(JSON.stringify({ error: 'unauthorized' }), { status: 401 })
    }
    return new Response('not found', { status: 404 })
  }

  const res = await smokeProd({
    env: {
      PRODUCTION_URL: 'https://edumuria.spensada.web.id/',
      RELEASE_SHA: 'sha-custom-1',
    },
    fetchImpl: fakeFetch,
    sleepImpl: async () => {},
    log: (m) => logs.push(m),
    maxAttempts: 2,
    delayMs: 0,
    assetMaxAttempts: 2,
    assetDelayMs: 0,
  })

  assert.equal(res.ok, true)
  assert.equal(res.url, 'https://edumuria.spensada.web.id')
  assert.ok(calledUrls.every((u) => !u.includes('api.cloudflare.com')))
  assert.ok(logs.includes('Worker URL: https://edumuria.spensada.web.id'))
})
