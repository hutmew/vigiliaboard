import { SCAN_PHASES } from './display'
import type { Effort, EngineId, EngineRun, Scan, ScanMethod, ScanPhase, ScanPhaseSpan, ScanStatus } from './types'

const VERSION: Record<EngineId, string> = {
  'claude-code': 'demo-1',
  antigravity: 'demo-2',
  'agent-engine': '0.0.0',
}

interface ScanSeed {
  id: string
  name: string
  repo: string
  branch?: string
  commit: string
  method: ScanMethod
  paths?: string[]
  engine: EngineId
  model: string
  effort: Effort
  by: Scan['initiatedBy']
  status: ScanStatus
  /** Where a failed, cancelled or budget-stopped scan stopped. */
  stoppedIn?: ScanPhase
  queuedAt: string
  startedAt?: string | null
  durationSec?: number | null
  findings?: number | null
  candidates?: number
  analyzed?: number
  analyzeTotal?: number
  budget?: number | null
  cost?: number | null
  files?: [reviewed: number, total: number]
  extra?: Partial<Scan>
}

function addSeconds(iso: string, sec: number): string {
  return new Date(new Date(iso).getTime() + Math.round(sec) * 1000).toISOString().replace('.000Z', 'Z')
}

const secondsBetween = (from: string, to: string): number => (new Date(to).getTime() - new Date(from).getTime()) / 1000

const TERMINAL: readonly ScanStatus[] = ['completed', 'failed', 'cancelled', 'budget_exhausted']

/** The phase the scan is in, or stopped in. */
function phaseOf(s: ScanSeed): ScanPhase {
  switch (s.status) {
    case 'completed':
      return 'done'
    case 'failed':
    case 'cancelled':
    case 'budget_exhausted':
      if (!s.stoppedIn) throw new Error(`${s.id}: a scan that ended as ${s.status} needs stoppedIn`)
      return s.stoppedIn
    default:
      return s.status
  }
}

type PhaseStarts = Record<ScanPhase, string | null>

/** When each phase starts. Fixed offsets while running; scaled to the duration once the scan has ended. */
function phaseStarts(queuedAt: string, startedAt: string | null, durationSec: number | null): PhaseStarts {
  if (!startedAt) return { queued: queuedAt, preparing: null, discovering: null, analyzing: null, finalizing: null, done: null }
  const d = durationSec
  const at = (sec: number) => addSeconds(startedAt, sec)
  return {
    queued: queuedAt,
    preparing: startedAt,
    discovering: at(d === null ? 20 : Math.min(20, d * 0.05)),
    analyzing: at(d === null ? 300 : Math.min(300, d * 0.4)),
    finalizing: at(d === null ? 1200 : d - Math.min(40, d * 0.1)),
    done: d === null ? null : at(d),
  }
}

function buildPhases(starts: PhaseStarts, current: ScanPhase, finishedAt: string | null): ScanPhaseSpan[] {
  const reached = SCAN_PHASES.indexOf(current)
  return SCAN_PHASES.map((phase, i) => {
    if (i > reached) return { phase, startedAt: null, finishedAt: null }
    const next = SCAN_PHASES[i + 1]
    return { phase, startedAt: starts[phase], finishedAt: i < reached && next ? starts[next] : finishedAt }
  })
}

const PACKETS = ['src/api, src/routes', 'src/services, src/db', 'config, scripts, .github']

/**
 * Engine runs that agree with the scan's phase and progress: discovery over
 * three packets, one analysis run per candidate (two at a time), one finalize
 * run. Runs after the point where a scan stopped are not listed. The scan's
 * cost is split over the runs that finished.
 */
