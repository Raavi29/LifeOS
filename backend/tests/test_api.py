from datetime import datetime, timedelta, timezone

import pytest
from fastapi.testclient import TestClient
from sqlmodel import SQLModel, create_engine

from backend.app import database
from backend.app.main import app
from backend.app.persistence import backup_database, export_json, restore_database
import base64


@pytest.fixture
def client(tmp_path, monkeypatch):
    test_engine = create_engine(
        f"sqlite:///{tmp_path / 'test.db'}",
        connect_args={"check_same_thread": False},
    )
    SQLModel.metadata.create_all(test_engine)
    monkeypatch.setattr(database, "engine", test_engine)
    with TestClient(app) as test_client:
        yield test_client


def test_health(client):
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_task_crud_and_persistence(client):
    created = client.post("/api/tasks", json={"title": "Plan the week", "priority": 1})
    assert created.status_code == 201
    task = created.json()
    task_id = task["id"]

    assert client.get("/api/tasks").json()[0]["title"] == "Plan the week"
    assert client.get(f"/api/tasks/{task_id}").status_code == 200

    updated = client.patch(
        f"/api/tasks/{task_id}",
        json={"title": "Plan the week", "status": "done"},
    )
    assert updated.status_code == 200
    assert updated.json()["status"] == "done"
    assert client.get("/api/tasks?status=done").json()[0]["id"] == task_id


def test_task_metadata_can_be_updated(client):
    task = client.post(
        "/api/tasks",
        json={"title": "Prepare notes", "priority": 3, "due_at": "2026-10-15T09:00:00Z"},
    ).json()
    updated = client.patch(
        f"/api/tasks/{task['id']}",
        json={"priority": 1, "due_at": "2026-10-16T09:30:00Z"},
    )
    assert updated.status_code == 200
    assert updated.json()["priority"] == 1
    assert updated.json()["due_at"].startswith("2026-10-16T09:30:00")


def test_task_search_and_archive_are_non_destructive(client):
    task = client.post("/api/tasks", json={"title": "Archive this task"}).json()
    assert client.get("/api/tasks?search=Archive").json()[0]["id"] == task["id"]
    archived = client.post(f"/api/tasks/{task['id']}/archive")
    assert archived.status_code == 200
    assert client.get("/api/tasks?search=Archive").json() == []
    assert client.get("/api/tasks?include_archived=true").json()[0]["archived"] is True


def test_recurring_task_generation_is_duplicate_safe(client):
    source = client.post(
        "/api/tasks",
        json={
            "title": "Daily review",
            "due_at": "2026-10-13T18:00:00Z",
            "recurrence_rule": "daily",
        },
    ).json()
    first = client.post(f"/api/tasks/{source['id']}/generate-next")
    second = client.post(f"/api/tasks/{source['id']}/generate-next")
    assert first.status_code == 201
    assert second.status_code == 201
    assert first.json()["id"] == second.json()["id"]
    assert first.json()["due_at"].startswith("2026-10-14T18:00:00")


def test_deadline_creation_listing_and_task_link(client):
    task = client.post("/api/tasks", json={"title": "Submit application"}).json()
    due_at = (datetime.now(timezone.utc) + timedelta(days=2)).isoformat()
    response = client.post(
        "/api/deadlines",
        json={
            "title": "Application deadline",
            "due_at": due_at,
            "source": "Career",
            "task_id": task["id"],
        },
    )
    assert response.status_code == 201
    assert response.json()["task_id"] == task["id"]
    assert client.get("/api/deadlines").json()[0]["title"] == "Application deadline"


def test_deadline_status_can_be_completed_and_reopened(client):
    deadline = client.post(
        "/api/deadlines",
        json={
            "title": "Complete this deadline",
            "due_at": "2026-10-14T12:00:00Z",
            "source": "Test",
        },
    ).json()
    completed = client.patch(
        f"/api/deadlines/{deadline['id']}",
        json={"status": "completed"},
    )
    assert completed.status_code == 200
    assert completed.json()["status"] == "completed"
    reopened = client.patch(
        f"/api/deadlines/{deadline['id']}",
        json={"status": "open"},
    )
    assert reopened.status_code == 200
    assert reopened.json()["status"] == "open"


