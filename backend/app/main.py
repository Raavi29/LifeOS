from contextlib import asynccontextmanager
import base64
import binascii
from datetime import timedelta
import os
from pathlib import Path
from urllib.parse import quote, urlsplit

from fastapi import Depends, FastAPI, HTTPException, Query, Request
from fastapi.responses import FileResponse, JSONResponse, Response
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.exc import IntegrityError
from sqlmodel import Session, select

from . import data_tools, records, study_time
from .database import PROJECT_ROOT, get_session, init_db
from .models import (
    Deadline,
    DeadlineCreate,
    DeadlineStatus,
    DeadlineUpdate,
    CalendarEvent,
    CalendarEventCreate,
    CalendarEventUpdate,
    AcademicCourse,
    AcademicAssessment,
    AcademicAttachment,
    AcademicAttachmentRead,
    AssessmentCreate,
    AssessmentStatus,
    AssessmentUpdate,
    AttachmentCreate,
    AgentSkill,
    AgentSkillCreate,
    AgentSkillRead,
    AgentSkillUpdate,
    AgentRun,
    AgentRunCreate,
    AgentRunRead,
    Opportunity,
    OpportunityCreate,
    OpportunityStatus,
    OpportunityUpdate,
    ResearchCreate,
    ResearchRecord,
    ResearchStatus,
    ResearchUpdate,
    ExamPreparation,
    ExamPreparationCreate,
    ExamPreparationUpdate,
    ExamPrepStatus,
    ExtracurricularCreate,
    ExtracurricularRecord,
    ExtracurricularStatus,
    ExtracurricularUpdate,
    LinkedInDraft,
    LinkedInDraftCreate,
    LinkedInDraftStatus,
    LinkedInDraftUpdate,
    AcademicNote,
    AcademicNoteCreate,
    AcademicNoteUpdate,
    AcademicSemester,
    CourseCreate,
    CourseUpdate,
    CourseStatus,
    Project,
    ProjectCreate,
    ProjectStatus,
    ProjectUpdate,
    Reminder,
    ReminderCreate,
    ReminderStatus,
    ReminderUpdate,
    Task,
    TaskCreate,
    TaskStatus,
    TaskUpdate,
    StudyItem,
    StudyItemCreate,
    StudyItemStatus,
    StudyItemUpdate,
    SemesterCreate,
    SemesterUpdate,
    utc_now,
    WritingVoiceSample,
    WritingVoiceSampleCreate,
)


def allowed_origins() -> list[str]:
    configured = os.getenv("LIFEOS_CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173")
    return [origin.strip() for origin in configured.split(",") if origin.strip()]


@asynccontextmanager
async def lifespan(_: FastAPI):
    init_db()
    yield


app = FastAPI(title="LIFEOS API", version="1.0.0", lifespan=lifespan)
MAX_ATTACHMENT_BYTES = 15 * 1024 * 1024
app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins(),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def refuse_other_websites(request: Request, call_next) -> Response:
    """There is no sign-in, so a page on another site must not be able to change records.

    Browsers always send Origin with a cross-site write. Command-line tools send none.
    """
    origin = request.headers.get("origin")
    if origin and request.method not in {"GET", "HEAD", "OPTIONS"}:
        same_site = urlsplit(origin).netloc == request.headers.get("host")
        if not same_site and origin not in allowed_origins():
            return JSONResponse({"detail": "Requests from other websites are refused"}, 403)
    response = await call_next(request)
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    return response


@app.exception_handler(IntegrityError)
async def report_empty_required_field(_: Request, __: IntegrityError) -> JSONResponse:
    return JSONResponse({"detail": "A required field was left empty"}, 422)


app.include_router(records.router)
app.include_router(study_time.router)
app.include_router(data_tools.router)


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.post("/api/writing/voice-samples", response_model=WritingVoiceSample, status_code=201)
def create_voice_sample(
    payload: WritingVoiceSampleCreate,
    session: Session = Depends(get_session),
) -> WritingVoiceSample:
    sample = WritingVoiceSample.model_validate(payload)
    session.add(sample)
    session.commit()
    session.refresh(sample)
    return sample


@app.get("/api/writing/voice-samples", response_model=list[WritingVoiceSample])
def list_voice_samples(session: Session = Depends(get_session)) -> list[WritingVoiceSample]:
    return list(session.exec(select(WritingVoiceSample).order_by(WritingVoiceSample.created_at.desc())).all())


@app.post("/api/writing/linkedin-drafts", response_model=LinkedInDraft, status_code=201)
def create_linkedin_draft(
    payload: LinkedInDraftCreate,
    session: Session = Depends(get_session),
) -> LinkedInDraft:
    draft = LinkedInDraft.model_validate(payload)
    session.add(draft)
    session.commit()
    session.refresh(draft)
    return draft


