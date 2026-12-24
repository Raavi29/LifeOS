import type { AgendaEntry } from './api'
import { daysBetween, daysLeftText, isWholeDay, timeText } from './dates'
import { KIND_OF } from './kinds'
import { useStore } from './store'

/** Opens the record behind an entry; tasks, deadlines and reminders can be ticked off in place. */
export function AgendaList({ entries, late, nowMark }: { entries: AgendaEntry[]; late?: boolean; nowMark?: boolean }) {
  const { now, open, data, finishTask, attempt, change, say } = useStore()
  const tick = (entry: AgendaEntry) => {
    const task = entry.kind === 'task' && data.tasks.find((row) => row.id === entry.id)
    if (task) return void finishTask(task)
    void attempt(async () => {
      if (entry.kind === 'reminder') await change('reminders', entry.id, { status: entry.done ? 'pending' : 'dismissed' })
      else await change(KIND_OF[entry.kind].kind, entry.id, { status: entry.done ? (entry.kind === 'assessment' ? 'planned' : 'open') : 'completed' })
      say(entry.done ? `Reopened: ${entry.title}` : `Done: ${entry.title}`)
    })
  }
  const firstAhead = nowMark ? entries.findIndex((entry) => new Date(entry.until ?? entry.at) > now) : -1
  return (
    <ul className="agenda">
      {entries.map((entry, index) => {
        const tickable = ['task', 'deadline', 'assessment', 'reminder'].includes(entry.kind)
        const running = entry.until && new Date(entry.at) <= now && new Date(entry.until) > now
        return (
          <li key={`${entry.kind}-${entry.id}-${entry.at}`} className={[entry.kind === 'event' ? 'event' : '', entry.done ? 'done' : '', index === firstAhead && index > 0 ? 'after-now' : ''].join(' ')}>
            <span className={late ? 'when late' : 'when'}>
              {late ? daysLeftText(entry.at, now) : isWholeDay(entry.at) ? (daysBetween(now, new Date(entry.at)) === 0 ? 'By tonight' : 'Any time') : timeText(entry.at)}
              {entry.until && <small>to {timeText(entry.until)}</small>}
            </span>
            {tickable
              ? <input type="checkbox" checked={entry.done} onChange={() => tick(entry)} aria-label={`Done: ${entry.title}`} />
              : <span className="no-tick" />}
            <span className="row-body">
              <button className="row-title" onClick={() => open({ kind: KIND_OF[entry.kind].kind, id: entry.id })}>{entry.title}</button>
              <span className="row-more">{entry.kind === 'assessment' && entry.detail === 'exam' ? 'Exam' : KIND_OF[entry.kind].label}{entry.detail && entry.kind !== 'assessment' ? `: ${entry.detail}` : ''}{running ? ', happening now' : ''}</span>
            </span>
          </li>
        )
      })}
    </ul>
  )
}
