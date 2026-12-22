# F7: final frontend hardening and quality check

Version 0.8.0-f7 (was 0.7.0-f6). F7 is finished. **F8 has not been started.** Nothing was deployed, pushed to GitHub or
published, and no live service was switched on. The backend was not changed (212 of 212 files identical; see
backend-regression-F7.md).

## 1. Summary
F7 reviewed the whole frontend (F0 to F6) for security, accessibility, Urdu right-to-left, layout at three sizes and
error handling, fixed the genuine issues it found, and added an automated quality gate (`e2e/quality.spec.ts`) that
checks every screen in English and Urdu at desktop (1440 px), tablet (820 px) and phone (390 px) widths. No new feature
was added and no completed screen was rebuilt.

## 2. Files changed
Added (6): `app/robots.ts`, `components/shell/OfflineBanner.tsx`, `components/ui/ScrollRegion.tsx`, `lib/server/meta.ts`,
`tests/f7-hardening.test.tsx`, `e2e/quality.spec.ts`; plus documents `CHANGES-F7.md`, `backend-regression-F7.md`.

Changed (32):
- Page titles in the page's language: all 10 signed-in pages under `app/[locale]/(app)/*/page.tsx` and `app/[locale]/(auth)/sign-in/page.tsx`
  (sign-in also shows the "session ended" note)
