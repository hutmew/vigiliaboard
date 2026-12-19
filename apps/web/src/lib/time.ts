import { browserPreference } from './browserPreference'

export type TimePreferences = { zone: string; hour12: boolean }

const deviceZone = Intl.DateTimeFormat().resolvedOptions().timeZone
export const TIME_ZONES = [...new Set(['UTC', deviceZone, ...Intl.supportedValuesOf('timeZone')])]
const defaults: TimePreferences = { zone: 'UTC', hour12: false }
const time = browserPreference<TimePreferences>('vigiliaboard.time', defaults, ({ zone, hour12 }) => {
  if (typeof zone !== 'string' || !TIME_ZONES.includes(zone) || typeof hour12 !== 'boolean') return defaults
  return { zone, hour12 }
})

export const getTimePreferences = time.get
export const useTimePreferences = time.useValue
export const saveTimePreferences = time.save