def test_validation_and_missing_resources(client):
    assert client.post("/api/tasks", json={"title": ""}).status_code == 422
    assert client.post(
        "/api/deadlines",
        json={"title": "No timezone", "due_at": "2026-10-13T12:00:00", "source": "Test"},
    ).status_code == 422
    assert client.get("/api/tasks/999").status_code == 404
    assert client.post(
        "/api/deadlines",
        json={
            "title": "Broken link",
            "due_at": datetime.now(timezone.utc).isoformat(),
            "source": "Test",
            "task_id": 999,
        },
    ).status_code == 400


def test_data_survives_a_new_client_session(client):
    response = client.post("/api/tasks", json={"title": "Persist me"})
    assert response.status_code == 201

    new_client = TestClient(app)
    with new_client:
        assert [task["title"] for task in new_client.get("/api/tasks").json()] == ["Persist me"]


def test_backup_export_and_restore_are_safe(tmp_path, client, monkeypatch):
    client.post("/api/tasks", json={"title": "Keep this record"})
    backup_path = tmp_path / "backup.sqlite3"
    export_path = tmp_path / "export.json"

    monkeypatch.setattr(database, "engine", database.engine)
    assert backup_database(backup_path) == backup_path
    assert backup_path.exists()
    assert export_json(export_path) == export_path
    assert '"Keep this record"' in export_path.read_text(encoding="utf-8")

    restored_path = tmp_path / "restored.sqlite3"
    assert restore_database(backup_path, restored_path) == restored_path
    assert restored_path.exists()
    with pytest.raises(FileExistsError):
        restore_database(backup_path, restored_path)


def test_schema_version_is_initialized(client):
    assert client.get("/api/health").status_code == 200
    with database.engine.connect() as connection:
        version = connection.execute(
            database.text("SELECT version FROM schema_version WHERE id = 1")
        ).scalar_one()
    assert version == database.CURRENT_SCHEMA_VERSION


def test_schema_migration_is_idempotent_when_organization_columns_exist(tmp_path, monkeypatch):
    test_engine = create_engine(
        f"sqlite:///{tmp_path / 'migration.db'}",
        connect_args={"check_same_thread": False},
    )
    SQLModel.metadata.create_all(test_engine)
    monkeypatch.setattr(database, "engine", test_engine)
    with test_engine.begin() as connection:
        connection.execute(
            database.text(
                """
                CREATE TABLE schema_version (
                    id INTEGER PRIMARY KEY CHECK (id = 1),
                    version INTEGER NOT NULL,
                    updated_at TEXT NOT NULL
                )
                """
            )
        )
        connection.execute(
            database.text(
                """
                INSERT INTO schema_version (id, version, updated_at)
                VALUES (1, 10, CURRENT_TIMESTAMP)
                """
            )
        )

    database.init_db()

    with test_engine.connect() as connection:
        version = connection.execute(
            database.text("SELECT version FROM schema_version WHERE id = 1")
        ).scalar_one()
    assert version == database.CURRENT_SCHEMA_VERSION


def test_projects_and_calendar_events_share_core_links(client):
    project = client.post(
        "/api/projects",
        json={"name": "University research", "description": "Core project"},
    )
    assert project.status_code == 201
    project_id = project.json()["id"]
    task = client.post("/api/tasks", json={"title": "Read paper"}).json()
    event = client.post(
        "/api/events",
        json={
            "title": "Research block",
            "start_at": "2026-10-14T10:00:00Z",
            "end_at": "2026-10-14T11:30:00Z",
            "event_type": "work",
            "task_id": task["id"],
            "project_id": project_id,
        },
    )
    assert event.status_code == 201
    assert event.json()["project_id"] == project_id
    assert event.json()["task_id"] == task["id"]
    assert client.get("/api/projects?status=active").json()[0]["name"] == "University research"
    assert client.get("/api/events").json()[0]["title"] == "Research block"


