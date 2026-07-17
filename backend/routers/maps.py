# routers/maps.py
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import text
from ..db.database import get_db
from .dashboard import _format_count


router = APIRouter()


@router.get("/map/markers")
def get_map_markers(db: Session = Depends(get_db)):
    """
    Returns toll plaza geographic locations and risk levels from the user's database only.
    """
    try:
        plazas = db.execute(
            text(
                """
                SELECT p.id, p.name, p.state, p.latitude, p.longitude, p.risk_score,
                       COUNT(t.id) AS tx_count,
                       COALESCE(COUNT(l.id), 0) AS lane_count,
                       COALESCE(SUM(CASE WHEN l.status = 'Open' AND l.is_active THEN 1 ELSE 0 END), 0) AS open_lane_count,
                       COALESCE(SUM(CASE WHEN l.status = 'Closed' THEN 1 ELSE 0 END), 0) AS closed_lane_count,
                       COALESCE(SUM(CASE WHEN l.status = 'Maintenance' THEN 1 ELSE 0 END), 0) AS maintenance_lane_count,
                       COALESCE(SUM(CASE WHEN COALESCE(l.queue_length, 0) >= 15 THEN 1 ELSE 0 END), 0) AS congested_lane_count
                FROM plazas p
                LEFT JOIN transactions t ON t.plaza = p.name
                LEFT JOIN lanes l ON l.plaza_id = p.id
                WHERE p.latitude IS NOT NULL AND p.longitude IS NOT NULL
                GROUP BY p.id, p.name, p.state, p.latitude, p.longitude, p.risk_score
                """
            )
        ).fetchall()

        result = []
        for plaza in plazas:
            mapped = dict(plaza._mapping)
            result.append(
                {
                    "name": mapped["name"],
                    "state": mapped["state"] or "",
                    "position": [float(mapped["latitude"]), float(mapped["longitude"])],
                    "risk": mapped["risk_score"] or 0,
                    "transactions": _format_count(mapped["tx_count"] or 0),
                    "lane_count": int(mapped["lane_count"] or 0),
                    "open_lanes": int(mapped["open_lane_count"] or 0),
                    "closed_lanes": int(mapped["closed_lane_count"] or 0),
                    "maintenance_lanes": int(mapped["maintenance_lane_count"] or 0),
                    "congested_lanes": int(mapped["congested_lane_count"] or 0),
                }
            )
        return result
    except Exception as e:
        print(f"Error maps query: {e}")
        return []
