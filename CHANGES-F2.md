# CHANGES: frontend step F2 (Staff handovers)

Date: 17 December 2026. `medicore-web` 0.3.0-f2, built on the approved F1 package. **No backend file was changed**
(checked: `diff -rq` of the whole local backend against `/mnt/project-files/agent1-receptionist/medicore-ai/` shows no
difference). F3 has NOT been started. Nothing deployed, nothing pushed, every live switch still OFF.

## What the backend offers for handovers (read from `medicore/api/staff_handoffs.py` and `medicore/services/handoff.py`)

| Route | Who | What the screen uses it for |
|---|---|---|
| `GET /whatsapp/handoffs?limit=500` | receptionist+ | the queue: open and claimed tickets, urgent first then oldest. Polled every 15 s (not audited) |
| `GET /whatsapp/handoffs/{id}` | receptionist+ | the detail and chat history (up to 200 messages). Audited (`handoff.read`), so it is read only on a click, never prefetched or polled; "Reload chat" says it is audited again |
| `POST /whatsapp/handoffs/{id}/claim` | receptionist+ | Claim (from the table or the detail) |
| `POST .../claim` with `force: true` | supervisor+ | Take over a chat someone else holds (confirmation dialog; backend audits `handoff.takeover`) |
| `POST .../reply` `{text}` | claim holder | Reply inside the 24-hour window (confirmation dialog shows the exact text) |
| `POST .../reply` `{follow_up: true}` | claim holder | Follow-up template when the window is closed (confirmation dialog) |
| `POST .../release` | claim holder or supervisor+ | Hand back to the assistant (confirmation; completes the ticket, nothing sent) |
| `POST .../close` | claim holder or supervisor+ | Close the handover (confirmation; completes the ticket, nothing sent) |
| `GET /whatsapp/handoff-settings` | supervisor+ | Settings card (read) |
| `PUT /whatsapp/handoff-settings` | admin | Settings card (edit, validated, confirmation) |
| `GET /whatsapp/conversations/{id}/contact` | supervisor+ | "Check linked patient": linked or not, opted out, reminders opted in (no phone numbers). Runs only on a click |
| `GET /appointments?patient_id=` | receptionist+ | bookings of the linked patient (shown only after the supervisor check finds a link) |

All calls go through the existing BFF proxy (allowlist, session hospital id, CSRF header, staff token never in the browser).
No new route was added to the allowlist: all 8 hand-off routes and the contact route were already in it from F0.

## Features (brief section → what was built)

- **Main page**: title, description, "New handovers are opened by the WhatsApp assistant", Refresh, "Updated hh:mm · refreshes every 15 seconds".
- **Summary cards** from the real queue: Active (with urgent count), Waiting for staff (open), In progress (claimed, with "claimed by you"),
  Completed = "Not available yet" (the queue refuses `status=resolved`; no list of completed handovers exists).
- **Search and filters** (on the loaded queue, up to 500 rows): text (reference, reason, staff id), status, priority, reason,
  assigned to (anyone / me / not claimed / each staff id seen in the queue), created date (Pakistan date). Clear filters.
- **Table**: reference (first 8 characters of the ticket id), reason (= the subject), patient chat (channel, language, reply window),
  assigned staff, priority, created, status, actions (Claim on open tickets, Open). Sorting by priority, created, status (column headers)
  plus waiting time (sort menu); backend queue order by default. Paging 10 per page in the browser. Mobile: cards.
- **States**: skeleton loading, empty ("No handovers waiting"), no results (with Clear filters), API error (with Try again),
  validation (reply and settings checked before sending, same rules as the backend), success and refusal messages for every
  backend code (English and Urdu), permission (buttons a role cannot use are not shown; the backend refuses anyway).
- **Detail panel**: reference, reason, priority, status, channel, language, waiting time, conversation history (patient / assistant /
  staff / system bubbles, text shown as stored with `dir="auto"`), details (reason, description = "the backend stores no written
  description", status, priority, assigned to, created, claimed at, resolved at and outcome after a release or close, waiting time,
  reply window end, whether the "still waiting" message is queued), related patient (supervisor check, see above), related
  appointment = "Not available yet".
- **Actions** (each a real backend call): claim, take over (supervisor/admin), reply (1000-character counter; blocked clinical text shows
  the rule names: Diagnosis, Dosage, Prescribing, Judging severity), follow-up template, hand back, close. Confirmation dialogs for take
  over, reply, follow-up, hand back, close, and saving settings. After a reply the panel shows the stored text with its outbox status
  instead of re-reading the chat (a re-read would be audited again).
