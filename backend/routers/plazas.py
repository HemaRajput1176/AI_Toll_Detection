from __future__ import annotations

import uuid
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy import text
from sqlalchemy.orm import Session

from ..db.database import get_db

router = APIRouter(prefix="/api", tags=["plazas"])


class PlazaPayload(BaseModel):
    plaza_uid: str | None = None
    name: str
    state: str | None = None
    city: str | None = None
    highway_name: str | None = None
    latitude: float | None = None
    longitude: float | None = None
    status: str = "Online"
    manager: str | None = None
    contact_name: str | None = None
    contact_phone: str | None = None
    contact_email: str | None = None
    total_lanes: int = 0
    active_lanes: int = 0


class LanePayload(BaseModel):
    lane_uid: str | None = None
    plaza_id: int
    lane_number: str
    lane_type: str = Field(default="FASTag Lane")
    status: str = "Open"
    assigned_camera_id: int | None = None
    operator: str | None = None
    queue_length: int = 0
    average_waiting_time: float = 0.0
    is_active: bool = True


def _rowdict(row):
    return dict(row._mapping)


@router.get("/plazas")
def list_plazas(
    db: Session = Depends(get_db),
    q: str | None = Query(default=None),
    status: str | None = Query(default=None),
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
):
    sql = "SELECT * FROM plazas WHERE 1=1"
    params: dict[str, object] = {"limit": limit, "offset": offset}
    if q:
        sql += " AND (name LIKE :q OR city LIKE :q OR highway_name LIKE :q OR plaza_uid LIKE :q)"
        params["q"] = f"%{q}%"
    if status:
        sql += " AND status = :status"
        params["status"] = status
    total = db.execute(text(sql.replace("SELECT *", "SELECT COUNT(*)")), params).scalar() or 0
    rows = db.execute(text(f"{sql} ORDER BY updated_at DESC LIMIT :limit OFFSET :offset"), params).fetchall()
    return {"total": int(total), "items": [_rowdict(r) for r in rows]}


@router.post("/plazas")
def create_plaza(payload: PlazaPayload, db: Session = Depends(get_db)):
    uid = payload.plaza_uid or f"PLZ-{uuid.uuid4().hex[:8].upper()}"
    result = db.execute(
        text(
            """
            INSERT INTO plazas
            (plaza_uid, name, state, city, highway_name, latitude, longitude, status, manager, contact_name, contact_phone, contact_email, total_lanes, active_lanes)
            VALUES
            (:plaza_uid, :name, :state, :city, :highway_name, :latitude, :longitude, :status, :manager, :contact_name, :contact_phone, :contact_email, :total_lanes, :active_lanes)
            RETURNING id
            """
        ),
        {**payload.model_dump(), "plaza_uid": uid},
    )
    db.commit()
    plaza_id = result.scalar_one()
    row = db.execute(text("SELECT * FROM plazas WHERE id = :id"), {"id": plaza_id}).fetchone()
    return _rowdict(row) if row else {"id": plaza_id}


@router.put("/plazas/{plaza_id}")
def update_plaza(plaza_id: int, payload: PlazaPayload, db: Session = Depends(get_db)):
    row = db.execute(text("SELECT * FROM plazas WHERE id = :id"), {"id": plaza_id}).fetchone()
    if not row:
        raise HTTPException(status_code=404, detail="Plaza not found")
    data = payload.model_dump()
    data["plaza_uid"] = data.get("plaza_uid") or row._mapping["plaza_uid"] or f"PLZ-{uuid.uuid4().hex[:8].upper()}"
    db.execute(
        text(
            """
            UPDATE plazas SET
              plaza_uid=:plaza_uid, name=:name, state=:state, city=:city, highway_name=:highway_name,
              latitude=:latitude, longitude=:longitude, status=:status, manager=:manager,
              contact_name=:contact_name, contact_phone=:contact_phone, contact_email=:contact_email,
              total_lanes=:total_lanes, active_lanes=:active_lanes
            WHERE id=:id
            """
        ),
        {**data, "id": plaza_id},
    )
    db.commit()
    row = db.execute(text("SELECT * FROM plazas WHERE id = :id"), {"id": plaza_id}).fetchone()
    return _rowdict(row) if row else {"status": "ok"}


@router.delete("/plazas/{plaza_id}")
def delete_plaza(plaza_id: int, db: Session = Depends(get_db)):
    db.execute(text("DELETE FROM lanes WHERE plaza_id = :id"), {"id": plaza_id})
    db.execute(text("DELETE FROM plazas WHERE id = :id"), {"id": plaza_id})
    db.commit()
    return {"status": "ok"}


