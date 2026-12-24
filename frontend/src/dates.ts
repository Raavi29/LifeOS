// Dates are stored in UTC and shown in the reader's own time zone.
// A date without a time is stored as 23:59 local time, meaning "by the end of that day".

const pad = (value: number) => String(value).padStart(2, '0')

export const startOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate())
export const addDays = (date: Date, days: number) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate() + days)
export const dayKey = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`

/** Whole calendar days from `from` to `to`, unaffected by the time of day. */
export const daysBetween = (from: Date, to: Date) =>
  Math.round(
    (Date.UTC(to.getFullYear(), to.getMonth(), to.getDate()) -
      Date.UTC(from.getFullYear(), from.getMonth(), from.getDate())) / 86_400_000,
  )

/** Full weeks, Sunday first, that cover a month. */
export function monthGrid(year: number, month: number): Date[] {
  const first = new Date(year, month, 1)
  const start = addDays(first, -first.getDay())
  const weeks = Math.ceil((first.getDay() + new Date(year, month + 1, 0).getDate()) / 7)
  return Array.from({ length: weeks * 7 }, (_, index) => addDays(start, index))
}

export const weekOf = (date: Date) => {
  const start = addDays(date, -date.getDay())
  return Array.from({ length: 7 }, (_, index) => addDays(start, index))
}

/** Value for <input type="datetime-local">. */
export function toLocalInput(iso: string | null): string {
  if (!iso) return ''
  const date = new Date(iso)
  return `${dayKey(date)}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}
export const fromLocalInput = (value: string) => (value ? new Date(value).toISOString() : null)

/** Value for <input type="date">. */
export const toDayInput = (iso: string | null) => (iso ? dayKey(new Date(iso)) : '')
export const fromDayInput = (value: string) => (value ? new Date(`${value}T23:59:00`).toISOString() : null)
export const endOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate(), 23, 59)

export const isWholeDay = (iso: string) => {
  const date = new Date(iso)
  return date.getHours() === 23 && date.getMinutes() === 59
}

export const isLate = (iso: string | null, done: boolean, now: Date) => !!iso && !done && new Date(iso) < now

const time = new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit' })
const day = new Intl.DateTimeFormat('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })
const dayWithYear = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })

export const timeText = (iso: string) => time.format(new Date(iso))

/** "Today", "Tomorrow", "Fri 26 Dec", or with the year when it is a different one. */
export function dayText(date: Date, now: Date): string {
  const away = daysBetween(now, date)
  if (away === 0) return 'Today'
  if (away === 1) return 'Tomorrow'
  if (away === -1) return 'Yesterday'
  return date.getFullYear() === now.getFullYear() || Math.abs(away) < 60
    ? day.format(date).replace(',', '')
    : dayWithYear.format(date)
}

export function whenText(iso: string, now: Date): string {
  const text = dayText(new Date(iso), now)
  return isWholeDay(iso) ? text : `${text}, ${timeText(iso)}`
}

export function daysLeftText(iso: string, now: Date): string {
  const away = daysBetween(now, new Date(iso))
  if (away === 0) return 'today'
  if (away === 1) return 'tomorrow'
  if (away === -1) return 'yesterday'
  return away > 0 ? `in ${away} days` : `${-away} days ago`
}

export function minutesText(minutes: number): string {
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  if (hours === 0) return `${rest} min`
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`
}

export function sizeText(bytes: number): string {
  if (bytes < 1024) return `${bytes} bytes`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}
