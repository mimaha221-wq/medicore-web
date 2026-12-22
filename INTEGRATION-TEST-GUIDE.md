# MediCore web: integration-test guide (F6)

This guide is for SAIF's full integration test of the staff dashboard against the existing backend,
before any deployment decision. Everything here runs on **one local development machine**, with
**synthetic (dummy) data only**. Nothing in this guide deploys anything, pushes code, contacts Meta,
or sends a WhatsApp message.

> **Never run any of this against production, a shared server, or a database that holds real patients.**
> The test fixtures refuse to run unless `MEDICORE_ENV=development`, both database URLs point at this
> machine (localhost / 127.0.0.1 / a local socket) and every live switch is off.

## 1. What you need

| Tool | Version used for F6 | Notes |
|---|---|---|
| Node.js | 22 (tested on 22.23) | for the dashboard |
| Python | 3.11+ (tested on 3.13) | for the backend |
| PostgreSQL | 16 | Docker (`docker compose up -d` in the backend folder) or a local install |
| Google Chrome | any current | Playwright drives your installed Chrome (`E2E_CHANNEL=chrome`) |
| `psql` | 16 | the browser tests count audit rows with read-only `SELECT`s |

## 2. Start the backend (development mode, all switches off)

From the backend folder (`medicore-ai`), following its README "Setup":

```bash
python -m venv .venv && source .venv/bin/activate
pip install -e ".[dev]"
cp .env.example .env            # keep MEDICORE_ENV=development and every switch false
docker compose up -d            # or run docker/postgres-init.sql on your own PostgreSQL 16
alembic upgrade head
python -m medicore.db.seed      # synthetic demo data; prints the demo hospital id
uvicorn medicore.main:app --host 127.0.0.1 --port 8000
```

Check that these five stay **false** in `.env` for the whole test:
`MEDICORE_WHATSAPP_ENABLED`, `MEDICORE_BOOKING_AGENT_ENABLED`, `MEDICORE_REMINDERS_ENABLED`,
`MEDICORE_WHATSAPP_ALLOW_REAL_META`, `MEDICORE_ENGLISH_TEMPLATE_FALLBACK_ALLOWED`.

Write down the two demo hospital ids (the seed makes a main demo hospital and a second one, used for
cross-hospital checks):

```bash
psql "<owner database URL>" -Atc "select id, name from hospitals order by created_at"
```

## 3. Start the dashboard

From the `medicore-web` folder:

```bash
cp .env.example .env.local
#   MEDICORE_WEB_SESSION_SECRET=<openssl rand -base64 48>
#   MEDICORE_WEB_DEV_SIGNIN=true
#   MEDICORE_WEB_COOKIE_SECURE=false        (plain http on localhost only)
#   MEDICORE_WEB_ALLOW_ENABLE_SWITCHES=false (leave it false)
npm ci
npm run build && npm run start          # http://localhost:3000
```

## 4. Automated checks

```bash
npm run typecheck
npm test                                # 187 unit tests in 23 files, no backend needed
```

Browser tests (78 tests in 9 files, including the accessibility, layout, header, session and offline checks in e2e/quality.spec.ts) need the backend and the dashboard running. One command makes all
the dummy data and tokens and runs them:

```bash
source <backend>/.venv/bin/activate
BACKEND_DIR=<backend folder> DEMO_HOSPITAL=<main demo id> OTHER_HOSPITAL=<second demo id> \
E2E_PGHOST=localhost E2E_PGUSER=postgres E2E_PGDATABASE=medicore \
  scripts/e2e-local.sh
```

- `E2E_PG*` tell the tests how to reach the local database with `psql` (a superuser, or the owner
  role, so counts are not limited by row-level security). They only run `SELECT`.
- Screenshots go to `e2e-results/` (or `E2E_SHOTS`). Fixture output (ids, never tokens) goes to
  `e2e-results/work/`. Tokens live only in the environment of that one run and last 12 hours.
- Run one file: `scripts/e2e-local.sh e2e/doctors.spec.ts`.

### What the fixtures create

| Fixture | Where | What |
|---|---|---|
| `make_pending.py` | main demo hospital | waiting (AI) bookings for demo patients, for approve/reject |
| `make_handoffs.py --reset` | main demo hospital | 5 dummy WhatsApp chats handed to staff |
| `make_whatsapp.py --reset` | both demo hospitals | dummy "not sent" rows and one raised alert |
| `make_whatsapp.py --sandbox` | NEW sandbox hospital | for steps with no undo (template record, contact link, desk consent) |
| `make_settings.py --sandbox` | NEW sandbox hospital | booking-rule changes (department rules cannot be removed) |
| `make_doctors.py --sandbox` | NEW sandbox hospital | 1 dummy doctor (dept E2EDOC, 09:00-13:00 daily), 2 dummy patients, 2 bookings 3 days ahead |

