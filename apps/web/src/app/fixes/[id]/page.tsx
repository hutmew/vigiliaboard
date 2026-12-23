import { useParams } from 'react-router'
import { useFindings, useFix } from '@/data/store'
import { FixStateBadge } from '@/components/badges'
import { NotFound, PageHeader, SectionCard } from '@/components/page'
import { formatAgo, formatFullDate } from '@/lib/format'
import { fixItem } from '@/features/fixes/model'
import { FixActions } from './_components/FixActions'
import { FixStatus } from './_components/FixStatus'
import { FixChanges } from './_components/FixChanges'
import { AffectedFindings } from './_components/AffectedFindings'

export default function FixDetailPage() {
  const { id } = useParams()
  const fix = useFix(id)
  const findings = useFindings()
  if (!fix) return <NotFound what={`Fix ${id ?? ''}`.trim()} />
  const item = fixItem(fix, new Map(findings.map((f) => [f.id, f])))

  return (
    <div className="flex flex-col gap-section">
      <PageHeader
        title={fix.title}
        aside={<FixStateBadge state={fix.status} />}
        description={
          <>
            <span className="font-mono">{fix.id}</span> <span aria-hidden>·</span> Started {formatFullDate(fix.createdAt)} <span aria-hidden>·</span> Updated{' '}
            {formatAgo(fix.updatedAt)}
          </>
        }
        actions={<FixActions item={item} />}
      />

      <FixStatus fix={fix} />

      <SectionCard title="Summary">
        <p className="text-sm text-fg">{fix.summary}</p>
        {fix.summaryPoints.length > 0 && (
          <ul className="mt-2 flex list-disc flex-col gap-1 pl-5 text-sm text-fg-muted marker:text-fg-subtle">
            {fix.summaryPoints.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        )}
      </SectionCard>

      <FixChanges fix={fix} />

      <AffectedFindings item={item} />
    </div>
  )
}
