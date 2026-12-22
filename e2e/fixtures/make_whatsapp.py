"""DEVELOPMENT TEST FIXTURE ONLY: dummy rows for the WhatsApp Agent screen (F3).

Never run this against production or real patient data. It refuses to run
unless MEDICORE_ENV is "development", the database is on this machine
(localhost / 127.0.0.1) and every live switch in the settings is off.
It changes no backend code, turns no switch on and sends nothing: every row
it writes is already in a final state (skipped / failed / uncertain), so the
outbox worker never picks it up, and nothing here calls Meta.

Two modes, run from the backend folder with its virtualenv:

  python .../make_whatsapp.py --hospital <uuid> [--reset]
      In an existing dummy hospital: one synthetic chat (dummy 0300-000xxxx
      number) and four "not sent" outbox rows (two skipped, one failed, one
      uncertain; all plain replies, none tied to an appointment) linked to it, plus one raised alert for the hospital's
      own dummy WhatsApp number (through the backend's own database function
      medicore_record_channel_alert, as the webhook does).
      --reset first acknowledges the rows and alert THIS fixture made earlier
      (as dummy staff "e2e-fixture"), so the lists start clean.

  python .../make_whatsapp.py --sandbox
      Creates a NEW disposable synthetic hospital ("E2E disposable sandbox",
      slug e2e-sandbox-<random>) with its own hospital-wide booking policy,
      one synthetic patient, one synthetic WhatsApp chat and one unsent row.
      Actions that cannot be undone through the API (template registration,
      contact link, desk consent) are tested only here, so no other test
      hospital is changed for good. Prints the ids as JSON.
"""
import argparse
import asyncio
import json
import os
import random
import sys
import uuid
from datetime import UTC, datetime, timedelta
from urllib.parse import urlparse

sys.path.insert(0, os.getcwd())

from sqlalchemy import create_engine, select, text, update  # noqa: E402
from sqlalchemy.orm import Session  # noqa: E402

from medicore.core.config import get_settings  # noqa: E402
from medicore.core.security import normalize_pk_phone, phone_index  # noqa: E402
from medicore.db.models import (  # noqa: E402
    BookingPolicy, Channel, ChannelAlert, Conversation, Hospital, Language, Message, MessageRole,
    OutboundKind, OutboundMessage, OutboundStatus, Patient,
)
from medicore.db.session import get_sessionmaker, tenant_session  # noqa: E402

KEY = "e2e-fixture:"  # idempotency-key prefix of every outbox row made here
STAFF = "e2e-fixture"


def guard() -> None:
    s = get_settings()
    if s.env != "development":
        sys.exit("refused: development only")
    for url in (s.database_url, s.database_admin_url):
        host = urlparse(str(url).replace("+asyncpg", "").replace("+psycopg", "")).hostname
        if host not in ("localhost", "127.0.0.1"):
            sys.exit("refused: the database is not on this machine")
    live = {"booking_agent_enabled": s.booking_agent_enabled, "whatsapp_enabled": s.whatsapp_enabled,
            "whatsapp_allow_real_meta": s.whatsapp_allow_real_meta,
            "reminders_enabled": s.reminders_enabled,
            "english_template_fallback_allowed": s.english_template_fallback_allowed}
    on = [k for k, v in live.items() if v]
    if on:
        sys.exit(f"refused: live switches are on: {on}")


def dummy_phone() -> str:
    return f"0300000{random.randint(1000, 9999)}"


async def add_chat(hid: uuid.UUID) -> uuid.UUID:
    phone = dummy_phone()
    now = datetime.now(UTC) - timedelta(minutes=20)
    async with tenant_session(hid) as s:
        conv = Conversation(hospital_id=hid, channel=Channel.WHATSAPP, language=Language.ENGLISH,
                            contact_bidx=phone_index(phone), contact_phone=phone,
                            last_inbound_at=now, last_message_at=now)
        s.add(conv)
        await s.flush()
        s.add(Message(hospital_id=hid, conversation_id=conv.id, role=MessageRole.PATIENT,
                      content="Hello, what time does the OPD open?", language=Language.ENGLISH,
                      created_at=now, meta={"fixture": "e2e"}))
        return conv.id


# (status, error_code, purpose, kind, wording_key, provider_error_code, attempts, language)
ROWS = [
    (OutboundStatus.SKIPPED, "wording_not_approved", None, OutboundKind.REPLY, "greeting", None, 0,
     Language.ENGLISH),
    (OutboundStatus.FAILED, "meta_undeliverable", "decision", OutboundKind.REPLY, "decision_confirmed",
     131026, 1, Language.URDU),
    (OutboundStatus.UNCERTAIN, "timeout", None, OutboundKind.REPLY, "faq", None, 1,
     Language.ROMAN_URDU),
    (OutboundStatus.SKIPPED, "window_closed", "opt_in", OutboundKind.REPLY, "optin_question", None,
     0, Language.ENGLISH),
]


