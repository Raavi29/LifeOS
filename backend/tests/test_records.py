"""Delete, search, agenda, study time, backup, restore and the version 18 migration."""

import base64
import sqlite3

import pytest
from fastapi.testclient import TestClient
from sqlmodel import SQLModel, create_engine

from backend.app import database
from backend.app.main import app
from backend.app.records import DELETABLE


@pytest.fixture
def client(tmp_path, monkeypatch):
    test_engine = create_engine(
        f"sqlite:///{tmp_path / 'test.db'}",
        connect_args={"check_same_thread": False},
    )
    monkeypatch.setattr(database, "engine", test_engine)
    with TestClient(app) as test_client:
        yield test_client


def add(client, path, **body):
    response = client.post(f"/api/{path}", json=body)
    assert response.status_code == 201, response.text
    return response.json()


def test_tasks_carry_a_project_and_tidy_tags(client):
    project = add(client, "projects", name="Robotics", link_url="https://example.com/r", tags="Club, #Build")
    assert project["tags"] == "club, build"
    task = add(client, "tasks", title="Solder board", project_id=project["id"], tags="#Lab, lab,  solder  iron ")
    assert task["tags"] == "lab, solder iron"
    assert [t["id"] for t in client.get(f"/api/tasks?project_id={project['id']}").json()] == [task["id"]]
    assert [t["id"] for t in client.get("/api/tasks?tag=Lab").json()] == [task["id"]]
    assert client.get("/api/tasks?tag=sold").json() == []

    assert client.post("/api/tasks", json={"title": "x", "project_id": 99}).status_code == 400
    assert client.patch(f"/api/tasks/{task['id']}", json={"project_id": 99}).status_code == 400
    assert client.post("/api/tasks", json={"title": "x", "tags": "a" * 31}).status_code == 422


def test_links_must_be_web_links(client):
    for body in ({"name": "x", "link_url": "javascript:alert(1)"}, {"name": "x", "link_url": "notes.txt"}):
        assert client.post("/api/projects", json=body).status_code == 422
    assert add(client, "projects", name="x", link_url="  ")["link_url"] is None


def test_next_recurring_task_keeps_project_and_tags(client):
    project = add(client, "projects", name="Gym")
    task = add(
        client,
        "tasks",
        title="Run",
        due_at="2026-12-24T06:00:00+05:30",
        recurrence_rule="weekly",
        project_id=project["id"],
        tags="health",
    )
    following = client.post(f"/api/tasks/{task['id']}/generate-next").json()
    assert following["due_at"].startswith("2026-12-31T00:30:00")
    assert (following["project_id"], following["tags"]) == (project["id"], "health")


def test_empty_required_field_is_explained_not_a_crash(client):
    task = add(client, "tasks", title="Keep my title")
    response = client.patch(f"/api/tasks/{task['id']}", json={"title": None})
    assert response.status_code == 422
    assert "required" in response.json()["detail"]
    assert client.get(f"/api/tasks/{task['id']}").json()["title"] == "Keep my title"


def test_every_kind_of_record_can_be_deleted(client):
    when = "2026-12-28T09:00:00Z"
    skill = add(client, "agent-skills", name="s", description="d", instructions="i")
    client.patch(f"/api/agent-skills/{skill['id']}", json={"active": True})
    made = {
        "tasks": add(client, "tasks", title="t"),
        "projects": add(client, "projects", name="p"),
        "deadlines": add(client, "deadlines", title="d", source="s", due_at=when),
        "reminders": add(client, "reminders", title="r", remind_at=when),
        "academics/semesters": add(client, "academics/semesters", name="Sem 3"),
        "academics/courses": add(client, "academics/courses", name="c"),
        "academics/assessments": add(client, "academics/assessments", title="a", assessment_type="exam", due_at=when),
        "academics/study-items": add(client, "academics/study-items", title="i"),
        "academics/notes": add(client, "academics/notes", title="n", filename="n.txt", content="c"),
        "academics/attachments": add(client, "academics/attachments", filename="f.pdf", content_base64="aGk="),
        "study-sessions": add(client, "study-sessions", minutes=25, studied_at=when),
        "exam-preparation": add(client, "exam-preparation", exam_name="e", subject="s"),
        "opportunities": add(client, "opportunities", title="o", organization="g"),
        "research": add(client, "research", title="r", area="a"),
        "extracurriculars": add(client, "extracurriculars", title="x", organization="y"),
        "writing/voice-samples": add(client, "writing/voice-samples", title="v", content="c"),
        "writing/linkedin-drafts": add(client, "writing/linkedin-drafts", title="l", body="b"),
        "agent-runs": add(client, "agent-runs", skill_id=skill["id"], input_text="q"),
        "agent-skills": skill,
    }
    assert set(made) == set(DELETABLE)
    for path, record in made.items():
        assert client.delete(f"/api/{path}/{record['id']}").status_code == 204, path
        assert all(item["id"] != record["id"] for item in client.get(f"/api/{path}").json()), path
        assert client.delete(f"/api/{path}/{record['id']}").status_code == 404, path


