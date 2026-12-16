# LIFEOS implementation status

Last reviewed: 2026-12-16

## Current milestone

**Milestone 2 — Shared productivity core: in progress**

The repository has a React/Vite frontend, a FastAPI/SQLModel backend, a local SQLite
path, a connected task/deadline dashboard, reproducible backend dependencies, and
focused backend API tests. The persistence layer now records schema version 17 and
provides integrity-checked SQLite backup, portable JSON export, and atomic restore
helpers with overwrite protection.

## Verified baseline

- Git branch: `master` (setup and run tooling on `claude/complete-setup`)
- Backend tests: `36 passed` with `.venv/bin/python -m pytest backend/tests -q`
  (Python 3.13, Linux)
- Frontend build: passed with `npm run build`
- Frontend lint: passed without warnings
- `git diff --check`: passed
- `scripts/setup.sh` from a clean checkout, `scripts/dev.sh`, and `scripts/start.sh`
  verified on Linux; the PowerShell scripts mirror them but were not run on Windows
  in this review

## Implemented

- Health endpoint
- Task create/list/get/update/status operations
- Deadline create/list operations with optional task links
- Deadline completion and reopening
- UTC-offset validation for API date/time values
- Project-root-relative SQLite database path
- Environment-configurable local CORS
- Typed frontend API client
- Responsive dashboard with task filters, editing, completion, deadlines, and planned
  workspace labels
- Windows PowerShell setup and validation documentation
- Git exclusions for environments, databases, uploads, caches, secrets, and builds
- Schema version table initialized during application startup
- Backup, JSON export, and atomic restore helpers with tests
- Shared `Project` and `CalendarEvent` entities with linked API operations
- Connected project creation/completion and focus-block scheduling UI
- Project target-date entry and display
- Calendar event editing/deletion with overlap validation
- Schema version 3 migration for non-destructive task archiving
- Task search and safe archive operation
- Task priority and due-date entry in the dashboard
- Task priority and due-date editing in the dashboard
- Calendar event overlap detection
- Deterministic daily/weekly recurring-task generation with duplicate protection
- Explicit in-app reminders with task/deadline links and dismiss actions
- Initial academics workspace for semester-labelled courses and study topics linked to tasks
- Local text/Markdown/JSON note upload and semester organisation
- Persistent semester registry with duplicate protection
- Academic assignment and exam records with course/task/deadline links
- Arbitrary academic file attachments up to 15 MB with typed download support
- Subject and topic metadata required for newly uploaded academic notes/files
- Optional course links and subject/topic filtering for academic notes
- Academic course completion and study-topic status progression
- Sidebar navigation for all implemented dashboard sections; unavailable workspaces remain clearly marked Planned
- Initial Clubs & Extracurriculars workspace with organization, category, role, dates,
  notes, source link, and lifecycle status
- Review-first Writing & LinkedIn workspace with local voice samples and draft posts
- One-command setup, development, everyday-start, and check scripts for Windows
  PowerShell (`scripts/*.ps1`) and Linux/macOS (`scripts/*.sh`)
- Built dashboard served by the API process (`frontend/dist`) for single-process
  local use at `http://127.0.0.1:8000`, with path-traversal protection and tests
- GitHub Actions CI running backend tests, frontend build, and lint
- Upgrade path from schema 1–16 no longer creates unused `academic_attachment`,
  `academic_course`, `study_item`, and `academic_assessment` tables; databases that
  already have these empty tables keep them untouched

## Known limitations

- Schema transitions through version 17 are implemented; future schema changes require a
  named migration step and compatibility test.
- Backup/export/restore helpers and a documented user-facing PowerShell CLI exist.
- No background/closed-browser notification delivery or full domain workspaces.
- No audio recorder, OCR/document parsing, transcription engine, automatic key-point
  extraction, or study analytics yet.
- No authenticated cross-device sync; the live SQLite file must remain local.
- Agent skill registry exists for reviewed manual instructions, but no executable agent
  runtime or model provider is connected yet. Microsoft OneNote synchronization is also
  not enabled and requires explicit provider and permission boundaries.
- Review-required agent prompt packages can be prepared locally without invoking a model.
- Agent prompt-package history is persisted and reloadable from the API.
- Initial Career & Opportunities workspace supports opportunity intake, deadlines, fit
  notes, and application status progression.
- Initial Research & Projects workspace supports research records, areas, target dates,
  next actions, notes, source links, and lifecycle status.
- Initial Competitive Exam Preparation workspace supports exam plans by subject, target
  date, next action, and lifecycle status.
- No reliable closed-browser notification mechanism.

## Next highest-priority milestone

**Next step in Milestone 2 — Shared productivity core**

Next, expand the shared core with richer project/task metadata and calendar views,
then add the first bounded career or exam workspace. Each new persisted entity must
include migration, export coverage, API tests, and a usable dashboard surface.