function buildRuns(s: ScanSeed, phase: ScanPhase, starts: PhaseStarts): EngineRun[] {
  const structured = s.engine === 'claude-code'
  const terminal = TERMINAL.includes(s.status)
  const reached = (p: ScanPhase) => SCAN_PHASES.indexOf(phase) >= SCAN_PHASES.indexOf(p)
  const stopReason =
    s.status === 'failed' ? 'Engine exited: authentication expired' : s.status === 'budget_exhausted' ? 'Stopped: scan budget reached' : 'Scan cancelled'
  const runs: (EngineRun & { weight: number })[] = []
  const add = (suffix: string, run: Pick<EngineRun, 'stage' | 'subject' | 'status' | 'startedAt' | 'durationSec' | 'terminalReason'>, weight: number) =>
    runs.push({
      id: `${s.id.replace('scn', 'run')}_${suffix}`,
      scanId: s.id,
      engine: s.engine,
      engineVersion: VERSION[s.engine],
      model: s.model,
      effort: run.stage === 'finalize' ? 'low' : s.effort,
      costUsd: null,
      outputVia: run.status === 'succeeded' ? (structured ? 'structured_output' : 'json_block') : null,
      ...run,
      weight,
    })

  const discovering = starts.discovering
  if (reached('discovering') && discovering) {
    const span = starts.analyzing && phase !== 'discovering' ? secondsBetween(discovering, starts.analyzing) : 120
    PACKETS.forEach((subject, i) => {
      const startedAt = addSeconds(discovering, i * 4)
      if (phase !== 'discovering') {
        add(`d${i + 1}`, { stage: 'discover', subject, status: 'succeeded', startedAt, durationSec: Math.round(span * (0.6 + 0.1 * i)) }, 1.6)
      } else if (!terminal) {
        const running = i === PACKETS.length - 1
        add(`d${i + 1}`, { stage: 'discover', subject, status: running ? 'running' : 'succeeded', startedAt, durationSec: running ? null : 96 + i * 31 }, 1.6)
      } else if (i === 0) {
        add('d1', { stage: 'discover', subject, status: 'succeeded', startedAt, durationSec: 96 }, 1.6)
      } else if (i === 1) {
        add('d2', { stage: 'discover', subject, status: 'cancelled', startedAt, durationSec: 120, terminalReason: stopReason }, 0.8)
      }
    })
  }

  if (reached('analyzing') && starts.analyzing) {
    const total = s.analyzeTotal ?? s.candidates ?? 0
    const analyzed = phase === 'analyzing' ? (s.analyzed ?? 0) : total
    const stopped = terminal && phase === 'analyzing'
    // Analysis runs until finalizing starts, or until the scan stopped; a running scan has no end yet.
    const windowEnd = stopped ? starts.done : phase === 'analyzing' ? null : starts.finalizing
    const slots = Math.max(1, Math.ceil((stopped ? analyzed + 1 : total) / 2))
    const step = windowEnd ? Math.max(20, secondsBetween(starts.analyzing, windowEnd) / slots) : 70
    for (let i = 0; i < total; i++) {
      const startedAt = addSeconds(starts.analyzing, Math.floor(i / 2) * step)
      const subject = `Candidate ${i + 1} of ${total}`
      const durationSec = Math.round(step * (0.75 + ((i * 37) % 20) / 100))
      const weight = 1 + ((i * 13) % 6) / 10
      if (i < analyzed) {
        add(`a${i + 1}`, { stage: 'analyze', subject, status: 'succeeded', startedAt, durationSec }, weight)
      } else if (!terminal) {
        const running = i < analyzed + 2
        add(`a${i + 1}`, { stage: 'analyze', subject, status: running ? 'running' : 'queued', startedAt: running ? startedAt : null, durationSec: null }, 0)
      } else if (i === analyzed) {
        const status = s.status === 'failed' ? 'failed' : 'cancelled'
        add(`a${i + 1}`, { stage: 'analyze', subject, status, startedAt, durationSec: Math.round(step / 2), terminalReason: stopReason }, weight / 2)
      }
    }
  }

  if (reached('finalizing') && starts.finalizing) {
    const running = phase === 'finalizing'
    add(
      'f1',
      {
        stage: 'finalize',
        subject: 'Deduplicate and match against known findings',
        status: running ? 'running' : 'succeeded',
        startedAt: starts.finalizing,
        durationSec: running || !starts.done ? null : Math.round(secondsBetween(starts.finalizing, starts.done)),
      },
      running ? 0 : 0.4,
    )
  }

  const totalWeight = runs.reduce((n, r) => n + r.weight, 0)
  const cost = s.cost ?? null
  let left = cost ?? 0
  const lastPaid = runs.findLastIndex((r) => r.weight > 0)
  return runs.map(({ weight, ...run }, i) => {
    if (cost === null || weight === 0) return run
    const share = i === lastPaid ? Number(left.toFixed(2)) : Number(((cost * weight) / totalWeight).toFixed(2))
    left -= share
    return { ...run, costUsd: share }
  })
}

