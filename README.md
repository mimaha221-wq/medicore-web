# MediCore web: staff dashboard (steps F0 foundation, F1 appointments, F2 staff handovers, F3 WhatsApp agent, F4 settings, F5 dashboard, month calendar and activity, F6 patients, doctors & schedules, integration-test kit, F7 hardening)

The frontend for the existing MediCore AI backend (Steps 1 to 3.5e). It does not change the backend.
F0 delivers the foundation only: project, design system, app shell, secure server-side proxy,
development sign-in, typed API client, and a live connection check. Working screens start in F1.

## How it connects

```
Browser ──(encrypted httpOnly cookie, same-origin)──> Next.js server ──(staff token)──> FastAPI
          /api/bff/<route>                              allowlist of 55 staff routes     /api/v1/hospitals/<session hospital>/<route>
```

- The staff token never reaches the browser. It is sealed (JWE, A256GCM) in an httpOnly, SameSite=Strict cookie.
- Only the 55 staff routes in `lib/server/routes.ts` can be called (24 in staff.py, 23 in staff_whatsapp.py,
  8 in staff_handoffs.py). Development-only routes, the Meta webhook and the n8n endpoint are not reachable.
- The hospital id always comes from the session, never from the browser.
- Writes need the same origin plus the `x-medicore-csrf: 1` header, a JSON body, at most 64 KB.
- The three "switch ON" routes (WhatsApp sending, reminders, English fallback) are refused by this server
  while `MEDICORE_WEB_ALLOW_ENABLE_SWITCHES=false` (default). Switching OFF always works.
- The backend still checks the token, role, tenant (RLS) and readiness on every call.
- Strict Content-Security-Policy with a per-request nonce (`proxy.ts`), HSTS, no framing.
- Detail routes that write audit rows (appointment, patient, hand-off chat) must only be called on a person's click, never prefetched.

## Try it yourself

1. Start the backend in development mode (see the backend README), e.g. `uvicorn medicore.main:app --port 8000`.
   All switches stay off.
2. `cp .env.example .env.local`, set `MEDICORE_WEB_SESSION_SECRET` (`openssl rand -base64 48`),
   `MEDICORE_WEB_DEV_SIGNIN=true` and, for plain-http localhost, `MEDICORE_WEB_COOKIE_SECURE=false`.
3. `npm ci` (Node 22+), then `npm run build && npm run start` (or `npm run dev`).
4. Make a token in the backend folder:
   `python scripts/dev_token.py --hospital <hospital id> --role receptionist --staff dev-rec-1`
5. Open http://localhost:3000, paste the token, sign in. The dashboard's "Backend connection" card
   loads the hospital's booking rules through the proxy. Switch EN / اردو in the top bar.
   Sign in with a supervisor token to see the live switch states (all Off) in the sidebar.

## Checks