def test_project_target_date_can_be_created_and_updated(client):
    project = client.post(
        "/api/projects",
        json={"name": "Semester project", "target_date": "2026-12-01T17:00:00Z"},
    )
    assert project.status_code == 201
    updated = client.patch(
        f"/api/projects/{project.json()['id']}",
        json={"description": "Final submission"},
    )
    assert updated.status_code == 200
    assert updated.json()["description"] == "Final submission"
    assert updated.json()["target_date"].startswith("2026-12-01T17:00:00")


def test_calendar_event_rejects_invalid_time_range(client):
    response = client.post(
        "/api/events",
        json={
            "title": "Invalid block",
            "start_at": "2026-10-14T11:00:00Z",
            "end_at": "2026-10-14T10:00:00Z",
        },
    )
    assert response.status_code == 422


def test_calendar_event_rejects_overlapping_events(client):
    event = client.post(
        "/api/events",
        json={
            "title": "First block",
            "start_at": "2026-10-14T10:00:00Z",
            "end_at": "2026-10-14T11:00:00Z",
        },
    )
    assert event.status_code == 201
    overlap = client.post(
        "/api/events",
        json={
            "title": "Overlapping block",
            "start_at": "2026-10-14T10:30:00Z",
            "end_at": "2026-10-14T11:30:00Z",
        },
    )
    assert overlap.status_code == 409


def test_calendar_event_can_be_updated_and_deleted(client):
    event = client.post(
        "/api/events",
        json={
            "title": "Editable block",
            "start_at": "2026-10-15T10:00:00Z",
            "end_at": "2026-10-15T11:00:00Z",
        },
    ).json()
    updated = client.patch(
        f"/api/events/{event['id']}",
        json={"title": "Updated block", "end_at": "2026-10-15T12:00:00Z"},
    )
    assert updated.status_code == 200
    assert updated.json()["title"] == "Updated block"
    deleted = client.delete(f"/api/events/{event['id']}")
    assert deleted.status_code == 204
    assert client.get("/api/events").json() == []


def test_in_app_reminders_are_linked_and_dismissible(client):
    task = client.post("/api/tasks", json={"title": "Review notes"}).json()
    reminder = client.post(
        "/api/reminders",
        json={
            "title": "Review reminder",
            "remind_at": "2026-10-14T08:00:00Z",
            "task_id": task["id"],
        },
    )
    assert reminder.status_code == 201
    assert reminder.json()["delivery"] == "in_app"
    assert client.get("/api/reminders?status=pending").json()[0]["id"] == reminder.json()["id"]
    dismissed = client.post(f"/api/reminders/{reminder.json()['id']}/dismiss")
    assert dismissed.status_code == 200
    assert dismissed.json()["status"] == "dismissed"


def test_academic_course_and_study_item_use_shared_tasks(client):
    course = client.post(
        "/api/academics/courses",
        json={"name": "Operating Systems", "code": "CS301", "semester": "Year 2"},
    )
    assert course.status_code == 201
    task = client.post("/api/tasks", json={"title": "Revise processes"}).json()
    item = client.post(
        "/api/academics/study-items",
        json={
            "title": "Process scheduling",
            "item_type": "topic",
            "course_id": course.json()["id"],
            "task_id": task["id"],
        },
    )
    assert item.status_code == 201
    assert client.get("/api/academics/courses").json()[0]["name"] == "Operating Systems"
    assert client.get("/api/academics/study-items?course_id=" + str(course.json()["id"])).json()[0]["task_id"] == task["id"]


def test_academic_course_and_study_item_status_updates(client):
    course = client.post("/api/academics/courses", json={"name": "Databases"}).json()
    item = client.post(
        "/api/academics/study-items",
        json={"title": "Indexes", "course_id": course["id"]},
    ).json()
    updated_item = client.patch(
        f"/api/academics/study-items/{item['id']}",
        json={"status": "completed"},
    )
    assert updated_item.status_code == 200
    assert updated_item.json()["status"] == "completed"
    updated_course = client.patch(
        f"/api/academics/courses/{course['id']}",
        json={"status": "completed"},
    )
    assert updated_course.status_code == 200
    assert updated_course.json()["status"] == "completed"


