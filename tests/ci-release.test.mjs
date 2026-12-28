import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const read = file => readFileSync(resolve(root, file), 'utf8')

const deployWorkflow = read('.github/workflows/deploy-cloudflare.yml')
const reminderWorkflow = read('.github/workflows/daily-reminder.yml')
const pre02Workflow = read('.github/workflows/pre02-daily-firestore-sync.yml')
const packageJson = JSON.parse(read('package.json'))
const wranglerToml = read('wrangler.toml')

const PR_EVENT = { event_name: 'pull_request', ref: 'refs/pull/1/merge', sha: 'pr-sha' }
const MAIN_EVENT = { event_name: 'push', ref: 'refs/heads/main', sha: 'main-sha' }
const BRANCH_PUSH_EVENT = { event_name: 'push', ref: 'refs/heads/cursor/s00-kotak-sisa-0d71', sha: 'branch-sha' }
const DISPATCH_EVENT = { event_name: 'workflow_dispatch', ref: 'refs/heads/main', sha: 'dispatch-sha' }
const MAIN_ONLY_IF = "github.event_name == 'push' && github.ref == 'refs/heads/main'"
const VITE_PUBLIC_ENV = [
  'VITE_FIREBASE_API_KEY',
  'VITE_FIREBASE_AUTH_DOMAIN',
  'VITE_FIREBASE_PROJECT_ID',
  'VITE_FIREBASE_STORAGE_BUCKET',
  'VITE_FIREBASE_MESSAGING_SENDER_ID',
  'VITE_FIREBASE_APP_ID',
  'VITE_FIREBASE_MEASUREMENT_ID',
  'VITE_FIREBASE_VAPID_KEY',
  'VITE_FIREBASE_DATABASE_ID',
]
const WORKER_SECRET_NAMES = [
  'FIREBASE_SERVICE_ACCOUNT',
  'VITE_FIREBASE_PROJECT_ID',
  'VITE_FIREBASE_DATABASE_ID',
  'CRON_PUSH_SECRET',
]

function indentOf(line) {
  const match = line.match(/^ */)
  return match ? match[0].length : 0
}

function parseWorkflow(yaml) {
  const lines = yaml.split(/\r?\n/)
  const jobs = []
  let inJobs = false
  let job = null
  let step = null
  let collectingRun = false
  let runIndent = 0

  const flushStep = () => {
    if (job && step) job.steps.push(step)
    step = null
    collectingRun = false
  }
  const flushJob = () => {
    flushStep()
    if (job) jobs.push(job)
    job = null
  }

  for (const raw of lines) {
    const line = raw.replace(/\t/g, '  ')
    if (!inJobs) {
      if (line === 'jobs:') inJobs = true
      continue
    }
    if (!line.trim() || line.trim().startsWith('#')) {
      if (collectingRun && step) step.run += `${line}\n`
      continue
    }
    const indent = indentOf(line)
    if (indent === 2 && line.trim().endsWith(':') && !line.trim().startsWith('-')) {
      flushJob()
      job = { id: line.trim().slice(0, -1), if: '', needs: '', steps: [] }
      continue
    }
    if (!job) continue
    if (indent === 4 && line.startsWith('    if:')) {
      job.if = line.slice('    if:'.length).trim()
      continue
    }
    if (indent === 4 && line.startsWith('    needs:')) {
      job.needs = line.slice('    needs:'.length).trim()
      continue
    }
    if (indent === 6 && line.trim() === 'steps:') continue
    if (indent === 6 && line.trim().startsWith('- ')) {
      flushStep()
      step = { name: '', if: '', run: '', uses: '' }
      const rest = line.trim().slice(2)
      if (rest.startsWith('name:')) step.name = rest.slice(5).trim()
      if (rest.startsWith('uses:')) step.uses = rest.slice(5).trim()
      if (rest.startsWith('run:')) {
        const value = rest.slice(4).trim()
        if (value === '|' || value === '>') {
          collectingRun = true
          runIndent = 8
        } else {
          step.run = value
        }
      }
      continue
    }
    if (!step) continue
    if (collectingRun) {
      if (indent >= runIndent || line.trim() === '') {
        step.run += `${line.slice(Math.min(indent, runIndent))}\n`
        continue
      }
      collectingRun = false
    }
    if (indent >= 8 && line.trim().startsWith('name:')) step.name = line.trim().slice(5).trim()
    if (indent >= 8 && line.trim().startsWith('if:')) step.if = line.trim().slice(3).trim()
    if (indent >= 8 && line.trim().startsWith('uses:')) step.uses = line.trim().slice(5).trim()
    if (indent >= 8 && line.trim().startsWith('run:')) {
      const value = line.trim().slice(4).trim()
      if (value === '|' || value === '>') {
        collectingRun = true
        runIndent = indent + 2
        step.run = ''
      } else {
        step.run = value
      }
    }
  }
  flushJob()
  return { jobs }
}

