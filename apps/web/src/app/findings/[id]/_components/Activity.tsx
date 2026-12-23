import type { ReactNode } from 'react'
import { useSearchParams } from 'react-router'
import { Bot, ShieldHalf } from 'lucide-react'
import { useActor } from '@/data/profile'
import type { Finding, FindingEvent } from '@/data/types'
import { Segmented } from '@/components/controls'
import { SectionCard } from '@/components/page'
import { UserAvatar } from '@/components/UserAvatar'
import { Button } from '@/components/ui/button'
import { formatClock, formatFullDate, formatShortDate } from '@/lib/format'
import { useUpdateParams } from '@/lib/url'
import { ACTOR_FILTERS, ACTOR_KIND, describeEvent, parseActorFilter, type ActorFilter } from '../_lib/activity'

const ACTOR_EMPTY: Record<ActorFilter, string> = {
  all: 'Nothing has happened to this finding yet.',
  user: 'Nobody has changed this finding yet.',
  system: 'Vigilia Board has not changed this finding on its own.',
  engine: 'No engine has reported this finding.',
}

/** Who changed what, newest first: people, Vigilia Board itself, and the engines that reported it. Filtered by `?activity=`. */
export function Activity({ finding: f }: { finding: Finding }) {
  const [sp] = useSearchParams()
  const update = useUpdateParams()
  const filter = parseActorFilter(sp.get('activity'))
  const setFilter = (v: ActorFilter) => update({ activity: v === 'all' ? null : v })
  const count = (v: ActorFilter) => (v === 'all' ? f.events.length : f.events.filter((e) => e.actorType === v).length)
  // Reversed before the (stable) sort, so of two events at the same time the one added later comes first:
  // every change made in this tab is stamped NOW, and one action can add two events.
  const rows = f.events
    .filter((e) => filter === 'all' || e.actorType === filter)
    .reverse()
    .sort((a, b) => b.at.localeCompare(a.at))

  return (
    <SectionCard
      title="Activity"
      meta={f.events.length}
      flush
    >
      <div className="finding-activity overflow-x-auto px-card pt-4">
        <Segmented label="Show activity by" options={ACTOR_FILTERS.map((a) => ({ ...a, count: count(a.value) }))} value={filter} onChange={setFilter} />
      </div>
      {rows.length === 0 ? (
        <div className="flex flex-col items-center gap-1 px-card py-8 text-center text-sm text-fg-muted">
          {ACTOR_EMPTY[filter]}
          {filter !== 'all' && <Button variant="link" onClick={() => setFilter('all')}>Show all activity</Button>}
        </div>
      ) : (
        <ol className="flex flex-col px-card py-4">
          {rows.map((e) => (
            <li key={e.id} className="group relative pb-5 text-sm last:pb-0">
              <span aria-hidden className="absolute top-6 bottom-0 left-3 border-l border-line group-last:hidden" />
              <div className="flex flex-wrap items-start justify-between gap-2">
                <Actor event={e} />
                <time className="ml-auto text-xs text-fg-muted tnum" dateTime={e.at} title={formatFullDate(e.at)}>
                  {formatShortDate(e.at)}, {formatClock(e.at)}
                </time>
              </div>
              <div className="mt-1 pl-8">
                <Change event={e} />
                {e.note && <p className="mt-1 text-fg-muted">{e.note}</p>}
              </div>
            </li>
          ))}
        </ol>
      )}
    </SectionCard>
  )
}

function Actor({ event: e }: { event: FindingEvent }) {
  const user = useActor(e.actorId, e.actor)
  const mark: Record<FindingEvent['actorType'], ReactNode> = {
    user: user ? <UserAvatar user={user} /> : <IconMark icon={ShieldHalf} />,
    system: <img src="/vigiliaboard.svg" alt="" className="size-6 shrink-0" />,
    engine: <IconMark icon={Bot} />,
  }
  return (
    <div className="flex min-w-0 items-center gap-2">
      {mark[e.actorType]}
      <div className="flex min-w-0 flex-wrap items-center gap-x-2">
        <span className="max-w-full truncate text-sm font-strong" title={e.actor}>{e.actor}</span>
        <span className="text-xs text-fg-subtle">{ACTOR_KIND[e.actorType]}</span>
      </div>
    </div>
  )
}

function IconMark({ icon: Icon }: { icon: typeof Bot }) {
  return (
    <span aria-hidden className="inline-flex size-6 shrink-0 items-center justify-center rounded-pill bg-raised text-fg-muted">
      <Icon className="size-icon" />
    </span>
  )
}

function Change({ event }: { event: FindingEvent }) {
  const c = describeEvent(event)
  switch (c.kind) {
    case 'line':
      return <span>{c.text}</span>
    case 'kept':
      return (
        <span>
          <span className="text-fg-muted">{c.axis}</span> kept at <span className="font-medium">{c.value}</span>
        </span>
      )
    case 'move':
      return (
        <span>
          <span className="text-fg-muted">{c.axis}</span> {c.from && <span>{c.from} → </span>}
          <span className="font-medium">{c.to}</span>
        </span>
      )
  }
}
