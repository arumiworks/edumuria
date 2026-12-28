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

const PR_EVENT = { event_name: 'pull_request', ref: 'refs/pull/1/merge', sha: 'pr-sha' }
const MAIN_EVENT = { event_name: 'push', ref: 'refs/heads/main', sha: 'main-sha' }
const BRANCH_PUSH_EVENT = { event_name: 'push', ref: 'refs/heads/cursor/s00-lanjut-cabang-8ea5', sha: 'branch-sha' }
const DISPATCH_EVENT = { event_name: 'workflow_dispatch', ref: 'refs/heads/main', sha: 'dispatch-sha' }
const MAIN_ONLY_IF = "github.event_name == 'push' && github.ref == 'refs/heads/main'"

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
  assert.doesNotMatch(ciText, /wrangler\s+(deploy|versions upload|pages)/)
  assert.doesNotMatch(deployWorkflow, /pages deploy|cloudflare\/pages|wrangler pages/)
  assert.doesNotMatch(deployWorkflow, /staging/i)
  assert.match(packageJson.scripts.verify, /wrangler deploy --dry-run/)
  assert.doesNotMatch(packageJson.scripts.verify, /wrangler deploy(?! --dry-run)/)

  const pr = simulate(deployWorkflow, PR_EVENT)
  assert.deepEqual(pr.ranJobs, ['verify-ci'])
  assert.equal(liveWranglerDeploys(pr.commands).length, 0)
  assert.ok(pr.commands.some(step => step.run.includes('npm run verify')))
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
  const main = simulate(deployWorkflow, MAIN_EVENT)
  assert.deepEqual(main.ranJobs, ['verify-ci', 'deploy-cloudflare', 'deploy-firebase-firestore'])
  const live = liveWranglerDeploys(main.commands)
  assert.equal(live.length, 1)
  assert.match(live[0].run, /wrangler deploy --name="\$CLOUDFLARE_WORKER_NAME"/)
  assert.match(live[0].run, /--var "RELEASE_SHA:\$\{RELEASE_SHA\}"/)
  assert.ok(main.commands.some(step => step.run.includes('wrangler secret put')))
  assert.ok(main.commands.some(step => step.run.includes('scripts/migrate/deploy-firestore-rules.mjs')))
  assert.match(deployWorkflow, /trim "\$VITE_FIREBASE_API_KEY"/)
  assert.match(deployWorkflow, /RELEASE_SHA: \$\{\{\s*github\.sha\s*\}\}/)

  const dispatch = simulate(deployWorkflow, DISPATCH_EVENT)
  assert.deepEqual(dispatch.ranJobs, ['verify-ci'])
  assert.equal(liveWranglerDeploys(dispatch.commands).length, 0)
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
