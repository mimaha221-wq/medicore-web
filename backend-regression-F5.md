# Backend regression for F5

The backend was **not changed** in F5.

## Full backend test suite
- Run on 17 Dec 2026, 21:51 to 22:07 PKT.
- Source: a fresh copy of /home/user/backend with the local development .env removed, so settings come from code defaults.
- Command: `python -m pytest -q -p no:cacheprovider -rA --junitxml=...`
- Result: **2157 passed, 0 failed, 0 skipped**, in 60 files, 957.6 s.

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

## File-by-file backend comparison (SHA-256)
- Approved backend (/mnt/project-files/agent1-receptionist/medicore-ai) compared with the backend that served all F5 tests (/home/user/backend).
- Skipped: .env, __pycache__, .pytest_cache, medicore_ai.egg-info, *.pyc.
- Result: **212 of 212 files identical**; none added, none removed, none different.

```
179ec8ce6bf588790b585af07492289369bd8034249ea231457ce01d26b6c794  .env.example  IDENTICAL
696bdbdba47c8db51a4bbab3ba20ed5875c2504073cd3595c5cd728121891f3b  .gitignore  IDENTICAL
dc05ea351a488e5d0b7681403acb40cfb3a17d708746178dfdacf6f79fd44d24  CHANGES-step2.md  IDENTICAL
11022b86e4e42c6a2c491c35e72191385971a6a1483acabff7a93ce8ba59cc09  CHANGES-step3.1.md  IDENTICAL
aae523b1b38292aef3eae8d4589bc2400fa5b74ea653a430e6ec4aec0bb61648  CHANGES-step3.2.md  IDENTICAL
e641f42143b1e04a1b6c48aa805cb587d50e14e9e52240c28c4e37850db14f61  CHANGES-step3.3.md  IDENTICAL
001e751ac8cbe99fff5061d85215e8a7b8a23be35e8dc478b12420e2eba672cd  CHANGES-step3.4.md  IDENTICAL
6d1f6a52c31b6745c81e0fd2469cec2888242a261c691a2e48f85fd3ce4d338d  CHANGES-step3.5a.md  IDENTICAL
84c222d838dcbab9756b946be8ce84eed70a2241d322614c37783fef1c3287e5  CHANGES-step3.5b-final.md  IDENTICAL
fd9b0ba29cbda17e359ce22c466c180b98cd03bc468868e8e80496652c7586bb  CHANGES-step3.5b-patch.md  IDENTICAL
ba9d5029f39ad554ceb44b088bcb26f432b515fde7914cfd2cda377544ebf980  CHANGES-step3.5b.md  IDENTICAL
7e1d5a67e3f2f8413019f9f5f67f4bab7aae26cbaf5f12567d4f305b413a3037  CHANGES-step3.5c-patch.md  IDENTICAL
3a40a285ffb76f4c15c2fe219656cad11d2c2116bf09f7617bf52e26e437e498  CHANGES-step3.5c.md  IDENTICAL
a7662d9955301cf29cce0ec7cb5885afed668c02ff69acb7bccf7c2729e5d306  CHANGES-step3.5d-fix.md  IDENTICAL
994b20737088fa861f12026870d462a07818185beb4f407abca1325345034b81  CHANGES-step3.5d.md  IDENTICAL
8fc39791a2839fe85611b60ca5082821040d932508fc584fe08018bbf248fb88  CHANGES-step3.5e-followup.md  IDENTICAL
c3a1382dbf336fc9bcafb38d0d07e4338f93a5b9bb1282ab9ea772eb4ddd403d  CHANGES-step3.5e.md  IDENTICAL
5a0ce894b098855eb04f613dc3218693b32c4ca3973efa6f6bd683eb2ca8e85a  README.md  IDENTICAL
d01a97b1fa5a876528e8861074171eab42d620a6b98c47ea505ec6fcaf45392b  alembic.ini  IDENTICAL
84ff1d156b1c862869f21b8d636633ac7017b14a1c02bb9acbf4255986324cd4  docker-compose.yml  IDENTICAL
8e36e2eb7ce4de870f32b1ff1f6c3125686b2b5ea5d4f05489f518fde1161dd6  docker/postgres-init.sql  IDENTICAL
c44279e7371dc7cb2aba65caa31f0901ee38ff1de3c35c57e139ebec5ee00a0b  docker/worker.Dockerfile  IDENTICAL
da0fef1f0d03b060bc55cfad786b199f1e9d8681fd5d5450a061f55da2ea25bb  docs/meta-test-account-setup.md  IDENTICAL
6bf3b335bcc4fad1ff251f79fd249c25d3cc08c827560df897ab4fd495e9aded  docs/sandbox-checklist-3.5e.md  IDENTICAL
70b64590272f3c60dad5e47b89c640a7c170a3a6d1ae2bc917325e2c0bbf4171  docs/wording-review-step3.4.md  IDENTICAL
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  medicore/__init__.py  IDENTICAL
6a3f82a6ebf2ab8dd4dcba7166c1892a51b7e14d29e0225ce7a65055872f4902  medicore/agents/__init__.py  IDENTICAL
002df80c948c686d25961720c01cb28fea743409331f1e8c4af4f6257339a253  medicore/agents/booking/__init__.py  IDENTICAL
28af27839fa82a28427f250bfb3d025f3fc5a4b9933feb1c962640bddb00a6c9  medicore/agents/booking/graph.py  IDENTICAL
c901786c2ae665ffc01fa3dec589f07e65de9c6acd738c36e799b861126edf7a  medicore/agents/booking/llm.py  IDENTICAL
df565246086bd1fc5a6f62de6b5ef5796f4a49ce4a70eaad2b4e0ae3ca61e209  medicore/agents/booking/prompts.py  IDENTICAL
f244844ca66e131d654b5a5afe45fb0d17623f6ded9d4f2fdfd4ac528c8e6237  medicore/agents/booking/runner.py  IDENTICAL
a1f583884d4c78f3d0278d95beef80182f7934beb2314fcd6b1d8c2b250615e3  medicore/agents/booking/state.py  IDENTICAL
862190d73bc40185f097b5c6b7d30ac1c5bc3ce1ee4b4f77998c8b9f5c1327d5  medicore/agents/booking/store.py  IDENTICAL
9930d7754e8947763d86cf180b6e8d562eac61d8bb546c98c28870335964f497  medicore/agents/booking/templates.py  IDENTICAL
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  medicore/api/__init__.py  IDENTICAL
1a7bf871fae889f667df3562e803d2cf6abc301a1d976cf3f8352a45bc2f31da  medicore/api/availability.py  IDENTICAL
04e1b7fb4ca7b5cc0d73c0744334693bf777e7444934e3646ae94f89ca4ae3f7  medicore/api/health.py  IDENTICAL
00dfba22dc3eb831175f4129cf063a8e0ce336fa91dbabf8c5b2a4a9a287ba20  medicore/api/internal_reminders.py  IDENTICAL
24abba89bd2e705e7b1f2b2ed9bfa7091ed6bd8592e28119911dc07552486942  medicore/api/receptionist.py  IDENTICAL
185ea24efd6108e91cc64ecf2358b38a917a09728fa7c745f633283b1312df38  medicore/api/staff.py  IDENTICAL
67868f16b8a439c1f3c32e98f421a53430b84c7e5ab5a5859e7961b5d1c5ee1a  medicore/api/staff_handoffs.py  IDENTICAL
e9d76eb8c437c0ff8e9bf6c13f89230484c2d32a34b95f1dfa2cdf7ed3501d04  medicore/api/staff_whatsapp.py  IDENTICAL
cd99b4a26fc83d4e60d2ae31a855410b7371eb2ac15578d2d2eeed2d3ab65f1b  medicore/api/whatsapp.py  IDENTICAL
7a403e12cd735cc8568da055f943bdea4b3f292d4746d48ce421b5a24d34a6cb  medicore/channels/__init__.py  IDENTICAL
7bb7f5c451fd5e591585575e563ca17491b546bd9bb4622f409aafe4aa47bd2a  medicore/channels/whatsapp/__init__.py  IDENTICAL
39dd2c96d33b4ced040e93a12d518a7c36dbb65945417c3e8153394c1957eb7f  medicore/channels/whatsapp/alerts.py  IDENTICAL
af9de36ab850f33155d39872f06b0e2e3f3f0a5a73458e3c49ec0a06046a214f  medicore/channels/whatsapp/client.py  IDENTICAL
5aaaff68c929e92d9c8ca8a96cd3a7adb633f03c6c3771d12d663160a953c6fd  medicore/channels/whatsapp/identity.py  IDENTICAL
c7ba18d54a878fa8367a4d007cd96d5bcf93633d21b128f68c33efe2b16948e9  medicore/channels/whatsapp/payloads.py  IDENTICAL
ead83ee8d519e34a6bf66f1b260840040a0491593465b35fc254b24e21a8bea5  medicore/channels/whatsapp/signature.py  IDENTICAL
1a9a9181371f395edf3e6f1fd8142ba413c8d11ecf44ce3b178b6c8bec9c11a4  medicore/channels/whatsapp/statuses.py  IDENTICAL
7ad842c41977d27c48b81ce0d32af799cbad5a783aea507c71ddf3494a74f440  medicore/channels/whatsapp/store.py  IDENTICAL
8bd8ad65b9c2d06a914aebf2ef3fb44a3f466a0d317b4078d26ac401aac53b1a  medicore/channels/whatsapp/texts.py  IDENTICAL
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  medicore/core/__init__.py  IDENTICAL
cfe06567b863cc704a5dd1891661c507fecf2fd1ffe1116f2eedd648e40a5a33  medicore/core/auth.py  IDENTICAL
c7191825caeb7a0f62c90de6c9241ca2fc8d42c2b121ec421aca48506355b1a9  medicore/core/config.py  IDENTICAL
9368b91b296f8bb4df5b7b993773329fa242e8343210a9e286496a7d2509ba7a  medicore/core/logging.py  IDENTICAL
7ec2747908a06db5e24656167a7e931baa3eda1679346f70c6dc955032c04d4d  medicore/core/security.py  IDENTICAL
6ac7750e95f1977bdb7cce04f1e74e8ac11b0b843452568bf187bdd9140dd8cb  medicore/core/signing.py  IDENTICAL
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  medicore/db/__init__.py  IDENTICAL
87156ab2134fcfdeae636ce8e5b14a2cab8cc42782b2462094dd73f318cecefa  medicore/db/base.py  IDENTICAL
e9e5b53263ddfb112990e4a860d878d7060da19eb0cc33ac845e8cea8a07acd6  medicore/db/models.py  IDENTICAL
5fed786c3d8ae16e0b28653a97c9665924fda62df1b91bae164f199ccd9c0727  medicore/db/seed.py  IDENTICAL
a78f3a3ff449dcf100e05d1c307630d712d797a0c36b8ca6f58bb97097bf8593  medicore/db/session.py  IDENTICAL
daa7663de5eeb10b229fe66920430996507b92afb70fe14ed1f58927625d7d20  medicore/db/types.py  IDENTICAL
c31fb97bc64109562a85cc5bea9fc6d6c83c450a0bfcbd98a3331f8a02017d00  medicore/main.py  IDENTICAL
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  medicore/receptionist/__init__.py  IDENTICAL
8357685cf93a410d55ec957ba28b014f5adc9c765acc66df95e2bdd66f03f0ed  medicore/receptionist/escalation.py  IDENTICAL
e0b0690635e91b72e27cf060a88b90eef35a6f37eb7d1fe8181d07c08e38384e  medicore/receptionist/knowledge.py  IDENTICAL
b7e2a70b1000be26a0e00578d85de858e92564cb8a399ef56f2cfe1588fa984b  medicore/receptionist/language.py  IDENTICAL
9844567d80fc93f418899f234fee652bfda48dd7d51b98b1ec72817a58773d11  medicore/receptionist/pipeline.py  IDENTICAL
9780672673db650a8a438407dfccd77ef41af2400bd5f1e4d519aa28b99ed6f0  medicore/receptionist/responses.py  IDENTICAL
c39a548581c2fb65e16b0f4dafd5d74ac463ab7b7c1f7991ecedc73d2e822522  medicore/receptionist/safety.py  IDENTICAL
5e8a629d44ef15095649a6e9e832894871388193970a7be1385643eba1a59d1e  medicore/receptionist/text.py  IDENTICAL
8c1467b1e83c94139ba1de7ab5628998ca3513d952331c5b9daf438ed27e8a09  medicore/services/__init__.py  IDENTICAL
49c1cf07138f5cd5128713c4c05abc6fab630ddd97ca220e4ec8e60218e75816  medicore/services/availability.py  IDENTICAL
eaadf0cd59951fe9484cbf95e2cfc0e14b5afd747610f0816cc132cbbb92964d  medicore/services/booking.py  IDENTICAL
5adb989daf06d4bff704a05995413910c5585a42e9141cf27f62c91bfa3c3b4b  medicore/services/booking_text.py  IDENTICAL
cc4013641bd65ffdba50052af70485a42893d6dc89db51a6a77661e410cdccc1  medicore/services/consent.py  IDENTICAL
7b83ad8cdc3f80249adcb64d98ed92ce09ec4a62fa0708a490079990c6e72eab  medicore/services/dates.py  IDENTICAL
eaf70d71a8eb537700bc17bc5c35a0db834d643152a0ff8f7d2b2d6c0a9017a4  medicore/services/handoff.py  IDENTICAL
83ac6fb79fcf0582c86bce9e4e59113169c480928eda64fb981eadb9c50a7750  medicore/services/inbound.py  IDENTICAL
07d5c4f09179ee97c5f16c33d36c59996cf129d0cd602009d97a3718aa7ebbba  medicore/services/jobqueue.py  IDENTICAL
e04644af43bd3c414fc85225960787e49a3abbd342362228899c01e1baf2d317  medicore/services/notifications.py  IDENTICAL
d96f92cb3f874bc2d78317c9db63750c8cffcb847cf3e4ccbd75ba26458d2956  medicore/services/outbox.py  IDENTICAL
73c16c4e3ece742b4d145460d1edba35e18ec65d858304a3f95978b737afad21  medicore/services/outbox_gate.py  IDENTICAL
d48c2a321047bff655b647968408d946e77f94075ded723c2cc23f51c4452543  medicore/services/policy.py  IDENTICAL
a1f3ab12cb15967ff8f780a850d73b6c77f31a305cde27d0d81256e3ef4f253b  medicore/services/reminders.py  IDENTICAL
187a8b7a13136a8cbcd26710f5246f18df4faa58605d7c0f1496eac2005653c4  medicore/services/sending_switch.py  IDENTICAL
b903fed196904befdb44d02d9f325a38b5eb884296d0a7b2b114837c1d189bb7  medicore/services/templates.py  IDENTICAL
10fb5a2d7cf71691546b1d695da72644471015860e8c0ac4cbae9ace64f3a3b4  medicore/services/wording.py  IDENTICAL
79d9f5380c34e6c4dc0987c0ced2c93a5ecb78044cc76ba45ac26672182ce36b  medicore/tools/__init__.py  IDENTICAL
0fce8632dd79146eb99621b23a19af1621b08f767a5344e2ef73939313e0f79e  medicore/tools/booking_tools.py  IDENTICAL
a893e6a71c282c126c438adc26a32eb8ed8b1b1cc87e82d43ed0fa9fd19cbcd2  medicore/tools/context.py  IDENTICAL
4ca5a36addf8ef7d33ad3c2a3b8b66dbf08df2f5ad5acbe371370432609c2abf  medicore/tools/mcp_server.py  IDENTICAL
6b95b15d2e8765a3239dbc7b0c235a700b612f84c9b8259d82aa3d65324fc801  medicore/worker.py  IDENTICAL
c16de1ace0e20ba5e3bd2e65c0e9ce4a35857556c7f96bfd1585e6ebc3188745  migrations/env.py  IDENTICAL
dba2f98f764737a861c0b271f2957391b05d86d2d69b697a7cb6f39383a2cc7f  migrations/script.py.mako  IDENTICAL
b8325f0d4178558c01eb32a1841c24fc36a325778e6602f1e75c0c7581fd50b8  migrations/versions/0001_foundation_schema.py  IDENTICAL
1e6198964080cd4315f19679143c4bfe51e2928ee360d9934c6aba85bd74a5a0  migrations/versions/0002_faq_roman_urdu.py  IDENTICAL
0d69ab113fd56838442d9c956ab31e46e2584cddf9d022c4f8957120eeefbddc  migrations/versions/0003_booking_schema.py  IDENTICAL
cd99cba013165d19a328ce60ea8f460435ac5bcc327b4727132ecebe24aa5284  migrations/versions/0004_defaults_and_reschedule.py  IDENTICAL
394d3169243bacbc404b1dcb54b78a47bc9d86de808a4fba1257f7dab4b40167  migrations/versions/0005_booking_flows.py  IDENTICAL
e35fc08c499fb387cd35faa5e88bd7fcbf32a210c2f5d20c23ba7763ab641ea9  migrations/versions/0006_whatsapp_foundations.py  IDENTICAL
0dbe0eccc40afbc6890ae6eead132b68c331909fb5b5c46437b49d5d7afffa66  migrations/versions/0007_whatsapp_security_patch.py  IDENTICAL
0bb43f1bcce3f96efd5b10d268e19979908c1fc2c821c55686f052c5ff310c31  migrations/versions/0008_whatsapp_sending.py  IDENTICAL
76a864a08723a0b3ef7811cafaf45b21af568b1df24ded10741b20a08862fda4  migrations/versions/0009_whatsapp_notifications.py  IDENTICAL
a61c92441899335b0fa84a47216fec66ee65ed6f252f1d25fc205b4e0f2e2178  migrations/versions/0010_handoff.py  IDENTICAL
3ad61e869a64c17a6bb925d4bcdcec768269643ff10ba0d2971847479730ba88  pyproject.toml  IDENTICAL
c1cc2b5a61f58eaaf31827e928df8e90190ad8fcf148e9a57a79095f8a30d379  scripts/chat_dev.py  IDENTICAL
7069030d8c7cc243ad533497977618ad932d60a90b2ef5eadd62bedfbad25b61  scripts/dev_token.py  IDENTICAL
b35d6cd6f38e67de6e13cc0252e87e06807ce916a80e378643c796aa85d7350c  scripts/generate_keys.py  IDENTICAL
9982a419869f3aa09c6352605494bc8cc164c886b5caab40a2d620229622e56c  scripts/live_eval.py  IDENTICAL
6358e6da690ebf290706e0496357428c15d0f832ed1102d67027c2813d0457f5  scripts/mcp_dev.py  IDENTICAL
4ff2a10c500b48098cbf709891dc5aaeeb28ec9d70ace5cbe21c2e0be88afab3  scripts/run_reminders.py  IDENTICAL
4c628dca14dcd83c89c7e5fc5d2ccb499bdaee4ee3cd8f2e2414a75373489788  scripts/wa_alerts.py  IDENTICAL
b6461993d773f56a2ecac437559a3cb971e7a7547ec89ee43295e182c64a4a11  scripts/wa_dev_ready.py  IDENTICAL
6215789a90036cbc7849acd3b1ecd171ba0c152dd927ae52ebfd34ca998cda70  scripts/wa_fake_meta.py  IDENTICAL
cc6dd25e1ed44cbea83050cc4fd6a452abaa693aac700b3407b8906a4abf441c  scripts/wa_sandbox_cleanup.py  IDENTICAL
9e04b75a97aa50d381adcebba916b043b39d60e75e4b9ec69967d640ee1c06f8  scripts/wa_sandbox_preflight.py  IDENTICAL
d18e5e401911a2579b0f2d6854a3313d1604b2763678bdbc43042748b4c41e92  scripts/wa_simulate.py  IDENTICAL
3343cdb55d329c550ddfb1bbce0451a16de0927fd586a546a97c116c90874db1  scripts/wa_try_booking.py  IDENTICAL
723f9d2d18f1f2597d2f7b7f2611d5fca436e873af5b1e3ace3e09b3e55b7c15  scripts/wording_review.py  IDENTICAL
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  tests/__init__.py  IDENTICAL
d94380728402f7c77e8d0b05288b9201d937893d9c4e7896ed35893521c4b427  tests/conftest.py  IDENTICAL
19c2526e9fe5a4c47cda31b9440044c6d6d319c6d5240fa79aeac9df38441edf  tests/fake_llm.py  IDENTICAL
55d9cd775638e663d0a941379a252fbf58ca1a10c54902ce6fb7bc0f5cd63db8  tests/fixtures/whatsapp/README.md  IDENTICAL
8fbb331bc80608a4d4b820226fc3b2efc075110d17e0d3eaf0e744ebe1338c0a  tests/fixtures/whatsapp/account_update.json  IDENTICAL
56c87e4db5ce1296ec8ef9a39b90c919a68ce9cfe3f8befe06c4a37bbd1dc34c  tests/fixtures/whatsapp/bsuid_only_message.json  IDENTICAL
808321ef9e2138c00e1325923471b2c13df7474af8ca1bfaf355a5687d9909a2  tests/fixtures/whatsapp/button_reply.json  IDENTICAL
3c64041df0c9c3d89052758373aa86d27e524e6650c2b990fdfe0f4f0d434ef0  tests/fixtures/whatsapp/interactive_reply.json  IDENTICAL
67e4d67908fc4c7fe16774c8a4205d36a1cffb8103ce13fe8e2708df59357cfe  tests/fixtures/whatsapp/media_messages.json  IDENTICAL
aa145078a444362cee9d741adb309a4ec0ad7b6dba55f29bf58fa7b86e143784  tests/fixtures/whatsapp/mixed_malformed.json  IDENTICAL
6050ad23604da756c703ccd7e8d080c59610e1eea6a41f856266f3c60935055e  tests/fixtures/whatsapp/not_whatsapp.json  IDENTICAL
900fffb19ba710c342fd9136acc4ddbc2414f03601199dddaa041d4ed4a85b1e  tests/fixtures/whatsapp/other_field.json  IDENTICAL
e0e6d99b3880914b128b2da65c9a7a9793b989a84d882e96a781e9600c9e96a7  tests/fixtures/whatsapp/status_failed.json  IDENTICAL
11c664080b9353377aaa35ccece9112e96c6f5bda4c4e5e17b63ea8044331b4a  tests/fixtures/whatsapp/statuses.json  IDENTICAL
93a493bdde16cdf57776e2d6a5f2bccc36f9b4cbbbfcce1a938613f868aad2e9  tests/fixtures/whatsapp/system_changed_number.json  IDENTICAL
a4ccf9920b2d4c8260f9db8e8dfc3f4e8bb5d73b9886c9c0c4e5e8ee5882b5ad  tests/fixtures/whatsapp/system_changed_user_id.json  IDENTICAL
e98eff72d0d8eae8157393d24abf6cfb90f8c4052bba88888ee943657a5aea37  tests/fixtures/whatsapp/text_message.json  IDENTICAL
4c5ee7d8705c2cad7c1bce38e5fbc43e3cc163e24f47bbcd11f35ba0db015bb5  tests/fixtures/whatsapp/text_message_urdu.json  IDENTICAL
7438aa53023cb96fc207845be52de1c7059770665a15ef890e5aa415247f74ff  tests/fixtures/whatsapp/text_staff.json  IDENTICAL
7dc8142228c5eee92dc526d75d4d35060f96498507841be9e90d226cc95cfe0e  tests/fixtures/whatsapp/two_hospitals_batch.json  IDENTICAL
4647515529fa3ed53919a4dbba28c33c14a79eeecc5ad00ea7004194fd96ae3e  tests/fixtures/whatsapp/unknown_fields.json  IDENTICAL
74f303d01d3733d19eb6d4328beb8d215b3e689c124d3a28d601e6a2e28a73a6  tests/fixtures/whatsapp/webhook_errors.json  IDENTICAL
9bc17dd04aa393ce5c5bf5deb6efacebec047f28b8a27df7598bcf51db808a6e  tests/mcp_helpers.py  IDENTICAL
b4dc071c6353d71dde8f1461a090fd229085896a9ea6bc7dc8b623191127ac0c  tests/test_api.py  IDENTICAL
782226e7de9295590a2fbcdb7990a2a92b58305f860c78c58cb6fb4cc23a6e9e  tests/test_appointment_questions.py  IDENTICAL
10e6042460aca4c52a2bc90681b93594888d5623f65313ffc922b86cf39a5de3  tests/test_availability.py  IDENTICAL
f76a6d993d8eb58ba206661be51cf004d7bd872f804b0aad166d01c541f7e7ce  tests/test_booking_agent.py  IDENTICAL
db82740a2cec37ced802d00b59b157b6c4df7d6a8d42bd41920a0500dbcf0b9a  tests/test_booking_agent_security.py  IDENTICAL
c0943c9904a799ecd427a9afe3444fa0ce026765b424ab40533cd76d192eed78  tests/test_booking_db.py  IDENTICAL
41446e8cad09a96ca25e7dbbafb298c585355c7b49373fa7dfd405ef1ded0156  tests/test_booking_flows_db.py  IDENTICAL
ecebd79f0e533411fcacc214243cd31a005660da03cf48c39707da1ae1c87e81  tests/test_booking_service.py  IDENTICAL
b8dd1c4b3f93f82f9707e0521115c4815247959d3445c0c531a1e72cf5b72ece  tests/test_database.py  IDENTICAL
9d510262ab78f29cd6c4ebfb699d262b8e8e7540b57c46a970a576e8634d9565  tests/test_dates.py  IDENTICAL
08de152752cacbf1c6f46383ad309e618f6a055df458e09bd40318e22bc44d9f  tests/test_db_defaults.py  IDENTICAL
c9f84adadf86260800f016918f1a9a1022335ab45cfee1f4448d5be095e3c6bb  tests/test_handoff_patient_side.py  IDENTICAL
128ac02a798b33d25d1c141d5f7f05ce5b625062371d8fe548236eeddb010f9c  tests/test_handoff_routes.py  IDENTICAL
90d4f2ee6ea12f5eb7481cf2a35572cf785ea6dd276d6366f8ef6b3842ee7c0c  tests/test_handoff_schema.py  IDENTICAL
f00bb352a02018cc96393a38156949cee9993675d2f76c4c71448053d2d48e04  tests/test_handoff_staff_reply.py  IDENTICAL
f88238aeee1cf20483f145a423f04b193352297a42975c3ecd1afaa5bbcfbcd4  tests/test_handoff_timeout.py  IDENTICAL
4a2d1a58e3cb79a07b37326cafbb418a376569925067a86d15e7474099ab7e78  tests/test_language.py  IDENTICAL
aa1595a3aab4f12686382300a00f52bdd149b919c9946113943138b2096a783f  tests/test_language_script.py  IDENTICAL
94cc373fe0d670ca3826807a3ddb0606b6159f22b0d399e3bb3251acf90381dd  tests/test_mcp_security.py  IDENTICAL
cbe48e8e968137dbf31d8bba9f36e5cb8a0322ac5930c539d474b33135caff1c  tests/test_mcp_tools.py  IDENTICAL
79cc329448067ccc242dfb58e221872686e4f0e6464ae747e09c2424a90f3f81  tests/test_receptionist.py  IDENTICAL
0ff654b47b92a4f8a7b90d4c1baff837bc2368ac7dcaa6095c56199de7acc14b  tests/test_safety.py  IDENTICAL
eaf0494df93696b3d8b5e61d575d3d792db8a948aa42ae23572cb9c5f06a041e  tests/test_sandbox_tools.py  IDENTICAL
a044940346dde1b6b8ce975924d8a1c40ad5a5dd858e76db734866c6d9d79a50  tests/test_security.py  IDENTICAL
a49c109e3c9a4c51421a5c73aebf414e6defa8b672d6b11929c8ff4dcb4ed875  tests/test_staff_api.py  IDENTICAL
434ceb3f47717f3ce3d7087e25b8ddb85b41bc6c5396d17ac75aa4f663d49ca9  tests/test_staff_auth.py  IDENTICAL
82e903a1e7deefe343d60c685fdcc0f9a1752b444330d372d3d345b5a59541f9  tests/test_step2_wording.py  IDENTICAL
036e01f5adb9075dea3f46f54040ff10561ba9c924525a684aa651c90a9aeea4  tests/test_whatsapp_3_5c_patch.py  IDENTICAL
d3d27e4ff21c31eca4b5713aa1187b8ff5ade86477a64786e6241068e6d1a782  tests/test_whatsapp_decisions.py  IDENTICAL
5dff1dda2f6bbce7a004b399f4d944e37532915dee4f798c23182fa87bcf1915  tests/test_whatsapp_e2e.py  IDENTICAL
0eb534b6ae91c5848830f6f1d6038baea7d1fa2993fd6e7044eae072c1ec3e3b  tests/test_whatsapp_handoff_notifications.py  IDENTICAL
fc536a8b057d1affd79898f20aeb14cffc2836c9824be7cb6441a183dd78e9c6  tests/test_whatsapp_inbound.py  IDENTICAL
3b0ccad3c54f99e1c4ffb5957be3fa4659d3c84da4f8e7c16dbfb607b0b36ed3  tests/test_whatsapp_jobqueue.py  IDENTICAL
03e4c9b953546422223ecafb2eaef81c9307767e2d7c42b7b59d97b7c9b597bb  tests/test_whatsapp_optin.py  IDENTICAL
0ac045b6fc026135af9031794e5361262de033d763f69211a758dfbed74aa198  tests/test_whatsapp_optout_rules.py  IDENTICAL
5614010ca66bf837a2068cbc802d956057b8f30ae01ecded7090266ed13ca458  tests/test_whatsapp_patch.py  IDENTICAL
9ba225c86f84a5784d468374e8c61e3cd069d2f0c45c5ee6ec784d5502867b94  tests/test_whatsapp_payloads.py  IDENTICAL
e9531df4393e2cc378841f3cc9e5b7eb6a2e78f5b679a1e50ff76a8a86321080  tests/test_whatsapp_reminder_endpoint.py  IDENTICAL
d797c5ef34fd38d89013562824a36b6aaeb56a9ce2ab0b00b6d7bdcd1add10a3  tests/test_whatsapp_reminder_switch.py  IDENTICAL
dc84d8e74ba1f6cdb0dabd218efadb4f5f6a44dc727b55a8465d48d50fd53747  tests/test_whatsapp_reminders.py  IDENTICAL
f2fd1063a438a879ce0ffa30426ea542a1d5beb2716cafecd2ff3b7473e47352  tests/test_whatsapp_safety.py  IDENTICAL
e5a5f6fcc7e954fc6fa0f33ba293ec4ba86312dab0e66f159b293d943288d531  tests/test_whatsapp_schema.py  IDENTICAL
8e74535c14c806ffd1e9e6fa84b43ccd58742083e40dd07ba40ce8c880e7c6ea  tests/test_whatsapp_security.py  IDENTICAL
7615b654ea990bde601e00526eb7e086779c46c0a82a695c416b21e4b55ad4fd  tests/test_whatsapp_security_3_5e.py  IDENTICAL
b3275e38673e92d0414aa3de342d31aef9cdd8bd89d262b059198900f7551c0c  tests/test_whatsapp_send_concurrency.py  IDENTICAL
31391b943944cd573ca05023216a101f9d3b458b228851de9d1ce755fa8d5b26  tests/test_whatsapp_send_gate.py  IDENTICAL
ab6025129678339e47c7e5e0cebadf4cfd585ae798d65b99bccbe1fc530238d6  tests/test_whatsapp_send_security.py  IDENTICAL
0fb50e3580973e08c196b3c3b4ce74b034aa5b460570baa44c49e57b6ce99149  tests/test_whatsapp_sender.py  IDENTICAL
e90d6d59ea1014069b864a3e99ebd9d3931aa16add0ee216d12c8600118ba919  tests/test_whatsapp_sending_switch.py  IDENTICAL
415c43ec991df52d6795a11756879bc29db47267aec7564908cc484c6306e6c8  tests/test_whatsapp_signature.py  IDENTICAL
44184100929a7d6ac95da2df5910ef617c3ac50016e65d0c7f7c52915efaf370  tests/test_whatsapp_statuses.py  IDENTICAL
07ec87807b717fff57133bca6b500230bf514a396475ae7d4c47137f5a827983  tests/test_whatsapp_stop_booking.py  IDENTICAL
d27c6452d721264d06648ddd907de7030812fab570d4da5a9813a3cbab71ac74  tests/test_whatsapp_template_security.py  IDENTICAL
dbbe4b8e8993a612d3671ca083525872acb0fed9f43e121e1dcb639383e2af79  tests/test_whatsapp_template_send.py  IDENTICAL
ba9e3507bce4560fd0a9526ac7d3f793e7e625b0d008cedbadfbd45bf58aa278  tests/test_whatsapp_templates.py  IDENTICAL
bfcca62ae3885cccd8f982f22a0f6af25396175269809805be52d5c46c2331a1  tests/test_whatsapp_webhook.py  IDENTICAL
5251450125c0ee5509e2112327fb6f798b70bff6373696a0a3a71b018d215151  tests/test_whatsapp_window.py  IDENTICAL
fddf27cefc012a4317e0fe376e6b3c77593a67ab6f1455fd2efeed77604772ce  tests/test_whatsapp_wording_data.py  IDENTICAL
5e117d2ba9166e40a588566b5680d3356006ddd5dbb36cd9893e7a3a47fd7654  tests/test_wording.py  IDENTICAL
a48c8b4e9446c1deac9fecadc00bb23dfecda2a72cf17be9e7a06235a338824b  tests/test_worker_service.py  IDENTICAL
ea826ed83753cf1dbe0991912274acfe81cecb033c125cb534cef332fe2d4eb1  tests/wa_handoff_helpers.py  IDENTICAL
06fdc6f803326d6a88c6a2b77f051afd2bb3feb0315289d4b46a8488d7635712  tests/wa_helpers.py  IDENTICAL
0f1bebc4dfc02c81ff7804eeab1efb3ecbcdbfb7888937dcee95afd75db481df  tests/wa_inbound_helpers.py  IDENTICAL
82f83d73a27c2dd66dab4f01143e25246037144d7370c62377a907e15de6c913  tests/wa_notify_helpers.py  IDENTICAL
5af0ac6d6bce56d206c25060f1df06526aa70240217d5be0933ba6b6533318a1  tests/wa_send_helpers.py  IDENTICAL
```

## Safety checks (local development database, after all tests)
- Five live switches in the backend .env, all false: MEDICORE_WHATSAPP_ENABLED, MEDICORE_BOOKING_AGENT_ENABLED, MEDICORE_REMINDERS_ENABLED, MEDICORE_WHATSAPP_ALLOW_REAL_META, MEDICORE_ENGLISH_TEMPLATE_FALLBACK_ALLOWED.
- Frontend lock: MEDICORE_WEB_ALLOW_ENABLE_SWITCHES=false.
- Outbox: 0 sent, delivered or read. The rows are failed 34, queued 34, skipped 85 and uncertain 34; all come from local fake fixtures, and nothing reached Meta.
- Per-hospital sending/reminders/English-fallback switches: 0 of 11 rows on.
- Active wording approvals: 0.
- Booking policies: all 29 rows have approval_required = true and auto_confirm_enabled = false.
- Demo hospital rules are unchanged: 10 / 120 / 30 / 3 / 3.
