import { useCallback } from 'react'
import { useSearchParams } from 'react-router'
import { builtInEnginesSupported } from '@/data/base'

/** Params that follow the user from page to page: the repository scope. */
const GLOBAL_PARAMS = ['repo']

/** Returns a builder for in-app hrefs that keep the repository scope (`?repo=`). */
export function useAppHref(): (path: string) => string {
  const [sp] = useSearchParams()
  return useCallback(
    (path: string) => {
      const [pathname = '', search = ''] = path.split('?')
      const next = new URLSearchParams(search)
      for (const key of GLOBAL_PARAMS) {
        const value = sp.get(key)
        if (value && !next.has(key)) next.set(key, value)
      }
      const qs = next.toString()
      return qs ? `${pathname}?${qs}` : pathname
    },
    [sp],
  )
}

export function useFindingHref() {
  const [params] = useSearchParams()
  return (path: string) => {
    const next = new URLSearchParams(params)
    next.delete('activity')
    next.delete('panel')
    next.delete('from')
    return next.size ? path + '?' + next : path
  }
}

export type ParamPatch = Record<string, string | null>

/** Merges a patch into the current search params. null or '' deletes a key. */
export function useUpdateParams(): (patch: ParamPatch) => void {
  const [, setSearchParams] = useSearchParams()
  return useCallback(
    (patch: ParamPatch) =>
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev)
          for (const [key, value] of Object.entries(patch)) {
            if (value === null || value === '') next.delete(key)
            else next.set(key, value)
          }
          return next
        },
        { replace: true },
      ),
    [setSearchParams],
  )
}

export function useNewScanPanel() {
  const [sp] = useSearchParams()
  const update = useUpdateParams()
  if (!builtInEnginesSupported) return null
  return {
    open: sp.get('panel') === 'new-scan',
    show: (from?: string) => update({ panel: 'new-scan', from: from ?? null }),
    hide: () => update({ panel: null, from: null }),
  }
}
