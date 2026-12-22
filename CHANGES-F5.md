# F5: complete Dashboard, month calendar and activity

Version 0.6.0-f5 (was 0.5.0-f4). F5 is finished. **F6 has not been started.** Nothing was deployed or pushed, and there is no git repository.
The backend was not changed: a file-by-file SHA-256 comparison is in backend-regression-F5.md.

## What F5 adds

### Dashboard (`/dashboard`)
The welcome banner with the doctor illustration stays. Below it, the old "Coming next" card and the F0 connection card are replaced by these parts:

| Part | Data it uses (existing routes only) | Notes |
|---|---|---|
| 4 KPI tiles: bookings today, waiting for approval, open handovers, messages not sent | `GET /appointments?date=today`, `GET /appointments/queue`, `GET /whatsapp/handoffs`, `GET /whatsapp/unsent` | Each tile links to its list screen. "Bookings today" counts every booking on today's list, like the F1 day summary "Total". "Not sent" counts only rows staff have not acknowledged, the same rows as the F3 "Not sent" tab. |
| Today's schedule | today's list | Up to 8 bookings, without cancelled, rejected or expired ones; the next booking still to come is marked. Names are masked, as in F1. |
| Next 7 days | 7 list calls (one per date, like the F1 week view) + `GET /closures` | Count per day; closure days are marked; a day opens the F1 day view; a link opens the month view. |
| Today at a glance | today's list | Counts by source (WhatsApp AI / staff / walk-in) and per doctor. Doctors appear only if they have a booking today, because the backend has no doctor list. |
| Recent activity | the lists above, plus `GET /whatsapp/alerts`, `/sending` and `/reminders` for supervisors | Newest first, last 7 days, with All / Bookings / Handovers / WhatsApp filters. It is labelled **"not the full audit log"**, because the backend has no audit-log reader. Items link to list screens only. |
| System status | `GET /booking-policies` (backend reachable); sending/reminders/alerts for supervisors | Shows the real switch state (Off). Receptionists see a note that this is for supervisors and admins. A lock note states that the switches are locked in this frontend. |

Loading shows skeletons. If any core list fails, a "Some dashboard numbers could not be loaded" state appears, with a Try again button. Parts that loaded keep working.

### Month calendar (`/appointments?view=month`)
- This is a new **Month** tab in the F1 Appointments screen, next to Day, Week and Approval queue.
- It shows a Monday-first grid. Each day shows its total and its counts by status (confirmed, pending, done, cancelled). Hospital closures show by name, using the Urdu name in Urdu when the backend has one.
- You can move to the previous or next month, go back to this month, or pick a date. Selecting a day opens the Day view for that date.
- The Status and Doctor filters apply, as they do in the week view.
- **Cost:** the backend lists one date at a time, so a month takes 28 to 31 list calls. For that reason the month view does **not** poll; it refreshes only with "Refresh month". The screen says this.
- If only some days fail, those days show "!" and the rest still load.
- On mobile, each day shows its number, its count and a pending/confirmed dot.

### Not built, because the backend has no route for it
- A full audit-log or activity history.
- A date-range bookings list. A month uses one call per day; a backend `date_from`/`date_to` filter would reduce this to one call, but it is not built and not proposed for F5.
- A doctor or department list.
- Revenue, reports and charts across dates.

## Safety and privacy
- The dashboard and month view make **GET list calls only**. They never open a booking, patient, contact or handover chat, because those detail reads are audited. Browser tests check every BFF request for this.
- Receptionists do not request supervisor-only data (alerts, sending, reminders). A browser test checks this.
- No new BFF route was added: closures were already in the allowlist. No new permissions were added.
- The five live switches stay OFF and the frontend enable lock (`MEDICORE_WEB_ALLOW_ENABLE_SWITCHES=false`) stays ON.
- Both booking approval switches are still read-only in Settings (approval ON, auto-confirm OFF).
- The pre-production requirement from F4 still applies: before production, the pilot approval rule must be enforced server-side.

## Files
Added (7):
- `components/dashboard/DashboardScreen.tsx`: the dashboard, with KPIs, schedule, 7 days, glance, activity and system parts
- `components/appointments/MonthCalendar.tsx`: the month grid
- `lib/dashboard/logic.ts`: pure rules for month grid, closures, schedule, per-doctor/source counts, activity feed, filters and links
- `lib/dashboard/api.ts`: the closures query (read-only, not audited)
- `tests/dashboard-logic.test.ts`: 13 tests
- `tests/dashboard-ui.test.tsx`: 6 tests
- `e2e/dashboard.spec.ts`: 9 browser tests

