import { CLOSE_REASONS, CLOSE_REASON_LABEL, STAGE_COLOR, STAGE_LABEL, type Stage } from '@/data/display'
import { countByStage } from '@/data/metrics'
import type { Finding } from '@/data/types'
import { Segmented } from '@/components/controls'
import { SectionCard } from '@/components/page'
import { plural } from '@/lib/format'
import { PERIOD_OPTIONS, detectedIn, periodDays, type Period } from '../../_lib/overview'

/** The four stages a finding moves through. Closed (other) stands apart, beside them. */
const FLOW: readonly Stage[] = ['new', 'triaged', 'in_progress', 'fixed']

const STAGE_HINT: Partial<Record<Stage, string>> = {
  in_progress: 'Includes Awaiting verification',
}

/**
 * New / Triaged / In progress / Fixed for the findings first detected in the
 * period, a thin bar of how they split, and Closed (other) beside them.
 */
export function FindingStatusSection({
  findings,
  period,
  onPeriod,
}: {
  findings: readonly Finding[]
  period: Period
  onPeriod: (period: Period) => void
}) {
  const cohort = detectedIn(findings, period)
  const counts = countByStage(cohort)
  const days = periodDays(period)
  const flowTotal = FLOW.reduce((n, s) => n + counts[s], 0)
  const reasons = CLOSE_REASONS.filter((r) => r !== 'fixed')
    .map((r) => ({ reason: r, count: cohort.filter((f) => f.state.workflow === 'closed' && f.state.closeReason === r).length }))
    .filter((r) => r.count > 0)

  return (
    <SectionCard
      title="Finding status"
      description={
        days === null ? 'Every finding, by where it is now.' : `Findings first detected in the last ${days} days, by where they are now.`
      }
      aside={<Segmented label="Period" options={PERIOD_OPTIONS} value={period} onChange={onPeriod} />}
    >
      <div className="flex flex-col gap-card md:flex-row">
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <dl className="grid grid-cols-2 gap-card sm:grid-cols-4">
            {FLOW.map((s) => (
              <StageFigure key={s} stage={s} count={counts[s]} />
            ))}
          </dl>
          {cohort.length === 0 ? (
            <p className="text-xs text-fg-subtle">
              {days === null ? 'No findings yet.' : `No finding was first detected in the last ${days} days.`}
            </p>
          ) : (
            <StageBar counts={counts} total={flowTotal} />
          )}
        </div>
        <dl className="flex shrink-0 flex-col gap-1 border-line md:w-48 md:border-l md:pl-card">
          <dt className="flex items-center gap-1.5 text-xs font-medium text-fg-muted">
            <span aria-hidden className="size-2 shrink-0 rounded-full" style={{ background: STAGE_COLOR.closed_other }} />
            {STAGE_LABEL.closed_other}
          </dt>
          <dd className={counts.closed_other === 0 ? 'text-xl font-heading text-fg-subtle' : 'text-xl font-heading'}>{counts.closed_other}</dd>
          {reasons.length > 0 && (
            <dd className="flex flex-col text-xs text-fg-subtle">
              {reasons.map((r) => (
                <span key={r.reason}>
                  {r.count} {CLOSE_REASON_LABEL[r.reason].toLowerCase()}
                </span>
              ))}
            </dd>
          )}
        </dl>
      </div>
    </SectionCard>
  )
}

function StageFigure({ stage, count }: { stage: Stage; count: number }) {
  return (
    <div className="flex flex-col gap-1" title={STAGE_HINT[stage]}>
      <dt className="flex items-center gap-1.5 text-xs font-medium text-fg-muted">
        <span aria-hidden className="size-2 shrink-0 rounded-full" style={{ background: STAGE_COLOR[stage] }} />
        {STAGE_LABEL[stage]}
      </dt>
      <dd className={count === 0 ? 'text-xl font-heading text-fg-subtle' : 'text-xl font-heading'}>{count}</dd>
    </div>
  )
}

/** One thin bar split by stage, no text on it: the figures above carry the numbers. A stage at zero draws nothing. */
function StageBar({ counts, total }: { counts: Record<Stage, number>; total: number }) {
  const parts = FLOW.filter((s) => counts[s] > 0)
  const describe = (s: Stage) => `${STAGE_LABEL[s]}: ${plural(counts[s], 'finding')} (${Math.round((counts[s] / total) * 100)}%)`
  return (
    <div role="img" aria-label={`Split by stage. ${parts.map(describe).join(', ')}`} className="flex h-2 gap-0.5">
      {parts.map((s) => (
        <span
          key={s}
          title={describe(s)}
          className="h-full first:rounded-l-pill last:rounded-r-pill"
          style={{ flex: `${counts[s]} 1 0`, background: STAGE_COLOR[s] }}
        />
      ))}
    </div>
  )
}