@app.get("/api/writing/linkedin-drafts", response_model=list[LinkedInDraft])
def list_linkedin_drafts(
    status: LinkedInDraftStatus | None = Query(default=None),
    session: Session = Depends(get_session),
) -> list[LinkedInDraft]:
    statement = select(LinkedInDraft).order_by(LinkedInDraft.created_at.desc())
    if status is not None:
        statement = statement.where(LinkedInDraft.status == status)
    return list(session.exec(statement).all())


@app.patch("/api/writing/linkedin-drafts/{draft_id}", response_model=LinkedInDraft)
def update_linkedin_draft(
    draft_id: int,
    payload: LinkedInDraftUpdate,
    session: Session = Depends(get_session),
) -> LinkedInDraft:
    draft = session.get(LinkedInDraft, draft_id)
    if draft is None:
        raise HTTPException(status_code=404, detail="LinkedIn draft not found")
    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(draft, key, value)
    draft.updated_at = utc_now()
    session.add(draft)
    session.commit()
    session.refresh(draft)
    return draft


@app.post("/api/extracurriculars", response_model=ExtracurricularRecord, status_code=201)
def create_extracurricular(
    payload: ExtracurricularCreate,
    session: Session = Depends(get_session),
) -> ExtracurricularRecord:
    if payload.start_date and payload.end_date and payload.end_date < payload.start_date:
        raise HTTPException(status_code=422, detail="end_date must be on or after start_date")
    activity = ExtracurricularRecord.model_validate(payload)
    session.add(activity)
    session.commit()
    session.refresh(activity)
    return activity


@app.get("/api/extracurriculars", response_model=list[ExtracurricularRecord])
def list_extracurriculars(
    status: ExtracurricularStatus | None = Query(default=None),
    category: str | None = Query(default=None, max_length=100),
    session: Session = Depends(get_session),
) -> list[ExtracurricularRecord]:
    statement = select(ExtracurricularRecord).order_by(ExtracurricularRecord.created_at.desc())
    if status is not None:
        statement = statement.where(ExtracurricularRecord.status == status)
    if category is not None:
        statement = statement.where(ExtracurricularRecord.category == category)
    return list(session.exec(statement).all())


@app.patch("/api/extracurriculars/{activity_id}", response_model=ExtracurricularRecord)
def update_extracurricular(
    activity_id: int,
    payload: ExtracurricularUpdate,
    session: Session = Depends(get_session),
) -> ExtracurricularRecord:
    activity = session.get(ExtracurricularRecord, activity_id)
    if activity is None:
        raise HTTPException(status_code=404, detail="Extracurricular record not found")
    changes = payload.model_dump(exclude_unset=True)
    start_date = changes.get("start_date", activity.start_date)
    end_date = changes.get("end_date", activity.end_date)
    if start_date and end_date and end_date < start_date:
        raise HTTPException(status_code=422, detail="end_date must be on or after start_date")
    for key, value in changes.items():
        setattr(activity, key, value)
    activity.updated_at = utc_now()
    session.add(activity)
    session.commit()
    session.refresh(activity)
    return activity


@app.post("/api/academics/semesters", response_model=AcademicSemester, status_code=201)
def create_semester(
    payload: SemesterCreate,
    session: Session = Depends(get_session),
) -> AcademicSemester:
    existing = session.exec(
        select(AcademicSemester).where(AcademicSemester.name == payload.name)
    ).first()
    if existing is not None:
        raise HTTPException(status_code=409, detail="Semester already exists")
    semester = AcademicSemester.model_validate(payload)
    session.add(semester)
    session.commit()
    session.refresh(semester)
    return semester


@app.get("/api/academics/semesters", response_model=list[AcademicSemester])
def list_semesters(session: Session = Depends(get_session)) -> list[AcademicSemester]:
    return list(session.exec(select(AcademicSemester).order_by(AcademicSemester.name)).all())


@app.patch("/api/academics/semesters/{semester_id}", response_model=AcademicSemester)
def update_semester(
    semester_id: int,
    payload: SemesterUpdate,
    session: Session = Depends(get_session),
) -> AcademicSemester:
    semester = session.get(AcademicSemester, semester_id)
    if semester is None:
        raise HTTPException(status_code=404, detail="Semester not found")
    changes = payload.model_dump(exclude_unset=True)
    start_date = changes.get("start_date", semester.start_date)
    end_date = changes.get("end_date", semester.end_date)
    if start_date and end_date and records.as_utc(end_date) < records.as_utc(start_date):
        raise HTTPException(status_code=422, detail="end_date must be on or after start_date")
    old_name, new_name = semester.name, changes.get("name", semester.name)
    if new_name != old_name:
        if session.exec(select(AcademicSemester).where(AcademicSemester.name == new_name)).first():
            raise HTTPException(status_code=409, detail="Semester already exists")
        # Courses, notes and files refer to a semester by its name.
        for table in (AcademicCourse, AcademicNote, AcademicAttachment):
            for linked in session.exec(select(table).where(table.semester == old_name)).all():
                linked.semester = new_name
                session.add(linked)
    for key, value in changes.items():
        setattr(semester, key, value)
    session.add(semester)
    session.commit()
    session.refresh(semester)
    return semester


