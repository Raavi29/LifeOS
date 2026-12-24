"""Things that work across every kind of record: delete, search and the agenda."""

from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, Response
from sqlalchemy import or_
from sqlmodel import Session, SQLModel, select

from .database import get_session
from .models import (
    AcademicAssessment,
    AcademicAttachment,
    AcademicCourse,
    AcademicNote,
    AcademicSemester,
    AgentRun,
    AgentSkill,
    CalendarEvent,
    Deadline,
    ExamPreparation,
    ExtracurricularRecord,
    LinkedInDraft,
    Opportunity,
    Project,
    Reminder,
    ResearchRecord,
    StudyItem,
    StudySession,
    Task,
    WritingVoiceSample,
    require_utc,
)

router = APIRouter()

# Path -> table. Events already had their own DELETE route in main.py.
DELETABLE: dict[str, type[SQLModel]] = {
    "tasks": Task,
    "projects": Project,
    "deadlines": Deadline,
    "reminders": Reminder,
    "academics/semesters": AcademicSemester,
    "academics/courses": AcademicCourse,
    "academics/assessments": AcademicAssessment,
    "academics/study-items": StudyItem,
    "academics/notes": AcademicNote,
    "academics/attachments": AcademicAttachment,
    "study-sessions": StudySession,
    "exam-preparation": ExamPreparation,
    "opportunities": Opportunity,
    "research": ResearchRecord,
    "extracurriculars": ExtracurricularRecord,
    "writing/voice-samples": WritingVoiceSample,
    "writing/linkedin-drafts": LinkedInDraft,
    "agent-skills": AgentSkill,
    "agent-runs": AgentRun,
}


def unlink_everything_pointing_at(session: Session, table: type[SQLModel], record_id: int) -> None:
    """Clear links to a record that is about to go, so nothing points at a missing row.

    A linked record keeps existing without the link. The one exception is a prepared
    request, which means nothing without its skill and is removed with it.
    """
    for other in {*DELETABLE.values(), CalendarEvent}:
        for column in other.__table__.columns:
            if not any(key.column.table is table.__table__ for key in column.foreign_keys):
                continue
            for linked in session.exec(select(other).where(column == record_id)).all():
                if column.nullable:
                    setattr(linked, column.name, None)
                    session.add(linked)
                else:
                    session.delete(linked)


def delete_record(session: Session, table: type[SQLModel], record_id: int) -> None:
    record = session.get(table, record_id)
    if record is None:
        raise HTTPException(status_code=404, detail="That record no longer exists")
    companion: AcademicNote | None = None
    if isinstance(record, AcademicAttachment) and record.note_id is not None:
        companion = session.get(AcademicNote, record.note_id)
    unlink_everything_pointing_at(session, table, record_id)
    session.delete(record)
    session.flush()
    # An uploaded file has a small note that only says the file exists.
    if companion is not None and companion.content.startswith("Binary attachment stored locally:"):
        session.delete(companion)
    session.commit()


def _add_delete_route(path: str, table: type[SQLModel]) -> None:
    def remove(record_id: int, session: Session = Depends(get_session)) -> Response:
        delete_record(session, table, record_id)
        return Response(status_code=204)

    router.add_api_route(
        f"/api/{path}/{{record_id}}",
        remove,
        methods=["DELETE"],
        status_code=204,
        response_class=Response,
        name=f"delete_{table.__name__.lower()}",
    )


for _path, _table in DELETABLE.items():
    _add_delete_route(_path, _table)


# kind, table, column shown as the title, column shown under it, columns searched
SEARCHED = (
    ("task", Task, "title", "tags", ("title", "description", "tags")),
    ("project", Project, "name", "tags", ("name", "description", "tags")),
    ("deadline", Deadline, "title", "source", ("title", "description", "source")),
    ("event", CalendarEvent, "title", "location", ("title", "location")),
    ("course", AcademicCourse, "name", "code", ("name", "code", "semester")),
    ("assessment", AcademicAssessment, "title", "description", ("title", "description")),
    ("topic", StudyItem, "title", None, ("title",)),
    ("note", AcademicNote, "title", "subject", ("title", "content", "subject", "topic")),
    ("exam", ExamPreparation, "exam_name", "subject", ("exam_name", "subject", "next_action", "syllabus_notes")),
    ("opportunity", Opportunity, "title", "organization", ("title", "organization", "fit_notes")),
    ("research", ResearchRecord, "title", "area", ("title", "area", "next_action", "notes")),
    ("activity", ExtracurricularRecord, "title", "organization", ("title", "organization", "role", "notes")),
    ("draft", LinkedInDraft, "title", "event_context", ("title", "body", "event_context")),
    ("skill", AgentSkill, "name", "description", ("name", "description")),
)


