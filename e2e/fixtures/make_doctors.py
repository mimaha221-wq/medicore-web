"""DEVELOPMENT TEST FIXTURE ONLY: a disposable synthetic hospital for the
Doctors & schedules screen (F6).

Never run this against production or real patient data. It refuses to run
unless MEDICORE_ENV is "development", both database URLs are on this machine
(localhost / 127.0.0.1) and every live switch in the settings is off.

  python .../make_doctors.py --sandbox [--bookings 1|2]

Creates a NEW hospital "E2E doctors sandbox <tag> (synthetic)" (slug
e2e-doctors-<tag>) with the backend's default booking rules (staff approval
ON, auto-confirm OFF), one department E2EDOC, one dummy doctor with a 09:00-13:00
timed clinic on every weekday, two dummy patients, and one or two confirmed dummy
bookings on one day (3 days ahead, inside the dashboard's 7-day window) made through the backend's own booking
service. Irreversible steps (cancel a clinic sitting, "also cancel bookings")
are tested only here, so no other hospital's bookings, schedules or patients
change. Cancelling these bookings queues decision messages in this sandbox
only; nothing is sent (WhatsApp is off and the sandbox has no WhatsApp number).
Prints the ids as JSON.
"""
import argparse
import asyncio
import json
import os
import random
import sys
import uuid
from datetime import UTC, date, datetime, time, timedelta
from urllib.parse import urlparse
from zoneinfo import ZoneInfo

sys.path.insert(0, os.getcwd())

from sqlalchemy import create_engine  # noqa: E402
from sqlalchemy.orm import Session  # noqa: E402

from medicore.core.config import get_settings  # noqa: E402
from medicore.db.models import (  # noqa: E402
    AppointmentSource, BookingPolicy, Department, Doctor, DoctorSchedule, Hospital, Language, Patient,
)
from medicore.db.session import tenant_session  # noqa: E402
from medicore.services import booking as B  # noqa: E402
from medicore.core.security import normalize_pk_phone, phone_index  # noqa: E402

DEPT = "E2EDOC"
TZ = ZoneInfo("Asia/Karachi")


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


def make_hospital(tag: str) -> dict:
    engine = create_engine(get_settings().database_admin_url)
    with Session(engine) as s, s.begin():
        h = Hospital(name=f"E2E doctors sandbox {tag} (synthetic)", slug=f"e2e-doctors-{tag}",
                     city="Lahore", address="Synthetic test data only",
                     default_language=Language.ENGLISH)
        s.add(h)
        s.flush()
        s.add(BookingPolicy(hospital_id=h.id, horizon_days=30))
        d = Department(hospital_id=h.id, code=DEPT, name_en="E2E sandbox clinic",
                       name_ur="ای ٹو ای فرضی کلینک", routing_keywords=[])
        s.add(d)
        s.flush()
        doc = Doctor(hospital_id=h.id, department_id=d.id, full_name=f"Dr. E2E Sandbox {tag[:4]}",
                     languages=["en", "ur"])
        s.add(doc)
        s.flush()
        for wd in range(7):
            s.add(DoctorSchedule(hospital_id=h.id, doctor_id=doc.id, weekday=wd, start_time=time(9),
                                 end_time=time(13), slot_minutes=15, location="E2E room 1"))
        pats = []
        for i in range(2):
            phone = f"0300{random.randint(1000000, 9999999)}"  # synthetic, never contacted
            p = Patient(hospital_id=h.id, full_name=f"E2E Sandbox Patient {i + 1}",
                        phone=normalize_pk_phone(phone), phone_bidx=phone_index(phone),
                        mr_number=f"MR-E2E-{tag[:4].upper()}-{i + 1}", preferred_language=Language.ENGLISH,
                        consent_version="demo-1", consent_given_at=datetime.now(UTC), is_provisional=False)
            s.add(p)
            s.flush()
            pats.append(p.id)
        out = {"hospital": h.id, "doctor": doc.id, "patients": pats}
    engine.dispose()
    return out


async def book(hid: uuid.UUID, doctor: uuid.UUID, patients: list[uuid.UUID], day: date, n: int) -> list[str]:
    ids = []
    for i in range(n):
        start = datetime.combine(day, time(9, 0), tzinfo=TZ) + timedelta(minutes=15 * i)
        async with tenant_session(hid) as s:
            a = await B.staff_book(s, actor=B.Actor.staff("e2e-fixture"), doctor_id=doctor, start=start,
                                   patient_id=patients[i % len(patients)], source=AppointmentSource.STAFF,
                                   stated_reason="e2e dummy")
            ids.append(str(a.id))
    return ids


async def main() -> None:
    p = argparse.ArgumentParser()
    p.add_argument("--sandbox", action="store_true", required=True)
    p.add_argument("--bookings", type=int, default=2, choices=[1, 2])
    a = p.parse_args()
    guard()
    tag = uuid.uuid4().hex[:8]
    made = make_hospital(tag)
    # 3 days ahead in Pakistan time (inside the 7 days the doctor picker reads) (patients are different per slot: max per phone per day applies)
    day = datetime.now(TZ).date() + timedelta(days=3)
    ids = await book(made["hospital"], made["doctor"], made["patients"], day, a.bookings)
    print(json.dumps({"hospital": str(made["hospital"]), "doctor": str(made["doctor"]),
                      "department_code": DEPT, "booking_day": day.isoformat(), "sitting_start": "09:00:00",
                      "bookings": ids, "mr": [f"MR-E2E-{tag[:4].upper()}-1", f"MR-E2E-{tag[:4].upper()}-2"]}))


asyncio.run(main())
