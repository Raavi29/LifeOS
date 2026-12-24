// What each kind of record is called, which fields its form has, and which words its statuses use.
import type { AgendaKind, Kind } from './api'

export type Choice = [value: string, label: string]
export interface Field {
  name: string
  label: string
  type?: 'text' | 'long' | 'when' | 'day' | 'choice' | 'number' | 'link' | 'record'
  required?: boolean
  choices?: Choice[]
  /** For `record`: which records can be picked. */
  from?: Kind
  hint?: string
  half?: boolean
  max?: number
  start?: string
  /** Left out of the form when a saved record is opened. */
  onlyNew?: boolean
}
interface KindInfo { one: string; saved: string; fields: Field[]; removeNote?: string }

const planStatus: Choice[] = [['planned', 'Planned'], ['active', 'Active'], ['paused', 'Paused'], ['completed', 'Finished']]
const studyStatus: Choice[] = [['planned', 'Not started'], ['in_progress', 'In progress'], ['completed', 'Finished']]

export const STATUS: Partial<Record<Kind, Choice[]>> = {
  tasks: [['todo', 'To do'], ['in_progress', 'Doing'], ['done', 'Done']],
  projects: [['active', 'Active'], ['paused', 'Paused'], ['completed', 'Finished']],
  deadlines: [['open', 'Open'], ['completed', 'Met']],
  assessments: studyStatus,
  topics: studyStatus,
  courses: [['active', 'Taking now'], ['completed', 'Finished']],
  exams: planStatus,
  activities: planStatus,
  research: [['idea', 'Idea'], ['active', 'Active'], ['paused', 'Paused'], ['completed', 'Finished']],
  opportunities: [['saved', 'Saved'], ['qualified', 'Good fit'], ['applied', 'Applied'], ['rejected', 'Not selected'], ['closed', 'Closed']],
  drafts: [['draft', 'Draft'], ['approved', 'Ready to post'], ['archived', 'Archived']],
}

const status = (kind: Kind): Field => ({ name: 'status', label: 'Status', type: 'choice', choices: STATUS[kind], start: STATUS[kind]![0][0], half: true })
const title = (label: string, name = 'title', max = 200): Field => ({ name, label, required: true, max })
const tags: Field = { name: 'tags', label: 'Tags', hint: 'Separate them with commas', max: 400 }
const course: Field = { name: 'course_id', label: 'Course', type: 'record', from: 'courses', half: true }
const semester: Field = { name: 'semester', label: 'Semester', type: 'record', from: 'semesters', half: true }

