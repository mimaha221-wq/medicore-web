# CHANGES: frontend step F1 (Appointments)

Date: 16 December 2026. `medicore-web` 0.2.0-f1, built on the F0 package. **No backend file was changed**
(checked: `diff -rq` of `medicore/` and `migrations/` against the project-files backend shows no difference).
F2 has NOT been started. Nothing deployed, nothing pushed, every live switch still OFF.

## What the Appointments screen does (all on existing backend routes)

| Feature | Backend route | Notes |
|---|---|---|
| Day list (table on desktop, cards on mobile) | `GET /appointments?date=` | masked names, MR, token, doctor, type, source, status; polls every 30 s |
| Day summary (bookings, confirmed, waiting, seen/no-show) | same list | counted in the browser from the rows shown |
| Week calendar (Mon to Sun) | `GET /appointments?date=` ×7 | the backend lists one date at a time; 7 read-only calls, not audited |
| Filters: status, doctor, date, prev/next/today | `GET /appointments?status=&doctor_id=&date=` | kept in the page address |
| Filter this list (doctor, MR, token) | none | narrows rows already on screen only |
| Approval queue with "why it waits" reasons and count badge | `GET /appointments/queue` | backend order: same-day first |
| Find a patient, then show all their bookings | `GET /patients?phone=` or `?mr=`, `GET /appointments?patient_id=` | search runs only on submit (backend audits each search) |
| Booking details | `GET /appointments/{id}` | only on a click (backend writes an `appointment.view` audit row); never prefetched or polled; after an action the reply is reused instead of re-reading |
| Approve (optional note) / Reject (reason + note) | `POST .../approve`, `.../reject` | only for "pending approval" |
| Cancel for patient / for hospital | `POST .../cancel` | hospital option only for supervisors and admins (backend rule); reason codes from the backend's documented examples |
| Reschedule to a free slot | `GET /appointments/availability`, `POST .../reschedule` | panel switches to the new booking (backend closes the old one) |
| Seen / No-show | `POST .../attendance` | only for confirmed bookings once the slot has started (backend `too_early` rule) |
| New booking: patient → slot → confirm (phone or walk-in) | `GET /patients`, `GET /appointments/availability`, `POST /appointments` | confirmed at once (backend rule); new idempotency key per form; walk-in option ignores minimum notice |
| Loading, empty and error states; every booking error code has an English and Urdu message | | |

## Shown as "Not available yet" (no backend route)

Department names (bookings carry only a department id), the full doctor list and department list (doctors offered are
those already in returned bookings or slots; department codes come from booking rules or can be typed), text search
across all dates, export/print, new patient registration.

## Results (16 Dec 2026, local copy of the 3.5e follow-up backend, development mode, all switches off)

| Check | Result |
|---|---|
| `tsc --noEmit` | 0 errors |
| `next build` | success |
| Vitest: tests/appointments-logic.test.ts (new) | 17 passed, 0 failed, 0 skipped |
| Vitest: tests/appointments-ui.test.tsx (new) | 3 passed, 0 failed, 0 skipped |
| Vitest: tests/bff.test.ts (+2) | 17 passed, 0 failed, 0 skipped |
| Vitest: tests/client.test.ts (+1) | 4 passed, 0 failed, 0 skipped |
| Vitest: tests/session.test.ts | 12 passed, 0 failed, 0 skipped |
| Vitest: tests/i18n.test.ts | 6 passed, 0 failed, 0 skipped |
| Vitest: tests/routes.test.ts | 6 passed, 0 failed, 0 skipped |
| Vitest: tests/components.test.tsx | 5 passed, 0 failed, 0 skipped |
| Vitest: tests/proxy.test.ts | 5 passed, 0 failed, 0 skipped |
| Vitest: tests/roles.test.ts | 2 passed, 0 failed, 0 skipped |
| **Vitest total** | **77 passed, 0 failed, 0 skipped (10 files)** |
| Playwright e2e/appointments.spec.ts (new) | 10 passed, 0 failed, 0 skipped |
| Playwright e2e/smoke.spec.ts (F0) | 7 passed, 0 failed, 0 skipped |
| **Playwright total** | **17 passed, 0 failed, 0 skipped** |

