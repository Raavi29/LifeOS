import { useState } from 'react'
import type { FormEvent } from 'react'
import { fileUrl } from '../api'
import type { Course } from '../api'
import { addDays, dayKey, minutesText, sizeText, startOfDay, whenText, isLate } from '../dates'
import { Empty, NewButton, Page, Row, StatusSelect, Tabs } from '../parts'
import { useStore } from '../store'

type View = 'courses' | 'work' | 'topics' | 'time' | 'notes'

export function Studies() {
  const [view, setView] = useState<View>('courses')
  const { data, now } = useStore()
  const [course, setCourse] = useState('')
  const only = <T extends { course_id: number | null }>(rows: T[]) => rows.filter((row) => !course || String(row.course_id) === course)
  const starting = { course_id: course ? Number(course) : null }
  return (
    <Page title="Studies" action={
      view === 'courses' ? <NewButton kind="courses">New course</NewButton>
        : view === 'work' ? <NewButton kind="assessments" starting={starting}>New assignment or exam</NewButton>
          : view === 'topics' ? <NewButton kind="topics" starting={starting}>New topic</NewButton>
            : view === 'time' ? <NewButton kind="sessions" starting={{ ...starting, studied_at: now.toISOString() }}>Log study time</NewButton>
              : <NewButton kind="notes" starting={starting}>Write a note</NewButton>
    }>
      <Tabs label="Part of your studies" value={view} onChange={setView}
        options={[['courses', 'Courses'], ['work', 'Assignments and exams'], ['topics', 'Topics'], ['time', 'Study time'], ['notes', 'Notes and files']]} />
      {view !== 'courses' && data.courses.length > 0 && (
        <div className="filters">
          <label>Course <select value={course} onChange={(event) => setCourse(event.target.value)}>
            <option value="">All</option>
            {data.courses.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select></label>
        </div>
      )}
      {view === 'courses' && <Courses show={(id, next) => { setCourse(String(id)); setView(next) }} />}
      {view === 'work' && <Work rows={only(data.assessments)} />}
      {view === 'topics' && <Topics rows={only(data.topics)} />}
      {view === 'time' && <Time rows={only(data.sessions)} />}
      {view === 'notes' && <Notes course={course} />}
    </Page>
  )
}

const useCourseName = () => {
  const { data } = useStore()
  return (id: number | null) => data.courses.find((course) => course.id === id)?.name
}

function Courses({ show }: { show: (id: number, view: View) => void }) {
  const { data, open } = useStore()
  const names = [...new Set([...data.semesters.map((item) => item.name), ...data.courses.map((course) => course.semester ?? '')])]
    .sort((a, b) => Number(a === '') - Number(b === '') || b.localeCompare(a, 'en', { numeric: true }))
  return (
    <>
      {data.courses.length === 0 && <Empty>Add the courses you are taking. Assignments, topics, notes and study time can then be filed under them.</Empty>}
      {names.map((name) => {
        const semester = data.semesters.find((item) => item.name === name)
        const courses = data.courses.filter((course) => (course.semester ?? '') === name)
        if (!semester && courses.length === 0) return null
        return (
          <section key={name}>
            <h2>{semester ? <button className="row-title" onClick={() => open({ kind: 'semesters', id: semester.id })}>{name}</button> : name || 'No semester'}</h2>
            {courses.length === 0 && <Empty>No courses in this semester yet.</Empty>}
            <ul className="rows">{courses.map((course) => <CourseRow key={course.id} course={course} show={show} />)}</ul>
          </section>
        )
      })}
      <p className="buttons"><NewButton kind="semesters" plain>New semester</NewButton></p>
    </>
  )
}

function CourseRow({ course, show }: { course: Course; show: (id: number, view: View) => void }) {
  const { data } = useStore()
  const due = data.assessments.filter((item) => item.course_id === course.id && item.status !== 'completed').length
  const topics = data.topics.filter((item) => item.course_id === course.id)
  const minutes = data.sessions.filter((item) => item.course_id === course.id).reduce((sum, item) => sum + item.minutes, 0)
  const notes = data.notes.filter((item) => item.course_id === course.id).length
  return (
    <Row kind="courses" id={course.id} title={course.code ? `${course.name} (${course.code})` : course.name} done={course.status === 'completed'}
      side={<StatusSelect kind="courses" id={course.id} value={course.status} name={course.name} />}>
      <button className="link" onClick={() => show(course.id, 'work')}>{due} due</button>
      <button className="link" onClick={() => show(course.id, 'topics')}>{topics.filter((item) => item.status === 'completed').length} of {topics.length} topics</button>
      <button className="link" onClick={() => show(course.id, 'time')}>{minutesText(minutes)} studied</button>
      <button className="link" onClick={() => show(course.id, 'notes')}>{notes} {notes === 1 ? 'note' : 'notes'}</button>
    </Row>
  )
}

function Work({ rows }: { rows: ReturnType<typeof useStore>['data']['assessments'] }) {
  const { now } = useStore()
  const courseName = useCourseName()
  if (rows.length === 0) return <Empty>No assignments or exams here. Add one with its due date and it also shows up in the calendar.</Empty>
  return (
    <ul className="rows">
      {[...rows].sort((a, b) => Number(a.status === 'completed') - Number(b.status === 'completed') || a.due_at.localeCompare(b.due_at)).map((item) => {
        const done = item.status === 'completed'
        return (
          <Row key={item.id} kind="assessments" id={item.id} title={item.title} done={done} when={whenText(item.due_at, now)} late={isLate(item.due_at, done, now)}
            side={<StatusSelect kind="assessments" id={item.id} value={item.status} name={item.title} />}>
            <span>{item.assessment_type === 'exam' ? 'Exam' : 'Assignment'}{courseName(item.course_id) ? ` for ${courseName(item.course_id)}` : ''}</span>
          </Row>
        )
      })}
    </ul>
  )
}

function Topics({ rows }: { rows: ReturnType<typeof useStore>['data']['topics'] }) {
  const courseName = useCourseName()
  if (rows.length === 0) return <Empty>Break a course into topics and mark each one as you finish it.</Empty>
  const order = { in_progress: 0, planned: 1, completed: 2 }
  return (
    <ul className="rows">
      {[...rows].sort((a, b) => order[a.status] - order[b.status] || a.id - b.id).map((item) => (
        <Row key={item.id} kind="topics" id={item.id} title={item.title} done={item.status === 'completed'} side={<StatusSelect kind="topics" id={item.id} value={item.status} name={item.title} />}>
          {courseName(item.course_id) && <span>{courseName(item.course_id)}</span>}
        </Row>
      ))}
    </ul>
  )
}

function Time({ rows }: { rows: ReturnType<typeof useStore>['data']['sessions'] }) {
  const { data, now } = useStore()
  const courseName = useCourseName()
  if (rows.length === 0) return <Empty>Log how long you studied and LifeOS adds it up by day and by course.</Empty>

  const today = startOfDay(now)
  const days = Array.from({ length: 14 }, (_, index) => addDays(today, index - 13)).map((day) => ({
    day, minutes: rows.filter((row) => dayKey(new Date(row.studied_at)) === dayKey(day)).reduce((sum, row) => sum + row.minutes, 0),
  }))
  const most = Math.max(...days.map((item) => item.minutes), 60)
  const week = days.slice(7).reduce((sum, item) => sum + item.minutes, 0)
  const before = days.slice(0, 7).reduce((sum, item) => sum + item.minutes, 0)
  const nameFor = (row: (typeof rows)[number]) =>
    courseName(row.course_id) ?? data.exams.find((exam) => exam.id === row.exam_id)?.exam_name ?? 'Not linked to a course'
  const totals = new Map<string, number>()
  for (const row of rows.filter((item) => new Date(item.studied_at) >= addDays(today, -27))) {
    totals.set(nameFor(row), (totals.get(nameFor(row)) ?? 0) + row.minutes)
  }

  return (
    <>
      <p className="lead">{minutesText(week)} in the last 7 days, {minutesText(before)} in the 7 before.</p>
      <figure className="bars">
        <figcaption>Study time each day, last 14 days</figcaption>
        <ol>
          {days.map(({ day, minutes }) => (
            <li key={dayKey(day)}>
              <span className="value">{minutes > 0 ? minutesText(minutes) : ''}</span>
              <span className="bar" style={{ height: `${(minutes / most) * 100}%` }} />
              <span className={day.getDay() === 0 ? 'label sunday' : 'label'}>{day.getDate()}<span className="sr-only"> {day.toLocaleDateString('en-IN', { month: 'long' })}{minutes === 0 ? ', none' : ''}</span></span>
            </li>
          ))}
        </ol>
      </figure>
      {totals.size > 0 && (
        <>
          <h2>Last four weeks</h2>
          <table>
            <thead><tr><th scope="col">Course or exam</th><th scope="col">Time</th></tr></thead>
            <tbody>{[...totals].sort((a, b) => b[1] - a[1]).map(([name, minutes]) => <tr key={name}><td>{name}</td><td>{minutesText(minutes)}</td></tr>)}</tbody>
          </table>
        </>
      )}
      <h2>Sessions</h2>
      <ul className="rows">
        {[...rows].sort((a, b) => b.studied_at.localeCompare(a.studied_at)).slice(0, 40).map((row) => (
          <Row key={row.id} kind="sessions" id={row.id} title={minutesText(row.minutes)} when={whenText(row.studied_at, now)}>
            <span>{nameFor(row)}</span>{row.note && <span>{row.note}</span>}
          </Row>
        ))}
      </ul>
    </>
  )
}

const isPlaceholder = (content: string) => content.startsWith('Binary attachment stored locally:')

function Notes({ course }: { course: string }) {
  const { data, now } = useStore()
  const courseName = useCourseName()
  const [subject, setSubject] = useState('')
  const matches = (row: { course_id: number | null; subject: string | null }) => (!course || String(row.course_id) === course) && (!subject || row.subject === subject)
  const written = data.notes.filter((note) => !isPlaceholder(note.content))
  const notes = written.filter(matches)
  const files = data.files.filter(matches)
  const subjects = [...new Set([...written, ...data.files].map((row) => row.subject ?? '').filter(Boolean))].sort()
  return (
    <>
      <Upload course={course} />
      {subjects.length > 1 && (
        <div className="filters"><label>Subject <select value={subject} onChange={(event) => setSubject(event.target.value)}>
          <option value="">All</option>{subjects.map((item) => <option key={item}>{item}</option>)}
        </select></label></div>
      )}
      <h2>Notes</h2>
      {notes.length === 0 ? <Empty>No notes here yet. Write one, or add a text or Markdown file above.</Empty> : (
        <ul className="rows">{notes.map((note) => (
          <Row key={note.id} kind="notes" id={note.id} title={note.title} when={whenText(note.created_at, now)}>
            <span>{[note.subject, note.topic, courseName(note.course_id)].filter(Boolean).join(', ')}</span>
            <span className="preview">{note.content.slice(0, 160)}</span>
          </Row>
        ))}</ul>
      )}
      <h2>Files</h2>
      {files.length === 0 ? <Empty>PDFs, slides, photos and anything else up to 15 MB can be kept here.</Empty> : (
        <ul className="rows">{files.map((file) => (
          <Row key={file.id} kind="files" id={file.id} title={file.filename} when={sizeText(file.size_bytes)} side={<a href={fileUrl(file.id)} download={file.filename}>Download</a>}>
            <span>{[file.subject, file.topic, courseName(file.course_id)].filter(Boolean).join(', ')}</span>
          </Row>
        ))}</ul>
      )}
    </>
  )
}

const LIMIT = 15 * 1024 * 1024

function readBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result).split(',', 2)[1] ?? '')
    reader.onerror = () => reject(new Error(`${file.name} could not be read.`))
    reader.readAsDataURL(file)
  })
}

