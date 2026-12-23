/**
 * The state changes a person makes, as one pure reducer over the mock
 * database. store.ts holds the database and applies these; nothing here
 * reads the clock or the signed-in user except through `ctx`.
 *
 * Every change to a finding appends one event per changed axis to its
 * Activity (finding.events).
 */
import { engines, repositoryById, userById } from './base'
import { SCAN_PHASES } from './display'
import type {
  CloseReason,
  CodeLocation,
  DiffFile,
  DiffHunk,
  DiffLine,
  Effort,
  EngineId,
  Finding,
  FindingEvent,
  FindingState,
  Fix,
  FixStatus,
  Scan,
  ScanMethod,
  User,
  Workflow,
} from './types'

export interface Db {
  findings: readonly Finding[]
  fixes: readonly Fix[]
  /** Newest first. */
  scans: readonly Scan[]
}

export interface Ctx {
  at: string
  actor: User
}

/** Workflow values set directly. Closing goes through `close`, which needs a reason and a note. */
export type OpenWorkflow = Exclude<Workflow, 'closed'>

/** What the New scan panel collects. */
export interface NewScanInput {
  repositoryId: string
  name: string
  method: ScanMethod
  scope: Scan['scope']
  engine: EngineId
  model: string
  effort: Effort
  budgetUsd: number | null
}

export type Action =
  /** Moves findings to an open workflow value. Reopening a closed finding clears its close reason and note. */
  | { type: 'setWorkflow'; findingIds: readonly string[]; workflow: OpenWorkflow }
  /** Closes findings. The note is required (a blank note throws). */
  | { type: 'close'; findingIds: readonly string[]; reason: CloseReason; note: string }
  /** Sets or clears the owner. */
  | { type: 'assign'; findingIds: readonly string[]; ownerId: string | null }
  /** Creates a Preparing fix for open findings of one repository; they move to In progress. */
  | { type: 'startFix'; fixId: string; findingIds: readonly string[] }
  /** Vigilia Board finished preparing a fix: it becomes Proposed with its diff and checks. A fix no longer Preparing stays as it is. */
  | { type: 'proposeFix'; fixId: string }
  /** Opens a pull request for a Proposed fix; the fix and its findings move to PR open. */
  | { type: 'createPr'; fixId: string; prNumber: number }
  /** Adds a scan in the Preparing phase. */
  | { type: 'startScan'; scanId: string; input: NewScanInput }

/** fix_status values a new fix may start from. */
export const FIX_STARTABLE: ReadonlySet<FixStatus> = new Set(['none', 'pr_closed', 'verify_failed'])

/** A finding a fix can be started for: open, and with no fix under way. */
export const canStartFix = (f: Finding): boolean => f.state.workflow !== 'closed' && FIX_STARTABLE.has(f.state.fixStatus)

export function apply(db: Db, action: Action, ctx: Ctx): Db {
  switch (action.type) {
    case 'setWorkflow':
      return changeFindings(db, action.findingIds, ctx, (f) => setWorkflowChange(f.state, action.workflow))
    case 'close':
      if (!action.note.trim()) throw new Error('Closing a finding needs a note')
      return changeFindings(db, action.findingIds, ctx, (f) => closeChange(f.state, action.reason, action.note.trim()))
    case 'assign':
      return changeFindings(db, action.findingIds, ctx, (f) => assignChange(f.state, action.ownerId, ctx.actor))
    case 'startFix':
      return startFix(db, action.fixId, action.findingIds, ctx)
    case 'proposeFix':
      return proposeFix(db, action.fixId, ctx)
    case 'createPr':
      return createPr(db, action.fixId, action.prNumber, ctx)
    case 'startScan':
      return { ...db, scans: [newScan(db, action.scanId, action.input, ctx), ...db.scans] }
  }
}

// ── Finding changes ─────────────────────────────────────────────────────────

type EventFields = Pick<FindingEvent, 'axis' | 'from' | 'to' | 'fromCloseReason' | 'toCloseReason' | 'note'> & {
  bySystem?: boolean
}

interface Change {
  state: Partial<FindingState>
  fixId?: string
  events: EventFields[]
}

function setWorkflowChange(s: FindingState, to: OpenWorkflow): Change | null {
  if (s.workflow === to) return null
  return {
    state: { workflow: to, closeReason: null, closeNote: null },
    events: [{ axis: 'workflow', from: s.workflow, to, fromCloseReason: s.closeReason ?? undefined }],
  }
}

function closeChange(s: FindingState, reason: CloseReason, note: string): Change | null {
  if (s.workflow === 'closed' && s.closeReason === reason && s.closeNote === note) return null
  return {
    state: { workflow: 'closed', closeReason: reason, closeNote: note },
    events: [{ axis: 'workflow', from: s.workflow, to: 'closed', fromCloseReason: s.closeReason ?? undefined, toCloseReason: reason, note }],
  }
}