export const INFO: Record<Kind, KindInfo> = {
  tasks: {
    one: 'task', saved: 'Task saved',
    fields: [
      title('Task'),
      { name: 'due_at', label: 'Due', type: 'when', half: true },
      { name: 'priority', label: 'Priority', type: 'choice', choices: [['1', 'High'], ['2', 'Normal'], ['3', 'Low']], start: '2', half: true },
      { name: 'project_id', label: 'Project', type: 'record', from: 'projects', half: true },
      { name: 'recurrence_rule', label: 'Repeats', type: 'choice', choices: [['', 'Never'], ['daily', 'Every day'], ['weekly', 'Every week']], half: true, hint: 'Needs a due date' },
      { ...status('tasks'), half: false },
      tags,
      { name: 'description', label: 'Details', type: 'long', max: 2000 },
    ],
  },
  projects: {
    one: 'project', saved: 'Project saved', removeNote: 'Its tasks and calendar blocks stay, without the project.',
    fields: [
      title('Project', 'name'),
      { name: 'target_date', label: 'Finish by', type: 'day', half: true }, status('projects'),
      { name: 'link_url', label: 'Link', type: 'link', hint: 'For example its GitHub page' },
      tags,
      { name: 'description', label: 'What it is for', type: 'long', max: 2000 },
    ],
  },
  deadlines: {
    one: 'deadline', saved: 'Deadline saved',
    fields: [
      title('Deadline'),
      { name: 'due_at', label: 'Due', type: 'when', required: true, half: true },
      { name: 'source', label: 'Who set it', required: true, half: true, max: 100, hint: 'College, bank, a contest' },
      status('deadlines'),
      { name: 'task_id', label: 'Task', type: 'record', from: 'tasks', half: true },
      { name: 'description', label: 'Details', type: 'long', max: 2000 },
    ],
  },
  events: {
    one: 'calendar block', saved: 'Added to the calendar',
    fields: [
      title('What is happening'),
      { name: 'start_at', label: 'Starts', type: 'when', required: true, half: true },
      { name: 'end_at', label: 'Ends', type: 'when', required: true, half: true },
      { name: 'event_type', label: 'Kind', type: 'choice', choices: [['focus', 'Focus time'], ['class', 'Class'], ['meeting', 'Meeting'], ['personal', 'Personal'], ['flexible', 'Flexible']], start: 'focus', half: true },
      { name: 'location', label: 'Place', half: true, max: 200 },
      { name: 'project_id', label: 'Project', type: 'record', from: 'projects', half: true },
      { name: 'task_id', label: 'Task', type: 'record', from: 'tasks', half: true },
    ],
  },
  reminders: {
    one: 'reminder', saved: 'Reminder saved',
    fields: [
      title('Remind me to'),
      { name: 'remind_at', label: 'When', type: 'when', required: true, hint: 'Shows up here while LifeOS is open. It cannot reach your phone.' },
    ],
  },
  semesters: {
    one: 'semester', saved: 'Semester saved', removeNote: 'Courses and notes keep the semester name as text.',
    fields: [
      title('Semester', 'name', 100),
      { name: 'start_date', label: 'Starts', type: 'day', half: true }, { name: 'end_date', label: 'Ends', type: 'day', half: true },
    ],
  },
  courses: {
    one: 'course', saved: 'Course saved', removeNote: 'Its assignments, topics, notes and study time stay, without the course.',
    fields: [title('Course', 'name'), { name: 'code', label: 'Code', half: true, max: 50 }, semester, status('courses')],
  },
  assessments: {
    one: 'assignment or exam', saved: 'Saved',
    fields: [
      title('Assignment or exam'),
      { name: 'assessment_type', label: 'Kind', type: 'choice', choices: [['assignment', 'Assignment'], ['exam', 'Exam']], start: 'assignment', half: true },
      { name: 'due_at', label: 'Due', type: 'when', required: true, half: true },
      course, status('assessments'),
      { name: 'description', label: 'Details', type: 'long', max: 2000 },
    ],
  },
  topics: {
    one: 'topic', saved: 'Topic saved',
    fields: [title('Topic'), course, status('topics')],
  },
  notes: {
    one: 'note', saved: 'Note saved',
    fields: [
      title('Title'),
      { name: 'subject', label: 'Subject', required: true, half: true, max: 120 },
      { name: 'topic', label: 'Topic', required: true, half: true, max: 200 },
      course, semester,
      { name: 'content', label: 'Note', type: 'long', required: true, max: 1_000_000 },
    ],
  },
  files: { one: 'file', saved: 'File saved', fields: [] },
  sessions: {
    one: 'study time', saved: 'Study time saved',
    fields: [
      { name: 'minutes', label: 'Minutes', type: 'number', required: true, half: true, max: 1440, start: '45' },
      { name: 'studied_at', label: 'When', type: 'when', required: true, half: true },
      course,
      { name: 'exam_id', label: 'Exam', type: 'record', from: 'exams', half: true },
      { name: 'note', label: 'What you did', max: 500 },
    ],
  },
  exams: {
    one: 'exam subject', saved: 'Exam plan saved', removeNote: 'Study time logged for it stays, without the exam.',
    fields: [
      { ...title('Exam', 'exam_name'), half: true, hint: 'GATE, CAT, IELTS' },
      { ...title('Subject', 'subject', 160), half: true },
      { name: 'target_date', label: 'Exam date', type: 'day', half: true }, status('exams'),
      { name: 'next_action', label: 'Next step', max: 500 },
      { name: 'syllabus_notes', label: 'Syllabus notes', type: 'long', max: 5000 },
    ],
  },
  opportunities: {
    one: 'opportunity', saved: 'Opportunity saved',
    fields: [
      title('Role or programme'),
      { ...title('Organisation', 'organization'), half: true },
      { name: 'opportunity_type', label: 'Kind', type: 'choice', choices: [['internship', 'Internship'], ['job', 'Job'], ['hackathon', 'Hackathon'], ['research', 'Research'], ['scholarship', 'Scholarship'], ['other', 'Other']], start: 'internship', half: true },
      { name: 'deadline_at', label: 'Apply by', type: 'when', half: true },
      { name: 'follow_up_at', label: 'Follow up on', type: 'when', half: true },
      { ...status('opportunities'), half: false },
      { name: 'source_url', label: 'Link', type: 'link' },
      { name: 'fit_notes', label: 'Why it fits, what is missing', type: 'long', max: 3000 },
    ],
  },
  research: {
    one: 'research entry', saved: 'Research saved',
    fields: [
      title('Title'), { ...title('Area', 'area', 160), half: true }, status('research'),
      { name: 'target_date', label: 'Target date', type: 'day', half: true },
      { name: 'source_url', label: 'Link', type: 'link', half: true },
      { name: 'next_action', label: 'Next step', max: 500 },
      { name: 'notes', label: 'Notes', type: 'long', max: 5000 },
    ],
  },
  activities: {
    one: 'activity', saved: 'Activity saved',
    fields: [
      title('Activity or club'), { ...title('Organisation', 'organization'), half: true },
      { name: 'category', label: 'Kind', type: 'choice', choices: [['club', 'Club'], ['volunteering', 'Volunteering'], ['competition', 'Competition'], ['leadership', 'Leadership'], ['sport', 'Sport'], ['course', 'Course'], ['other', 'Other']], start: 'club', half: true },
      { name: 'role', label: 'Your role', half: true, max: 160 }, status('activities'),
      { name: 'start_date', label: 'From', type: 'day', half: true }, { name: 'end_date', label: 'To', type: 'day', half: true },
      { name: 'source_url', label: 'Link', type: 'link' },
      { name: 'notes', label: 'What you did', type: 'long', max: 5000 },
    ],
  },
  samples: {
    one: 'writing sample', saved: 'Writing sample saved',
    fields: [title('Title'), { name: 'content', label: 'Something you wrote yourself', type: 'long', required: true, max: 20_000 }],
  },
  drafts: {
    one: 'draft', saved: 'Draft saved',
    fields: [
      title('Working title'),
      { name: 'body', label: 'Post', type: 'long', required: true, max: 10_000 },
      { name: 'event_context', label: 'What it is about', max: 5000 },
      { name: 'media_references', label: 'Pictures to attach', max: 2000, hint: 'File names, so you can find them when you post' },
      status('drafts'),
    ],
  },
  skills: {
    one: 'set of instructions', saved: 'Instructions saved', removeNote: 'Prompts prepared with it are deleted too.',
    fields: [
      { ...title('Name', 'name', 120), onlyNew: true },
      { name: 'description', label: 'What it helps with', required: true, max: 500 },
      { name: 'instructions', label: 'Instructions', type: 'long', required: true, max: 100_000, onlyNew: true },
    ],
  },
  prompts: { one: 'prompt', saved: 'Prompt ready', fields: [] },
}

