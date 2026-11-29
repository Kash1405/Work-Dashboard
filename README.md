# Work Dashboard

A private, single-page work dashboard (React + Vite + Tailwind v4), styled with the Accenture palette. It shares its sign-in and sync design with the Personal Dashboard ([Dashboard-AK](https://github.com/Kash1405/Dashboard-AK)).

- **Lock screen**: password unlock, the same as the Personal Dashboard.
- **Overview**: a rotating city-skyline hero with a countdown to your next event or timed task, plus Daily Tasks, Overall Goals, Links, Calendar and Notes.
- **Overview** also shows a rotating quote (a new one every 5 hours, or press *Next quote*) and a **Tech & AI Briefing**: a carousel of agentic AI, AI, technology and tech-consulting stories, filterable by topic.
- **Hide completed**: finished daily tasks, overall goals and the Completed Task Log stay hidden until you press *Show N completed* (remembered per device).
- **Focus**: a session timer and the completed-task log.
- **Goals**: deadline countdowns, a drag-and-drop weekly roadmap, status cards and an editable goal plan (projects, skills, certifications, career goals). Goals past their end date turn Overdue.
- **Flows**: a canvas editor for processes, agent workflows, decisions and architectures, with templates (including an agentic workflow), export to PNG/SVG/JSON, and archiving.
- **Dark mode**: the sun/moon button in the header. It follows your system setting until you pick one.
- **Meetings**: a meeting-minutes template (details, attendance, agenda, discussion, decisions, action items, next steps). Submitted minutes are listed by meeting name, sorted by when they were first submitted, and can be expanded, edited, copied as text or deleted.
- **Guidelines & Shortcuts**: Word, PowerPoint and Excel sections, each with an editable shortcuts table, editable quality checklists (add as many as you like), and reference links.

## Google sign-in and sync

Sign in with Google from the sync menu at the top right to keep everything in a **Work Dashboard** folder in your Google Drive:

- **Dashboard Data** (Sheet): Settings, Links, Daily Tasks, Goals, Goal Plan, Timeline, Calendar Events, Flows, Shortcuts, Checklists and Guide Links tabs. Flows are stored as JSON, so edit them in the dashboard rather than in Sheets.
- **Dashboard Logs** (Sheet): Focus Sessions and Meeting Minutes (one row per meeting; action items are one per line, as `[ ] Task | Owner | Due`).
- **Notes** (Doc).

Changes upload a couple of seconds after you make them, and edits made in Drive load in every 30 seconds. If both sides changed, Drive wins. **Link Google Calendar** on the Calendar panel to show your Google events and to add or delete them from the dashboard.

The site uses the same Google OAuth Client ID as the Personal Dashboard (set in `.github/workflows/deploy.yml`). Both sites live on `https://kash1405.github.io`, so the client's authorised JavaScript origin already covers this one. For local development, paste the Client ID into the sync menu and add `http://localhost:5180` to the client's authorised origins.

## Microsoft Sync

**Microsoft Sync** (in the sync menu, once Google Drive is connected) saves Excel and Word copies of the Drive folder to your computer: `Dashboard Data.xlsx`, `Dashboard Logs.xlsx`, `Notes.docx` and `About this folder.docx`. It saves any pending changes to Drive first, then has Drive convert the files.

- In Chrome or Edge you pick a folder once and later runs overwrite the files there. Pick your OneDrive (for Business) folder and the copies sync to Microsoft 365 / SharePoint.
- Other browsers download the files instead.
- It only copies one way. Edits made to the Office copies are not read back; keep editing in the dashboard or in Google Drive.

## News

`scripts/fetch-news.mjs` builds `public/news.json` from public RSS feeds (TechCrunch, The Verge, Ars Technica, MIT Technology Review, BBC, NYT, The Guardian, and Google News searches limited to established outlets). It ranks stories by feed position and cross-outlet coverage, sorts them into Agentic AI / AI / Technology / Consulting, and drops consumer noise (deals, reviews, games). The deploy workflow runs it every 2 hours, so no news API key is needed. Run `node scripts/fetch-news.mjs` to refresh it locally.

## Development

```bash
npm install
npm run dev        # http://localhost:5180
npm run build
npm run vault      # set a new lock-screen password (rewrites src/lib/vault.data.ts)
```

Pushing to `main` deploys to GitHub Pages through `.github/workflows/deploy.yml`.

Skyline photos are from Wikimedia Commons under CC BY-SA licences; each photo is credited on the page.
