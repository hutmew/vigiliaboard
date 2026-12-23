import type { FindingSeed } from './findings.build'

/** Findings with every Technical analysis and Source evidence section filled in. */
export const detailedSeeds: FindingSeed[] = [
  // ── 1. Refund IDOR ────────────────────────────────────────────────────────
  {
    id: 'fnd_0142',
    repo: 'payments-api',
    ruleId: 'authz.missing-object-check',
    anchor: 'routes/refunds.create-refund',
    category: 'Broken access control',
    cwe: ['CWE-639', 'CWE-862'],
    title: 'Refund endpoint lets any merchant refund another merchant’s charge',
    summary: [
      'POST /v1/refunds accepts a charge ID from the request body and issues a refund without checking that the charge belongs to the authenticated merchant. The handler authenticates the caller, but the service layer loads the charge by ID alone.',
      'Any merchant with a valid API key can refund charges of other merchants if they know or guess a charge ID. Charge IDs are sequential and appear in customer-facing receipts, so the precondition is easy to meet. Each refund moves real money out of the victim merchant’s balance.',
    ],
    severity: {
      level: 'critical',
      rationale: 'Direct, repeatable loss of funds across tenant boundaries with a low-privilege account.',
    },
    confidence: {
      level: 'high',
      rationale: 'The full path from route to database query was read; no ownership predicate exists on any branch.',
    },
    likelihood: { level: 'high', why: 'Requires only a merchant API key and a charge ID, which is printed on receipts.' },
    locations: [
      { path: 'src/routes/refunds.ts', startLine: 41, endLine: 52, role: 'entrypoint' },
      { path: 'src/services/refunds/createRefund.ts', startLine: 18, endLine: 27, role: 'root_control' },
      { path: 'src/db/queries/charges.ts', startLine: 9, endLine: 13, role: 'sink' },
    ],
    workflow: 'triaged',
    detection: 'persisting',
    fixStatus: 'proposed',
    fixId: 'fix_031',
    owner: 'u_jonas',
    validation: {
      status: 'confirmed',
      method: 'source_review',
      summary: 'Confirmed by reading every caller of findChargeById and the refund service. No merchant scoping is applied before the refund is written.',
      assertions: [
        'findChargeById is called with the request body value and no merchant ID.',
        'createRefund does not compare charge.merchantId with the authenticated merchant.',
        'No middleware on the /v1/refunds router enforces object ownership.',
      ],
      counterEvidence: [
        'A merchant-scoped query (findChargeForMerchant) exists and is used by GET /v1/charges/:id, so the pattern is known in the codebase.',
      ],
      limitations: ['Not exercised at runtime. Database row-level policies were not available in the snapshot.'],
    },
    analysis: {
      rootCause:
        'createRefund loads the charge with findChargeById(chargeId), a query that filters on the primary key only. The authenticated merchant is available on the request context but is never passed to the service, so the ownership check that exists for read endpoints is missing on the write path.',
      impact:
        'An attacker merchant can trigger refunds on charges that belong to any other merchant. The refund is paid from the victim merchant’s balance to the original cardholder, causing financial loss, reconciliation failures and chargebacks that the victim cannot explain.',
      preconditions: [
        'A valid merchant API key (self-service signup is enabled).',
        'A charge ID belonging to another merchant. IDs are sequential (ch_ + base36 counter).',
      ],
      reachability: {
        attacker: 'Authenticated merchant (any plan)',
        entrypoint: 'POST /v1/refunds',
        preconditions: 'Valid API key; knowledge of a foreign charge ID',
        source: 'req.body.chargeId',
        sink: 'db.refunds.insert() via createRefund',
        outcome: 'Refund issued against another tenant’s charge',
      },
      dataFlow: [
        { step: 'Source', location: 'src/routes/refunds.ts:44', detail: 'chargeId is read from the JSON body after schema validation (string, non-empty).' },
        { step: 'Pass-through', location: 'src/routes/refunds.ts:48', detail: 'createRefund(chargeId, amount) is called. req.merchant is not forwarded.' },
        { step: 'Lookup', location: 'src/services/refunds/createRefund.ts:19', detail: 'findChargeById(chargeId) returns the row regardless of owner.' },
        { step: 'Sink', location: 'src/services/refunds/createRefund.ts:26', detail: 'A refund row is inserted and the processor is called with the charge’s own merchant account.' },
      ],
      reviewChecklist: [
        'Confirm the active merchant owns the charge.',
        'Verify that denied requests leave the payment and refund records unchanged.',
      ],
      blindSpots: [
        'Database row-level security policies, if any, are defined outside this repository.',
        'The API gateway configuration was not part of the scan scope.',
      ],
      existingControls: [
        'authenticate middleware verifies the API key and attaches req.merchant.',
        'Refund amount is capped at the remaining refundable amount of the charge.',
        'Rate limit of 100 requests per minute per API key.',
      ],
      likelihoodNote:
        'High. The request needs no special tooling and the only unknown, the charge ID, is enumerable. The rate limit slows enumeration but does not prevent it.',
      limitations: [
        'Source review only; no request was sent to a running service.',
        'Fraud monitoring that might flag unusual refund patterns is out of scope.',
      ],
      remediation: {
        summary:
          'Pass the authenticated merchant ID into createRefund and load the charge with a merchant-scoped query. Return 404 when the charge does not belong to the caller so that IDs cannot be probed.',
        tests: [
          'Refunding a charge owned by another merchant returns 404 and writes no refund row.',
          'Refunding an own charge still returns 201.',
          'Property test: for random (merchant, charge) pairs, a refund succeeds only when charge.merchantId equals merchant.id.',
        ],
        preventiveControls: [
          'Remove findChargeById from the public query module; keep only merchant-scoped lookups.',
          'Add a lint rule that flags service functions taking an object ID without a tenant argument.',
          'Use non-sequential charge IDs for new charges.',
        ],
      },
      confidenceNote:
        'High. Two engines reported the same path independently, and the missing predicate is visible in eight lines of code.',
    },
    codeEvidence: [
      {
        id: 'ev1',
        label: 'Route handler',
        path: 'src/routes/refunds.ts',
        language: 'ts',
        startLine: 38,
        code: `const createRefundBody = z.object({
  chargeId: z.string().min(1),
  amount: z.number().int().positive(),
})

router.post('/v1/refunds', authenticate, async (req, res) => {
  const { chargeId, amount } = createRefundBody.parse(req.body)

  // req.merchant is set by authenticate, but is not used below
  const refund = await createRefund(chargeId, amount)

  res.status(201).json(serializeRefund(refund))
})`,
        highlight: { startLine: 43, endLine: 50 },
        role: 'entrypoint',
        explanation: 'The handler authenticates the caller, then passes only the attacker-controlled charge ID to the service.',
        commitSha: '71d0e44',
        verified: true,
        redactions: [],
      },
      {
        id: 'ev2',
        label: 'Refund service',
        path: 'src/services/refunds/createRefund.ts',
        language: 'ts',
        startLine: 16,
        code: `export async function createRefund(chargeId: string, amount: number) {
  // Loads by primary key only
  const charge = await findChargeById(chargeId)
  if (!charge) throw new NotFoundError('charge')

  if (amount > charge.refundableAmount) {
    throw new ValidationError('amount exceeds refundable amount')
  }

  const refund = await db.refunds.insert({ chargeId, amount, status: 'pending' })
  await processor.refund(charge.processorRef, amount)
  return refund
}`,
        highlight: { startLine: 18, endLine: 27 },
        role: 'root_control',
        explanation: 'No comparison between charge.merchantId and the caller. This is where the ownership check belongs.',
        commitSha: '71d0e44',
        verified: true,
        redactions: [],
      },
      {
        id: 'ev3',
        label: 'Charge query',
        path: 'src/db/queries/charges.ts',
        language: 'ts',
        startLine: 7,
        code: `/** @deprecated prefer findChargeForMerchant */
export function findChargeById(id: string) {
  return db.charges.findFirst({
    where: { id },
  })
}

export function findChargeForMerchant(id: string, merchantId: string) {
  return db.charges.findFirst({
    where: { id, merchantId },
  })
}`,
        highlight: { startLine: 9, endLine: 11 },
        role: 'sink',
        explanation: 'The unscoped query. A merchant-scoped variant exists directly below it.',
        commitSha: '71d0e44',
        verified: true,
        redactions: [],
      },
    ],
    observations: [
      { scan: 'scn_1188' },
      { scan: 'scn_1194' },
      { scan: 'scn_1196', severity: 'high', basis: 'location', title: 'Missing tenant check when creating refunds' },
      { scan: 'scn_1199' },
    ],
    events: [
      { at: '2026-11-26T09:12:00Z', axis: 'workflow', from: 'new', to: 'triaged', by: 'u_mika', note: 'Reproduced by reading the handler. Real issue.' },
      { at: '2026-11-26T09:13:00Z', axis: 'owner', from: 'Unassigned', to: 'Jonas Reuter', by: 'u_mika' },
      { at: '2026-12-01T11:29:00Z', axis: 'severity', from: 'critical', to: 'critical', note: 'Antigravity reported High. Canonical severity kept at Critical (latest confirmed observation).' },
      { at: '2026-12-02T02:40:00Z', axis: 'fix', from: 'none', to: 'proposed', note: 'Fix fix_031 is ready for review.' },
    ],
  },

  // ── 2. Webhook SSRF ───────────────────────────────────────────────────────
  {
    id: 'fnd_0143',
    repo: 'payments-api',
    ruleId: 'ssrf.unrestricted-outbound-request',
    anchor: 'services/webhooks.dispatch',
    category: 'Server-side request forgery',
    cwe: ['CWE-918'],
    title: 'Webhook URL validation permits requests to internal services',
    summary: [
      'Merchants register a webhook URL that the dispatcher later calls from inside the production network. Validation only checks that the URL parses and uses http or https. Hostnames that resolve to private or link-local addresses are accepted.',
      'A merchant can point a webhook at the cloud metadata endpoint or at internal admin services and read the response through the delivery log, which stores the first 2 KB of every response body.',
    ],
    severity: { level: 'high', rationale: 'Read access to internal HTTP services and instance credentials from a low-privilege account.' },
    confidence: { level: 'high', rationale: 'Validation and dispatch code were both read; no address filtering exists.' },
    likelihood: { level: 'medium', why: 'Needs a merchant account and knowledge of internal addresses; the metadata address is well known.' },
    locations: [
      { path: 'src/services/webhooks/validateUrl.ts', startLine: 6, endLine: 14, role: 'root_control' },
      { path: 'src/services/webhooks/dispatcher.ts', startLine: 31, endLine: 44, role: 'sink' },
      { path: 'src/routes/webhooks.ts', startLine: 22, endLine: 30, role: 'entrypoint' },
    ],
    workflow: 'new',
    detection: 'new',
    validation: {
      status: 'confirmed',
      method: 'source_review',
      summary: 'Confirmed that no IP range check runs at registration or at dispatch time, and that redirects are followed.',
      assertions: [
        'validateWebhookUrl accepts any http(s) URL.',
        'The dispatcher uses fetch with redirect: "follow".',
        'Response bodies are persisted and returned by GET /v1/webhooks/:id/deliveries.',
      ],
      counterEvidence: ['Egress firewall rules may block some internal ranges; they are not defined in this repository.'],
      limitations: ['Network policy of the production cluster was not available.'],
    },
    analysis: {
      rootCause:
        'validateWebhookUrl treats the URL as safe once the scheme is http or https. Nothing resolves the hostname or rejects private, loopback or link-local ranges, and the dispatcher follows redirects, so even a public hostname can bounce the request to an internal address.',
      impact:
        'An attacker can make the payments service send GET or POST requests to hosts reachable from its network and read up to 2 KB of each response. On cloud instances this exposes metadata credentials; internally it exposes unauthenticated admin and health endpoints.',
      preconditions: ['A merchant account with permission to manage webhooks.', 'The service can reach the target address.'],
      reachability: {
        attacker: 'Authenticated merchant',
        entrypoint: 'POST /v1/webhooks, then any event that triggers a delivery',
        preconditions: 'Webhook management permission',
        source: 'req.body.url (stored as webhook.url)',
        sink: 'fetch(webhook.url) in dispatchWebhook',
        outcome: 'Server-side request to an attacker-chosen host; response readable in delivery log',
      },
      dataFlow: [
        { step: 'Source', location: 'src/routes/webhooks.ts:25', detail: 'url is read from the request body.' },
        { step: 'Validation', location: 'src/services/webhooks/validateUrl.ts:8', detail: 'Only the scheme is checked.' },
        { step: 'Storage', location: 'src/routes/webhooks.ts:28', detail: 'The URL is stored unchanged.' },
        { step: 'Sink', location: 'src/services/webhooks/dispatcher.ts:35', detail: 'fetch is called with the stored URL and follows redirects.' },
        { step: 'Readback', location: 'src/services/webhooks/dispatcher.ts:42', detail: 'The first 2048 bytes of the response are saved to the delivery log.' },
      ],
      reviewChecklist: [
        'Check the destination policy for every webhook delivery.',
        'Confirm that blocked destinations produce a clear error without exposing response data.',
      ],
      blindSpots: ['Egress rules and service mesh policies are outside the repository.', 'Whether IMDSv2 is enforced on the instances is unknown.'],
      existingControls: ['Scheme allow-list (http, https).', 'Five second request timeout.', 'Response body truncated to 2 KB.'],
      likelihoodNote: 'Medium. The technique is standard, but success depends on network controls that could not be reviewed.',
      limitations: ['No runtime validation.', 'DNS rebinding was reasoned about but not demonstrated.'],
      remediation: {
        summary:
          'Resolve the hostname at registration and again at dispatch, reject private, loopback, link-local and metadata ranges, pin the connection to the resolved address, and disable redirects.',
        tests: [
          'Webhook registration rejects local, private, and link-local addresses.',
          'A public URL that redirects to a private address is not followed.',
          'A hostname whose DNS answer changes between validation and dispatch is rejected.',
        ],
        preventiveControls: [
          'Route all outbound webhook traffic through an egress proxy with an address deny-list.',
          'Stop storing response bodies; store status code and timing only.',
        ],
      },
      confidenceNote: 'High for the missing validation; medium for exploitability because the network layer is a blind spot.',
    },
    codeEvidence: [
      {
        id: 'ev1',
        label: 'URL validation',
        path: 'src/services/webhooks/validateUrl.ts',
        language: 'ts',
        startLine: 4,
        code: `const ALLOWED_PROTOCOLS = new Set(['http:', 'https:'])

export function validateWebhookUrl(raw: string): URL {
  const url = new URL(raw)
  if (!ALLOWED_PROTOCOLS.has(url.protocol)) {
    throw new ValidationError('webhook url must be http or https')
  }
  // TODO(platform): block internal ranges
  return url
}`,
        highlight: { startLine: 6, endLine: 13 },
        role: 'root_control',
        explanation: 'Only the scheme is checked. The TODO shows the address check was planned and never added.',
        commitSha: '71d0e44',
        verified: true,
        redactions: [],
      },
      {
        id: 'ev2',
        label: 'Dispatcher',
        path: 'src/services/webhooks/dispatcher.ts',
        language: 'ts',
        startLine: 29,
        code: `export async function dispatchWebhook(webhook: Webhook, event: WebhookEvent) {
  const body = JSON.stringify(event)
  const signature = sign(body, webhook.secret)

  const started = Date.now()
  const response = await fetch(webhook.url, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-acme-signature': signature },
    body,
    redirect: 'follow',
    signal: AbortSignal.timeout(5000),
  })

  const text = (await response.text()).slice(0, 2048)
  await deliveries.record(webhook.id, event.id, response.status, text, Date.now() - started)
}`,
        highlight: { startLine: 34, endLine: 43 },
        role: 'sink',
        explanation: 'The stored URL is requested from inside the network, redirects are followed, and the response is persisted.',
        commitSha: '71d0e44',
        verified: true,
        redactions: [],
      },
      {
        id: 'ev3',
        label: 'Webhook registration',
        path: 'src/routes/webhooks.ts',
        language: 'ts',
        startLine: 22,
        code: `router.post('/v1/webhooks', authenticate, requireScope('webhooks:write'), async (req, res) => {
  const body = createWebhookBody.parse(req.body)

  const url = validateWebhookUrl(body.url)

  const webhook = await webhooks.create({
    merchantId: req.merchant.id,
    url: url.toString(),
    events: body.events,
  })
  res.status(201).json(serializeWebhook(webhook))
})`,
        highlight: { startLine: 25, endLine: 30 },
        role: 'entrypoint',
        explanation: 'Attacker-controlled URL enters here and is stored after the scheme-only validation.',
        commitSha: '71d0e44',
        verified: true,
        redactions: [],
      },
    ],
    observations: [{ scan: 'scn_1199' }],
  },

  // ── 3. SQL injection in ledger export ─────────────────────────────────────
  {
    id: 'fnd_0144',
    repo: 'payments-api',
    ruleId: 'injection.sql',
    anchor: 'services/ledger.export-order-by',
    category: 'Injection',
    cwe: ['CWE-89'],
    title: 'SQL injection through the sort parameter of the ledger export',
    summary: [
      'GET /v1/ledger/export builds its ORDER BY clause by concatenating the sort query parameter into a raw SQL string. Filter values are bound as parameters, but the column name and direction are not, and no allow-list is applied.',
      'A merchant can append subqueries to the ORDER BY clause and extract data from other tables one bit at a time, including ledger rows of other merchants and API key hashes.',
    ],
    severity: { level: 'high', rationale: 'Cross-tenant data disclosure. Not rated critical because the database role is read-only for this service path.' },
    confidence: { level: 'high', rationale: 'String concatenation into a raw query is unambiguous in the source.' },
    likelihood: { level: 'medium', why: 'Boolean-based extraction through ORDER BY takes effort but is well documented and automatable.' },
    locations: [
      { path: 'src/services/ledger/export.ts', startLine: 52, endLine: 61, role: 'sink' },
      { path: 'src/routes/ledger.ts', startLine: 17, endLine: 26, role: 'entrypoint' },
    ],
    workflow: 'in_progress',
    detection: 'persisting',
    fixStatus: 'pr_open',
    fixId: 'fix_029',
    owner: 'u_jonas',
    validation: {
      status: 'confirmed',
      method: 'source_review',
      summary: 'Confirmed that sort reaches db.$queryRawUnsafe without validation on every code path.',
      assertions: [
        'exportQuery.sort is typed as z.string().optional() with no enum or pattern.',
        'buildExportSql concatenates sort after "ORDER BY".',
        'The query is executed with $queryRawUnsafe.',
      ],
      counterEvidence: ['The export connection uses a read replica role, which limits impact to disclosure.'],
      limitations: ['Database grants were inferred from config/database.ts comments, not from the database itself.'],
    },
    analysis: {
      rootCause:
        'buildExportSql was written to support arbitrary sort columns for the CSV export and concatenates the raw sort string into the query. Identifiers cannot be bound as parameters, so the code falls back to string building without validating against the known column set.',
      impact:
        'An attacker can read any table the replica role can read, by turning the ORDER BY expression into a boolean oracle. This includes ledger entries of other merchants, payout bank details and hashed API keys.',
      preconditions: ['Merchant API key with the ledger:read scope.'],
      reachability: {
        attacker: 'Authenticated merchant with ledger:read',
        entrypoint: 'GET /v1/ledger/export?sort=…',
        preconditions: 'None beyond authentication',
        source: 'req.query.sort',
        sink: 'db.$queryRawUnsafe in runExport',
        outcome: 'Arbitrary SELECT through ORDER BY subqueries',
      },
      dataFlow: [
        { step: 'Source', location: 'src/routes/ledger.ts:19', detail: 'sort is parsed as an optional free-form string.' },
        { step: 'Pass-through', location: 'src/routes/ledger.ts:24', detail: 'The parsed query is handed to runExport unchanged.' },
        { step: 'Concatenation', location: 'src/services/ledger/export.ts:56', detail: 'sort is appended after ORDER BY.' },
        { step: 'Sink', location: 'src/services/ledger/export.ts:60', detail: 'The assembled string is executed with $queryRawUnsafe.' },
      ],
      reviewChecklist: [
        'Compare the export options with the list of supported sort fields.',
        'Verify that unsupported options produce a validation error.',
      ],
      blindSpots: ['Query timeouts and WAF rules in front of the service were not reviewed.'],
      existingControls: ['merchant_id filter is bound as a parameter.', 'Export is limited to 50,000 rows.', 'Read-only replica role.'],
      likelihoodNote: 'Medium. Exploitation is blind and slow, but needs no special position.',
      limitations: ['No query was executed. The exact dialect behaviour for stacked expressions was not tested.'],
      remediation: {
        summary: 'Map the sort parameter through an allow-list of column names and directions, and build the ORDER BY clause from the mapped constants only.',
        tests: [
          'sort=created_at.desc returns rows in descending order.',
          'An unknown sort value returns 400.',
          'A sort value containing parentheses or spaces returns 400 and executes no query.',
        ],
        preventiveControls: ['Ban $queryRawUnsafe with a lint rule; require the tagged-template form.', 'Add a query builder helper for dynamic ORDER BY.'],
      },
      confidenceNote: 'High. The sink is explicit and there is a single short path from the request.',
    },
    codeEvidence: [
      {
        id: 'ev1',
        label: 'Query builder',
        path: 'src/services/ledger/export.ts',
        language: 'ts',
        startLine: 48,
        code: `function buildExportSql(query: ExportQuery): string {
  let sql =
    'SELECT id, created_at, type, amount, currency, reference ' +
    'FROM ledger_entries WHERE merchant_id = $1 AND created_at >= $2 AND created_at < $3'

  if (query.sort) {
    sql += ' ORDER BY ' + query.sort
  }
  return sql + ' LIMIT 50000'
}

export async function runExport(merchantId: string, query: ExportQuery) {
  const sql = buildExportSql(query)
  return db.$queryRawUnsafe<LedgerRow[]>(sql, merchantId, query.from, query.to)
}`,
        highlight: { startLine: 53, endLine: 61 },
        role: 'sink',
        explanation: 'The sort value is concatenated into the SQL text and executed unsafely.',
        commitSha: '71d0e44',
        verified: true,
        redactions: [],
      },
      {
        id: 'ev2',
        label: 'Export route',
        path: 'src/routes/ledger.ts',
        language: 'ts',
        startLine: 12,
        code: `const exportQuery = z.object({
  from: z.coerce.date(),
  to: z.coerce.date(),
  format: z.enum(['csv', 'json']).default('csv'),
  sort: z.string().optional(),
})

router.get('/v1/ledger/export', authenticate, requireScope('ledger:read'), async (req, res) => {
  const query = exportQuery.parse(req.query)
  const rows = await runExport(req.merchant.id, query)
  sendExport(res, rows, query.format)
})`,
        highlight: { startLine: 16, endLine: 21 },
        role: 'entrypoint',
        explanation: 'sort is accepted as an arbitrary string.',
        commitSha: '71d0e44',
        verified: true,
        redactions: [],
      },
    ],
    observations: [{ scan: 'scn_1188' }, { scan: 'scn_1194' }, { scan: 'scn_1199' }],
    events: [
      { at: '2026-11-26T09:20:00Z', axis: 'workflow', from: 'new', to: 'triaged', by: 'u_mika' },
      { at: '2026-11-26T09:20:30Z', axis: 'owner', from: 'Unassigned', to: 'Jonas Reuter', by: 'u_mika' },
      { at: '2026-11-30T13:05:00Z', axis: 'workflow', from: 'triaged', to: 'in_progress', note: 'Fix fix_029 was started.' },
      { at: '2026-12-01T10:02:00Z', axis: 'fix', from: 'proposed', to: 'pr_open', by: 'u_jonas', note: 'Pull request #412 opened.' },
    ],
  },

  // ── 4. Hard-coded signing secret ──────────────────────────────────────────
  {
    id: 'fnd_0146',
    repo: 'payments-api',
    ruleId: 'secrets.hardcoded-credential',
    anchor: 'config/production.processor-signing-secret',
    category: 'Secrets exposure',
    cwe: ['CWE-798'],
    title: 'Payment processor signing secret committed in production config',
    summary: [
      'config/production.ts contains the live signing secret used to verify processor callbacks. The same value appears in a helper script. Anyone with read access to the repository, including CI systems and contractors, can forge processor callbacks.',
      'A forged callback can mark a pending charge as paid. The secret has been in the history since March, so removing the line is not enough; it has to be rotated.',
    ],
    severity: { level: 'critical', rationale: 'A live credential that authorises state changes on payments is readable by every repository reader.' },
    confidence: { level: 'high', rationale: 'The value has the processor’s live-key prefix and is used directly by the verification code.' },
    likelihood: { level: 'medium', why: 'Requires repository read access, which is broad (84 collaborators and three CI systems).' },
    locations: [
      { path: 'config/production.ts', startLine: 21, endLine: 23, role: 'sink' },
      { path: 'scripts/replay-callbacks.sh', startLine: 6, endLine: 6, role: 'context' },
      { path: 'src/services/processor/verifyCallback.ts', startLine: 11, endLine: 19, role: 'context' },
    ],
    workflow: 'awaiting_verification',
    detection: 'not_observed',
    fixStatus: 'pr_merged',
    fixId: 'fix_027',
    owner: 'u_lena',
    validation: {
      status: 'confirmed',
      method: 'human',
      summary: 'Lena Oduya confirmed with the processor dashboard that the committed value was the active live secret until rotation on 1 Dec.',
      assertions: ['The committed value matched the active secret.', 'verifyCallback reads the value from config without an environment override.'],
      counterEvidence: [],
      limitations: ['Whether the secret was used by a third party before rotation cannot be determined from the repository.'],
    },
    analysis: {
      rootCause:
        'The production config file defines the signing secret as a string literal instead of reading it from the secret manager. A debugging script copied the same literal. Config files are not covered by the pre-commit secret hook because of an allow-list entry for config/**.',
      impact:
        'With the secret an attacker can produce callbacks that pass signature verification. The callback handler trusts verified callbacks to move charges from pending to succeeded and to release goods or payouts.',
      preconditions: ['Read access to the repository or to any clone, CI cache or build artefact that includes config/.'],
      reachability: {
        attacker: 'Repository reader (employee, contractor, CI integration)',
        entrypoint: 'POST /internal/processor/callback (internet-facing behind the gateway)',
        preconditions: 'Knows a pending charge reference',
        source: 'Secret literal in config/production.ts',
        sink: 'verifyCallback → markChargeSucceeded',
        outcome: 'Forged payment confirmation accepted',
      },
      dataFlow: [
        { step: 'Source', location: 'config/production.ts:22', detail: 'Secret is a literal in source control.' },
        { step: 'Use', location: 'src/services/processor/verifyCallback.ts:14', detail: 'HMAC of the body is computed with config.processor.signingSecret.' },
        { step: 'Sink', location: 'src/routes/internal/processorCallback.ts:31', detail: 'A verified callback updates the charge status.' },
      ],
      reviewChecklist: [
        'Confirm the signing key has been rotated.',
        'Check that the application and its maintenance tools use the same managed configuration.',
      ],
      blindSpots: ['Processor-side IP allow-listing for callbacks could not be reviewed.', 'Git history was not scanned; only the snapshot at the scanned commit.'],
      existingControls: ['Callbacks require a valid HMAC signature.', 'Callback timestamps older than five minutes are rejected.'],
      likelihoodNote: 'Medium. The attacker needs repository access, but that group is large and includes automated systems.',
      limitations: ['The secret value is masked in all stored evidence.'],
      remediation: {
        summary: 'Rotate the secret with the processor, load it from the secret manager at start-up, delete the literal from config and scripts, and remove the config/** exception from the secret hook.',
        tests: [
          'Service fails to start when PROCESSOR_SIGNING_SECRET is missing.',
          'A callback signed with the old secret is rejected.',
          'Secret scanning in CI fails on a commit that adds a live-key-shaped literal under config/.',
        ],
        preventiveControls: ['Enable push protection for the organisation.', 'Review other literals under config/ for the same pattern.'],
      },
      confidenceNote: 'High. Confirmed by a person against the processor dashboard.',
    },
    codeEvidence: [
      {
        id: 'ev1',
        label: 'Production config',
        path: 'config/production.ts',
        language: 'ts',
        startLine: 16,
        code: `export default defineConfig({
  database: { url: env('DATABASE_URL'), poolSize: 20 },
  redis: { url: env('REDIS_URL') },
  processor: {
    baseUrl: 'https://api.processor.example/v2',
    // temporary until secret manager rollout (PAY-1182)
    signingSecret: 'whsec_live_••••••••••••••••••••••••••••',
    callbackToleranceSeconds: 300,
  },
  logging: { level: 'info' },
})`,
        highlight: { startLine: 21, endLine: 23 },
        role: 'sink',
        explanation: 'The live signing secret is a string literal. The value is masked by Vigilia Board in stored evidence.',
        commitSha: '3a77f02',
        verified: true,
        redactions: [22],
      },
      {
        id: 'ev2',
        label: 'Replay script',
        path: 'scripts/replay-callbacks.sh',
        language: 'sh',
        startLine: 1,
        code: `#!/usr/bin/env bash
# Replays processor callbacks from a log file against an environment.
set -euo pipefail

TARGET="\${1:-https://payments.acme.example}"
SECRET="whsec_live_••••••••••••••••••••••••••••"

# Callback processing omitted from this sample.`,
        highlight: { startLine: 6, endLine: 6 },
        role: 'context',
        explanation: 'The maintenance script contains a second copy of the masked configuration value.',
        commitSha: '3a77f02',
        verified: true,
        redactions: [6],
      },
      {
        id: 'ev3',
        label: 'Callback verification',
        path: 'src/services/processor/verifyCallback.ts',
        language: 'ts',
        startLine: 9,
        code: `export function verifyCallback(rawBody: string, header: string): boolean {
  const { t, v1 } = parseSignatureHeader(header)
  if (Math.abs(Date.now() / 1000 - t) > config.processor.callbackToleranceSeconds) {
    return false
  }
  const expected = createHmac('sha256', config.processor.signingSecret)
    .update(t + '.' + rawBody)
    .digest('hex')
  return timingSafeEqual(Buffer.from(expected), Buffer.from(v1))
}`,
        highlight: { startLine: 14, endLine: 17 },
        role: 'context',
        explanation: 'Shows that possession of the secret is sufficient to pass verification.',
        commitSha: '3a77f02',
        verified: true,
        redactions: [],
      },
    ],
    observations: [{ scan: 'scn_1188' }, { scan: 'scn_1194' }],
    events: [
      { at: '2026-11-25T15:10:00Z', axis: 'workflow', from: 'new', to: 'triaged', by: 'u_mika' },
      { at: '2026-11-25T15:11:00Z', axis: 'owner', from: 'Unassigned', to: 'Lena Oduya', by: 'u_mika' },
      { at: '2026-11-25T16:40:00Z', axis: 'validation', from: 'confirmed · source review', to: 'confirmed · human', by: 'u_lena', note: 'Matched against the processor dashboard.' },
      { at: '2026-11-27T09:00:00Z', axis: 'workflow', from: 'triaged', to: 'in_progress', note: 'Fix fix_027 was started.' },
      { at: '2026-12-01T14:22:00Z', axis: 'fix', from: 'pr_open', to: 'pr_merged', by: 'u_lena', note: 'Pull request #409 merged. Secret rotated the same day.' },
      { at: '2026-12-01T14:22:10Z', axis: 'workflow', from: 'in_progress', to: 'awaiting_verification', note: 'Suggested after merge. Confirm with the next scan.' },
      { at: '2026-12-02T02:33:00Z', axis: 'detection', from: 'persisting', to: 'not_observed', note: 'Nightly scan scn_1199 reviewed config/ and scripts/ and did not report this finding.' },
    ],
  },

  // ── 5. Stored XSS (reopened) ──────────────────────────────────────────────
  {
    id: 'fnd_0150',
    repo: 'web-console',
    ruleId: 'xss.stored',
    anchor: 'features/projects.description-render',
    category: 'Cross-site scripting',
    cwe: ['CWE-79'],
    title: 'Stored XSS through project description rendering',
    summary: [
      'Project descriptions are written in Markdown and rendered to HTML on the project overview page. The renderer is configured to pass raw HTML through, and the sanitiser that was added in November is skipped when the description comes from the new “rich preview” code path.',
      'Any project member can store a description that runs script in the browser of every user who opens the project, including organisation admins. This finding was closed as fixed on 24 Nov and has been detected again after a refactor of the preview component.',
    ],
    severity: { level: 'high', rationale: 'Script execution in admin sessions; session cookies are HttpOnly, but the API can be called with the victim’s session.' },
    confidence: { level: 'high', rationale: 'Both the unsanitised branch and the dangerouslySetInnerHTML sink were read.' },
    likelihood: { level: 'high', why: 'Any member can edit a description and the page is the default landing view of a project.' },
    locations: [
      { path: 'src/features/projects/ProjectDescription.tsx', startLine: 24, endLine: 36, role: 'sink' },
      { path: 'src/lib/markdown.ts', startLine: 12, endLine: 27, role: 'root_control' },
      { path: 'src/features/projects/api.ts', startLine: 40, endLine: 47, role: 'entrypoint' },
    ],
    workflow: 'triaged',
    detection: 'reopened',
    owner: 'u_priya',
    validation: {
      status: 'confirmed',
      method: 'source_review',
      summary: 'Confirmed that renderMarkdown(text, { preview: true }) returns before sanitising and that ProjectDescription uses that option.',
      assertions: [
        'markdown-it is created with html: true.',
        'The preview branch returns the rendered HTML before sanitizeHtml runs.',
        'ProjectDescription passes preview: true and injects the result with dangerouslySetInnerHTML.',
      ],
      counterEvidence: ['A Content-Security-Policy header is set, but it allows \'unsafe-inline\' scripts.'],
      limitations: ['Not executed in a browser.'],
    },
    analysis: {
      rootCause:
        'renderMarkdown gained a preview option for the live editor. To keep the editor fast, the preview branch returns before the sanitiser runs. A later refactor reused the same option for the read-only description view, so stored content now takes the unsanitised branch.',
      impact:
        'Script supplied by one member runs in the origin of the console for every viewer. It can read project data, create API tokens through the settings API and invite attacker-controlled accounts when the viewer is an admin.',
      preconditions: ['Member role in any project.', 'A victim opens the project overview.'],
      reachability: {
        attacker: 'Project member',
        entrypoint: 'PATCH /api/projects/:id (description field)',
        preconditions: 'Victim views the project',
        source: 'project.description',
        sink: 'dangerouslySetInnerHTML in ProjectDescription',
        outcome: 'Script execution in the victim’s session',
      },
      dataFlow: [
        { step: 'Source', location: 'src/features/projects/api.ts:43', detail: 'description is saved as provided (max 20,000 characters).' },
        { step: 'Render', location: 'src/lib/markdown.ts:19', detail: 'markdown-it renders with html: true.' },
        { step: 'Bypass', location: 'src/lib/markdown.ts:22', detail: 'preview: true returns before sanitizeHtml.' },
        { step: 'Sink', location: 'src/features/projects/ProjectDescription.tsx:33', detail: 'The HTML string is injected into the DOM.' },
      ],
      reviewChecklist: [
        'Review both the preview and published views.',
        'Confirm that both render the same sanitized content.',
      ],
      blindSpots: ['Email digests also render descriptions; that template lives in another repository.'],
      existingControls: ['sanitizeHtml on the non-preview path.', 'HttpOnly session cookie.', 'CSP present but permissive.'],
      likelihoodNote: 'High. The affected rendering path is the default project view.',
      limitations: ['Source review only.'],
      remediation: {
        summary: 'Always sanitise before returning from renderMarkdown, including the preview branch, and disable raw HTML in the Markdown renderer unless there is a product need for it.',
        tests: [
          'Preview mode removes inline event handlers.',
          'ProjectDescription renders a description with a script tag as inert text.',
        ],
        preventiveControls: ['Remove \'unsafe-inline\' from the CSP.', 'Lint rule: dangerouslySetInnerHTML only with a branded SanitizedHtml type.'],
      },
      confidenceNote: 'High. The regression is a three-line early return.',
    },
    codeEvidence: [
      {
        id: 'ev1',
        label: 'Description component',
        path: 'src/features/projects/ProjectDescription.tsx',
        language: 'tsx',
        startLine: 22,
        code: `export function ProjectDescription({ project }: { project: Project }) {
  const html = useMemo(
    // preview mode keeps typing latency low in the editor
    () => renderMarkdown(project.description ?? '', { preview: true }),
    [project.description],
  )

  if (!project.description) return <EmptyDescription projectId={project.id} />

  return (
    <article
      className="prose"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  )
}`,
        highlight: { startLine: 24, endLine: 35 },
        role: 'sink',
        explanation: 'Stored content is rendered with preview: true and injected as HTML.',
        commitSha: 'c81e5f0',
        verified: true,
        redactions: [],
      },
      {
        id: 'ev2',
        label: 'Markdown renderer',
        path: 'src/lib/markdown.ts',
        language: 'ts',
        startLine: 10,
        code: `const md = new MarkdownIt({
  html: true,
  linkify: true,
  breaks: true,
})

export function renderMarkdown(source: string, options: RenderOptions = {}): string {
  const rendered = md.render(source)

  if (options.preview) {
    // sanitising on every keystroke is too slow
    return rendered
  }

  return sanitizeHtml(rendered, SANITIZE_OPTIONS)
}`,
        highlight: { startLine: 19, endLine: 22 },
        role: 'root_control',
        explanation: 'The preview branch skips the sanitiser. This is the control that is missing for stored content.',
        commitSha: 'c81e5f0',
        verified: true,
        redactions: [],
      },
      {
        id: 'ev3',
        label: 'Project update API',
        path: 'src/features/projects/api.ts',
        language: 'ts',
        startLine: 38,
        code: `const updateProjectBody = z.object({
  name: z.string().min(1).max(120).optional(),
  description: z.string().max(20_000).optional(),
})

export async function updateProject(id: string, input: unknown, actor: Member) {
  const body = updateProjectBody.parse(input)
  assertCanEdit(actor, id)
  return projects.update(id, body)
}`,
        highlight: { startLine: 40, endLine: 46 },
        role: 'entrypoint',
        explanation: 'Any member who can edit the project can store arbitrary description text.',
        commitSha: 'c81e5f0',
        verified: true,
        redactions: [],
      },
    ],
    observations: [
      { scan: 'scn_1183', title: 'Unsanitised Markdown HTML in project description' },
      { scan: 'scn_1200', basis: 'fingerprint' },
    ],
    events: [
      { at: '2026-11-20T11:00:00Z', axis: 'workflow', from: 'new', to: 'triaged', by: 'u_priya' },
      { at: '2026-11-20T11:00:20Z', axis: 'owner', from: 'Unassigned', to: 'Priya Venkat', by: 'u_priya' },
      { at: '2026-11-24T16:45:00Z', axis: 'workflow', from: 'triaged', to: 'closed', toCloseReason: 'fixed', by: 'u_priya', note: 'Sanitiser added in #1871.' },
      { at: '2026-11-30T06:36:00Z', axis: 'detection', from: 'persisting', to: 'not_observed', note: 'Weekly scan scn_1192 reviewed the location and did not report this finding.' },
      { at: '2026-12-02T09:57:40Z', axis: 'detection', from: 'not_observed', to: 'reopened', note: 'Detected again by scn_1200 at commit c81e5f0.' },
      { at: '2026-12-02T09:57:41Z', axis: 'workflow', from: 'closed', fromCloseReason: 'fixed', to: 'triaged', note: 'Reopened automatically because a closed finding was detected again.' },
    ],
  },

  // ── 6. CI: pull_request_target with secrets ───────────────────────────────
  {
    id: 'fnd_0157',
    repo: 'infra',
    ruleId: 'ci.untrusted-code-with-secrets',
    anchor: 'workflows/preview.deploy-preview',
    category: 'CI/CD supply chain',
    cwe: ['CWE-829', 'CWE-94'],
    title: 'CI workflow runs pull request code with deploy credentials',
    summary: [
      'The preview workflow is triggered by pull_request_target, checks out the head of the pull request and runs its install and build scripts. Jobs triggered this way receive repository secrets, so code from a fork runs with the cloud deploy role and a registry token.',
      'Anyone who can open a pull request can read those credentials by changing a build script. The deploy role can update every preview and staging stack.',
    ],
    severity: { level: 'critical', rationale: 'Unauthenticated external contributors can obtain deploy credentials.' },
    confidence: { level: 'high', rationale: 'Trigger, checkout ref and secret usage are all explicit in one file.' },
    likelihood: { level: 'medium', why: 'The repository is internal, so the attacker must be able to open a pull request; all 300 organisation members can.' },
    locations: [
      { path: '.github/workflows/preview.yml', startLine: 3, endLine: 5, role: 'entrypoint' },
      { path: '.github/workflows/preview.yml', startLine: 18, endLine: 22, role: 'root_control' },
      { path: '.github/workflows/preview.yml', startLine: 27, endLine: 36, role: 'sink' },
    ],
    workflow: 'new',
    detection: 'persisting',
    owner: 'u_tomas',
    validation: {
      status: 'confirmed',
      method: 'source_review',
      summary: 'Confirmed by both engines. The workflow has no approval gate and no path or author filter.',
      assertions: [
        'Trigger is pull_request_target without a types or branches filter.',
        'actions/checkout uses github.event.pull_request.head.sha.',
        'make preview runs scripts from the checked-out tree with AWS and registry credentials in the environment.',
      ],
      counterEvidence: ['Repository settings may require approval for first-time contributors; settings are not in the repository.'],
      limitations: ['Role permissions were read from terraform/iam/deploy-role.tf at the same commit, not from the cloud account.'],
    },
    analysis: {
      rootCause:
        'The workflow uses pull_request_target so that it can comment on pull requests from forks, then checks out the pull request head instead of the base. That combination runs untrusted code in a privileged context. The secrets are exported at job level, so every step, including the build, can read them.',
      impact:
        'An attacker obtains short-lived credentials for the deploy role and a long-lived registry token. With these they can replace images used by staging, read Terraform state for preview stacks and pivot to anything the deploy role can assume.',
      preconditions: ['Ability to open a pull request against the repository.'],
      reachability: {
        attacker: 'Any contributor who can open a pull request',
        entrypoint: 'pull_request_target event',
        preconditions: 'None; the job starts automatically',
        source: 'Files in the pull request head (Makefile, package scripts)',
        sink: 'run: make preview with secrets in env',
        outcome: 'Arbitrary code execution with deploy credentials',
      },
      dataFlow: [
        { step: 'Trigger', location: '.github/workflows/preview.yml:4', detail: 'pull_request_target runs in the context of the base repository.' },
        { step: 'Checkout', location: '.github/workflows/preview.yml:21', detail: 'The pull request head commit is checked out.' },
        { step: 'Secrets', location: '.github/workflows/preview.yml:12', detail: 'AWS role and registry token are set as job-level env.' },
        { step: 'Sink', location: '.github/workflows/preview.yml:34', detail: 'make preview executes scripts from the untrusted tree.' },
      ],
      reviewChecklist: [
        'Confirm that pull request builds run without deployment permissions.',
        'Check that the deployment job accepts only approved artifacts.',
      ],
      blindSpots: ['Organisation-level Actions settings (fork approval, secret access) are not visible in the repository.'],
      existingControls: ['OIDC is used for the AWS role, so the cloud credentials are short-lived.', 'Branch protection on main.'],
      likelihoodNote: 'Medium. The attack is well known and trivial, limited by who can open pull requests.',
      limitations: ['Source review only. No workflow run was triggered.'],
      remediation: {
        summary: 'Split the workflow: build the pull request with the pull_request trigger and no secrets, upload the artefact, then deploy from a workflow_run job that checks out only the base repository. Move secrets from job level to the single deploy step.',
        tests: [
          'Fork builds run without deployment credentials.',
          'The deploy job fails when the artefact checksum does not match the build job output.',
        ],
        preventiveControls: [
          'Require approval for all outside contributors in organisation settings.',
          'Add a policy check that rejects pull_request_target together with a head checkout.',
          'Scope the deploy role to preview stacks only.',
        ],
      },
      confidenceNote: 'High. Reported independently by two engines with the same anchor.',
    },
    codeEvidence: [
      {
        id: 'ev1',
        label: 'Preview workflow',
        path: '.github/workflows/preview.yml',
        language: 'yaml',
        startLine: 1,
        code: `name: preview

on:
  pull_request_target:

permissions:
  contents: read
  id-token: write
  pull-requests: write

env:
  AWS_ROLE_ARN: \${{ secrets.DEPLOY_ROLE_ARN }}
  REGISTRY_TOKEN: \${{ secrets.REGISTRY_TOKEN }}

jobs:
  deploy-preview:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with:
          ref: \${{ github.event.pull_request.head.sha }}

      - uses: aws-actions/configure-aws-credentials@v4
        with:
          role-to-assume: \${{ env.AWS_ROLE_ARN }}
          aws-region: eu-central-1

      - name: Build and deploy preview
        run: |
          echo "$REGISTRY_TOKEN" | docker login registry.acme.example -u ci --password-stdin
          make deps
          make preview PR=\${{ github.event.number }}

      - name: Comment URL
        run: ./scripts/comment-preview-url.sh`,
        highlight: { startLine: 19, endLine: 33 },
        role: 'sink',
        explanation: 'Head checkout (lines 19–21) followed by make targets from that tree (lines 31–33), with secrets in the job environment (lines 11–13).',
        commitSha: '4be07d1',
        verified: true,
        redactions: [],
      },
      {
        id: 'ev2',
        label: 'Makefile preview target',
        path: 'Makefile',
        language: 'make',
        startLine: 14,
        code: `deps:
	npm ci --prefix tools/preview

preview: deps
	node tools/preview/build.js --pr $(PR)
	docker build -t registry.acme.example/preview:pr-$(PR) .
	docker push registry.acme.example/preview:pr-$(PR)
	terraform -chdir=terraform/preview apply -auto-approve -var pr=$(PR)`,
        highlight: { startLine: 17, endLine: 21 },
        role: 'context',
        explanation: 'Everything the target runs comes from the pull request tree, including npm lifecycle scripts.',
        commitSha: '4be07d1',
        verified: true,
        redactions: [],
      },
    ],
    observations: [
      { scan: 'scn_1189', title: 'pull_request_target workflow executes PR head with secrets' },
      { scan: 'scn_1193', basis: 'fingerprint' },
    ],
    events: [
      { at: '2026-11-27T11:02:00Z', axis: 'owner', from: 'Unassigned', to: 'Tomás Ibarra', by: 'u_tomas' },
    ],
  },
]