function scan(s: ScanSeed): Scan {
  const startedAt = s.startedAt === undefined ? addSeconds(s.queuedAt, 6) : s.startedAt
  const terminal = TERMINAL.includes(s.status)
  const durationSec = s.durationSec ?? null
  const finishedAt = terminal && startedAt && durationSec != null ? addSeconds(startedAt, durationSec) : null
  const [reviewed, total] = s.files ?? [0, 0]
  const phase = phaseOf(s)
  const starts = phaseStarts(s.queuedAt, startedAt, terminal ? durationSec : null)
  return {
    id: s.id,
    name: s.name,
    repositoryId: s.repo,
    branch: s.branch ?? 'main',
    commitSha: s.commit,
    method: s.method,
    scope: s.paths ? { kind: 'paths', paths: s.paths } : { kind: 'full' },
    engine: s.engine,
    engineVersion: VERSION[s.engine],
    model: s.model,
    effort: s.effort,
    initiatedBy: s.by,
    status: s.status,
    queuedAt: s.queuedAt,
    startedAt,
    finishedAt,
    durationSec,
    findingsCount: s.findings === undefined ? null : s.findings,
    candidatesCount: s.candidates ?? 0,
    analyzed: s.analyzed ?? (terminal ? (s.candidates ?? 0) : 0),
    analyzeTotal: s.analyzeTotal ?? s.candidates ?? 0,
    budgetUsd: s.budget ?? null,
    costUsd: s.cost === undefined ? null : s.cost,
    costSource: s.engine === 'claude-code' ? 'engine_reported' : s.cost == null ? 'none' : 'app_estimated',
    phases: buildPhases(starts, phase, finishedAt),
    recentFiles: [],
    coverage: { reviewedFiles: reviewed, totalFiles: total, unfinished: [], excluded: [] },
    denials: [],
    warnings: [],
    error: null,
    runs: buildRuns(s, phase, starts),
    ...s.extra,
  }
}

const mika = { type: 'user', label: 'Mika Arai' } as const
const jonas = { type: 'user', label: 'Jonas Reuter' } as const
const priya = { type: 'user', label: 'Priya Venkat' } as const
const tomas = { type: 'user', label: 'Tomás Ibarra' } as const
const schedule = (label: string) => ({ type: 'schedule', label }) as const
const commit = (sha: string) => ({ type: 'commit', label: `Push ${sha}` }) as const

const lockfiles = [
  { path: 'bun.lock', reason: 'Excluded by rule: lockfiles' },
  { path: 'dist/**', reason: 'Excluded by rule: build output' },
]

