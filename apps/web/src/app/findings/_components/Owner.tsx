import { UserRound } from 'lucide-react'
import { useUser } from '@/data/profile'
import type { Finding } from '@/data/types'
import { UserAvatar } from '@/components/UserAvatar'

export function Owner({ finding }: { finding: Finding }) {
  const owner = useUser(finding.state.ownerId)
  return owner ? (
    <span className="flex items-center gap-2">
      <UserAvatar user={owner} />
      <span className="max-w-36 truncate" title={owner.name}>{owner.name}</span>
    </span>
  ) : (
    <span className="flex items-center gap-2 text-fg-subtle">
      <span className="inline-flex size-6 items-center justify-center rounded-full border border-dashed border-line-strong">
        <UserRound className="size-3.5" />
      </span>
      Unassigned
    </span>
  )
}
