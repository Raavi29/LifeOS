# LifeOS

One place for a student's whole week: tasks, deadlines, classes, assignments, exams,
applications, research and notes. It runs on your own computer and keeps everything in one
file there. There is no account and no cloud.

![Today: a tear-off calendar page beside the day's list](docs/today.png)

![The month, printed like a wall calendar](docs/calendar.png)

The records in these pictures are made up.

## What it does

| Page | What you can do there |
| --- | --- |
| Today | See what is late, what is due today and the next seven days. Add a task, block time, set a reminder. |
| Calendar | Month and week views of everything that has a date, whichever page it was added on. Overlapping blocks are refused. |
| Tasks | Priorities, tags, projects, daily or weekly repeats, an archive, and deadlines set by other people. |
| Projects | A target date, a link, the tasks that belong to it and how many are done. |
| Studies | Semesters, courses, assignments and exams, topics, study time with a 14-day chart, notes, and files up to 15 MB. |
| Exams | Entrance and competitive exams by subject, days left, next step, time studied. |
| Career | Internships, hackathons and scholarships, moved from saved to applied to finished. |
| Research, Activities | Next steps for research. Clubs and roles, with a "copy as text for your CV" button. |
| Writing, Prompts | Post drafts to copy when ready. Reusable instructions joined with your question, to paste into any assistant. |
| Your data | Download a backup or JSON, restore a backup. |

The search box looks through every page at once, including the text of notes.

## What it does not do

- It never posts, applies or sends anything for you, and it calls no AI service.
- Reminders show up while LifeOS is open. It cannot notify a phone or a closed browser.
- It has no sign-in, so it only listens on your own computer. Don't put it on the internet.
- It does not sync between devices. Move a backup instead of the live file.
- It keeps PDFs and photos as they are. It does not read the text inside them.

## Start it

You need Python 3.11 or newer, Node.js 22.18 or newer, and Git.

Windows PowerShell, from the project folder:

```powershell
.\scripts\setup.ps1   # once, and again after an update
.\scripts\start.ps1   # then open http://127.0.0.1:8000
```

If PowerShell blocks the scripts, run `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` once.

Linux, macOS, WSL or Git Bash:

```bash
scripts/setup.sh
scripts/start.sh
```

For development, `scripts/dev.sh` (or `dev.ps1`) runs the API on port 8000 and the page on
<http://localhost:5173>, both reloading as you edit.

## Your records

Everything is in `data/lifeos.db`, which Git ignores. Set `LIFEOS_DATA_DIR` to keep it in
another folder.

- **Backup:** Your data, then "Download a backup". It is a complete copy with uploaded files,
  checked before you get it.
- **Restore:** same page. The file is checked first, and a copy of what you have now goes to
  `data/backups/` before anything is replaced. If a restore fails, the old records are put back.
- **Upgrades:** when a new version changes the database, the old file is copied to
  `data/backups/` first and then upgraded in place.

The same is available from a terminal, for example when the page won't open:

```bash
.venv/bin/python -m backend.app.cli backup data/backups/my-copy.sqlite3
.venv/bin/python -m backend.app.cli export data/backups/my-copy.json
.venv/bin/python -m backend.app.cli restore data/backups/my-copy.sqlite3 data/restored.sqlite3
```

On Windows use `.\.venv\Scripts\python.exe`. These commands never overwrite a file.

## How it is built

- **Server:** Python, FastAPI and SQLModel over SQLite, in `backend/app/`.
  `models.py` has the tables and what each request may contain, `main.py` the routes for each
  page, `records.py` delete, search and the combined calendar feed, `data_tools.py` backup and
  restore, `database.py` the connection and the upgrade steps.
- **Page:** React 19 and TypeScript with Vite, no component library, in `frontend/src/`.
  `kinds.ts` describes every kind of record and its form, so one dialog edits all of them.
  `store.tsx` holds the records, `api.ts` talks to the server, `dates.ts` does the date sums,
  `screens/` has one file per page.
- **Dates:** the server only accepts times with an offset and stores UTC. The page shows them
  in your own time zone. A date without a time means "by the end of that day".
- **Safety without a sign-in:** the server listens on `127.0.0.1` and refuses changes that come
  from other websites.

## Tests

```bash
scripts/check.sh     # or .\scripts\check.ps1
```

This runs 54 server tests (each on its own temporary database), 6 date tests in Indian time,
the type check, the build and the linter. GitHub runs the same on every push.
`AGENTS.md` has the rules for changing the project and `IMPLEMENTATION_STATUS.md` says what is
finished.
