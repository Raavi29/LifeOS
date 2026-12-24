// Exams, career, research and activities: four trackers with their own way of being read.
import type { Activity, Exam, Opportunity, ResearchStatus } from '../api'
import { daysBetween, minutesText, whenText, isLate } from '../dates'
import { STATUS, choiceLabel, labelOf } from '../kinds'
import { CopyButton, Empty, NewButton, Page, Row, StatusSelect, WebLink } from '../parts'
import { useStore } from '../store'

export function Exams() {
  const { data, now, open } = useStore()
  const groups = new Map<string, Exam[]>()
  for (const exam of data.exams) groups.set(exam.exam_name, [...(groups.get(exam.exam_name) ?? []), exam])
  const dateOf = (rows: Exam[]) => rows.map((row) => row.target_date).filter((date): date is string => !!date).sort()[0]
  const sorted = [...groups].sort(([, a], [, b]) => (dateOf(a) ?? '9').localeCompare(dateOf(b) ?? '9'))
  return (
    <Page title="Exams" action={<NewButton kind="exams">New exam subject</NewButton>}>
      {sorted.length === 0 && <Empty>Add an entrance or competitive exam, one subject at a time, with the next thing to study for each.</Empty>}
      {sorted.map(([name, rows]) => {
        const date = dateOf(rows)
        const left = date ? daysBetween(now, new Date(date)) : null
        return (
          <section className="block exam" key={name}>
            <header>
              {left !== null && left >= 0 && <p className="countdown"><span className="numeral">{left}</span> {left === 1 ? 'day left' : 'days left'}</p>}
              <h2>{name}</h2>
              {date && <span className="when">{left! < 0 ? `Was on ${whenText(date, now)}` : whenText(date, now)}</span>}
            </header>
            <ul className="rows">
              {rows.map((exam) => {
                const minutes = data.sessions.filter((item) => item.exam_id === exam.id).reduce((sum, item) => sum + item.minutes, 0)
                return (
                  <Row key={exam.id} kind="exams" id={exam.id} title={exam.subject} done={exam.status === 'completed'} side={<StatusSelect kind="exams" id={exam.id} value={exam.status} name={exam.subject} />}>
                    {exam.next_action && <span>Next: {exam.next_action}</span>}
                    <button className="link" onClick={() => open({ kind: 'sessions', starting: { exam_id: exam.id, studied_at: new Date().toISOString() } })}>{minutes > 0 ? `${minutesText(minutes)} studied, log more` : 'Log study time'}</button>
                  </Row>
                )
              })}
            </ul>
            <p className="buttons"><NewButton kind="exams" plain starting={{ exam_name: name, target_date: date }}>Add a subject</NewButton></p>
          </section>
        )
      })}
    </Page>
  )
}

const COLUMNS: [string, Opportunity['status'][]][] = [
  ['Saved', ['saved']], ['Good fit', ['qualified']], ['Applied', ['applied']], ['Finished', ['rejected', 'closed']],
]

export function Career() {
  const { data, now, open } = useStore()
  return (
    <Page title="Career" action={<NewButton kind="opportunities">New opportunity</NewButton>}>
      {data.opportunities.length === 0 && <Empty>Keep every internship, hackathon and scholarship here with its last date to apply. Move each one along as you decide, apply and hear back.</Empty>}
      <div className="board">
        {COLUMNS.map(([name, statuses]) => {
          const rows = data.opportunities.filter((item) => statuses.includes(item.status)).sort((a, b) => (a.deadline_at ?? '9').localeCompare(b.deadline_at ?? '9'))
          return (
            <section key={name} aria-label={name}>
              <h2>{name} <span>{rows.length}</span></h2>
              {rows.map((item) => {
                const waiting = ['saved', 'qualified'].includes(item.status)
                return (
                  <article key={item.id}>
                    <h3><button className="row-title" onClick={() => open({ kind: 'opportunities', id: item.id })}>{item.title}</button></h3>
                    <p>{item.organization}, {choiceLabel('opportunities', 'opportunity_type', item.opportunity_type).toLowerCase()}</p>
                    {waiting && item.deadline_at && <p className={isLate(item.deadline_at, false, now) ? 'when late' : 'when'}>Apply by {whenText(item.deadline_at, now)}</p>}
                    {item.status === 'applied' && item.follow_up_at && <p className={isLate(item.follow_up_at, false, now) ? 'when late' : 'when'}>Follow up {whenText(item.follow_up_at, now)}</p>}
                    {item.fit_notes && <p className="preview">{item.fit_notes}</p>}
                    <WebLink href={item.source_url}>Open the listing</WebLink>
                    <StatusSelect kind="opportunities" id={item.id} value={item.status} name={item.title} />
                  </article>
                )
              })}
            </section>
          )
        })}
      </div>
    </Page>
  )
}

