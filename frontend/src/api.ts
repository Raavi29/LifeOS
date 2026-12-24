// Typed access to the LIFEOS API. Every record comes from the local server; nothing here is made up.

export type TaskStatus = 'todo' | 'in_progress' | 'done'
export type ProjectStatus = 'active' | 'paused' | 'completed'
export type StudyStatus = 'planned' | 'in_progress' | 'completed'
export type PlanStatus = 'planned' | 'active' | 'paused' | 'completed'
export type ResearchStatus = 'idea' | 'active' | 'paused' | 'completed'
export type OpportunityStatus = 'saved' | 'qualified' | 'applied' | 'rejected' | 'closed'
export type DraftStatus = 'draft' | 'approved' | 'archived'

interface Base { id: number; created_at: string }

export interface Task extends Base {
  title: string; description: string | null; status: TaskStatus; archived: boolean; priority: number
  due_at: string | null; recurrence_rule: 'daily' | 'weekly' | null; recurrence_parent_id: number | null
  project_id: number | null; tags: string; updated_at: string
}
export interface Project extends Base {
  name: string; description: string | null; status: ProjectStatus; target_date: string | null
  link_url: string | null; tags: string; updated_at: string
}
export interface Deadline extends Base {
  title: string; due_at: string; status: 'open' | 'completed'; source: string; description: string | null; task_id: number | null
}
export interface CalendarEvent extends Base {
  title: string; start_at: string; end_at: string; event_type: string; location: string | null
  task_id: number | null; project_id: number | null
}
export interface Reminder extends Base { title: string; remind_at: string; status: 'pending' | 'dismissed' }
export interface Semester extends Base { name: string; start_date: string | null; end_date: string | null }
export interface Course extends Base { name: string; code: string | null; semester: string | null; status: 'active' | 'completed' }
export interface Assessment extends Base {
  title: string; assessment_type: 'assignment' | 'exam'; due_at: string; status: StudyStatus
  course_id: number | null; description: string | null
}
export interface Topic extends Base { title: string; item_type: string; status: StudyStatus; course_id: number | null }
export interface Note extends Base {
  title: string; filename: string; content: string; semester: string | null; course_id: number | null; subject: string; topic: string
}
export interface StoredFile extends Base {
  filename: string; media_type: string; size_bytes: number; note_id: number | null; semester: string | null
  course_id: number | null; subject: string | null; topic: string | null
}
export interface StudySession extends Base {
  minutes: number; studied_at: string; course_id: number | null; exam_id: number | null; note: string | null
}
export interface Exam extends Base {
  exam_name: string; subject: string; status: PlanStatus; target_date: string | null
  next_action: string | null; syllabus_notes: string | null
}
export interface Opportunity extends Base {
  title: string; organization: string; opportunity_type: string; source_url: string | null; deadline_at: string | null
  status: OpportunityStatus; fit_notes: string | null; follow_up_at: string | null
}
export interface Research extends Base {
  title: string; area: string; status: ResearchStatus; target_date: string | null
  next_action: string | null; source_url: string | null; notes: string | null
}
export interface Activity extends Base {
  title: string; organization: string; category: string; role: string | null; status: PlanStatus
  start_date: string | null; end_date: string | null; notes: string | null; source_url: string | null
}
export interface Sample extends Base { title: string; content: string }
export interface Draft extends Base {
  title: string; body: string; event_context: string | null; media_references: string | null; status: DraftStatus; updated_at: string
}
export interface Skill extends Base { name: string; description: string; version: string; scope: string; active: boolean }
export interface PreparedPrompt extends Base { skill_id: number; input_text: string; prompt_package: string }

export interface Records {
  tasks: Task; projects: Project; deadlines: Deadline; events: CalendarEvent; reminders: Reminder
  semesters: Semester; courses: Course; assessments: Assessment; topics: Topic; notes: Note; files: StoredFile
  sessions: StudySession; exams: Exam; opportunities: Opportunity; research: Research; activities: Activity
  samples: Sample; drafts: Draft; skills: Skill; prompts: PreparedPrompt
}
export type Kind = keyof Records
export type AllRecords = { [K in Kind]: Records[K][] }

