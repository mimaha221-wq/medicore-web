# CHANGES: frontend step F0 (foundation)

Date: 16 December 2026. New project `medicore-web` (version 0.1.0-f0). **No backend file was changed.**
Approved scope: SAIF approved G1 to G6 (all recommended) on 16 Dec 2026, 22:23 PKT, "Start F0 only".
F1 has NOT been started.

## Results (all run on 16 Dec 2026 against a copy of the 3.5e follow-up backend, development mode, all switches off)

| Check | Result |
|---|---|
| `tsc --noEmit` | 0 errors |
| `next build` (Next.js 16.5.2) | success, 14 routes |
| `npm audit --omit=dev` | 0 vulnerabilities |
| Vitest: tests/bff.test.ts | 15 passed, 0 failed, 0 skipped |
| Vitest: tests/session.test.ts | 12 passed, 0 failed, 0 skipped |
| Vitest: tests/routes.test.ts | 6 passed, 0 failed, 0 skipped |
| Vitest: tests/i18n.test.ts | 6 passed, 0 failed, 0 skipped |
| Vitest: tests/proxy.test.ts | 5 passed, 0 failed, 0 skipped |
| Vitest: tests/components.test.tsx | 5 passed, 0 failed, 0 skipped |
| Vitest: tests/client.test.ts | 3 passed, 0 failed, 0 skipped |
| Vitest: tests/roles.test.ts | 2 passed, 0 failed, 0 skipped |
| **Vitest total** | **54 passed, 0 failed, 0 skipped (8 files)** |
| Playwright e2e/smoke.spec.ts (live app + live backend, Chrome) | 7 passed, 0 failed, 0 skipped |

Manual checks with curl against the live backend: sign-in refused without the CSRF header (403), from another
origin (403) and with a forged signature (backend 401); receptionist reads the approval queue and booking rules
(200) and is refused the switch state (backend 403); admin is refused all three switch-ON routes by the proxy
(403 switch_locked_by_frontend, backend never called); path traversal (404); tampered cookie (401); sign-out removes
the cookie; the staff token does not appear in any page HTML.

## Correction to the plan

The plan said 56 staff routes (24 + 24 + 8). The new test that compares the allowlist with the backend's own
OpenAPI found 55: `staff_whatsapp.py` has 23 routes, not 24. All 55 are in the allowlist. The plan page was
corrected (two numbers). No feature or screen changes.

## Files created (all new)

Config: `package.json`, `package-lock.json`, `tsconfig.json`, `next.config.ts`, `postcss.config.mjs`,
`vitest.config.mts`, `playwright.config.ts`, `.env.example`, `.gitignore`, `README.md`, `CHANGES-F0.md`,
`scripts/gen-api.mjs`, `proxy.ts`

Server: `lib/server/config.ts`, `lib/server/session.ts`, `lib/server/routes.ts`, `lib/server/bff.ts`, `lib/server/auth.ts`,
`app/api/bff/[...path]/route.ts`, `app/api/session/route.ts`

Shared / client: `lib/shared/roles.ts`, `lib/shared/cookies.ts`, `lib/api/schema.d.ts` (generated), `lib/api/client.ts`,
`lib/api/errors.ts`, `lib/ui/cn.ts`, `lib/ui/nav.ts`, `lib/ui/format.ts`

i18n: `i18n/routing.ts`, `i18n/request.ts`, `messages/en.json`, `messages/ur.json` (149 keys each)

Pages: `app/globals.css`, `app/icon.svg`, `app/[locale]/layout.tsx`, `app/[locale]/not-found.tsx`,
`app/[locale]/(auth)/sign-in/page.tsx`, `app/[locale]/(app)/layout.tsx`, `loading.tsx`, `error.tsx`,
`dashboard/page.tsx`, `gallery/page.tsx`, and placeholders `appointments`, `patients`, `doctors`, `handovers`,
`whatsapp`, `reports`, `audit`, `settings` (`page.tsx` each)

Components: `components/Providers.tsx`; `components/ui/` Button, Card, StatusChip, Feedback, Field, LockedToggle,
Kpi, Table; `components/shell/` AppShell, SafetyStatus, icons; `components/brand/` Logo, DoctorIllustration,
WelcomeBanner; `components/pages/` SignInForm, ConnectionCard, SectionPlaceholder, Gallery

Tests: `tests/*.test.ts(x)` (8 files), `tests/setup.ts`, `tests/stubs/server-only.ts`, `e2e/smoke.spec.ts`

## Decisions made inside F0 (please confirm)

1. Extra frontend-only lock `MEDICORE_WEB_ALLOW_ENABLE_SWITCHES=false`: the proxy refuses the three switch-ON
   routes even for admins. It adds to the backend's checks and changes none of them.
2. Hospital name comes from settings (`MEDICORE_WEB_HOSPITAL_NAME_EN/UR`) because no backend route serves it.
3. Sign-in check calls `GET /booking-policies` (read-only, receptionist level, not audited) to prove the token.
4. The sidebar's "Live switches" panel reads `GET /whatsapp/sending` and `/whatsapp/reminders` for supervisors
   and admins every 30 s; receptionists see a note, because the backend allows only supervisors to read them.
5. Component gallery is a page in the sidebar during development (can be hidden before deployment).
6. Western digits in Urdu (design decision from the visual direction).

## Not in F0

Appointments (F1), hand-overs (F2), WhatsApp agent, consent, STOP, reminders and templates screens (F3),
patients, doctors and settings (F4), full dashboard (F5). Reports and audit logs show "Not available yet"
because the backend has no route for them. No deployment, no GitHub, every live switch stays off.