def test_academic_notes_are_persistent_and_filterable(client):
    course = client.post(
        "/api/academics/courses",
        json={"name": "Algorithms", "semester": "Semester 1"},
    ).json()
    note = client.post(
        "/api/academics/notes",
        json={
            "title": "Graph algorithms",
            "filename": "graphs.md",
            "content": "# Graphs\n\nReview BFS and DFS.",
            "semester": "Semester 1",
            "course_id": course["id"],
        },
    )
    assert note.status_code == 201
    assert client.get("/api/academics/notes?semester=Semester%201").json()[0]["title"] == "Graph algorithms"
    assert client.get(f"/api/academics/notes?course_id={course['id']}").json()[0]["content"].startswith("# Graphs")


def test_academic_semesters_can_be_created_and_are_unique(client):
    semester = client.post("/api/academics/semesters", json={"name": "2026-27 Semester 1"})
    assert semester.status_code == 201
    duplicate = client.post("/api/academics/semesters", json={"name": "2026-27 Semester 1"})
    assert duplicate.status_code == 409
    assert client.get("/api/academics/semesters").json()[0]["name"] == "2026-27 Semester 1"


def test_academic_assessments_support_course_links_filters_and_updates(client):
    course = client.post("/api/academics/courses", json={"name": "Algorithms"}).json()
    task = client.post("/api/tasks", json={"title": "Prepare algorithms submission"}).json()
    assessment = client.post(
        "/api/academics/assessments",
        json={
            "title": "Graph algorithms assignment",
            "assessment_type": "assignment",
            "due_at": "2026-10-20T10:00:00Z",
            "course_id": course["id"],
            "task_id": task["id"],
        },
    )
    assert assessment.status_code == 201
    assert assessment.json()["course_id"] == course["id"]
    assert client.get(f"/api/academics/assessments?course_id={course['id']}").json()[0]["title"] == "Graph algorithms assignment"
    updated = client.patch(
        f"/api/academics/assessments/{assessment.json()['id']}",
        json={"status": "completed"},
    )
    assert updated.status_code == 200
    assert updated.json()["status"] == "completed"


def test_binary_note_attachments_support_any_file_type_and_download(client):
    payload = {
        "filename": "lecture-slides.pptx",
        "media_type": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
        "content_base64": base64.b64encode(b"not-a-real-pptx-but-preserved-bytes").decode(),
        "title": "Lecture slides",
        "semester": "2026-27 Semester 1",
        "subject": "Algorithms",
        "topic": "Graph traversal",
    }
    created = client.post("/api/academics/attachments", json=payload)
    assert created.status_code == 201
    attachment = created.json()
    assert attachment["size_bytes"] == len(b"not-a-real-pptx-but-preserved-bytes")
    assert attachment["subject"] == "Algorithms"
    assert attachment["topic"] == "Graph traversal"
    downloaded = client.get(f"/api/academics/attachments/{attachment['id']}")
    assert downloaded.status_code == 200
    assert downloaded.content == b"not-a-real-pptx-but-preserved-bytes"
    assert client.get("/api/academics/attachments").json()[0]["filename"] == "lecture-slides.pptx"


def test_notes_support_course_subject_and_topic_filters(client):
    course = client.post("/api/academics/courses", json={"name": "Operating Systems"}).json()
    created = client.post(
        "/api/academics/notes",
        json={
            "title": "Processes",
            "filename": "processes.md",
            "content": "# Processes",
            "course_id": course["id"],
            "subject": "Operating Systems",
            "topic": "Processes",
        },
    )
    assert created.status_code == 201
    assert client.get(f"/api/academics/notes?course_id={course['id']}&subject=Operating%20Systems&topic=Processes").json()[0]["id"] == created.json()["id"]


