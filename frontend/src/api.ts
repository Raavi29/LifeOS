export type TaskStatus = 'todo' | 'in_progress' | 'done'
export type DeadlineStatus = 'open' | 'completed'
export type ProjectStatus = 'active' | 'paused' | 'completed'
export type ReminderStatus = 'pending' | 'dismissed'

export interface Task {
  id: number
  title: string
  description: string | null
  status: TaskStatus
  archived: boolean
  priority: number
  due_at: string | null
  created_at: string
  updated_at: string
}

export interface Deadline {
  id: number
  title: string
  due_at: string
  status: DeadlineStatus
  source: string
  description: string | null
  task_id: number | null
  created_at: string
}

export interface Project {
  id: number
  name: string
  description: string | null
  status: ProjectStatus
  target_date: string | null
  created_at: string
  updated_at: string
}

export interface CalendarEvent {
  id: number
  title: string
  start_at: string
  end_at: string
  event_type: string
  location: string | null
  task_id: number | null
  project_id: number | null
  created_at: string
}

export interface Reminder {
  id: number
  title: string
  remind_at: string
  status: ReminderStatus
  delivery: 'in_app'
  task_id: number | null
  deadline_id: number | null
  created_at: string
}

export interface AcademicCourse {
  id: number
  name: string
  code: string | null
  semester: string | null
  status: 'active' | 'completed'
  created_at: string
}

export interface StudyItem {
  id: number
  title: string
  item_type: string
  status: 'planned' | 'in_progress' | 'completed'
  course_id: number | null
  task_id: number | null
  created_at: string
}

export interface AcademicNote {
  id: number
  title: string
  filename: string
  content: string
  semester: string | null
  course_id: number | null
  subject: string | null
  topic: string | null
  created_at: string
}

export interface AcademicSemester {
  id: number
  name: string
  start_date: string | null
  end_date: string | null
  created_at: string
}

export interface AcademicAssessment {
  id: number
  title: string
  assessment_type: 'assignment' | 'exam'
  due_at: string
  status: 'planned' | 'in_progress' | 'completed'
  course_id: number | null
  description: string | null
  task_id: number | null
  deadline_id: number | null
  created_at: string
}

export interface AcademicAttachment {
  id: number
  filename: string
  media_type: string
  size_bytes: number
  note_id: number
  semester: string | null
  course_id: number | null
  subject: string | null
  topic: string | null
  created_at: string
}

export interface AgentSkill {
  id: number
  name: string
  description: string
  version: string
  scope: string
  active: boolean
  requires_review: boolean
  created_at: string
  updated_at: string
}

export interface AgentRun {
  id: number
  skill_id: number
  input_text: string
  prompt_package: string
  status: string
  created_at: string
}

export interface Opportunity {
  id: number
  title: string
  organization: string
  opportunity_type: string
  source_url: string | null
  deadline_at: string | null
  status: 'saved' | 'qualified' | 'applied' | 'rejected' | 'closed'
  fit_notes: string | null
  follow_up_at: string | null
  created_at: string
  updated_at: string
}

export interface ResearchRecord {
  id: number
  title: string
  area: string
  status: 'idea' | 'active' | 'paused' | 'completed'
  target_date: string | null
  next_action: string | null
  source_url: string | null
  notes: string | null
  created_at: string
  updated_at: string
}

export interface ExamPreparation {
  id: number
  exam_name: string
  subject: string
  status: 'planned' | 'active' | 'paused' | 'completed'
  target_date: string | null
  next_action: string | null
  syllabus_notes: string | null
  created_at: string
  updated_at: string
}

export interface ExtracurricularRecord {
  id: number
  title: string
  organization: string
  category: string
  role: string | null
  status: 'planned' | 'active' | 'paused' | 'completed'
  start_date: string | null
  end_date: string | null
  notes: string | null
  source_url: string | null
  created_at: string
  updated_at: string
}

export interface WritingVoiceSample {
  id: number
  title: string
  content: string
  created_at: string
}

export interface LinkedInDraft {
  id: number
  title: string
  body: string
  event_context: string | null
  media_references: string | null
  status: 'draft' | 'approved' | 'archived'
  created_at: string
  updated_at: string
}