function assignChange(s: FindingState, ownerId: string | null, actor: User): Change | null {
  if (s.ownerId === ownerId) return null
  const other = s.ownerId === actor.id ? ownerId : s.ownerId
  const otherName = userById(other)?.name ?? 'Unassigned'
  const actorName = actor.name === otherName ? `${actor.name} (you)` : actor.name
  const ownerName = (id: string | null) => id === actor.id ? actorName : userById(id)?.name ?? 'Unassigned'
  return { state: { ownerId }, events: [{ axis: 'owner', from: ownerName(s.ownerId), to: ownerName(ownerId) }] }
}

/** Applies a change to each listed finding, skipping those it does not fit, and logs its events. */
function changeFindings(db: Db, ids: readonly string[], ctx: Ctx, changeOf: (f: Finding) => Change | null): Db {
  const wanted = new Set(ids)
  const findings = db.findings.map((f) => {
    const change = wanted.has(f.id) ? changeOf(f) : null
    if (!change) return f
    const events: FindingEvent[] = change.events.map(({ bySystem, ...e }, i) => ({
      ...e,
      id: `${f.id}_e${f.events.length + i + 1}`,
      at: ctx.at,
      actorType: bySystem ? 'system' : 'user',
      actor: bySystem ? 'Vigilia Board' : ctx.actor.name,
      actorId: bySystem ? undefined : ctx.actor.id,
    }))
    return { ...f, state: { ...f.state, ...change.state }, fixId: change.fixId ?? f.fixId, events: [...f.events, ...events] }
  })
  return { ...db, findings }
}

// ── Fixes ───────────────────────────────────────────────────────────────────

function startFix(db: Db, fixId: string, ids: readonly string[], ctx: Ctx): Db {
  const picked = db.findings.filter((f) => ids.includes(f.id))
  const lead = picked[0]
  if (!lead || picked.length !== new Set(ids).size) throw new Error(`startFix: unknown finding in ${ids.join(', ')}`)
  if (picked.some((f) => !canStartFix(f))) throw new Error('startFix: every finding must be open with no fix under way')
  if (picked.some((f) => f.repositoryId !== lead.repositoryId)) throw new Error('startFix: a fix covers findings of one repository')

  const engine = engines.find((e) => e.id === 'claude-code')
  const repo = repositoryById(lead.repositoryId)
  const fix: Fix = {
    id: fixId,
    title: picked.length === 1 ? `Fix: ${lead.title}` : `Fix ${picked.length} findings in ${repo?.fullName ?? lead.repositoryId}`,
    summary: 'Vigilia Board is preparing a change for the affected findings.',
    summaryPoints: [],
    repositoryId: lead.repositoryId,
    findingIds: picked.map((f) => f.id),
    status: 'preparing',
    baseCommit: db.scans.find((s) => s.repositoryId === lead.repositoryId && s.finishedAt)?.commitSha ?? 'HEAD',
    branch: `vigiliaboard/${fixId.replace('_', '-')}`,
    engine: 'claude-code',
    model: engine?.models.find((m) => m.isDefault)?.id ?? 'demo-pro',
    createdAt: ctx.at,
    updatedAt: ctx.at,
    files: [],
    checks: [],
    pr: null,
  }
  const next = changeFindings(db, ids, ctx, (f) => ({
    state: { fixStatus: 'preparing', workflow: 'in_progress' },
    fixId,
    events: [
      { axis: 'fix', from: f.state.fixStatus, to: 'preparing', note: `Fix ${fixId} started.` },
      ...(f.state.workflow === 'in_progress'
        ? []
        : [{ axis: 'workflow' as const, from: f.state.workflow, to: 'in_progress', note: 'A fix was started.', bySystem: true }]),
    ],
  }))
  return { ...next, fixes: [fix, ...db.fixes] }
}

/**
 * Vigilia Board finished writing the change: the fix becomes Proposed with its diff
 * and static checks, and its findings move from Preparing to Proposed. The
 * mock has no engine to write the patch, so the diff is a placeholder.
 */
function proposeFix(db: Db, fixId: string, ctx: Ctx): Db {
  const fix = db.fixes.find((x) => x.id === fixId)
  if (!fix || fix.status !== 'preparing') return db
  const picked = db.findings.filter((f) => fix.findingIds.includes(f.id))
  const lead = picked[0]
  const proposed: Fix = {
    ...fix,
    status: 'proposed',
    summary:
      picked.length === 1
        ? (lead?.analysis?.remediation.summary ?? `Applies the remediation for ${lead?.id}.`)
        : `Applies the remediation for each of the ${picked.length} findings.`,
    summaryPoints: picked.length > 1 ? picked.map((f) => `${f.title} (${f.id})`) : [],
    files: placeholderDiff(picked),
    checks: [
      { name: 'Patch applies cleanly', status: 'passed', description: `Applies to ${fix.baseCommit} without conflicts.` },
      { name: 'Finding location changed', status: 'passed', description: `The patch touches the affected area of ${picked.map((f) => f.id).join(', ')}.` },
      { name: 'Tests executed', status: 'skipped', description: 'Tests were written but not run. Vigilia Board does not execute repository code.' },
    ],
    updatedAt: ctx.at,
  }
  const next = changeFindings(db, fix.findingIds, ctx, (f) =>
    f.fixId === fixId && f.state.fixStatus === 'preparing'
      ? {
          state: { fixStatus: 'proposed' },
          events: [{ axis: 'fix', from: 'preparing', to: 'proposed', note: `Fix ${fixId} is ready for review.`, bySystem: true }],
        }
      : null,
  )
  return { ...next, fixes: db.fixes.map((x) => (x.id === fixId ? proposed : x)) }
}