const PATHS: Record<Kind, string> = {
  tasks: 'tasks', projects: 'projects', deadlines: 'deadlines', events: 'events', reminders: 'reminders',
  semesters: 'academics/semesters', courses: 'academics/courses', assessments: 'academics/assessments',
  topics: 'academics/study-items', notes: 'academics/notes', files: 'academics/attachments',
  sessions: 'study-sessions', exams: 'exam-preparation', opportunities: 'opportunities', research: 'research',
  activities: 'extracurriculars', samples: 'writing/voice-samples', drafts: 'writing/linkedin-drafts',
  skills: 'agent-skills', prompts: 'agent-runs',
}
export const KINDS = Object.keys(PATHS) as Kind[]

export class Unreachable extends Error {}

function explain(detail: unknown, status: number): string {
  if (typeof detail === 'string') return detail
  if (Array.isArray(detail)) {
    return detail
      .map((item: { loc?: unknown[]; msg?: string }) => {
        const field = String(item.loc?.at(-1) ?? '').replaceAll('_', ' ')
        const message = (item.msg ?? 'is not valid').replace(/^Value error, /, '')
        return field && field !== 'body' ? `${field[0].toUpperCase()}${field.slice(1)}: ${message}` : message
      })
      .join('. ')
  }
  return `The server answered with error ${status}.`
}

async function request(path: string, init?: RequestInit): Promise<Response> {
  let response: Response
  try {
    response = await fetch(`/api/${path}`, init)
  } catch {
    throw new Unreachable("LifeOS can't reach its server.")
  }
  if (response.ok) return response
  const body = (await response.json().catch(() => null)) as { detail?: unknown } | null
  // The dev server answers for a stopped API with an empty 5xx.
  if (body === null && response.status >= 500) throw new Unreachable("LifeOS can't reach its server.")
  throw new Error(explain(body?.detail, response.status))
}

const json = (method: string, body: unknown): RequestInit => ({
  method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
})

export type Values = Record<string, unknown>

export async function list<K extends Kind>(kind: K): Promise<Records[K][]> {
  const query = kind === 'tasks' ? '?include_archived=true' : ''
  return (await request(PATHS[kind] + query)).json()
}
export async function create<K extends Kind>(kind: K, body: Values): Promise<Records[K]> {
  return (await request(PATHS[kind], json('POST', body))).json()
}
export async function update<K extends Kind>(kind: K, id: number, body: Values): Promise<Records[K]> {
  return (await request(`${PATHS[kind]}/${id}`, json('PATCH', body))).json()
}
export async function remove(kind: Kind, id: number): Promise<void> {
  await request(`${PATHS[kind]}/${id}`, { method: 'DELETE' })
}
export async function nextOccurrence(taskId: number): Promise<Task> {
  return (await request(`tasks/${taskId}/generate-next`, { method: 'POST' })).json()
}
export const fileUrl = (id: number) => `/api/academics/attachments/${id}`

export type AgendaKind =
  | 'event' | 'task' | 'deadline' | 'assessment' | 'exam' | 'opportunity' | 'follow_up' | 'research' | 'project' | 'reminder'
export interface AgendaEntry {
  kind: AgendaKind; id: number; title: string; at: string; until: string | null; done: boolean; detail: string | null
}
export async function getAgenda(start: Date, end: Date): Promise<AgendaEntry[]> {
  const query = new URLSearchParams({ start: start.toISOString(), end: end.toISOString() })
  return (await request(`agenda?${query}`)).json()
}

export interface SearchHit { kind: string; id: number; title: string; detail: string | null }
export async function search(text: string): Promise<SearchHit[]> {
  return (await request(`search?${new URLSearchParams({ q: text })}`)).json()
}

export interface DataSummary {
  schema_version: number; size_bytes: number; records: number; location: string | null
  copies: { name: string; size_bytes: number; made_at: string }[]
}
export async function getDataSummary(): Promise<DataSummary> {
  return (await request('data/summary')).json()
}
export async function restore(file: File): Promise<{ records: number; previous_copy: string }> {
  return (await request('data/restore?replace=true', {
    method: 'POST', headers: { 'Content-Type': 'application/octet-stream' }, body: file,
  })).json()
}
