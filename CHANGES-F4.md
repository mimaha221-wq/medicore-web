# CHANGES: frontend step F4 (Settings)

Date: 17 December 2026. `medicore-web` 0.5.0-f4, built on the approved F3 package (with its final corrections).
**No backend file was changed** (see "Backend diff" below). F5 has NOT been started. Nothing deployed, nothing pushed,
all five live switches OFF, the frontend enable lock (`MEDICORE_WEB_ALLOW_ENABLE_SWITCHES=false`) still on.

## What the backend supports (inspected before coding)

Settings-type routes in the approved backend (all already in the BFF allowlist since F0; no route was added):

| Route | Role (backend) | Fields | Used in Settings |
|---|---|---|---|
| `GET /booking-policies` | receptionist | per hospital (department_code null) and per department: approval_required, auto_confirm_enabled, hold_minutes 2–60, min_notice_minutes 0–10080, horizon_days 1–180, max_active_per_phone_per_day 1–20, offer_count 1–10 | Booking rules (read) |
| `PUT /booking-policies` | admin | the same; creates or replaces one set; audited `policy.update` with before/after; 404 for an unknown department code; **no delete route** | Booking rules (edit, add department rules) |
| `GET / PUT /whatsapp/handoff-settings` | supervisor / admin | timeout_minutes 5–60, desk_hours | Staff handovers (the F2 settings card, reused unchanged) |
| `GET /whatsapp/sending` | supervisor | enabled, global_enabled (= MEDICORE_WHATSAPP_ENABLED), ready, missing, last change | WhatsApp and reminders, Security and system (read) |
| `GET /whatsapp/reminders` | supervisor | enabled, global_enabled (= MEDICORE_REMINDERS_ENABLED), english_template_fallback, fallback_allowed (= MEDICORE_ENGLISH_TEMPLATE_FALLBACK_ALLOWED), evening_time, quiet hours | WhatsApp and reminders, Security and system (read) |

Not supported by any backend route (so not built, listed on the screen under "Not available yet"): hospital profile
(name, address, logo, contact), staff accounts / invitations / role changes, a department list, passwords and two-step
sign-in, personal notification preferences, an audit-log reader, hospital time zone and default language (stored, but not
exposed). MEDICORE_BOOKING_AGENT_ENABLED and MEDICORE_WHATSAPP_ALLOW_REAL_META are not reported by any route, so the screen
says "Not reported by the backend" instead of showing a value. Hospital closures and doctor schedules have routes but belong
to Doctors & departments (a later step); they are not part of Settings.

## The Settings screen

Sections (a section list on the left from 1024 px, a scrollable strip above that):

