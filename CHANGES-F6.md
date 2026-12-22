# F6: Patients, Doctors & schedules, and the integration-test kit

Version 0.7.0-f6 (was 0.6.0-f5). F6 is finished. **F7 has not been started.** Nothing was deployed or
pushed, and there is no git repository. The backend was not changed: a file-by-file SHA-256 comparison
is in backend-regression-F6.md.

F6 follows the approved F6 plan, option A (SAIF, 17 Dec 2026, 22:41 PKT): build the Patients screen and the
Doctors & schedules screen on existing, allowlisted routes only, plus a complete integration-test kit.

## What F6 adds

### Patients (`/patients`)
| Part | Backend route (existing) | Notes |
|---|---|---|
| Find a patient by mobile or MR number | `GET /patients?phone=` or `?mr=` (receptionist) | Runs **only when Search is pressed**: every call writes a `patient.search` audit row. Results show masked names only (as the backend returns them), MR number and birth year. The backend cannot search by name, and the screen says so. |
| Top-bar search | same | The top bar's text opens Patients and runs **one** search. The text is then removed from the address, so a reload or the Back button never repeats an audited search. The top-bar hint now says "Search patients by phone or MR number" (it wrongly said "name" before). |
| Patient record (side panel) | `GET /patients/{id}` (receptionist) | Read **only when "Open record" is clicked** (`patient.view` audit row), never in the background, never cached after closing. Shows full name, MR, mobile, masked CNIC, date of birth and age, guardian, preferred language, verified/provisional. |
| The patient's bookings | `GET /appointments?patient_id=` (list, not audited) | Newest first, with status. Each links to its day in Appointments; no booking detail is opened from here. |
| Book for this patient | the F1 booking flow (`/availability`, `POST /appointments`) | Opens the F1 booking sheet at the slot step with the patient already chosen. After booking, a link opens that day. |
| Not available yet | none | Search by name, new patient registration, editing patient details, visit history beyond bookings. |

### Doctors & schedules (`/doctors`)
The sidebar item is renamed "Doctors & schedules" (Urdu "ڈاکٹر اور شیڈول"), because there is no department list.