def test_deleting_unlinks_but_keeps_linked_records(client):
    course = add(client, "academics/courses", name="Networks")
    exam = add(client, "academics/assessments", title="Mid", assessment_type="exam",
               due_at="2027-01-05T04:00:00Z", course_id=course["id"])
    add(client, "study-sessions", minutes=50, studied_at="2026-12-20T10:00:00Z", course_id=course["id"])
    project = add(client, "projects", name="P")
    task = add(client, "tasks", title="T", project_id=project["id"])
    event = add(client, "events", title="E", start_at="2026-12-24T10:00:00Z", end_at="2026-12-24T11:00:00Z",
                project_id=project["id"], task_id=task["id"])

    client.delete(f"/api/academics/courses/{course['id']}")
    client.delete(f"/api/projects/{project['id']}")
    client.delete(f"/api/tasks/{task['id']}")

    assert client.get("/api/academics/assessments").json()[0] | {"course_id": None} == exam | {"course_id": None}
    assert client.get("/api/academics/assessments").json()[0]["course_id"] is None
    assert client.get("/api/study-sessions").json()[0]["course_id"] is None
    kept = client.get("/api/events").json()[0]
    assert (kept["id"], kept["project_id"], kept["task_id"]) == (event["id"], None, None)


def test_deleting_a_file_removes_its_placeholder_note(client):
    file = add(client, "academics/attachments", filename="slides.pdf", content_base64="aGk=")
    note = add(client, "academics/notes", title="Mine", filename="mine.md", content="written by me")
    assert len(client.get("/api/academics/notes").json()) == 2
    client.delete(f"/api/academics/attachments/{file['id']}")
    assert [n["id"] for n in client.get("/api/academics/notes").json()] == [note["id"]]


def test_files_with_hindi_names_download(client):
    file = add(client, "academics/attachments", filename='नोट "1".pdf', content_base64=base64.b64encode(b"hi").decode())
    response = client.get(f"/api/academics/attachments/{file['id']}")
    assert response.status_code == 200
    assert response.content == b"hi"
    assert "filename*=UTF-8''%E0%A4%A8" in response.headers["content-disposition"]


def test_notes_reminders_and_semesters_can_be_edited(client):
    semester = add(client, "academics/semesters", name="Sem 3")
    add(client, "academics/semesters", name="Sem 4")
    course = add(client, "academics/courses", name="OS", semester="Sem 3")
    note = add(client, "academics/notes", title="n", filename="n.md", content="old", semester="Sem 3")
    reminder = add(client, "reminders", title="r", remind_at="2026-12-24T10:00:00Z")

    assert client.patch(f"/api/academics/notes/{note['id']}", json={"content": "new"}).json()["content"] == "new"
    moved = client.patch(f"/api/reminders/{reminder['id']}", json={"remind_at": "2026-12-25T10:00:00Z"}).json()
    assert moved["remind_at"].startswith("2026-12-25")

    path = f"/api/academics/semesters/{semester['id']}"
    assert client.patch(path, json={"name": "Sem 4"}).status_code == 409
    assert client.patch(path, json={"start_date": "2027-01-10T00:00:00Z", "end_date": "2026-01-10T00:00:00Z"}).status_code == 422
    assert client.patch(path, json={"name": "Semester 3"}).status_code == 200
    assert client.get("/api/academics/courses").json()[0] | {"semester": "Semester 3"} == course | {"semester": "Semester 3"}
    assert client.get("/api/academics/courses").json()[0]["semester"] == "Semester 3"
    assert client.get("/api/academics/notes").json()[0]["semester"] == "Semester 3"


def test_search_covers_every_kind_and_puts_titles_first(client):
    add(client, "academics/notes", title="Week 4", filename="w.md", content="Deadlock needs four conditions", subject="OS")
    add(client, "tasks", title="Revise deadlock")
    add(client, "opportunities", title="Intern", organization="Acme", fit_notes="100% remote")
    hits = client.get("/api/search?q=DEADLOCK").json()
    assert [(hit["kind"], hit["title"]) for hit in hits] == [("task", "Revise deadlock"), ("note", "Week 4")]
    assert client.get("/api/search", params={"q": "four deadlock"}).json()[0]["kind"] == "note"
    # % and _ are ordinary characters, not wildcards.
    assert [hit["kind"] for hit in client.get("/api/search", params={"q": "0%"}).json()] == ["opportunity"]
    assert client.get("/api/search", params={"q": "__"}).json() == []
    assert client.get("/api/search?q=a").status_code == 422


