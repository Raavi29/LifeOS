"""Study sessions: how long was actually spent on a course or an exam."""

from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import Session, select

from .database import get_session
from .models import (
    AcademicCourse,
    ExamPreparation,
    StudySession,
    StudySessionCreate,
    StudySessionUpdate,
    utc_now,
)

router = APIRouter()


def check_links(session: Session, course_id: int | None, exam_id: int | None) -> None:
    if course_id is not None and session.get(AcademicCourse, course_id) is None:
        raise HTTPException(status_code=400, detail="Linked course not found")
    if exam_id is not None and session.get(ExamPreparation, exam_id) is None:
        raise HTTPException(status_code=400, detail="Linked exam not found")


@router.post("/api/study-sessions", response_model=StudySession, status_code=201)
def create_study_session(
    payload: StudySessionCreate,
    session: Session = Depends(get_session),
) -> StudySession:
    check_links(session, payload.course_id, payload.exam_id)
    entry = StudySession.model_validate(payload)
    session.add(entry)
    session.commit()
    session.refresh(entry)
    return entry


@router.get("/api/study-sessions", response_model=list[StudySession])
def list_study_sessions(session: Session = Depends(get_session)) -> list[StudySession]:
    return list(session.exec(select(StudySession).order_by(StudySession.studied_at.desc())).all())


@router.patch("/api/study-sessions/{session_id}", response_model=StudySession)
def update_study_session(
    session_id: int,
    payload: StudySessionUpdate,
    session: Session = Depends(get_session),
) -> StudySession:
    entry = session.get(StudySession, session_id)
    if entry is None:
        raise HTTPException(status_code=404, detail="Study session not found")
    changes = payload.model_dump(exclude_unset=True)
    check_links(session, changes.get("course_id"), changes.get("exam_id"))
    for key, value in changes.items():
        setattr(entry, key, value)
    entry.updated_at = utc_now()
    session.add(entry)
    session.commit()
    session.refresh(entry)
    return entry