1. **Booking rules** (everyone reads; only admins edit). Hospital-wide rules first, then department rules.
   Edit opens a side panel with the five numbers (checked against the backend's limits; the backend checks again);
   "Review changes" is disabled until something valid changes; a confirmation lists each change (old → new) before the PUT.
   **Add department rules**: department code + the five numbers; a warning that department rules cannot be removed
   (no delete route) and a required "I understand" box before saving; an unknown code shows the backend's refusal and
   nothing is saved; a code that already has rules is caught before sending.
   **"Staff approve every AI booking" and "Auto-confirm returning patients" are locked** (display-only switches): the PUT
   always sends the values the backend already has. This keeps the 6 Dec 2026 pilot decision (staff approve every AI booking).
   (SAIF chose "Keep both locked" on 17 Dec 2026, 21:23 PKT.)
2. **Staff handovers** (supervisor+): the existing F2 settings card (supervisor read, admin edit with confirmation).
3. **WhatsApp and reminders** (supervisor+): sending, reminders and English fallback as locked display switches with
   readiness, reminder time, quiet hours, last switch change; "Turn on · Locked" button; links to the WhatsApp agent
   overview and to reminder timing (H5: timing stays in the F3 Reminders tab). Nothing is changed from Settings.
4. **Your access and roles**: staff id, role, session end (Pakistan time) and minutes left; a table of what each role may do,
   taken from the backend's route rules (information only; the backend checks every call).
5. **Language and region**: English / اردو switch (Urdu right to left), Pakistan time (UTC+5), date formats used, patient chat
   languages (English, Urdu, Roman Urdu).
6. **Security and system**: backend connection, the dashboard enable lock (read on the server), the five server live switches
   (3 reported by the backend, 2 "Not reported"), and the protections the dashboard uses (encrypted http-only session cookie,
   token never in the browser, CSRF header and route allowlist, hospital from the session, backend role checks, audit log).
7. **Not available yet**: the list above. No buttons for any of it.

States: loading skeletons, error with Try again, empty, validation messages, success banners only after the backend answered.

Other change: the Patients and Doctors placeholders said "built in step F4"; they now say "built in a later step, after review
and approval" (F4 is Settings).

## Results (17 Dec 2026, local copy of the unchanged backend, development mode, all switches off)

| Check | Result |
|---|---|
| `tsc --noEmit` | 0 errors |
| `next build` | success |
| Vitest tests/settings-logic.test.ts (new) | 12 passed, 0 failed, 0 skipped |
| Vitest tests/settings-ui.test.tsx (new) | 4 passed, 0 failed, 0 skipped |
| Vitest tests/whatsapp-logic.test.ts | 16 passed, 0 failed, 0 skipped |
| Vitest tests/whatsapp-ui.test.tsx | 4 passed, 0 failed, 0 skipped |
| Vitest tests/handovers-logic.test.ts | 15 passed, 0 failed, 0 skipped |
| Vitest tests/handovers-ui.test.tsx | 2 passed, 0 failed, 0 skipped |
| Vitest tests/appointments-logic.test.ts | 17 passed, 0 failed, 0 skipped |
| Vitest tests/appointments-ui.test.tsx | 3 passed, 0 failed, 0 skipped |
| Vitest tests/bff.test.ts | 17 passed, 0 failed, 0 skipped |
| Vitest tests/client.test.ts | 4 passed, 0 failed, 0 skipped |
| Vitest tests/components.test.tsx | 5 passed, 0 failed, 0 skipped |
| Vitest tests/i18n.test.ts (en/ur parity, Urdu script) | 6 passed, 0 failed, 0 skipped |
| Vitest tests/proxy.test.ts | 5 passed, 0 failed, 0 skipped |
| Vitest tests/roles.test.ts | 2 passed, 0 failed, 0 skipped |
| Vitest tests/routes.test.ts (55 routes, 3 locked) | 6 passed, 0 failed, 0 skipped |
| Vitest tests/session.test.ts | 12 passed, 0 failed, 0 skipped |
| **Vitest total** | **130 passed, 0 failed, 0 skipped (16 files)** |
| Playwright e2e/settings.spec.ts (new) | 8 passed, 0 failed, 0 skipped |
| Playwright e2e/whatsapp.spec.ts (F3) | 12 passed, 0 failed, 0 skipped |
| Playwright e2e/handovers.spec.ts (F2) | 10 passed, 0 failed, 0 skipped |
| Playwright e2e/appointments.spec.ts (F1) | 10 passed, 0 failed, 0 skipped (approve and reject ran) |
| Playwright e2e/smoke.spec.ts (F0) | 7 passed, 0 failed, 0 skipped |
| **Playwright total** | **47 passed, 0 failed, 0 skipped** |
| Backend full suite (unchanged backend, fresh copy without the dev `.env`) | **2157 passed, 0 failed, 0 skipped (60 files)**; per file in `backend-regression-F4.md` |
| Backend diff (file by file, SHA-256) | **212 of 212 files identical** to the approved backend; list in `backend-regression-F4.md` |

Failures found and fixed during F4 (none hidden): 1) Urdu unit labels that were only "{n}" failed the Urdu-script test →
now "{n} بکنگز" / "{n} سلاٹ". 2) Settings at 390 px scrolled sideways (the section strip, then the role table's screen-reader
label) → `min-w-0` on the section list, `relative` on the table wrapper, tighter phone padding. 3) The F4 browser test flagged
the backend's 404 for the unknown department code; that refusal is caused on purpose, so the test now allows exactly that one.

What the 8 new browser tests check (real backend, dummy data):
1. Receptionist: values equal the API; no Edit or Add; handover and WhatsApp sections hidden; sidebar shows Settings as the
   current page; enable lock shown On; the backend refuses booking-rule and handover-setting changes (403).
2. Supervisor: all six WhatsApp values from the API are false and shown as locked switches; reminder time and quiet hours equal
   the API; five server switches listed (3 Off, 2 "Not reported by the backend"); the 3 enable routes return 403
   `switch_locked_by_frontend`; a booking-rule PUT returns 403; no Edit buttons.
3. Admin, demo hospital: both pilot switches are disabled in the editor; Review is disabled with no change and with 61 minutes;
   Cancel on the confirmation and on the panel sends **no** write request and the rules are unchanged.
4. Admin, disposable settings hospital: hold time 10 → 12 saved (confirmation shows the change), backend shows 12 with approval
   still on and auto-confirm still off, then 12 → 10 restored; unknown code NOPE refused (box required first), nothing saved;
   E2EDEPT added with horizon 7 after the warning and box; a second E2EDEPT is caught before sending; exactly 4 PUTs.
