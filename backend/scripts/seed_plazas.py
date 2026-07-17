import json
import uuid
from pathlib import Path

from sqlalchemy import select

from backend.db.database import SessionLocal
from backend.db.models import Lane, Plaza


FIXTURE_PATH = Path(__file__).with_name("plaza_fixtures.json")


def upsert_plaza(db, payload: dict) -> Plaza:
    plaza = db.execute(select(Plaza).where(Plaza.name == payload["name"])).scalar_one_or_none()
    if not plaza:
        plaza = Plaza(name=payload["name"])
        db.add(plaza)
        db.flush()

    for key, value in payload.items():
        if key == "lanes":
            continue
        setattr(plaza, key, value)
    if not plaza.plaza_uid:
        plaza.plaza_uid = payload.get("plaza_uid") or f"PLZ-{uuid.uuid4().hex[:8].upper()}"
    return plaza


def upsert_lane(db, plaza: Plaza, payload: dict) -> Lane:
    lane = db.execute(
        select(Lane).where(Lane.plaza_id == plaza.id, Lane.lane_number == payload["lane_number"])
    ).scalar_one_or_none()
    if not lane:
        lane = Lane(plaza_id=plaza.id, lane_number=payload["lane_number"], lane_type=payload["lane_type"])
        db.add(lane)

    for key, value in payload.items():
        setattr(lane, key, value)
    if not lane.lane_uid:
        lane.lane_uid = payload.get("lane_uid") or f"LANE-{uuid.uuid4().hex[:8].upper()}"
    return lane


def main():
    fixtures = json.loads(FIXTURE_PATH.read_text(encoding="utf-8"))
    db = SessionLocal()
    try:
        for plaza_payload in fixtures:
            plaza_payload = dict(plaza_payload)
            lanes = plaza_payload.pop("lanes", [])
            plaza = upsert_plaza(db, plaza_payload)
            db.flush()
            for lane_payload in lanes:
                upsert_lane(db, plaza, lane_payload)
        db.commit()
        print(f"Seeded {len(fixtures)} plazas from {FIXTURE_PATH.name}")
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


if __name__ == "__main__":
    main()