def test_agent_skills_are_stored_inactive_and_can_be_activated(client):
    created = client.post(
        "/api/agent-skills",
        json={
            "name": "Assignment helper",
            "description": "Helps structure assignment work.",
            "instructions": "Ask for the rubric, explain concepts, and require review.",
            "scope": "academics",
        },
    )
    assert created.status_code == 201
    skill = created.json()
    assert skill["active"] is False
    assert skill["requires_review"] is True
    duplicate = client.post(
        "/api/agent-skills",
        json={
            "name": "Assignment helper",
            "description": "Duplicate",
            "instructions": "Do not execute.",
        },
    )
    assert duplicate.status_code == 409
    activated = client.patch(f"/api/agent-skills/{skill['id']}", json={"active": True})
    assert activated.status_code == 200
    assert activated.json()["active"] is True


def test_agent_run_requires_activation_and_returns_review_prompt_package(client):
    skill = client.post(
        "/api/agent-skills",
        json={
            "name": "Teaching assistant",
            "description": "Explains course topics.",
            "instructions": "Use clear examples and cite supplied notes.",
            "scope": "academics",
        },
    ).json()
    blocked = client.post("/api/agent-runs", json={"skill_id": skill["id"], "input_text": "Explain recursion."})
    assert blocked.status_code == 409
    client.patch(f"/api/agent-skills/{skill['id']}", json={"active": True})
    created = client.post("/api/agent-runs", json={"skill_id": skill["id"], "input_text": "Explain recursion."})
    assert created.status_code == 201
    assert created.json()["status"] == "review_required"
    assert "Explain recursion." in created.json()["prompt_package"]
    assert client.get("/api/agent-runs").json()[0]["id"] == created.json()["id"]


def test_opportunities_support_intake_filters_and_application_status(client):
    created = client.post(
        "/api/opportunities",
        json={
            "title": "Software Engineering Internship",
            "organization": "Example Labs",
            "opportunity_type": "internship",
            "deadline_at": "2026-11-01T12:00:00Z",
            "fit_notes": "Strong Python match; improve systems project evidence.",
        },
    )
    assert created.status_code == 201
    opportunity = created.json()
    assert client.get("/api/opportunities?status=saved").json()[0]["id"] == opportunity["id"]
    updated = client.patch(f"/api/opportunities/{opportunity['id']}", json={"status": "applied"})
    assert updated.status_code == 200
    assert updated.json()["status"] == "applied"


def test_research_records_support_status_and_next_action(client):
    created = client.post(
        "/api/research",
        json={
            "title": "Low-cost speech transcription",
            "area": "Bilingual education",
            "target_date": "2026-12-01T12:00:00Z",
            "next_action": "Review three baseline papers",
        },
    )
    assert created.status_code == 201
    record = created.json()
    assert client.get("/api/research?status=idea").json()[0]["id"] == record["id"]
    updated = client.patch(f"/api/research/{record['id']}", json={"status": "active"})
    assert updated.status_code == 200


def test_extracurricular_records_support_status_and_date_validation(client):
    created = client.post(
        "/api/extracurriculars",
        json={
            "title": "Robotics Club",
            "organization": "University Makers Society",
            "category": "club",
            "role": "Coordinator",
            "start_date": "2026-10-13T09:00:00Z",
        },
    )
    assert created.status_code == 201
    activity = created.json()
    assert client.get("/api/extracurriculars?category=club").json()[0]["id"] == activity["id"]
    updated = client.patch(
        f"/api/extracurriculars/{activity['id']}",
        json={"status": "active"},
    )
    assert updated.status_code == 200
    assert updated.json()["status"] == "active"

    invalid = client.post(
        "/api/extracurriculars",
        json={
            "title": "Invalid dates",
            "organization": "Test",
            "start_date": "2026-10-14T09:00:00Z",
            "end_date": "2026-10-13T09:00:00Z",
        },
    )
    assert invalid.status_code == 422


