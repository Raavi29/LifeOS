import json
import os
import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from tempfile import NamedTemporaryFile
from typing import Any

from sqlmodel import Session, select

from . import database
from .database import DATABASE_PATH
from .models import AcademicAssessment, AcademicAttachment, AcademicCourse, AcademicNote, AcademicSemester, AgentRun, AgentSkill, CalendarEvent, Deadline, ExamPreparation, ExtracurricularRecord, LinkedInDraft, Opportunity, Project, ResearchRecord, Reminder, StudyItem, StudySession, Task, WritingVoiceSample


def _check_integrity(path: Path) -> None:
    connection = sqlite3.connect(path)
    try:
        result = connection.execute("PRAGMA integrity_check").fetchone()
    finally:
        connection.close()
    if result != ("ok",):
        raise ValueError(f"SQLite integrity check failed for {path}")


def backup_database(destination: Path) -> Path:
    """Create an integrity-checked SQLite backup without changing the live database."""
    destination = destination.resolve()
    destination.parent.mkdir(parents=True, exist_ok=True)
    source = Path(database.engine.url.database or DATABASE_PATH).resolve()
    if not source.exists():
        database.init_db()
    if destination.exists():
        raise FileExistsError(f"Backup already exists: {destination}")

    source_connection = sqlite3.connect(source)
    target_connection = sqlite3.connect(destination)
    try:
        source_connection.backup(target_connection)
    finally:
        target_connection.close()
        source_connection.close()
    _check_integrity(destination)
    return destination


def export_payload() -> dict[str, Any]:
    """Every supported record as plain JSON values. File contents are not included."""
    with Session(database.engine) as session:
        payload: dict[str, Any] = {
            "format": "lifeos-json",
            "version": 1,
            "schema_version": database.CURRENT_SCHEMA_VERSION,
            "exported_at": datetime.now(timezone.utc).isoformat(),
            "tasks": [task.model_dump(mode="json") for task in session.exec(select(Task)).all()],
            "deadlines": [
                deadline.model_dump(mode="json")
                for deadline in session.exec(select(Deadline)).all()
            ],
            "projects": [
                project.model_dump(mode="json") for project in session.exec(select(Project)).all()
            ],
            "events": [
                event.model_dump(mode="json")
                for event in session.exec(select(CalendarEvent)).all()
            ],
            "reminders": [
                reminder.model_dump(mode="json")
                for reminder in session.exec(select(Reminder)).all()
            ],
            "courses": [
                course.model_dump(mode="json")
                for course in session.exec(select(AcademicCourse)).all()
            ],
            "study_items": [
                item.model_dump(mode="json")
                for item in session.exec(select(StudyItem)).all()
            ],
            "notes": [
                note.model_dump(mode="json")
                for note in session.exec(select(AcademicNote)).all()
            ],
            "semesters": [
                semester.model_dump(mode="json")
                for semester in session.exec(select(AcademicSemester)).all()
            ],
            "assessments": [
                assessment.model_dump(mode="json")
                for assessment in session.exec(select(AcademicAssessment)).all()
            ],
            "attachments": [
                {
                    "id": attachment.id,
                    "filename": attachment.filename,
                    "media_type": attachment.media_type,
                    "size_bytes": attachment.size_bytes,
                    "note_id": attachment.note_id,
                    "semester": attachment.semester,
                    "course_id": attachment.course_id,
                    "subject": attachment.subject,
                    "topic": attachment.topic,
                    "created_at": attachment.created_at.isoformat(),
                }
                for attachment in session.exec(select(AcademicAttachment)).all()
            ],
            "agent_skills": [
                {
                    "id": skill.id,
                    "name": skill.name,
                    "description": skill.description,
                    "version": skill.version,
                    "scope": skill.scope,
                    "active": skill.active,
                    "requires_review": skill.requires_review,
                    "created_at": skill.created_at.isoformat(),
                    "updated_at": skill.updated_at.isoformat(),
                }
                for skill in session.exec(select(AgentSkill)).all()
            ],
            "agent_runs": [
                {
                    "id": run.id,
                    "skill_id": run.skill_id,
                    "input_text": run.input_text,
                    "status": run.status,
                    "created_at": run.created_at.isoformat(),
                }
                for run in session.exec(select(AgentRun)).all()
            ],
            "opportunities": [
                opportunity.model_dump(mode="json")
                for opportunity in session.exec(select(Opportunity)).all()
            ],
            "research": [
                research.model_dump(mode="json")
                for research in session.exec(select(ResearchRecord)).all()
            ],
            "exam_preparation": [
                exam.model_dump(mode="json")
                for exam in session.exec(select(ExamPreparation)).all()
            ],
            "extracurriculars": [
                activity.model_dump(mode="json")
                for activity in session.exec(select(ExtracurricularRecord)).all()
            ],
            "voice_samples": [
                sample.model_dump(mode="json")
                for sample in session.exec(select(WritingVoiceSample)).all()
            ],
            "linkedin_drafts": [
                draft.model_dump(mode="json")
                for draft in session.exec(select(LinkedInDraft)).all()
            ],
            "study_sessions": [
                entry.model_dump(mode="json")
                for entry in session.exec(select(StudySession)).all()
            ],
        }
    return payload


