import { Inbox, SearchX } from 'lucide-react'
import { EmptyState } from '@/components/page'
import { Button } from '@/components/ui/button'
import { plural } from '@/lib/format'
import { activeFilterCount, type FindingsQuery } from '@/features/findings/model'

export function FindingsEmpty({
  query,
  allCount,
  onViewAll,
  onClear,
}: {
  query: FindingsQuery
  allCount: number
  onViewAll: () => void
  onClear: () => void
}) {
  const narrowed = query.q !== '' || activeFilterCount(query.selected) > 0
  if (query.view === 'open' && allCount > 0) {
    return (
      <EmptyState
        testId="empty-no-open"
        icon={Inbox}
        title="No open findings"
        body={
          narrowed
            ? `${plural(allCount, 'closed finding')} ${allCount === 1 ? 'matches' : 'match'} your search and filters.`
            : 'Every finding in this scope is closed.'
        }
        action={<Button variant="link" onClick={onViewAll}>View all findings</Button>}
      />
    )
  }
  return (
    <EmptyState
      testId="empty-no-match"
      icon={SearchX}
      title="No findings match"
      body={narrowed ? 'Nothing matches this search and these filters.' : 'No scan has reported a finding in this scope yet.'}
      action={narrowed && <Button variant="link" onClick={onClear}>Clear search and filters</Button>}
    />
  )
}