function evalAtom(atom, ctx) {
  const text = atom.trim()
  if (!text) return true
  const eq = text.match(/^(.+?)\s*(==|!=)\s*'([^']*)'$/)
  if (eq) {
    const left = lookup(eq[1].trim(), ctx)
    return eq[2] === '==' ? left === eq[3] : left !== eq[3]
  }
  return Boolean(lookup(text, ctx))
}

function lookup(path, ctx) {
  if (path === 'github.event_name') return ctx.event_name
  if (path === 'github.ref') return ctx.ref
  if (path === 'github.sha') return ctx.sha
  const output = path.match(/^steps\.([A-Za-z0-9_-]+)\.outputs\.([A-Za-z0-9_-]+)$/)
  if (output) return ctx.outputs?.[`${output[1]}.${output[2]}`] ?? ''
  return ''
}

function evalIf(expr, ctx) {
  if (!expr) return true
  return expr.split('||').some(orPart => orPart.split('&&').every(andPart => evalAtom(andPart, ctx)))
}

function simulate(yaml, event, extras = {}) {
  const parsed = parseWorkflow(yaml)
  const ranJobs = []
  const commands = []
  const ctxBase = {
    ...event,
    outputs: {
      'cf-check.ready': extras.cfReady ?? 'true',
      'fb-check.ready': extras.fbReady ?? 'true',
    },
  }
  for (const job of parsed.jobs) {
    if (!evalIf(job.if, ctxBase)) continue
    ranJobs.push(job.id)
    for (const step of job.steps) {
      if (!evalIf(step.if, ctxBase)) continue
      if (step.run) commands.push({ job: job.id, name: step.name, run: step.run })
    }
  }
  return { ranJobs, commands }
}

function liveWranglerDeploys(commands) {
  return commands.filter(({ run }) => {
    const hits = [...run.matchAll(/(?:^|\n)\s*(?:npx\s+)?wrangler\s+deploy\b([^\n]*)/g)]
    return hits.some(match => !/--dry-run\b/.test(match[1] ?? ''))
  })
}

