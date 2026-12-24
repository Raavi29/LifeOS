import { useEffect, useState } from 'react'
import { getAgenda } from './api'
import type { AgendaEntry } from './api'
import { dayKey, startOfDay } from './dates'
import { useStore } from './store'

/** Everything with a date in a range, asked again whenever a record changes. */
export function useAgenda(start: Date, end: Date): AgendaEntry[] | null {
  const { revision, state, say } = useStore()
  const [entries, setEntries] = useState<AgendaEntry[] | null>(null)
  const from = start.getTime()
  const to = end.getTime()
  useEffect(() => {
    if (state !== 'ready') return
    let wanted = true
    getAgenda(new Date(from), new Date(to))
      .then((result) => { if (wanted) setEntries(result) })
      .catch((problem: Error) => { if (wanted) say(problem.message, true) })
    return () => { wanted = false }
  }, [from, to, revision, state, say])
  return entries
}

/** Entries by the local day they fall on. A block over midnight is listed on each of its days. */
export function byDay(entries: AgendaEntry[]): Map<string, AgendaEntry[]> {
  const days = new Map<string, AgendaEntry[]>()
  for (const entry of entries) {
    const last = entry.until ? new Date(new Date(entry.until).getTime() - 1) : new Date(entry.at)
    for (let day = startOfDay(new Date(entry.at)); day <= last; day = new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1)) {
      const key = dayKey(day)
      days.set(key, [...(days.get(key) ?? []), entry])
    }
  }
  return days
}