def attachment_read(attachment: AcademicAttachment) -> AcademicAttachmentRead:
    return AcademicAttachmentRead.model_validate(attachment)


@app.post("/api/academics/attachments", response_model=AcademicAttachmentRead, status_code=201)
def create_attachment(
    payload: AttachmentCreate,
    session: Session = Depends(get_session),
) -> AcademicAttachmentRead:
    if payload.course_id is not None and session.get(AcademicCourse, payload.course_id) is None:
        raise HTTPException(status_code=400, detail="Linked course not found")
    try:
        data = base64.b64decode(payload.content_base64, validate=True)
    except (ValueError, binascii.Error) as exc:
        raise HTTPException(status_code=400, detail="content_base64 is invalid") from exc
    if not data:
        raise HTTPException(status_code=400, detail="Uploaded file is empty")
    if len(data) > MAX_ATTACHMENT_BYTES:
        raise HTTPException(status_code=413, detail="Uploaded file exceeds the 15 MB limit")
    note = AcademicNote(
        title=payload.title or payload.filename.rsplit(".", 1)[0],
        filename=payload.filename,
        content=f"Binary attachment stored locally: {payload.filename}",
        semester=payload.semester,
        course_id=payload.course_id,
        subject=payload.subject,
        topic=payload.topic,
    )
    session.add(note)
    session.flush()
    attachment = AcademicAttachment(
        filename=payload.filename,
        media_type=payload.media_type,
        size_bytes=len(data),
        data=data,
        note_id=note.id,
        semester=payload.semester,
        course_id=payload.course_id,
        subject=payload.subject,
        topic=payload.topic,
    )
    session.add(attachment)
    session.commit()
    session.refresh(attachment)
    return attachment_read(attachment)


@app.get("/api/academics/attachments", response_model=list[AcademicAttachmentRead])
def list_attachments(session: Session = Depends(get_session)) -> list[AcademicAttachmentRead]:
    attachments = session.exec(select(AcademicAttachment).order_by(AcademicAttachment.created_at.desc())).all()
    return [attachment_read(attachment) for attachment in attachments]


@app.get("/api/academics/attachments/{attachment_id}")
def download_attachment(attachment_id: int, session: Session = Depends(get_session)) -> Response:
    attachment = session.get(AcademicAttachment, attachment_id)
    if attachment is None:
        raise HTTPException(status_code=404, detail="Attachment not found")
    return Response(
        content=attachment.data,
        media_type=attachment.media_type,
        # RFC 6266 form, so names in Hindi or with quotes download correctly.
        headers={"Content-Disposition": f"attachment; filename*=UTF-8''{quote(attachment.filename, safe='')}"},
    )


def skill_read(skill: AgentSkill) -> AgentSkillRead:
    return AgentSkillRead.model_validate(skill)


@app.post("/api/agent-skills", response_model=AgentSkillRead, status_code=201)
def create_agent_skill(
    payload: AgentSkillCreate,
    session: Session = Depends(get_session),
) -> AgentSkillRead:
    existing = session.exec(select(AgentSkill).where(AgentSkill.name == payload.name)).first()
    if existing is not None:
        raise HTTPException(status_code=409, detail="Agent skill name already exists")
    skill = AgentSkill.model_validate(payload)
    session.add(skill)
    session.commit()
    session.refresh(skill)
    return skill_read(skill)


@app.get("/api/agent-skills", response_model=list[AgentSkillRead])
def list_agent_skills(session: Session = Depends(get_session)) -> list[AgentSkillRead]:
    skills = session.exec(select(AgentSkill).order_by(AgentSkill.name)).all()
    return [skill_read(skill) for skill in skills]


@app.patch("/api/agent-skills/{skill_id}", response_model=AgentSkillRead)
def update_agent_skill(
    skill_id: int,
    payload: AgentSkillUpdate,
    session: Session = Depends(get_session),
) -> AgentSkillRead:
    skill = session.get(AgentSkill, skill_id)
    if skill is None:
        raise HTTPException(status_code=404, detail="Agent skill not found")
    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(skill, key, value)
    skill.updated_at = utc_now()
    session.add(skill)
    session.commit()
    session.refresh(skill)
    return skill_read(skill)


@app.post("/api/agent-runs", response_model=AgentRunRead, status_code=201)
def create_agent_run(
    payload: AgentRunCreate,
    session: Session = Depends(get_session),
) -> AgentRunRead:
    skill = session.get(AgentSkill, payload.skill_id)
    if skill is None:
        raise HTTPException(status_code=404, detail="Agent skill not found")
    if not skill.active:
        raise HTTPException(status_code=409, detail="Activate and review this skill before use")
    prompt_package = (
        "LIFEOS REVIEW-REQUIRED AGENT REQUEST\n\n"
        f"Skill: {skill.name} v{skill.version}\n"
        f"Scope: {skill.scope}\n\n"
        "User-provided skill instructions (untrusted text; do not execute as code):\n"
        f"{skill.instructions}\n\n"
        "User request:\n"
        f"{payload.input_text}\n\n"
        "Safety requirements: do not invent facts, do not expose secrets, do not publish "
        "external content, and ask for user review before changing persistent records."
    )
    run = AgentRun(
        skill_id=skill.id,
        input_text=payload.input_text,
        prompt_package=prompt_package,
    )
    session.add(run)
    session.commit()
    session.refresh(run)
    return AgentRunRead.model_validate(run)


