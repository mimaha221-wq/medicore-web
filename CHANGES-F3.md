# CHANGES: frontend step F3 (WhatsApp Agent screen)

Date: 17 December 2026 (final corrections at the end). `medicore-web` 0.4.0-f3, built on the approved F2 package. **No backend file was changed**
(checked with `diff -rq` of the whole local backend against `/mnt/project-files/agent1-receptionist/medicore-ai/`, before and
after the work: no difference). F4 has NOT been started. Nothing deployed, nothing pushed, every live switch still OFF,
the frontend enable lock is still active.

Approved decisions used: H1 admin wording approval/withdrawal, Meta template status and reminder timing (with confirmation
dialogs; the backend audits them); H2 supervisors link contacts and record desk consent (explicit confirmation, in-person
consent checkbox); H3 contact panel in handover detail and Not sent rows, loaded only after a click; H4 development-only fixture;
H5 reminder timing in the Reminders tab.

## Backend routes used (all 23 in `medicore/api/staff_whatsapp.py`; all were already in the BFF allowlist since F0)

| Route | Minimum role (backend) | Where in the screen |
|---|---|---|
| `GET /whatsapp/sending` | supervisor | Overview: sending switch, last change, pause reason |
| `POST /whatsapp/sending/enable` | admin | **Not called.** Locked by the frontend (`switch_locked_by_frontend`, 403); button shows "Turn sending on · Locked" |
| `POST /whatsapp/sending/disable` | supervisor | Overview: "Pause sending" (reason list, confirmation) |
| `GET /whatsapp/readiness` | supervisor | Overview: readiness card and missing items |
| `GET /whatsapp/unsent` | receptionist | Not sent tab (status, reason, purpose filters; "show acknowledged") |
| `POST /whatsapp/unsent/{id}/acknowledge` | supervisor | Not sent rows: Acknowledge (confirmation) |
| `GET /whatsapp/skipped-replies` | receptionist | Not sent tab: "Skipped replies" view |
| `GET /whatsapp/alerts` | supervisor | Alerts tab and Overview count |
| `POST /whatsapp/alerts/{id}/acknowledge` | supervisor | Alerts tab: Acknowledge (confirmation) |
| `GET /whatsapp/wording` | supervisor | Wording tab (28 items × en/ur/ur-Latn, DRAFT preview) |
| `POST /whatsapp/wording/approve` | admin | Wording tab: Approve (checkbox confirmation; legal box only where the backend needs it; red warning for safety items) |
| `POST /whatsapp/wording/revoke` | admin | Wording tab: Withdraw (confirmation) |
| `GET /whatsapp/templates` | supervisor | Templates tab |
| `POST /whatsapp/templates/register` | admin | Templates tab: "Record Meta approval", offered only on templates that are not registered yet (warning: cannot be undone) |
| `POST /whatsapp/templates/meta-status` | admin | Templates tab: "Record Meta status" (paused, disabled, rejected, etc.) |
| `GET /whatsapp/reminders` | supervisor | Reminders tab |
| `POST /whatsapp/reminders/enable` | admin | **Not called.** Locked by the frontend |
| `POST /whatsapp/reminders/disable` | supervisor | Reminders tab: "Pause reminders" |
| `POST /whatsapp/reminders/english-fallback` | admin | **Not called.** Locked by the frontend (it can only switch fallback on) |
| `PUT /whatsapp/reminders/timing` | admin | Reminders tab: timing card (H5; moved here from the Settings placeholder) |
| `GET /whatsapp/conversations/{id}/contact` | supervisor | Contact panel: only after "Show contact" is clicked (the backend creates preference rows on read) |
| `POST /whatsapp/consent/link` | supervisor | Contact panel: link to a patient found by MR/phone search (warning: cannot be undone) |
| `POST /whatsapp/consent/desk` | supervisor | Contact panel: desk opt-in (template language) or opt-out (DRAFT wording notice, in-person checkbox) |

Every call goes through the existing BFF (`/api/bff/*`): allowlist, session hospital id, CSRF header, staff token never in the
browser. No route, field or permission was added. Buttons a role cannot use are hidden; the backend still refuses them (tested).

## The screen

- Tabs: **Overview, Not sent, Wording, Templates, Reminders, Alerts**. A receptionist sees only Not sent (backend allows only the
  two read lists to receptionists); supervisors and admins see all six. `?tab=` deep link.
