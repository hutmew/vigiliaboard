import { useId, useState, type ReactNode } from 'react'
import { Check, ChevronDown, Monitor, Moon, Sun } from 'lucide-react'
import { ErrorText, inputClass } from '@/components/form'
import { ROWS_OPTIONS } from '@/components/table'
import { NOW } from '@/data/base'
import { QUEUE_OPTIONS, saveReviewDefaults, useReviewDefaults } from '@/features/findings/defaults'
import { ORDER_OPTIONS } from '@/features/findings/model'
import { formatFullDate } from '@/lib/format'
import { useTheme, type Theme } from '@/lib/theme'
import { TIME_ZONES, saveTimePreferences, useTimePreferences } from '@/lib/time'
import { ProfileForm } from './ProfileForm'

export function GeneralSection() {
  return (
    <div className="settings-sheet surface-card">
      <Setting title="Profile" description="Your name and photo appear on findings and in workspace activity.">
        <ProfileForm />
      </Setting>
      <Setting title="Appearance" description="Choose a theme or follow your system settings.">
        <Appearance />
      </Setting>
      <Setting title="Findings" description="Choose what opens when you select Findings in the sidebar or search.">
        <ReviewPreferences />
      </Setting>
      <Setting title="Date and time" description="Choose how dates and times appear in reports and activity.">
        <TimeSettings />
      </Setting>
    </div>
  )
}