- **Settings card**: supervisors see the "still waiting" delay, desk hours and last change; admins can edit (5–60 minutes; desk hours one
  line, ≤120 characters, opening times only) with a note that changing desk hours needs fresh wording approval.
- **English and Urdu (RTL)** for every new text (new `handover` section, 19 new error messages).

## Shown as "Not available yet" (no backend route or field)

Creating a handover by hand (tickets are opened only by the WhatsApp assistant), a list or count of completed handovers, subject and
description fields, a change history per handover (only the chat exists; there is no audit-log reader), the patient's name in the queue,
links to bookings, server-side search, date filters and paging (the queue takes `status` and `limit` only).
No button for these was added.

## Results (17 Dec 2026, local copy of the 3.5e follow-up backend, development mode, all switches off)

| Check | Result |
|---|---|
| `tsc --noEmit` | 0 errors |
| `next build` | success (all 12 pages + proxy built) |
| Vitest: tests/handovers-logic.test.ts (new) | 13 passed, 0 failed, 0 skipped |
| Vitest: tests/handovers-ui.test.tsx (new) | 2 passed, 0 failed, 0 skipped |
| Vitest: tests/appointments-logic.test.ts (F1) | 17 passed, 0 failed, 0 skipped |
| Vitest: tests/appointments-ui.test.tsx (F1) | 3 passed, 0 failed, 0 skipped |
| Vitest: tests/bff.test.ts | 17 passed, 0 failed, 0 skipped |
| Vitest: tests/client.test.ts | 4 passed, 0 failed, 0 skipped |
| Vitest: tests/components.test.tsx | 5 passed, 0 failed, 0 skipped |
| Vitest: tests/i18n.test.ts (en/ur key parity incl. new section) | 6 passed, 0 failed, 0 skipped |
| Vitest: tests/proxy.test.ts | 5 passed, 0 failed, 0 skipped |
| Vitest: tests/roles.test.ts | 2 passed, 0 failed, 0 skipped |
| Vitest: tests/routes.test.ts (55 routes, 8 hand-off) | 6 passed, 0 failed, 0 skipped |
| Vitest: tests/session.test.ts | 12 passed, 0 failed, 0 skipped |
| **Vitest total** | **92 passed, 0 failed, 0 skipped (12 files)** |
| Playwright e2e/handovers.spec.ts (new) | 9 passed, 0 failed, 0 skipped |
| Playwright e2e/appointments.spec.ts (F1, re-run) | 10 passed, 0 failed, 0 skipped |
| Playwright e2e/smoke.spec.ts (F0, re-run) | 7 passed, 0 failed, 0 skipped |
| **Playwright total** | **26 passed, 0 failed, 0 skipped** |
| Backend full suite (unchanged backend, run from its folder with the local dev `.env`) | 2155 passed, 2 failed, 0 skipped (60 files; per file in `backend-regression-F2.md`) |
| The 2 failing files re-run from a copy of the same backend without the dev `.env` | test_whatsapp_reminder_endpoint.py 28 passed; test_whatsapp_template_security.py 15 passed; 0 failed |
| Backend hand-off files in the full run | test_handoff_routes 46, test_handoff_staff_reply 42, test_handoff_timeout 22, test_handoff_patient_side 18, test_handoff_schema 16, test_whatsapp_handoff_notifications 15, test_whatsapp_security_3_5e 33: all passed, 0 failed, 0 skipped |

About the 2 backend failures: both tests assert that `MEDICORE_INTERNAL_SIGNING_SECRET` is unset (`None`). This container's
local backend has a `.env` copied from `.env.example`, which sets that variable to an empty string, so the setting reads `SecretStr('')`.
Without that `.env` (as in the delivered ZIP) both files pass. Backend code is unchanged; not fixed here.

What the browser tests check (all against the real backend, dummy data):
- No chat is read (audited) until a row is opened; opening reads it exactly once; a reply does not re-read it.
- Claim; blocked clinical reply shows the backend's rule names (Dosage, Prescribing) and nothing is stored for sending;
  allowed reply is stored with outbox status `queued`; hand back with confirmation (and Cancel really cancels).
