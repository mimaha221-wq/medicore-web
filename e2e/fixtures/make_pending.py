"""DEVELOPMENT TEST FIXTURE ONLY: make dummy bookings that wait for staff approval.

Creates bookings exactly as the WhatsApp booking agent would (actor "ai_agent",
hold then submit) using the backend's own booking service, so the approval
queue has something to approve or reject in browser tests. It changes no
backend code and sends nothing (no conversation is linked, WhatsApp stays off).

Run from the backend folder, with its virtualenv, against a LOCAL dev database:
    python /path/to/medicore-web/e2e/fixtures/make_pending.py \
        --hospital <uuid> --mr MR-DEMO-1003 --dept GEN --days-ahead 12 --count 2
"""
import argparse
import asyncio
import os
import sys
import uuid
from datetime import timedelta

sys.path.insert(0, os.getcwd())

from sqlalchemy import select  # noqa: E402

from medicore.api.availability import build_availability  # noqa: E402
from medicore.core.config import get_settings  # noqa: E402
from medicore.db.models import AppointmentSource, Language, Patient  # noqa: E402
from medicore.db.session import tenant_session  # noqa: E402
from medicore.services import booking as B  # noqa: E402


async def main() -> None:
    p = argparse.ArgumentParser()
    p.add_argument("--hospital", required=True)
    p.add_argument("--mr", required=True)
    p.add_argument("--dept", default="GEN")
    p.add_argument("--days-ahead", type=int, default=12)
    p.add_argument("--count", type=int, default=2)
    a = p.parse_args()
    if get_settings().env != "development":
        sys.exit("refused: development only")
    hid = uuid.UUID(a.hospital)
    from datetime import date
    start_day = date.today() + timedelta(days=a.days_ahead)
    avail = await build_availability(hid, doctor_id=None, department_code=a.dept, start=start_day, days=5,
                                     when=None, language=Language.ENGLISH, limit=50, ignore_notice=False)
    slots = [s for s in avail.slots if s.mode.value == "timed"] or avail.slots
    made = 0
    for slot in slots:
        if made >= a.count:
            break
        async with tenant_session(hid) as s:
            patient = await s.scalar(select(Patient).where(Patient.mr_number == a.mr))
            if patient is None:
                sys.exit(f"no patient {a.mr}")
            try:
                appt = await B.hold_slot(s, actor=B.Actor.ai(), doctor_id=slot.doctor_id, start=slot.start,
                                         source=AppointmentSource.AI_AGENT, patient_id=patient.id)
                r = await B.submit_booking(s, actor=B.Actor.ai(), appointment_id=appt.id,
                                           stated_reason="e2e dummy (follow-up)")
            except B.BookingError as exc:
                print("skip", slot.start, exc.code)
                continue
            print(r.appointment.id, r.appointment.status.value, r.approval_reasons)
            made += 1


asyncio.run(main())