const api = async <T>(path: string, options?: RequestInit): Promise<T> => {
  const response = await fetch(`/api${path}`, {
    headers: { 'Content-Type': 'application/json', ...options?.headers },
    ...options,
  })
  if (!response.ok) {
    const detail = await response.json().catch(() => null) as { detail?: string } | null
    throw new Error(detail?.detail ?? `Request failed (${response.status})`)
  }
  return response.json() as Promise<T>
}

export const getTasks = () => api<Task[]>('/tasks')
export const searchTasks = (search: string) =>
  api<Task[]>(`/tasks?search=${encodeURIComponent(search)}`)
export const createTask = (payload: { title: string; priority?: number; due_at?: string }) =>
  api<Task>('/tasks', { method: 'POST', body: JSON.stringify(payload) })
export const updateTask = (id: number, changes: Partial<Pick<Task, 'title' | 'status' | 'priority' | 'due_at'>>) =>
  api<Task>(`/tasks/${id}`, { method: 'PATCH', body: JSON.stringify(changes) })
export const archiveTask = (id: number) =>
  api<Task>(`/tasks/${id}/archive`, { method: 'POST' })
export const getDeadlines = () => api<Deadline[]>('/deadlines')
export const createDeadline = (payload: {
  title: string
  due_at: string
  source: string
  task_id?: number
}) => api<Deadline>('/deadlines', { method: 'POST', body: JSON.stringify(payload) })
export const updateDeadline = (id: number, status: DeadlineStatus) =>
  api<Deadline>(`/deadlines/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) })
export const getProjects = () => api<Project[]>('/projects')
export const createProject = (payload: { name: string; target_date?: string }) =>
  api<Project>('/projects', { method: 'POST', body: JSON.stringify(payload) })
export const updateProject = (id: number, changes: Partial<Pick<Project, 'name' | 'description' | 'status' | 'target_date'>>) =>
  api<Project>(`/projects/${id}`, { method: 'PATCH', body: JSON.stringify(changes) })
export const getEvents = () => api<CalendarEvent[]>('/events')
export const getReminders = () => api<Reminder[]>('/reminders?status=pending')
export const createReminder = (title: string, remind_at: string, task_id?: number) =>
  api<Reminder>('/reminders', { method: 'POST', body: JSON.stringify({ title, remind_at, task_id }) })
export const dismissReminder = (id: number) =>
  api<Reminder>(`/reminders/${id}/dismiss`, { method: 'POST' })
export const getCourses = () => api<AcademicCourse[]>('/academics/courses')
export const createCourse = (name: string, code?: string, semester?: string) =>
  api<AcademicCourse>('/academics/courses', { method: 'POST', body: JSON.stringify({ name, code, semester }) })
export const updateCourse = (id: number, status: AcademicCourse['status']) =>
  api<AcademicCourse>(`/academics/courses/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) })
export const getStudyItems = () => api<StudyItem[]>('/academics/study-items')
export const createStudyItem = (title: string, course_id?: number) =>
  api<StudyItem>('/academics/study-items', { method: 'POST', body: JSON.stringify({ title, course_id }) })
export const updateStudyItem = (id: number, status: StudyItem['status']) =>
  api<StudyItem>(`/academics/study-items/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) })
export const getNotes = (courseId?: number) =>
  api<AcademicNote[]>(courseId ? `/academics/notes?course_id=${courseId}` : '/academics/notes')
export const createNote = (payload: {
  title: string
  filename: string
  content: string
  semester?: string
  course_id?: number
  subject?: string
  topic?: string
}) => api<AcademicNote>('/academics/notes', { method: 'POST', body: JSON.stringify(payload) })
export const getAttachments = () => api<AcademicAttachment[]>('/academics/attachments')
export const createAttachment = (payload: {
  filename: string
  media_type: string
  content_base64: string
  title?: string
  semester?: string
  course_id?: number
  subject?: string
  topic?: string
}) => api<AcademicAttachment>('/academics/attachments', { method: 'POST', body: JSON.stringify(payload) })
export const getSemesters = () => api<AcademicSemester[]>('/academics/semesters')
export const createSemester = (name: string) =>
  api<AcademicSemester>('/academics/semesters', { method: 'POST', body: JSON.stringify({ name }) })
export const getAssessments = () => api<AcademicAssessment[]>('/academics/assessments')
export const createAssessment = (payload: {
  title: string
  assessment_type: AcademicAssessment['assessment_type']
  due_at: string
  course_id?: number
}) => api<AcademicAssessment>('/academics/assessments', { method: 'POST', body: JSON.stringify(payload) })
export const updateAssessment = (id: number, status: AcademicAssessment['status']) =>
  api<AcademicAssessment>(`/academics/assessments/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) })