@router.get("/plazas/{plaza_id}/stats")
def plaza_stats(plaza_id: int, db: Session = Depends(get_db)):
    plaza = db.execute(text("SELECT * FROM plazas WHERE id = :id"), {"id": plaza_id}).fetchone()
    if not plaza:
        raise HTTPException(status_code=404, detail="Plaza not found")
    name = plaza._mapping["name"]
    total_vehicles = db.execute(text("SELECT COUNT(*) FROM transactions WHERE plaza = :plaza"), {"plaza": name}).scalar() or 0
    total_revenue = db.execute(text("SELECT COALESCE(SUM(amount),0) FROM transactions WHERE plaza = :plaza AND status IN ('Success','Paid')"), {"plaza": name}).scalar() or 0
    fraud_cases = db.execute(text("SELECT COUNT(*) FROM alerts WHERE plaza = :plaza"), {"plaza": name}).scalar() or 0
    active_alerts = db.execute(text("SELECT COUNT(*) FROM alerts WHERE plaza = :plaza AND status = 'New'"), {"plaza": name}).scalar() or 0
    return {
        "total_vehicles": int(total_vehicles),
        "total_revenue": float(total_revenue or 0),
        "total_fraud_cases": int(fraud_cases),
        "active_alerts": int(active_alerts),
    }


@router.get("/lanes")
def list_lanes(
    db: Session = Depends(get_db),
    plaza_id: int | None = Query(default=None),
    q: str | None = Query(default=None),
    status: str | None = Query(default=None),
    lane_type: str | None = Query(default=None),
    operator: str | None = Query(default=None),
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
):
    sql = """
        SELECT l.*, p.name AS plaza_name
        FROM lanes l
        JOIN plazas p ON p.id = l.plaza_id
        WHERE 1=1
    """
    params: dict[str, object] = {"limit": limit, "offset": offset}
    if plaza_id is not None:
        sql += " AND l.plaza_id = :plaza_id"
        params["plaza_id"] = plaza_id
    if q:
        sql += " AND (l.lane_number LIKE :q OR l.lane_type LIKE :q OR l.operator LIKE :q)"
        params["q"] = f"%{q}%"
    if status:
        sql += " AND l.status = :status"
        params["status"] = status
    if lane_type:
        sql += " AND l.lane_type = :lane_type"
        params["lane_type"] = lane_type
    if operator:
        sql += " AND COALESCE(l.operator, '') = :operator"
        params["operator"] = operator

    # Use an explicit COUNT query (avoid fragile string-replace on SQL text)
    count_sql = """
        SELECT COUNT(*)
        FROM lanes l
        JOIN plazas p ON p.id = l.plaza_id
        WHERE 1=1
    """
    # Re-apply the same filters by reconstructing SQL in a deterministic way
    # (We re-use the earlier `sql` filters by rebuilding from scratch.)
    count_params: dict[str, object] = {"limit": limit, "offset": offset}
    if plaza_id is not None:
        count_sql += " AND l.plaza_id = :plaza_id"
        count_params["plaza_id"] = plaza_id
    if q:
        count_sql += " AND (l.lane_number LIKE :q OR l.lane_type LIKE :q OR l.operator LIKE :q)"
        count_params["q"] = f"%{q}%"
    if status:
        count_sql += " AND l.status = :status"
        count_params["status"] = status
    if lane_type:
        count_sql += " AND l.lane_type = :lane_type"
        count_params["lane_type"] = lane_type
    if operator:
        count_sql += " AND COALESCE(l.operator, '') = :operator"
        count_params["operator"] = operator

    total = db.execute(text(count_sql), count_params).scalar() or 0
    rows = db.execute(text(f"{sql} ORDER BY l.updated_at DESC LIMIT :limit OFFSET :offset"), params).fetchall()
    return {"total": int(total), "items": [_rowdict(r) for r in rows]}


@router.post("/lanes")
def create_lane(payload: LanePayload, db: Session = Depends(get_db)):
    if not payload.lane_number or not payload.lane_number.strip():
        raise HTTPException(status_code=400, detail="lane_number is required")

    if payload.status not in {"Open", "Closed", "Maintenance"}:
        raise HTTPException(status_code=400, detail="Invalid status")

    plaza = db.execute(text("SELECT id FROM plazas WHERE id = :id"), {"id": payload.plaza_id}).fetchone()
    if not plaza:
        raise HTTPException(status_code=404, detail="Plaza not found")

    dup = db.execute(
        text("SELECT id FROM lanes WHERE plaza_id = :plaza_id AND lane_number = :lane_number"),
        {"plaza_id": payload.plaza_id, "lane_number": payload.lane_number.strip()},
    ).fetchone()
    if dup:
        raise HTTPException(status_code=400, detail="Lane number already exists in this plaza")

    if payload.assigned_camera_id is not None:
        cam = db.execute(
            text("SELECT id FROM cameras WHERE id = :id"),
            {"id": payload.assigned_camera_id},
        ).fetchone()
        if not cam:
            raise HTTPException(status_code=400, detail="assigned_camera_id does not exist")

    uid = payload.lane_uid or f"LANE-{uuid.uuid4().hex[:8].upper()}"

    data = payload.model_dump()
    data["lane_number"] = payload.lane_number.strip()

    result = db.execute(
        text(
            """
            INSERT INTO lanes
            (lane_uid, plaza_id, lane_number, lane_type, status, assigned_camera_id, operator, queue_length, average_waiting_time, is_active)
            VALUES
            (:lane_uid, :plaza_id, :lane_number, :lane_type, :status, :assigned_camera_id, :operator, :queue_length, :average_waiting_time, :is_active)
            RETURNING id
            """
        ),
        {**data, "lane_uid": uid},
    )
    db.commit()
    lane_id = result.scalar_one()
    row = db.execute(
        text("SELECT l.*, p.name AS plaza_name FROM lanes l JOIN plazas p ON p.id = l.plaza_id WHERE l.id = :id"),
        {"id": lane_id},
    ).fetchone()
    return _rowdict(row) if row else {"id": lane_id}