Changed (8):
- `app/[locale]/(app)/dashboard/page.tsx`: renders the banner plus the dashboard; the "Coming next" and connection cards were removed.
- `components/appointments/AppointmentsScreen.tsx`: adds the Month tab and month navigation and filters. On phones the queue tab shows the short label "Queue" so all 4 tabs fit.
- `lib/appointments/api.ts`: `useWeek` gains an optional `poll` argument, defaulting to 60 s as before, so the month view can pass `false`.
- `messages/en.json`, `messages/ur.json`: added 84 keys per language (`home.*`, `appt.month.*`, `appt.views.month`, `appt.views.queueShort`); removed the 2 stale "Coming next" keys; changed none.
- `e2e/smoke.spec.ts`: 3 deliberate updates.
  - The "Coming next" text checks are replaced by checks for the new dashboard.
  - The mobile "More" button is matched exactly, because the dashboard now also has a "Show 28 more" button.
- `README.md`: updated test counts and folders.
- `package.json`: version 0.6.0-f5.

Removed (1):
- `components/pages/ConnectionCard.tsx`: its job is now done by the System status card, which still shows "Connected to the MediCore backend".

## Tests
- `npx tsc --noEmit`: 0 errors. `next build`: OK.

### Vitest: 149 passed, 0 failed, 0 skipped (18 files)
| File | Passed | Failed | Skipped |
|---|---|---|---|
| tests/appointments-logic.test.ts | 17 | 0 | 0 |
| tests/appointments-ui.test.tsx | 3 | 0 | 0 |
| tests/bff.test.ts | 17 | 0 | 0 |
| tests/client.test.ts | 4 | 0 | 0 |
| tests/components.test.tsx | 5 | 0 | 0 |
| tests/dashboard-logic.test.ts | 13 | 0 | 0 |
| tests/dashboard-ui.test.tsx | 6 | 0 | 0 |
| tests/handovers-logic.test.ts | 15 | 0 | 0 |
| tests/handovers-ui.test.tsx | 2 | 0 | 0 |
| tests/i18n.test.ts | 6 | 0 | 0 |
| tests/proxy.test.ts | 5 | 0 | 0 |
| tests/roles.test.ts | 2 | 0 | 0 |
| tests/routes.test.ts | 6 | 0 | 0 |
| tests/session.test.ts | 12 | 0 | 0 |
| tests/settings-logic.test.ts | 12 | 0 | 0 |
| tests/settings-ui.test.tsx | 4 | 0 | 0 |
| tests/whatsapp-logic.test.ts | 16 | 0 | 0 |
| tests/whatsapp-ui.test.tsx | 4 | 0 | 0 |

### Playwright: 56 passed, 0 failed, 0 skipped (6 files), full suite via the runner, Chrome, 2.1 min
| File | Passed | Failed | Skipped |
|---|---|---|---|
| e2e/appointments.spec.ts | 10 | 0 | 0 |
| e2e/dashboard.spec.ts | 9 | 0 | 0 |
| e2e/handovers.spec.ts | 10 | 0 | 0 |
| e2e/settings.spec.ts | 8 | 0 | 0 |
| e2e/smoke.spec.ts | 7 | 0 | 0 |
| e2e/whatsapp.spec.ts | 12 | 0 | 0 |
- Backend: see backend-regression-F5.md.

The F1 browser tests create, approve, reject and cancel dummy bookings for the MR-DEMO test patients in the local development database. They did the same in F1 to F4, so the local demo counts change between runs. No real data was used and no message was sent.

## Screenshots (screenshots-F5/, from the real app on the local backend)
| File | Shows |
|---|---|
| F5-01 | Supervisor dashboard, English, 1440 px |
| F5-02 | Receptionist dashboard, English |
| F5-03 | Activity feed filtered to handovers |
| F5-04 | Month view, English, 1440 px |
| F5-05 | Error and loading states (queue forced to fail, handovers delayed) |
| F5-06 | Dashboard, Urdu |
| F5-07 | Month view, Urdu |
| F5-08 | Dashboard, mobile 390 px, en and ur |
| F5-09 | Month view, mobile 390 px, en and ur |
| F5-10 | Dashboard, tablet 820 px, en and ur |
| F5-11 | Month view, tablet 820 px, en and ur |
