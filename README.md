# Attendance Dashboard

Students, daily attendance marking, monthly reports and CSV export — built for a class, institute or small office.

**Live demo:** https://attendance-dashboard-livid.vercel.app

## Features

- **Dashboard** — today present/absent/late/leave counts, today's %, this-month %, low-attendance warnings (<75%), last-7-days chart
- **Mark Attendance** — date picker, class filter, Present/Absent/Late/Leave toggles, mark-all-present, re-marking a day updates it (no duplicates)
- **Students** — add/edit/delete with search and class filter; roll number is unique; deleting a student removes their attendance
- **Student detail** — month calendar colored by status, totals, month navigation
- **Reports** — monthly per-student summary, low-attendance filter, CSV download
- **Demo mode** — without a database the app runs on seeded in-memory data (12 students, 2 classes, last 14 days) with a clear "Demo mode" badge. With Neon connected the badge switches to "Neon connected" only after a real query succeeds.

**Attendance % rule:** `(present + late) ÷ (present + late + absent)`. Leave is excluded. Dates use the **Asia/Karachi** timezone.

## Stack

Next.js (App Router) · TypeScript · Tailwind CSS · Neon serverless Postgres (`@neondatabase/serverless`). All database access is server-side; the browser never sees `DATABASE_URL`. Queries are parameterized.

## Run locally (demo mode, no database needed)

```bash
npm install
npm run dev
# open http://localhost:3000
```

## Connect Neon (save real data)

1. Create a free project at [neon.tech](https://neon.tech).
2. In the Neon **SQL Editor**, run `schema.sql`, then `seed.sql` (demo students + attendance; safe to re-run).
3. Copy the project **connection string** from the Neon dashboard.
4. Locally: copy `.env.example` to `.env.local` and set `DATABASE_URL=<your connection string>`, then restart `npm run dev`. The badge should read **Neon connected**.
5. On Vercel: Project → Settings → Environment Variables → add `DATABASE_URL` with the same value, then redeploy.

Never commit `.env.local` — it is git-ignored.

## API

| Route | Methods | Purpose |
| --- | --- | --- |
| `/api/students` | GET, POST | List / create students (409 on duplicate roll) |
| `/api/students/[id]` | PUT, DELETE | Update / delete a student (attendance cascades) |
| `/api/attendance?date=YYYY-MM-DD` or `?month=YYYY-MM` | GET | Attendance records |
| `/api/attendance` | POST | Upsert a day's batch `{ date, records: [{ studentId, status }] }` (future dates and invalid statuses rejected) |
| `/api/stats?month=YYYY-MM` | GET | Dashboard + monthly report aggregates |

Every response includes `mode: "demo" | "neon"` so the UI badge stays honest.

## Tests

```bash
npm test        # attendance % math, PKT dates, CSV, validation
npm run build   # production build
```

## Known limits

- No login/roles yet — anyone with the link can edit. Add auth before real institute use.
- Demo-mode writes live in server memory and reset on restart/redeploy.
- One attendance record per student per day (no check-in/check-out times).
