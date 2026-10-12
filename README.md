# LIFEOS

LIFEOS is a modular personal productivity application. The first vertical slice provides persistent tasks and deadlines through a FastAPI + SQLite backend and a React dashboard.

## Windows PowerShell setup

From `C:\Users\raavi\Projects\lifeos`:

```powershell
# Backend environment (the repository already uses .venv locally)
.\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt

# Terminal 1: start the API
.\.venv\Scripts\python.exe -m uvicorn backend.app.main:app --reload

# Terminal 2: start the frontend
Set-Location frontend
npm install
npm run dev
```

Open the Vite URL shown in the terminal, usually `http://localhost:5173`.

## Tests and checks

```powershell
.\.venv\Scripts\python.exe -m pytest backend\tests
Set-Location frontend
npm run build
npm run lint
```

The API accepts date/time values as ISO 8601 strings. Instants should include a UTC offset, for example `2026-10-13T12:30:00Z`. The local SQLite database is created at `data\lifeos.db` and is excluded from Git.

The persistence layer records schema version 15 and includes integrity-checked backup,
portable JSON export, and atomic restore helpers. Restore requires a new destination
path; it will not overwrite an existing database implicitly. The live SQLite file must
not be synchronized directly between devices.

Use the local persistence CLI from the repository root when you need a manual recovery
point:

```powershell
.\.venv\Scripts\python.exe -m backend.app.cli backup data\backups\lifeos-2026-10-13.sqlite3
.\.venv\Scripts\python.exe -m backend.app.cli export data\backups\lifeos-2026-10-13.json
.\.venv\Scripts\python.exe -m backend.app.cli restore data\backups\lifeos-2026-10-13.sqlite3 data\restored.sqlite3
```

Backup and export destinations must not already exist. Restore validates the source
before copying and refuses to replace an existing destination. To make a restored
database live, stop the API, preserve the current `data\lifeos.db`, and then place
the validated restored file at that path before restarting the API.

Tasks can be searched and safely archived; archiving hides a task from the default
list without deleting its record. Calendar events reject overlapping time ranges with
HTTP 409 so fixed commitments are not silently double-booked.

Tasks can be created and edited with priority and an optional UTC due date from the
dashboard.

Projects can be created with an optional UTC target date and can be completed or
reopened from the dashboard.

Tasks may use `recurrence_rule` values `daily` or `weekly` together with a UTC
`due_at`. `POST /api/tasks/{id}/generate-next` creates the next occurrence and is
duplicate-safe.

Reminders currently support explicit **in-app** delivery only. They appear when the
dashboard is open and can be dismissed; the application does not claim to deliver
notifications while the browser is closed.

The academics workspace supports a persistent semester registry, semester-labelled courses,
study topics linked to the shared task core, assignment/exam tracking linked to courses and
optional shared tasks or deadlines, and local uploads of text, images, PDFs, presentations,
documents, spreadsheets, archives, and other files up to 15 MB. Every uploaded note or file records a subject, topic, and optional course link for organization. Binary files are preserved
in SQLite and can be downloaded with their original media type; automatic OCR, document
parsing, transcription, and key-point extraction are not implemented yet.

The planned agent layer will load user-provided skill/instruction packs as versioned,
untrusted configuration and require review before writing notes or external content.
Microsoft OneNote synchronization is not enabled yet; adding it requires an explicit
Microsoft Graph sign-in flow and notebook/page mapping rather than storing credentials locally.

The local agent-skill registry currently stores reviewed instruction text for manual skills
such as teaching assistant, resume editor, career advisor, and assignment helper. Skills
start inactive and are never treated as executable code.

The agent workbench can prepare a review-required prompt package from an activated skill
and a user request. It does not call Claude or another model yet; configure a provider
and explicit consent boundary before adding model execution. Prompt packages are persisted
locally and reload with the dashboard.

The first Career & Opportunities workspace supports saving opportunities, deadlines,
fit notes, and a transparent status progression from saved to qualified, applied, and
closed. It does not invent acceptance probabilities.

The Research & Projects workspace tracks research ideas and active work by area, target
date, next action, source link, notes, and an explicit lifecycle status.

Competitive Exam Preparation tracks exams by subject, target date, next action, and
planned/active/paused/completed status.

Clubs & Extracurriculars tracks activities by organization, category, role, dates,
notes, source link, and planned/active/paused/completed status. It is a local tracker;
it does not automatically submit applications or publish activity updates.

The Writing & LinkedIn workspace stores voice samples and review-first LinkedIn drafts.
Drafts can include event context and references to uploaded media, but no external
LinkedIn connection, automatic posting, or model-generated writing is enabled.