| Part | Backend route (existing) | Who can change it (backend role) |
|---|---|---|
| Doctor picker | `GET /appointments?date=` for the next 7 days (the dashboard's cached lists) and `GET /availability?department_code=` | The backend has **no doctor list**. Doctors appear from bookings in the next 7 days, or by typing a department code (for example GEN, PED). The screen says this. The chosen doctor is kept in the address (`?doctor=<id>`, only a valid id is accepted). |
| Weekly timetable | `GET /doctors/{id}/schedules`; `POST /doctors/{id}/schedules`; `DELETE /schedules/{id}` | admin. Form checks the backend's limits (end after start, slot 5-120 min, token OPD needs 1-500 patients per sitting, location ≤ 200). Removing asks first and says existing bookings are kept. Others see "Only an admin can change the timetable." |
| Leave | `GET/POST /doctors/{id}/unavailability`; `DELETE /unavailability/{id}` | supervisor. Times are Pakistan time and sent with `+05:00`. The result says how many active bookings fall in the leave. "Also cancel affected bookings" is off by default and, when ticked, needs the typed date (see below). The backend stores the reason but does not list it, and the screen says so. |
| Cancel a clinic sitting | `POST /doctors/{id}/sittings/cancel` | supervisor. Start times come from the doctor's timetable for that weekday (what the route accepts). **Always** needs the typed date, because the backend has no route to restore a sitting. Hidden from receptionists. |
| Hospital closures (tab) | `GET/POST /closures`; `DELETE /closures/{id}` | supervisor. Whole hospital or some department codes; English name required, Urdu name optional. An unknown department code shows "One of the department codes was not found. Nothing was saved." Closures also show on the dashboard and the month calendar (F5). |
| Not available yet | none | Full doctor list, department list, adding or editing doctors, doctor profiles and fees. |

### Typed confirmation for steps that cannot be undone
A new `ConfirmDangerDialog` is used for: cancelling a sitting, and adding leave or a closure **with** "also cancel
bookings". It shows a red "This cannot be undone. The backend has no route to reverse it." notice, and the person must
type the exact date shown (it reads the same in English and Urdu). Wrong text shows "The text does not match. Nothing
was sent." and sends nothing. Leave and closures **without** cancelling bookings can be removed again, so they use the
normal confirmation.

### Integration-test kit
- `INTEGRATION-TEST-GUIDE.md`: local setup (Node 22, Python 3.11+, PostgreSQL 16, Chrome), starting the backend in
  development with all switches off, automated checks, what each fixture creates, a table of the steps that cannot be
  undone and where they are tested, a manual checklist for every screen and role, safety SQL checks, a findings template
  and known limits.
- `scripts/e2e-local.sh`: one command that makes all dummy data and tokens with the backend's own scripts and runs the
  browser tests. Needs `BACKEND_DIR`, `DEMO_HOSPITAL`, `OTHER_HOSPITAL`.
- `e2e/fixtures/make_doctors.py --sandbox`: a NEW disposable synthetic hospital per run (dummy doctor, department
  E2EDOC, 09:00-13:00 clinic every day, two dummy patients, two confirmed dummy bookings 3 days ahead). Same guards as the
  other fixtures: refuses unless `MEDICORE_ENV=development`, both database URLs are local, and every live switch is off.
- `e2e/db.ts`: read-only `SELECT` counts from the local database (audit rows, bookings, closures), and a fingerprint of the
  demo hospital's timetable, leave, closures and sittings, checked before and after the Doctors tests.
- Test-only change to earlier browser tests: the demo and other hospital ids can now come from `E2E_DEMO_HOSPITAL` and
  `E2E_OTHER_HOSPITAL` (a fresh seed on another machine makes new ids). The old ids stay as defaults, so nothing else
  changed in those tests. The smoke test now expects the real Patients screen, and checks Reports as the placeholder.

## Safety and privacy
- Only existing routes, all already in the BFF allowlist (`lib/server/routes.ts` unchanged; 55 routes). No new
  permissions; the backend still checks token, role and hospital on every call. A browser test proves the backend
  refuses a timetable change from a supervisor (403) even though the screen hides it.
- Audited reads (`patient.search`, `patient.view`) happen only on a click. Browser tests count the audit rows before and
  after: none while typing, one per Search press, none before "Open record", one after.
- Every timetable, leave, closure and sitting change in the tests ran only in the disposable doctors sandbox hospital.
  The one booking made by the Patients tests is for a dummy patient in that sandbox. The demo hospital's timetable, leave,
  closures and sittings were checked unchanged (fingerprint before = after).
- Cancelling the sandbox sitting cancelled its 2 dummy bookings; nothing was sent (0 `sent` rows in the whole database;
  WhatsApp is off and the sandbox has no WhatsApp number).
- The five live switches stay OFF; the frontend enable lock (`MEDICORE_WEB_ALLOW_ENABLE_SWITCHES=false`) stays ON;
  booking approval ON and auto-confirm OFF stay read-only in Settings.
- Pre-production requirement from F4 still applies: the pilot approval rule must be enforced server-side before production.

## Layout fixes found while checking
- On a phone, the timetable table pushed the page 226 px wider than the screen. The grid now lets the table scroll inside
  its card; every F6 page has no sideways overflow at 390, 820 and 1440 px, in English and Urdu (checked by the tests).

## Files
Added (22):
- `components/patients/PatientsScreen.tsx`, `components/patients/PatientRecord.tsx`
- `components/doctors/DoctorsScreen.tsx`, `DoctorPicker.tsx`, `ScheduleCard.tsx`, `LeaveCard.tsx`, `SittingCancelCard.tsx`, `ClosuresCard.tsx`
- `components/ui/ConfirmDangerDialog.tsx`
- `lib/patients/api.ts`, `lib/patients/logic.ts`, `lib/doctors/api.ts`, `lib/doctors/logic.ts`
- `e2e/patients.spec.ts`, `e2e/doctors.spec.ts`, `e2e/db.ts`, `e2e/fixtures/make_doctors.py`
- `tests/patients-logic.test.ts`, `tests/patients-ui.test.tsx`, `tests/doctors-logic.test.ts`, `tests/doctors-ui.test.tsx`
- `scripts/e2e-local.sh`
- plus documents: `INTEGRATION-TEST-GUIDE.md`, `CHANGES-F6.md`, `backend-regression-F6.md`

Changed (15):
- `app/[locale]/(app)/patients/page.tsx`, `app/[locale]/(app)/doctors/page.tsx`: real screens instead of placeholders
- `components/appointments/PatientSearch.tsx`: optional `initial` text (from the top bar), searched once
- `components/appointments/BookingSheet.tsx`: optional pre-chosen patient; `onBooked` also gives the booking date
- `components/ui/ConfirmDialog.tsx`: keyboard focus trap now includes inputs (for the typed confirmation)
- `lib/ui/nav.ts`: Patients and Doctors are no longer placeholders (only Reports and Audit logs remain)
- `messages/en.json`, `messages/ur.json`: new `patients`, `doctors`, `danger` text; top-bar hint; nav "Doctors & schedules"
- `e2e/smoke.spec.ts`, `e2e/dashboard.spec.ts`, `e2e/settings.spec.ts`, `e2e/whatsapp.spec.ts`, `e2e/handovers.spec.ts`:
  see "Test-only change" above
- `package.json` (version), `README.md`

Removed: none.

## Test results

All run on 18 Dec 2026 (PKT) against the local development backend, all live switches off.

- Type check: `npm run typecheck`, no errors.
- Unit tests (Vitest): **179 passed, 0 failed, 0 skipped** in 22 files (149 before F6; 30 new).

| File | Passed | Failed | Skipped |
|---|---|---|---|
| tests/appointments-logic.test.ts | 17 | 0 | 0 |
| tests/appointments-ui.test.tsx | 3 | 0 | 0 |
| tests/bff.test.ts | 17 | 0 | 0 |
| tests/client.test.ts | 4 | 0 | 0 |
| tests/components.test.tsx | 5 | 0 | 0 |
| tests/dashboard-logic.test.ts | 13 | 0 | 0 |
| tests/dashboard-ui.test.tsx | 6 | 0 | 0 |
| tests/doctors-logic.test.ts (new) | 13 | 0 | 0 |
| tests/doctors-ui.test.tsx (new) | 9 | 0 | 0 |
| tests/handovers-logic.test.ts | 15 | 0 | 0 |
| tests/handovers-ui.test.tsx | 2 | 0 | 0 |
| tests/i18n.test.ts | 6 | 0 | 0 |
| tests/patients-logic.test.ts (new) | 3 | 0 | 0 |
| tests/patients-ui.test.tsx (new) | 5 | 0 | 0 |
| tests/proxy.test.ts | 5 | 0 | 0 |
| tests/roles.test.ts | 2 | 0 | 0 |
| tests/routes.test.ts | 6 | 0 | 0 |
| tests/session.test.ts | 12 | 0 | 0 |
| tests/settings-logic.test.ts | 12 | 0 | 0 |
| tests/settings-ui.test.tsx | 4 | 0 | 0 |
| tests/whatsapp-logic.test.ts | 16 | 0 | 0 |
| tests/whatsapp-ui.test.tsx | 4 | 0 | 0 |
| **Total (22 files)** | **179** | **0** | **0** |

- Browser tests (Playwright, Chrome), run with the new one-command runner `scripts/e2e-local.sh`:
  **69 passed, 0 failed, 0 skipped** in 8 files (56 before F6; 13 new). An earlier full run tonight also passed (69 of 69).

| File | Passed | Failed | Skipped |
|---|---|---|---|
| e2e/appointments.spec.ts | 10 | 0 | 0 |
| e2e/dashboard.spec.ts | 9 | 0 | 0 |
| e2e/doctors.spec.ts (new) | 8 | 0 | 0 |
| e2e/handovers.spec.ts | 10 | 0 | 0 |
| e2e/patients.spec.ts (new) | 5 | 0 | 0 |
| e2e/settings.spec.ts | 8 | 0 | 0 |
| e2e/smoke.spec.ts | 7 | 0 | 0 |
| e2e/whatsapp.spec.ts | 12 | 0 | 0 |
| **Total (8 files)** | **69** | **0** | **0** |

- Backend: full suite from a clean copy without the development .env: **2157 passed, 0 failed, 0 skipped** in 60 files;
  212 of 212 backend files identical to the approved backend (details in backend-regression-F6.md).

### Safety checks in the local database after all tests
- Outbound messages: 0 sent (failed 46, queued 38, skipped 115, uncertain 46; all from dummy fixtures and dummy bookings).
- WhatsApp sending switches: 13 rows, 0 on. Reminder switches: 0 on.
- Booking rules: 52 rows, all with staff approval ON and auto-confirm OFF.
- Wording approvals: 14, all for the non-safety key "greeting" in WhatsApp sandbox hospitals, all withdrawn. No
  safety-critical wording was ever approved.
- Demo hospital timetable, leave, closures and clinic sittings: unchanged (fingerprint checked by the Doctors tests).

### Screenshots (17, folder screenshots-F6)
| Screenshot | What it shows |
|---|---|
| F6-01-patients-search-en | search by MR, masked result, privacy notes |
| F6-02-patient-record-en | record panel opened on click, with bookings |
| F6-03-patient-booked-sandbox-en | booking made for a dummy sandbox patient, link to the day |
| F6-04-patients-ur, F6-05-patient-record-ur | Urdu, right to left |
| F6-06-patients-tablet-en, F6-06-patients-mobile-en | 820 px and 390 px |
| F6-07-doctors-supervisor-en | demo hospital doctor, read-only timetable for a supervisor |
| F6-08-timetable-add-admin-en | admin adding token-OPD clinic hours (sandbox) |
| F6-09-leave-added-supervisor-en | leave added without cancelling bookings (sandbox) |
| F6-10-closures-supervisor-en | closure added for one department (sandbox) |
| F6-11-sitting-cancel-confirm-en | typed-date confirmation refusing wrong text (sandbox) |
| F6-12-sitting-cancelled-en | result: 2 dummy bookings cancelled (sandbox) |
| F6-13-doctors-tablet-en, F6-13-doctors-mobile-en | 820 px and 390 px |
| F6-14-doctors-supervisor-ur, F6-15-closures-mobile-ur | Urdu, right to left, desktop and phone |