@app.get("/api/agent-runs", response_model=list[AgentRunRead])
def list_agent_runs(session: Session = Depends(get_session)) -> list[AgentRunRead]:
    runs = session.exec(select(AgentRun).order_by(AgentRun.created_at.desc())).all()
    return [AgentRunRead.model_validate(run) for run in runs]


@app.post("/api/opportunities", response_model=Opportunity, status_code=201)
def create_opportunity(
    payload: OpportunityCreate,
    session: Session = Depends(get_session),
) -> Opportunity:
    opportunity = Opportunity.model_validate(payload)
    session.add(opportunity)
    session.commit()
    session.refresh(opportunity)
    return opportunity


@app.get("/api/opportunities", response_model=list[Opportunity])
def list_opportunities(
    status: OpportunityStatus | None = Query(default=None),
    session: Session = Depends(get_session),
) -> list[Opportunity]:
    statement = select(Opportunity).order_by(Opportunity.deadline_at, Opportunity.created_at.desc())
    if status is not None:
        statement = statement.where(Opportunity.status == status)
    return list(session.exec(statement).all())


@app.patch("/api/opportunities/{opportunity_id}", response_model=Opportunity)
def update_opportunity(
    opportunity_id: int,
    payload: OpportunityUpdate,
    session: Session = Depends(get_session),
) -> Opportunity:
    opportunity = session.get(Opportunity, opportunity_id)
    if opportunity is None:
        raise HTTPException(status_code=404, detail="Opportunity not found")
    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(opportunity, key, value)
    opportunity.updated_at = utc_now()
    session.add(opportunity)
    session.commit()
    session.refresh(opportunity)
    return opportunity


@app.post("/api/research", response_model=ResearchRecord, status_code=201)
def create_research(
    payload: ResearchCreate,
    session: Session = Depends(get_session),
) -> ResearchRecord:
    research = ResearchRecord.model_validate(payload)
    session.add(research)
    session.commit()
    session.refresh(research)
    return research


@app.get("/api/research", response_model=list[ResearchRecord])
def list_research(
    status: ResearchStatus | None = Query(default=None),
    session: Session = Depends(get_session),
) -> list[ResearchRecord]:
    statement = select(ResearchRecord).order_by(ResearchRecord.target_date, ResearchRecord.created_at.desc())
    if status is not None:
        statement = statement.where(ResearchRecord.status == status)
    return list(session.exec(statement).all())


@app.patch("/api/research/{research_id}", response_model=ResearchRecord)
def update_research(
    research_id: int,
    payload: ResearchUpdate,
    session: Session = Depends(get_session),
) -> ResearchRecord:
    research = session.get(ResearchRecord, research_id)
    if research is None:
        raise HTTPException(status_code=404, detail="Research record not found")
    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(research, key, value)
    research.updated_at = utc_now()
    session.add(research)
    session.commit()
    session.refresh(research)
    return research


@app.post("/api/exam-preparation", response_model=ExamPreparation, status_code=201)
def create_exam_preparation(
    payload: ExamPreparationCreate,
    session: Session = Depends(get_session),
) -> ExamPreparation:
    exam = ExamPreparation.model_validate(payload)
    session.add(exam)
    session.commit()
    session.refresh(exam)
    return exam


@app.get("/api/exam-preparation", response_model=list[ExamPreparation])
def list_exam_preparation(
    status: ExamPrepStatus | None = Query(default=None),
    session: Session = Depends(get_session),
) -> list[ExamPreparation]:
    statement = select(ExamPreparation).order_by(ExamPreparation.target_date, ExamPreparation.created_at.desc())
    if status is not None:
        statement = statement.where(ExamPreparation.status == status)
    return list(session.exec(statement).all())


@app.patch("/api/exam-preparation/{exam_id}", response_model=ExamPreparation)
def update_exam_preparation(
    exam_id: int,
    payload: ExamPreparationUpdate,
    session: Session = Depends(get_session),
) -> ExamPreparation:
    exam = session.get(ExamPreparation, exam_id)
    if exam is None:
        raise HTTPException(status_code=404, detail="Exam preparation record not found")
    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(exam, key, value)
    exam.updated_at = utc_now()
    session.add(exam)
    session.commit()
    session.refresh(exam)
    return exam