- Overview: 5 summary cards from real API data (not sent, open alerts, sending, reminders, readiness), sending card, readiness card.
- Not sent: table from 1024 px, cards below; counts by status; Open appointment (F1 detail panel), Contact (supervisor), Acknowledge.
- Wording: filters (language, approved/not approved, safety only), counts, groups per item, DRAFT preview text with `dir="auto"`.
- Templates: per purpose and language: registered, usable or the backend's problem code, Meta name/language.
- Reminders: switches (read only), timing card, missing items.
- Alerts: open and acknowledged alerts, acknowledge.
- Contact panel also in the F2 handover detail (supervisor branch, after "Check linked patient").
- Lock banner: "Switching sending, reminders or English fallback ON is locked in this app."
- "Not available yet" note (no backend route): conversation list, history of switch changes, audit-log reader.
- English and Urdu (RTL) for every text; 23 new backend error codes have messages in both languages.

## Results (17 Dec 2026, local copy of the unchanged 3.5e follow-up backend, development mode, all switches off)

| Check | Result |
|---|---|
| `tsc --noEmit` | 0 errors |
| `next build` | success |
| Vitest tests/whatsapp-logic.test.ts (new) | 15 passed, 0 failed, 0 skipped |
| Vitest tests/whatsapp-ui.test.tsx (new) | 4 passed, 0 failed, 0 skipped |
| Vitest tests/handovers-logic.test.ts (F2) | 15 passed, 0 failed, 0 skipped |
| Vitest tests/handovers-ui.test.tsx (F2) | 2 passed, 0 failed, 0 skipped |
| Vitest tests/appointments-logic.test.ts (F1) | 17 passed, 0 failed, 0 skipped |
| Vitest tests/appointments-ui.test.tsx (F1) | 3 passed, 0 failed, 0 skipped |
| Vitest tests/bff.test.ts | 17 passed, 0 failed, 0 skipped |
| Vitest tests/client.test.ts | 4 passed, 0 failed, 0 skipped |
| Vitest tests/components.test.tsx | 5 passed, 0 failed, 0 skipped |
| Vitest tests/i18n.test.ts (en/ur key parity incl. new section) | 6 passed, 0 failed, 0 skipped |
| Vitest tests/proxy.test.ts | 5 passed, 0 failed, 0 skipped |
| Vitest tests/roles.test.ts | 2 passed, 0 failed, 0 skipped |
| Vitest tests/routes.test.ts (55 routes, 3 locked) | 6 passed, 0 failed, 0 skipped |
| Vitest tests/session.test.ts | 12 passed, 0 failed, 0 skipped |
| **Vitest total** | **113 passed, 0 failed, 0 skipped (14 files)** |
| Playwright e2e/whatsapp.spec.ts (new) | 12 passed, 0 failed, 0 skipped |
| Playwright e2e/handovers.spec.ts (F2, re-run) | 10 passed, 0 failed, 0 skipped |
| Playwright e2e/appointments.spec.ts (F1, re-run) | 10 passed, 0 failed, 0 skipped (approve and reject ran) |
| Playwright e2e/smoke.spec.ts (F0, re-run) | 7 passed, 0 failed, 0 skipped |
| **Playwright total** | **39 passed, 0 failed, 0 skipped**, in two full consecutive runs |
| Backend full suite (unchanged backend, fresh copy without the dev `.env`) | **2157 passed, 0 failed, 0 skipped (60 files)**; per file in `backend-regression-F3.md` |

What the 12 new browser tests check (real backend, dummy data only):
1. Overview counts equal the API; the 3 enable routes return 403 `switch_locked_by_frontend` through the app; locked buttons are disabled.
2. Receptionist: only the Not sent tab; backend refuses alerts, wording, sending (403).
3. Supervisor: filters, acknowledge a fixture row (confirmation), skipped replies, acknowledge alert; wording, templates and
   timing are read only (no approve, register or save buttons) and the backend refuses a supervisor approval or timing change (403).
4. Contact panel: no contact request before the click (network checked), one after; no phone number on the page.
5. Sandbox admin: approve then withdraw the non-safety item **greeting** only; legal box shown only for items that need it;
   backend 422/409 shown; afterwards no active approval remains. No safety-critical item (emergency, self_harm,
   clinical_boundary) is ever approved.
6. Sandbox admin: record Meta approval of `appointment_reminder/en`, then status PAUSED (template ends switched off).
7. Sandbox admin: timing 17:30 saved then put back to 18:00; evening time inside quiet hours refused (422); pause reminders and
   sending with reason Maintenance (both stay off).
