import { createContext, useContext, useLayoutEffect, useState, useSyncExternalStore, type ReactNode } from 'react'

export type Theme = 'light' | 'dark'
export type ThemePreference = Theme | 'system'

const ThemeContext = createContext<{
  theme: Theme
  preference: ThemePreference
  setTheme: (theme: ThemePreference) => void
  saved: boolean
} | null>(null)

const darkMode = matchMedia('(prefers-color-scheme: dark)')

function subscribe(update: () => void) {
  darkMode.addEventListener('change', update)
  return () => darkMode.removeEventListener('change', update)
}

function initialTheme(): ThemePreference {
  try {
    const value = localStorage.getItem('vigiliaboard.theme')
    if (value === 'dark' || value === 'system') return value
  } catch {
    return 'light'
  }
  return 'light'
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [preference, setPreference] = useState(initialTheme)
  const [saved, setSaved] = useState(true)
  const dark = useSyncExternalStore(subscribe, () => darkMode.matches)
  const theme = preference === 'system' ? (dark ? 'dark' : 'light') : preference

  function setTheme(next: ThemePreference) {
    setPreference(next)
    try {
      localStorage.setItem('vigiliaboard.theme', next)
      setSaved(true)
    } catch {
      setSaved(false)
    }
  }

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme
  }, [theme])

  return <ThemeContext value={{ theme, preference, setTheme, saved }}>{children}</ThemeContext>
}

export function useTheme() {
  const preference = useContext(ThemeContext)
  if (!preference) throw new Error('useTheme requires a ThemeProvider')
  return preference
}