/** From Nov 25 on, every scan spelled out. */
const recent: Scan[] = [
  scan({
    id: 'scn_1201', name: 'Full scan before 4.12 release', repo: 'payments-api', commit: '9f3c2ab', method: 'repository',
    engine: 'claude-code', model: 'demo-pro', effort: 'high', by: mika, status: 'analyzing',
    queuedAt: '2026-12-02T10:30:50Z', durationSec: null, candidates: 19, analyzed: 7, analyzeTotal: 19,
    budget: 25, cost: 6.84, files: [412, 468],
    extra: {
      recentFiles: [
        'src/routes/refunds.ts',
        'src/services/ledger/export.ts',
        'src/middleware/authenticate.ts',
        'src/services/webhooks/dispatcher.ts',
        'src/db/queries/charges.ts',
        'config/production.ts',
      ],
      coverage: {
        reviewedFiles: 412, totalFiles: 468,
        unfinished: [{ path: 'src/vendor/iso8583/**', reason: 'Not reached yet' }],
        excluded: lockfiles,
      },
      denials: [
        { at: '2026-12-02T10:36:12Z', tool: 'WebFetch', target: 'https://metadata.acme.example/status', reason: 'Network access is not allowed during scans' },
        { at: '2026-12-02T10:38:47Z', tool: 'Write', target: 'src/routes/refunds.ts', reason: 'Scan workspace is read-only' },
      ],
      warnings: ['Known findings were passed to discovery (18 anchors).'],
    },
  }),
  scan({
    id: 'scn_1198', name: 'Terraform modules review', repo: 'infra', commit: '4be07d1', method: 'repository',
    paths: ['terraform/modules/**'], engine: 'antigravity', model: 'demo-plus', effort: 'high', by: tomas,
    status: 'queued', queuedAt: '2026-12-02T10:40:10Z', startedAt: null, candidates: 0, budget: 10,
  }),
  scan({
    id: 'scn_1200', name: 'Push to main', repo: 'web-console', commit: 'c81e5f0', method: 'continuous',
    paths: ['src/features/projects/**', 'src/lib/markdown.ts', 'src/features/auth/useReturnTo.ts'], engine: 'antigravity', model: 'demo-plus', effort: 'high',
    by: commit('c81e5f0'), status: 'completed', queuedAt: '2026-12-02T09:43:30Z', durationSec: 846,
    findings: 3, candidates: 5, cost: null, files: [38, 38],
    extra: { warnings: ['Cost is not reported by this engine. Estimate pending.'] },
  }),
  scan({
    id: 'scn_1199', name: 'Nightly scan', repo: 'payments-api', commit: '71d0e44', method: 'scheduled',
    engine: 'claude-code', model: 'demo-pro', effort: 'medium', by: schedule('Daily at 02:00'), status: 'completed',
    queuedAt: '2026-12-02T02:00:00Z', durationSec: 1934, findings: 7, candidates: 11, budget: 15, cost: 9.42, files: [466, 466],
    extra: {
      coverage: { reviewedFiles: 466, totalFiles: 466, unfinished: [], excluded: lockfiles },
      denials: [
        { at: '2026-12-02T02:14:31Z', tool: 'Bash', target: 'npm test -- refunds', reason: 'Running repository code is not allowed during scans' },
      ],
    },
  }),
  scan({
    id: 'scn_1197', name: 'Deep scan: auth and session', repo: 'web-console', commit: 'a02b9d7', method: 'repository',
    engine: 'claude-code', model: 'demo-pro', effort: 'max', by: mika, status: 'budget_exhausted', stoppedIn: 'analyzing',
    queuedAt: '2026-12-01T15:12:00Z', durationSec: 2410, findings: 2, candidates: 14, analyzed: 9, analyzeTotal: 14,
    budget: 20, cost: 20.03, files: [301, 522],
    extra: {
      error: 'Budget of $20.00 reached during analysis. 5 candidates were not analysed.',
      coverage: {
        reviewedFiles: 301, totalFiles: 522,
        unfinished: [
          { path: 'src/features/preferences/**', reason: 'Budget reached before analysis finished' },
          { path: 'src/features/billing/**', reason: 'Budget reached before discovery finished' },
          { path: 'src/legacy/**', reason: 'Budget reached before discovery finished' },
        ],
        excluded: lockfiles,
      },
      denials: [
        { at: '2026-12-01T15:31:05Z', tool: 'WebFetch', target: 'https://auth.web-console.example/.well-known/openid-configuration', reason: 'Network access is not allowed during scans' },
        { at: '2026-12-01T15:44:19Z', tool: 'Read', target: '../shared-secrets/session.env', reason: 'Outside the scan snapshot' },
      ],
    },
  }),
  scan({
    id: 'scn_1196', name: 'Push to main', repo: 'payments-api', commit: '71d0e44', method: 'continuous',
    paths: ['src/routes/refunds.ts', 'src/services/refunds/**'], engine: 'antigravity', model: 'demo-plus', effort: 'high',
    by: commit('71d0e44'), status: 'completed', queuedAt: '2026-12-01T11:20:00Z', durationSec: 512,
    findings: 2, candidates: 3, cost: 1.9, files: [14, 14],
  }),
  scan({
    id: 'scn_1195', name: 'Gateway handlers', repo: 'mobile-gateway', branch: 'develop', commit: 'e5519aa', method: 'repository',
    paths: ['internal/handlers/**'], engine: 'antigravity', model: 'demo-fast', effort: 'low', by: jonas, status: 'failed',
    stoppedIn: 'analyzing', queuedAt: '2026-12-01T09:02:00Z', durationSec: 188, findings: 0, candidates: 4, analyzed: 1, analyzeTotal: 4,
    cost: null, files: [22, 57],
    extra: {
      error: 'Engine exited with code 1: authentication expired while analysing candidate 2 of 4.',
      coverage: {
        reviewedFiles: 22, totalFiles: 57,
        unfinished: [{ path: 'internal/handlers/**', reason: 'Scan failed before analysis finished' }],
        excluded: [],
      },
    },
  }),
  scan({
    id: 'scn_1194', name: 'Nightly scan', repo: 'payments-api', commit: '5c9a310', method: 'scheduled',
    engine: 'claude-code', model: 'demo-pro', effort: 'medium', by: schedule('Daily at 02:00'), status: 'completed',
    queuedAt: '2026-12-01T02:00:00Z', durationSec: 1811, findings: 6, candidates: 9, budget: 15, cost: 8.77, files: [465, 465],
  }),
  scan({
    id: 'scn_1193', name: 'Weekly scan', repo: 'infra', commit: '4be07d1', method: 'scheduled',
    engine: 'claude-code', model: 'demo-core', effort: 'high', by: schedule('Weekly on Monday'), status: 'completed',
    queuedAt: '2026-11-30T03:00:00Z', durationSec: 742, findings: 4, candidates: 6, cost: 3.31, files: [143, 143],
  }),
  scan({
    id: 'scn_1192', name: 'Weekly scan', repo: 'web-console', commit: '8d44c1e', method: 'scheduled',
    engine: 'claude-code', model: 'demo-pro', effort: 'medium', by: schedule('Weekly on Monday'), status: 'completed',
    queuedAt: '2026-11-30T06:00:00Z', durationSec: 2105, findings: 5, candidates: 8, budget: 15, cost: 11.06, files: [522, 522],
  }),
  scan({
    id: 'scn_1191', name: 'First scan', repo: 'mobile-gateway', branch: 'develop', commit: 'e5519aa', method: 'repository',
    engine: 'claude-code', model: 'demo-pro', effort: 'high', by: jonas, status: 'completed',
    queuedAt: '2026-11-29T13:40:00Z', durationSec: 1502, findings: 4, candidates: 7, cost: 7.25, files: [211, 211],
  }),
  scan({
    id: 'scn_1190', name: 'Full scan', repo: 'web-console', commit: '8d44c1e', method: 'repository',
    engine: 'claude-code', model: 'demo-core', effort: 'high', by: mika, status: 'cancelled', stoppedIn: 'discovering',
    queuedAt: '2026-11-28T16:30:00Z', durationSec: 264, findings: 0, candidates: 3, analyzed: 0, analyzeTotal: 3, cost: 0.92, files: [96, 522],
    extra: {
      error: 'Cancelled by Mika Arai during discovery.',
      coverage: {
        reviewedFiles: 96, totalFiles: 522,
        unfinished: [{ path: 'src/**', reason: 'Scan was cancelled' }],
        excluded: lockfiles,
      },
    },
  }),
  scan({
    id: 'scn_1189', name: 'CI and deploy pipelines', repo: 'infra', commit: '20fa6c3', method: 'repository',
    paths: ['.github/workflows/**', 'deploy/**', 'terraform/bootstrap/state.tf'], engine: 'antigravity', model: 'demo-plus', effort: 'high', by: tomas,
    status: 'completed', queuedAt: '2026-11-27T10:15:00Z', durationSec: 655, findings: 3, candidates: 4, cost: 2.4, files: [31, 31],
  }),
  scan({
    id: 'scn_1188', name: 'First full scan', repo: 'payments-api', commit: '3a77f02', method: 'repository',
    engine: 'claude-code', model: 'demo-pro', effort: 'high', by: mika, status: 'completed',
    queuedAt: '2026-11-25T14:00:00Z', durationSec: 2890, findings: 7, candidates: 13, budget: 30, cost: 14.18, files: [461, 461],
  }),
  scan({
    id: 'scn_1183', name: 'Full scan', repo: 'web-console', commit: '1b6e9f3', method: 'repository',
    engine: 'antigravity', model: 'demo-plus', effort: 'high', by: mika, status: 'completed',
    queuedAt: '2026-11-20T09:30:00Z', durationSec: 1320, findings: 4, candidates: 9, cost: 4.6, files: [518, 518],
  }),
]

