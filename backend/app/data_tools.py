"""Backup, export and restore from the dashboard."""

import json
import os
import tempfile
from datetime import datetime, timezone
from pathlib import Path

from fastapi import APIRouter, HTTPException, Query, Request
from fastapi.responses import FileResponse, Response
from sqlmodel import Session, SQLModel, func, select
from starlette.background import BackgroundTask
from starlette.concurrency import run_in_threadpool

from . import database
from .models import CalendarEvent
from .persistence import (
    NotALifeosBackup,
    backup_database,
    export_payload,
    replace_live_database,
)
from .records import DELETABLE

router = APIRouter()
MAX_BACKUP_BYTES = 1024 * 1024 * 1024


class SavedCopy(SQLModel):
    name: str
    size_bytes: int
    made_at: datetime


class DataSummary(SQLModel):
    schema_version: int
    size_bytes: int
    records: int
    location: str | None
    copies: list[SavedCopy]


class RestoreResult(SQLModel):
    records: int
    previous_copy: str


def count_records() -> int:
    with Session(database.engine) as session:
        return sum(
            session.exec(select(func.count()).select_from(table)).one()
            for table in {*DELETABLE.values(), CalendarEvent}
        )


def saved_copies() -> list[SavedCopy]:
    folder = database.automatic_backups_dir()
    if folder is None or not folder.is_dir():
        return []
    copies = [
        SavedCopy(
            name=path.name,
            size_bytes=path.stat().st_size,
            made_at=datetime.fromtimestamp(path.stat().st_mtime, timezone.utc),
        )
        for path in folder.glob("*.sqlite3")
    ]
    return sorted(copies, key=lambda copy: copy.made_at, reverse=True)


@router.get("/api/data/summary", response_model=DataSummary)
def data_summary() -> DataSummary:
    path = database.live_database_path()
    return DataSummary(
        schema_version=database.CURRENT_SCHEMA_VERSION,
        size_bytes=path.stat().st_size if path and path.exists() else 0,
        records=count_records(),
        location=str(path) if path else None,
        copies=saved_copies(),
    )


@router.get("/api/data/backup")
def download_backup() -> FileResponse:
    """A complete, integrity-checked copy: every record and every uploaded file."""
    folder = Path(tempfile.mkdtemp(prefix="lifeos-backup-"))
    path = backup_database(folder / "backup.sqlite3")

    def clean_up() -> None:
        path.unlink(missing_ok=True)
        folder.rmdir()

    return FileResponse(
        path,
        media_type="application/vnd.sqlite3",
        filename=f"lifeos-{datetime.now():%Y-%m-%d}.sqlite3",
        background=BackgroundTask(clean_up),
    )


@router.get("/api/data/export")
def download_export() -> Response:
    """Readable JSON of every record. Uploaded files are listed but not included."""
    return Response(
        json.dumps(export_payload(), indent=2, ensure_ascii=False),
        media_type="application/json",
        headers={
            "Content-Disposition": f'attachment; filename="lifeos-{datetime.now():%Y-%m-%d}.json"'
        },
    )


@router.post("/api/data/restore", response_model=RestoreResult)
async def restore_backup(request: Request, replace: bool = Query(default=False)) -> RestoreResult:
    """Replace every record with an uploaded backup, after copying the current ones aside."""
    if not replace:
        raise HTTPException(
            status_code=409,
            detail="Restoring replaces every record. Send replace=true to confirm.",
        )
    handle, name = tempfile.mkstemp(prefix="lifeos-restore-", suffix=".sqlite3")
    upload = Path(name)
    try:
        received = 0
        with os.fdopen(handle, "wb") as target:
            async for chunk in request.stream():
                received += len(chunk)
                if received > MAX_BACKUP_BYTES:
                    raise HTTPException(status_code=413, detail="This backup is larger than 1 GB")
                target.write(chunk)
        try:
            safety_copy = await run_in_threadpool(replace_live_database, upload)
        except NotALifeosBackup as exc:
            raise HTTPException(status_code=422, detail=str(exc)) from exc
    finally:
        upload.unlink(missing_ok=True)
    return RestoreResult(records=await run_in_threadpool(count_records), previous_copy=safety_copy.name)