def test_agenda_gathers_dated_records_in_order(client):
    add(client, "tasks", title="Lab file", due_at="2026-12-24T12:00:00Z")
    hidden = add(client, "tasks", title="Archived", due_at="2026-12-24T12:00:00Z")
    client.post(f"/api/tasks/{hidden['id']}/archive")
    add(client, "events", title="Class", start_at="2026-12-23T23:00:00Z", end_at="2026-12-24T01:00:00Z")
    add(client, "opportunities", title="Apply", organization="ISRO", deadline_at="2026-12-24T18:00:00Z",
        follow_up_at="2026-12-24T19:00:00Z", status="applied")
    add(client, "exam-preparation", exam_name="GATE", subject="CS", target_date="2027-02-06T03:30:00Z")
    query = {"start": "2026-12-24T00:00:00+00:00", "end": "2026-12-25T00:00:00+00:00"}
    entries = client.get("/api/agenda", params=query).json()
    # The class began the day before but is still running, so it belongs to this day too.
    assert [(e["kind"], e["title"], e["done"]) for e in entries] == [
        ("event", "Class", False),
        ("task", "Lab file", False),
        ("opportunity", "Apply", True),
        ("follow_up", "Apply", False),
    ]
    assert all(e["at"].endswith("Z") for e in entries)

    assert client.get("/api/agenda", params={"start": "2026-12-24T00:00:00", "end": "2026-12-25T00:00:00"}).status_code == 422
    assert client.get("/api/agenda", params={"start": query["end"], "end": query["start"]}).status_code == 422
    assert client.get("/api/agenda", params={"start": query["start"], "end": "2030-01-01T00:00:00Z"}).status_code == 422


def test_study_sessions_are_checked_and_editable(client):
    exam = add(client, "exam-preparation", exam_name="GATE", subject="CS")
    entry = add(client, "study-sessions", minutes=45, studied_at="2026-12-23T15:00:00Z", exam_id=exam["id"])
    assert client.patch(f"/api/study-sessions/{entry['id']}", json={"minutes": 60}).json()["minutes"] == 60
    assert client.post("/api/study-sessions", json={"minutes": 0, "studied_at": "2026-12-23T15:00:00Z"}).status_code == 422
    assert client.post("/api/study-sessions", json={"minutes": 5, "studied_at": "2026-12-23T15:00:00"}).status_code == 422
    assert client.post(
        "/api/study-sessions", json={"minutes": 5, "studied_at": "2026-12-23T15:00:00Z", "course_id": 9}
    ).status_code == 400


def test_backup_and_restore_from_the_dashboard(client):
    add(client, "tasks", title="In the backup")
    add(client, "academics/attachments", filename="f.bin", content_base64="AAEC")
    backup = client.get("/api/data/backup")
    assert backup.status_code == 200
    assert backup.content.startswith(b"SQLite format 3\x00")
    assert ".sqlite3" in backup.headers["content-disposition"]

    add(client, "tasks", title="Added later")
    unconfirmed = client.post("/api/data/restore", content=backup.content)
    assert unconfirmed.status_code == 409
    assert len(client.get("/api/tasks").json()) == 2

    result = client.post("/api/data/restore?replace=true", content=backup.content)
    assert result.status_code == 200, result.text
    assert [task["title"] for task in client.get("/api/tasks").json()] == ["In the backup"]
    assert client.get("/api/academics/attachments/1").content == b"\x00\x01\x02"

    # The records that were replaced are still there, in a copy that can be restored.
    copies = client.get("/api/data/summary").json()["copies"]
    assert [copy["name"] for copy in copies] == [result.json()["previous_copy"]]
    previous = (database.automatic_backups_dir() / copies[0]["name"]).read_bytes()
    client.post("/api/data/restore?replace=true", content=previous)
    assert len(client.get("/api/tasks").json()) == 2


