/**
 * Data guard. Fails (exit 1) when:
 *   1. a file outside src/data/ imports the static seed arrays
 *      (@/data/findings, @/data/fixes, @/data/scans, @/data/findings.*):
 *      screens read findings, fixes and scans through the hooks in
 *      @/data/store, or they miss every change a person makes;
 *   2. the mock data breaks an invariant the screens rely on (listed below).
 * Usage: bun run check
 */
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { apply } from '../src/data/actions.ts'
import { currentUser, engineById, repositoryById, userById } from '../src/data/base.ts'
import { DETECTION_LABEL, FIX_STATUS_LABEL, SEVERITIES, WORKFLOWS } from '../src/data/display.ts'
import type { FindingEvent } from '../src/data/types.ts'
import { findings } from '../src/data/findings.ts'
import { fixes } from '../src/data/fixes.ts'
import { newVsFixed } from '../src/data/metrics.ts'
import { scans } from '../src/data/scans.ts'
import { USAGE_DATES, usageRecords } from '../src/data/usage.ts'

const root = join(import.meta.dirname, '..')
const src = join(root, 'src')
const dataDir = join(src, 'data')
const problems: string[] = []
const fail = (where: string, what: string) => problems.push(`${where}  ${what}`)

// ── 1. Import boundary ──────────────────────────────────────────────────────

const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    return statSync(path).isDirectory() ? walk(path) : [path]
  })