- `npm run typecheck`
- `npm test` (Vitest, 187 tests in 23 files, no backend needed)
- `npm run e2e` (Playwright, 78 tests in 9 files, including the F7 quality checks in e2e/quality.spec.ts; needs the app and the backend running in development,
  `E2E_TOKEN` (receptionist), `E2E_SUPERVISOR_TOKEN`, `E2E_ADMIN_TOKEN`, and Google Chrome or `E2E_CHANNEL`).
  The appointment tests create and cancel dummy bookings for demo patient MR-DEMO-1002 in the LOCAL database.
  For the approve/reject tests, first add waiting bookings (development only, run from the backend folder):
  `python <medicore-web>/e2e/fixtures/make_pending.py --hospital <id> --mr MR-DEMO-1008 --dept GEN --days-ahead 13 --count 2`
  For the handover tests, first make 5 dummy WhatsApp chats handed to staff (development only, from the
  backend folder; `--reset` closes the ones this fixture made before):
  `python <medicore-web>/e2e/fixtures/make_handoffs.py --hospital <id> --reset`
  Optional: run it once more with the OTHER demo hospital's id and set `E2E_OTHER_TICKET` to one of the printed
  ids, to check that hospital A cannot read hospital B's hand-off. The admin test changes the demo hospital's
  handover settings and puts them back.
  For the WhatsApp agent tests (F3), make dummy "not sent" rows and one raised alert (development only, from the
  backend folder; the script refuses unless MEDICORE_ENV=development, the database is on this machine and every
  live switch is off; it sends nothing and never calls Meta):
  `python <medicore-web>/e2e/fixtures/make_whatsapp.py --hospital <demo id> --reset` (same for the other demo
  hospital; set `E2E_OTHER_UNSENT` and `E2E_OTHER_CONVERSATION` to its printed ids), then
  `python <medicore-web>/e2e/fixtures/make_whatsapp.py --sandbox`, which creates a NEW disposable synthetic hospital
  with one synthetic patient and chat. Steps that cannot be undone (record a Meta template approval, link a contact,
  desk consent) and the wording approve/withdraw test run only in that sandbox. Make an admin and a supervisor token
  for the printed sandbox id and set `E2E_SANDBOX_ADMIN_TOKEN`, `E2E_SANDBOX_SUPERVISOR_TOKEN` and `E2E_SANDBOX_MR`.
  Safety-critical wording is never approved by any test.
  For the Settings tests (F4), `python <medicore-web>/e2e/fixtures/make_settings.py --sandbox` (same safety checks)
  creates a NEW disposable synthetic hospital with default booking rules and one dummy department (E2EDEPT). Booking-rule
  changes, including department rules (which cannot be removed), are saved only there. Make an admin token for the
  printed id and set `E2E_SETTINGS_ADMIN_TOKEN` and `E2E_SETTINGS_HOSPITAL`. The demo hospital's rules are only read.
  For the Patients and Doctors & schedules tests (F6), `python <medicore-web>/e2e/fixtures/make_doctors.py --sandbox > doc-sbx.json`
  (same safety checks) creates a NEW disposable synthetic hospital with one dummy doctor (department E2EDOC, clinic
  09:00-13:00 every day), two dummy patients and two dummy bookings 3 days ahead. Every timetable, leave, closure and
  sitting change, and the one irreversible sitting cancellation, runs only there. Make receptionist, supervisor and admin
  tokens for the printed id and set `E2E_DOC_REC_TOKEN`, `E2E_DOC_SUP_TOKEN`, `E2E_DOC_ADM_TOKEN` and
  `E2E_DOCTORS_JSON=<path of doc-sbx.json>`. The tests read counts from the LOCAL database with `psql` (read-only
  SELECTs, `e2e/db.ts`) and check that the demo hospital's timetable, leave, closures and sittings are unchanged.
  The full step-by-step guide for SAIF's integration testing is INTEGRATION-TEST-GUIDE.md.
- `npm run gen:api` regenerates `lib/api/schema.d.ts` from the running backend's `/openapi.json`.

## Layout

```
app/[locale]/(auth)/sign-in      development sign-in
app/[locale]/(app)/...           signed-in pages: dashboard (F5), appointments (F1; month view F5), handovers (F2), whatsapp (F3), settings (F4), patients and doctors (F6), gallery, 2 section placeholders (reports, audit logs)
app/api/bff/[...path]/route.ts   the proxy route
app/api/session/route.ts         sign in (POST) / sign out (DELETE)
proxy.ts                         language prefix, sign-in redirect, nonce CSP
lib/server/                      config, session (encryption), routes (allowlist), bff (proxy logic)
lib/api/                         generated types, typed browser client, error mapping
components/                      ui/, shell/, brand/ (logo, doctor illustration, banner), pages/,
                                 appointments/ (F1), handovers/ (F2), whatsapp/ (F3), settings/ (F4), dashboard/ (F5), patients/ doctors/ (F6)
lib/appointments/, lib/handovers/, lib/whatsapp/, lib/settings/, lib/dashboard/, lib/patients/, lib/doctors/  data hooks and pure rules for each screen
messages/en.json, ur.json        all text, English and Urdu
tests/  e2e/                     unit tests, smoke test
```