Security and backend checks done in the run:
- Lists never open a booking: 0 detail reads until a click, then exactly 1 (browser test counts requests).
- Receptionist cannot pick "cancel for hospital"; supervisor can (browser tests).
- Proxy still refuses development-only `/availability`, another hospital's path, and a write from another origin (browser test).
- Backend audit log recorded every action (approve, reject, cancel, reschedule, view, patient search) with the staff id.
- `outbound_messages` has 0 rows: no WhatsApp message was queued or sent (demo bookings have no chat).
- WhatsApp sending and reminders read back OFF; all backend switches in `.env` false.

## Files

New: `components/appointments/` AppointmentsScreen, AppointmentList, WeekCalendar, DetailSheet, BookingSheet, SlotPicker,
PatientSearch, Chips; `components/ui/Sheet.tsx`, `components/ui/Select.tsx`; `lib/appointments/logic.ts`, `lib/appointments/api.ts`;
`tests/appointments-logic.test.ts`, `tests/appointments-ui.test.tsx`; `e2e/appointments.spec.ts`, `e2e/helpers.ts`;
`e2e/fixtures/make_pending.py` (development test fixture, see below); `CHANGES-F1.md`.

Changed: `app/[locale]/(app)/appointments/page.tsx` (placeholder → screen); `lib/ui/nav.ts` (appointments no longer a placeholder);
`lib/api/errors.ts` (booking error codes, 422 → "validation"); `components/ui/Button.tsx` (new `dangerGhost` style);
`messages/en.json`, `messages/ur.json` (new `appt` section + booking errors; 320 keys each); `tests/bff.test.ts`, `tests/client.test.ts`,
`tests/i18n.test.ts` (placeholder check now ignores plural text), `tests/setup.ts` (cleanup between tests); `e2e/smoke.spec.ts` (shared helpers;
the placeholder check moved from Appointments to Patients); `package.json` (version 0.2.0-f1); `README.md`.
Dashboard and F0 security code (proxy, session, allowlist, CSP) unchanged.

## Decisions inside F1 (please confirm)

1. Reason choices: reject = doctor_full, wrong_department, duplicate, other; cancel = patient_request, doctor_unavailable, other
   (the backend accepts any short code and documents these as examples).
2. Week view makes 7 list calls (one per day), refreshed every 60 s; day and queue every 30 s.
3. "Reason for visit" on staff bookings is labelled non-clinical (no diagnosis), max 500 characters (backend limit).
4. Test fixture `e2e/fixtures/make_pending.py`: a development-only script that uses the backend's own booking service to create
   waiting bookings like the WhatsApp agent would, so approve/reject can be tested. It refuses to run outside development, changes
   no backend code and links no chat.

## Remaining issues

- The approve/reject browser tests skip themselves if the approval queue is empty; run the fixture first (they did run and pass here).
- The local test database now holds cancelled and rejected dummy bookings from the test runs; they show in the week view.
- Date pickers use the browser's own date format (e.g. 12/21/2026 in an English browser).
- Full-page screenshots show the fixed sidebar and bottom bar cut off; this is a screenshot artefact, not the live layout.

## Final review (16 Dec 2026, 23:16 PKT request)

1. MR-DEMO-1006 "doctor mismatch": not a data error. This patient has two separate bookings on 21 Dec, both GEN:
   09:00 Dr. Demo Ayesha Malik (WhatsApp AI, made by the test fixture) and 14:00 token 2 Dr. Demo Bilal Ahmed (seed, staff).
   The list shows both rows; the details panel showed the 09:00 booking. Database query confirms. The browser test now
   checks that the panel shows the same doctor and time as the clicked row.
2. Different counts between screenshots: the screenshots come from one test run, and the approve and reject tests ran between
   them. Before: 4 waiting in the queue, 21 Dec = 3 confirmed + 1 waiting. Approve turned the 09:00 booking confirmed and reject
   closed the 23 Dec one, so later screenshots show queue 2 and 21 Dec = 4 confirmed + 0 waiting. Also, the day cards count one
   date, while the queue badge counts every date.
3. Queue count: database 2 pending = queue route 2 = list route with status=pending_approval 2. New browser test checks the badge,
   the queue rows and the pending list agree.
4. Layout fixes (frontend only): footer buttons no longer reuse each other (screenshots caught a colour fading from one button to
   another); a booking that is no longer waiting now says "Why it needed staff approval" instead of "Why it waits for approval";
   screenshots are taken with animations off.