export function ResearchScreen() {
  const { data, now } = useStore()
  const order: ResearchStatus[] = ['active', 'idea', 'paused', 'completed']
  return (
    <Page title="Research" action={<NewButton kind="research">New research entry</NewButton>}>
      {data.research.length === 0 && <Empty>Papers to write, ideas to test, things to read up on. Give each one a next step so it keeps moving.</Empty>}
      {order.map((status) => {
        const rows = data.research.filter((item) => item.status === status)
        if (rows.length === 0) return null
        return (
          <section key={status}>
            <h2>{labelOf('research', status)}</h2>
            <ul className="rows">
              {rows.map((item) => (
                <Row key={item.id} kind="research" id={item.id} title={item.title} done={status === 'completed'} late={isLate(item.target_date, status === 'completed', now)}
                  when={item.target_date && whenText(item.target_date, now)} side={<StatusSelect kind="research" id={item.id} value={item.status} name={item.title} />}>
                  <span>{item.area}</span>
                  {item.next_action && <span>Next: {item.next_action}</span>}
                  <WebLink href={item.source_url}>Open its link</WebLink>
                </Row>
              ))}
            </ul>
          </section>
        )
      })}
    </Page>
  )
}

const month = (iso: string) => new Date(iso).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })
const period = (item: Activity) => {
  if (!item.start_date) return item.end_date ? `until ${month(item.end_date)}` : ''
  if (!item.end_date) return item.status === 'completed' ? month(item.start_date) : `${month(item.start_date)} to now`
  return month(item.start_date) === month(item.end_date) ? month(item.start_date) : `${month(item.start_date)} to ${month(item.end_date)}`
}
const cvLine = (item: Activity) => {
  const dates = period(item)
  const head = `${item.role ? `${item.role}, ` : ''}${item.title}, ${item.organization}${dates ? ` (${dates})` : ''}`
  return item.notes ? `${head}\n  ${item.notes.trim().replaceAll('\n', '\n  ')}` : head
}

export function Activities() {
  const { data } = useStore()
  const rows = [...data.activities].sort((a, b) =>
    STATUS.activities!.findIndex(([key]) => key === a.status) - STATUS.activities!.findIndex(([key]) => key === b.status) || (b.start_date ?? '').localeCompare(a.start_date ?? ''))
  const forCv = rows.filter((item) => ['active', 'completed'].includes(item.status))
  return (
    <Page title="Activities" action={<NewButton kind="activities">New activity</NewButton>}>
      {rows.length === 0 && <Empty>Clubs, volunteering, competitions and roles you hold. Write down what you did while you remember it.</Empty>}
      <ul className="rows">
        {rows.map((item) => (
          <Row key={item.id} kind="activities" id={item.id} title={item.title} done={item.status === 'completed'} when={period(item)} side={<StatusSelect kind="activities" id={item.id} value={item.status} name={item.title} />}>
            <span>{item.role ? `${item.role}, ` : ''}{item.organization}</span>
            <span className="tag">{choiceLabel('activities', 'category', item.category)}</span>
            <WebLink href={item.source_url}>Open its link</WebLink>
          </Row>
        ))}
      </ul>
      {forCv.length > 0 && <p className="buttons"><CopyButton text={forCv.map(cvLine).join('\n\n')} done="Copied. Paste it into your CV and trim it there.">Copy as text for your CV</CopyButton></p>}
    </Page>
  )
}
