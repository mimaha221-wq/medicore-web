# Backend regression for F3

Date: 17 December 2026, 15:06 to 15:21 PKT. The backend was NOT changed in F3: `diff -rq` of the local backend against
`/mnt/project-files/agent1-receptionist/medicore-ai/` shows no difference (only the local `.env`, caches and the
`medicore_ai.egg-info` install folder exist locally).

Run: a fresh copy of the unchanged backend without the local dev `.env` (as in the delivered backend ZIP),
`python -m pytest -q -p no:cacheprovider -rA --junitxml=...`, local PostgreSQL 16, all switches off.

**Result: 2157 passed, 0 failed, 0 skipped, 0 errors, 60 files, 911 s.**

| File | Passed | Failed | Skipped |
|---|---|---|---|
| tests/test_api.py | 3 | 0 | 0 |
| tests/test_appointment_questions.py | 41 | 0 | 0 |
| tests/test_availability.py | 26 | 0 | 0 |
| tests/test_booking_agent.py | 50 | 0 | 0 |
| tests/test_booking_agent_security.py | 18 | 0 | 0 |
| tests/test_booking_db.py | 39 | 0 | 0 |
| tests/test_booking_flows_db.py | 9 | 0 | 0 |
| tests/test_booking_service.py | 29 | 0 | 0 |
| tests/test_database.py | 16 | 0 | 0 |
| tests/test_dates.py | 80 | 0 | 0 |
| tests/test_db_defaults.py | 17 | 0 | 0 |
| tests/test_handoff_patient_side.py | 18 | 0 | 0 |
| tests/test_handoff_routes.py | 46 | 0 | 0 |
| tests/test_handoff_schema.py | 16 | 0 | 0 |
| tests/test_handoff_staff_reply.py | 42 | 0 | 0 |
| tests/test_handoff_timeout.py | 22 | 0 | 0 |
| tests/test_language.py | 21 | 0 | 0 |
| tests/test_language_script.py | 34 | 0 | 0 |
| tests/test_mcp_security.py | 33 | 0 | 0 |
| tests/test_mcp_tools.py | 18 | 0 | 0 |
| tests/test_receptionist.py | 35 | 0 | 0 |
| tests/test_safety.py | 125 | 0 | 0 |
| tests/test_sandbox_tools.py | 14 | 0 | 0 |
| tests/test_security.py | 28 | 0 | 0 |
| tests/test_staff_api.py | 14 | 0 | 0 |
| tests/test_staff_auth.py | 25 | 0 | 0 |
| tests/test_step2_wording.py | 23 | 0 | 0 |
| tests/test_whatsapp_3_5c_patch.py | 158 | 0 | 0 |
| tests/test_whatsapp_decisions.py | 41 | 0 | 0 |
| tests/test_whatsapp_e2e.py | 30 | 0 | 0 |
| tests/test_whatsapp_handoff_notifications.py | 15 | 0 | 0 |
| tests/test_whatsapp_inbound.py | 51 | 0 | 0 |
| tests/test_whatsapp_jobqueue.py | 31 | 0 | 0 |
| tests/test_whatsapp_optin.py | 61 | 0 | 0 |
| tests/test_whatsapp_optout_rules.py | 79 | 0 | 0 |
| tests/test_whatsapp_patch.py | 72 | 0 | 0 |
| tests/test_whatsapp_payloads.py | 38 | 0 | 0 |
| tests/test_whatsapp_reminder_endpoint.py | 28 | 0 | 0 |
| tests/test_whatsapp_reminder_switch.py | 20 | 0 | 0 |
| tests/test_whatsapp_reminders.py | 48 | 0 | 0 |
| tests/test_whatsapp_safety.py | 16 | 0 | 0 |
| tests/test_whatsapp_schema.py | 51 | 0 | 0 |
| tests/test_whatsapp_security.py | 23 | 0 | 0 |
| tests/test_whatsapp_security_3_5e.py | 33 | 0 | 0 |
| tests/test_whatsapp_send_concurrency.py | 11 | 0 | 0 |
| tests/test_whatsapp_send_gate.py | 42 | 0 | 0 |
| tests/test_whatsapp_send_security.py | 29 | 0 | 0 |
| tests/test_whatsapp_sender.py | 71 | 0 | 0 |
| tests/test_whatsapp_sending_switch.py | 20 | 0 | 0 |
| tests/test_whatsapp_signature.py | 32 | 0 | 0 |
| tests/test_whatsapp_statuses.py | 17 | 0 | 0 |
| tests/test_whatsapp_stop_booking.py | 33 | 0 | 0 |
| tests/test_whatsapp_template_security.py | 15 | 0 | 0 |
| tests/test_whatsapp_template_send.py | 22 | 0 | 0 |
| tests/test_whatsapp_templates.py | 67 | 0 | 0 |
| tests/test_whatsapp_webhook.py | 55 | 0 | 0 |
| tests/test_whatsapp_window.py | 17 | 0 | 0 |
| tests/test_whatsapp_wording_data.py | 22 | 0 | 0 |
| tests/test_wording.py | 57 | 0 | 0 |
| tests/test_worker_service.py | 10 | 0 | 0 |
| **Total** | **2157** | **0** | **0** |

## Safety state after the backend run and all browser runs (local database)

- `outbound_messages`: failed 22, queued 28 (16 staff replies + 12 follow-ups from the F2 handover browser tests; no worker runs), skipped 55, uncertain 22; **sent / delivered / read: 0**.
- `hospital_whatsapp_sending`: 8 rows, all for disposable `e2e-sandbox-*` hospitals; sending, reminders and English fallback all false.
  No row for the demo hospital or the other test hospital.
- `reply_wording_approvals`: 0 active.
- Demo hospital reminder timing: 18:00, quiet 21:00 to 08:00 (unchanged).
- `.env`: MEDICORE_WHATSAPP_ENABLED, MEDICORE_BOOKING_AGENT_ENABLED, MEDICORE_REMINDERS_ENABLED, MEDICORE_WHATSAPP_ALLOW_REAL_META,
  MEDICORE_ENGLISH_TEMPLATE_FALLBACK_ALLOWED all false.
- 11 disposable sandbox hospitals exist in the local database from repeated browser runs (synthetic data only).