- Closed reply window: no text box, only the follow-up template (backend stored it as `queued`).
- Permissions: a receptionist sees no Take over button on a chat held by a supervisor; the backend refuses a forced claim
  (`takeover_needs_supervisor`), a release (`claimed_by_someone_else`) and the settings (403). A supervisor takes over
  (confirmation names the current holder), checks the linked patient, and closes.
- Tenant isolation: a ticket id from the other demo hospital returns 404 through this app; a hospital-A token on hospital B's
  backend path returns 403; a non-UUID path is refused by the allowlist.
- Settings: supervisor read-only; admin edit with validation (70 minutes refused in the browser; clinical-looking desk hours
  refused by the backend with `bad_desk_hours`), saved, then put back to 15 minutes and no desk hours.
- Phone 390 px and tablet 820 px: no sideways scrolling; cards on phone, table on tablet. Urdu: `dir="rtl"`, Urdu headings.
- No browser console errors except Chrome's own line for the expected 422 of the blocked reply (it carries no message text).
  The app writes nothing to the browser console.

Database after the runs (local, dummy data): `outbound_messages` 6 `staff_reply` + 3 `staff_follow_up`, all `queued`, none sent;
no `hospital_whatsapp_sending` row (sending never switched on); `.env` switches `MEDICORE_WHATSAPP_ENABLED`, `MEDICORE_BOOKING_AGENT_ENABLED`,
`MEDICORE_REMINDERS_ENABLED`, `MEDICORE_WHATSAPP_ALLOW_REAL_META`, `MEDICORE_ENGLISH_TEMPLATE_FALLBACK_ALLOWED` all `false`.
Audit rows written by the backend for the actions: handoff.read, claim, takeover, staff_reply, staff_reply_blocked, follow_up,
release, close, settings_changed.

## Files

