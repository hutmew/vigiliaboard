import { Card } from '@/components/ui/card'
import type { ReactNode } from 'react'
import { CLOSE_REASON_LABEL, DETECTION_LABEL, FIX_STATUS_LABEL, VALIDATION_LABEL, VALIDATION_METHOD_LABEL } from '@/data/display'
import type { Finding } from '@/data/types'
import { WorkflowIcon } from '@/components/badges'
import { TextLink } from '@/components/TextLink'
import { cn } from '@/lib/utils'
import { useAppHref } from '@/lib/url'
import { DETECTION_HINT, FIX_HINT, VALIDATION_HINT, WORKFLOW_HINT, workflowText } from '../_lib/workflow'

/** The four state axes side by side, each with its value and what it means. */
export function StateBand({ finding: f }: { finding: Finding }) {
  const href = useAppHref()
  const s = f.state
  const closeHint = s.workflow === 'closed' ? (s.closeNote ?? (s.closeReason && CLOSE_REASON_LABEL[s.closeReason])) : null
  const axes: { label: string; value: ReactNode; hint: ReactNode }[] = [
    {
      label: 'Workflow',
      value: (
        <span className="flex items-center gap-2">
          <WorkflowIcon workflow={s.workflow} />
          {workflowText(f)}
        </span>
      ),
      hint: closeHint ?? WORKFLOW_HINT[s.workflow],
    },
    { label: 'Detection', value: DETECTION_LABEL[s.detection], hint: DETECTION_HINT[s.detection] },
    {
      label: 'Validation',
      value: (
        <span>
          {VALIDATION_LABEL[f.validation.status]}
          <span className="font-regular text-fg-muted"> · {VALIDATION_METHOD_LABEL[f.validation.method]}</span>
        </span>
      ),
      hint: VALIDATION_HINT[f.validation.status],
    },
    {
      label: 'Fix',
      value: (
        <span className="flex flex-wrap items-baseline gap-2">
          {FIX_STATUS_LABEL[s.fixStatus]}
          {f.fixId && (
            <TextLink to={href(`/fixes/${f.fixId}`)} className="font-mono text-xs">
              {f.fixId}
            </TextLink>
          )}
        </span>
      ),
      hint: FIX_HINT[s.fixStatus],
    },
  ]
  return (
    <Card role="region" aria-label="State" className="finding-states grid grid-cols-4 gap-0 py-0">
      {axes.map((a, i) => (
        <div key={a.label} className={cn('flex min-w-0 flex-col gap-1.5 px-card py-4', i > 0 && 'border-l border-line')}>
          <span className="label-caps">{a.label}</span>
          <span className="text-md font-strong">{a.value}</span>
          <span className="line-clamp-2 text-xs text-fg-muted" title={typeof a.hint === 'string' ? a.hint : undefined}>
            {a.hint}
          </span>
        </div>
      ))}
    </Card>
  )
}
