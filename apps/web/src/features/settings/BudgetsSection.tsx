import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { Check } from 'lucide-react'
import { TODAY, builtInEnginesSupported, engines, repositoryById } from '@/data/base'
import { CAPABILITY_SUPPORT, SCAN_STATUS } from '@/data/display'
import { usageBy, usageTotals, type Cost } from '@/data/metrics'
import { useScans } from '@/data/store'
import { usageRecords } from '@/data/usage'
import { ToneBadge } from '@/components/badges'
import { ErrorText } from '@/components/form'
import { SectionCard } from '@/components/page'
import { Cell, KeyValueTable, Row, Table, TableCard } from '@/components/table'
import { Button } from '@/components/ui'
import { formatShortDate, formatUsd } from '@/lib/format'
import { inScope, useRepoScope } from '@/lib/scope'
import { useUnsavedSettings } from '@/lib/unsaved'
import { useAppHref } from '@/lib/url'
import { saveBudgets, useSettings, type BudgetScope, type Budgets } from '@/data/settings'
import { ALERT_RATIO, BUDGET, BUDGET_SCOPES, capabilityOf } from './data'
import { countLabel, Meter, MoneyInput } from './parts'

/** The first day of the mock month, "2026-12-01". */
const MONTH_START = `${TODAY.slice(0, 8)}01`
/** "Dec 1–2" */
const MONTH_SO_FAR = `${formatShortDate(MONTH_START)}–${Number(TODAY.slice(8))}`

// ── Draft limits ────────────────────────────────────────────────────────────

type Draft = Record<BudgetScope, string>

const toDraft = (b: Budgets): Draft => ({ scan: b.scan.toFixed(2), repository: b.repository.toFixed(2), workspace: b.workspace.toFixed(2) })

const AMOUNT = /^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/

/** The limits the draft asks for, or why each one cannot be saved. Each limit must fit inside the next wider one. */
function readDraft(draft: Draft): { values: Partial<Budgets>; errors: Partial<Record<BudgetScope, string>> } {
  const values: Partial<Budgets> = {}
  const errors: Partial<Record<BudgetScope, string>> = {}
  for (const s of BUDGET_SCOPES) {
    const text = draft[s].trim()
    if (!AMOUNT.test(text)) {
      errors[s] = 'Enter an amount in US dollars, such as 25.50 or 1,000.00.'
      continue
    }
    const decimal = text.replaceAll(',', '').replace(/^0+(?=\d)/, '')
    const [dollars, cents = ''] = decimal.split('.')
    const expected = `${dollars}.${cents.padEnd(2, '0')}`
    const amount = Number(decimal)
    if (amount === 0) errors[s] = 'Enter more than $0.'
    else if (amount.toFixed(2) !== expected || formatUsd(amount).replace(/[$,]/g, '') !== expected) {
      errors[s] = 'Enter a smaller amount that can be saved exactly.'
    } else values[s] = amount
  }
  BUDGET_SCOPES.slice(0, -1).forEach((s, i) => {
    const wider = BUDGET_SCOPES[i + 1]!
    const v = values[s]
    const w = values[wider]
    if (v !== undefined && w !== undefined && v > w) errors[s] = `Must not be more than the ${BUDGET[wider].noun} (${formatUsd(w)}).`
  })
  return { values, errors }
}

// ── Spend this month ────────────────────────────────────────────────────────

interface Spend {
  cost: Cost
  /** What the amount belongs to: the largest scan, the highest repository. */
  subject: ReactNode
}

/** The month's spend each limit is measured against, under the repository scope (the workspace limit ignores scope). */
function useSpend(scope: string | null): Record<BudgetScope, Spend | null> {
  const href = useAppHref()
  const month = usageRecords.filter((r) => r.date >= MONTH_START)
  const scans = inScope(useScans(), scope).filter((s) => s.queuedAt >= MONTH_START)
  const largest = scans
    .filter((s) => s.costUsd !== null)
    .sort((a, b) => (b.costUsd ?? 0) - (a.costUsd ?? 0))[0]
  const top = scope ? null : usageBy(month, 'repository')[0]
  const scopedName = scope ? (repositoryById(scope)?.fullName ?? scope) : null

  return {
    scan: largest
      ? {
          cost: { usd: largest.costUsd ?? 0, pending: 0 },
          subject: (
            <>
              Largest:{' '}
              <Link to={href(`/scans/${largest.id}`)} className="hover:text-fg hover:underline">
                {largest.name}
              </Link>
              {largest.status === 'budget_exhausted' && ` · ${SCAN_STATUS.budget_exhausted.label}`}
            </>
          ),
        }
      : scans.length > 0
        ? { cost: { usd: 0, pending: scans.length }, subject: countLabel(scans.length, 'scan') }
        : null,
    repository: scopedName
      ? { cost: usageTotals(inScope(month, scope)).cost, subject: scopedName }
      : top
        ? { cost: top.cost, subject: `Highest: ${top.label}` }
        : null,
    workspace: { cost: usageTotals(month).cost, subject: 'All repositories' },
  }
}

// ── Section ─────────────────────────────────────────────────────────────────

