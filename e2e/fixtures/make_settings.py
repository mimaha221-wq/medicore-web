"""DEVELOPMENT TEST FIXTURE ONLY: a disposable synthetic hospital for the Settings screen (F4).

Never run this against production or real patient data. It refuses to run
unless MEDICORE_ENV is "development", both database URLs are on this machine
(localhost / 127.0.0.1) and every live switch in the settings is off.

  python .../make_settings.py --sandbox

Creates a NEW hospital "E2E settings sandbox <tag> (synthetic)" (slug
e2e-settings-<tag>) with the backend's default hospital-wide booking rules and
one dummy department (code E2EDEPT) that takes no appointments and has no
doctors. Booking-rule changes, including department rules (which have no
delete route), are tested only there, so no other hospital is changed.
Sends nothing, contacts nothing, changes no backend code. Prints the ids as JSON.
"""
import argparse
import json
import os
import sys
import uuid
from urllib.parse import urlparse

sys.path.insert(0, os.getcwd())

from sqlalchemy import create_engine  # noqa: E402
from sqlalchemy.orm import Session  # noqa: E402

from medicore.core.config import get_settings  # noqa: E402
from medicore.db.models import BookingPolicy, Department, Hospital, Language  # noqa: E402

DEPT = "E2EDEPT"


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


def make_sandbox() -> dict:
    tag = uuid.uuid4().hex[:8]
    engine = create_engine(get_settings().database_admin_url)
    with Session(engine) as s, s.begin():
        h = Hospital(name=f"E2E settings sandbox {tag} (synthetic)", slug=f"e2e-settings-{tag}",
                     city="Lahore", address="Synthetic test data only",
                     default_language=Language.ENGLISH)
        s.add(h)
        s.flush()
        s.add(BookingPolicy(hospital_id=h.id))
        s.add(Department(hospital_id=h.id, code=DEPT, name_en="E2E dummy department",
                         name_ur="ای ٹو ای فرضی شعبہ", routing_keywords=[],
                         accepts_appointments=False, is_active=False))
        hid = h.id
    engine.dispose()
    return {"hospital": str(hid), "department_code": DEPT}


def main() -> None:
    p = argparse.ArgumentParser()
    p.add_argument("--sandbox", action="store_true", required=True)
    p.parse_args()
    guard()
    print(json.dumps(make_sandbox()))


main()