export const labelOf = (kind: Kind, value: string) =>
  STATUS[kind]?.find(([key]) => key === value)?.[1] ?? value
export const choiceLabel = (kind: Kind, field: string, value: string) =>
  INFO[kind].fields.find((item) => item.name === field)?.choices?.find(([key]) => key === value)?.[1] ??
  value.charAt(0).toUpperCase() + value.slice(1)

/** Agenda entries and search hits name kinds in the singular. */
export const KIND_OF: Record<AgendaKind | string, { kind: Kind; label: string }> = {
  event: { kind: 'events', label: 'Calendar' },
  task: { kind: 'tasks', label: 'Task' },
  deadline: { kind: 'deadlines', label: 'Deadline' },
  assessment: { kind: 'assessments', label: 'Assignment' },
  exam: { kind: 'exams', label: 'Exam' },
  opportunity: { kind: 'opportunities', label: 'Apply by' },
  follow_up: { kind: 'opportunities', label: 'Follow up' },
  research: { kind: 'research', label: 'Research' },
  project: { kind: 'projects', label: 'Project' },
  reminder: { kind: 'reminders', label: 'Reminder' },
  course: { kind: 'courses', label: 'Course' },
  topic: { kind: 'topics', label: 'Topic' },
  note: { kind: 'notes', label: 'Note' },
  activity: { kind: 'activities', label: 'Activity' },
  draft: { kind: 'drafts', label: 'Draft' },
  skill: { kind: 'skills', label: 'Instructions' },
}
export const splitTags = (tags: string) => (tags ? tags.split(', ') : [])
export const isWebLink = (link: string | null): link is string => /^https?:\/\//i.test(link ?? '')