class SearchHit(SQLModel):
    kind: str
    id: int
    title: str
    detail: str | None = None


@router.get("/api/search", response_model=list[SearchHit])
def search(
    q: str = Query(min_length=2, max_length=100),
    session: Session = Depends(get_session),
) -> list[SearchHit]:
    """Every word must appear somewhere in the record. Titles that match come first."""
    words = q.lower().split()
    hits: list[tuple[bool, SearchHit]] = []
    for kind, table, title, detail, columns in SEARCHED:
        statement = select(table)
        for word in words:
            statement = statement.where(
                or_(*(getattr(table, column).icontains(word, autoescape=True) for column in columns))
            )
        for record in session.exec(statement.order_by(table.created_at.desc()).limit(8)).all():
            name = getattr(record, title)
            under = getattr(record, detail) if detail else None
            in_title = all(word in name.lower() for word in words)
            hits.append(
                (
                    not in_title,
                    SearchHit(kind=kind, id=record.id, title=name, detail=(under or "")[:120] or None),
                )
            )
    hits.sort(key=lambda hit: hit[0])
    return [hit for _, hit in hits[:30]]


class AgendaEntry(SQLModel):
    kind: str
    id: int
    title: str
    at: datetime
    until: datetime | None = None
    done: bool = False
    detail: str | None = None


# kind, table, title column, date column, statuses that count as finished, detail column
DATED = (
    ("task", Task, "title", "due_at", {"done"}, "tags"),
    ("deadline", Deadline, "title", "due_at", {"completed"}, "source"),
    ("assessment", AcademicAssessment, "title", "due_at", {"completed"}, "assessment_type"),
    ("exam", ExamPreparation, "exam_name", "target_date", {"completed"}, "subject"),
    ("opportunity", Opportunity, "title", "deadline_at", {"applied", "rejected", "closed"}, "organization"),
    ("follow_up", Opportunity, "title", "follow_up_at", {"rejected", "closed"}, "organization"),
    ("research", ResearchRecord, "title", "target_date", {"completed"}, "next_action"),
    ("project", Project, "name", "target_date", {"completed"}, None),
    ("reminder", Reminder, "title", "remind_at", {"dismissed"}, None),
)


def as_utc(value: datetime) -> datetime:
    return value.replace(tzinfo=timezone.utc) if value.tzinfo is None else value


@router.get("/api/agenda", response_model=list[AgendaEntry])
def agenda(
    start: datetime,
    end: datetime,
    session: Session = Depends(get_session),
) -> list[AgendaEntry]:
    """Everything with a date in [start, end), in time order, whatever kind it is."""
    try:
        start, end = require_utc(start), require_utc(end)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    if end <= start:
        raise HTTPException(status_code=422, detail="end must be after start")
    if (end - start).days > 400:
        raise HTTPException(status_code=422, detail="Ask for at most 400 days at a time")

    entries: list[AgendaEntry] = []
    events = select(CalendarEvent).where(CalendarEvent.start_at < end, CalendarEvent.end_at > start)
    for event in session.exec(events).all():
        entries.append(
            AgendaEntry(
                kind="event",
                id=event.id,
                title=event.title,
                at=as_utc(event.start_at),
                until=as_utc(event.end_at),
                detail=event.location,
            )
        )
    for kind, table, title, date_column, finished, detail in DATED:
        column = getattr(table, date_column)
        statement = select(table).where(column >= start, column < end)
        if table is Task:
            statement = statement.where(Task.archived.is_(False))
        for record in session.exec(statement).all():
            entries.append(
                AgendaEntry(
                    kind=kind,
                    id=record.id,
                    title=getattr(record, title),
                    at=as_utc(getattr(record, date_column)),
                    done=str(record.status) in finished,
                    detail=(getattr(record, detail) if detail else None) or None,
                )
            )
    entries.sort(key=lambda entry: (entry.at, entry.title.lower()))
    return entries