def export_json(destination: Path) -> Path:
    """Export supported user records in a portable, human-readable JSON format."""
    destination = destination.resolve()
    destination.parent.mkdir(parents=True, exist_ok=True)
    if destination.exists():
        raise FileExistsError(f"Export already exists: {destination}")
    destination.write_text(json.dumps(export_payload(), indent=2), encoding="utf-8")
    return destination


class NotALifeosBackup(ValueError):
    """The file is not a LIFEOS database this version can read."""


def check_backup_file(path: Path) -> int:
    """Return the schema version of a LIFEOS backup, or explain why it can't be used."""
    with path.open("rb") as handle:
        if handle.read(16) != b"SQLite format 3\x00":
            raise NotALifeosBackup("This file is not a LIFEOS backup (.sqlite3).")
    connection = sqlite3.connect(f"{path.as_uri()}?mode=ro", uri=True)
    try:
        if connection.execute("PRAGMA integrity_check").fetchone() != ("ok",):
            raise NotALifeosBackup("This backup is damaged, so it was not used.")
        tables = {
            row[0]
            for row in connection.execute("SELECT name FROM sqlite_master WHERE type = 'table'")
        }
        if not {"schema_version", "task", "deadline"} <= tables:
            raise NotALifeosBackup("This is a database, but not one made by LIFEOS.")
        row = connection.execute("SELECT version FROM schema_version WHERE id = 1").fetchone()
    except sqlite3.DatabaseError as exc:
        raise NotALifeosBackup("This backup is damaged, so it was not used.") from exc
    finally:
        connection.close()
    if row is None or not isinstance(row[0], int):
        raise NotALifeosBackup("This backup has no version number, so it was not used.")
    if row[0] > database.CURRENT_SCHEMA_VERSION:
        raise NotALifeosBackup("This backup was made by a newer version of LIFEOS. Update first.")
    return row[0]


def _copy_over_live(source: Path, live: Path) -> None:
    # SQLite's backup runs inside one transaction: the live file has either all of the
    # old records or all of the new ones, never a mix.
    source_connection = sqlite3.connect(source)
    live_connection = sqlite3.connect(live, timeout=15)
    try:
        source_connection.backup(live_connection)
    finally:
        live_connection.close()
        source_connection.close()


def replace_live_database(source: Path) -> Path:
    """Replace the live records with a checked backup, keeping a copy of the old ones."""
    check_backup_file(source)
    live = database.live_database_path()
    if live is None:
        raise ValueError("There is no database file to replace.")
    safety_copy = database.copy_before("restore")
    if safety_copy is None:
        raise ValueError("The current records could not be copied, so nothing was replaced.")
    _check_integrity(safety_copy)
    try:
        _copy_over_live(source, live)
        database.init_db()
    except Exception:
        _copy_over_live(safety_copy, live)
        raise
    return safety_copy


def restore_database(source: Path, destination: Path = DATABASE_PATH) -> Path:
    """Atomically restore a validated SQLite backup with explicit overwrite protection."""
    source = source.resolve()
    destination = destination.resolve()
    if not source.exists():
        raise FileNotFoundError(f"Restore source does not exist: {source}")
    if source == destination:
        raise ValueError("Restore source and destination must be different")
    if destination.exists():
        raise FileExistsError(
            f"Restore destination already exists; move it first to confirm overwrite: {destination}"
        )

    _check_integrity(source)
    destination.parent.mkdir(parents=True, exist_ok=True)
    temporary_path: str | None = None
    try:
        with NamedTemporaryFile(
            mode="wb",
            suffix=".sqlite3",
            prefix=f"{destination.stem}-restore-",
            dir=destination.parent,
            delete=False,
        ) as temporary:
            temporary_path = temporary.name
        source_connection = sqlite3.connect(source)
        target_connection = sqlite3.connect(temporary_path)
        try:
            source_connection.backup(target_connection)
        finally:
            target_connection.close()
            source_connection.close()
        _check_integrity(Path(temporary_path))
        os.replace(temporary_path, destination)
        temporary_path = None
    finally:
        if temporary_path is not None:
            Path(temporary_path).unlink(missing_ok=True)
    return destination
