import { browserPreference } from '@/lib/browserPreference'
import { currentUser, userById, users } from './base'
import type { User } from './types'

export type Profile = { name: string; email: string; photo: string | null }

const defaults: Profile = { name: currentUser.name, email: 'mika@acme.example', photo: null }
const account = browserPreference<Profile>('vigiliaboard.profile', defaults, ({ name, email, photo }) => {
  if (typeof name !== 'string' || !name.trim() || typeof email !== 'string' || !/^[^\s@]+@[^\s@]+$/.test(email)) return defaults
  const isPng = typeof photo === 'string' && /^data:image\/png;base64,iVBORw0KGgo[A-Za-z0-9+/]+={0,2}$/.test(photo)
  return { name, email, photo: isPng ? photo : null }
})

export const useProfile = account.useValue
export const saveProfile = account.save

export function initialsFor(name: string): string {
  const [first = '', ...rest] = name.trim().split(/\s+/)
  const last = rest.at(-1)
  const letters = last ? [Array.from(first)[0], Array.from(last)[0]].join('') : first
  return Array.from(letters.toUpperCase()).slice(0, 2).join('')
}

function asUser({ name, photo }: Profile): User {
  return { id: currentUser.id, name, initials: initialsFor(name), photo }
}

export const getCurrentUser = (): User => asUser(account.get())
export const useCurrentUser = (): User => asUser(useProfile())

export function useUsers(): User[] {
  const me = useCurrentUser()
  return users.map((user) => user.id === me.id ? me : user)
}

export function useUser(id: string | null | undefined): User | undefined {
  const me = useCurrentUser()
  return id === me.id ? me : userById(id)
}

export function useActor(id: string | undefined, name: string): User | undefined {
  const user = useUser(id)
  return user ? { ...user, name, initials: initialsFor(name) } : users.find((u) => u.name === name)
}
