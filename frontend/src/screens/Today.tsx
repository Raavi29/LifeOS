import { useState } from 'react'
import type { FormEvent } from 'react'
import { AgendaList } from '../AgendaList'
import type { Task } from '../api'
import { addDays, dayKey, dayText, daysBetween, endOfDay, startOfDay, whenText } from '../dates'
import { Empty, NewButton } from '../parts'
import { useStore } from '../store'
import { byDay, useAgenda } from '../useAgenda'

const plural = (count: number, one: string, many = `${one}s`) => `${count} ${count === 1 ? one : many}`

export function Today() {
  const { now, data, add, change, attempt, say, open, finishTask } = useStore()
  const [text, setText] = useState('')
  const today = startOfDay(now)
  const entries = useAgenda(addDays(today, -365), addDays(today, 8))

  if (!entries) return <p className="empty" role="status">Opening your day</p>

  const reminders = data.reminders.filter((item) => item.status === 'pending' && new Date(item.remind_at) <= now)
  const late = entries.filter((entry) => !entry.done && !['event', 'reminder'].includes(entry.kind) && new Date(entry.at) < today)
  const days = byDay(entries)
  const todays = (days.get(dayKey(today)) ?? []).filter((entry) => entry.kind !== 'reminder' || (!entry.done && new Date(entry.at) > now))
  const left = todays.filter((entry) => !entry.done && entry.kind !== 'event').length
  const coming = Array.from({ length: 7 }, (_, index) => addDays(today, index + 1))
    .map((day) => ({ day, list: (days.get(dayKey(day)) ?? []).filter((entry) => !entry.done) }))
    .filter(({ list }) => list.length > 0)
  const undated = data.tasks.filter((task) => !task.archived && task.status !== 'done' && !task.due_at)
    .sort((a, b) => a.priority - b.priority || a.id - b.id)
  const nextExam = data.exams
    .filter((exam) => exam.target_date && exam.status !== 'completed' && daysBetween(now, new Date(exam.target_date)) >= 0)
    .sort((a, b) => a.target_date!.localeCompare(b.target_date!))[0]

  const quickAdd = (event: FormEvent) => {
    event.preventDefault()
    if (!text.trim()) return
    void attempt(async () => {
      await add('tasks', { title: text.trim(), due_at: endOfDay(now).toISOString() })
      setText('')
      say('Added to today.')
    })
  }

  return (
    <div className="today-page">
      <section className="sheet" aria-labelledby="today-date">
        <h1 id="today-date" tabIndex={-1} className={now.getDay() === 0 ? 'sunday' : ''}>
          <span className="weekday">{now.toLocaleDateString('en-IN', { weekday: 'long' })}</span>
          <span className="numeral">{now.getDate()}</span>
          <span className="month">{now.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}</span>
        </h1>
        <p>{left === 0 ? 'Nothing left to finish today.' : `${plural(left, 'thing')} to finish today.`}{late.length > 0 && <strong> {late.length} late.</strong>}</p>
        {nextExam && <p>{plural(daysBetween(now, new Date(nextExam.target_date!)), 'day')} to {nextExam.exam_name}.</p>}
      </section>

      <div className="day">
        <form className="quick" onSubmit={quickAdd}>
          <label htmlFor="quick">Add a task for today</label>
          <input id="quick" value={text} maxLength={200} onChange={(event) => setText(event.target.value)} />
          <button className="main" disabled={!text.trim()}>Add</button>
        </form>

        {reminders.length > 0 && (
          <section className="notes" aria-label="Reminders">
            {reminders.map((item) => (
              <div key={item.id}>
                <button className="row-title" onClick={() => open({ kind: 'reminders', id: item.id })}>{item.title}</button>
                <small>{whenText(item.remind_at, now)}</small>
                <button className="plain" onClick={() => void attempt(async () => { await change('reminders', item.id, { status: 'dismissed' }); say('Reminder done.') })}>Done</button>
                <button className="plain" onClick={() => void attempt(async () => {
                  const next = new Date(now); next.setDate(next.getDate() + 1); next.setHours(9, 0, 0, 0)
                  await change('reminders', item.id, { remind_at: next.toISOString() })
                  say('It will come back tomorrow at 9.')
                })}>Tomorrow</button>
              </div>
            ))}
          </section>
        )}

        {late.length > 0 && <section><h2 className="late">Late</h2><AgendaList entries={late} late /></section>}

        <section>
          <h2>Today</h2>
          {todays.length > 0 ? <AgendaList entries={todays} nowMark /> : <Empty>Nothing has today's date on it yet. Add a task above, or block time in the calendar.</Empty>}
          <p className="buttons">
            <NewButton kind="events" plain starting={{ start_at: roundUp(now) }}>Block time</NewButton>
            <NewButton kind="reminders" plain>Set a reminder</NewButton>
          </p>
        </section>

        <section>
          <h2>Next seven days</h2>
          {coming.length === 0 && <Empty>The week ahead is empty.</Empty>}
          {coming.map(({ day, list }) => (
            <div className="day-group" key={dayKey(day)}>
              <h3 className={day.getDay() === 0 ? 'sunday' : ''}><span>{day.getDate()}</span> {dayText(day, now) === 'Tomorrow' ? 'Tomorrow' : day.toLocaleDateString('en-IN', { weekday: 'long' })}</h3>
              <AgendaList entries={list} />
            </div>
          ))}
        </section>

        {undated.length > 0 && (
          <section>
            <h2>No date yet</h2>
            <ul className="rows">{undated.slice(0, 6).map((task) => <Undated key={task.id} task={task} finish={finishTask} />)}</ul>
            {undated.length > 6 && <p><a href="#/tasks">See all {undated.length}</a></p>}
          </section>
        )}
      </div>
    </div>
  )
}

function Undated({ task, finish }: { task: Task; finish: (task: Task) => Promise<void> }) {
  const { open } = useStore()
  return (
    <li className="row">
      <input type="checkbox" checked={false} onChange={() => void finish(task)} aria-label={`Done: ${task.title}`} />
      <div className="row-body"><button className="row-title" onClick={() => open({ kind: 'tasks', id: task.id })}>{task.title}</button></div>
      {task.priority === 1 && <span className="when late">High priority</span>}
    </li>
  )
}

function roundUp(now: Date): string {
  const next = new Date(now)
  next.setMinutes(now.getMinutes() < 30 ? 30 : 60, 0, 0)
  return next.toISOString()
}
