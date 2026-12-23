import type { DiffFile, DiffHunk, DiffLine, Fix } from './types'

/**
 * Build a hunk from a compact text block: lines start with "+", "-" or " ".
 */
function hunk(oldStart: number, newStart: number, body: string, header?: string): DiffHunk {
  const lines: DiffLine[] = body.split('\n').map((raw) => {
    const mark = raw[0]
    const text = raw.slice(1)
    return { kind: mark === '+' ? 'add' : mark === '-' ? 'del' : 'context', text }
  })
  return { oldStart, newStart, header, lines }
}

function file(path: string, hunks: DiffHunk[], status: DiffFile['status'] = 'modified'): DiffFile {
  const all = hunks.flatMap((h) => h.lines)
  return {
    path,
    status,
    additions: all.filter((l) => l.kind === 'add').length,
    deletions: all.filter((l) => l.kind === 'del').length,
    hunks,
  }
}

export const fixes: Fix[] = [
  {
    id: 'fix_032',
    title: 'Move audit log route behind the admin router',
    summary: 'The agent is preparing a change that registers the audit log API on the admin router.',
    summaryPoints: [],
    repositoryId: 'web-console',
    findingIds: ['fnd_0152'],
    status: 'preparing',
    baseCommit: 'c81e5f0',
    branch: 'vigiliaboard/fix-032-audit-log-admin',
    engine: 'claude-code',
    model: 'demo-pro',
    createdAt: '2026-12-02T10:20:00Z',
    updatedAt: '2026-12-02T10:41:00Z',
    files: [],
    checks: [],
    pr: null,
  },
  {
    id: 'fix_031',
    title: 'Scope refund creation to the authenticated merchant',
    summary: 'Passes the merchant ID into createRefund and loads the charge with a merchant-scoped query.',
    summaryPoints: [
      'createRefund now takes the authenticated merchant ID and uses findChargeForMerchant.',
      'A charge owned by another merchant returns 404, the same as a missing charge, so IDs cannot be probed.',
      'findChargeById is removed from the public query module; its two other callers already had a merchant ID available.',
      'Adds tests for cross-merchant refunds.',
    ],
    repositoryId: 'payments-api',
    findingIds: ['fnd_0142'],
    status: 'proposed',
    baseCommit: '71d0e44',
    branch: 'vigiliaboard/fix-031-refund-ownership',
    engine: 'claude-code',
    model: 'demo-pro',
    createdAt: '2026-12-02T02:36:00Z',
    updatedAt: '2026-12-02T02:40:00Z',
    files: [
      file('src/routes/refunds.ts', [
        hunk(
          43,
          43,
          ` router.post('/v1/refunds', authenticate, async (req, res) => {
   const { chargeId, amount } = createRefundBody.parse(req.body)

-  // req.merchant is set by authenticate, but is not used below
-  const refund = await createRefund(chargeId, amount)
+  const refund = await createRefund(req.merchant.id, chargeId, amount)

   res.status(201).json(serializeRefund(refund))
 })`,
          "router.post('/v1/refunds')",
        ),
      ]),
      file('src/services/refunds/createRefund.ts', [
        hunk(
          1,
          1,
          `-import { findChargeById } from '../../db/queries/charges'
+import { findChargeForMerchant } from '../../db/queries/charges'
 import { NotFoundError, ValidationError } from '../../errors'
 import { processor } from '../processor'`,
        ),
        hunk(
          16,
          16,
          `-export async function createRefund(chargeId: string, amount: number) {
-  // Loads by primary key only
-  const charge = await findChargeById(chargeId)
+export async function createRefund(merchantId: string, chargeId: string, amount: number) {
+  // Not found and not owned are indistinguishable to the caller
+  const charge = await findChargeForMerchant(chargeId, merchantId)
   if (!charge) throw new NotFoundError('charge')

   if (amount > charge.refundableAmount) {`,
          'createRefund',
        ),
      ]),
      file('src/db/queries/charges.ts', [
        hunk(
          7,
          7,
          `-/** @deprecated prefer findChargeForMerchant */
-export function findChargeById(id: string) {
-  return db.charges.findFirst({
-    where: { id },
-  })
-}
-
 export function findChargeForMerchant(id: string, merchantId: string) {
   return db.charges.findFirst({
     where: { id, merchantId },`,
        ),
      ]),
      file(
        'test/refunds/ownership.test.ts',
        [
          hunk(
            0,
            1,
            `+import { describe, expect, it } from 'vitest'
+import { api, seedCharge, seedMerchant } from '../helpers'
+
+describe('POST /v1/refunds ownership', () => {
+  it('returns 404 for a charge owned by another merchant', async () => {
+    const owner = await seedMerchant()
+    const other = await seedMerchant()
+    const charge = await seedCharge(owner, { amount: 5000 })
+
+    const res = await api(other).post('/v1/refunds', { chargeId: charge.id, amount: 5000 })
+
+    expect(res.status).toBe(404)
+    expect(await countRefunds(charge.id)).toBe(0)
+  })
+
+  it('still refunds an own charge', async () => {
+    const owner = await seedMerchant()
+    const charge = await seedCharge(owner, { amount: 5000 })
+    const res = await api(owner).post('/v1/refunds', { chargeId: charge.id, amount: 1200 })
+    expect(res.status).toBe(201)
+  })
+})`,
          ),
        ],
        'added',
      ),
    ],
    checks: [
      { name: 'Patch applies cleanly', status: 'passed', description: 'Applies to 71d0e44 without conflicts.' },
      { name: 'Type check', status: 'passed', description: 'tsc --noEmit reports no errors in changed files or their dependents.' },
      { name: 'No remaining callers', status: 'passed', description: 'findChargeById has no references after the change.' },
      { name: 'Finding location changed', status: 'passed', description: 'All three affected areas of fnd_0142 are touched by the patch.' },
      { name: 'Tests executed', status: 'skipped', description: 'Tests were written but not run. Vigilia Board does not execute repository code.' },
    ],
    pr: null,
  },
  {
    id: 'fix_030',
    title: 'Pin third-party CI actions to commit SHAs',
    summary: 'Replaces mutable tags with full commit SHAs in the release and plan workflows.',
    summaryPoints: [
      'Six action references are pinned to the commit their current tag points to.',
      'The original tag is kept as a trailing comment so update tooling can still bump them.',
      'One action (acme-labs/slack-notify@v2) could not be resolved and is left unchanged.',
    ],
    repositoryId: 'infra',
    findingIds: ['fnd_0158'],
    status: 'proposed',
    baseCommit: '4be07d1',
    branch: 'vigiliaboard/fix-030-pin-actions',
    engine: 'claude-code',
    model: 'demo-core',
    createdAt: '2026-11-30T03:31:00Z',
    updatedAt: '2026-11-30T03:40:00Z',
    files: [
      file('.github/workflows/release.yml', [
        hunk(
          22,
          22,
          `     steps:
-      - uses: actions/checkout@v4
-      - uses: hashicorp/setup-terraform@v3
+      - uses: actions/checkout@8e5e7e5ab8b370d6c329ec480221332ada57f0ab # v4
+      - uses: hashicorp/setup-terraform@a1502cd9e758c50496cc9ac5308c4843bcd56d36 # v3
         with:
           terraform_version: 1.9.8
-      - uses: docker/login-action@v3
+      - uses: docker/login-action@e92390c5fb421da1463c202d546fed0ec5c39f20 # v3
         with:
           registry: registry.acme.example`,
          'jobs.release',
        ),
        hunk(
          38,
          38,
          `-      - uses: docker/build-push-action@v6
+      - uses: docker/build-push-action@2cdde995de11925a030ce8070c3d77a52ffcf1c0 # v6
         with:
           push: true
       - uses: acme-labs/slack-notify@v2`,
        ),
      ]),
      file('.github/workflows/terraform-plan.yml', [
        hunk(
          14,
          14,
          `     steps:
-      - uses: actions/checkout@v4
-      - uses: hashicorp/setup-terraform@v3
+      - uses: actions/checkout@8e5e7e5ab8b370d6c329ec480221332ada57f0ab # v4
+      - uses: hashicorp/setup-terraform@a1502cd9e758c50496cc9ac5308c4843bcd56d36 # v3
       - run: terraform -chdir=terraform plan -no-color`,
          'jobs.plan',
        ),
      ]),
    ],
    checks: [
      { name: 'Patch applies cleanly', status: 'passed', description: 'Applies to 4be07d1 without conflicts.' },
      { name: 'Workflow syntax', status: 'passed', description: 'Both workflow files parse as valid YAML with the expected schema.' },
      { name: 'All references pinned', status: 'failed', description: 'acme-labs/slack-notify@v2 is still referenced by tag in release.yml (line 42).' },
    ],
    pr: null,
  },
  {
    id: 'fix_029',
    title: 'Allow-list sort columns in the ledger export',
    summary: 'Maps the sort parameter to known columns and removes $queryRawUnsafe.',
    summaryPoints: [
      'sort is now validated against an enum of column.direction pairs.',
      'ORDER BY is built from constants selected by that enum.',
      'The query uses the tagged-template API, so no string reaches the driver unbound.',
    ],
    repositoryId: 'payments-api',
    findingIds: ['fnd_0144'],
    status: 'pr_open',
    baseCommit: '5c9a310',
    branch: 'vigiliaboard/fix-029-ledger-sort',
    engine: 'claude-code',
    model: 'demo-pro',
    createdAt: '2026-11-30T13:05:00Z',
    updatedAt: '2026-12-01T10:02:00Z',
    files: [
      file('src/routes/ledger.ts', [
        hunk(
          12,
          12,
          ` const exportQuery = z.object({
   from: z.coerce.date(),
   to: z.coerce.date(),
   format: z.enum(['csv', 'json']).default('csv'),
-  sort: z.string().optional(),
+  sort: z.enum(EXPORT_SORTS).default('created_at.asc'),
 })`,
        ),
      ]),
      file('src/services/ledger/export.ts', [
        hunk(
          48,
          48,
          `-function buildExportSql(query: ExportQuery): string {
-  let sql =
-    'SELECT id, created_at, type, amount, currency, reference ' +
-    'FROM ledger_entries WHERE merchant_id = $1 AND created_at >= $2 AND created_at < $3'
-
-  if (query.sort) {
-    sql += ' ORDER BY ' + query.sort
-  }
-  return sql + ' LIMIT 50000'
+export const EXPORT_SORTS = ['created_at.asc', 'created_at.desc', 'amount.asc', 'amount.desc'] as const
+
+const ORDER_BY: Record<(typeof EXPORT_SORTS)[number], Prisma.Sql> = {
+  'created_at.asc': Prisma.sql\`created_at ASC\`,
+  'created_at.desc': Prisma.sql\`created_at DESC\`,
+  'amount.asc': Prisma.sql\`amount ASC\`,
+  'amount.desc': Prisma.sql\`amount DESC\`,
 }

 export async function runExport(merchantId: string, query: ExportQuery) {
-  const sql = buildExportSql(query)
-  return db.$queryRawUnsafe<LedgerRow[]>(sql, merchantId, query.from, query.to)
+  return db.$queryRaw<LedgerRow[]>\`
+    SELECT id, created_at, type, amount, currency, reference
+    FROM ledger_entries
+    WHERE merchant_id = \${merchantId} AND created_at >= \${query.from} AND created_at < \${query.to}
+    ORDER BY \${ORDER_BY[query.sort]}
+    LIMIT 50000\`
 }`,
          'buildExportSql',
        ),
      ]),
    ],
    checks: [
      { name: 'Patch applies cleanly', status: 'passed', description: 'Applies to 5c9a310 without conflicts.' },
      { name: 'Type check', status: 'passed', description: 'tsc --noEmit reports no errors.' },
      { name: 'Unsafe query API removed', status: 'passed', description: 'No $queryRawUnsafe call remains in src/services/ledger.' },
      { name: 'Finding location changed', status: 'passed', description: 'Both affected areas of fnd_0144 are touched by the patch.' },
    ],
    pr: { number: 412, url: 'https://git.acme.example/acme/payments-api/pull/412', state: 'open' },
  },
  {
    id: 'fix_028',
    title: 'Restrict staging database ingress to the VPN range',
    summary: 'Generation failed before a patch was produced.',
    summaryPoints: [],
    repositoryId: 'infra',
    findingIds: ['fnd_0160'],
    status: 'failed',
    baseCommit: '4be07d1',
    branch: 'vigiliaboard/fix-028-staging-db-ingress',
    engine: 'antigravity',
    model: 'demo-plus',
    createdAt: '2026-12-01T09:52:00Z',
    updatedAt: '2026-12-01T09:58:00Z',
    files: [],
    checks: [
      { name: 'Patch applies cleanly', status: 'failed', description: 'The engine returned a patch for terraform/envs/staging/network.tf that does not apply at 4be07d1.' },
    ],
    pr: null,
    error: 'The proposed patch did not apply to the base commit. No changes were kept.',
  },
  {
    id: 'fix_027',
    title: 'Load processor signing secret from the secret manager',
    summary: 'Removes the committed secret and reads it from the environment at start-up.',
    summaryPoints: [
      'config/production.ts reads PROCESSOR_SIGNING_SECRET through env() and fails fast when it is missing.',
      'scripts/replay-callbacks.sh takes the secret from the environment.',
      'The config/** exception is removed from the secret scanning allow-list.',
      'Rotation of the secret itself was done by Lena Oduya outside this change.',
    ],
    repositoryId: 'payments-api',
    findingIds: ['fnd_0146'],
    status: 'pr_merged',
    baseCommit: '3a77f02',
    branch: 'vigiliaboard/fix-027-signing-secret',
    engine: 'claude-code',
    model: 'demo-pro',
    createdAt: '2026-11-27T09:00:00Z',
    updatedAt: '2026-12-01T14:22:00Z',
    files: [
      file('config/production.ts', [
        hunk(
          19,
          19,
          `   processor: {
     baseUrl: 'https://api.processor.example/v2',
-    // temporary until secret manager rollout (PAY-1182)
-    signingSecret: 'whsec_live_••••••••••••••••••••••••••••',
+    signingSecret: env('PROCESSOR_SIGNING_SECRET'),
     callbackToleranceSeconds: 300,
   },`,
          'defineConfig',
        ),
      ]),
      file('scripts/replay-callbacks.sh', [
        hunk(
          5,
          5,
          ` TARGET="\${1:-https://payments.acme.example}"
-SECRET="whsec_live_••••••••••••••••••••••••••••"
+SECRET="\${PROCESSOR_SIGNING_SECRET:?set PROCESSOR_SIGNING_SECRET}"

 while read -r body; do`,
        ),
      ]),
      file('.secretscan.yml', [
        hunk(
          3,
          3,
          ` allowlist:
   paths:
-    - config/**
     - test/fixtures/**`,
        ),
      ]),
    ],
    checks: [
      { name: 'Patch applies cleanly', status: 'passed', description: 'Applied to 3a77f02 without conflicts.' },
      { name: 'Type check', status: 'passed', description: 'tsc --noEmit reports no errors.' },
      { name: 'No secret-shaped literals', status: 'passed', description: 'No live-key pattern remains in the working tree after the patch.' },
      { name: 'Finding location changed', status: 'passed', description: 'Two of three affected areas are touched; the third is context only.' },
    ],
    pr: { number: 409, url: 'https://git.acme.example/acme/payments-api/pull/409', state: 'merged' },
  },
]