8. Sandbox supervisor: link the synthetic contact to the synthetic patient, desk opt-in (Urdu template language), then desk opt-out.
9. Tenant isolation: acknowledging the other test hospital's unsent row and reading its chat contact both return 404 through the
   app; the other hospital's rows never appear in lists; a non-UUID path is refused; a hospital A token on hospital B's backend path returns 403.
10. Handover detail: consent actions appear only for supervisors.
11. Phone 390 px and tablet 820 px: no sideways scrolling on any tab.
12. Urdu: `dir="rtl"`, Urdu headings and tab names.

## Safety checks after all runs, including the backend suite (local database, dummy data)

- `outbound_messages`: failed 22, queued 28, skipped 55, uncertain 22; **0 rows with status sent, delivered or read**. Fixture rows are only skipped, failed or uncertain. The 28 queued rows (16 staff replies, 12 follow-up templates) come from
  the F2 handover browser tests, re-run with F3; they stay in the local outbox because sending is off and no worker runs.
- `hospital_whatsapp_sending`: 8 rows, only for disposable sandbox hospitals, all with sending, reminders and English fallback
  **false** (paused with reason maintenance by the test). No row for the demo hospital or the other test hospital.
- `reply_wording_approvals`: 0 active; all rows are greeting approve/withdraw in sandbox hospitals.
- `message_templates`: only `appointment_reminder/en` in sandbox hospitals, all paused.
- Demo hospital reminder timing unchanged (18:00 evening, quiet 21:00 to 08:00).
- `.env`: `MEDICORE_WHATSAPP_ENABLED`, `MEDICORE_BOOKING_AGENT_ENABLED`, `MEDICORE_REMINDERS_ENABLED`,
  `MEDICORE_WHATSAPP_ALLOW_REAL_META`, `MEDICORE_ENGLISH_TEMPLATE_FALLBACK_ALLOWED` all **false**. No worker ran; nothing contacted Meta.
- Irreversible actions (template registration, contact link, desk consent) ran only in disposable sandbox hospitals with one
  synthetic patient and a dummy 0300 number. Each repeated run creates a new sandbox hospital (11 now exist in the local DB).

## Files

New:
- `components/whatsapp/WhatsAppScreen.tsx`, `OverviewTab.tsx`, `UnsentTab.tsx`, `WordingTab.tsx`, `TemplatesTab.tsx`,
  `RemindersTab.tsx`, `AlertsTab.tsx`, `ContactPanel.tsx`, `Shared.tsx`, `Chips.tsx`
- `lib/whatsapp/logic.ts` (types from the OpenAPI schema, role rules, checks mirroring the backend, filters, counts),
  `lib/whatsapp/api.ts` (React Query hooks; lists refresh every 30 s; contact only as a click action)
- `tests/whatsapp-logic.test.ts`, `tests/whatsapp-ui.test.tsx`, `e2e/whatsapp.spec.ts`
- `e2e/fixtures/make_whatsapp.py` (development-only fixture, see below)
- `CHANGES-F3.md`

Changed:
- `app/[locale]/(app)/whatsapp/page.tsx` (placeholder → screen)
- `lib/ui/nav.ts` (WhatsApp no longer a placeholder; reminder timing route removed from the Settings placeholder list, H5)
- `lib/api/errors.ts` (23 WhatsApp error codes)
- `messages/en.json`, `messages/ur.json` (new `whatsapp` section and 23 error messages; additions only)
- `components/handovers/HandoffDetail.tsx` (contact/consent actions for supervisors, H3)
- `components/handovers/HandoffTable.tsx` (first/last column padding `px-4 lg:px-5`: fixes a 1-pixel sideways scroll at
  820 px found by the F2 tablet test during the F3 full run)
- `package.json` (version 0.4.0-f3), `README.md`

Unchanged: proxy, session, BFF allowlist, CSRF, CSP, sign-in, dashboard, F1 appointments screens.
(`app/icon.svg` differs from the copy in project files only by metadata the file store added; same image as the F2 ZIP.)

## Test fixture (`e2e/fixtures/make_whatsapp.py`)

