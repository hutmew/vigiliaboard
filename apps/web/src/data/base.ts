import type { Engine, Repository, User } from './types'

/** "Today" for all relative dates in the mock. */
export const TODAY = '2026-12-02'
export const NOW = '2026-12-02T10:42:00Z'

export const users: User[] = [
  { id: 'u_mika', name: 'Mika Arai', initials: 'MA' },
  { id: 'u_jonas', name: 'Jonas Reuter', initials: 'JR' },
  { id: 'u_priya', name: 'Priya Venkat', initials: 'PV' },
  { id: 'u_tomas', name: 'Tomás Ibarra', initials: 'TI' },
  { id: 'u_lena', name: 'Lena Oduya', initials: 'LO' },
]

/** The signed-in user; state changes made in the UI are attributed to them. */
export const currentUser: User = users[0]!

export const repositories: Repository[] = [
  {
    id: 'payments-api',
    fullName: 'acme/payments-api',
    org: 'acme',
    name: 'payments-api',
    defaultBranch: 'main',
    language: 'TypeScript',
    ownerId: 'u_jonas',
    sourceKind: 'git_url',
    prReviews: 'enabled',
    schedule: 'Daily at 02:00',
    lastScannedAt: '2026-12-02T10:31:00Z',
    lastScanId: 'scn_1201',
  },
  {
    id: 'web-console',
    fullName: 'acme/web-console',
    org: 'acme',
    name: 'web-console',
    defaultBranch: 'main',
    language: 'TypeScript',
    ownerId: 'u_priya',
    sourceKind: 'git_url',
    prReviews: 'enabled',
    schedule: 'Weekly on Monday',
    lastScannedAt: '2026-12-02T09:58:00Z',
    lastScanId: 'scn_1200',
  },
  {
    id: 'infra',
    fullName: 'acme/infra',
    org: 'acme',
    name: 'infra',
    defaultBranch: 'main',
    language: 'HCL · YAML',
    ownerId: 'u_tomas',
    sourceKind: 'git_url',
    prReviews: 'disabled',
    schedule: 'Weekly on Monday',
    lastScannedAt: '2026-11-30T03:12:00Z',
    lastScanId: 'scn_1193',
  },
  {
    id: 'mobile-gateway',
    fullName: 'acme/mobile-gateway',
    org: 'acme',
    name: 'mobile-gateway',
    defaultBranch: 'develop',
    language: 'Go',
    ownerId: null,
    sourceKind: 'local_path',
    prReviews: 'disabled',
    schedule: null,
    lastScannedAt: '2026-11-29T14:05:00Z',
    lastScanId: 'scn_1191',
  },
]

export const builtInEnginesSupported = false

export const engines: Engine[] = [
  {
    id: 'claude-code',
    name: 'Claude Code',
    version: 'demo-1',
    installed: true,
    binaryPath: '/usr/local/bin/claude',
    auth: {
      state: 'authenticated',
      strategy: 'Subscription login',
      account: 'mika@acme.example',
      expiresAt: '2027-01-14T00:00:00Z',
      checkedAt: '2026-12-02T10:40:00Z',
    },
    models: [
      { id: 'demo-pro', label: 'Demo Pro', efforts: ['low', 'medium', 'high', 'max'], isDefault: true },
      { id: 'demo-core', label: 'Demo Core', efforts: ['low', 'medium', 'high'] },
      { id: 'demo-lite', label: 'Demo Lite', efforts: ['low', 'medium'] },
    ],
    capabilities: { structuredOutput: 'yes', costReporting: 'yes', budgetLimit: 'yes' },
    capabilityNotes: {
      structuredOutput: 'JSON schema enforced by the engine',
      costReporting: 'Reported per run',
      budgetLimit: 'Enforced by the engine per run',
    },
  },
  {
    id: 'antigravity',
    name: 'Antigravity',
    version: 'demo-2',
    installed: true,
    binaryPath: '/opt/homebrew/bin/agy',
    auth: {
      state: 'expiring',
      strategy: 'Subscription login',
      account: 'mika@acme.example',
      expiresAt: '2026-12-05T00:00:00Z',
      checkedAt: '2026-12-02T10:40:00Z',
    },
    models: [
      { id: 'demo-plus', label: 'Demo Plus', efforts: ['low', 'high'], isDefault: true },
      { id: 'demo-fast', label: 'Demo Fast', efforts: ['low'] },
    ],
    capabilities: { structuredOutput: 'partial', costReporting: 'no', budgetLimit: 'partial' },
    capabilityNotes: {
      structuredOutput: 'JSON block parsed and validated by Vigilia Board',
      costReporting: 'Not reported; Vigilia Board estimates from token counts',
      budgetLimit: 'Vigilia Board stops the scan between runs',
    },
  },
  {
    id: 'agent-engine',
    name: 'Agent Engine',
    version: null,
    installed: false,
    binaryPath: null,
    auth: { state: 'not_configured', strategy: 'API key', account: null, expiresAt: null, checkedAt: null },
    models: [],
    capabilities: { structuredOutput: 'yes', costReporting: 'yes', budgetLimit: 'yes' },
    capabilityNotes: {},
    note: 'Embedded engine. Not installed on this machine.',
  },
]

export const engineById = (id: string): Engine | undefined => engines.find((e) => e.id === id)
export const repositoryById = (id: string): Repository | undefined => repositories.find((r) => r.id === id)
export const userById = (id: string | null | undefined): User | undefined =>
  id ? users.find((u) => u.id === id) : undefined

export function modelLabel(engineId: string, modelId: string): string {
  return engineById(engineId)?.models.find((m) => m.id === modelId)?.label ?? modelId
}

export function engineModelLabel(engineId: string, modelId: string): string {
  return `${engineById(engineId)?.name ?? engineId} · ${modelLabel(engineId, modelId)}`
}