Every sandbox is a new synthetic hospital per run. Old sandboxes can be left in the dev database or
removed by recreating the database. None of them has a WhatsApp number, so nothing can be sent.

### Steps that cannot be undone (sandbox only)

| Step | Why it cannot be undone | Where it is tested |
|---|---|---|
| Cancel a clinic sitting | the backend has no "restore sitting" route | doctors sandbox only, after typing the date |
| Leave / closure / sitting with "also cancel bookings" | cancelled bookings stay cancelled | doctors sandbox only, after typing the date |
| Record a Meta template approval, link a contact, desk consent | no undo route | WhatsApp sandbox only |
| Department booking rule | no delete route | settings sandbox only |

## 5. Manual checks, screen by screen

Sign in at `http://localhost:3000` with a token from the backend folder:
`python scripts/dev_token.py --hospital <id> --role receptionist|supervisor|admin --staff <name> --minutes 720`.
Check each screen in English and in اردو (top bar), on a desktop window, a tablet width (about 820 px)
and a phone width (about 390 px; browser developer tools, device toolbar).

| # | Screen | Role | Check |
|---|---|---|---|
| 1 | Sign-in | any | the token never appears in the page, the address or `document.cookie`; sign out clears the session |
| 2 | Dashboard | receptionist, supervisor | KPIs match Appointments/Handovers/WhatsApp; switches all Off; activity says "not the full audit log" |
| 3 | Appointments: day, week, month, queue | receptionist | new booking for a demo patient; approve/reject a waiting booking; cancel/reschedule your own dummy booking |
| 4 | Staff handovers | receptionist, supervisor | claim, reply (dummy text), release, close; urgent ones show the red safety notice |
| 5 | WhatsApp agent | supervisor, admin | 6 tabs load; "switch on" buttons are locked; nothing shows as sent |
| 6 | Settings | admin | booking approval ON and auto-confirm OFF are read-only; other rules save only after you press Save |
| 7 | **Patients** (F6) | receptionist | search by mobile (03xx...) and by MR number; typing alone does not search; open a record; bookings link to their day; "Book for this patient" |
| 8 | **Doctors & schedules** (F6) | receptionist | doctor from the list (doctors with bookings in the next 7 days) or by department code (GEN, PED, ...); timetable and leave are read-only; no "Cancel a clinic sitting" card |
| 9 | Doctors & schedules | admin, **sandbox hospital token only** | add clinic hours, then remove them |
| 10 | Doctors & schedules | supervisor, **sandbox hospital token only** | add leave (without "also cancel"), remove it; add and remove a closure; an unknown department code is refused; cancel a sitting only after typing the date |
| 11 | Reports, Audit logs | any | say "Not available yet": the backend has no route |

For rows 9 and 10, make a sandbox first (`python <medicore-web>/e2e/fixtures/make_doctors.py --sandbox`)
and sign in with a token for the printed hospital id. **Do not** test timetable, leave, closure or sitting
changes on the main demo hospital.

## 6. Safety checks after testing

Run these against the LOCAL database (owner or superuser):

```sql
select status, count(*) from outbound_messages group by 1;            -- expect no 'sent' rows
select count(*) from hospital_whatsapp_sending where sending_enabled;   -- expect 0
select count(*) from booking_policies where not approval_required or auto_confirm_enabled; -- expect 0
select action, count(*) from audit_logs where action like 'patient.%' group by 1; -- one row per search / record you opened
```

And check that `.env` still has every live switch false and `.env.local` still has
`MEDICORE_WEB_ALLOW_ENABLE_SWITCHES=false`.

## 7. Findings template

Copy one block per finding:

```
ID:            F6-IT-01
Screen / role: Doctors & schedules / supervisor (sandbox hospital)
Language / size: Urdu, phone 390 px
Steps:         1. ...  2. ...  3. ...
Expected:      ...
Actual:        ...
Screenshot:    ...
Severity:      blocker / major / minor / wording
Data used:     dummy only (sandbox <id>)
```

## 8. Known limits (backend has no route, so the dashboard shows "Not available yet")

Search by name, patient registration and editing, a full doctor or department list, adding or editing
doctors, doctor profiles and fees, restoring a cancelled sitting, the leave reason in the list, the
audit-log reader and reports. These need planned backend steps; F6 did not change the backend.
