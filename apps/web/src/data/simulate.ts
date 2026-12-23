/**
 * Moves an active scan forward in time, so a running scan keeps going on
 * screen. Pure: the stored scan plus the seconds since it was stored give the
 * scan as it would be now. Only Preparing scans (started in this tab) and
 * Analyzing scans move; every other scan comes back unchanged.
 *
 * A scan advances as far as Finalizing and holds there, because finishing
 * would need findings the mock does not have. It also holds before a run
 * that would take its cost past its budget.
 */
import { formatUsd } from '../lib/format'
import { engineById } from './base'
import { SCAN_PHASES } from './display'
import type { Effort, EngineRun, Scan, ScanPhase } from './types'

export interface Clock {
  /** Seconds since the stored state was current. */
  t: number
  /** Epoch ms when it was (t = 0). */
  origin: number
}

export interface ScanContext {
  /** Files the scan reads, in reading order. The stored recent files come first, oldest first. */
  files: readonly string[]
  /** Files the scan reviews once its snapshot is taken. */
  totalFiles: number
}

/** Seconds in Preparing and in Discovering, per analysis run (two run at once), and per file read. */
const PACE = { prepare: 12, discover: 48, analyze: 40, read: 3 } as const
/** Candidates a new scan raises, by scope. */
const NEW_CANDIDATES = { full: 8, paths: 4 } as const
const RECENT_FILES = 6
/** USD per run at High effort, and how effort scales it. */
const RUN_USD: Record<EngineRun['stage'], number> = { discover: 0.42, analyze: 0.36, finalize: 0.12 }
const EFFORT_SCALE: Record<Effort, number> = { low: 0.4, medium: 0.7, high: 1, max: 1.6 }
const FINALIZE_SUBJECT = 'Deduplicate and match against known findings'

type ActivePhase = Extract<ScanPhase, 'preparing' | 'discovering' | 'analyzing' | 'finalizing'>
const STAGE_PHASE: Record<EngineRun['stage'], ActivePhase> = { discover: 'discovering', analyze: 'analyzing', finalize: 'finalizing' }

/** A run whose state changes after t = 0. Seconds from t = 0; a run already going starts below 0. */
interface Planned {
  run: EngineRun
  start: number
  end: number
}

/** How a scan goes on from its stored state. */
interface Plan {
  runs: Planned[]
  /** The phases still to come, and when each starts. */
  next: { phase: ActivePhase; at: number }[]
  /** When each candidate still to come is raised. */
  raisedAt: number[]
  /** When the scan starts reading files. */
  readFrom: number
  /** When discovery reviews the files of a new scan. */
  review: { from: number; to: number } | null
  /** The stored times are placeholders: the scan was queued and started at t = 0. */
  restamp: boolean
}