const SEED_IMPORT = /from\s+['"](?:@\/data|(?:\.\.\/)+data)\/(?:findings|fixes|scans)(?:\.[\w.]+)?['"]/g
for (const file of walk(src).filter((p) => /\.tsx?$/.test(p) && !p.startsWith(dataDir))) {
  readFileSync(file, 'utf8')
    .split('\n')
    .forEach((line, i) => {
      for (const m of line.matchAll(SEED_IMPORT)) {
        fail(`${relative(root, file)}:${i + 1}`, `imports seed data (${m[0]}). Use useFindings / useFixes / useScans from '@/data/store'.`)
      }
    })
}

// ── 2. Invariants ───────────────────────────────────────────────────────────

const unique = (what: string, ids: readonly string[]) => {
  const seen = new Set<string>()
  for (const id of ids) {
    if (seen.has(id)) fail(what, `duplicate id ${id}`)
    seen.add(id)
  }
}
unique('findings', findings.map((f) => f.id))
unique('fixes', fixes.map((f) => f.id))
unique('scans', scans.map((s) => s.id))
unique('observations', findings.flatMap((f) => f.observations.map((o) => o.id)))

/** The values an event's from/to may take, per axis. Owner (a person's name), validation and observation carry display text. */
const AXIS_VALUES: Partial<Record<FindingEvent['axis'], ReadonlySet<string>>> = {
  workflow: new Set(WORKFLOWS),
  fix: new Set(Object.keys(FIX_STATUS_LABEL)),
  detection: new Set(Object.keys(DETECTION_LABEL)),
  severity: new Set(SEVERITIES),
}

const scanIds = new Map(scans.map((s) => [s.id, s]))
const fixIds = new Map(fixes.map((x) => [x.id, x]))
const findingIds = new Map(findings.map((f) => [f.id, f]))

for (const f of findings) {
  const at = `finding ${f.id}`
  if (!repositoryById(f.repositoryId)) fail(at, `unknown repository ${f.repositoryId}`)
  if (f.state.ownerId && !userById(f.state.ownerId)) fail(at, `unknown owner ${f.state.ownerId}`)
  if (f.observations.length === 0) fail(at, 'has no observation')
  if (!f.observations.some((o) => o.id === f.representativeObservationId)) fail(at, `representative ${f.representativeObservationId} is not one of its observations`)
  for (const o of f.observations) {
    const scan = scanIds.get(o.scanId)
    if (o.findingId !== f.id) fail(at, `observation ${o.id} points at ${o.findingId}`)
    if (!engineById(o.engine)) fail(at, `observation ${o.id}: unknown engine ${o.engine}`)
    if (!scan) fail(at, `observation ${o.id}: unknown scan ${o.scanId}`)
    else if (scan.repositoryId !== f.repositoryId) fail(at, `observation ${o.id}: scan ${scan.id} is of ${scan.repositoryId}`)
    else if (scan.scope.kind === 'paths') {
      const path = o.location.path
      // Match the file and folder rules in live.ts.
      const covered = scan.scope.paths.some((glob) => {
        const base = glob.replace(/\/?\*.*$/, '').replace(/\/$/, '')
        return base === '' || path === base || path.startsWith(`${base}/`)
      })
      if (!covered) fail(at, `observation ${o.id}: ${path} is outside scan ${scan.id}'s scope`)
    }
  }
  unique(`${at} events`, f.events.map((e) => e.id))
  // Activity reads from/to as values of the axis, so seeds must encode them the way the reducer in actions.ts does.
  for (const e of f.events) {
    const allowed = AXIS_VALUES[e.axis]
    for (const v of [e.from, e.to]) if (allowed && v !== undefined && !allowed.has(v)) fail(at, `event ${e.id}: ${e.axis} value "${v}" is not one of ${[...allowed].join(', ')}`)
    if (e.axis === 'workflow' && e.to === 'closed' && !e.toCloseReason) fail(at, `event ${e.id}: closes without toCloseReason`)
    if (e.axis === 'workflow' && e.from === 'closed' && !e.fromCloseReason) fail(at, `event ${e.id}: reopens without fromCloseReason`)
  }
  const lastWorkflow = f.events.findLast((e) => e.axis === 'workflow')
  if (f.state.workflow === 'closed' && (lastWorkflow?.to !== 'closed' || lastWorkflow.toCloseReason !== f.state.closeReason)) {
    fail(at, `closed as ${f.state.closeReason}, but its last workflow event is ${lastWorkflow ? `${lastWorkflow.to} ${lastWorkflow.toCloseReason ?? ''}` : 'missing'}`)
  }
  if (f.state.workflow === 'closed' && !f.state.closeReason) fail(at, 'closed without a reason')
  if (f.state.workflow !== 'closed' && f.state.closeReason) fail(at, 'open with a close reason')
  if (f.fixId) {
    const fix = fixIds.get(f.fixId)
    if (!fix) fail(at, `unknown fix ${f.fixId}`)
    else if (!fix.findingIds.includes(f.id)) fail(at, `fix ${f.fixId} does not list it`)
  } else if (f.state.fixStatus !== 'none') {
    fail(at, `fixStatus ${f.state.fixStatus} without a fix`)
  }
}

// The detailed findings: technical analysis, code evidence that lands inside its code, and a validation summary.
const deep = findings.filter((f) => f.analysis)
if (deep.length !== 6) fail('findings', `${deep.length} findings carry an analysis, expected 6`)
for (const f of deep) {
  const at = `finding ${f.id}`
  if (!f.codeEvidence?.length) fail(at, 'has an analysis but no code evidence')
  if (!f.validation.summary) fail(at, 'has an analysis but no validation summary')
  if (!f.analysis?.dataFlow.length) fail(at, 'analysis has no data flow')
  for (const e of f.codeEvidence ?? []) {
    const last = e.startLine + e.code.split('\n').length - 1
    if (e.highlight.startLine < e.startLine || e.highlight.endLine > last || e.highlight.startLine > e.highlight.endLine) {
      fail(at, `evidence ${e.id}: highlight ${e.highlight.startLine}–${e.highlight.endLine} is outside lines ${e.startLine}–${last}`)
    }
    for (const r of e.redactions) if (r < e.startLine || r > last) fail(at, `evidence ${e.id}: redaction on line ${r} is outside the code`)
  }
}

for (const x of fixes) {
  const at = `fix ${x.id}`
  if (!repositoryById(x.repositoryId)) fail(at, `unknown repository ${x.repositoryId}`)
  for (const id of x.findingIds) {
    const f = findingIds.get(id)
    if (!f) fail(at, `unknown finding ${id}`)
    else if (f.repositoryId !== x.repositoryId) fail(at, `finding ${id} is of ${f.repositoryId}`)
  }
  if (['proposed', 'pr_open', 'pr_merged', 'pr_closed'].includes(x.status) && x.files.length === 0) fail(at, `${x.status} with no changed files`)
  if (x.status.startsWith('pr_') && !x.pr) fail(at, `${x.status} with no pull request`)
  for (const file of x.files) {
    const lines = file.hunks.flatMap((h) => h.lines)
    const adds = lines.filter((l) => l.kind === 'add').length
    const dels = lines.filter((l) => l.kind === 'del').length
    if (adds !== file.additions || dels !== file.deletions) {
      fail(at, `${file.path}: says +${file.additions} −${file.deletions}, hunks have +${adds} −${dels}`)
    }
  }
}

for (const s of scans) {
  const at = `scan ${s.id}`
  if (!repositoryById(s.repositoryId)) fail(at, `unknown repository ${s.repositoryId}`)
  if (!engineById(s.engine)) fail(at, `unknown engine ${s.engine}`)
  if (s.phases.length === 0) fail(at, 'has no phases')
  for (const r of s.runs) if (r.scanId !== s.id) fail(at, `run ${r.id} points at ${r.scanId}`)
  const terminal = ['completed', 'failed', 'cancelled', 'budget_exhausted'].includes(s.status)
  if (terminal !== (s.finishedAt !== null)) fail(at, `${s.status} with finishedAt ${s.finishedAt}`)
  if (terminal && s.runs.some((r) => r.status === 'running' || r.status === 'queued')) fail(at, `${s.status} with a run still going`)
  // A scheduled scan runs on its repository's schedule, on the weekday a weekly one names.
  if (s.initiatedBy.type === 'schedule') {
    const schedule = repositoryById(s.repositoryId)?.schedule
    if (s.initiatedBy.label !== schedule) fail(at, `initiated by "${s.initiatedBy.label}", but ${s.repositoryId} runs "${schedule}"`)
    const day = /^Weekly on (\w+)$/.exec(s.initiatedBy.label)?.[1]
    const ran = new Date(s.queuedAt).toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' })
    if (day && day !== ran) fail(at, `"${s.initiatedBy.label}", but queued on a ${ran}`)
  }
}

const window = new Set(USAGE_DATES)
for (const r of usageRecords) {
  const at = `usage ${r.date} ${r.repositoryId} ${r.engine}`
  if (!window.has(r.date)) fail(at, 'outside the 30-day window')
  if (r.scans <= 0) fail(at, `${r.scans} scans`)
  if (r.costUsd !== null && r.costUsd < 0) fail(at, `negative cost ${r.costUsd}`)
}
// Usage and the Scans list count the same scans: every scan in the window that has started, per repository.
for (const repo of new Set(scans.map((s) => s.repositoryId))) {
  const listed = scans.filter((s) => s.repositoryId === repo && s.status !== 'queued' && window.has(s.queuedAt.slice(0, 10))).length
  const counted = usageRecords.filter((r) => r.repositoryId === repo).reduce((n, r) => n + r.scans, 0)
  if (listed !== counted) fail(`usage ${repo}`, `counts ${counted} scans, the Scans list has ${listed} in the same days`)
}

// New vs Fixed counts a finding once per day it enters Fixed, even after a reopen.
{
  const findingIds = ['fnd_0150']
  const sample = findings.filter((f) => f.id === 'fnd_0150' || f.id === 'fnd_0149')
  const original = newVsFixed(sample, 30).find((d) => d.date === '2026-11-24')
  if (original?.fixed !== 1) fail('New vs Fixed', `expected 1 fix on Nov 24 after reopening, got ${original?.fixed}`)

  const close = { type: 'close', findingIds, reason: 'fixed', note: 'Fixed again' } as const
  const ctx = { actor: currentUser, at: '2026-12-02T10:00:00Z' }
  const edited = apply({ findings: sample, fixes, scans }, { ...close, findingIds: ['fnd_0149'], note: 'Updated note' }, ctx)
  const today = newVsFixed(edited.findings, 1)[0]
  if (today?.fixed !== 0) fail('New vs Fixed', `expected 0 fixes for a note edit, got ${today?.fixed}`)

  const fixed = apply(edited, close, ctx)
  const open = apply(fixed, { type: 'setWorkflow', findingIds, workflow: 'triaged' }, ctx)
  const refixed = apply(open, close, ctx)
  const daily = newVsFixed(refixed.findings, 30)
  for (const date of ['2026-11-24', '2026-11-28', '2026-12-02']) {
    const count = daily.find((d) => d.date === date)?.fixed
    if (count !== 1) fail('New vs Fixed', `expected 1 fix on ${date} after re-fixing twice, got ${count}`)
  }
}

if (problems.length > 0) {
  console.error(`check-data: ${problems.length} problem(s)\n${problems.map((p) => `  ${p}`).join('\n')}`)
  process.exit(1)
}
console.log(
  `check-data: ok. ${findings.length} findings (${deep.length} detailed), ${fixes.length} fixes, ${scans.length} scans, ${usageRecords.length} usage records; no screen imports seed data.`,
)
