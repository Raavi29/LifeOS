# LifeOS implementation status

Last reviewed: 2026-12-24

## Where it stands

**Version 1.0. Every page in the menu works and can add, edit and delete its records.**

Checked on Linux with Python 3.13 and Node 22:

- `python -m pytest backend/tests -q`: 54 passed
- `npm test`: 6 passed. `npm run build` and `npm run lint`: clean. `npm audit`: 0 problems
- Every page used in Chromium on a temporary database: adding, editing, finishing, archiving,
  deleting, search, a Hindi file name, a clash in the calendar, backup and restore, a phone-sized
  window and dark mode
- Not checked: the PowerShell scripts on Windows, Firefox and Safari

## Finished in version 1.0

- Calendar with month and week views, fed by one `/api/agenda` route for every dated record
- Tasks have a project and tags. Projects have a link, tags and progress
- Search over every kind of record, including the text of notes
- Edit and delete for every record. Deleting something unlinks what pointed to it and keeps it
- Study time per course or exam, with a 14-day chart and four-week totals
- Backup, JSON export and restore from the page, with an automatic copy before a restore
- Finishing a repeating task adds the next one
- One edit dialog described by `frontend/src/kinds.ts` instead of a form per page

Problems fixed on the way:

- Downloading a file with a Hindi (or any non-Latin) name crashed the server
- The page showed a fixed date ("Tuesday, October 13"), "Good morning" and "API connected"
  whatever the time or state
- Lists were cut to the first 4 to 8 records with no way to see the rest
- Focus blocks could only be scheduled for "now", one hour long
- Editing a due date showed UTC time in the box, which moved the date by 5 h 30 min in India
- Clearing a required field gave a server error. It is now explained
- Another website open in the same browser could have archived tasks
- Vite 8.3.0 to 8.3.6 has a critical vulnerability. Updated

## Database

Schema version 18. Upgrades from versions 1 to 17 are handled in `database.py`, and the old
file is copied to `data/backups/` first.

| Version | Step | What changed |
| --- | --- | --- |
| 18 | `migrate_to_18_project_links_tags_and_study_time` | `task.project_id`, `task.tags`, `project.link_url`, `project.tags`, new table `studysession`. Every new column has a default, so old records need no rewriting. |

A database from a newer version is refused and left untouched.

## Not built, on purpose

- Phone or closed-browser notifications, sync between devices, sign-in
- Reading text out of PDFs and photos, audio recording, transcription
- Calling an AI model, posting to LinkedIn, OneNote sync. Each needs an account and a consent
  step of its own

## Ideas for later

- Read timetable or exam dates from a calendar (`.ics`) file
- Attach files to tasks and projects as well as to studies
