import { Radar, SearchX } from 'lucide-react'
import { EmptyState } from '@/components/page'
import { Button } from '@/components/ui/button'
import { activeFilterCount, type ScansQuery } from '../_lib/model'

export function ScansEmpty({
  query,
  scopeName,
  scopedCount,
  onClear,
  onNewScan,
}: {
  query: ScansQuery
  scopeName: string
  scopedCount: number
  onClear: () => void
  onNewScan: (() => void) | null
}) {
  if (scopedCount === 0) {
    return (
      <EmptyState
        testId="empty-no-scans"
        icon={Radar}
        title="No scans yet"
        body={`Nothing has scanned ${scopeName} yet.`}
        action={onNewScan && <Button variant="link" onClick={onNewScan}>Start a scan</Button>}
      />
    )
  }
  const narrowing = [
    query.q !== '' && 'this search',
    query.method !== 'all' && 'this scan type',
    activeFilterCount(query.selected) > 0 && 'these filters',
  ].filter((x) => typeof x === 'string')
  return (
    <EmptyState
      testId="empty-no-match"
      icon={SearchX}
      title="No scans match"
      body={`No scan in ${scopeName} matches ${narrowing.join(' and ') || 'this view'}.`}
      action={<Button variant="link" onClick={onClear}>Clear search and filters</Button>}
    />
  )
}