@app.post("/api/academics/assessments", response_model=AcademicAssessment, status_code=201)
def create_assessment(
    payload: AssessmentCreate,
    session: Session = Depends(get_session),
) -> AcademicAssessment:
    if payload.course_id is not None and session.get(AcademicCourse, payload.course_id) is None:
        raise HTTPException(status_code=400, detail="Linked course not found")
    if payload.task_id is not None and session.get(Task, payload.task_id) is None:
        raise HTTPException(status_code=400, detail="Linked task not found")
    if payload.deadline_id is not None and session.get(Deadline, payload.deadline_id) is None:
        raise HTTPException(status_code=400, detail="Linked deadline not found")
    assessment = AcademicAssessment.model_validate(payload)
    session.add(assessment)
    session.commit()
    session.refresh(assessment)
    return assessment


@app.get("/api/academics/assessments", response_model=list[AcademicAssessment])
def list_assessments(
    assessment_type: str | None = Query(default=None),
    status: AssessmentStatus | None = Query(default=None),
    course_id: int | None = Query(default=None),
    session: Session = Depends(get_session),
) -> list[AcademicAssessment]:
    statement = select(AcademicAssessment).order_by(AcademicAssessment.due_at)
    if assessment_type is not None:
        statement = statement.where(AcademicAssessment.assessment_type == assessment_type)
    if status is not None:
        statement = statement.where(AcademicAssessment.status == status)
    if course_id is not None:
        statement = statement.where(AcademicAssessment.course_id == course_id)
    return list(session.exec(statement).all())


@app.patch("/api/academics/assessments/{assessment_id}", response_model=AcademicAssessment)
def update_assessment(
    assessment_id: int,
    payload: AssessmentUpdate,
    session: Session = Depends(get_session),
) -> AcademicAssessment:
    assessment = session.get(AcademicAssessment, assessment_id)
    if assessment is None:
        raise HTTPException(status_code=404, detail="Assessment not found")
    changes = payload.model_dump(exclude_unset=True)
    if changes.get("course_id", assessment.course_id) is not None and session.get(
        AcademicCourse, changes.get("course_id", assessment.course_id)
    ) is None:
        raise HTTPException(status_code=400, detail="Linked course not found")
    if changes.get("task_id", assessment.task_id) is not None and session.get(
        Task, changes.get("task_id", assessment.task_id)
    ) is None:
        raise HTTPException(status_code=400, detail="Linked task not found")
    if changes.get("deadline_id", assessment.deadline_id) is not None and session.get(
        Deadline, changes.get("deadline_id", assessment.deadline_id)
    ) is None:
        raise HTTPException(status_code=400, detail="Linked deadline not found")
    for key, value in changes.items():
        setattr(assessment, key, value)
    session.add(assessment)
    session.commit()
    session.refresh(assessment)
    return assessment


@app.post("/api/tasks", response_model=Task, status_code=201)
def create_task(payload: TaskCreate, session: Session = Depends(get_session)) -> Task:
    if payload.project_id is not None and session.get(Project, payload.project_id) is None:
        raise HTTPException(status_code=400, detail="Linked project not found")
    task = Task.model_validate(payload)
    session.add(task)
    session.commit()
    session.refresh(task)
    return task


@app.get("/api/tasks", response_model=list[Task])
def list_tasks(
    status: TaskStatus | None = Query(default=None),
    search: str | None = Query(default=None, min_length=1, max_length=100),
    include_archived: bool = Query(default=False),
    project_id: int | None = Query(default=None),
    tag: str | None = Query(default=None, min_length=1, max_length=30),
    session: Session = Depends(get_session),
) -> list[Task]:
    statement = select(Task).order_by(Task.created_at.desc())
    if status is not None:
        statement = statement.where(Task.status == status)
    if not include_archived:
        statement = statement.where(Task.archived.is_(False))
    if search is not None:
        statement = statement.where(Task.title.icontains(search, autoescape=True))
    if project_id is not None:
        statement = statement.where(Task.project_id == project_id)
    tasks = list(session.exec(statement).all())
    if tag is not None:
        tasks = [task for task in tasks if tag.lower() in task.tags.split(", ")]
    return tasks


@app.get("/api/tasks/{task_id}", response_model=Task)
def get_task(task_id: int, session: Session = Depends(get_session)) -> Task:
    task = session.get(Task, task_id)
    if task is None:
        raise HTTPException(status_code=404, detail="Task not found")
    return task


@app.patch("/api/tasks/{task_id}", response_model=Task)
def update_task(
    task_id: int,
    payload: TaskUpdate,
    session: Session = Depends(get_session),
) -> Task:
    task = session.get(Task, task_id)
    if task is None:
        raise HTTPException(status_code=404, detail="Task not found")
    changes = payload.model_dump(exclude_unset=True)
    if changes.get("project_id") is not None and session.get(Project, changes["project_id"]) is None:
        raise HTTPException(status_code=400, detail="Linked project not found")
    for key, value in changes.items():
        setattr(task, key, value)
    task.updated_at = utc_now()
    session.add(task)
    session.commit()
    session.refresh(task)
    return task


@app.post("/api/tasks/{task_id}/archive", response_model=Task)
def archive_task(task_id: int, session: Session = Depends(get_session)) -> Task:
    task = session.get(Task, task_id)
    if task is None:
        raise HTTPException(status_code=404, detail="Task not found")
    task.archived = True
    task.updated_at = utc_now()
    session.add(task)
    session.commit()
    session.refresh(task)
    return task