- `components/Providers.tsx` (requests fail at once when offline instead of waiting and being sent later)
- `components/appointments/MonthCalendar.tsx`, `components/dashboard/DashboardScreen.tsx` (screen-reader labels, list markup, small text 10 to 11 px)
- `components/doctors/ScheduleCard.tsx`, `components/settings/StatusCards.tsx`, `components/ui/Table.tsx`, `components/whatsapp/UnsentTab.tsx`, `components/pages/Gallery.tsx` (keyboard-scrollable tables; translated illustration text; "minutes left" after load)
- `components/shell/AppShell.tsx` (translated menu labels, offline banner), `components/ui/ConfirmDialog.tsx` (focus returns)
- `lib/api/client.ts`, `lib/api/errors.ts`, `lib/doctors/api.ts`, `lib/server/auth.ts` (connection-lost and session-ended handling)
- `next.config.ts` (2 headers), `package.json` (version; `start` uses the host's `PORT`; dev dependency `@axe-core/playwright` 4.14.1), `package-lock.json`
- `messages/en.json`, `messages/ur.json` (9 new keys; 1 Urdu label corrected)
- `tests/dashboard-ui.test.tsx`, `e2e/dashboard.spec.ts` (read the calendar's screen-reader text instead of the removed `aria-label`)
- `README.md`, `INTEGRATION-TEST-GUIDE.md` (counts)

Removed: none.

## 3. Security findings and fixes
Checked and already correct (no change needed):
- The staff token never reaches the browser: sealed (JWE) in an httpOnly, SameSite=Strict cookie (`__Host-` and Secure in production).
  Tests confirm it is not in the page, `document.cookie`, localStorage or sessionStorage.
- Only the 55 allowlisted staff routes pass the proxy; hospital id comes from the session; writes need same origin + CSRF header;
  "switch ON" routes locked (`MEDICORE_WEB_ALLOW_ENABLE_SWITCHES=false`). Re-checked by tests.
- No `dangerouslySetInnerHTML`, `innerHTML` or `eval`; no `console.*` calls in app code; error pages never show error details.
- The built browser files contain no secret, no backend URL and no `Bearer` value (searched `.next/static`).
- `npm audit --omit=dev`: **0 known vulnerabilities** in production packages (20 Dec 2026).
- Strict CSP with a per-request nonce, HSTS, X-Frame-Options DENY, nosniff, Referrer-Policy, Permissions-Policy, COOP, no `X-Powered-By`.

Fixed:
| # | Finding | Fix |
|---|---|---|
| S1 | Search engines could index the staff tool if it were ever public | `X-Robots-Tag: noindex, nofollow` on every response and `robots.txt` that disallows everything |
| S2 | Other sites could embed this app's files | `Cross-Origin-Resource-Policy: same-origin` |
| S3 | `npm start` always used port 3000; hosts such as Render give the port in `PORT` | `next start -p ${PORT:-3000}` (checked with PORT=3999) |
| S4 | Offline, a pressed action (for example an audited patient search) waited silently and was sent later when the connection came back, without the person knowing | Requests now fail at once with "The connection was lost..." and are not resent; a browser test proves no audit row is written later |

Not fixed (needs a decision or a backend step; see 11):
- **No production sign-in.** The only sign-in is pasting a development token. Outside development the backend accepts
  only tokens from a real identity provider (`medicore/core/auth.py`: "Real tokens come from the identity provider"), and
  none is connected. This **blocks production deployment**.
- Sessions last as long as the token (max 12 hours in development); there is no idle time-out. A shared front-desk PC should be
  signed out by hand; an idle time-out can come with the identity provider.
- The pilot approval rule is still enforced only in this UI (F4 requirement: enforce it server-side before production).

## 4. Accessibility findings
Method: axe-core 4.14 (WCAG 2.0/2.1 A and AA rules, including colour contrast) on 14 views x 2 languages x 3 sizes (84 page
views), the sign-in page, and the booking sheet and confirmation dialogs; plus keyboard checks.

| # | Finding (before F7) | Fix |
|---|---|---|
| A1 | Wide tables that scroll sideways on phones could not be reached by keyboard (timetable, role matrix, not-sent list, gallery) | New `ScrollRegion`: a named region that takes focus, so arrow keys scroll it |
| A2 | Dashboard "next 7 days" and month-calendar day buttons had labels that did not contain their visible text (WCAG 2.5.3) | The full sentence is now screen-reader text; the short visible parts are hidden from screen readers |
| A3 | Dashboard system card list held items that are not term/description pairs | Notes moved outside the list |
| A4 | Urdu "Edit booking rules" label did not contain the visible button word (تبدیل کریں) | Urdu label corrected |
| A5 | After a confirmation dialog closed, keyboard focus was lost | Focus returns to the button that opened it (side sheets already did this) |
| A6 | Menu landmarks ("Main", "Quick") and the doctor illustration description were English on Urdu pages; page titles were English only | Translated |
| A7 | Two tiny texts (9.5 and 10 px) | Raised to 10.5 and 11 px |

After the fixes: **0 axe violations** on all 84 page views, sign-in and the dialogs; colour contrast passes everywhere.
Keyboard: the first Tab reaches "Skip to main content"; dialogs keep focus inside; Escape closes them; focus is visible
(3 px outline). Not automated: a full screen-reader walk-through (NVDA/VoiceOver) by a person is still recommended.

## 5. Urdu, right-to-left and Roman Urdu
- Every page sets `lang` and `dir` correctly (`ur` = `rtl`); the quality test checks it on all 42 Urdu page views, with no
  sideways overflow at any size. Menus, tables, dialogs, forms and buttons mirror correctly in the screenshots.
- Switching languages keeps the same page and filters (existing behaviour, unchanged).
- **Roman Urdu is not a dashboard language.** The UI has English and Urdu (script) only, as planned in F0. Roman Urdu
  exists for patients (WhatsApp replies and a patient's "preferred language"), and the dashboard shows it as a label. Adding
  a Roman Urdu UI would be a new feature, so it was not done.
- **Needs human linguistic review (not done, not claimed):** all Urdu text in `messages/ur.json` (about 1,000 strings) was
  written without a native-speaker check. Priority for review: safety and consent notices (WhatsApp agent), "cannot be
  undone" warnings (Doctors, WhatsApp), patient-record labels, error messages, and the 9 strings added in F7. Patient
  WhatsApp wording stays DRAFT in the backend until hospital, legal and native-speaker approval.

## 6. Desktop, tablet and mobile
All 10 screens (Dashboard, Appointments day/week/month/queue, Staff handovers, WhatsApp agent, Patients, Doctors & schedules
and closures, Reports, Audit logs, Settings, Component gallery) were loaded at 1440, 820 and 390 px in both languages:
no page is wider than the screen; wide tables scroll inside their cards; the phone layout uses the bottom tabs and the drawer
(which holds the language switch). Screenshots: `screenshots-F7/` (22 files: 10 views at desktop and phone, including the Urdu
dashboard and month view, session-ended and offline states).

## 7. Error handling and user experience
Reviewed on every screen: loading skeletons, empty states, failed loads with "Try again", 403 "Your role cannot do this",
validation messages, success and failure alerts (existing since F1 to F6). Added in F7:
- **Session ended:** any request after the session ends, or a damaged session cookie, sends the person to sign in with
  "Your session ended, so you were signed out. Please sign in again." (before, sign-in opened with no explanation).
- **Offline:** a banner "You are offline..." while the browser has no network; failed requests say "The connection was lost.
  Check the network, then refresh to see whether the last change was saved." Nothing is queued or retried in the background.
- **Settings "minutes left"** is now computed in the browser after the page loads and stays current. Before, a page loaded
  exactly at a minute boundary could make the server and browser disagree and React reported an error (seen once in the
  first full run; not seen in the two full runs after the fix).

## 7a. Hospital safety (unchanged and re-checked)
Dummy data only; 0 messages sent in the whole local database (failed 52, queued 44, skipped 130, uncertain 52 from dummy
fixtures); 16 WhatsApp switch rows, 0 sending on, 0 reminders on; 64 booking rules, all staff approval ON and auto-confirm
OFF; 17 wording approvals, all the non-safety test key "greeting" in sandbox hospitals, all withdrawn. The five backend live
switches are false in `.env`; `MEDICORE_WEB_ALLOW_ENABLE_SWITCHES=false`. Irreversible test steps ran only in new sandbox
hospitals.

## 8. Unit tests (Vitest), 20 Dec 2026
**187 passed, 0 failed, 0 skipped** in 23 files (179 before F7; 8 new).

| File | Passed | Failed | Skipped |
|---|---|---|---|
| tests/appointments-logic.test.ts | 17 | 0 | 0 |
| tests/appointments-ui.test.tsx | 3 | 0 | 0 |
| tests/bff.test.ts | 17 | 0 | 0 |
| tests/client.test.ts | 4 | 0 | 0 |
| tests/components.test.tsx | 5 | 0 | 0 |
| tests/dashboard-logic.test.ts | 13 | 0 | 0 |
| tests/dashboard-ui.test.tsx | 6 | 0 | 0 |
| tests/doctors-logic.test.ts | 13 | 0 | 0 |
| tests/doctors-ui.test.tsx | 9 | 0 | 0 |
| tests/f7-hardening.test.tsx (new) | 8 | 0 | 0 |
| tests/handovers-logic.test.ts | 15 | 0 | 0 |
| tests/handovers-ui.test.tsx | 2 | 0 | 0 |
| tests/i18n.test.ts | 6 | 0 | 0 |
| tests/patients-logic.test.ts | 3 | 0 | 0 |
| tests/patients-ui.test.tsx | 5 | 0 | 0 |
| tests/proxy.test.ts | 5 | 0 | 0 |
| tests/roles.test.ts | 2 | 0 | 0 |
| tests/routes.test.ts | 6 | 0 | 0 |
| tests/session.test.ts | 12 | 0 | 0 |
| tests/settings-logic.test.ts | 12 | 0 | 0 |
| tests/settings-ui.test.tsx | 4 | 0 | 0 |
| tests/whatsapp-logic.test.ts | 16 | 0 | 0 |
| tests/whatsapp-ui.test.tsx | 4 | 0 | 0 |
| **Total (23 files)** | **187** | **0** | **0** |

## 9. Browser tests (Playwright, Chrome), 20 Dec 2026
Run with `scripts/e2e-local.sh` (fresh dummy data and tokens). **78 passed, 0 failed, 0 skipped** in 9 files, in two full
runs after the last change (69 before F7; 9 new quality checks). An earlier full run had 1 failure (the React warning
in 7), which was fixed.

| File | Passed | Failed | Skipped |
|---|---|---|---|
| e2e/appointments.spec.ts | 10 | 0 | 0 |
| e2e/dashboard.spec.ts | 9 | 0 | 0 |
| e2e/doctors.spec.ts | 8 | 0 | 0 |
| e2e/handovers.spec.ts | 10 | 0 | 0 |
| e2e/patients.spec.ts | 5 | 0 | 0 |
| e2e/quality.spec.ts (new) | 9 | 0 | 0 |
| e2e/settings.spec.ts | 8 | 0 | 0 |
| e2e/smoke.spec.ts | 7 | 0 | 0 |
| e2e/whatsapp.spec.ts | 12 | 0 | 0 |
| **Total (9 files)** | **78** | **0** | **0** |

The 9 quality checks: every screen in English (1) and Urdu (2) at 3 sizes with axe and overflow, sign-in page (3), dialogs
and focus (4), skip link (5), security headers / robots / browser storage / proxy refusals (6), session ended (7), offline (8),
final screenshots (9).

## 10. Backend
Full suite from a clean copy without the development .env: **2157 passed, 0 failed, 0 skipped** in 60 files (1032.8 s).
SHA-256 comparison with the approved backend: **212 of 212 files identical**. Details per file in backend-regression-F7.md.

## 11. Remaining limitations
Need a backend step (none built, none invented): production sign-in via an identity provider; server-side enforcement of
the pilot approval rule; patient search by name, registration and editing; doctor and department lists, adding doctors;
restoring a cancelled sitting; listing leave reasons; audit-log reader; reports; date-range bookings list (the month view
makes 28 to 31 calls). Frontend: no idle time-out; no Roman Urdu UI; Urdu not yet reviewed by a native speaker; a manual
screen-reader pass is still recommended; tested in Chrome only (no Safari/Firefox/Edge run in this environment).

## 12. Deployment-readiness checklist (for the separate, approved Render step)
| # | Item | Status |
|---|---|---|
| 1 | Production staff sign-in (identity provider issuing staff tokens the backend accepts) | **Blocker: not available** |
| 2 | Pilot approval rule enforced server-side (F4) | **Blocker: not done (backend step)** |
| 3 | Native-speaker review of Urdu UI text; hospital/legal approval of patient wording | Open |
| 4 | SAIF's full integration test using INTEGRATION-TEST-GUIDE.md | Open (next phase) |
| 5 | `MEDICORE_WEB_SESSION_SECRET` (32+ random chars) set as a host secret, never in code | To do at deploy |
| 6 | `MEDICORE_WEB_DEV_SIGNIN=false`; `MEDICORE_WEB_COOKIE_SECURE` unset or true (HTTPS only) | To do at deploy |
| 7 | `MEDICORE_WEB_ORIGIN` = the public https address (same-origin check behind Render's proxy) | To do at deploy |
| 8 | `MEDICORE_API_URL` = the backend's private address; backend not public except its webhook | To do at deploy |
| 9 | `MEDICORE_WEB_ALLOW_ENABLE_SWITCHES=false`; all five backend live switches false | Ready (kept) |
| 10 | Build `npm ci && npm run build`, start `npm start` (uses `PORT`), Node 22 | Ready |
| 11 | Security headers, CSP, noindex, no secrets in browser files, 0 known vulnerabilities | Ready (re-check at deploy) |
| 12 | Accessibility (0 axe violations), layouts at 3 sizes, English and Urdu | Ready (manual screen-reader pass recommended) |
| 13 | Backend unchanged, 2157 tests passing | Ready |
| 14 | Real patient data, real WhatsApp numbers, Meta credentials | Not used anywhere; must stay out until approved |