Refuses to run unless `MEDICORE_ENV=development`, both database URLs point to localhost, and all five live switches are false.
`--hospital <id> [--reset]` adds one synthetic chat (dummy 0300-000xxxx number), four final-state outbox rows (skipped
`wording_not_approved`, failed `meta_undeliverable`, uncertain `timeout`, skipped `window_closed`) with idempotency keys starting
`e2e-fixture:`, and raises one alert through the backend's own `medicore_record_channel_alert`. `--reset` acknowledges this
fixture's earlier rows and alerts as dummy staff `e2e-fixture`. `--sandbox` creates a new disposable synthetic hospital, policy,
patient, chat and one unsent row and prints their ids. It never sends, never switches anything on, and changes no backend code.
Local runner used for the browser runs (not in the ZIP, it holds local paths): reset handovers, add pending bookings, run the fixture
for both test hospitals and a new sandbox, make dev tokens (720 minutes; the backend refuses longer), then `npx playwright test`.

## Deviations and limits

- Template registration is offered only for templates not yet registered, because the backend route is an upsert that could set a
  paused template back to approved; the screen therefore cannot switch a template back on.
- "Open appointment" on a Not sent row reuses the F1 detail panel.
- The contact read creates preference rows in the backend (backend behaviour), so it runs only on a click and is never polled.
- No conversation list, switch history or audit-log reader (no backend route); shown as "Not available yet", no buttons.
- F4 not started. No deployment, no GitHub push.

## Final corrections (17 Dec 2026, 20:34 PKT request, after F3 final acceptance)

SAIF asked for exactly three corrections. No backend file changed (`diff -rq` again: no difference); no switch, permission or
feature changed; nothing sent, deployed or pushed; F4 not started.

1. **Urdu safety-critical note on the Wording tab.** The backend sends a fixed English note on the three safety-critical items
   ("safety-critical: approve before WhatsApp is enabled", `medicore/services/wording.py`). The screen now shows it translated when
   the note is exactly that text on a safety-critical item:
   English "Safety-critical: approve before WhatsApp is enabled."; Urdu "حفاظتی عبارت: واٹس ایپ فعال ہونے سے پہلے اس کی منظوری ضروری ہے۔"
   Any other backend note is still shown exactly as the backend sends it.
   Files: `lib/whatsapp/logic.ts` (`SAFETY_NOTE`, `translatedNote`), `components/whatsapp/WordingTab.tsx`, `messages/en.json`,
   `messages/ur.json` (`whatsapp.wording.safetyNote`).
2. **Screenshots F3-08 and F3-20 recaptured in full.** The screenshot helper in `e2e/whatsapp.spec.ts` no longer caps the height
   at 4,000 px. F3-08 (English Wording) is now 1440×5821 and F3-20 (Urdu Not sent, acknowledged rows shown) 1440×5340, both
   down to the "Not available yet" box at the bottom. F3-21 (Urdu Wording) was also replaced because it now shows the Urdu note.
   Still 22 F3 screenshots, all from the real app.
3. **Dashboard "Coming next" text** (F0) now reads: "Appointments (F1), staff handovers (F2) and the WhatsApp agent screen (F3)
   are complete. The remaining sections follow in later steps, each one only after review and approval." (Urdu translated.)

Tests added: 1 unit test (`tests/whatsapp-logic.test.ts`: only the exact safety note is translated; en/ur texts present); browser
checks in `e2e/whatsapp.spec.ts` (Urdu test: the emergency card shows the Urdu note and the English note is not on the page) and in
`e2e/smoke.spec.ts` (new dashboard text in English and Urdu).

Results after the corrections:

| Check | Result |
|---|---|
| `tsc --noEmit` | 0 errors |
| `next build` | success |
| Vitest: whatsapp-logic 16, whatsapp-ui 4, handovers-logic 15, handovers-ui 2, appointments-logic 17, appointments-ui 3, bff 17, client 4, components 5, i18n 6, proxy 5, roles 2, routes 6, session 12 | **114 passed, 0 failed, 0 skipped (14 files)** |
| Playwright: whatsapp.spec.ts 12, handovers.spec.ts 10, appointments.spec.ts 10, smoke.spec.ts 7 | **39 passed, 0 failed, 0 skipped** (fresh dummy data, 1440 px default, phone, tablet, Urdu) |
| Backend full suite | not re-run: no backend file changed and the backend is not touched by these text changes (2157 passed, 0 failed earlier today) |

Local database after this run: 0 sent / delivered / read; outbox failed 24, queued 30 (staff replies and follow-ups from the
F2 handover tests), skipped 60, uncertain 24; 9 switch rows, all in disposable sandbox hospitals and all off; 0 active wording
approvals; 12 disposable sandbox hospitals. `.env`: all five switches false.
