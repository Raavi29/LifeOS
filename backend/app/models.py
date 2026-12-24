from datetime import datetime, timezone
from enum import StrEnum

from pydantic import field_validator
from sqlalchemy import Column, LargeBinary
from sqlmodel import Field, SQLModel


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


def clean_tags(value: str | None) -> str | None:
    """Store tags as a tidy comma-separated list: lower case, no '#', no repeats."""
    if value is None:
        return None
    tags: list[str] = []
    for part in value.split(","):
        tag = " ".join(part.replace("#", " ").lower().split())
        if tag and tag not in tags:
            tags.append(tag)
    if len(tags) > 10 or any(len(tag) > 30 for tag in tags):
        raise ValueError("Use at most 10 tags of up to 30 characters each")
    return ", ".join(tags)


def web_link(value: str | None) -> str | None:
    """Only http(s) links are stored, because the dashboard turns them into links."""
    if value is None or not value.strip():
        return None
    value = value.strip()
    if not value.lower().startswith(("http://", "https://")):
        raise ValueError("Links must start with http:// or https://")
    return value


def require_utc(value: datetime | None) -> datetime | None:
    if value is not None and value.tzinfo is None:
        raise ValueError("Date/time values must include a UTC offset, such as Z")
    return value.astimezone(timezone.utc) if value is not None else None


class TaskStatus(StrEnum):
    TODO = "todo"
    IN_PROGRESS = "in_progress"
    DONE = "done"


class DeadlineStatus(StrEnum):
    OPEN = "open"
    COMPLETED = "completed"


class ProjectStatus(StrEnum):
    ACTIVE = "active"
    PAUSED = "paused"
    COMPLETED = "completed"


class ReminderStatus(StrEnum):
    PENDING = "pending"
    DISMISSED = "dismissed"


class ReminderDelivery(StrEnum):
    IN_APP = "in_app"


class CourseStatus(StrEnum):
    ACTIVE = "active"
    COMPLETED = "completed"


class StudyItemStatus(StrEnum):
    PLANNED = "planned"
    IN_PROGRESS = "in_progress"
    COMPLETED = "completed"


class AssessmentType(StrEnum):
    ASSIGNMENT = "assignment"
    EXAM = "exam"


class AssessmentStatus(StrEnum):
    PLANNED = "planned"
    IN_PROGRESS = "in_progress"
    COMPLETED = "completed"