/** Spending limits: per scan, per repository a month, and for the workspace a month, each against this month's spend. */
export function BudgetsSection() {
  const { budgets } = useSettings()
  const scope = useRepoScope()
  const spend = useSpend(scope)
  const [draft, setDraft] = useState<Draft>(() => toDraft(budgets))
  const [saved, setSaved] = useState(false)
  const { values, errors } = readDraft(draft)
  const invalid = Object.keys(errors).length > 0
  const dirty = BUDGET_SCOPES.some((s) => values[s] !== budgets[s])
  useUnsavedSettings('budget', dirty)

  const edit = (s: BudgetScope, text: string) => {
    setDraft((d) => ({ ...d, [s]: text }))
    setSaved(false)
  }
  const save = () => {
    if (invalid) return
    const next = { ...budgets, ...values }
    saveBudgets(next)
    setDraft(toDraft(next))
    setSaved(true)
  }

  return (
    <>
      <p className="text-sm text-fg-muted">
        Compare sample costs for {MONTH_SO_FAR} against your limits. The meter shows a warning at {ALERT_RATIO * 100}%.
        Changes reset when you reload the page.
      </p>

      <TableCard label="Budgets">
        <form
          onSubmit={(e) => {
            e.preventDefault()
            save()
          }}
        >
          <Table className="stack-list budgets" columns={['Budget', 'Limit', 'This month', 'Used']}>
            {BUDGET_SCOPES.map((s) => (
              <BudgetRow
                key={s}
                scope={s}
                draft={draft[s]}
                error={errors[s]}
                limit={values[s] ?? budgets[s]}
                spend={spend[s]}
                onEdit={(text) => edit(s, text)}
              />
            ))}
          </Table>
          <div className="flex flex-wrap items-center gap-2 border-t border-line px-cell-x py-2.5 text-sm">
            <span className="text-fg-muted" role="status">
              {invalid ? (
                'Fix the highlighted limits to save.'
              ) : dirty ? (
                'Unsaved changes. The Used column shows the new limits.'
              ) : saved ? (
                <span className="inline-flex items-center gap-1.5 text-fg">
                  <Check className="size-icon text-success" />
                  Limits saved
                </span>
              ) : null}
            </span>
            <div className="ml-auto flex gap-2">
              <Button
                disabled={!dirty}
                onClick={() => {
                  setDraft(toDraft(budgets))
                  setSaved(false)
                }}
              >
                Discard
              </Button>
              <Button kind="primary" type="submit" disabled={!dirty || invalid}>
                Save limits
              </Button>
            </div>
          </div>
        </form>
      </TableCard>

      {builtInEnginesSupported && <SectionCard title="How each engine keeps to a limit" description="Subscription usage counts at its estimated value in US dollars." flush>
        <div className="px-card py-1">
          <KeyValueTable
            caption="Budget enforcement by engine"
            rows={engines
              .filter((e) => e.installed)
              .map((e) => {
                const cap = capabilityOf(e, 'budgetLimit')
                const support = CAPABILITY_SUPPORT[cap.support]
                return {
                  label: e.name,
                  value: (
                    <span className="flex flex-wrap items-center gap-2">
                      <ToneBadge tone={support.tone}>{support.label}</ToneBadge>
                      {cap.note && <span className="text-fg-muted">{cap.note}</span>}
                    </span>
                  ),
                }
              })}
          />
        </div>
      </SectionCard>}
    </>
  )
}

function BudgetRow({
  scope: s,
  draft,
  error,
  limit,
  spend,
  onEdit,
}: {
  scope: BudgetScope
  draft: string
  error: string | undefined
  /** The limit to measure against: the draft when it is a valid amount, else the saved one. */
  limit: number
  spend: Spend | null
  onEdit: (text: string) => void
}) {
  const ratio = spend ? spend.cost.usd / limit : 0
  /** Every cost so far is still pending: show "Pending", never $0 or 0%. */
  const pendingOnly = !!spend && spend.cost.pending > 0 && spend.cost.usd === 0
  const amount = !spend ? null : pendingOnly ? 'Pending' : formatUsd(spend.cost.usd)
  return (
    <Row>
      <Cell className="w-64 align-top">
        <div className="font-medium text-fg">{BUDGET[s].label}</div>
        <div className="mt-0.5 text-xs text-fg-subtle">{BUDGET[s].about}</div>
      </Cell>
      <Cell data-label="Limit" className="w-48 align-top">
        <MoneyInput label={`${BUDGET[s].label} limit in US dollars`} value={draft} error={!!error} onChange={(e) => onEdit(e.target.value)} />
        {error && <ErrorText className="mt-1.5">{error}</ErrorText>}
      </Cell>
      <Cell data-label="This month" className="align-top">
        {amount === null ? (
          <span className="text-sm text-fg-subtle">{s === 'scan' ? 'No scan this month' : 'No usage this month'}</span>
        ) : (
          <>
            <div className="text-sm tnum">
              {amount}
              {spend && spend.cost.pending > 0 && spend.cost.usd > 0 && <span className="text-xs text-fg-subtle"> + pending</span>}
            </div>
            <div className="mt-0.5 text-xs text-fg-subtle">{spend?.subject}</div>
          </>
        )}
      </Cell>
      <Cell data-label="Used" className="w-80 align-top">
        {spend && !pendingOnly && (
          <div className="flex flex-col gap-1.5 pt-1">
            <Meter ratio={ratio} alertAt={ALERT_RATIO} label={`${BUDGET[s].label} used`} />
            <div className="flex items-center gap-2 text-xs text-fg-muted tnum">
              {Math.round(ratio * 100)}% of {formatUsd(limit)}
              {ratio >= 1 ? <ToneBadge tone="danger">Limit reached</ToneBadge> : ratio >= ALERT_RATIO && <ToneBadge tone="warning">Near limit</ToneBadge>}
            </div>
          </div>
        )}
      </Cell>
    </Row>
  )
}
