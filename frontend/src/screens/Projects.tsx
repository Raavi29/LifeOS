import { useState } from 'react'
import type { ProjectStatus } from '../api'
import { whenText, isLate } from '../dates'
import { splitTags } from '../kinds'
import { Empty, NewButton, Page, StatusSelect, Tabs, WebLink } from '../parts'
import { useStore } from '../store'
import { TaskRow } from './Tasks'

export function Projects() {
  const { data, now, open } = useStore()
  const [view, setView] = useState<ProjectStatus>('active')
  const projects = data.projects.filter((project) => project.status === view)
    .sort((a, b) => (a.target_date ?? '9').localeCompare(b.target_date ?? '9') || a.name.localeCompare(b.name))
  return (
    <Page title="Projects" action={<NewButton kind="projects">New project</NewButton>}>
      <Tabs label="Which projects" value={view} onChange={setView} options={[['active', 'Active'], ['paused', 'Paused'], ['completed', 'Finished']]} />
      {projects.length === 0 && <Empty>{view === 'active' ? 'A project groups tasks and calendar blocks that lead to one result. Start one.' : `No ${view === 'paused' ? 'paused' : 'finished'} projects.`}</Empty>}
      {projects.map((project) => {
        const tasks = data.tasks.filter((task) => task.project_id === project.id && !task.archived)
        const done = tasks.filter((task) => task.status === 'done').length
        const openTasks = tasks.filter((task) => task.status !== 'done').sort((a, b) => (a.due_at ?? '9').localeCompare(b.due_at ?? '9') || a.priority - b.priority)
        const next = data.events.filter((event) => event.project_id === project.id && new Date(event.end_at) > now).sort((a, b) => a.start_at.localeCompare(b.start_at))[0]
        return (
          <section className="block" key={project.id}>
            <header>
              <h2><button className="row-title" onClick={() => open({ kind: 'projects', id: project.id })}>{project.name}</button></h2>
              {project.target_date && <span className={isLate(project.target_date, project.status === 'completed', now) ? 'when late' : 'when'}>Finish by {whenText(project.target_date, now)}</span>}
              <StatusSelect kind="projects" id={project.id} value={project.status} name={project.name} />
            </header>
            {project.description && <p>{project.description}</p>}
            <p className="row-more">
              <WebLink href={project.link_url}>Open its link</WebLink>
              {splitTags(project.tags).map((tag) => <span className="tag" key={tag}>{tag}</span>)}
              {next && <span>Next block: {whenText(next.start_at, now)}</span>}
            </p>
            {tasks.length > 0 && (
              <label className="progress">{done} of {tasks.length} tasks done <progress value={done} max={tasks.length} /></label>
            )}
            {openTasks.length > 0 && <ul className="rows">{openTasks.map((task) => <TaskRow key={task.id} task={task} hideProject />)}</ul>}
            <p className="buttons">
              <NewButton kind="tasks" plain starting={{ project_id: project.id }}>Add a task</NewButton>
              <NewButton kind="events" plain starting={{ project_id: project.id, title: project.name }}>Block time</NewButton>
            </p>
          </section>
        )
      })}
    </Page>
  )
}
