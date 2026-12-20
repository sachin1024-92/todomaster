# TodoMaster 📝

> **Status: first working version (web).** A small task list that runs in the browser and keeps everything on your device. The Flutter app, widgets, sync and AI features below are still plans; nothing for them exists yet.

## What works now

Open `web/index.html` through any static web server (see below). It needs no account, no internet after loading, and sends nothing anywhere.

- **Quick add in one line.** Type a task and add markers anywhere in it:
  - `!high`, `!med`, `!low` (or `!h` `!m` `!l`, `!1` `!2` `!3`) set the priority; default is medium
  - `#tag` adds a tag (any number of tags)
  - `@today`, `@tomorrow`, `@fri` / `@friday`, or `@2027-01-05` set the due date. A weekday means its next occurrence, today included
  - `*daily`, `*weekly`, `*monthly` make the task repeat. A repeating task with no date starts today

  Example: `Write report !high #phd @fri *weekly`. Words that are not valid markers stay in the title.
- **Repeating tasks.** Ticking one off creates the next copy, one period after its due date. If that date has already passed, it moves forward to today or later. Monthly repeats on the 31st use the last day of shorter months.
- **List view** sorted by due date, then priority. Overdue tasks are marked in red.
- **Filters:** open / done / all, by tag (or tap a tag on a task), and text search over titles and tags.
- **Focus timer:** 25 minutes of focus, then a 5 minute break, repeating. Start, pause and reset. It runs only while the page is open and makes no sound.
- **Saved in the browser** (`localStorage`). Tasks survive a reload but stay in that one browser on that one device; clearing site data deletes them. Two open tabs stay in step.
- Light and dark mode follow the device setting. Works at phone width.

## What does not exist yet

- No Android/iOS app, home-screen widgets, notifications or reminders
- No sync, accounts or backup; no import/export
- No AI suggestions, natural-language dates beyond the markers above, calendar integration or habit tracking
- No editing of a task after adding it (delete and re-add)

## Run it

```bash
git clone https://github.com/sachin1024-92/todomaster.git
cd todomaster/web
python3 -m http.server 8000     # then open http://localhost:8000
```

(The page uses JavaScript modules, so opening the file directly with `file://` may not work in every browser.)

## Tests

```bash
npm test                        # logic: dates, quick add, repeats, filters, saved-data loading
node tests/e2e.mjs              # browser check; needs: npm install playwright && npx playwright install chromium
```

CI runs both on every push and pull request.

## Layout

- `web/todo.js` – all task logic as plain functions (no page or storage code), covered by `tests/todo.test.mjs`
- `web/app.js` – the page: rendering, storage and the focus timer
- `web/index.html`, `web/style.css`

## Plans

The longer-term idea is a Flutter app with home-screen widgets, smart reminders, a priority matrix and optional AI help, built on the same rules as this web version. None of that is started.

## Support This Project ❤️

[![Sponsor](https://img.shields.io/badge/Sponsor-GitHub%20Sponsors-blue?logo=github&style=for-the-badge)](https://github.com/sponsors/sachin1024-92)

## License

MIT
