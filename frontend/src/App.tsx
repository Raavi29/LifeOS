import { useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { archiveTask, createAssessment, createAttachment, createAgentRun, createAgentSkill, createCourse, createDeadline, createEvent, createNote, createOpportunity, createProject, createReminder, createResearch, createSemester, createStudyItem, createTask, createExamPreparation, createExtracurricular, createLinkedInDraft, createVoiceSample, deleteEvent, dismissReminder, getAssessments, getAttachments, getAgentRuns, getAgentSkills, getCourses, getDeadlines, getEvents, getExamPreparation, getExtracurriculars, getLinkedInDrafts, getNotes, getOpportunities, getProjects, getReminders, getResearch, getSemesters, getStudyItems, getTasks, getVoiceSamples, updateAssessment, updateAgentSkill, updateDeadline, updateOpportunity, updateProject, updateResearch, updateExamPreparation, updateExtracurricular, updateLinkedInDraft, updateStudyItem, updateCourse, updateTask } from './api'
import type { AcademicAssessment, AcademicAttachment, AcademicCourse, AcademicNote, AcademicSemester, AgentRun, AgentSkill, CalendarEvent, Deadline, ExamPreparation, ExtracurricularRecord, LinkedInDraft, Opportunity, Project, ResearchRecord, Reminder, StudyItem, Task, WritingVoiceSample } from './api'
import './App.css'

type TaskFilter = 'all' | 'todo' | 'in_progress' | 'done'

const formatDate = (value: string) =>
  new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(new Date(value))

function App() {
  const [tasks, setTasks] = useState<Task[]>([])
  const [deadlines, setDeadlines] = useState<Deadline[]>([])
  const [projects, setProjects] = useState<Project[]>([])
  const [events, setEvents] = useState<CalendarEvent[]>([])
  const [reminders, setReminders] = useState<Reminder[]>([])
  const [courses, setCourses] = useState<AcademicCourse[]>([])
  const [studyItems, setStudyItems] = useState<StudyItem[]>([])
  const [notes, setNotes] = useState<AcademicNote[]>([])
  const [semesters, setSemesters] = useState<AcademicSemester[]>([])
  const [assessments, setAssessments] = useState<AcademicAssessment[]>([])
  const [attachments, setAttachments] = useState<AcademicAttachment[]>([])
  const [agentSkills, setAgentSkills] = useState<AgentSkill[]>([])
  const [agentRuns, setAgentRuns] = useState<AgentRun[]>([])
  const [opportunities, setOpportunities] = useState<Opportunity[]>([])
  const [research, setResearch] = useState<ResearchRecord[]>([])
  const [examPreparation, setExamPreparation] = useState<ExamPreparation[]>([])
  const [extracurriculars, setExtracurriculars] = useState<ExtracurricularRecord[]>([])
  const [voiceSamples, setVoiceSamples] = useState<WritingVoiceSample[]>([])
  const [linkedinDrafts, setLinkedinDrafts] = useState<LinkedInDraft[]>([])
  const [filter, setFilter] = useState<TaskFilter>('all')
  const [newTaskTitle, setNewTaskTitle] = useState('')
  const [newTaskPriority, setNewTaskPriority] = useState('2')
  const [newTaskDueAt, setNewTaskDueAt] = useState('')
  const [taskSearch, setTaskSearch] = useState('')
  const [newProjectName, setNewProjectName] = useState('')
  const [newProjectTarget, setNewProjectTarget] = useState('')
  const [newEventTitle, setNewEventTitle] = useState('')
  const [newEventProject, setNewEventProject] = useState('')
  const [newDeadlineTitle, setNewDeadlineTitle] = useState('')
  const [newDeadlineSource, setNewDeadlineSource] = useState('')
  const [newDeadlineAt, setNewDeadlineAt] = useState('')
  const [newReminderTitle, setNewReminderTitle] = useState('')
  const [newReminderAt, setNewReminderAt] = useState('')
  const [newCourseName, setNewCourseName] = useState('')
  const [newStudyItem, setNewStudyItem] = useState('')
  const [studyCourse, setStudyCourse] = useState('')
  const [newSemester, setNewSemester] = useState('')
  const [newSubject, setNewSubject] = useState('')
  const [newTopic, setNewTopic] = useState('')
  const [notesCourse, setNotesCourse] = useState('')
  const [newSemesterName, setNewSemesterName] = useState('')
  const [courseSemester, setCourseSemester] = useState('')
  const [newAssessmentTitle, setNewAssessmentTitle] = useState('')
  const [newAssessmentType, setNewAssessmentType] = useState<AcademicAssessment['assessment_type']>('assignment')
  const [newAssessmentDueAt, setNewAssessmentDueAt] = useState('')
  const [assessmentCourse, setAssessmentCourse] = useState('')
  const [newSkillName, setNewSkillName] = useState('')
  const [newSkillDescription, setNewSkillDescription] = useState('')
  const [newSkillInstructions, setNewSkillInstructions] = useState('')
  const [selectedSkill, setSelectedSkill] = useState('')
  const [agentInput, setAgentInput] = useState('')
  const [newOpportunityTitle, setNewOpportunityTitle] = useState('')
  const [newOpportunityOrganization, setNewOpportunityOrganization] = useState('')
  const [newOpportunityDeadline, setNewOpportunityDeadline] = useState('')
  const [newOpportunityNotes, setNewOpportunityNotes] = useState('')
  const [newResearchTitle, setNewResearchTitle] = useState('')
  const [newResearchArea, setNewResearchArea] = useState('')
  const [newResearchTarget, setNewResearchTarget] = useState('')
  const [newResearchAction, setNewResearchAction] = useState('')
  const [newExamName, setNewExamName] = useState('')
  const [newExamSubject, setNewExamSubject] = useState('')
  const [newExamTarget, setNewExamTarget] = useState('')
  const [newExamAction, setNewExamAction] = useState('')
  const [newActivityTitle, setNewActivityTitle] = useState('')
  const [newActivityOrganization, setNewActivityOrganization] = useState('')
  const [newActivityCategory, setNewActivityCategory] = useState('club')
  const [newActivityRole, setNewActivityRole] = useState('')
  const [newActivityStart, setNewActivityStart] = useState('')
  const [newVoiceTitle, setNewVoiceTitle] = useState('')
  const [newVoiceContent, setNewVoiceContent] = useState('')
  const [newDraftTitle, setNewDraftTitle] = useState('')
  const [newDraftBody, setNewDraftBody] = useState('')
  const [newDraftContext, setNewDraftContext] = useState('')
  const [newDraftMedia, setNewDraftMedia] = useState('')
  const [editingId, setEditingId] = useState<number | null>(null)
  const [editingTitle, setEditingTitle] = useState('')
  const [editingPriority, setEditingPriority] = useState('2')
  const [editingDueAt, setEditingDueAt] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [currentTime] = useState(() => Date.now())
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const loadData = async () => {
    setLoading(true)
    setError(null)
    try {
      const [taskData, deadlineData, projectData, eventData, reminderData, courseData, studyData, noteData, semesterData, assessmentData, attachmentData, skillData, runData, opportunityData, researchData, examData, activityData, voiceData, draftData] = await Promise.all([
        getTasks(), getDeadlines(), getProjects(), getEvents(), getReminders(), getCourses(), getStudyItems(), getNotes(), getSemesters(), getAssessments(), getAttachments(), getAgentSkills(), getAgentRuns(), getOpportunities(), getResearch(), getExamPreparation(), getExtracurriculars(), getVoiceSamples(), getLinkedInDrafts(),
      ])
      setTasks(taskData)
      setDeadlines(deadlineData)
      setProjects(projectData)
      setEvents(eventData)
      setReminders(reminderData)
      setCourses(courseData)
      setStudyItems(studyData)
      setNotes(noteData)
      setSemesters(semesterData)
      setAssessments(assessmentData)
      setAttachments(attachmentData)
      setAgentSkills(skillData)
      setAgentRuns(runData)
      setOpportunities(opportunityData)
      setResearch(researchData)
      setExamPreparation(examData)
      setExtracurriculars(activityData)
      setVoiceSamples(voiceData)
      setLinkedinDrafts(draftData)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load LIFEOS data.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadData()
    }, 0)
    return () => window.clearTimeout(timer)
  }, [])

  const visibleTasks = useMemo(
    () => (filter === 'all' ? tasks : tasks.filter((task) => task.status === filter))
      .filter((task) => task.title.toLowerCase().includes(taskSearch.toLowerCase())),
    [filter, taskSearch, tasks],
  )
  const now = currentTime
  const openTasks = tasks.filter((task) => task.status !== 'done').length
  const overdueDeadlines = deadlines.filter(
    (deadline) => deadline.status === 'open' && new Date(deadline.due_at).getTime() < now,
  )
  const upcomingDeadlines = deadlines.filter(
    (deadline) => deadline.status === 'open' && new Date(deadline.due_at).getTime() >= now,
  )
  const activeProjects = projects.filter((project) => project.status === 'active')
  const upcomingEvents = events.filter((event) => new Date(event.end_at).getTime() >= now).slice(0, 4)

  const handleCreateTask = async (event: FormEvent) => {
    event.preventDefault()
    if (!newTaskTitle.trim()) return
    setSaving(true)
    setError(null)
    try {
      const task = await createTask({
        title: newTaskTitle.trim(),
        priority: Number(newTaskPriority),
        due_at: newTaskDueAt ? new Date(newTaskDueAt).toISOString() : undefined,
      })
      setTasks((current) => [task, ...current])
      setNewTaskTitle('')
      setNewTaskPriority('2')
      setNewTaskDueAt('')
      setNotice('Task added to your workspace.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create task.')
    } finally {
      setSaving(false)
    }
  }

  const handleStatus = async (task: Task) => {
    try {
      const updated = await updateTask(task.id, { status: task.status === 'done' ? 'todo' : 'done' })
      setTasks((current) => current.map((item) => item.id === updated.id ? updated : item))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update task.')
    }
  }

  const handleArchive = async (task: Task) => {
      try {
        await archiveTask(task.id)
        setTasks((current) => current.filter((item) => item.id !== task.id))
        setNotice('Task archived safely.')
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to archive task.')
      }
  }

  const handleCreateProject = async (event: FormEvent) => {
      event.preventDefault()
      if (!newProjectName.trim()) return
      try {
        const project = await createProject({
          name: newProjectName.trim(),
          target_date: newProjectTarget ? new Date(newProjectTarget).toISOString() : undefined,
        })
        setProjects((current) => [project, ...current])
        setNewProjectName('')
        setNewProjectTarget('')
        setNotice('Project added.')
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to create project.')
      }
    }

  const handleProjectStatus = async (project: Project) => {
      try {
        const updated = await updateProject(project.id, { status: project.status === 'completed' ? 'active' : 'completed' })
        setProjects((current) => current.map((item) => item.id === updated.id ? updated : item))
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to update project.')
      }
    }

  const handleCreateEvent = async (event: FormEvent) => {
      event.preventDefault()
      if (!newEventTitle.trim()) return
      const start = new Date()
      const end = new Date(start.getTime() + 60 * 60 * 1000)
      try {
        const calendarEvent = await createEvent({
          title: newEventTitle.trim(),
          start_at: start.toISOString(),
          end_at: end.toISOString(),
          event_type: 'focus',
          project_id: newEventProject ? Number(newEventProject) : undefined,
        })
        setEvents((current) => [...current, calendarEvent].sort((a, b) => a.start_at.localeCompare(b.start_at)))
        setNewEventTitle('')
        setNewEventProject('')
        setNotice('Focus block scheduled for now.')
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to schedule event.')
      }
    }

  const handleDeleteEvent = async (calendarEvent: CalendarEvent) => {
    try {
      await deleteEvent(calendarEvent.id)
      setEvents((current) => current.filter((item) => item.id !== calendarEvent.id))
      setNotice('Schedule block removed.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to remove schedule block.')
    }
  }

    const handleCreateDeadline = async (event: FormEvent) => {
      event.preventDefault()
      if (!newDeadlineTitle.trim() || !newDeadlineSource.trim() || !newDeadlineAt) return
      try {
        const deadline = await createDeadline({
          title: newDeadlineTitle.trim(),
          source: newDeadlineSource.trim(),
          due_at: new Date(newDeadlineAt).toISOString(),
        })
        setDeadlines((current) => [...current, deadline].sort((a, b) => a.due_at.localeCompare(b.due_at)))
        setNewDeadlineTitle('')
        setNewDeadlineSource('')
        setNewDeadlineAt('')
        setNotice('Deadline added.')
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to create deadline.')
      }
    }

    const handleDeadlineStatus = async (deadline: Deadline) => {
      try {
        const updated = await updateDeadline(deadline.id, deadline.status === 'completed' ? 'open' : 'completed')
        setDeadlines((current) => current.map((item) => item.id === updated.id ? updated : item))
        setNotice(updated.status === 'completed' ? 'Deadline completed.' : 'Deadline reopened.')
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to update deadline.')
      }
    }

  const handleCreateReminder = async (event: FormEvent) => {
        event.preventDefault()
        if (!newReminderTitle.trim() || !newReminderAt) return
        try {
          const reminder = await createReminder(newReminderTitle.trim(), new Date(newReminderAt).toISOString())
          setReminders((current) => [...current, reminder].sort((a, b) => a.remind_at.localeCompare(b.remind_at)))
          setNewReminderTitle('')
          setNewReminderAt('')
          setNotice('In-app reminder added.')
        } catch (err) {
          setError(err instanceof Error ? err.message : 'Unable to create reminder.')
        }
      }

  const handleDismissReminder = async (reminder: Reminder) => {
        try {
          await dismissReminder(reminder.id)
          setReminders((current) => current.filter((item) => item.id !== reminder.id))
        } catch (err) {
          setError(err instanceof Error ? err.message : 'Unable to dismiss reminder.')
      }
  }

  const handleCreateCourse = async (event: FormEvent) => {
    event.preventDefault()
    if (!newCourseName.trim()) return
    try {
      const course = await createCourse(newCourseName.trim(), undefined, courseSemester || undefined)
      setCourses((current) => [course, ...current])
      setNewCourseName('')
      setCourseSemester('')
      setNotice('Course added.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create course.')
    }
  }

  const handleCreateStudyItem = async (event: FormEvent) => {
    event.preventDefault()
    if (!newStudyItem.trim()) return
    try {
      const item = await createStudyItem(newStudyItem.trim(), studyCourse ? Number(studyCourse) : undefined)
      setStudyItems((current) => [item, ...current])
      setNewStudyItem('')
      setNotice('Study topic added.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create study topic.')
    }
  }

  const handleNoteUpload = async (event: FormEvent) => {
      event.preventDefault()
      const form = event.currentTarget as HTMLFormElement
      const input = form.elements.namedItem('note-file') as HTMLInputElement | null
      const file = input?.files?.[0]
      if (!file) return
      if (file.size > 15 * 1024 * 1024) {
        setError('Files must be 15 MB or smaller.')
        return
      }

      try {
        if (/\.(txt|md|json)$/i.test(file.name)) {
          const content = await file.text()
          const note = await createNote({
            title: file.name.replace(/\.[^.]+$/, ''),
            filename: file.name,
            content,
            semester: newSemester.trim() || undefined,
            subject: newSubject.trim() || undefined,
            topic: newTopic.trim() || undefined,
            course_id: notesCourse ? Number(notesCourse) : undefined,
          })
          setNotes((current) => [note, ...current])
        } else {
          const dataUrl = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader()
            reader.onload = () => resolve(String(reader.result))
            reader.onerror = () => reject(new Error('Unable to read the selected file.'))
            reader.readAsDataURL(file)
          })
          const attachment = await createAttachment({
            filename: file.name,
            media_type: file.type || 'application/octet-stream',
            content_base64: dataUrl.split(',', 2)[1] ?? '',
            semester: newSemester.trim() || undefined,
            subject: newSubject.trim() || undefined,
            topic: newTopic.trim() || undefined,
            course_id: notesCourse ? Number(notesCourse) : undefined,
          })
          setAttachments((current) => [attachment, ...current])
        }
        setNewSemester('')
        setNewSubject('')
        setNewTopic('')
        setNotesCourse('')
        if (input) input.value = ''
        setNotice('File saved to your local LIFEOS database.')
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to upload note.')
    }
  }

  const handleCreateSemester = async (event: FormEvent) => {
    event.preventDefault()
    if (!newSemesterName.trim()) return
    try {
      const semester = await createSemester(newSemesterName.trim())
      setSemesters((current) => [...current, semester].sort((a, b) => a.name.localeCompare(b.name)))
      setNewSemesterName('')
      setNotice('Semester added.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create semester.')
    }
  }

  const handleCreateAssessment = async (event: FormEvent) => {
    event.preventDefault()
    if (!newAssessmentTitle.trim() || !newAssessmentDueAt) return
    try {
      const assessment = await createAssessment({
        title: newAssessmentTitle.trim(),
        assessment_type: newAssessmentType,
        due_at: new Date(newAssessmentDueAt).toISOString(),
        course_id: assessmentCourse ? Number(assessmentCourse) : undefined,
      })
      setAssessments((current) => [...current, assessment].sort((a, b) => a.due_at.localeCompare(b.due_at)))
      setNewAssessmentTitle('')
      setNewAssessmentDueAt('')
      setAssessmentCourse('')
      setNotice('Academic assessment added.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create academic assessment.')
    }
  }

  const handleAssessmentStatus = async (assessment: AcademicAssessment) => {
    const nextStatus = assessment.status === 'completed' ? 'planned' : 'completed'
    try {
      const updated = await updateAssessment(assessment.id, nextStatus)
      setAssessments((current) => current.map((item) => item.id === updated.id ? updated : item))
      setNotice('Assessment status updated.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update assessment.')
    }
  }

  const handleCreateSkill = async (event: FormEvent) => {
    event.preventDefault()
    if (!newSkillName.trim() || !newSkillDescription.trim() || !newSkillInstructions.trim()) return
    try {
      const skill = await createAgentSkill({
        name: newSkillName.trim(),
        description: newSkillDescription.trim(),
        instructions: newSkillInstructions.trim(),
        scope: 'manual',
      })
      setAgentSkills((current) => [...current, skill].sort((a, b) => a.name.localeCompare(b.name)))
      setNewSkillName('')
      setNewSkillDescription('')
      setNewSkillInstructions('')
      setNotice('Skill saved inactive. Activate it only after review.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save agent skill.')
    }
  }

  const handleSkillStatus = async (skill: AgentSkill) => {
    try {
      const updated = await updateAgentSkill(skill.id, !skill.active)
      setAgentSkills((current) => current.map((item) => item.id === updated.id ? updated : item))
      setNotice(updated.active ? 'Skill activated for manual use.' : 'Skill deactivated.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update agent skill.')
    }
  }

  const handleAgentRun = async (event: FormEvent) => {
    event.preventDefault()
    if (!selectedSkill || !agentInput.trim()) return
    try {
      const run = await createAgentRun(Number(selectedSkill), agentInput.trim())
      setAgentRuns((current) => [run, ...current])
      setAgentInput('')
      setNotice('Review-required prompt package prepared. No model was called.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to prepare agent request.')
    }
  }

  const handleCreateOpportunity = async (event: FormEvent) => {
    event.preventDefault()
    if (!newOpportunityTitle.trim() || !newOpportunityOrganization.trim()) return
    try {
      const opportunity = await createOpportunity({
        title: newOpportunityTitle.trim(),
        organization: newOpportunityOrganization.trim(),
        deadline_at: newOpportunityDeadline ? new Date(newOpportunityDeadline).toISOString() : undefined,
        fit_notes: newOpportunityNotes.trim() || undefined,
      })
      setOpportunities((current) => [...current, opportunity].sort((a, b) => (a.deadline_at ?? '').localeCompare(b.deadline_at ?? '')))
      setNewOpportunityTitle('')
      setNewOpportunityOrganization('')
      setNewOpportunityDeadline('')
      setNewOpportunityNotes('')
      setNotice('Opportunity saved.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save opportunity.')
    }
  }

  const handleOpportunityStatus = async (opportunity: Opportunity) => {
    const statuses: Opportunity['status'][] = ['saved', 'qualified', 'applied', 'closed']
    const nextStatus = statuses[(statuses.indexOf(opportunity.status) + 1) % statuses.length]
    try {
      const updated = await updateOpportunity(opportunity.id, nextStatus)
      setOpportunities((current) => current.map((item) => item.id === updated.id ? updated : item))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update opportunity.')
    }
  }

  const handleCreateResearch = async (event: FormEvent) => {
    event.preventDefault()
    if (!newResearchTitle.trim() || !newResearchArea.trim()) return
    try {
      const record = await createResearch({
        title: newResearchTitle.trim(),
        area: newResearchArea.trim(),
        target_date: newResearchTarget ? new Date(newResearchTarget).toISOString() : undefined,
        next_action: newResearchAction.trim() || undefined,
      })
      setResearch((current) => [...current, record])
      setNewResearchTitle('')
      setNewResearchArea('')
      setNewResearchTarget('')
      setNewResearchAction('')
      setNotice('Research record added.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save research record.')
    }
  }

  const handleResearchStatus = async (record: ResearchRecord) => {
    const statuses: ResearchRecord['status'][] = ['idea', 'active', 'paused', 'completed']
    const nextStatus = statuses[(statuses.indexOf(record.status) + 1) % statuses.length]
    try {
      const updated = await updateResearch(record.id, nextStatus)
      setResearch((current) => current.map((item) => item.id === updated.id ? updated : item))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update research record.')
    }
  }

  const handleCreateExam = async (event: FormEvent) => {
    event.preventDefault()
    if (!newExamName.trim() || !newExamSubject.trim()) return
    try {
      const exam = await createExamPreparation({
        exam_name: newExamName.trim(),
        subject: newExamSubject.trim(),
        target_date: newExamTarget ? new Date(newExamTarget).toISOString() : undefined,
        next_action: newExamAction.trim() || undefined,
      })
      setExamPreparation((current) => [...current, exam])
      setNewExamName('')
      setNewExamSubject('')
      setNewExamTarget('')
      setNewExamAction('')
      setNotice('Exam preparation plan added.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save exam preparation.')
    }
  }

  const handleExamStatus = async (exam: ExamPreparation) => {
    const statuses: ExamPreparation['status'][] = ['planned', 'active', 'paused', 'completed']
    const nextStatus = statuses[(statuses.indexOf(exam.status) + 1) % statuses.length]
    try {
      const updated = await updateExamPreparation(exam.id, nextStatus)
      setExamPreparation((current) => current.map((item) => item.id === updated.id ? updated : item))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update exam preparation.')
    }
  }

  const handleCreateActivity = async (event: FormEvent) => {
    event.preventDefault()
    if (!newActivityTitle.trim() || !newActivityOrganization.trim()) return
    try {
      const activity = await createExtracurricular({
        title: newActivityTitle.trim(),
        organization: newActivityOrganization.trim(),
        category: newActivityCategory.trim() || 'club',
        role: newActivityRole.trim() || undefined,
        start_date: newActivityStart ? new Date(newActivityStart).toISOString() : undefined,
      })
      setExtracurriculars((current) => [activity, ...current])
      setNewActivityTitle('')
      setNewActivityOrganization('')
      setNewActivityRole('')
      setNewActivityStart('')
      setNotice('Extracurricular activity added.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save extracurricular activity.')
    }
  }

  const handleActivityStatus = async (activity: ExtracurricularRecord) => {
    const statuses: ExtracurricularRecord['status'][] = ['planned', 'active', 'paused', 'completed']
    const nextStatus = statuses[(statuses.indexOf(activity.status) + 1) % statuses.length]
    try {
      const updated = await updateExtracurricular(activity.id, nextStatus)
      setExtracurriculars((current) => current.map((item) => item.id === updated.id ? updated : item))
      setNotice('Extracurricular status updated.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update extracurricular status.')
    }
  }

  const handleCreateVoiceSample = async (event: FormEvent) => {
    event.preventDefault()
    if (!newVoiceTitle.trim() || !newVoiceContent.trim()) return
    try {
      const sample = await createVoiceSample(newVoiceTitle.trim(), newVoiceContent.trim())
      setVoiceSamples((current) => [sample, ...current])
      setNewVoiceTitle('')
      setNewVoiceContent('')
      setNotice('Voice sample saved locally.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save voice sample.')
    }
  }

  const handleCreateDraft = async (event: FormEvent) => {
    event.preventDefault()
    if (!newDraftTitle.trim() || !newDraftBody.trim()) return
    try {
      const draft = await createLinkedInDraft({
        title: newDraftTitle.trim(),
        body: newDraftBody.trim(),
        event_context: newDraftContext.trim() || undefined,
        media_references: newDraftMedia.trim() || undefined,
      })
      setLinkedinDrafts((current) => [draft, ...current])
      setNewDraftTitle('')
      setNewDraftBody('')
      setNewDraftContext('')
      setNewDraftMedia('')
      setNotice('LinkedIn draft saved for review.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save LinkedIn draft.')
    }
  }

  const handleDraftStatus = async (draft: LinkedInDraft) => {
    const nextStatus: LinkedInDraft['status'] = draft.status === 'draft' ? 'approved' : draft.status === 'approved' ? 'archived' : 'draft'
    try {
      const updated = await updateLinkedInDraft(draft.id, nextStatus)
      setLinkedinDrafts((current) => current.map((item) => item.id === updated.id ? updated : item))
      setNotice(nextStatus === 'approved' ? 'Draft approved for manual publishing.' : 'Draft status updated.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update draft status.')
    }
  }

  const handleStudyStatus = async (item: StudyItem) => {
    const nextStatus = item.status === 'completed' ? 'planned' : item.status === 'planned' ? 'in_progress' : 'completed'
    try {
      const updated = await updateStudyItem(item.id, nextStatus)
      setStudyItems((current) => current.map((entry) => entry.id === updated.id ? updated : entry))
      setNotice('Study topic updated.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update study topic.')
    }
  }

  const handleCourseStatus = async (course: AcademicCourse) => {
    const nextStatus = course.status === 'completed' ? 'active' : 'completed'
    try {
      const updated = await updateCourse(course.id, nextStatus)
      setCourses((current) => current.map((entry) => entry.id === updated.id ? updated : entry))
      setNotice('Course status updated.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update course.')
    }
  }

  const handleEdit = async (task: Task) => {
    if (!editingTitle.trim()) return
    try {
      const updated = await updateTask(task.id, {
        title: editingTitle.trim(),
        priority: Number(editingPriority),
        due_at: editingDueAt ? new Date(editingDueAt).toISOString() : null,
      })
      setTasks((current) => current.map((item) => item.id === updated.id ? updated : item))
      setEditingId(null)
      setNotice('Task updated.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update task.')
    }
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand"><span className="brand-mark">L</span><span>LIFEOS</span></div>
        <p className="eyebrow">Personal operating system</p>
        <nav aria-label="Primary navigation">
          <a className="nav-item active" href="#dashboard">Overview <span>⌂</span></a>
          <a className="nav-item" href="#tasks">Tasks <span>{openTasks}</span></a>
          <a className="nav-item" href="#deadlines">Deadlines <span>{upcomingDeadlines.length}</span></a>
          <a className="nav-item" href="#projects">Projects <span>{activeProjects.length}</span></a>
          <a className="nav-item" href="#calendar">Schedule <span>{upcomingEvents.length}</span></a>
        </nav>
        <div className="sidebar-section">
          <p className="eyebrow">Workspaces</p>
          <a className="nav-item" href="#academics"><span className="status-dot online" />Academics <small>Open</small></a>
          <a className="nav-item" href="#career"><span className="status-dot online" />Career & resume <small>Open</small></a>
          <a className="nav-item" href="#research"><span className="status-dot online" />Research <small>Open</small></a>
          <a className="nav-item" href="#extracurriculars"><span className="status-dot online" />Clubs & activities <small>Open</small></a>
          <a className="nav-item" href="#exams"><span className="status-dot online" />Exam prep <small>Open</small></a>
          <a className="nav-item" href="#writing"><span className="status-dot online" />Writing & LinkedIn <small>Open</small></a>
        </div>
        <div className="sidebar-footer">Build 0.1 · Tasks foundation</div>
      </aside>

      <main className="main-content" id="dashboard">
        <header className="topbar">
          <div><p className="eyebrow">Tuesday, October 13</p><h1>Good morning.</h1><p className="subtitle">A clear view of what matters next.</p></div>
          <div className="connection"><span className="status-dot online" /> API connected</div>
        </header>
        {error && <div className="alert error" role="alert">{error}<button onClick={() => void loadData()}>Retry</button></div>}
        {notice && <div className="alert success" role="status">{notice}<button onClick={() => setNotice(null)} aria-label="Dismiss notification">×</button></div>}
        <section className="stats-grid" aria-label="Workspace summary">
          <article className="stat-card"><span className="stat-label">Open tasks</span><strong>{openTasks}</strong><span className="stat-note">across your workspace</span></article>
          <article className="stat-card accent"><span className="stat-label">Upcoming</span><strong>{upcomingDeadlines.length}</strong><span className="stat-note">deadlines ahead</span></article>
          <article className="stat-card warning"><span className="stat-label">Needs attention</span><strong>{overdueDeadlines.length}</strong><span className="stat-note">overdue deadlines</span></article>
        </section>
        <section className="reminder-strip" aria-label="Pending in-app reminders">
          <div><p className="eyebrow">In-app reminders</p><strong>{reminders.length} pending</strong></div>
          {reminders.slice(0, 3).map((reminder) => <div className="reminder-item" key={reminder.id}><span>{reminder.title}</span><small>{formatDate(reminder.remind_at)}</small><button onClick={() => void handleDismissReminder(reminder)} aria-label={`Dismiss ${reminder.title}`}>✓</button></div>)}
          <form className="reminder-form" onSubmit={handleCreateReminder}>
            <label className="sr-only" htmlFor="new-reminder">Reminder title</label>
            <input id="new-reminder" value={newReminderTitle} onChange={(event) => setNewReminderTitle(event.target.value)} placeholder="Add reminder…" />
            <label className="sr-only" htmlFor="reminder-at">Reminder time</label>
            <input id="reminder-at" type="datetime-local" value={newReminderAt} onChange={(event) => setNewReminderAt(event.target.value)} />
            <button type="submit" disabled={!newReminderTitle.trim() || !newReminderAt}>Add</button>
          </form>
        </section>

        <div className="content-grid">
          <section className="panel tasks-panel" id="tasks">
            <div className="panel-heading"><div><p className="eyebrow">Focus list</p><h2>Tasks</h2></div><span className="count-badge">{visibleTasks.length}</span></div>
            <form className="task-form task-create-form" onSubmit={handleCreateTask}>
              <label className="sr-only" htmlFor="new-task">New task</label>
              <input id="new-task" value={newTaskTitle} onChange={(event) => setNewTaskTitle(event.target.value)} placeholder="What needs to get done?" disabled={saving} />
              <label className="sr-only" htmlFor="new-task-priority">Priority</label>
              <select id="new-task-priority" value={newTaskPriority} onChange={(event) => setNewTaskPriority(event.target.value)} aria-label="Task priority">
                <option value="1">High</option><option value="2">Normal</option><option value="3">Low</option>
              </select>
              <label className="sr-only" htmlFor="new-task-due">Task due date</label>
              <input id="new-task-due" type="datetime-local" value={newTaskDueAt} onChange={(event) => setNewTaskDueAt(event.target.value)} aria-label="Task due date" />
              <button className="primary-button" type="submit" disabled={saving || !newTaskTitle.trim()}>{saving ? 'Adding…' : 'Add task'}</button>
            </form>
            <label className="sr-only" htmlFor="task-search">Search tasks</label>
            <input className="search-input" id="task-search" value={taskSearch} onChange={(event) => setTaskSearch(event.target.value)} placeholder="Search tasks…" />
            <div className="filters" role="group" aria-label="Filter tasks">
              {(['all', 'todo', 'in_progress', 'done'] as TaskFilter[]).map((value) => <button key={value} className={filter === value ? 'filter active' : 'filter'} onClick={() => setFilter(value)}>{value === 'all' ? 'All' : value === 'in_progress' ? 'In progress' : value === 'todo' ? 'To do' : 'Done'}</button>)}
            </div>
            {loading ? <p className="state">Loading your tasks…</p> : visibleTasks.length === 0 ? <p className="state">No tasks here yet. Add a small next step above.</p> : <ul className="task-list">{visibleTasks.map((task) => <li className={task.status === 'done' ? 'task done' : 'task'} key={task.id}>
              <button className="check-button" onClick={() => void handleStatus(task)} aria-label={task.status === 'done' ? `Reopen ${task.title}` : `Complete ${task.title}`}>{task.status === 'done' ? '✓' : ''}</button>
              {editingId === task.id ? <><input className="edit-input" value={editingTitle} autoFocus onChange={(event) => setEditingTitle(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') void handleEdit(task); if (event.key === 'Escape') setEditingId(null) }} aria-label="Edit task title" /><select className="edit-select" value={editingPriority} onChange={(event) => setEditingPriority(event.target.value)} aria-label="Edit task priority"><option value="1">High</option><option value="2">Normal</option><option value="3">Low</option></select><input className="edit-date" type="datetime-local" value={editingDueAt} onChange={(event) => setEditingDueAt(event.target.value)} aria-label="Edit task due date" /><button className="filter active" onClick={() => void handleEdit(task)}>Save</button></> : <span className="task-title">{task.title}</span>}
              {task.due_at && <small>{formatDate(task.due_at)}</small>}
              {task.priority === 1 && <small className="priority-high">High</small>}
              <button className="icon-button" onClick={() => { setEditingId(task.id); setEditingTitle(task.title); setEditingPriority(String(task.priority)); setEditingDueAt(task.due_at ? task.due_at.slice(0, 16) : '') }} aria-label={`Edit ${task.title}`}>✎</button>
              <button className="icon-button" onClick={() => void handleArchive(task)} aria-label={`Archive ${task.title}`}>⌑</button>
            </li>)}</ul>}
          </section>

          <section className="panel" id="deadlines">
            <div className="panel-heading"><div><p className="eyebrow">Time sensitive</p><h2>Deadlines</h2></div><span className="count-badge">{upcomingDeadlines.length}</span></div>
            <form className="deadline-form" onSubmit={handleCreateDeadline}>
              <label className="sr-only" htmlFor="new-deadline">Deadline title</label>
              <input id="new-deadline" value={newDeadlineTitle} onChange={(event) => setNewDeadlineTitle(event.target.value)} placeholder="Add a deadline…" />
              <label className="sr-only" htmlFor="deadline-source">Deadline source</label>
              <input id="deadline-source" value={newDeadlineSource} onChange={(event) => setNewDeadlineSource(event.target.value)} placeholder="Source" />
              <label className="sr-only" htmlFor="deadline-at">Due date and time</label>
              <input id="deadline-at" type="datetime-local" value={newDeadlineAt} onChange={(event) => setNewDeadlineAt(event.target.value)} />
              <button className="primary-button" type="submit" disabled={!newDeadlineTitle.trim() || !newDeadlineSource.trim() || !newDeadlineAt}>Add</button>
            </form>
            {loading ? <p className="state">Loading deadlines…</p> : upcomingDeadlines.length === 0 && overdueDeadlines.length === 0 ? <p className="state">No open deadlines. You’re clear for now.</p> : <div className="deadline-list">{[...overdueDeadlines, ...upcomingDeadlines].map((deadline) => <article className={overdueDeadlines.includes(deadline) ? 'deadline overdue' : 'deadline'} key={deadline.id}><div className="deadline-marker" /><div><strong>{deadline.title}</strong><p>{deadline.source} · {formatDate(deadline.due_at)}</p></div><span className="deadline-label">{overdueDeadlines.includes(deadline) ? 'Overdue' : 'Upcoming'}</span><button className="filter" onClick={() => void handleDeadlineStatus(deadline)}>Complete</button></article>)}</div>}
          </section>
        </div>
        <div className="content-grid lower-grid">
          <section className="panel" id="projects">
            <div className="panel-heading"><div><p className="eyebrow">Shared core</p><h2>Projects</h2></div><span className="count-badge">{activeProjects.length}</span></div>
            <form className="task-form project-create-form" onSubmit={handleCreateProject}>
              <label className="sr-only" htmlFor="new-project">New project</label>
              <input id="new-project" value={newProjectName} onChange={(event) => setNewProjectName(event.target.value)} placeholder="Start a project…" />
              <label className="sr-only" htmlFor="new-project-target">Project target date</label>
              <input id="new-project-target" type="datetime-local" value={newProjectTarget} onChange={(event) => setNewProjectTarget(event.target.value)} aria-label="Project target date" />
              <button className="primary-button" type="submit" disabled={!newProjectName.trim()}>Add project</button>
            </form>
            {activeProjects.length === 0 ? <p className="state">No active projects yet.</p> : <ul className="task-list">{activeProjects.map((project) => <li className="task" key={project.id}><span className="project-icon">◆</span><span className="task-title">{project.name}</span>{project.target_date && <small>{formatDate(project.target_date)}</small>}<button className="filter" onClick={() => void handleProjectStatus(project)}>Complete</button></li>)}</ul>}
          </section>
          <section className="panel" id="calendar">
            <div className="panel-heading"><div><p className="eyebrow">Time blocks</p><h2>Schedule</h2></div><span className="count-badge">{upcomingEvents.length}</span></div>
            <form className="task-form" onSubmit={handleCreateEvent}>
              <label className="sr-only" htmlFor="new-event">New focus block</label>
              <input id="new-event" value={newEventTitle} onChange={(event) => setNewEventTitle(event.target.value)} placeholder="Schedule a focus block…" />
              <select value={newEventProject} onChange={(event) => setNewEventProject(event.target.value)} aria-label="Link to project">
                <option value="">No project</option>
                {activeProjects.map((project) => <option value={project.id} key={project.id}>{project.name}</option>)}
              </select>
              <button className="primary-button" type="submit" disabled={!newEventTitle.trim()}>Schedule</button>
            </form>
            {upcomingEvents.length === 0 ? <p className="state">No scheduled blocks yet.</p> : <div className="deadline-list">{upcomingEvents.map((event) => <article className="deadline" key={event.id}><div className="deadline-marker" /><div><strong>{event.title}</strong><p>{formatDate(event.start_at)} – {formatDate(event.end_at)}</p></div><button className="filter" onClick={() => void handleDeleteEvent(event)}>Remove</button></article>)}</div>}
          </section>
        </div>
        <section className="panel career-panel" id="career">
          <div className="panel-heading"><div><p className="eyebrow">Workspace</p><h2>Career & opportunities</h2></div><span className="count-badge">{opportunities.length}</span></div>
          <form className="task-form" onSubmit={handleCreateOpportunity}>
            <input value={newOpportunityTitle} onChange={(event) => setNewOpportunityTitle(event.target.value)} placeholder="Opportunity title…" aria-label="Opportunity title" />
            <input value={newOpportunityOrganization} onChange={(event) => setNewOpportunityOrganization(event.target.value)} placeholder="Organization…" aria-label="Organization" />
            <label className="sr-only" htmlFor="opportunity-deadline">Opportunity deadline</label>
            <input id="opportunity-deadline" type="datetime-local" value={newOpportunityDeadline} onChange={(event) => setNewOpportunityDeadline(event.target.value)} />
            <input value={newOpportunityNotes} onChange={(event) => setNewOpportunityNotes(event.target.value)} placeholder="Fit notes / next step…" aria-label="Opportunity fit notes" />
            <button className="primary-button" type="submit" disabled={!newOpportunityTitle.trim() || !newOpportunityOrganization.trim()}>Save opportunity</button>
          </form>
          {opportunities.length === 0 ? <p className="state">Save internships, hackathons, research roles, and other opportunities here.</p> : <div className="deadline-list">{opportunities.slice(0, 8).map((opportunity) => <article className="deadline" key={opportunity.id}><div className="deadline-marker" /><div><strong>{opportunity.title}</strong><p>{opportunity.organization} · {opportunity.deadline_at ? formatDate(opportunity.deadline_at) : 'No deadline'}</p><small>{opportunity.fit_notes ?? 'No fit notes yet.'}</small></div><button className="filter" onClick={() => void handleOpportunityStatus(opportunity)}>{opportunity.status}</button></article>)}</div>}
        </section>
        <section className="panel career-panel" id="research">
          <div className="panel-heading"><div><p className="eyebrow">Workspace</p><h2>Research & projects</h2></div><span className="count-badge">{research.length}</span></div>
          <form className="task-form" onSubmit={handleCreateResearch}>
            <input value={newResearchTitle} onChange={(event) => setNewResearchTitle(event.target.value)} placeholder="Research title…" aria-label="Research title" />
            <input value={newResearchArea} onChange={(event) => setNewResearchArea(event.target.value)} placeholder="Area…" aria-label="Research area" />
            <input value={newResearchAction} onChange={(event) => setNewResearchAction(event.target.value)} placeholder="Next action…" aria-label="Research next action" />
            <label className="sr-only" htmlFor="research-target">Research target date</label>
            <input id="research-target" type="datetime-local" value={newResearchTarget} onChange={(event) => setNewResearchTarget(event.target.value)} />
            <button className="primary-button" type="submit" disabled={!newResearchTitle.trim() || !newResearchArea.trim()}>Add research</button>
          </form>
          {research.length === 0 ? <p className="state">Track research ideas, active work, and next actions here.</p> : <div className="deadline-list">{research.slice(0, 8).map((record) => <article className="deadline" key={record.id}><div className="deadline-marker" /><div><strong>{record.title}</strong><p>{record.area} · {record.target_date ? formatDate(record.target_date) : 'No target date'}</p><small>{record.next_action ?? 'No next action yet.'}</small></div><button className="filter" onClick={() => void handleResearchStatus(record)}>{record.status}</button></article>)}</div>}
        </section>
        <section className="panel career-panel" id="exams">
          <div className="panel-heading"><div><p className="eyebrow">Workspace</p><h2>Competitive exam prep</h2></div><span className="count-badge">{examPreparation.length}</span></div>
          <form className="task-form" onSubmit={handleCreateExam}>
            <input value={newExamName} onChange={(event) => setNewExamName(event.target.value)} placeholder="Exam name…" aria-label="Exam name" />
            <input value={newExamSubject} onChange={(event) => setNewExamSubject(event.target.value)} placeholder="Subject…" aria-label="Exam subject" />
            <input value={newExamAction} onChange={(event) => setNewExamAction(event.target.value)} placeholder="Next action…" aria-label="Exam next action" />
            <label className="sr-only" htmlFor="exam-target">Exam target date</label>
            <input id="exam-target" type="datetime-local" value={newExamTarget} onChange={(event) => setNewExamTarget(event.target.value)} />
            <button className="primary-button" type="submit" disabled={!newExamName.trim() || !newExamSubject.trim()}>Add plan</button>
          </form>
          {examPreparation.length === 0 ? <p className="state">Track exam subjects, target dates, and the next study action here.</p> : <div className="deadline-list">{examPreparation.slice(0, 8).map((exam) => <article className="deadline" key={exam.id}><div className="deadline-marker" /><div><strong>{exam.exam_name}</strong><p>{exam.subject} · {exam.target_date ? formatDate(exam.target_date) : 'No target date'}</p><small>{exam.next_action ?? 'No next action yet.'}</small></div><button className="filter" onClick={() => void handleExamStatus(exam)}>{exam.status}</button></article>)}</div>}
        </section>
        <section className="panel career-panel" id="extracurriculars">
          <div className="panel-heading"><div><p className="eyebrow">Workspace</p><h2>Clubs & extracurriculars</h2></div><span className="count-badge">{extracurriculars.length}</span></div>
          <form className="task-form" onSubmit={handleCreateActivity}>
            <input value={newActivityTitle} onChange={(event) => setNewActivityTitle(event.target.value)} placeholder="Activity or club…" aria-label="Activity or club name" />
            <input value={newActivityOrganization} onChange={(event) => setNewActivityOrganization(event.target.value)} placeholder="Organization…" aria-label="Activity organization" />
            <input value={newActivityCategory} onChange={(event) => setNewActivityCategory(event.target.value)} placeholder="Category…" aria-label="Activity category" />
            <input value={newActivityRole} onChange={(event) => setNewActivityRole(event.target.value)} placeholder="Your role…" aria-label="Activity role" />
            <label className="sr-only" htmlFor="activity-start">Activity start date</label>
            <input id="activity-start" type="datetime-local" value={newActivityStart} onChange={(event) => setNewActivityStart(event.target.value)} />
            <button className="primary-button" type="submit" disabled={!newActivityTitle.trim() || !newActivityOrganization.trim()}>Add activity</button>
          </form>
          {extracurriculars.length === 0 ? <p className="state">Track clubs, volunteering, leadership, competitions, and other activities here.</p> : <div className="deadline-list">{extracurriculars.slice(0, 8).map((activity) => <article className="deadline" key={activity.id}><div className="deadline-marker" /><div><strong>{activity.title}</strong><p>{activity.organization} · {activity.category}{activity.role ? ` · ${activity.role}` : ''}</p></div><button className="filter" onClick={() => void handleActivityStatus(activity)}>{activity.status}</button></article>)}</div>}
        </section>
        <section className="panel career-panel" id="writing">
          <div className="panel-heading"><div><p className="eyebrow">Workspace</p><h2>Writing & LinkedIn</h2></div><span className="count-badge">{linkedinDrafts.length}</span></div>
          <p className="upload-help">Drafts are stored locally and require your review. LIFEOS does not connect to LinkedIn or publish automatically.</p>
          <div className="academic-layout">
            <form className="task-form" onSubmit={handleCreateVoiceSample}>
              <input value={newVoiceTitle} onChange={(event) => setNewVoiceTitle(event.target.value)} placeholder="Voice sample title…" aria-label="Voice sample title" />
              <textarea value={newVoiceContent} onChange={(event) => setNewVoiceContent(event.target.value)} placeholder="Paste a sample of your writing…" aria-label="Voice sample content" rows={4} />
              <button className="primary-button" type="submit" disabled={!newVoiceTitle.trim() || !newVoiceContent.trim()}>Save voice sample</button>
            </form>
            <form className="task-form" onSubmit={handleCreateDraft}>
              <input value={newDraftTitle} onChange={(event) => setNewDraftTitle(event.target.value)} placeholder="Draft title…" aria-label="Draft title" />
              <textarea value={newDraftBody} onChange={(event) => setNewDraftBody(event.target.value)} placeholder="Write or paste a draft…" aria-label="Draft body" rows={5} />
              <input value={newDraftContext} onChange={(event) => setNewDraftContext(event.target.value)} placeholder="Event/context…" aria-label="Draft event context" />
              <input value={newDraftMedia} onChange={(event) => setNewDraftMedia(event.target.value)} placeholder="Image/file references (optional)…" aria-label="Draft media references" />
              <button className="primary-button" type="submit" disabled={!newDraftTitle.trim() || !newDraftBody.trim()}>Save draft</button>
            </form>
          </div>
          {linkedinDrafts.length === 0 ? <p className="state">No LinkedIn drafts yet. Save a reviewed draft here after an event.</p> : <div className="deadline-list">{linkedinDrafts.slice(0, 8).map((draft) => <article className="deadline" key={draft.id}><div className="deadline-marker" /><div><strong>{draft.title}</strong><p>{draft.event_context ?? 'No event context'}</p><small>{draft.body}</small></div><button className="filter" onClick={() => void handleDraftStatus(draft)}>{draft.status}</button></article>)}</div>}
          {voiceSamples.length > 0 && <p className="upload-help">{voiceSamples.length} voice sample{voiceSamples.length === 1 ? '' : 's'} saved locally for future review-assisted drafting.</p>}
        </section>
        <section className="panel academics-panel" id="academics">
          <div className="panel-heading"><div><p className="eyebrow">Workspace</p><h2>Academics</h2></div><span className="count-badge">{studyItems.length}</span></div>
          <div className="academic-layout">
            <form className="task-form" onSubmit={handleCreateCourse}>
              <label className="sr-only" htmlFor="new-course">Course name</label>
              <input id="new-course" value={newCourseName} onChange={(event) => setNewCourseName(event.target.value)} placeholder="Add a course…" />
              <select value={courseSemester} onChange={(event) => setCourseSemester(event.target.value)} aria-label="Course semester">
                <option value="">No semester</option>
                {semesters.map((semester) => <option value={semester.name} key={semester.id}>{semester.name}</option>)}
              </select>
              <button className="primary-button" type="submit" disabled={!newCourseName.trim()}>Add course</button>
            </form>
            <form className="task-form" onSubmit={handleCreateStudyItem}>
              <label className="sr-only" htmlFor="new-study-item">Study topic</label>
              <input id="new-study-item" value={newStudyItem} onChange={(event) => setNewStudyItem(event.target.value)} placeholder="Add a study topic…" />
              <select value={studyCourse} onChange={(event) => setStudyCourse(event.target.value)} aria-label="Study course">
                <option value="">No course</option>
                {courses.map((course) => <option value={course.id} key={course.id}>{course.name}</option>)}
              </select>
              <button className="primary-button" type="submit" disabled={!newStudyItem.trim()}>Add topic</button>
            </form>
          </div>
          <form className="task-form semester-form" onSubmit={handleCreateSemester}>
            <label className="sr-only" htmlFor="new-semester">Semester name</label>
            <input id="new-semester" value={newSemesterName} onChange={(event) => setNewSemesterName(event.target.value)} placeholder="Add semester (e.g. 2026-27 Semester 1)…" />
            <button className="filter active" type="submit" disabled={!newSemesterName.trim()}>Add semester</button>
          </form>
          <form className="task-form assessment-form" onSubmit={handleCreateAssessment}>
            <label className="sr-only" htmlFor="new-assessment">Assignment or exam title</label>
            <input id="new-assessment" value={newAssessmentTitle} onChange={(event) => setNewAssessmentTitle(event.target.value)} placeholder="Add an assignment or exam…" />
            <select value={newAssessmentType} onChange={(event) => setNewAssessmentType(event.target.value as AcademicAssessment['assessment_type'])} aria-label="Assessment type">
              <option value="assignment">Assignment</option>
              <option value="exam">Exam</option>
            </select>
            <select value={assessmentCourse} onChange={(event) => setAssessmentCourse(event.target.value)} aria-label="Assessment course">
              <option value="">No course</option>
              {courses.map((course) => <option value={course.id} key={course.id}>{course.name}</option>)}
            </select>
            <label className="sr-only" htmlFor="assessment-due">Assessment due date and time</label>
            <input id="assessment-due" type="datetime-local" value={newAssessmentDueAt} onChange={(event) => setNewAssessmentDueAt(event.target.value)} />
            <button className="primary-button" type="submit" disabled={!newAssessmentTitle.trim() || !newAssessmentDueAt}>Add assessment</button>
          </form>
          <div className="academic-chips">{courses.map((course) => <button className={course.status === 'completed' ? 'academic-chip completed' : 'academic-chip'} onClick={() => void handleCourseStatus(course)} key={course.id}>{course.code ? `${course.code} · ` : ''}{course.name}</button>)}</div>
          {assessments.length > 0 && <div className="assessment-list"><p className="eyebrow">Assignments and exams</p>{assessments.slice(0, 6).map((assessment) => <article className={assessment.status === 'completed' ? 'deadline completed' : 'deadline'} key={assessment.id}><div className="deadline-marker" /><div><strong>{assessment.title}</strong><p>{assessment.assessment_type} · {courses.find((course) => course.id === assessment.course_id)?.name ?? 'General'} · {formatDate(assessment.due_at)}</p></div><button className="filter" onClick={() => void handleAssessmentStatus(assessment)}>{assessment.status === 'completed' ? 'Reopen' : 'Complete'}</button></article>)}</div>}
          {studyItems.length === 0 ? <p className="state">Add a course or study topic to start your academic workspace.</p> : <ul className="task-list">{studyItems.slice(0, 5).map((item) => <li className={item.status === 'completed' ? 'task done' : 'task'} key={item.id}><button className="check-button" onClick={() => void handleStudyStatus(item)} aria-label={`Update ${item.title}`}>{item.status === 'completed' ? '✓' : ''}</button><span className="task-title">{item.title}</span><small>{courses.find((course) => course.id === item.course_id)?.name ?? 'General'} · {item.status.replace('_', ' ')}</small></li>)}</ul>}
          <form className="note-upload-form" onSubmit={handleNoteUpload}>
            <label htmlFor="note-file">Upload notes or study files</label>
            <input id="note-file" name="note-file" type="file" accept="*/*" />
            <input value={newSemester} onChange={(event) => setNewSemester(event.target.value)} placeholder="Semester (optional)" aria-label="Note semester" />
            <input value={newSubject} onChange={(event) => setNewSubject(event.target.value)} placeholder="Subject (required for organization)" aria-label="File subject" required />
            <input value={newTopic} onChange={(event) => setNewTopic(event.target.value)} placeholder="Topic (required for organization)" aria-label="File topic" required />
            <select value={notesCourse} onChange={(event) => setNotesCourse(event.target.value)} aria-label="File course">
              <option value="">No course</option>
              {courses.map((course) => <option value={course.id} key={course.id}>{course.name}</option>)}
            </select>
            <button className="primary-button" type="submit">Save file</button>
          </form>
          <p className="upload-help">Supports text, images, PDFs, PowerPoint, Word, spreadsheets, archives, and other files up to 15 MB. Binary files are preserved for download; automatic extraction is not enabled.</p>
          {notes.length > 0 && <div className="notes-list"><p className="eyebrow">Saved notes</p>{notes.slice(0, 4).map((note) => <details key={note.id}><summary>{note.title} <small>{note.subject} · {note.topic} · {courses.find((course) => course.id === note.course_id)?.name ?? 'No course'} · {note.semester ?? 'No semester'}</small></summary><pre>{note.content}</pre></details>)}</div>}
          {attachments.length > 0 && <div className="notes-list"><p className="eyebrow">Saved files</p>{attachments.slice(0, 6).map((attachment) => <p className="saved-file" key={attachment.id}><a href={`/api/academics/attachments/${attachment.id}`} download={attachment.filename}>{attachment.filename}</a><small>{attachment.subject} · {attachment.topic} · {courses.find((course) => course.id === attachment.course_id)?.name ?? 'No course'} · {Math.ceil(attachment.size_bytes / 1024)} KB</small></p>)}</div>}
          <div className="agent-skills">
            <p className="eyebrow">Local agent skills</p>
            <p className="upload-help">Skills are stored as inactive, review-required instructions. They do not execute code or publish content.</p>
            <form className="task-form" onSubmit={handleCreateSkill}>
              <input value={newSkillName} onChange={(event) => setNewSkillName(event.target.value)} placeholder="Skill name (e.g. Teaching assistant)" aria-label="Skill name" />
              <input value={newSkillDescription} onChange={(event) => setNewSkillDescription(event.target.value)} placeholder="What this skill helps with" aria-label="Skill description" />
              <textarea value={newSkillInstructions} onChange={(event) => setNewSkillInstructions(event.target.value)} placeholder="Paste reviewed instructions…" aria-label="Skill instructions" rows={3} />
              <button className="filter active" type="submit" disabled={!newSkillName.trim() || !newSkillDescription.trim() || !newSkillInstructions.trim()}>Save skill</button>
            </form>
            {agentSkills.map((skill) => <p className="saved-file" key={skill.id}><span><strong>{skill.name}</strong><small>{skill.description} · manual · review required</small></span><button className="filter" onClick={() => void handleSkillStatus(skill)}>{skill.active ? 'Deactivate' : 'Activate'}</button></p>)}
            {agentSkills.some((skill) => skill.active) && <form className="task-form agent-run-form" onSubmit={handleAgentRun}>
              <select value={selectedSkill} onChange={(event) => setSelectedSkill(event.target.value)} aria-label="Active agent skill">
                <option value="">Choose an active skill</option>
                {agentSkills.filter((skill) => skill.active).map((skill) => <option value={skill.id} key={skill.id}>{skill.name}</option>)}
              </select>
              <textarea value={agentInput} onChange={(event) => setAgentInput(event.target.value)} placeholder="Describe what you want the selected skill to help with…" aria-label="Agent request" rows={3} />
              <button className="primary-button" type="submit" disabled={!selectedSkill || !agentInput.trim()}>Prepare prompt package</button>
            </form>}
            {agentRuns.slice(0, 2).map((run) => <details className="agent-run" key={run.id}><summary>Review-required request · {formatDate(run.created_at)}</summary><pre>{run.prompt_package}</pre></details>)}
          </div>
        </section>
      </main>
    </div>
  )
}

export default App