// ── Nov 3 to Nov 24 ─────────────────────────────────────────────────────────
// The scans before the first full scans, back to the first of Usage's 30 days:
// pushes to main on the two repositories with continuous monitoring, and three
// scans people ran by hand. All of them looked at paths no finding points at
// and reported nothing. The scheduled scans start later (Nov 30 and Dec 1).

/** FNV-1a, for the small spread in time, cost and size and for commit SHAs. */
function hash(key: string): number {
  let h = 2166136261
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619) >>> 0
  return h
}

const jitter = (key: string): number => (hash(key) % 1000) / 1000

type PushRepo = 'payments-api' | 'web-console'

/** What a push touched, one set per push. None holds a finding's location. */
const PUSH_PATHS: Record<PushRepo, string[][]> = {
  'payments-api': [
    ['src/services/payouts/schedule.ts'],
    ['src/routes/customers.ts', 'src/services/customers/**'],
    ['src/services/notifications/**'],
    ['src/lib/currency.ts'],
    ['src/db/migrations/**'],
    ['src/services/fx/rates.ts', 'src/routes/fx.ts'],
  ],
  'web-console': [
    ['src/features/dashboard/**'],
    ['src/components/DataTable.tsx'],
    ['src/features/onboarding/**'],
    ['src/i18n/**'],
    ['src/features/billing/Invoices.tsx', 'src/features/billing/api.ts'],
  ],
}