/** One modified file per affected path: at each reported location, the reported lines kept and the remediation added above them as a comment. */
function placeholderDiff(findings: readonly Finding[]): DiffFile[] {
  const byPath = new Map<string, { finding: Finding; at: CodeLocation }[]>()
  for (const f of findings) {
    const at = f.locations[0]
    if (at) byPath.set(at.path, [...(byPath.get(at.path) ?? []), { finding: f, at }])
  }
  return [...byPath].map(([path, spots]) => {
    const comment = /\.(ya?ml|tf|py|sh|rb|toml)$/.test(path) ? '#' : '//'
    const hunks = spots
      .sort((a, b) => a.at.startLine - b.at.startLine)
      .map(({ finding: f, at }, i): DiffHunk => {
        const evidence = f.codeEvidence?.find((e) => e.path === path && e.startLine <= at.startLine)
        const kept = evidence ? evidence.code.split('\n').slice(at.startLine - evidence.startLine, at.endLine - evidence.startLine + 1) : []
        return {
          oldStart: at.startLine,
          newStart: at.startLine + i,
          lines: [
            { kind: 'add', text: `${comment} Vigilia Board: ${f.analysis?.remediation.summary ?? f.title}` },
            ...kept.map((text): DiffLine => ({ kind: 'context', text })),
          ],
        }
      })
    return { path, status: 'modified', additions: hunks.length, deletions: 0, hunks }
  })
}

function createPr(db: Db, fixId: string, prNumber: number, ctx: Ctx): Db {
  const fix = db.fixes.find((x) => x.id === fixId)
  if (!fix) throw new Error(`createPr: unknown fix ${fixId}`)
  if (fix.status !== 'proposed') throw new Error(`createPr: ${fixId} is ${fix.status}, not proposed`)
  const repo = repositoryById(fix.repositoryId)
  const pr = { number: prNumber, url: `https://git.acme.example/${repo?.fullName ?? fix.repositoryId}/pull/${prNumber}`, state: 'open' as const }
  const fixes = db.fixes.map((x) => (x.id === fixId ? { ...x, status: 'pr_open' as const, pr, updatedAt: ctx.at } : x))
  const next = changeFindings(db, fix.findingIds, ctx, (f) =>
    f.state.fixStatus === 'proposed'
      ? { state: { fixStatus: 'pr_open' }, events: [{ axis: 'fix', from: 'proposed', to: 'pr_open', note: `Pull request #${prNumber} opened.` }] }
      : null,
  )
  return { ...next, fixes }
}

// ── Scans ───────────────────────────────────────────────────────────────────

function newScan(db: Db, id: string, input: NewScanInput, ctx: Ctx): Scan {
  const repo = repositoryById(input.repositoryId)
  const engine = engines.find((e) => e.id === input.engine)
  if (!repo || !engine) throw new Error(`startScan: unknown repository ${input.repositoryId} or engine ${input.engine}`)
  return {
    id,
    name: input.name,
    repositoryId: repo.id,
    branch: repo.defaultBranch,
    commitSha: db.scans.find((s) => s.repositoryId === repo.id)?.commitSha ?? 'HEAD',
    method: input.method,
    scope: input.scope,
    engine: engine.id,
    engineVersion: engine.version ?? 'unknown',
    model: input.model,
    effort: input.effort,
    initiatedBy: { type: 'user', label: ctx.actor.name, userId: ctx.actor.id },
    status: 'preparing',
    queuedAt: ctx.at,
    startedAt: ctx.at,
    finishedAt: null,
    durationSec: null,
    findingsCount: null,
    candidatesCount: 0,
    analyzed: 0,
    analyzeTotal: 0,
    budgetUsd: input.budgetUsd,
    costUsd: null,
    costSource: engine.capabilities.costReporting === 'yes' ? 'engine_reported' : 'app_estimated',
    phases: SCAN_PHASES.map((phase) =>
      phase === 'queued'
        ? { phase, startedAt: ctx.at, finishedAt: ctx.at }
        : phase === 'preparing'
          ? { phase, startedAt: ctx.at, finishedAt: null }
          : { phase, startedAt: null, finishedAt: null },
    ),
    recentFiles: [],
    coverage: { reviewedFiles: 0, totalFiles: 0, unfinished: [], excluded: [] },
    denials: [],
    warnings: [],
    error: null,
    runs: [],
  }
}
