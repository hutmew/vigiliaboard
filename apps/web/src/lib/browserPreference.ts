import { useSyncExternalStore } from 'react'

export function browserPreference<T>(key: string, fallback: T, parse: (fields: Record<string, unknown>) => T) {
  function read(): T {
    try {
      const value = JSON.parse(localStorage.getItem(key) ?? 'null')
      return value && typeof value === 'object' && !Array.isArray(value) ? parse(value) : fallback
    } catch {
      return fallback
    }
  }

  let current = read()
  const listeners = new Set<() => void>()
  const get = () => current

  function subscribe(listener: () => void) {
    listeners.add(listener)
    return () => { listeners.delete(listener) }
  }

  function save(next: T) {
    localStorage.setItem(key, JSON.stringify(next))
    current = next
    for (const listener of listeners) listener()
  }

  return { get, save, useValue: () => useSyncExternalStore(subscribe, get) }
}