function Upload({ course }: { course: string }) {
  const { data, add, attempt, say } = useStore()
  const [subject, setSubject] = useState('')
  const [topic, setTopic] = useState('')
  const [semester, setSemester] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget
    const files = [...((form.elements.namedItem('files') as HTMLInputElement).files ?? [])]
    const tooBig = files.find((file) => file.size > LIMIT)
    if (tooBig) return say(`${tooBig.name} is larger than 15 MB.`, true)
    const blank = files.find((file) => file.size === 0)
    if (blank) return say(`${blank.name} is empty.`, true)
    setBusy(true)
    void attempt(async () => {
      for (const file of files) {
        const common = { subject: subject.trim(), topic: topic.trim(), semester: semester || undefined, course_id: course ? Number(course) : undefined, filename: file.name }
        // Short text files become notes that can be searched and edited; everything else is kept as it is.
        if (/\.(txt|md)$/i.test(file.name) && file.size < 1_000_000) await add('notes', { ...common, title: file.name.replace(/\.[^.]+$/, ''), content: await file.text() })
        else await add('files', { ...common, media_type: file.type || 'application/octet-stream', content_base64: await readBase64(file) })
      }
      form.reset()
      say(files.length === 1 ? 'File saved.' : `${files.length} files saved.`)
    }).finally(() => setBusy(false))
  }

  return (
    <form className="upload" onSubmit={submit}>
      <label>Add files <input name="files" type="file" multiple required /></label>
      <label>Subject <input value={subject} required maxLength={120} list="subjects" onChange={(event) => setSubject(event.target.value)} /></label>
      <datalist id="subjects">{[...new Set(data.notes.map((note) => note.subject))].map((item) => <option key={item} value={item} />)}</datalist>
      <label>Topic <input value={topic} required maxLength={200} onChange={(event) => setTopic(event.target.value)} /></label>
      {data.semesters.length > 0 && (
        <label>Semester <select value={semester} onChange={(event) => setSemester(event.target.value)}><option value="">None</option>{data.semesters.map((item) => <option key={item.id}>{item.name}</option>)}</select></label>
      )}
      <button className="main" disabled={busy}>{busy ? 'Saving' : 'Save files'}</button>
    </form>
  )
}