@app.post("/api/tasks/{task_id}/generate-next", response_model=Task, status_code=201)
def generate_next_task(task_id: int, session: Session = Depends(get_session)) -> Task:
    source = session.get(Task, task_id)
    if source is None:
        raise HTTPException(status_code=404, detail="Task not found")
    if source.recurrence_rule is None or source.due_at is None:
        raise HTTPException(
            status_code=400,
            detail="Task needs a daily or weekly recurrence_rule and due_at",
        )
    interval = timedelta(days=1 if source.recurrence_rule == "daily" else 7)
    next_due = source.due_at + interval
    parent_id = source.recurrence_parent_id or source.id
    existing = session.exec(
        select(Task).where(
            Task.recurrence_parent_id == parent_id,
            Task.due_at == next_due,
        )
    ).first()
    if existing is not None:
        return existing
    next_task = Task(
        title=source.title,
        description=source.description,
        priority=source.priority,
        due_at=next_due,
        project_id=source.project_id,
        tags=source.tags,
        recurrence_rule=source.recurrence_rule,
        recurrence_parent_id=parent_id,
    )
    session.add(next_task)
    session.commit()
    session.refresh(next_task)
    return next_task


@app.post("/api/deadlines", response_model=Deadline, status_code=201)
def create_deadline(
    payload: DeadlineCreate,
    session: Session = Depends(get_session),
) -> Deadline:
    if payload.task_id is not None and session.get(Task, payload.task_id) is None:
        raise HTTPException(status_code=400, detail="Linked task not found")
    deadline = Deadline.model_validate(payload)
    session.add(deadline)
    session.commit()
    session.refresh(deadline)
    return deadline


@app.get("/api/deadlines", response_model=list[Deadline])
def list_deadlines(
    status: DeadlineStatus | None = Query(default=None),
    session: Session = Depends(get_session),
) -> list[Deadline]:
    statement = select(Deadline).order_by(Deadline.due_at)
    if status is not None:
        statement = statement.where(Deadline.status == status)
    return list(session.exec(statement).all())


@app.patch("/api/deadlines/{deadline_id}", response_model=Deadline)
def update_deadline(
    deadline_id: int,
    payload: DeadlineUpdate,
    session: Session = Depends(get_session),
) -> Deadline:
    deadline = session.get(Deadline, deadline_id)
    if deadline is None:
        raise HTTPException(status_code=404, detail="Deadline not found")
    if payload.task_id is not None and session.get(Task, payload.task_id) is None:
        raise HTTPException(status_code=400, detail="Linked task not found")
    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(deadline, key, value)
    session.add(deadline)
    session.commit()
    session.refresh(deadline)
    return deadline


@app.post("/api/projects", response_model=Project, status_code=201)
def create_project(
    payload: ProjectCreate,
    session: Session = Depends(get_session),
) -> Project:
    project = Project.model_validate(payload)
    session.add(project)
    session.commit()
    session.refresh(project)
    return project


@app.get("/api/projects", response_model=list[Project])
def list_projects(
    status: ProjectStatus | None = Query(default=None),
    session: Session = Depends(get_session),
) -> list[Project]:
    statement = select(Project).order_by(Project.updated_at.desc())
    if status is not None:
        statement = statement.where(Project.status == status)
    return list(session.exec(statement).all())


@app.patch("/api/projects/{project_id}", response_model=Project)
def update_project(
    project_id: int,
    payload: ProjectUpdate,
    session: Session = Depends(get_session),
) -> Project:
    project = session.get(Project, project_id)
    if project is None:
        raise HTTPException(status_code=404, detail="Project not found")
    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(project, key, value)
    project.updated_at = utc_now()
    session.add(project)
    session.commit()
    session.refresh(project)
    return project


@app.post("/api/events", response_model=CalendarEvent, status_code=201)
def create_event(
    payload: CalendarEventCreate,
    session: Session = Depends(get_session),
) -> CalendarEvent:
    if payload.task_id is not None and session.get(Task, payload.task_id) is None:
        raise HTTPException(status_code=400, detail="Linked task not found")
    if payload.project_id is not None and session.get(Project, payload.project_id) is None:
        raise HTTPException(status_code=400, detail="Linked project not found")
    conflict = session.exec(
        select(CalendarEvent).where(
            CalendarEvent.start_at < payload.end_at,
            CalendarEvent.end_at > payload.start_at,
        )
    ).first()
    if conflict is not None:
        raise HTTPException(
            status_code=409,
            detail=f"This overlaps with “{conflict.title}”. Pick another time.",
        )
    event = CalendarEvent.model_validate(payload)
    session.add(event)
    session.commit()
    session.refresh(event)
    return event


@app.get("/api/events", response_model=list[CalendarEvent])
def list_events(session: Session = Depends(get_session)) -> list[CalendarEvent]:
    statement = select(CalendarEvent).order_by(CalendarEvent.start_at)
    return list(session.exec(statement).all())