class Task(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    title: str
    description: str | None = None
    status: TaskStatus = Field(default=TaskStatus.TODO)
    archived: bool = Field(default=False)
    recurrence_rule: str | None = Field(default=None, max_length=20)
    recurrence_parent_id: int | None = Field(default=None, foreign_key="task.id")
    priority: int = Field(default=2, ge=1, le=3)
    due_at: datetime | None = None
    project_id: int | None = Field(default=None, foreign_key="project.id")
    tags: str = Field(default="", max_length=400)
    created_at: datetime = Field(default_factory=utc_now)
    updated_at: datetime = Field(default_factory=utc_now)


class Deadline(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    title: str
    due_at: datetime
    status: DeadlineStatus = Field(default=DeadlineStatus.OPEN)
    source: str
    description: str | None = None
    task_id: int | None = Field(default=None, foreign_key="task.id")
    created_at: datetime = Field(default_factory=utc_now)


class Project(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    name: str
    description: str | None = None
    status: ProjectStatus = Field(default=ProjectStatus.ACTIVE)
    target_date: datetime | None = None
    link_url: str | None = Field(default=None, max_length=1000)
    tags: str = Field(default="", max_length=400)
    created_at: datetime = Field(default_factory=utc_now)
    updated_at: datetime = Field(default_factory=utc_now)


class CalendarEvent(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    title: str
    start_at: datetime
    end_at: datetime
    event_type: str = Field(default="flexible", max_length=50)
    location: str | None = Field(default=None, max_length=200)
    task_id: int | None = Field(default=None, foreign_key="task.id")
    project_id: int | None = Field(default=None, foreign_key="project.id")
    created_at: datetime = Field(default_factory=utc_now)


class Reminder(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    title: str
    remind_at: datetime
    status: ReminderStatus = Field(default=ReminderStatus.PENDING)
    delivery: ReminderDelivery = Field(default=ReminderDelivery.IN_APP)
    task_id: int | None = Field(default=None, foreign_key="task.id")
    deadline_id: int | None = Field(default=None, foreign_key="deadline.id")
    created_at: datetime = Field(default_factory=utc_now)


class AcademicCourse(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    name: str
    code: str | None = None
    semester: str | None = None
    status: CourseStatus = Field(default=CourseStatus.ACTIVE)
    created_at: datetime = Field(default_factory=utc_now)


class AcademicSemester(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    name: str = Field(index=True)
    start_date: datetime | None = None
    end_date: datetime | None = None
    created_at: datetime = Field(default_factory=utc_now)


class StudyItem(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    title: str
    item_type: str = Field(default="topic", max_length=50)
    status: StudyItemStatus = Field(default=StudyItemStatus.PLANNED)
    course_id: int | None = Field(default=None, foreign_key="academiccourse.id")
    task_id: int | None = Field(default=None, foreign_key="task.id")
    created_at: datetime = Field(default_factory=utc_now)


class AcademicNote(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    title: str
    filename: str
    content: str
    semester: str | None = None
    course_id: int | None = Field(default=None, foreign_key="academiccourse.id")
    subject: str = Field(default="Uncategorized", max_length=120)
    topic: str = Field(default="Uncategorized", max_length=200)
    created_at: datetime = Field(default_factory=utc_now)


class AcademicAssessment(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    title: str
    assessment_type: AssessmentType
    due_at: datetime
    status: AssessmentStatus = Field(default=AssessmentStatus.PLANNED)
    course_id: int | None = Field(default=None, foreign_key="academiccourse.id")
    description: str | None = None
    task_id: int | None = Field(default=None, foreign_key="task.id")
    deadline_id: int | None = Field(default=None, foreign_key="deadline.id")
    created_at: datetime = Field(default_factory=utc_now)


class AcademicAttachment(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    filename: str = Field(max_length=255)
    media_type: str = Field(max_length=150)
    size_bytes: int = Field(ge=1)
    data: bytes = Field(sa_column=Column(LargeBinary, nullable=False))
    note_id: int | None = Field(default=None, foreign_key="academicnote.id")
    semester: str | None = Field(default=None, max_length=100)
    course_id: int | None = Field(default=None, foreign_key="academiccourse.id")
    subject: str = Field(default="Uncategorized", max_length=120)
    topic: str = Field(default="Uncategorized", max_length=200)
    created_at: datetime = Field(default_factory=utc_now)


class AcademicAttachmentRead(SQLModel):
    id: int
    filename: str
    media_type: str
    size_bytes: int
    note_id: int | None
    semester: str | None
    course_id: int | None
    subject: str | None
    topic: str | None
    created_at: datetime


class AgentSkill(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    name: str = Field(max_length=120)
    description: str = Field(max_length=500)
    instructions: str = Field(max_length=100_000)
    version: str = Field(default="1.0", max_length=30)
    scope: str = Field(default="manual", max_length=50)
    active: bool = Field(default=False)
    requires_review: bool = True
    created_at: datetime = Field(default_factory=utc_now)
    updated_at: datetime = Field(default_factory=utc_now)


class AgentSkillRead(SQLModel):
    id: int
    name: str
    description: str
    version: str
    scope: str
    active: bool
    requires_review: bool
    created_at: datetime
    updated_at: datetime


class AgentRun(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    skill_id: int = Field(foreign_key="agentskill.id")
    input_text: str = Field(max_length=50_000)
    prompt_package: str = Field(max_length=150_000)
    status: str = Field(default="review_required", max_length=30)
    created_at: datetime = Field(default_factory=utc_now)


class AgentRunRead(SQLModel):
    id: int
    skill_id: int
    input_text: str
    prompt_package: str
    status: str
    created_at: datetime


class TaskCreate(SQLModel):
    title: str = Field(min_length=1, max_length=200)
    description: str | None = Field(default=None, max_length=2000)
    priority: int = Field(default=2, ge=1, le=3)
    due_at: datetime | None = None
    recurrence_rule: str | None = Field(default=None, max_length=20)
    project_id: int | None = None
    tags: str = Field(default="", max_length=400)

    _clean_tags = field_validator("tags")(clean_tags)
    _validate_due_at = field_validator("due_at")(require_utc)

    @field_validator("recurrence_rule")
    @classmethod
    def validate_recurrence_rule(cls, value: str | None) -> str | None:
        if value is not None and value not in {"daily", "weekly"}:
            raise ValueError("recurrence_rule must be daily or weekly")
        return value


class TaskUpdate(SQLModel):
    title: str | None = Field(default=None, min_length=1, max_length=200)
    description: str | None = Field(default=None, max_length=2000)
    priority: int | None = Field(default=None, ge=1, le=3)
    due_at: datetime | None = None
    status: TaskStatus | None = None
    archived: bool | None = None
    recurrence_rule: str | None = Field(default=None, max_length=20)
    project_id: int | None = None
    tags: str | None = Field(default=None, max_length=400)

    _clean_tags = field_validator("tags")(clean_tags)
    _validate_due_at = field_validator("due_at")(require_utc)

    @field_validator("recurrence_rule")
    @classmethod
    def validate_recurrence_rule(cls, value: str | None) -> str | None:
        if value is not None and value not in {"daily", "weekly"}:
            raise ValueError("recurrence_rule must be daily or weekly")
        return value


class DeadlineCreate(SQLModel):
    title: str = Field(min_length=1, max_length=200)
    due_at: datetime
    status: DeadlineStatus = DeadlineStatus.OPEN
    source: str = Field(min_length=1, max_length=100)
    description: str | None = Field(default=None, max_length=2000)
    task_id: int | None = None

    _validate_due_at = field_validator("due_at")(require_utc)


class DeadlineUpdate(SQLModel):
    title: str | None = Field(default=None, min_length=1, max_length=200)
    due_at: datetime | None = None
    status: DeadlineStatus | None = None
    source: str | None = Field(default=None, min_length=1, max_length=100)
    description: str | None = Field(default=None, max_length=2000)
    task_id: int | None = None

    _validate_due_at = field_validator("due_at")(require_utc)


class ProjectCreate(SQLModel):
    name: str = Field(min_length=1, max_length=200)
    description: str | None = Field(default=None, max_length=2000)
    status: ProjectStatus = ProjectStatus.ACTIVE
    target_date: datetime | None = None
    link_url: str | None = Field(default=None, max_length=1000)
    tags: str = Field(default="", max_length=400)

    _check_link = field_validator("link_url")(web_link)
    _clean_tags = field_validator("tags")(clean_tags)
    _validate_target_date = field_validator("target_date")(require_utc)


class ProjectUpdate(SQLModel):
    name: str | None = Field(default=None, min_length=1, max_length=200)
    description: str | None = Field(default=None, max_length=2000)
    status: ProjectStatus | None = None
    target_date: datetime | None = None
    link_url: str | None = Field(default=None, max_length=1000)
    tags: str | None = Field(default=None, max_length=400)

    _check_link = field_validator("link_url")(web_link)
    _clean_tags = field_validator("tags")(clean_tags)
    _validate_target_date = field_validator("target_date")(require_utc)


class CalendarEventCreate(SQLModel):
    title: str = Field(min_length=1, max_length=200)
    start_at: datetime
    end_at: datetime
    event_type: str = Field(default="flexible", min_length=1, max_length=50)
    location: str | None = Field(default=None, max_length=200)
    task_id: int | None = None
    project_id: int | None = None

    _validate_start_at = field_validator("start_at")(require_utc)
    _validate_end_at = field_validator("end_at")(require_utc)

    @field_validator("end_at")
    @classmethod
    def end_after_start(cls, value: datetime, info):
        start = info.data.get("start_at")
        if start is not None and value <= start:
            raise ValueError("end_at must be after start_at")
        return value


class CalendarEventUpdate(SQLModel):
    title: str | None = Field(default=None, min_length=1, max_length=200)
    start_at: datetime | None = None
    end_at: datetime | None = None
    event_type: str | None = Field(default=None, min_length=1, max_length=50)
    location: str | None = Field(default=None, max_length=200)
    task_id: int | None = None
    project_id: int | None = None

    _validate_start_at = field_validator("start_at")(require_utc)
    _validate_end_at = field_validator("end_at")(require_utc)


class ReminderCreate(SQLModel):
    title: str = Field(min_length=1, max_length=200)
    remind_at: datetime
    delivery: ReminderDelivery = ReminderDelivery.IN_APP
    task_id: int | None = None
    deadline_id: int | None = None

    _validate_remind_at = field_validator("remind_at")(require_utc)


class CourseCreate(SQLModel):
    name: str = Field(min_length=1, max_length=200)
    code: str | None = Field(default=None, max_length=50)
    semester: str | None = Field(default=None, max_length=50)


class CourseUpdate(SQLModel):
    name: str | None = Field(default=None, min_length=1, max_length=200)
    code: str | None = Field(default=None, max_length=50)
    semester: str | None = Field(default=None, max_length=50)
    status: CourseStatus | None = None


class StudyItemCreate(SQLModel):
    title: str = Field(min_length=1, max_length=200)
    item_type: str = Field(default="topic", min_length=1, max_length=50)
    course_id: int | None = None
    task_id: int | None = None


class StudyItemUpdate(SQLModel):
    title: str | None = Field(default=None, min_length=1, max_length=200)
    item_type: str | None = Field(default=None, min_length=1, max_length=50)
    status: StudyItemStatus | None = None
    course_id: int | None = None
    task_id: int | None = None


class AcademicNoteCreate(SQLModel):
    title: str = Field(min_length=1, max_length=200)
    filename: str = Field(min_length=1, max_length=255)
    content: str = Field(min_length=1, max_length=1_000_000)
    semester: str | None = Field(default=None, max_length=100)
    course_id: int | None = None
    subject: str = Field(default="Uncategorized", max_length=120)
    topic: str = Field(default="Uncategorized", max_length=200)


class AcademicNoteUpdate(SQLModel):
    title: str | None = Field(default=None, min_length=1, max_length=200)
    content: str | None = Field(default=None, min_length=1, max_length=1_000_000)
    semester: str | None = Field(default=None, max_length=100)
    course_id: int | None = None
    subject: str | None = Field(default=None, min_length=1, max_length=120)
    topic: str | None = Field(default=None, min_length=1, max_length=200)


class ReminderUpdate(SQLModel):
    title: str | None = Field(default=None, min_length=1, max_length=200)
    remind_at: datetime | None = None
    status: ReminderStatus | None = None

    _validate_remind_at = field_validator("remind_at")(require_utc)


class SemesterUpdate(SQLModel):
    name: str | None = Field(default=None, min_length=1, max_length=100)
    start_date: datetime | None = None
    end_date: datetime | None = None

    _validate_start_date = field_validator("start_date")(require_utc)
    _validate_end_date = field_validator("end_date")(require_utc)


class SemesterCreate(SQLModel):
    name: str = Field(min_length=1, max_length=100)
    start_date: datetime | None = None
    end_date: datetime | None = None

    _validate_start_date = field_validator("start_date")(require_utc)
    _validate_end_date = field_validator("end_date")(require_utc)


class AssessmentCreate(SQLModel):
    title: str = Field(min_length=1, max_length=200)
    assessment_type: AssessmentType
    due_at: datetime
    status: AssessmentStatus = AssessmentStatus.PLANNED
    course_id: int | None = None
    description: str | None = Field(default=None, max_length=2000)
    task_id: int | None = None
    deadline_id: int | None = None

    _validate_due_at = field_validator("due_at")(require_utc)


class AssessmentUpdate(SQLModel):
    title: str | None = Field(default=None, min_length=1, max_length=200)
    assessment_type: AssessmentType | None = None
    due_at: datetime | None = None
    status: AssessmentStatus | None = None
    course_id: int | None = None
    description: str | None = Field(default=None, max_length=2000)
    task_id: int | None = None
    deadline_id: int | None = None

    _validate_due_at = field_validator("due_at")(require_utc)


class AttachmentCreate(SQLModel):
    filename: str = Field(min_length=1, max_length=255)
    media_type: str = Field(default="application/octet-stream", min_length=1, max_length=150)
    content_base64: str = Field(min_length=1)
    title: str | None = Field(default=None, max_length=200)
    semester: str | None = Field(default=None, max_length=100)
    course_id: int | None = None
    subject: str = Field(default="Uncategorized", max_length=120)
    topic: str = Field(default="Uncategorized", max_length=200)


class AgentSkillCreate(SQLModel):
    name: str = Field(min_length=1, max_length=120)
    description: str = Field(min_length=1, max_length=500)
    instructions: str = Field(min_length=1, max_length=100_000)
    version: str = Field(default="1.0", min_length=1, max_length=30)
    scope: str = Field(default="manual", min_length=1, max_length=50)


class AgentSkillUpdate(SQLModel):
    active: bool | None = None
    description: str | None = Field(default=None, min_length=1, max_length=500)
    instructions: str | None = Field(default=None, min_length=1, max_length=100_000)
    version: str | None = Field(default=None, min_length=1, max_length=30)
    scope: str | None = Field(default=None, min_length=1, max_length=50)


class AgentRunCreate(SQLModel):
    skill_id: int
    input_text: str = Field(min_length=1, max_length=50_000)


class OpportunityStatus(StrEnum):
    SAVED = "saved"
    QUALIFIED = "qualified"
    APPLIED = "applied"
    REJECTED = "rejected"
    CLOSED = "closed"


class Opportunity(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    title: str = Field(max_length=200)
    organization: str = Field(max_length=200)
    opportunity_type: str = Field(default="internship", max_length=80)
    source_url: str | None = Field(default=None, max_length=1000)
    deadline_at: datetime | None = None
    status: OpportunityStatus = Field(default=OpportunityStatus.SAVED)
    fit_notes: str | None = Field(default=None, max_length=3000)
    follow_up_at: datetime | None = None
    created_at: datetime = Field(default_factory=utc_now)
    updated_at: datetime = Field(default_factory=utc_now)


class OpportunityCreate(SQLModel):
    title: str = Field(min_length=1, max_length=200)
    organization: str = Field(min_length=1, max_length=200)
    opportunity_type: str = Field(default="internship", min_length=1, max_length=80)
    source_url: str | None = Field(default=None, max_length=1000)
    deadline_at: datetime | None = None
    status: OpportunityStatus = OpportunityStatus.SAVED
    fit_notes: str | None = Field(default=None, max_length=3000)
    follow_up_at: datetime | None = None

    _check_link = field_validator("source_url")(web_link)
    _validate_deadline = field_validator("deadline_at")(require_utc)
    _validate_follow_up = field_validator("follow_up_at")(require_utc)


class OpportunityUpdate(SQLModel):
    title: str | None = Field(default=None, min_length=1, max_length=200)
    organization: str | None = Field(default=None, min_length=1, max_length=200)
    opportunity_type: str | None = Field(default=None, min_length=1, max_length=80)
    source_url: str | None = Field(default=None, max_length=1000)
    deadline_at: datetime | None = None
    status: OpportunityStatus | None = None
    fit_notes: str | None = Field(default=None, max_length=3000)
    follow_up_at: datetime | None = None

    _check_link = field_validator("source_url")(web_link)
    _validate_deadline = field_validator("deadline_at")(require_utc)
    _validate_follow_up = field_validator("follow_up_at")(require_utc)


class ResearchStatus(StrEnum):
    IDEA = "idea"
    ACTIVE = "active"
    PAUSED = "paused"
    COMPLETED = "completed"


class ResearchRecord(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    title: str = Field(max_length=200)
    area: str = Field(max_length=160)
    status: ResearchStatus = Field(default=ResearchStatus.IDEA)
    target_date: datetime | None = None
    next_action: str | None = Field(default=None, max_length=500)
    source_url: str | None = Field(default=None, max_length=1000)
    notes: str | None = Field(default=None, max_length=5000)
    created_at: datetime = Field(default_factory=utc_now)
    updated_at: datetime = Field(default_factory=utc_now)


class ResearchCreate(SQLModel):
    title: str = Field(min_length=1, max_length=200)
    area: str = Field(min_length=1, max_length=160)
    status: ResearchStatus = ResearchStatus.IDEA
    target_date: datetime | None = None
    next_action: str | None = Field(default=None, max_length=500)
    source_url: str | None = Field(default=None, max_length=1000)
    notes: str | None = Field(default=None, max_length=5000)

    _check_link = field_validator("source_url")(web_link)
    _validate_target = field_validator("target_date")(require_utc)


class ResearchUpdate(SQLModel):
    title: str | None = Field(default=None, min_length=1, max_length=200)
    area: str | None = Field(default=None, min_length=1, max_length=160)
    status: ResearchStatus | None = None
    target_date: datetime | None = None
    next_action: str | None = Field(default=None, max_length=500)
    source_url: str | None = Field(default=None, max_length=1000)
    notes: str | None = Field(default=None, max_length=5000)

    _check_link = field_validator("source_url")(web_link)
    _validate_target = field_validator("target_date")(require_utc)


class ExamPrepStatus(StrEnum):
    PLANNED = "planned"
    ACTIVE = "active"
    PAUSED = "paused"
    COMPLETED = "completed"


class ExamPreparation(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    exam_name: str = Field(max_length=200)
    subject: str = Field(max_length=160)
    status: ExamPrepStatus = Field(default=ExamPrepStatus.PLANNED)
    target_date: datetime | None = None
    next_action: str | None = Field(default=None, max_length=500)
    syllabus_notes: str | None = Field(default=None, max_length=5000)
    created_at: datetime = Field(default_factory=utc_now)
    updated_at: datetime = Field(default_factory=utc_now)


class ExamPreparationCreate(SQLModel):
    exam_name: str = Field(min_length=1, max_length=200)
    subject: str = Field(min_length=1, max_length=160)
    status: ExamPrepStatus = ExamPrepStatus.PLANNED
    target_date: datetime | None = None
    next_action: str | None = Field(default=None, max_length=500)
    syllabus_notes: str | None = Field(default=None, max_length=5000)

    _validate_target = field_validator("target_date")(require_utc)


class ExamPreparationUpdate(SQLModel):
    exam_name: str | None = Field(default=None, min_length=1, max_length=200)
    subject: str | None = Field(default=None, min_length=1, max_length=160)
    status: ExamPrepStatus | None = None
    target_date: datetime | None = None
    next_action: str | None = Field(default=None, max_length=500)
    syllabus_notes: str | None = Field(default=None, max_length=5000)

    _validate_target = field_validator("target_date")(require_utc)


class ExtracurricularStatus(StrEnum):
    PLANNED = "planned"
    ACTIVE = "active"
    PAUSED = "paused"
    COMPLETED = "completed"


class ExtracurricularRecord(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    title: str = Field(max_length=200)
    organization: str = Field(max_length=200)
    category: str = Field(default="club", max_length=100)
    role: str | None = Field(default=None, max_length=160)
    status: ExtracurricularStatus = Field(default=ExtracurricularStatus.PLANNED)
    start_date: datetime | None = None
    end_date: datetime | None = None
    notes: str | None = Field(default=None, max_length=5000)
    source_url: str | None = Field(default=None, max_length=1000)
    created_at: datetime = Field(default_factory=utc_now)
    updated_at: datetime = Field(default_factory=utc_now)


class ExtracurricularCreate(SQLModel):
    title: str = Field(min_length=1, max_length=200)
    organization: str = Field(min_length=1, max_length=200)
    category: str = Field(default="club", min_length=1, max_length=100)
    role: str | None = Field(default=None, max_length=160)
    status: ExtracurricularStatus = ExtracurricularStatus.PLANNED
    start_date: datetime | None = None
    end_date: datetime | None = None
    notes: str | None = Field(default=None, max_length=5000)
    source_url: str | None = Field(default=None, max_length=1000)

    _check_link = field_validator("source_url")(web_link)
    _validate_start = field_validator("start_date")(require_utc)
    _validate_end = field_validator("end_date")(require_utc)


class ExtracurricularUpdate(SQLModel):
    title: str | None = Field(default=None, min_length=1, max_length=200)
    organization: str | None = Field(default=None, min_length=1, max_length=200)
    category: str | None = Field(default=None, min_length=1, max_length=100)
    role: str | None = Field(default=None, max_length=160)
    status: ExtracurricularStatus | None = None
    start_date: datetime | None = None
    end_date: datetime | None = None
    notes: str | None = Field(default=None, max_length=5000)
    source_url: str | None = Field(default=None, max_length=1000)

    _check_link = field_validator("source_url")(web_link)
    _validate_start = field_validator("start_date")(require_utc)
    _validate_end = field_validator("end_date")(require_utc)


class WritingVoiceSample(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    title: str = Field(max_length=200)
    content: str = Field(max_length=20_000)
    created_at: datetime = Field(default_factory=utc_now)


class WritingVoiceSampleCreate(SQLModel):
    title: str = Field(min_length=1, max_length=200)
    content: str = Field(min_length=1, max_length=20_000)


class LinkedInDraftStatus(StrEnum):
    DRAFT = "draft"
    APPROVED = "approved"
    ARCHIVED = "archived"


class LinkedInDraft(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    title: str = Field(max_length=200)
    body: str = Field(max_length=10_000)
    event_context: str | None = Field(default=None, max_length=5_000)
    media_references: str | None = Field(default=None, max_length=2_000)
    status: LinkedInDraftStatus = Field(default=LinkedInDraftStatus.DRAFT)
    created_at: datetime = Field(default_factory=utc_now)
    updated_at: datetime = Field(default_factory=utc_now)


class LinkedInDraftCreate(SQLModel):
    title: str = Field(min_length=1, max_length=200)
    body: str = Field(min_length=1, max_length=10_000)
    event_context: str | None = Field(default=None, max_length=5_000)
    media_references: str | None = Field(default=None, max_length=2_000)


class LinkedInDraftUpdate(SQLModel):
    title: str | None = Field(default=None, min_length=1, max_length=200)
    body: str | None = Field(default=None, min_length=1, max_length=10_000)
    event_context: str | None = Field(default=None, max_length=5_000)
    media_references: str | None = Field(default=None, max_length=2_000)
    status: LinkedInDraftStatus | None = None


class StudySession(SQLModel, table=True):
    """Time actually spent studying, for a course, an exam, or neither."""

    id: int | None = Field(default=None, primary_key=True)
    minutes: int = Field(ge=1, le=1440)
    studied_at: datetime
    course_id: int | None = Field(default=None, foreign_key="academiccourse.id")
    exam_id: int | None = Field(default=None, foreign_key="exampreparation.id")
    note: str | None = Field(default=None, max_length=500)
    created_at: datetime = Field(default_factory=utc_now)
    updated_at: datetime = Field(default_factory=utc_now)


class StudySessionCreate(SQLModel):
    minutes: int = Field(ge=1, le=1440)
    studied_at: datetime
    course_id: int | None = None
    exam_id: int | None = None
    note: str | None = Field(default=None, max_length=500)

    _validate_studied_at = field_validator("studied_at")(require_utc)


class StudySessionUpdate(SQLModel):
    minutes: int | None = Field(default=None, ge=1, le=1440)
    studied_at: datetime | None = None
    course_id: int | None = None
    exam_id: int | None = None
    note: str | None = Field(default=None, max_length=500)

    _validate_studied_at = field_validator("studied_at")(require_utc)