function Setting({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  const id = useId()
  return (
    <section className="settings-row" aria-labelledby={id}>
      <div>
        <h2 className="text-lg font-strong tracking-heading" id={id}>{title}</h2>
        <p className="mt-1.5 text-sm text-fg-muted">{description}</p>
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  )
}

function Choice<V extends string | number>({ label, options, value, onChange }: {
  label: string
  options: readonly { value: V; label: string }[]
  value: V
  onChange: (value: V) => void
}) {
  const id = useId()
  return (
    <div className="settings-field">
      <label htmlFor={id}>{label}</label>
      <span className="relative">
        <select id={id} className={inputClass()} value={value} onChange={(e) => onChange(options[e.target.selectedIndex]!.value)}>
          {options.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
        </select>
        <ChevronDown aria-hidden className="pointer-events-none absolute top-1/2 right-2.5 size-icon -translate-y-1/2 text-fg-muted" />
      </span>
    </div>
  )
}

const ROWS = ROWS_OPTIONS.map((n) => ({ value: n, label: String(n) }))
const ZONES = TIME_ZONES.map((zone) => ({ value: zone, label: zone.replaceAll('_', ' ') }))
const HOURS = [{ value: 24, label: '24-hour' }, { value: 12, label: '12-hour' }]

function useAutosave<T>(save: (value: T) => void) {
  const [failed, setFailed] = useState(false)
  function update(next: T) {
    try {
      save(next)
      setFailed(false)
    } catch {
      setFailed(true)
    }
  }
  const error = failed && <div role="alert" className="mt-2"><ErrorText>Couldn’t save this preference in your browser.</ErrorText></div>
  return { update, error }
}

function ReviewPreferences() {
  const defaults = useReviewDefaults()
  const { update, error } = useAutosave(saveReviewDefaults)
  return (
    <>
      <div className="settings-choices review">
        <Choice label="Default view" options={QUEUE_OPTIONS} value={defaults.queue} onChange={(queue) => update({ ...defaults, queue })} />
        <Choice label="Sort by" options={ORDER_OPTIONS} value={defaults.order} onChange={(order) => update({ ...defaults, order })} />
        <Choice label="Rows per page" options={ROWS} value={defaults.rows} onChange={(rows) => update({ ...defaults, rows })} />
      </div>
      {error}
    </>
  )
}

function TimeSettings() {
  const prefs = useTimePreferences()
  const { update, error } = useAutosave(saveTimePreferences)
  return (
    <>
      <div className="settings-choices">
        <Choice label="Time zone" options={ZONES} value={prefs.zone} onChange={(zone) => update({ ...prefs, zone })} />
        <Choice label="Time format" options={HOURS} value={prefs.hour12 ? 12 : 24} onChange={(v) => update({ ...prefs, hour12: v === 12 })} />
      </div>
      <p className="mt-2.5 text-xs text-fg-subtle" aria-live="polite">Example · {formatFullDate(NOW)}</p>
      {error}
    </>
  )
}

const THEMES = [
  { value: 'light', label: 'Light', Icon: Sun },
  { value: 'dark', label: 'Dark', Icon: Moon },
  { value: 'system', label: 'System', Icon: Monitor },
] as const

function Appearance() {
  const { preference, setTheme, saved } = useTheme()
  return (
    <fieldset className="grid min-w-0 grid-cols-3 gap-2 sm:gap-4">
      <legend className="sr-only">Theme</legend>
      {THEMES.map(({ value, label, Icon }) => (
        <label key={value} className="relative min-w-0">
          <input
            type="radio"
            name="theme"
            value={value}
            checked={preference === value}
            onChange={() => setTheme(value)}
            className="peer absolute inset-0 z-10 size-full cursor-pointer opacity-0"
          />
          <span className="block overflow-hidden rounded-md border border-line-strong transition-colors peer-hover:border-accent peer-checked:border-accent peer-checked:ring-1 peer-checked:ring-accent peer-focus-visible:outline-2 peer-focus-visible:outline-offset-3 peer-focus-visible:outline-focus">
            <span className="theme-sample">
              {value !== 'dark' && <ThemePreview theme="light" />}
              {value !== 'light' && <ThemePreview theme="dark" />}
            </span>
            <span className="flex items-center justify-center gap-1 px-1 py-2.5 text-xs font-medium sm:justify-start sm:gap-2 sm:px-3 sm:text-sm">
              <Icon aria-hidden className="hidden size-icon text-fg-muted sm:inline" strokeWidth={1.7} />
              {label}
              {preference === value && (
                <span className="grid size-3.5 shrink-0 place-items-center rounded-full bg-accent text-fg-on-accent sm:ml-auto sm:size-4">
                  <Check aria-hidden className="size-2.5 sm:size-3" strokeWidth={3} />
                </span>
              )}
            </span>
          </span>
        </label>
      ))}
      {!saved && <div role="alert" className="col-span-full"><ErrorText>Theme changed for this session only. Browser storage is unavailable.</ErrorText></div>}
    </fieldset>
  )
}

function ThemePreview({ theme }: { theme: Theme }) {
  const paper = theme === 'light' ? 'var(--ag-fg-on-accent)' : 'var(--ag-bg-sidebar)'
  const ink = theme === 'light' ? 'var(--ag-bg-sidebar)' : 'var(--ag-fg-on-accent)'
  return (
    <svg aria-hidden viewBox="0 0 200 104" className="w-full" fill={ink}>
      <rect width="200" height="104" fill={paper} />
      <rect width="40" height="104" fill="var(--ag-bg-sidebar)" />
      <rect x="40" y="15" width="160" height="90" opacity=".045" />
      <image href="/vigiliaboard.svg" x="5" y="2.5" width="9" height="9" />
      <rect x="16" y="6" width="15" height="2.5" rx="1" fill="var(--ag-fg-on-accent)" opacity=".85" />
      <rect x="5" y="19" width="30" height="8" rx="2" fill="var(--ag-nav-active-bg)" />
      <path d="M9 34h18M9 42h22M9 50h15M9 58h17" stroke="var(--ag-fg-on-accent)" strokeWidth="2.5" strokeLinecap="round" opacity=".4" />
      <rect x="48" y="6" width="28" height="3" rx="1.5" opacity=".3" />
      <circle cx="190" cy="7.5" r="3" fill="var(--ag-accent)" />
      <rect x="48" y="22" width="38" height="4" rx="2" opacity=".8" />
      {['var(--ag-chart-1)', 'var(--ag-danger)', 'var(--ag-warning)', 'var(--ag-success)'].map((color, i) => (
        <g key={color} transform={`translate(${48 + i * 37} 32)`}>
          <rect width="33" height="17" rx="3" fill={paper} />
          <circle cx="8" cy="8.5" r="3" fill={color} />
          <rect x="15" y="5" width="13" height="2" rx="1" opacity=".3" />
          <rect x="15" y="10" width="8" height="3" rx="1" opacity=".75" />
        </g>
      ))}
      <rect x="48" y="54" width="92" height="42" rx="3" fill={paper} />
      <rect x="145" y="54" width="47" height="42" rx="3" fill={paper} />
      <path d="M55 86 67 79 75 81 92 69 105 74 121 63 133 66" stroke="var(--ag-chart-1)" strokeWidth="2" strokeLinejoin="round" fill="none" />
      <circle cx="168.5" cy="75" r="12" stroke="var(--ag-chart-1)" strokeWidth="6" fill="none" />
      <circle cx="168.5" cy="75" r="12" stroke="var(--ag-sev-high)" strokeWidth="6" strokeDasharray="26 50" fill="none" />
    </svg>
  )
}
