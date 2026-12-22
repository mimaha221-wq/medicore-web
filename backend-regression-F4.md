# Backend regression and backend diff for F4

Date: 17 December 2026, 21:01 to 21:17 PKT. The backend was NOT changed in F4.

## Full backend suite

Run from a fresh copy of the unchanged backend without the local dev `.env` (as in the delivered backend ZIP):
`python -m pytest -q -p no:cacheprovider -rA --junitxml=...`, local PostgreSQL 16, all switches off.

**Result: 2157 passed, 0 failed, 0 skipped, 0 errors, 60 files, 945 s.**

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

## File-by-file backend diff

Every file of the local backend used for testing (`/home/user/backend`) compared by SHA-256 with the approved backend in project
files (`/mnt/project-files/agent1-receptionist/medicore-ai/`). Left out: the local `.env`, Python caches and the local
`medicore_ai.egg-info` install folder (not part of the approved copy).

**files in local backend: 212; in approved copy: 212; identical: 212; different: 0; only local: []; only approved: []**

| File | SHA-256 (first 12) | Compared with approved copy |
|---|---|---|
| .env.example | 179ec8ce6bf5 | identical |
| .gitignore | 696bdbdba47c | identical |
| CHANGES-step2.md | dc05ea351a48 | identical |
| CHANGES-step3.1.md | 11022b86e4e4 | identical |
| CHANGES-step3.2.md | aae523b1b382 | identical |
| CHANGES-step3.3.md | e641f42143b1 | identical |
| CHANGES-step3.4.md | 001e751ac8cb | identical |
| CHANGES-step3.5a.md | 6d1f6a52c31b | identical |
| CHANGES-step3.5b-final.md | 84c222d838dc | identical |
| CHANGES-step3.5b-patch.md | fd9b0ba29cbd | identical |
| CHANGES-step3.5b.md | ba9d5029f39a | identical |
| CHANGES-step3.5c-patch.md | 7e1d5a67e3f2 | identical |
| CHANGES-step3.5c.md | 3a40a285ffb7 | identical |
| CHANGES-step3.5d-fix.md | a7662d995530 | identical |
| CHANGES-step3.5d.md | 994b20737088 | identical |
| CHANGES-step3.5e-followup.md | 8fc39791a283 | identical |
| CHANGES-step3.5e.md | c3a1382dbf33 | identical |
| README.md | 5a0ce894b098 | identical |
| alembic.ini | d01a97b1fa5a | identical |
| docker-compose.yml | 84ff1d156b1c | identical |
| docker/postgres-init.sql | 8e36e2eb7ce4 | identical |
| docker/worker.Dockerfile | c44279e7371d | identical |
| docs/meta-test-account-setup.md | da0fef1f0d03 | identical |
| docs/sandbox-checklist-3.5e.md | 6bf3b335bcc4 | identical |
| docs/wording-review-step3.4.md | 70b64590272f | identical |
| medicore/__init__.py | e3b0c44298fc | identical |
| medicore/agents/__init__.py | 6a3f82a6ebf2 | identical |
| medicore/agents/booking/__init__.py | 002df80c948c | identical |
| medicore/agents/booking/graph.py | 28af27839fa8 | identical |
| medicore/agents/booking/llm.py | c901786c2ae6 | identical |
| medicore/agents/booking/prompts.py | df565246086b | identical |
| medicore/agents/booking/runner.py | f244844ca66e | identical |
| medicore/agents/booking/state.py | a1f583884d4c | identical |
| medicore/agents/booking/store.py | 862190d73bc4 | identical |
| medicore/agents/booking/templates.py | 9930d7754e89 | identical |
| medicore/api/__init__.py | e3b0c44298fc | identical |
| medicore/api/availability.py | 1a7bf871fae8 | identical |
| medicore/api/health.py | 04e1b7fb4ca7 | identical |
| medicore/api/internal_reminders.py | 00dfba22dc3e | identical |
| medicore/api/receptionist.py | 24abba89bd2e | identical |
| medicore/api/staff.py | 185ea24efd61 | identical |
| medicore/api/staff_handoffs.py | 67868f16b8a4 | identical |
| medicore/api/staff_whatsapp.py | e9d76eb8c437 | identical |
| medicore/api/whatsapp.py | cd99b4a26fc8 | identical |
| medicore/channels/__init__.py | 7a403e12cd73 | identical |
| medicore/channels/whatsapp/__init__.py | 7bb7f5c451fd | identical |
| medicore/channels/whatsapp/alerts.py | 39dd2c96d33b | identical |
| medicore/channels/whatsapp/client.py | af9de36ab850 | identical |
| medicore/channels/whatsapp/identity.py | 5aaaff68c929 | identical |
| medicore/channels/whatsapp/payloads.py | c7ba18d54a87 | identical |
| medicore/channels/whatsapp/signature.py | ead83ee8d519 | identical |
| medicore/channels/whatsapp/statuses.py | 1a9a9181371f | identical |
| medicore/channels/whatsapp/store.py | 7ad842c41977 | identical |
| medicore/channels/whatsapp/texts.py | 8bd8ad65b9c2 | identical |
| medicore/core/__init__.py | e3b0c44298fc | identical |
| medicore/core/auth.py | cfe06567b863 | identical |
| medicore/core/config.py | c7191825caeb | identical |
| medicore/core/logging.py | 9368b91b296f | identical |
| medicore/core/security.py | 7ec2747908a0 | identical |
| medicore/core/signing.py | 6ac7750e95f1 | identical |
| medicore/db/__init__.py | e3b0c44298fc | identical |
| medicore/db/base.py | 87156ab2134f | identical |
| medicore/db/models.py | e9e5b53263dd | identical |
| medicore/db/seed.py | 5fed786c3d8a | identical |
| medicore/db/session.py | a78f3a3ff449 | identical |
| medicore/db/types.py | daa7663de5ee | identical |
| medicore/main.py | c31fb97bc641 | identical |
| medicore/receptionist/__init__.py | e3b0c44298fc | identical |
| medicore/receptionist/escalation.py | 8357685cf93a | identical |
| medicore/receptionist/knowledge.py | e0b0690635e9 | identical |
| medicore/receptionist/language.py | b7e2a70b1000 | identical |
| medicore/receptionist/pipeline.py | 9844567d80fc | identical |
| medicore/receptionist/responses.py | 9780672673db | identical |
| medicore/receptionist/safety.py | c39a548581c2 | identical |
| medicore/receptionist/text.py | 5e8a629d44ef | identical |
| medicore/services/__init__.py | 8c1467b1e83c | identical |
| medicore/services/availability.py | 49c1cf07138f | identical |
| medicore/services/booking.py | eaadf0cd5995 | identical |
| medicore/services/booking_text.py | 5adb989daf06 | identical |
| medicore/services/consent.py | cc4013641bd6 | identical |
| medicore/services/dates.py | 7b83ad8cdc3f | identical |
| medicore/services/handoff.py | eaf70d71a8eb | identical |
| medicore/services/inbound.py | 83ac6fb79fcf | identical |
| medicore/services/jobqueue.py | 07d5c4f09179 | identical |
| medicore/services/notifications.py | e04644af43bd | identical |
| medicore/services/outbox.py | d96f92cb3f87 | identical |
| medicore/services/outbox_gate.py | 73c16c4e3ece | identical |
| medicore/services/policy.py | d48c2a321047 | identical |
| medicore/services/reminders.py | a1f3ab12cb15 | identical |
| medicore/services/sending_switch.py | 187a8b7a1313 | identical |
| medicore/services/templates.py | b903fed19690 | identical |
| medicore/services/wording.py | 10fb5a2d7cf7 | identical |
| medicore/tools/__init__.py | 79d9f5380c34 | identical |
| medicore/tools/booking_tools.py | 0fce8632dd79 | identical |
| medicore/tools/context.py | a893e6a71c28 | identical |
| medicore/tools/mcp_server.py | 4ca5a36addf8 | identical |
| medicore/worker.py | 6b95b15d2e87 | identical |
| migrations/env.py | c16de1ace0e2 | identical |
| migrations/script.py.mako | dba2f98f7647 | identical |
| migrations/versions/0001_foundation_schema.py | b8325f0d4178 | identical |
| migrations/versions/0002_faq_roman_urdu.py | 1e6198964080 | identical |
| migrations/versions/0003_booking_schema.py | 0d69ab113fd5 | identical |
| migrations/versions/0004_defaults_and_reschedule.py | cd99cba01316 | identical |
| migrations/versions/0005_booking_flows.py | 394d3169243b | identical |
| migrations/versions/0006_whatsapp_foundations.py | e35fc08c499f | identical |
| migrations/versions/0007_whatsapp_security_patch.py | 0dbe0eccc40a | identical |
| migrations/versions/0008_whatsapp_sending.py | 0bb43f1bcce3 | identical |
| migrations/versions/0009_whatsapp_notifications.py | 76a864a08723 | identical |
| migrations/versions/0010_handoff.py | a61c92441899 | identical |
| pyproject.toml | 3ad61e869a64 | identical |
| scripts/chat_dev.py | c1cc2b5a61f5 | identical |
| scripts/dev_token.py | 7069030d8c7c | identical |
| scripts/generate_keys.py | b35d6cd6f38e | identical |
| scripts/live_eval.py | 9982a419869f | identical |
| scripts/mcp_dev.py | 6358e6da690e | identical |
| scripts/run_reminders.py | 4ff2a10c500b | identical |
| scripts/wa_alerts.py | 4c628dca14dc | identical |
| scripts/wa_dev_ready.py | b6461993d773 | identical |
| scripts/wa_fake_meta.py | 6215789a9003 | identical |
| scripts/wa_sandbox_cleanup.py | cc6dd25e1ed4 | identical |
| scripts/wa_sandbox_preflight.py | 9e04b75a97aa | identical |
| scripts/wa_simulate.py | d18e5e401911 | identical |
| scripts/wa_try_booking.py | 3343cdb55d32 | identical |
| scripts/wording_review.py | 723f9d2d18f1 | identical |
| tests/__init__.py | e3b0c44298fc | identical |
| tests/conftest.py | d94380728402 | identical |
| tests/fake_llm.py | 19c2526e9fe5 | identical |
| tests/fixtures/whatsapp/README.md | 55d9cd775638 | identical |
| tests/fixtures/whatsapp/account_update.json | 8fbb331bc806 | identical |
| tests/fixtures/whatsapp/bsuid_only_message.json | 56c87e4db5ce | identical |
| tests/fixtures/whatsapp/button_reply.json | 808321ef9e21 | identical |
| tests/fixtures/whatsapp/interactive_reply.json | 3c64041df0c9 | identical |
| tests/fixtures/whatsapp/media_messages.json | 67e4d67908fc | identical |
| tests/fixtures/whatsapp/mixed_malformed.json | aa145078a444 | identical |
| tests/fixtures/whatsapp/not_whatsapp.json | 6050ad23604d | identical |
| tests/fixtures/whatsapp/other_field.json | 900fffb19ba7 | identical |
| tests/fixtures/whatsapp/status_failed.json | e0e6d99b3880 | identical |
| tests/fixtures/whatsapp/statuses.json | 11c664080b93 | identical |
| tests/fixtures/whatsapp/system_changed_number.json | 93a493bdde16 | identical |
| tests/fixtures/whatsapp/system_changed_user_id.json | a4ccf9920b2d | identical |
| tests/fixtures/whatsapp/text_message.json | e98eff72d0d8 | identical |
| tests/fixtures/whatsapp/text_message_urdu.json | 4c5ee7d8705c | identical |
| tests/fixtures/whatsapp/text_staff.json | 7438aa53023c | identical |
| tests/fixtures/whatsapp/two_hospitals_batch.json | 7dc8142228c5 | identical |
| tests/fixtures/whatsapp/unknown_fields.json | 4647515529fa | identical |
| tests/fixtures/whatsapp/webhook_errors.json | 74f303d01d37 | identical |
| tests/mcp_helpers.py | 9bc17dd04aa3 | identical |
| tests/test_api.py | b4dc071c6353 | identical |
| tests/test_appointment_questions.py | 782226e7de92 | identical |
| tests/test_availability.py | 10e6042460ac | identical |
| tests/test_booking_agent.py | f76a6d993d8e | identical |
| tests/test_booking_agent_security.py | db82740a2cec | identical |
| tests/test_booking_db.py | c0943c9904a7 | identical |
| tests/test_booking_flows_db.py | 41446e8cad09 | identical |
| tests/test_booking_service.py | ecebd79f0e53 | identical |
| tests/test_database.py | b8dd1c4b3f93 | identical |
| tests/test_dates.py | 9d510262ab78 | identical |
| tests/test_db_defaults.py | 08de152752ca | identical |
| tests/test_handoff_patient_side.py | c9f84adadf86 | identical |
| tests/test_handoff_routes.py | 128ac02a798b | identical |
| tests/test_handoff_schema.py | 90d4f2ee6ea1 | identical |
| tests/test_handoff_staff_reply.py | f00bb352a020 | identical |
| tests/test_handoff_timeout.py | f88238aeee1c | identical |
| tests/test_language.py | 4a2d1a58e3cb | identical |
| tests/test_language_script.py | aa1595a3aab4 | identical |
| tests/test_mcp_security.py | 94cc373fe0d6 | identical |
| tests/test_mcp_tools.py | cbe48e8e9681 | identical |
| tests/test_receptionist.py | 79cc32944806 | identical |
| tests/test_safety.py | 0ff654b47b92 | identical |
| tests/test_sandbox_tools.py | eaf0494df936 | identical |
| tests/test_security.py | a044940346dd | identical |
| tests/test_staff_api.py | a49c109e3c9a | identical |
| tests/test_staff_auth.py | 434ceb3f4771 | identical |
| tests/test_step2_wording.py | 82e903a1e7de | identical |
| tests/test_whatsapp_3_5c_patch.py | 036e01f5adb9 | identical |
| tests/test_whatsapp_decisions.py | d3d27e4ff21c | identical |
| tests/test_whatsapp_e2e.py | 5dff1dda2f6b | identical |
| tests/test_whatsapp_handoff_notifications.py | 0eb534b6ae91 | identical |
| tests/test_whatsapp_inbound.py | fc536a8b057d | identical |
| tests/test_whatsapp_jobqueue.py | 3b0ccad3c54f | identical |
| tests/test_whatsapp_optin.py | 03e4c9b95354 | identical |
| tests/test_whatsapp_optout_rules.py | 0ac045b6fc02 | identical |
| tests/test_whatsapp_patch.py | 5614010ca66b | identical |
| tests/test_whatsapp_payloads.py | 9ba225c86f84 | identical |
| tests/test_whatsapp_reminder_endpoint.py | e9531df4393e | identical |
| tests/test_whatsapp_reminder_switch.py | d797c5ef34fd | identical |
| tests/test_whatsapp_reminders.py | dc84d8e74ba1 | identical |
| tests/test_whatsapp_safety.py | f2fd1063a438 | identical |
| tests/test_whatsapp_schema.py | e5a5f6fcc7e9 | identical |
| tests/test_whatsapp_security.py | 8e74535c14c8 | identical |
| tests/test_whatsapp_security_3_5e.py | 7615b654ea99 | identical |
| tests/test_whatsapp_send_concurrency.py | b3275e38673e | identical |
| tests/test_whatsapp_send_gate.py | 31391b943944 | identical |
| tests/test_whatsapp_send_security.py | ab6025129678 | identical |
| tests/test_whatsapp_sender.py | 0fb50e358097 | identical |
| tests/test_whatsapp_sending_switch.py | e90d6d59ea10 | identical |
| tests/test_whatsapp_signature.py | 415c43ec991d | identical |
| tests/test_whatsapp_statuses.py | 44184100929a | identical |
| tests/test_whatsapp_stop_booking.py | 07ec87807b71 | identical |
| tests/test_whatsapp_template_security.py | d27c6452d721 | identical |
| tests/test_whatsapp_template_send.py | dbbe4b8e8993 | identical |
| tests/test_whatsapp_templates.py | ba9e3507bce4 | identical |
| tests/test_whatsapp_webhook.py | bfcca62ae388 | identical |
| tests/test_whatsapp_window.py | 5251450125c0 | identical |
| tests/test_whatsapp_wording_data.py | fddf27cefc01 | identical |
| tests/test_wording.py | 5e117d2ba916 | identical |
| tests/test_worker_service.py | a48c8b4e9446 | identical |
| tests/wa_handoff_helpers.py | ea826ed83753 | identical |
| tests/wa_helpers.py | 06fdc6f80332 | identical |
| tests/wa_inbound_helpers.py | 0f1bebc4dfc0 | identical |
| tests/wa_notify_helpers.py | 82f83d73a27c | identical |
| tests/wa_send_helpers.py | 5af0ac6d6bce | identical |

## Safety state after all F4 runs (local database, dummy data)

- `outbound_messages`: failed 32, queued 32, skipped 80, uncertain 32; **sent / delivered / read: 0**. (Settings writes no outbox
  rows; these come from the F2/F3 fixtures and tests, re-run in the full browser suite. No worker runs.)
- `hospital_whatsapp_sending`: 10 rows, all in disposable `e2e-sandbox-*` hospitals, all off. No row for the demo or the other test hospital.
- `reply_wording_approvals`: 0 active.
- `booking_policies`: every row in every hospital has staff approval ON and auto-confirm OFF. The demo hospital still has only its
  hospital-wide rules, unchanged (10 min hold, 120 min notice, 30 days, 3 per phone, 3 slots). Department rules were added only in
  5 disposable `e2e-settings-*` hospitals.
- `.env`: MEDICORE_WHATSAPP_ENABLED, MEDICORE_BOOKING_AGENT_ENABLED, MEDICORE_REMINDERS_ENABLED, MEDICORE_WHATSAPP_ALLOW_REAL_META,
  MEDICORE_ENGLISH_TEMPLATE_FALLBACK_ALLOWED all false. Frontend `.env.local`: MEDICORE_WEB_ALLOW_ENABLE_SWITCHES=false.