async def add_unsent(hid: uuid.UUID, conv_id: uuid.UUID, rows=ROWS) -> list[str]:
    ids = []
    now = datetime.now(UTC)
    async with tenant_session(hid) as s:
        for i, (st, code, purpose, kind, wkey, perr, attempts, lang) in enumerate(rows):
            o = OutboundMessage(
                hospital_id=hid, channel="whatsapp", conversation_id=conv_id, language=lang,
                status=st, kind=kind, error_code=code, purpose=purpose, wording_key=wkey,
                provider_error_code=perr, attempts=attempts,
                last_attempt_at=now - timedelta(minutes=i) if attempts else None,
                failed_at=now if st == OutboundStatus.FAILED else None,
                error_title="Dummy fixture row" if st == OutboundStatus.SKIPPED else None,
                idempotency_key=f"{KEY}{uuid.uuid4()}")
            s.add(o)
            await s.flush()
            ids.append(str(o.id))
    return ids


async def raise_alert(hid: uuid.UUID) -> str | None:
    """One raised alert for this hospital's own dummy WhatsApp number."""
    engine = create_engine(get_settings().database_admin_url)
    with engine.connect() as c:
        number = c.scalar(text("SELECT external_account_id FROM channel_accounts "
                               "WHERE hospital_id = :h AND channel = 'whatsapp'"), {"h": hid})
    engine.dispose()
    if number is None:
        return None
    async with get_sessionmaker()() as s:
        await s.scalar(text("SELECT medicore_record_channel_alert(:r, :n, :t)"),
                       {"r": "waba_mismatch", "n": number, "t": 1})
        await s.commit()
    return number


async def reset(hid: uuid.UUID) -> dict:
    now = datetime.now(UTC)
    async with tenant_session(hid) as s:
        r = await s.execute(
            update(OutboundMessage)
            .where(OutboundMessage.idempotency_key.like(f"{KEY}%"),
                   OutboundMessage.failure_acknowledged_at.is_(None))
            .values(failure_acknowledged_by=STAFF, failure_acknowledged_at=now))
        rows = r.rowcount
        alerts = (await s.scalars(select(ChannelAlert).where(
            ChannelAlert.reason == "waba_mismatch", ChannelAlert.acknowledged_at.is_(None)))).all()
        for a in alerts:
            a.acknowledged_by, a.acknowledged_at = STAFF, now
    return {"acknowledged_rows": rows, "acknowledged_alerts": len(alerts)}


def make_sandbox() -> tuple[uuid.UUID, uuid.UUID, str]:
    tag = uuid.uuid4().hex[:8]
    engine = create_engine(get_settings().database_admin_url)
    with Session(engine) as s, s.begin():
        h = Hospital(name=f"E2E disposable sandbox {tag} (synthetic)", slug=f"e2e-sandbox-{tag}",
                     city="Lahore", address="Synthetic test data only",
                     default_language=Language.ENGLISH)
        s.add(h)
        s.flush()
        s.add(BookingPolicy(hospital_id=h.id))
        phone = f"0300-0099{random.randint(100, 999)}"
        mr = f"MR-E2E-{tag[:4].upper()}"
        s.add(Patient(hospital_id=h.id, full_name="E2E Disposable Patient",
                      phone=normalize_pk_phone(phone), phone_bidx=phone_index(phone),
                      mr_number=mr, preferred_language=Language.ENGLISH, consent_version="demo-1",
                      consent_given_at=datetime.now(UTC), is_provisional=False))
        hid = h.id
    with Session(engine) as s:
        pid = s.scalar(select(Patient.id).where(Patient.hospital_id == hid))
    engine.dispose()
    return hid, pid, mr


async def main() -> None:
    p = argparse.ArgumentParser()
    g = p.add_mutually_exclusive_group(required=True)
    g.add_argument("--hospital")
    g.add_argument("--sandbox", action="store_true")
    p.add_argument("--reset", action="store_true")
    a = p.parse_args()
    guard()
    if a.sandbox:
        hid, pid, mr = make_sandbox()
        conv = await add_chat(hid)
        unsent = await add_unsent(hid, conv, ROWS[:1])
        print(json.dumps({"hospital": str(hid), "patient": str(pid), "mr": mr,
                          "conversation": str(conv), "unsent": unsent}))
        return
    hid = uuid.UUID(a.hospital)
    out: dict = {}
    if a.reset:
        out["reset"] = await reset(hid)
    conv = await add_chat(hid)
    out.update({"conversation": str(conv), "unsent": await add_unsent(hid, conv),
                "alert_number": await raise_alert(hid)})
    print(json.dumps(out))


asyncio.run(main())