export function advance(scan: Scan, clock: Clock, ctx: ScanContext): Scan {
  const plan = scan.status === 'preparing' ? planNew(scan, ctx) : scan.status === 'analyzing' ? planAnalyzing(scan, clock.origin) : null
  if (!plan) return scan
  const reportsCost = scan.costSource === 'engine_reported'
  const stopAt = reportsCost ? budgetStop(scan, plan) : Infinity
  const t = Math.max(0, Math.min(clock.t, stopAt))
  const at = (sec: number) => iso(clock.origin, sec)
  const reached = (phase: ActivePhase) => plan.next.some((n) => n.phase === phase && n.at <= t)

  const status = plan.next.findLast((n) => n.at <= t)?.phase ?? scan.status
  const finished = plan.runs.filter((p) => p.end <= t)
  const planned = new Map(plan.runs.map((p) => [p.run.id, p]))
  const stored = new Set(scan.runs.map((r) => r.id))
  // A run the scan did not have yet is listed once its stage has begun.
  const added = plan.runs.filter((p) => !stored.has(p.run.id) && reached(STAGE_PHASE[p.run.stage]))
  const runs = [
    ...scan.runs.map((r) => {
      const p = planned.get(r.id)
      return p ? runAt(p, t, at, reportsCost) : r
    }),
    ...added.map((p) => runAt(p, t, at, reportsCost)),
  ]
  const spent = finished.reduce((n, p) => n + costOf(p.run), 0)
  const reading = t >= plan.readFrom && status !== 'preparing'

  return {
    ...scan,
    status,
    queuedAt: plan.restamp ? at(0) : scan.queuedAt,
    startedAt: plan.restamp ? at(0) : scan.startedAt,
    phases: scan.phases.map((span) => {
      const begins = plan.next.find((n) => n.phase === span.phase && n.at <= t)
      const ends = plan.next.find((n) => n.at <= t && SCAN_PHASES.indexOf(n.phase) === SCAN_PHASES.indexOf(span.phase) + 1)
      return {
        phase: span.phase,
        startedAt: begins ? at(begins.at) : plan.restamp && span.phase === 'queued' ? at(0) : span.startedAt,
        finishedAt: ends ? at(ends.at) : span.finishedAt,
      }
    }),
    candidatesCount: scan.candidatesCount + plan.raisedAt.filter((r) => r <= t).length,
    analyzeTotal: scan.analyzeTotal + (reached('analyzing') ? plan.raisedAt.length : 0),
    analyzed: scan.analyzed + finished.filter((p) => p.run.stage === 'analyze').length,
    costUsd: reportsCost && (scan.costUsd !== null || finished.length > 0) ? round2((scan.costUsd ?? 0) + spent) : scan.costUsd,
    recentFiles: reading ? recentAt(ctx.files, t - plan.readFrom) : scan.recentFiles,
    coverage: plan.review
      ? {
          ...scan.coverage,
          totalFiles: t >= plan.review.from ? ctx.totalFiles : 0,
          reviewedFiles: Math.round(ctx.totalFiles * clamp01((t - plan.review.from) / (plan.review.to - plan.review.from))),
        }
      : scan.coverage,
    warnings:
      clock.t > stopAt && scan.budgetUsd !== null
        ? [...scan.warnings, `The next run would pass the budget of ${formatUsd(scan.budgetUsd)}. Vigilia Board starts no further runs.`]
        : scan.warnings,
    runs,
  }
}

// ── Plans ───────────────────────────────────────────────────────────────────

/** A scan this tab just started: Preparing now, then discovery over up to three packets, then one run per candidate. */
function planNew(scan: Scan, ctx: ScanContext): Plan {
  const make = runMaker(scan)
  const from = PACE.prepare
  const to = from + PACE.discover
  const packets = packetsOf(scan, ctx.files)
  const discover = packets.map((subject, i) => ({ run: make(`d${i + 1}`, 'discover', subject), start: from + 3 * i, end: to - 6 * (packets.length - 1 - i) }))
  const n = NEW_CANDIDATES[scan.scope.kind]
  const analyze = schedule([to, to + 5], n).map((slot, i) => ({ run: make(`a${i + 1}`, 'analyze', `Candidate ${i + 1} of ${n}`), ...slot }))
  const finalizeAt = Math.max(to, ...analyze.map((a) => a.end))
  return {
    runs: [...discover, ...analyze, { run: make('f1', 'finalize', FINALIZE_SUBJECT), start: finalizeAt, end: Infinity }],
    next: [
      { phase: 'preparing', at: 0 },
      { phase: 'discovering', at: from },
      { phase: 'analyzing', at: to },
      { phase: 'finalizing', at: finalizeAt },
    ],
    raisedAt: Array.from({ length: n }, (_, k) => from + (PACE.discover * (k + 1)) / (n + 1)),
    readFrom: from,
    review: { from, to },
    restamp: true,
  }
}

/** A scan part-way through analysis: the runs going on finish, the queued ones take their slots, then Finalizing. */
function planAnalyzing(scan: Scan, origin: number): Plan {
  const analysis = scan.runs.filter((r) => r.stage === 'analyze')
  const goingOn = analysis
    .filter((r) => r.status === 'running')
    .map((run, j) => ({ run, start: run.startedAt ? (Date.parse(run.startedAt) - origin) / 1000 : 0, end: (PACE.analyze * (j + 1)) / 2 }))
  const queued = analysis.filter((r) => r.status === 'queued')
  const free = [...goingOn.map((g) => g.end), 0, 0].slice(0, Math.max(2, goingOn.length))
  const later = schedule(free, queued.length).map((slot, i) => ({ run: queued[i]!, ...slot }))
  const finalizeAt = Math.max(0, ...goingOn.map((g) => g.end), ...later.map((l) => l.end))
  const finalize = scan.runs.some((r) => r.stage === 'finalize')
    ? []
    : [{ run: runMaker(scan)('f1', 'finalize', FINALIZE_SUBJECT), start: finalizeAt, end: Infinity }]
  return {
    runs: [...goingOn, ...later, ...finalize],
    next: [{ phase: 'finalizing', at: finalizeAt }],
    raisedAt: [],
    readFrom: 0,
    review: null,
    restamp: false,
  }
}