function mentionsSecrets(yaml) {
  return /\$\{\{\s*secrets\./.test(yaml)
}

test('PR path verifies without production secrets, deploy, staging, or Worker preview', () => {
  const parsed = parseWorkflow(deployWorkflow)
  const ci = parsed.jobs.find(job => job.id === 'verify-ci')
  assert.ok(ci, 'verify-ci job harus ada')
  const ciText = deployWorkflow.slice(deployWorkflow.indexOf('  verify-ci:'), deployWorkflow.indexOf('  deploy-cloudflare:'))
  assert.match(ciText, /node-version:\s*24/)
  assert.match(ciText, /npm ci/)
  assert.match(ciText, /npm run lint/)
  assert.match(ciText, /npm run verify/)
  assert.equal(mentionsSecrets(ciText), false)
  assert.doesNotMatch(ciText, /\$\{\{\s*vars\./)
  assert.doesNotMatch(ciText, /wrangler\s+(deploy|versions upload|pages|secret)/)
  assert.doesNotMatch(ciText, /CLOUDFLARE_API_TOKEN|FIREBASE_SERVICE_ACCOUNT|CRON_PUSH_SECRET/)
  assert.doesNotMatch(deployWorkflow, /pages deploy|cloudflare\/pages|wrangler pages/)
  assert.doesNotMatch(deployWorkflow, /staging/i)
  assert.match(packageJson.scripts.verify, /wrangler deploy --dry-run/)
  assert.doesNotMatch(packageJson.scripts.verify, /wrangler deploy(?! --dry-run)/)

  const pr = simulate(deployWorkflow, PR_EVENT)
  assert.deepEqual(pr.ranJobs, ['verify-ci'])
  assert.equal(liveWranglerDeploys(pr.commands).length, 0)
  assert.ok(pr.commands.some(step => step.run.includes('npm run verify')))
  assert.ok(!pr.commands.some(step => step.run.includes('wrangler secret put')))
  assert.ok(!pr.commands.some(step => /\/api\/health/.test(step.run)))
  assert.ok(!pr.ranJobs.includes('deploy-cloudflare'))
  assert.ok(!pr.ranJobs.includes('deploy-firebase-firestore'))
})

test('deploy jobs run only on push to main', () => {
  const parsed = parseWorkflow(deployWorkflow)
  const deployJob = parsed.jobs.find(job => job.id === 'deploy-cloudflare')
  const firestoreJob = parsed.jobs.find(job => job.id === 'deploy-firebase-firestore')
  assert.ok(deployJob, 'deploy-cloudflare job harus ada')
  assert.ok(firestoreJob, 'deploy-firebase-firestore job harus ada')
  assert.equal(deployJob.if, MAIN_ONLY_IF)
  assert.equal(firestoreJob.if, MAIN_ONLY_IF)

  const branchPush = simulate(deployWorkflow, BRANCH_PUSH_EVENT)
  assert.deepEqual(branchPush.ranJobs, ['verify-ci'])
  assert.equal(liveWranglerDeploys(branchPush.commands).length, 0)
})

test('main path still deploys Worker after CI and keeps Firestore rules job', () => {
  const deployText = deployWorkflow.slice(deployWorkflow.indexOf('  deploy-cloudflare:'), deployWorkflow.indexOf('  deploy-firebase-firestore:'))
  const firestoreText = deployWorkflow.slice(deployWorkflow.indexOf('  deploy-firebase-firestore:'))
  assert.match(deployText, /node-version:\s*24/)
  assert.match(firestoreText, /node-version:\s*24/)
  for (const name of VITE_PUBLIC_ENV) {
    assert.match(deployText, new RegExp(`export ${name}=`))
    assert.match(deployText, new RegExp(`${name}:`))
  }
  assert.match(deployText, /npm run build/)
  assert.doesNotMatch(deployText, /FIREBASE_SERVICE_ACCOUNT: \$\{\{\s*secrets\.FIREBASE_SERVICE_ACCOUNT\s*\}\}[\s\S]*npm run build/)
  assert.match(wranglerToml, /binding = "EDUMURIA_BUCKET"/)
  assert.match(wranglerToml, /bucket_name = "edumuria-assets"/)

  const main = simulate(deployWorkflow, MAIN_EVENT)
  assert.deepEqual(main.ranJobs, ['verify-ci', 'deploy-cloudflare', 'deploy-firebase-firestore'])
  const live = liveWranglerDeploys(main.commands)
  assert.equal(live.length, 1)
  assert.match(live[0].run, /wrangler deploy --name="\$CLOUDFLARE_WORKER_NAME"/)
  assert.match(live[0].run, /--var "RELEASE_SHA:\$\{RELEASE_SHA\}"/)
  const secretStep = main.commands.find(step => step.run.includes('wrangler secret put'))
  assert.ok(secretStep, 'langkah secret Worker harus ada pada main')
  for (const name of WORKER_SECRET_NAMES) {
    assert.match(secretStep.run, new RegExp(`put_secret ${name}`))
  }
  assert.doesNotMatch(secretStep.run, /echo .*\$value/)
  assert.doesNotMatch(secretStep.run, /echo .*FIREBASE_SERVICE_ACCOUNT/)
  assert.ok(main.commands.some(step => step.run.includes('scripts/migrate/deploy-firestore-rules.mjs')))
  assert.ok(main.commands.some(step => /\/api\/health/.test(step.run) && /RELEASE_SHA/.test(step.run)))
  assert.ok(main.commands.some(step => /\/api\/health/.test(step.run) && /revision=/.test(step.run)))
  assert.ok(main.commands.some(step => /\/api\/health/.test(step.run) && /for attempt in 1 2 3 4 5 6 7 8 9 10 11 12/.test(step.run)))
  assert.ok(main.commands.some(step => /\/api\/data/.test(step.run) && /401/.test(step.run)))
  assert.ok(main.commands.some(step => /id="root"/.test(step.run)))
  assert.match(deployWorkflow, /RELEASE_SHA: \$\{\{\s*github\.sha\s*\}\}/)
  assert.doesNotMatch(deployWorkflow, /pages deploy|cloudflare\/pages|wrangler pages/)

  const dispatch = simulate(deployWorkflow, DISPATCH_EVENT)
  assert.deepEqual(dispatch.ranJobs, ['verify-ci'])
  assert.equal(liveWranglerDeploys(dispatch.commands).length, 0)
})

test('deploy token checks stay limited to verify and Workers script access', () => {
  assert.match(deployWorkflow, /user\/tokens\/verify/)
  assert.match(deployWorkflow, /accounts\/\$\{ACCOUNT\}\/tokens\/verify/)
  assert.match(deployWorkflow, /accounts\/\$\{ACCOUNT\}\/workers\/scripts/)
  assert.match(deployWorkflow, /accounts\/\$\{ACCOUNT\}\/workers\/subdomain/)
  assert.match(deployWorkflow, /Workers Scripts Edit/)
  assert.doesNotMatch(deployWorkflow, /pages\/projects/)
})

test('deploy token review records permission names and never prints token values', () => {
  const deployText = deployWorkflow.slice(deployWorkflow.indexOf('  deploy-cloudflare:'), deployWorkflow.indexOf('  deploy-firebase-firestore:'))
  const validateStart = deployText.indexOf('Validate Cloudflare credentials')
  const validateEnd = deployText.indexOf('Deploy Worker')
  assert.ok(validateStart >= 0 && validateEnd > validateStart, 'langkah validasi token harus ada')
  const validateText = deployText.slice(validateStart, validateEnd)

  assert.match(validateText, /Tinjauan izin token menurut nama/)
  assert.match(validateText, /Workers Scripts Edit/)
  assert.match(validateText, /Workers Scripts Read/)
  assert.match(validateText, /Account Settings Read/)
  assert.match(validateText, /user\/tokens\/\$\{TOKEN_ID\}/)
  assert.match(validateText, /accounts\/\$\{ACCOUNT\}\/tokens\/\$\{TOKEN_ID\}/)
  assert.match(validateText, /permission_names=/)
  assert.match(validateText, /Daftar izin penuh tidak tersedia/)
  assert.match(validateText, /Nilai token tidak dicetak/)
  assert.match(validateText, /workers\/subdomain/)
  assert.match(validateText, /accounts\/\$\{ACCOUNT\}"/)

  assert.doesNotMatch(deployWorkflow, /echo\s+["']?\$\{?TOKEN\b/)
  assert.doesNotMatch(deployWorkflow, /echo\s+["']?\$\{?CF_TOKEN\b/)
  assert.doesNotMatch(deployWorkflow, /echo\s+["']?\$\{?CLOUDFLARE_API_TOKEN\b/)
  assert.doesNotMatch(deployWorkflow, /echo\s+["']?\$\{?ACCOUNT\b/)
  assert.doesNotMatch(deployWorkflow, /echo\s+["']?\$\{?CF_ACCOUNT\b/)
  assert.doesNotMatch(deployWorkflow, /echo\s+["']?\$\{?CLOUDFLARE_ACCOUNT_ID\b/)
  assert.doesNotMatch(deployWorkflow, /console\.log\([^)]*\$\{?TOKEN\b/)
  assert.doesNotMatch(deployWorkflow, /console\.log\([^)]*\$\{?ACCOUNT\b/)
  assert.doesNotMatch(validateText, /cat\s+"\$RUNNER_TEMP\/cf_api_token"/)
  assert.doesNotMatch(validateText, /cat\s+"\$RUNNER_TEMP\/cf-verify-/)
  assert.doesNotMatch(validateText, /cat\s+"\$RUNNER_TEMP\/cf-token-/)
  assert.doesNotMatch(validateText, /wrangler\s+(deploy|secret)/)
})

test('daily reminder does not send messages and PRE-02 sync stays scheduled', () => {
  assert.doesNotMatch(reminderWorkflow, /^\s+schedule:/m)
  assert.doesNotMatch(reminderWorkflow, /curl\s/)
  assert.doesNotMatch(reminderWorkflow, /\/api\/push/)
  assert.match(reminderWorkflow, /dinonaktifkan sampai S35/)
  assert.match(reminderWorkflow, /Tidak ada pesan yang dikirim/)
  assert.match(pre02Workflow, /^\s+schedule:/m)
  assert.match(pre02Workflow, /cron: '15 8 \* \* \*'/)
  assert.match(pre02Workflow, /^\s+workflow_dispatch:/m)
  assert.match(pre02Workflow, /cloud-r2-to-firestore\.mjs run/)
})