def test_writing_samples_and_linkedin_drafts_require_review(client):
    sample = client.post(
        "/api/writing/voice-samples",
        json={"title": "Short announcement", "content": "I enjoy sharing practical lessons."},
    )
    assert sample.status_code == 201
    assert client.get("/api/writing/voice-samples").json()[0]["title"] == "Short announcement"

    draft = client.post(
        "/api/writing/linkedin-drafts",
        json={
            "title": "Hackathon reflection",
            "body": "A short reflection for review.",
            "event_context": "Campus hackathon",
            "media_references": "hackathon.jpg",
        },
    )
    assert draft.status_code == 201
    assert draft.json()["status"] == "draft"
    updated = client.patch(
        f"/api/writing/linkedin-drafts/{draft.json()['id']}",
        json={"status": "approved"},
    )
    assert updated.status_code == 200
    assert updated.json()["status"] == "approved"


def test_exam_preparation_supports_subject_and_status(client):
    created = client.post(
        "/api/exam-preparation",
        json={
            "exam_name": "GATE",
            "subject": "Data Structures",
            "target_date": "2027-02-01T09:00:00Z",
            "next_action": "Complete graph practice set",
        },
    )
    assert created.status_code == 201
    exam = created.json()
    assert client.get("/api/exam-preparation?status=planned").json()[0]["subject"] == "Data Structures"
    updated = client.patch(f"/api/exam-preparation/{exam['id']}", json={"status": "active"})
    assert updated.status_code == 200
    assert updated.json()["status"] == "active"


def test_schema_migration_creates_no_orphan_tables(tmp_path, monkeypatch):
    test_engine = create_engine(
        f"sqlite:///{tmp_path / 'upgrade.db'}",
        connect_args={"check_same_thread": False},
    )
    SQLModel.metadata.create_all(test_engine)
    monkeypatch.setattr(database, "engine", test_engine)
    with test_engine.begin() as connection:
        connection.execute(
            database.text(
                """
                CREATE TABLE schema_version (
                    id INTEGER PRIMARY KEY CHECK (id = 1),
                    version INTEGER NOT NULL,
                    updated_at TEXT NOT NULL
                )
                """
            )
        )
        connection.execute(
            database.text(
                "INSERT INTO schema_version (id, version, updated_at) "
                "VALUES (1, 16, CURRENT_TIMESTAMP)"
            )
        )

    database.init_db()

    with test_engine.connect() as connection:
        tables = {
            row[0]
            for row in connection.execute(
                database.text("SELECT name FROM sqlite_master WHERE type = 'table'")
            )
        }
    expected = set(SQLModel.metadata.tables) | {"schema_version"}
    assert tables == expected


@pytest.fixture
def built_frontend(tmp_path, monkeypatch):
    from backend.app import main

    dist = tmp_path / "dist"
    (dist / "assets").mkdir(parents=True)
    (dist / "index.html").write_text("<!doctype html><title>LIFEOS</title>", encoding="utf-8")
    (dist / "assets" / "app.js").write_text("console.log('ok')", encoding="utf-8")
    (tmp_path / "secret.txt").write_text("outside dist", encoding="utf-8")
    monkeypatch.setattr(main, "FRONTEND_DIST", dist)
    return dist


def test_built_dashboard_is_served_alongside_api(client, built_frontend):
    index = client.get("/")
    assert index.status_code == 200
    assert "LIFEOS" in index.text

    asset = client.get("/assets/app.js")
    assert asset.status_code == 200
    assert "console.log" in asset.text

    # Client-side routes fall back to the dashboard shell.
    assert "LIFEOS" in client.get("/academics").text

    # API routes keep working and unknown API paths stay JSON 404s.
    assert client.get("/api/health").json() == {"status": "ok"}
    missing = client.get("/api/does-not-exist")
    assert missing.status_code == 404
    assert missing.json() == {"detail": "Not Found"}


def test_dashboard_serving_does_not_leave_dist(client, built_frontend):
    response = client.get("/..%2Fsecret.txt")
    assert "outside dist" not in response.text
    response = client.get("/assets/..%2F..%2Fsecret.txt")
    assert "outside dist" not in response.text


def test_unbuilt_dashboard_reports_how_to_build(client, tmp_path, monkeypatch):
    from backend.app import main

    monkeypatch.setattr(main, "FRONTEND_DIST", tmp_path / "missing")
    response = client.get("/")
    assert response.status_code == 404
    assert "npm run build" in response.json()["detail"]
