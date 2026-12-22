# Backend regression runs during F2 (17 Dec 2026)

Backend unchanged: `diff -rq` against project files `agent1-receptionist/medicore-ai/` shows no difference.

- Run 1 (F2 delivery, about 13:10-13:33 PKT, from the local backend folder WITH its dev `.env`): 2155 passed, 2 failed, 0 skipped.
  Both failures came from that `.env` (it sets `MEDICORE_INTERNAL_SIGNING_SECRET=` empty; the tests expect it unset).
- Run 2 (F2 polish, about 14:05-14:28 PKT, from an identical copy WITHOUT the dev `.env`, as the delivered ZIP is): per file below.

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
| **Total (60 files)** | **2157** | **0** | **0** |