5. Tenant isolation: the app's rules equal the backend's for the session hospital; the demo admin token gets 403 for the other
   demo hospital and for the sandbox; the sandbox's department never appears in the demo hospital.
6. Dashboard (F0) connection card still loads.
7. 390, 820 and 1440 px: no sideways scrolling.
8. Urdu: language switch goes to /ur/settings, `dir="rtl"`, Urdu headings, no sideways scrolling on desktop and phone.

## Screenshots (`screenshots-F4/`, real app, local backend, dummy data)

F4-01 admin desktop (full page), F4-02 edit confirmation, F4-03 add-department confirmation with warning, F4-04 after saving in the
disposable hospital, F4-05 receptionist, F4-06 supervisor, F4-07 tablet 820 px, F4-08 phone 390 px (full page), F4-09 Urdu desktop
(full page), F4-10 Urdu phone.

## Files

New:
- `components/settings/SettingsScreen.tsx`, `BookingRulesCard.tsx`, `StatusCards.tsx` (WhatsApp, access, region, system, not available)
- `lib/settings/logic.ts` (limits copied from the backend, form checks, PUT body that keeps the locked flags, change list,
  sections by role, role table), `lib/settings/api.ts` (React Query hooks; same cache key as the dashboard card)
- `tests/settings-logic.test.ts`, `tests/settings-ui.test.tsx`, `e2e/settings.spec.ts`
- `e2e/fixtures/make_settings.py` (development-only fixture, below)
- `CHANGES-F4.md`, `backend-regression-F4.md`

Changed:
- `app/[locale]/(app)/settings/page.tsx` (placeholder → screen; passes roles, staff id, session end and the server's lock state;
  never the token)
- `lib/ui/nav.ts` (Settings no longer a placeholder; Patients and Doctors placeholders say "later step")
- `components/pages/SectionPlaceholder.tsx` ("later step" text)
- `messages/en.json`, `messages/ur.json` (new `settings` section and `placeholder.buildsLater`; 150 keys added in each, none
  changed or removed)
- `e2e/smoke.spec.ts` (F0: expects the new placeholder text instead of "step F4")
- `package.json` (0.5.0-f4), `README.md`

Unchanged: backend, BFF proxy and allowlist, session, CSRF, CSP, sign-in, dashboard, F1, F2 and F3 screens.

## Test fixture (`e2e/fixtures/make_settings.py`)

Refuses unless `MEDICORE_ENV=development`, both database URLs are localhost and all five live switches are false. `--sandbox`
creates a new hospital "E2E settings sandbox <tag> (synthetic)" with default booking rules and one dummy department E2EDEPT
(takes no appointments, no doctors). Department rules can never be removed, so they are only ever added there.
Each browser run makes a new one.

## Remaining issues / notes

- The two pilot switches are locked by the frontend only (like the F0 enable lock, but without a server-side proxy check):
  an admin calling the backend directly could still change them. SAIF chose to keep both locked (17 Dec 2026).
- Session end shows the staff token's expiry; dev tokens are limited by the backend to 720 minutes.
- The handover settings in the demo hospital show "Last changed by dev-admin-1": the F2 browser test edits and restores them.

## Safety checks after all runs

0 messages sent, delivered or read; all five `.env` switches false; `MEDICORE_WEB_ALLOW_ENABLE_SWITCHES=false` (Settings shows
the lock On); the 3 enable routes still refused by the app (403 `switch_locked_by_frontend`, tested); staff approval ON and
auto-confirm OFF in every booking-rule row of every hospital; demo hospital booking rules unchanged; department rules only in
disposable `e2e-settings-*` hospitals. Details in `backend-regression-F4.md`. Nothing deployed or pushed. F5 not started.

## Security limitation: the pilot booking lock is frontend-only (must be fixed before production)

SAIF's decision (17 Dec 2026): keep both booking switches locked. "Staff must approve AI bookings" is shown ON and
"Auto-confirm returning patients" OFF, both as read-only switches, and the Settings screen always saves them with the
values already stored. Admins cannot change either from this screen. The other five booking rules stay editable.

**Limitation:** this lock exists only in the dashboard. The backend's `PUT /booking-policies` (admin) still accepts
`approval_required: false` and `auto_confirm_enabled: true`, so an admin who calls the backend directly (outside this
dashboard) could still turn staff approval off. The F4 backend was deliberately NOT changed.

**Required before any production deployment:** enforce the 6 Dec 2026 pilot approval rule server-side, in the backend
(for example, refuse those two values while the pilot rule is in force, with tests). This needs its own planned and
approved backend step.