@router.put("/lanes/{lane_id}")
def update_lane(lane_id: int, payload: LanePayload, db: Session = Depends(get_db)):
    if not payload.lane_number or not payload.lane_number.strip():
        raise HTTPException(status_code=400, detail="lane_number is required")

    if payload.status not in {"Open", "Closed", "Maintenance"}:
        raise HTTPException(status_code=400, detail="Invalid status")

    row = db.execute(text("SELECT * FROM lanes WHERE id = :id"), {"id": lane_id}).fetchone()
    if not row:
        raise HTTPException(status_code=404, detail="Lane not found")

    plaza = db.execute(text("SELECT id FROM plazas WHERE id = :id"), {"id": payload.plaza_id}).fetchone()
    if not plaza:
        raise HTTPException(status_code=404, detail="Plaza not found")

    dup = db.execute(
        text(
            "SELECT id FROM lanes WHERE plaza_id = :plaza_id AND lane_number = :lane_number AND id != :id"
        ),
        {"plaza_id": payload.plaza_id, "lane_number": payload.lane_number.strip(), "id": lane_id},
    ).fetchone()
    if dup:
        raise HTTPException(status_code=400, detail="Lane number already exists in this plaza")

    if payload.assigned_camera_id is not None:
        cam = db.execute(
            text("SELECT id FROM cameras WHERE id = :id"),
            {"id": payload.assigned_camera_id},
        ).fetchone()
        if not cam:
            raise HTTPException(status_code=400, detail="assigned_camera_id does not exist")

    uid = payload.lane_uid or row._mapping["lane_uid"] or f"LANE-{uuid.uuid4().hex[:8].upper()}"

    data = payload.model_dump()
    data["lane_number"] = payload.lane_number.strip()

    db.execute(
        text(
            """
            UPDATE lanes SET
              lane_uid=:lane_uid, plaza_id=:plaza_id, lane_number=:lane_number, lane_type=:lane_type,
              status=:status, assigned_camera_id=:assigned_camera_id, operator=:operator,
              queue_length=:queue_length, average_waiting_time=:average_waiting_time, is_active=:is_active
            WHERE id=:id
            """
        ),
        {**data, "lane_uid": uid, "id": lane_id},
    )
    db.commit()
    row = db.execute(
        text("SELECT l.*, p.name AS plaza_name FROM lanes l JOIN plazas p ON p.id = l.plaza_id WHERE l.id = :id"),
        {"id": lane_id},
    ).fetchone()
    return _rowdict(row) if row else {"status": "ok"}



@router.delete("/lanes/{lane_id}")
def delete_lane(lane_id: int, db: Session = Depends(get_db)):
    db.execute(text("DELETE FROM lanes WHERE id = :id"), {"id": lane_id})
    db.commit()
    return {"status": "ok"}


@router.get("/plazas/dashboard-stats")
def plaza_dashboard_stats(db: Session = Depends(get_db)):
    total_plazas = db.execute(text("SELECT COUNT(*) FROM plazas")).scalar() or 0
    online_plazas = db.execute(text("SELECT COUNT(*) FROM plazas WHERE status = 'Online'")).scalar() or 0
    offline_plazas = db.execute(text("SELECT COUNT(*) FROM plazas WHERE status != 'Online'")).scalar() or 0
    active_lanes = db.execute(text("SELECT COUNT(*) FROM lanes WHERE is_active AND status = 'Open'")).scalar() or 0
    congested_lanes = db.execute(text("SELECT COUNT(*) FROM lanes WHERE queue_length >= 10 OR average_waiting_time >= 5")).scalar() or 0
    highest_revenue = db.execute(text("SELECT name, total_revenue FROM plazas ORDER BY total_revenue DESC, id DESC LIMIT 1")).fetchone()
    highest_fraud = db.execute(text("SELECT name, total_fraud_cases FROM plazas ORDER BY total_fraud_cases DESC, id DESC LIMIT 1")).fetchone()
    return {
        "total_plazas": int(total_plazas),
        "online_plazas": int(online_plazas),
        "offline_plazas": int(offline_plazas),
        "total_active_lanes": int(active_lanes),
        "congested_lanes": int(congested_lanes),
        "highest_revenue_plaza": _rowdict(highest_revenue) if highest_revenue else None,
        "highest_fraud_plaza": _rowdict(highest_fraud) if highest_fraud else None,
    }