def test_restore_refuses_files_it_cannot_trust(client, tmp_path):
    add(client, "tasks", title="Safe")
    good = client.get("/api/data/backup").content

    other = tmp_path / "other.db"
    with sqlite3.connect(other) as connection:
        connection.execute("CREATE TABLE recipes (id INTEGER)")
    newer = tmp_path / "newer.db"
    newer.write_bytes(good)
    with sqlite3.connect(newer) as connection:
        connection.execute("UPDATE schema_version SET version = 999")

    for body in (b"", b"hello", good[: len(good) // 2], other.read_bytes(), newer.read_bytes()):
        response = client.post("/api/data/restore?replace=true", content=body)
        assert response.status_code == 422, response.text
    assert [task["title"] for task in client.get("/api/tasks").json()] == ["Safe"]
    assert client.get("/api/data/summary").json()["copies"] == []


def test_export_and_summary(client):
    add(client, "study-sessions", minutes=30, studied_at="2026-12-23T15:00:00Z", note="संजाल")
    response = client.get("/api/data/export")
    assert response.json()["study_sessions"][0]["note"] == "संजाल"
    assert response.json()["schema_version"] == database.CURRENT_SCHEMA_VERSION
    summary = client.get("/api/data/summary").json()
    assert summary["records"] == 1
    assert summary["size_bytes"] > 0


def test_other_websites_cannot_change_records(client):
    task = add(client, "tasks", title="Mine")
    path = f"/api/tasks/{task['id']}/archive"
    assert client.post(path, headers={"Origin": "https://evil.example"}).status_code == 403
    assert client.get(f"/api/tasks/{task['id']}").json()["archived"] is False
    assert client.post(path, headers={"Origin": "http://testserver"}).status_code == 200
    assert client.post(path, headers={"Origin": "http://localhost:5173"}).status_code == 200


def test_version_17_database_is_upgraded_with_a_copy_kept(tmp_path, monkeypatch):
    path = tmp_path / "old.db"
    engine = create_engine(f"sqlite:///{path}", connect_args={"check_same_thread": False})
    SQLModel.metadata.create_all(engine)
    # Rebuild the tables as version 17 wrote them.
    with sqlite3.connect(path) as connection:
        connection.executescript(
            """
            DROP TABLE studysession; DROP TABLE task; DROP TABLE project;
            CREATE TABLE task (id INTEGER PRIMARY KEY, title VARCHAR NOT NULL, description VARCHAR,
                status VARCHAR(11) NOT NULL, archived BOOLEAN NOT NULL, recurrence_rule VARCHAR(20),
                recurrence_parent_id INTEGER, priority INTEGER NOT NULL, due_at DATETIME,
                created_at DATETIME NOT NULL, updated_at DATETIME NOT NULL);
            CREATE TABLE project (id INTEGER PRIMARY KEY, name VARCHAR NOT NULL, description VARCHAR,
                status VARCHAR(9) NOT NULL, target_date DATETIME,
                created_at DATETIME NOT NULL, updated_at DATETIME NOT NULL);
            INSERT INTO task VALUES (7, 'Old task', NULL, 'TODO', 0, NULL, NULL, 1,
                '2026-10-13 09:00:00', '2026-10-01 09:00:00', '2026-10-01 09:00:00');
            INSERT INTO project VALUES (3, 'Old project', NULL, 'ACTIVE', NULL,
                '2026-10-01 09:00:00', '2026-10-01 09:00:00');
            CREATE TABLE schema_version (id INTEGER PRIMARY KEY, version INTEGER NOT NULL, updated_at TEXT NOT NULL);
            INSERT INTO schema_version VALUES (1, 17, '2026-10-01');
            """
        )
    monkeypatch.setattr(database, "engine", engine)

    with TestClient(app) as client:
        task = client.get("/api/tasks/7").json()
        assert (task["title"], task["priority"], task["project_id"], task["tags"]) == ("Old task", 1, None, "")
        assert client.patch("/api/tasks/7", json={"project_id": 3, "tags": "lab"}).status_code == 200
        assert client.get("/api/projects").json()[0]["link_url"] is None
        copies = client.get("/api/data/summary").json()["copies"]
        assert len(copies) == 1 and copies[0]["name"].startswith("before-schema-18-")

        # The untouched version 17 copy can itself be restored and is upgraded on the way in.
        old = (tmp_path / "backups" / copies[0]["name"]).read_bytes()
        assert client.post("/api/data/restore?replace=true", content=old).status_code == 200
        assert client.get("/api/tasks/7").json()["project_id"] is None

    # Starting again on a current database makes no further copies.
    before = len(list((tmp_path / "backups").iterdir()))
    database.init_db()
    assert len(list((tmp_path / "backups").iterdir())) == before


def test_database_from_a_newer_version_is_left_alone(tmp_path, monkeypatch):
    engine = create_engine(f"sqlite:///{tmp_path / 'new.db'}")
    monkeypatch.setattr(database, "engine", engine)
    database.init_db()
    with sqlite3.connect(tmp_path / "new.db") as connection:
        connection.execute("UPDATE schema_version SET version = 99")
    with pytest.raises(RuntimeError, match="99"):
        database.init_db()
