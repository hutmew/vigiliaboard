import type { ComponentProps } from 'react'
import { ToneBadge } from '@/components/badges'
import { ErrorText } from '@/components/form'
import { Input } from '@/components/ui/input'
import { TableCell, TableRow } from '@/components/ui/table'
import type { BudgetScope } from '@/data/settings'
import { cn } from '@/lib/utils'
import { formatUsd } from '@/lib/format'
import { ALERT_RATIO, BUDGET } from './_lib/limits'
import type { Spend } from './_lib/useSpend'

export function BudgetRow({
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
    <TableRow>
      <TableCell className="whitespace-normal w-64 align-top">
        <div className="font-medium text-fg">{BUDGET[s].label}</div>
        <div className="mt-0.5 text-xs text-fg-subtle">{BUDGET[s].about}</div>
      </TableCell>
      <TableCell data-label="Limit" className="whitespace-normal w-48 align-top">
        <MoneyInput label={`${BUDGET[s].label} limit in US dollars`} value={draft} error={!!error} onChange={(e) => onEdit(e.target.value)} />
        {error && <ErrorText className="mt-1.5">{error}</ErrorText>}
      </TableCell>
      <TableCell data-label="This month" className="whitespace-normal align-top">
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
      </TableCell>
      <TableCell data-label="Used" className="whitespace-normal w-80 align-top">
        {spend && !pendingOnly && (
          <div className="flex flex-col gap-1.5 pt-1">
            <Meter ratio={ratio} alertAt={ALERT_RATIO} label={`${BUDGET[s].label} used`} />
            <div className="flex items-center gap-2 text-xs text-fg-muted tnum">
              {Math.round(ratio * 100)}% of {formatUsd(limit)}
              {ratio >= 1 ? <ToneBadge tone="danger">Limit reached</ToneBadge> : ratio >= ALERT_RATIO && <ToneBadge tone="warning">Near limit</ToneBadge>}
            </div>
          </div>
        )}
      </TableCell>
    </TableRow>
  )
}

/** A dollar amount input for a table cell. `label` is its accessible name. */
export function MoneyInput({ label, error, ...input }: Omit<ComponentProps<'input'>, 'aria-label'> & { label: string; error?: boolean }) {
  return (
    <span className="relative flex w-32 items-center">
      <span aria-hidden className="pointer-events-none absolute left-2.5 text-sm text-fg-subtle">
        $
      </span>
      <Input
        type="text"
        inputMode="decimal"
        aria-label={label}
        aria-invalid={error || undefined}
        className="pl-6 text-right tnum"
        {...input}
      />
    </span>
  )
}

/** How much of a limit is used: a thin bar that turns warning at `alertAt` and danger at the limit. */
export function Meter({ ratio, alertAt, label }: { ratio: number; alertAt: number; label: string }) {
  const tone = ratio >= 1 ? 'bg-danger' : ratio >= alertAt ? 'bg-warning' : 'bg-primary'
  const percent = Math.round(ratio * 100)
  return (
    <span
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.min(100, percent)}
      aria-valuetext={`${percent}%`}
      className="block h-1.5 w-full overflow-hidden rounded-pill bg-line"
    >
      <span className={cn('block h-full rounded-pill', tone)} style={{ width: `${Math.min(1, ratio) * 100}%` }} />
    </span>
  )
}
