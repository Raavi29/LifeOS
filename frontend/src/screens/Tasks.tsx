import { useState } from 'react'
import type { FormEvent } from 'react'
import type { Task } from '../api'
import { whenText, isLate } from '../dates'
import { labelOf, splitTags } from '../kinds'
import { Empty, NewButton, Page, Row, StatusSelect, Tabs } from '../parts'
import { useStore } from '../store'

type View = 'open' | 'done' | 'archived' | 'deadlines'

export function Tasks() {
  const { data, now, add, attempt, say, change } = useStore()
  const [view, setView] = useState<View>('open')
  const [project, setProject] = useState('')
  const [tag, setTag] = useState('')
  const [text, setText] = useState('')

  const inView = (task: Task) => view === 'archived' ? task.archived : !task.archived && (view === 'done' ? task.status === 'done' : task.status !== 'done')
  const tasks = data.tasks
    .filter((task) => inView(task) && (!project || String(task.project_id) === project) && (!tag || splitTags(task.tags).includes(tag)))
    .sort((a, b) => view === 'open'
      ? (a.due_at ?? '9').localeCompare(b.due_at ?? '9') || a.priority - b.priority || a.id - b.id
      : b.updated_at.localeCompare(a.updated_at))
  const tags = [...new Set(data.tasks.filter((task) => !task.archived).flatMap((task) => splitTags(task.tags)))].sort()
  const deadlines = [...data.deadlines].sort((a, b) => Number(a.status === 'completed') - Number(b.status === 'completed') || a.due_at.localeCompare(b.due_at))

  const quickAdd = (event: FormEvent) => {
    event.preventDefault()
    if (!text.trim()) return
    void attempt(async () => {
      await add('tasks', { title: text.trim(), project_id: project ? Number(project) : undefined, tags: tag })
      setText('')
      setView('open')
      say('Task added.')
    })
  }

  return (
    <Page title="Tasks" action={view === 'deadlines' ? <NewButton kind="deadlines">New deadline</NewButton> : <NewButton kind="tasks" starting={{ project_id: project || null, tags: tag }}>New task</NewButton>}>
      <Tabs label="Which tasks" value={view} onChange={setView} options={[['open', 'Open'], ['done', 'Done'], ['archived', 'Archived'], ['deadlines', 'Deadlines']]} />
      {view === 'deadlines' ? (
        deadlines.length === 0 ? <Empty>Deadlines are dates someone else set: a fee, a form, a submission. Add the first one.</Empty> : (
          <ul className="rows">
            {deadlines.map((item) => {
              const done = item.status === 'completed'
              return (
                <Row key={item.id} kind="deadlines" id={item.id} title={item.title} done={done} late={isLate(item.due_at, done, now)} when={whenText(item.due_at, now)}
                  before={<input type="checkbox" checked={done} aria-label={`Met: ${item.title}`} onChange={() => void attempt(() => change('deadlines', item.id, { status: done ? 'open' : 'completed' }))} />}>
                  <span>Set by {item.source}</span>
                </Row>
              )
            })}
          </ul>
        )
      ) : (
        <>
          <div className="filters">
            <form className="quick" onSubmit={quickAdd}>
              <label htmlFor="new-task">Add a task</label>
              <input id="new-task" value={text} maxLength={200} onChange={(event) => setText(event.target.value)} />
              <button className="main" disabled={!text.trim()}>Add</button>
            </form>
            {data.projects.length > 0 && (
              <label>Project <select value={project} onChange={(event) => setProject(event.target.value)}>
                <option value="">All</option>
                {data.projects.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
              </select></label>
            )}
            {tags.length > 0 && (
              <label>Tag <select value={tag} onChange={(event) => setTag(event.target.value)}>
                <option value="">All</option>
                {tags.map((item) => <option key={item}>{item}</option>)}
              </select></label>
            )}
          </div>
          {tasks.length === 0 ? (
            <Empty>{project || tag ? 'No tasks match this project and tag.' : view === 'open' ? 'Nothing open. Add the next small step above.' : view === 'done' ? 'Finished tasks collect here.' : 'Archived tasks are hidden everywhere else and kept here.'}</Empty>
          ) : <ul className="rows">{tasks.map((task) => <TaskRow key={task.id} task={task} />)}</ul>}
        </>
      )}
    </Page>
  )
}

export function TaskRow({ task, hideProject }: { task: Task; hideProject?: boolean }) {
  const { data, now, finishTask } = useStore()
  const project = data.projects.find((item) => item.id === task.project_id)
  const done = task.status === 'done'
  const more = [
    !hideProject && project && <span key="p">{project.name}</span>,
    task.priority === 1 && <strong key="h">High priority</strong>,
    task.priority === 3 && <span key="l">Low priority</span>,
    task.recurrence_rule && <span key="r">{task.recurrence_rule === 'daily' ? 'Every day' : 'Every week'}</span>,
    ...splitTags(task.tags).map((tag) => <span className="tag" key={`t-${tag}`}>{tag}</span>),
  ].filter(Boolean)
  return (
    <Row kind="tasks" id={task.id} title={task.title} done={done} late={isLate(task.due_at, done, now)}
      when={task.due_at && whenText(task.due_at, now)}
      before={<input type="checkbox" checked={done} onChange={() => void finishTask(task)} aria-label={`Done: ${task.title}`} />}
      side={task.archived ? <span className="when">{labelOf('tasks', task.status)}</span> : <StatusSelect kind="tasks" id={task.id} value={task.status} name={task.title} />}>
      {more.length > 0 && more}
    </Row>
  )
}
