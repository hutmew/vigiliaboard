import { NOW } from '@/data/base'
import { getTimePreferences, type TimePreferences } from './time'

const dateOnly = /^\d{4}-\d{2}-\d{2}$/
const calendarDay = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })
const calendarDate = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeZone: 'UTC' })

function createFormatters(preferences: TimePreferences) {
  const { zone, hour12 } = preferences
  const time: Intl.DateTimeFormatOptions = {
    timeZone: zone, hour: hour12 ? 'numeric' : '2-digit', minute: '2-digit', hourCycle: hour12 ? 'h12' : 'h23',
  }
  const zoned: Intl.DateTimeFormatOptions = { ...time, timeZoneName: 'short' }
  return {
    preferences,
    shortDate: new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: zone }),
    fullDate: new Intl.DateTimeFormat('en-US', { ...zoned, year: 'numeric', month: 'short', day: 'numeric' }),
    clock: new Intl.DateTimeFormat('en-US', time),
    zonedClock: new Intl.DateTimeFormat('en-US', zoned),
  }
}

let cached = createFormatters(getTimePreferences())
function formatters() {
  const preferences = getTimePreferences()
  if (cached.preferences !== preferences) cached = createFormatters(preferences)
  return cached
}

const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 })
const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 })

/** "Nov 25", joined by a no-break space so a narrow cell never splits the day from its month. Takes an ISO time or a YYYY-MM-DD date. */
export function formatShortDate(iso: string): string {
  const date = dateOnly.test(iso) ? calendarDay : formatters().shortDate
  return date.format(new Date(iso)).replace(' ', ' ')
}

export function formatFullDate(iso: string): string {
  const date = dateOnly.test(iso) ? calendarDate : formatters().fullDate
  return date.format(new Date(iso))
}

export const formatClock = (iso: string): string => formatters().clock.format(new Date(iso))
export const formatZonedClock = (iso: string): string => formatters().zonedClock.format(new Date(iso))

export const plural = (n: number, one: string, many = `${one}s`): string => `${n} ${n === 1 ? one : many}`

/** "$6.84". null is a cost not reported yet: "Pending", never "$0.00". */
export const formatUsd = (value: number | null): string => (value === null ? 'Pending' : usd.format(value))

/** "1.2M", "12.9K", "940" */
export const formatCompact = (n: number): string => compact.format(n)

/** "32m 14s", "1h 4m", "48s" */
export function formatDuration(seconds: number): string {
  const sec = Math.round(seconds)
  const h = Math.floor(sec / 3600)
  const m = Math.floor((sec % 3600) / 60)
  const s = sec % 60
  if (h > 0) return `${h}h ${m}m`
  if (m > 0) return `${m}m ${s}s`
  return `${s}s`
}

/** "11m ago", "3h ago", "2d ago", against the mock clock (NOW), or against `now` (epoch ms) for a running scan. */
export function formatAgo(iso: string, now: number = Date.parse(NOW)): string {
  const sec = Math.max(0, (now - new Date(iso).getTime()) / 1000)
  if (sec < 60) return 'just now'
  if (sec < 3600) return `${Math.floor(sec / 60)}m ago`
  if (sec < 86400) return `${Math.floor(sec / 3600)}h ago`
  return `${Math.floor(sec / 86400)}d ago`
}