/** [scan number, repository, queued at], oldest first. */
const PUSHES: readonly [number, PushRepo, string][] = [
  [1164, 'payments-api', '2026-11-03T15:12:00Z'],
  [1165, 'web-console', '2026-11-03T16:40:00Z'],
  [1166, 'payments-api', '2026-11-04T10:05:00Z'],
  [1167, 'payments-api', '2026-11-05T13:30:00Z'],
  [1168, 'web-console', '2026-11-05T17:05:00Z'],
  [1170, 'payments-api', '2026-11-06T14:45:00Z'],
  [1171, 'web-console', '2026-11-09T11:10:00Z'],
  [1172, 'payments-api', '2026-11-10T09:55:00Z'],
  [1173, 'web-console', '2026-11-10T15:30:00Z'],
  [1174, 'payments-api', '2026-11-11T16:20:00Z'],
  [1176, 'payments-api', '2026-11-12T14:10:00Z'],
  [1177, 'web-console', '2026-11-13T12:25:00Z'],
  [1178, 'payments-api', '2026-11-16T10:40:00Z'],
  [1180, 'payments-api', '2026-11-18T15:05:00Z'],
  [1181, 'web-console', '2026-11-18T16:50:00Z'],
  [1182, 'payments-api', '2026-11-19T11:35:00Z'],
  [1184, 'payments-api', '2026-11-20T14:20:00Z'],
  [1185, 'web-console', '2026-11-23T10:15:00Z'],
  [1186, 'payments-api', '2026-11-23T15:40:00Z'],
  [1187, 'payments-api', '2026-11-24T13:05:00Z'],
]

function push([n, repo, queuedAt]: (typeof PUSHES)[number]): Scan {
  const id = `scn_${n}`
  const sets = PUSH_PATHS[repo]
  const paths = sets[hash(id) % sets.length]!
  const sha = hash(`${id}:sha`).toString(16).padStart(8, '0').slice(0, 7)
  const files = paths.reduce((sum, p) => sum + (p.endsWith('/**') ? 6 + Math.round(10 * jitter(`${id}:${p}`)) : 1), 0)
  return scan({
    id, name: 'Push to main', repo, commit: sha, method: 'continuous', paths,
    engine: 'antigravity', model: 'demo-plus', effort: 'high', by: commit(sha), status: 'completed',
    queuedAt, durationSec: 300 + Math.round(400 * jitter(`${id}:time`)), findings: 0,
    candidates: Math.floor(3 * jitter(`${id}:candidates`)), cost: Math.round(120 + 80 * jitter(`${id}:cost`)) / 100, files: [files, files],
  })
}

const history: Scan[] = [
  ...PUSHES.map(push),
  scan({
    id: 'scn_1169', name: 'Kubernetes manifests', repo: 'infra', commit: '0c4d9e2', method: 'repository',
    paths: ['kubernetes/**'], engine: 'claude-code', model: 'demo-core', effort: 'high', by: tomas, status: 'completed',
    queuedAt: '2026-11-06T09:20:00Z', durationSec: 905, findings: 0, candidates: 2, cost: 4.86, files: [64, 64],
  }),
  scan({
    id: 'scn_1175', name: 'Billing and teams review', repo: 'web-console', commit: '5e01b7a', method: 'repository',
    paths: ['src/features/billing/**', 'src/features/teams/**'], engine: 'claude-code', model: 'demo-pro', effort: 'high', by: priya,
    status: 'completed', queuedAt: '2026-11-12T10:00:00Z', durationSec: 1460, findings: 0, candidates: 4, cost: 8.95, files: [118, 118],
  }),
  scan({
    id: 'scn_1179', name: 'Payouts service', repo: 'payments-api', commit: 'b37a2f9', method: 'repository',
    paths: ['src/services/payouts/**'], engine: 'antigravity', model: 'demo-plus', effort: 'high', by: jonas, status: 'completed',
    queuedAt: '2026-11-17T09:30:00Z', durationSec: 780, findings: 0, candidates: 3, cost: 3.9, files: [41, 41],
  }),
]

const scanNumber = (s: Scan): number => Number(s.id.slice('scn_'.length))

/** Newest first, by scan number. */
export const scans: Scan[] = [...recent, ...history].sort((a, b) => scanNumber(b) - scanNumber(a))

export const scanById = (id: string): Scan | undefined => scans.find((s) => s.id === id)