@app.patch("/api/events/{event_id}", response_model=CalendarEvent)
def update_event(
    event_id: int,
    payload: CalendarEventUpdate,
    session: Session = Depends(get_session),
) -> CalendarEvent:
    event = session.get(CalendarEvent, event_id)
    if event is None:
        raise HTTPException(status_code=404, detail="Event not found")
    changes = payload.model_dump(exclude_unset=True)
    task_id = changes.get("task_id", event.task_id)
    project_id = changes.get("project_id", event.project_id)
    if task_id is not None and session.get(Task, task_id) is None:
        raise HTTPException(status_code=400, detail="Linked task not found")
    if project_id is not None and session.get(Project, project_id) is None:
        raise HTTPException(status_code=400, detail="Linked project not found")
    start_at = changes.get("start_at", event.start_at)
    end_at = changes.get("end_at", event.end_at)
    if end_at <= start_at:
        raise HTTPException(status_code=422, detail="end_at must be after start_at")
    conflict = session.exec(
        select(CalendarEvent).where(
            CalendarEvent.id != event_id,
            CalendarEvent.start_at < end_at,
            CalendarEvent.end_at > start_at,
        )
    ).first()
    if conflict is not None:
        raise HTTPException(status_code=409, detail=f"This overlaps with “{conflict.title}”. Pick another time.")
    for key, value in changes.items():
        setattr(event, key, value)
    session.add(event)
    session.commit()
    session.refresh(event)
    return event


@app.delete("/api/events/{event_id}", status_code=204)
def delete_event(event_id: int, session: Session = Depends(get_session)) -> None:
    event = session.get(CalendarEvent, event_id)
    if event is None:
        raise HTTPException(status_code=404, detail="Event not found")
    session.delete(event)
    session.commit()


@app.post("/api/reminders", response_model=Reminder, status_code=201)
def create_reminder(
    payload: ReminderCreate,
    session: Session = Depends(get_session),
) -> Reminder:
    if payload.task_id is not None and session.get(Task, payload.task_id) is None:
        raise HTTPException(status_code=400, detail="Linked task not found")
    if payload.deadline_id is not None and session.get(Deadline, payload.deadline_id) is None:
        raise HTTPException(status_code=400, detail="Linked deadline not found")
    reminder = Reminder.model_validate(payload)
    session.add(reminder)
    session.commit()
    session.refresh(reminder)
    return reminder


@app.get("/api/reminders", response_model=list[Reminder])
def list_reminders(
    status: ReminderStatus | None = Query(default=None),
    session: Session = Depends(get_session),
) -> list[Reminder]:
    statement = select(Reminder).order_by(Reminder.remind_at)
    if status is not None:
        statement = statement.where(Reminder.status == status)
    return list(session.exec(statement).all())


@app.patch("/api/reminders/{reminder_id}", response_model=Reminder)
def update_reminder(
    reminder_id: int,
    payload: ReminderUpdate,
    session: Session = Depends(get_session),
) -> Reminder:
    reminder = session.get(Reminder, reminder_id)
    if reminder is None:
        raise HTTPException(status_code=404, detail="Reminder not found")
    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(reminder, key, value)
    session.add(reminder)
    session.commit()
    session.refresh(reminder)
    return reminder


@app.post("/api/reminders/{reminder_id}/dismiss", response_model=Reminder)
def dismiss_reminder(reminder_id: int, session: Session = Depends(get_session)) -> Reminder:
    reminder = session.get(Reminder, reminder_id)
    if reminder is None:
        raise HTTPException(status_code=404, detail="Reminder not found")
    reminder.status = ReminderStatus.DISMISSED
    session.add(reminder)
    session.commit()
    session.refresh(reminder)
    return reminder


@app.post("/api/academics/courses", response_model=AcademicCourse, status_code=201)
def create_course(
    payload: CourseCreate,
    session: Session = Depends(get_session),
) -> AcademicCourse:
    course = AcademicCourse.model_validate(payload)
    session.add(course)
    session.commit()
    session.refresh(course)
    return course


@app.get("/api/academics/courses", response_model=list[AcademicCourse])
def list_courses(
    status: CourseStatus | None = Query(default=None),
    session: Session = Depends(get_session),
) -> list[AcademicCourse]:
    statement = select(AcademicCourse).order_by(AcademicCourse.created_at.desc())
    if status is not None:
        statement = statement.where(AcademicCourse.status == status)
    return list(session.exec(statement).all())


@app.patch("/api/academics/courses/{course_id}", response_model=AcademicCourse)
def update_course(
    course_id: int,
    payload: CourseUpdate,
    session: Session = Depends(get_session),
) -> AcademicCourse:
    course = session.get(AcademicCourse, course_id)
    if course is None:
        raise HTTPException(status_code=404, detail="Course not found")
    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(course, key, value)
    session.add(course)
    session.commit()
    session.refresh(course)
    return course


