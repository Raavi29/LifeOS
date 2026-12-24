import { useState } from 'react'
import { AgendaList } from '../AgendaList'
import { addDays, dayKey, dayText, endOfDay, isWholeDay, monthGrid, startOfDay, timeText, weekOf } from '../dates'
import { Empty, NewButton, Tabs } from '../parts'
import { useStore } from '../store'
import { byDay, useAgenda } from '../useAgenda'

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

export function Calendar() {
  const { now } = useStore()
  const [chosen, setChosen] = useState(() => startOfDay(now))
  const [view, setView] = useState<'month' | 'week'>('month')
  const month = monthGrid(chosen.getFullYear(), chosen.getMonth())
  const week = weekOf(chosen)
  const shown = view === 'month' ? month : week
  const entries = useAgenda(shown[0], addDays(shown.at(-1)!, 1))
  const days = byDay(entries ?? [])
  const todayKey = dayKey(now)

  const move = (step: number) => setChosen((day) => {
    if (step === 0) return startOfDay(new Date())
    if (view === 'week') return addDays(day, step * 7)
    // The 31st becomes the last day of a shorter month instead of spilling into the next one.
    const last = new Date(day.getFullYear(), day.getMonth() + step + 1, 0).getDate()
    return new Date(day.getFullYear(), day.getMonth() + step, Math.min(day.getDate(), last))
  })
  const heading = view === 'month'
    ? chosen.toLocaleDateString('en-IN', { month: 'long' })
    : `${week[0].getDate()} ${week[0].toLocaleDateString('en-IN', { month: 'short' })} to ${week[6].getDate()} ${week[6].toLocaleDateString('en-IN', { month: 'short' })}`

  return (
    <>
      <header className="page-head calendar-head">
        <h1 tabIndex={-1}>{heading} <span>{chosen.getFullYear()}</span></h1>
        <div className="buttons">
          <button className="plain" onClick={() => move(-1)}>Previous</button>
          <button className="plain" onClick={() => move(0)}>Today</button>
          <button className="plain" onClick={() => move(1)}>Next</button>
        </div>
        <Tabs label="Calendar view" options={[['month', 'Month'], ['week', 'Week']]} value={view} onChange={setView} />
      </header>

      {view === 'month' ? (
        <div className="calendar">
          <div className="grid" role="group" aria-label={`${heading} ${chosen.getFullYear()}`}>
            {WEEKDAYS.map((name) => <span key={name} className={name === 'Sunday' ? 'head sunday' : 'head'}><span>{name.slice(0, 3)}</span></span>)}
            {month.map((day) => {
              const list = days.get(dayKey(day)) ?? []
              const open = list.filter((entry) => !entry.done)
              return (
                <button
                  key={dayKey(day)}
                  className={['cell', day.getDay() === 0 ? 'sunday' : '', day.getMonth() !== chosen.getMonth() ? 'other' : '', dayKey(day) === todayKey ? 'today' : ''].join(' ')}
                  aria-pressed={dayKey(day) === dayKey(chosen)}
                  aria-label={`${day.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}, ${open.length} open`}
                  onClick={() => setChosen(day)}
                >
                  <span className="numeral">{day.getDate()}</span>
                  {list.slice(0, 3).map((entry) => (
                    <span key={`${entry.kind}${entry.id}`} className={entry.done ? 'line done' : `line ${entry.kind}`}>{entry.title}</span>
                  ))}
                  {list.length > 3 && <span className="more">{list.length - 3} more</span>}
                  {open.length > 0 && <span className="count" aria-hidden="true">{open.length}</span>}
                </button>
              )
            })}
          </div>
          <DayPanel day={chosen} list={days.get(dayKey(chosen)) ?? []} />
        </div>
      ) : (
        <ol className="week">
          {week.map((day) => {
            const list = days.get(dayKey(day)) ?? []
            return (
              <li key={dayKey(day)} className={dayKey(day) === todayKey ? 'today' : ''}>
                <h2 className={day.getDay() === 0 ? 'sunday' : ''}><span className="numeral">{day.getDate()}</span> {WEEKDAYS[day.getDay()]}</h2>
                {list.length > 0 ? <AgendaList entries={list} /> : <Empty>Free</Empty>}
                <DayButtons day={day} list={list} />
              </li>
            )
          })}
        </ol>
      )}
    </>
  )
}

type Entries = Parameters<typeof AgendaList>[0]['entries']

function DayPanel({ day, list }: { day: Date; list: Entries }) {
  const { now } = useStore()
  return (
    <section className="day-panel" aria-live="polite">
      <h2>{dayText(day, now)}</h2>
      {list.length > 0 ? <AgendaList entries={list} /> : <Empty>Nothing on this day.</Empty>}
      <DayButtons day={day} list={list} />
    </section>
  )
}

/** New blocks start after the last one of the day, or at 9. */
function DayButtons({ day, list }: { day: Date; list: Entries }) {
  const ends = list.filter((entry) => entry.until && !isWholeDay(entry.until)).map((entry) => entry.until!).sort()
  const nine = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 9)
  const last = ends.at(-1)
  const start = last && dayKey(new Date(last)) === dayKey(day) ? new Date(last) : nine
  return (
    <p className="buttons">
      <NewButton kind="events" plain starting={{ start_at: start.toISOString(), end_at: new Date(start.getTime() + 3_600_000).toISOString() }}>
        Block time{last ? ` from ${timeText(start.toISOString())}` : ''}
      </NewButton>
      <NewButton kind="tasks" plain starting={{ due_at: endOfDay(day).toISOString() }}>Add a task</NewButton>
      <NewButton kind="deadlines" plain starting={{ due_at: endOfDay(day).toISOString() }}>Add a deadline</NewButton>
    </p>
  )
}
