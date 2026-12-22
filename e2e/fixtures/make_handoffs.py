"""DEVELOPMENT TEST FIXTURE ONLY: dummy WhatsApp chats that were handed to staff.

Creates synthetic conversations (made-up patient words, dummy 0300-000xxxx
numbers) and opens a hand-off ticket on each with the backend's own
medicore.receptionist.escalation.open_handoff, exactly as the assistant does
when a patient asks for a person. Changes no backend code, turns no switch on
and sends nothing: no outbox row is created here.

Run from the backend folder, with its virtualenv, against a LOCAL dev database:
    python /path/to/medicore-web/e2e/fixtures/make_handoffs.py --hospital <uuid> [--reset]

--reset first closes the still-open hand-offs that THIS fixture made earlier
(chats marked meta.fixture = "e2e"), through the backend's own handoff.close
as a dummy supervisor "e2e-fixture" (audited like any close). Nothing else
is touched.
"""
import argparse
import asyncio
import os
import random
import sys
import uuid
from datetime import UTC, datetime, timedelta

sys.path.insert(0, os.getcwd())

from medicore.core.config import get_settings  # noqa: E402
from medicore.core.security import phone_index  # noqa: E402
from medicore.db.models import (  # noqa: E402
    Channel, Conversation, HandoffReason, Language, Message, MessageRole,
)
from medicore.db.session import tenant_session  # noqa: E402
from medicore.receptionist.escalation import open_handoff  # noqa: E402
from medicore.core.auth import Role, StaffUser  # noqa: E402
from medicore.db.models import HandoffStatus, HandoffTicket  # noqa: E402
from medicore.services import handoff  # noqa: E402
from sqlalchemy import select  # noqa: E402

# (language, hours since the patient last wrote, reason, chat)
CHATS = [
    (Language.ENGLISH, 0.2, HandoffReason.PATIENT_REQUESTED,
     [("patient", "Hello, I booked for tomorrow but I need to change the time."),
      ("assistant", "I can help with bookings. Would you like to choose a new time?"),
      ("patient", "I want to talk to a person please")]),
    (Language.ROMAN_URDU, 0.5, HandoffReason.COMPLAINT,
     [("patient", "Assalam o alaikum, kal main 2 ghante intezar karta raha"),
      ("assistant", "Maazrat chahte hain. Main aap ko staff se milwa deta hoon."),
      ("patient", "Haan staff se baat karni hai")]),
    (Language.URDU, 1.0, HandoffReason.REGISTRATION_ISSUE,
     [("patient", "السلام علیکم، میرا ایم آر نمبر نہیں مل رہا"),
      ("assistant", "میں آپ کو عملے سے ملوا دیتا ہوں۔"),
      ("patient", "جی شکریہ")]),
    (Language.ENGLISH, 30.0, HandoffReason.AGENT_UNSURE,
     [("patient", "Can I bring my report on Friday instead?"),
      ("assistant", "I am not sure about that. A staff member will help you.")]),
    (Language.ENGLISH, 0.1, HandoffReason.EMERGENCY,
     [("patient", "My father has severe chest pain"),
      ("assistant", "This sounds like an emergency. Please call 1122 or come to the Emergency department now.")]),
]


async def main() -> None:
    p = argparse.ArgumentParser()
    p.add_argument("--hospital", required=True)
    p.add_argument("--reset", action="store_true")
    a = p.parse_args()
    if get_settings().env != "development":
        sys.exit("refused: development only")
    hid = uuid.UUID(a.hospital)
    if a.reset:
        fixture_user = StaffUser("e2e-fixture", hid, frozenset({Role.SUPERVISOR}))
        async with tenant_session(hid) as s:
            ids = (await s.scalars(
                select(HandoffTicket.id)
                .where(HandoffTicket.status != HandoffStatus.RESOLVED,
                       HandoffTicket.conversation_id.in_(
                           select(Message.conversation_id).where(Message.meta["fixture"].astext == "e2e")))
            )).all()
        for tid in ids:
            async with tenant_session(hid) as s:
                await handoff.close(s, tid, fixture_user)
        print(f"closed {len(ids)} earlier fixture hand-offs")
    now = datetime.now(UTC)
    for lang, hours, reason, chat in CHATS:
        phone = f"0300000{random.randint(1000, 9999)}"  # dummy number
        async with tenant_session(hid) as s:
            last = now - timedelta(hours=hours)
            conv = Conversation(hospital_id=hid, channel=Channel.WHATSAPP, language=lang,
                                contact_bidx=phone_index(phone), contact_phone=phone,
                                last_inbound_at=last, last_message_at=last)
            s.add(conv)
            await s.flush()
            for i, (role, text) in enumerate(chat):
                s.add(Message(hospital_id=hid, conversation_id=conv.id, role=MessageRole(role),
                              content=text, language=lang,
                              created_at=last - timedelta(minutes=len(chat) - i),
                              meta={"fixture": "e2e"}))
            await s.flush()
            t = await open_handoff(s, conv, reason)
            print(t.id, reason.value, t.priority.value, lang.value)


asyncio.run(main())