export const getAgentSkills = () => api<AgentSkill[]>('/agent-skills')
export const createAgentSkill = (payload: { name: string; description: string; instructions: string; scope?: string }) =>
  api<AgentSkill>('/agent-skills', { method: 'POST', body: JSON.stringify(payload) })
export const updateAgentSkill = (id: number, active: boolean) =>
  api<AgentSkill>(`/agent-skills/${id}`, { method: 'PATCH', body: JSON.stringify({ active }) })
export const createAgentRun = (skill_id: number, input_text: string) =>
  api<AgentRun>('/agent-runs', { method: 'POST', body: JSON.stringify({ skill_id, input_text }) })
export const getAgentRuns = () => api<AgentRun[]>('/agent-runs')
export const getOpportunities = () => api<Opportunity[]>('/opportunities')
export const createOpportunity = (payload: {
  title: string
  organization: string
  opportunity_type?: string
  deadline_at?: string
  source_url?: string
  fit_notes?: string
}) => api<Opportunity>('/opportunities', { method: 'POST', body: JSON.stringify(payload) })
export const updateOpportunity = (id: number, status: Opportunity['status']) =>
  api<Opportunity>(`/opportunities/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) })
export const getResearch = () => api<ResearchRecord[]>('/research')
export const createResearch = (payload: { title: string; area: string; target_date?: string; next_action?: string }) =>
  api<ResearchRecord>('/research', { method: 'POST', body: JSON.stringify(payload) })
export const updateResearch = (id: number, status: ResearchRecord['status']) =>
  api<ResearchRecord>(`/research/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) })
export const getExamPreparation = () => api<ExamPreparation[]>('/exam-preparation')
export const createExamPreparation = (payload: { exam_name: string; subject: string; target_date?: string; next_action?: string }) =>
  api<ExamPreparation>('/exam-preparation', { method: 'POST', body: JSON.stringify(payload) })
export const updateExamPreparation = (id: number, status: ExamPreparation['status']) =>
  api<ExamPreparation>(`/exam-preparation/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) })
export const getExtracurriculars = () => api<ExtracurricularRecord[]>('/extracurriculars')
export const createExtracurricular = (payload: {
  title: string
  organization: string
  category?: string
  role?: string
  start_date?: string
  end_date?: string
  notes?: string
}) => api<ExtracurricularRecord>('/extracurriculars', { method: 'POST', body: JSON.stringify(payload) })
export const updateExtracurricular = (id: number, status: ExtracurricularRecord['status']) =>
  api<ExtracurricularRecord>(`/extracurriculars/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) })
export const getVoiceSamples = () => api<WritingVoiceSample[]>('/writing/voice-samples')
export const createVoiceSample = (title: string, content: string) =>
  api<WritingVoiceSample>('/writing/voice-samples', { method: 'POST', body: JSON.stringify({ title, content }) })
export const getLinkedInDrafts = () => api<LinkedInDraft[]>('/writing/linkedin-drafts')
export const createLinkedInDraft = (payload: { title: string; body: string; event_context?: string; media_references?: string }) =>
  api<LinkedInDraft>('/writing/linkedin-drafts', { method: 'POST', body: JSON.stringify(payload) })
export const updateLinkedInDraft = (id: number, status: LinkedInDraft['status']) =>
  api<LinkedInDraft>(`/writing/linkedin-drafts/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) })
export const createEvent = (payload: {
  title: string
  start_at: string
  end_at: string
  event_type?: string
  project_id?: number
}) => api<CalendarEvent>('/events', { method: 'POST', body: JSON.stringify(payload) })
export const deleteEvent = (id: number) =>
  api<void>(`/events/${id}`, { method: 'DELETE' })