/** Fills two (or more) slots in turn: each run takes the slot that frees first. */
function schedule(free: readonly number[], count: number): { start: number; end: number }[] {
  const slots = [...free]
  return Array.from({ length: count }, (_, i) => {
    const k = slots.indexOf(Math.min(...slots))
    const start = slots[k]!
    const end = start + PACE.analyze + (i % 3) * 5
    slots[k] = end
    return { start, end }
  })
}

/** Seconds at which the scan holds: just before the first run that would pass the budget. */
function budgetStop(scan: Scan, plan: Plan): number {
  if (scan.budgetUsd === null) return Infinity
  let spent = scan.costUsd ?? 0
  for (const p of [...plan.runs].sort((a, b) => a.end - b.end)) {
    spent += costOf(p.run)
    if (spent > scan.budgetUsd) return p.end - 1
  }
  return Infinity
}

// ── Runs ────────────────────────────────────────────────────────────────────

const runMaker =
  (scan: Scan) =>
  (suffix: string, stage: EngineRun['stage'], subject: string): EngineRun => ({
    id: `${scan.id.replace('scn', 'run')}_${suffix}`,
    scanId: scan.id,
    stage,
    subject,
    engine: scan.engine,
    engineVersion: scan.engineVersion,
    model: scan.model,
    effort: stage === 'finalize' ? 'low' : scan.effort,
    status: 'queued',
    startedAt: null,
    durationSec: null,
    costUsd: null,
    outputVia: null,
  })

const costOf = (run: EngineRun): number => round2(RUN_USD[run.stage] * EFFORT_SCALE[run.effort])

function runAt(p: Planned, t: number, at: (sec: number) => string, reportsCost: boolean): EngineRun {
  if (p.end <= t) {
    const structured = engineById(p.run.engine)?.capabilities.structuredOutput === 'yes'
    return {
      ...p.run,
      status: 'succeeded',
      startedAt: at(p.start),
      durationSec: Math.round(p.end - p.start),
      costUsd: reportsCost ? costOf(p.run) : null,
      outputVia: structured ? 'structured_output' : 'json_block',
    }
  }
  if (p.start <= t) return { ...p.run, status: 'running', startedAt: at(p.start), durationSec: null, costUsd: null, outputVia: null }
  return { ...p.run, status: 'queued', startedAt: null, durationSec: null, costUsd: null, outputVia: null }
}

/** Discovery packets: the scope's paths, or the folders of the files, in up to three groups. */
function packetsOf(scan: Scan, files: readonly string[]): string[] {
  const parts = scan.scope.kind === 'paths' ? scan.scope.paths : [...new Set(files.map(folderOf))]
  const groups: string[][] = [[], [], []]
  parts.forEach((part, i) => groups[i % 3]!.push(part))
  const packets = groups.filter((g) => g.length > 0).map((g) => g.slice(0, 3).join(', ') + (g.length > 3 ? ` +${g.length - 3}` : ''))
  return packets.length > 0 ? packets : ['Repository root']
}

/** "src/routes/refunds.ts" → "src/routes"; "config/production.ts" → "config"; a root file stays as it is. */
const folderOf = (path: string): string => path.split('/').slice(0, -1).slice(0, 2).join('/') || path

/** The last few files read, newest first, `sec` seconds into reading. */
function recentAt(files: readonly string[], sec: number): string[] {
  const n = Math.min(RECENT_FILES, files.length)
  const step = Math.floor(sec / PACE.read)
  return Array.from({ length: n }, (_, i) => files[(step + n - 1 - i) % files.length]!)
}

const iso = (origin: number, sec: number): string => new Date(origin + Math.round(sec) * 1000).toISOString().replace('.000Z', 'Z')
const round2 = (n: number): number => Math.round(n * 100) / 100
const clamp01 = (n: number): number => Math.min(1, Math.max(0, n))
