import type { User } from '@/data/types'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'

export function UserAvatar({ user }: { user: User }) {
  return (
    <Avatar size="sm" aria-hidden data-avatar={user.id} title={user.name}>
      {user.photo && <AvatarImage src={user.photo} alt="" />}
      <AvatarFallback className="bg-transparent font-medium text-current">{user.initials}</AvatarFallback>
    </Avatar>
  )
}