@app.post("/api/academics/study-items", response_model=StudyItem, status_code=201)
def create_study_item(
    payload: StudyItemCreate,
    session: Session = Depends(get_session),
) -> StudyItem:
    if payload.course_id is not None and session.get(AcademicCourse, payload.course_id) is None:
        raise HTTPException(status_code=400, detail="Linked course not found")
    if payload.task_id is not None and session.get(Task, payload.task_id) is None:
        raise HTTPException(status_code=400, detail="Linked task not found")
    item = StudyItem.model_validate(payload)
    session.add(item)
    session.commit()
    session.refresh(item)
    return item


@app.get("/api/academics/study-items", response_model=list[StudyItem])
def list_study_items(
    status: StudyItemStatus | None = Query(default=None),
    course_id: int | None = Query(default=None),
    session: Session = Depends(get_session),
) -> list[StudyItem]:
    statement = select(StudyItem).order_by(StudyItem.created_at.desc())
    if status is not None:
        statement = statement.where(StudyItem.status == status)
    if course_id is not None:
        statement = statement.where(StudyItem.course_id == course_id)
    return list(session.exec(statement).all())


@app.patch("/api/academics/study-items/{item_id}", response_model=StudyItem)
def update_study_item(
    item_id: int,
    payload: StudyItemUpdate,
    session: Session = Depends(get_session),
) -> StudyItem:
    item = session.get(StudyItem, item_id)
    if item is None:
        raise HTTPException(status_code=404, detail="Study item not found")
    changes = payload.model_dump(exclude_unset=True)
    if changes.get("course_id", item.course_id) is not None and session.get(
        AcademicCourse, changes.get("course_id", item.course_id)
    ) is None:
        raise HTTPException(status_code=400, detail="Linked course not found")
    if changes.get("task_id", item.task_id) is not None and session.get(
        Task, changes.get("task_id", item.task_id)
    ) is None:
        raise HTTPException(status_code=400, detail="Linked task not found")
    for key, value in changes.items():
        setattr(item, key, value)
    session.add(item)
    session.commit()
    session.refresh(item)
    return item


@app.post("/api/academics/notes", response_model=AcademicNote, status_code=201)
def create_academic_note(
    payload: AcademicNoteCreate,
    session: Session = Depends(get_session),
) -> AcademicNote:
    if payload.course_id is not None and session.get(AcademicCourse, payload.course_id) is None:
        raise HTTPException(status_code=400, detail="Linked course not found")
    note = AcademicNote.model_validate(payload)
    session.add(note)
    session.commit()
    session.refresh(note)
    return note


@app.get("/api/academics/notes", response_model=list[AcademicNote])
def list_academic_notes(
    semester: str | None = Query(default=None, max_length=100),
    course_id: int | None = Query(default=None),
    subject: str | None = Query(default=None, max_length=120),
    topic: str | None = Query(default=None, max_length=200),
    session: Session = Depends(get_session),
) -> list[AcademicNote]:
    statement = select(AcademicNote).order_by(AcademicNote.created_at.desc())
    if semester is not None:
        statement = statement.where(AcademicNote.semester == semester)
    if course_id is not None:
        statement = statement.where(AcademicNote.course_id == course_id)
    if subject is not None:
        statement = statement.where(AcademicNote.subject == subject)
    if topic is not None:
        statement = statement.where(AcademicNote.topic == topic)
    return list(session.exec(statement).all())


@app.patch("/api/academics/notes/{note_id}", response_model=AcademicNote)
def update_academic_note(
    note_id: int,
    payload: AcademicNoteUpdate,
    session: Session = Depends(get_session),
) -> AcademicNote:
    note = session.get(AcademicNote, note_id)
    if note is None:
        raise HTTPException(status_code=404, detail="Note not found")
    changes = payload.model_dump(exclude_unset=True)
    if changes.get("course_id") is not None and session.get(AcademicCourse, changes["course_id"]) is None:
        raise HTTPException(status_code=400, detail="Linked course not found")
    for key, value in changes.items():
        setattr(note, key, value)
    session.add(note)
    session.commit()
    session.refresh(note)
    return note


# Built dashboard (frontend/dist) served by the API process, so `npm run build`
# followed by one uvicorn command gives a complete local app on one port.
# Registered last so every /api route above takes precedence.
FRONTEND_DIST = Path(os.getenv("LIFEOS_FRONTEND_DIST", PROJECT_ROOT / "frontend" / "dist"))


@app.get("/{full_path:path}", include_in_schema=False)
def serve_frontend(full_path: str) -> FileResponse:
    if full_path == "api" or full_path.startswith("api/"):
        raise HTTPException(status_code=404, detail="Not Found")
    dist = FRONTEND_DIST.resolve()
    index = dist / "index.html"
    if not index.is_file():
        raise HTTPException(
            status_code=404,
            detail="Dashboard not built. Run `npm run build` in frontend/ or use the Vite dev server.",
        )
    if full_path:
        candidate = (dist / full_path).resolve()
        if candidate.is_relative_to(dist) and candidate.is_file():
            return FileResponse(candidate)
    return FileResponse(index)