New:
- `components/handovers/HandoversScreen.tsx`, `HandoffTable.tsx`, `HandoffDetail.tsx`, `SettingsCard.tsx`, `Chips.tsx`
- `components/ui/ConfirmDialog.tsx` (small confirmation dialog that can sit on top of a panel)
- `lib/handovers/logic.ts` (types from the backend's OpenAPI, allowed actions by role and claim, filters, sorting, paging, input checks),
  `lib/handovers/api.ts` (React Query hooks)
- `tests/handovers-logic.test.ts`, `tests/handovers-ui.test.tsx`, `e2e/handovers.spec.ts`
- `e2e/fixtures/make_handoffs.py` (development test fixture, see below)
- `CHANGES-F2.md`

Changed:
- `app/[locale]/(app)/handovers/page.tsx` (placeholder → screen; passes roles and staff id, which the top bar already shows)
- `lib/ui/nav.ts` (handovers no longer a placeholder)
- `lib/api/errors.ts` (hand-off error codes; `ApiError.info` keeps only safe details: blocking rule names and the claim holder)
- `messages/en.json`, `messages/ur.json` (new `handover` section, 19 hand-off error messages)
- `e2e/helpers.ts` (`E2E_ADMIN_TOKEN`)
- `package.json` (version 0.3.0-f2), `README.md`

Unchanged: dashboard, appointments (F1) screens, proxy, session, allowlist, CSP, sign-in.

## Test fixture

`e2e/fixtures/make_handoffs.py` (development only, refuses otherwise): creates 5 synthetic WhatsApp chats with made-up words and
dummy 0300-000xxxx numbers and opens a hand-off on each with the backend's own `escalation.open_handoff`, exactly as the assistant
does. `--reset` first closes the open hand-offs this fixture made earlier (chats marked `meta.fixture = "e2e"`) through the backend's
own `handoff.close` as dummy supervisor `e2e-fixture` (audited). It creates no outbox row and changes no backend code.

## Remaining issues

- Staff replies and follow-ups made by the tests sit in the LOCAL outbox as `queued` (6 replies, 3 follow-ups). Nothing was sent:
  sending is off, no worker runs, `MEDICORE_WHATSAPP_ALLOW_REAL_META=false`.
- The "still waiting" timeout message and patient-side behaviour are backend features with no staff screen; F2 only shows whether it is queued.
- The dashboard's "Coming next" text (from F0) still says handovers arrive in F2; left unchanged to avoid touching F0.
- Date pickers use the browser's own date format. Full-page screenshots are taken with a tall window, so the fixed sidebar looks
  short at the bottom; this is a screenshot artefact.

## Final review and polish (17 Dec 2026, 13:57 PKT request)

1. **Character limit.** The backend limit is 1000 (`TEXT_LIMIT` in `medicore/services/handoff.py`). The frontend uses one constant,
   `TEXT_LIMIT = 1000` (`lib/handovers/logic.ts`), for the text box `maxlength`, the counter, the pre-send check and the error.
   "2000" does not appear anywhere in the frontend code or messages. The blocked-reply screenshot (F2-07) shows
   **41/1000**: 41 characters of the test text "Take 2 tablets of paracetamol twice a day", against the 1000 limit. The reply box is empty
   in the other screenshots, so it shows 0/1000. To make the limit unmistakable,
   the label now reads "Reply to the patient (up to 1,000 characters)", the confirmation dialog shows "41 of 1,000 characters", and
   the error says "1,000". A browser test checks `maxlength="1000"`, the 0/1000 and 41/1000 counters and the dialog count.
2. **Assigned staff.** The full staff id is always shown, without wrapping or truncation, and has a tooltip (`title`). The column now also shows on tablets (it was
   hidden below 1024 px). To make room on tablets, the Created column shows only from 1024 px; the date is still in the detail panel.
   The phone layout shows the full id on its own line. A browser test checks that no staff id is cut off at 820 px.
3. **Dates as DD/MM/YYYY** (Pakistan time) in the handover screens: table, detail, chat times, reply window, settings, linked bookings
   (e.g. "17/12/2026, 1:03 pm"). The "Created on" filter is now a list of the dates of the loaded handovers, shown DD/MM/YYYY with counts
   (the browser's own date box showed mm/dd/yyyy). Filtering still compares ISO Pakistan dates; unit tests check that each listed date
   filters to its count. The F1 appointment screens keep their approved "17 Dec" style; they were not changed.
4. **Different queue counts between screenshots.** The cards are computed only from the queue response; there are no fixed numbers.
   The screenshots come from one test run, and the tests change the queue between them:
   5 at the start, 4 after "hand back", then claims and takeovers move rows from Waiting to In progress, and 3 after "close".
   A new browser check fetches the queue from the API in the same page and compares Active, Waiting and In progress with it.
5. **Emergency handovers.** Urgent rows stay first (backend order) and red. The detail panel of an urgent or emergency handover now shows a
   red notice: "Read the chat first. If the patient may be in danger, phone them or tell them to contact emergency services now. A WhatsApp
   reply never replaces emergency care, and no medical advice may be given here." (English and Urdu, display text only). The clinical-advice block is
   unchanged. Before claiming there is no reply box, and a new browser test also checks that the backend refuses a reply before
   claiming (`not_claimed`). The assistant's emergency reply and escalation are backend behaviour and were not touched.

Files changed in this polish: `lib/handovers/logic.ts` (pkDate, pkDateTime, createdDates), `components/handovers/HandoffTable.tsx`,
`components/handovers/HandoffDetail.tsx`, `components/handovers/HandoversScreen.tsx`, `components/handovers/SettingsCard.tsx`,
`messages/en.json`, `messages/ur.json` (composer label and count, "Any date", emergency notice, 1,000 in the error), `tests/handovers-logic.test.ts`,
`e2e/handovers.spec.ts`, `README.md`, `CHANGES-F2.md`, `backend-regression-F2.md`. No backend file, no F0/F1 file, no security code changed.

Results after the polish:

| Check | Result |
|---|---|
| `tsc --noEmit` | 0 errors |
| `next build` | success |
| Vitest: handovers-logic 15, handovers-ui 2, appointments-logic 17, appointments-ui 3, bff 17, client 4, components 5, i18n 6, proxy 5, roles 2, routes 6, session 12 | **94 passed, 0 failed, 0 skipped (12 files)** |
| Playwright: handovers.spec.ts | 10 passed, 0 failed, 0 skipped |
| Playwright: appointments.spec.ts (F1) | 10 passed, 0 failed, 0 skipped (approve and reject ran; the queue had waiting bookings) |
| Playwright: smoke.spec.ts (F0) | 7 passed, 0 failed, 0 skipped |
| **Playwright total** | **27 passed, 0 failed, 0 skipped** (phone 390 px, tablet 820 px, desktop 1440 px, Urdu RTL included) |
| Backend full suite | **2157 passed, 0 failed, 0 skipped (60 files)**, run from an identical copy of the unchanged backend without the local dev `.env`; per file in `backend-regression-F2.md` |
