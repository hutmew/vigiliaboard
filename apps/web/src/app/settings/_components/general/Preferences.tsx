import { useId, useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { ErrorText, inputClass } from '@/components/form'
import { ROWS_OPTIONS } from '@/lib/pagination'
import { NOW } from '@/data/base'
import { QUEUE_OPTIONS, saveReviewDefaults, useReviewDefaults } from '@/features/findings/defaults'
import { ORDER_OPTIONS } from '@/features/findings/model'
import { formatFullDate } from '@/lib/format'
import { TIME_ZONES, saveTimePreferences, useTimePreferences } from '@/lib/time'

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

export function ReviewPreferences() {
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

export function TimeSettings() {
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
