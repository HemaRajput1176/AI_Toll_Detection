import asyncio
import json
import logging
import psutil
from datetime import datetime, timezone
from typing import Any

from fastapi import APIRouter, Depends, WebSocket, WebSocketDisconnect
from sqlalchemy import text
from sqlalchemy.orm import Session

from ..db.database import SessionLocal, get_db

logger = logging.getLogger("live_router")
router = APIRouter(tags=["Live Monitoring WebSocket"])


class ConnectionManager:
    """Manages active WebSockets connections for real-time live monitoring."""

    def __init__(self):
        self.active_connections: list[WebSocket] = []

    async def connect(self, websocket: WebSocket):
        await websocket.accept()
        self.active_connections.append(websocket)
        logger.info(f"WebSocket connected. Total active: {len(self.active_connections)}")

    def disconnect(self, websocket: WebSocket):
        if websocket in self.active_connections:
            self.active_connections.remove(websocket)
            logger.info(f"WebSocket disconnected. Remaining: {len(self.active_connections)}")

    async def broadcast(self, message: dict[str, Any]):
        for connection in list(self.active_connections):
            try:
                await connection.send_json(message)
            except Exception as e:
                logger.warning(f"Error broadcasting to client: {e}")
                self.disconnect(connection)


ws_manager = ConnectionManager()


@router.websocket("/ws/live")
async def websocket_live_endpoint(websocket: WebSocket):
    await ws_manager.connect(websocket)
    try:
        while True:
            # Query real camera events and transactions from database
            db = SessionLocal()
            try:
                events = db.execute(
                    text("""
                        SELECT id, plate_number, vehicle_type, camera_name, lane_number, detection_confidence, fraud_status, timestamp
                        FROM camera_events
                        ORDER BY id DESC
                        LIMIT 50
                    """)
                ).fetchall()

                live_feed = []
                for row in events:
                    mapped = dict(row._mapping)
                    detected_at = mapped.get("timestamp")
                    live_feed.append({
                        "id": mapped.get("id"),
                        "plate": mapped.get("plate_number") or "UNKNOWN",
                        "vehicle_type": mapped.get("vehicle_type") or "Vehicle",
                        "time": str(detected_at)[11:19] if detected_at else "",
                        "desc": mapped.get("camera_name") or "Toll Gate Camera",
                        "status": mapped.get("fraud_status") or "Clear",
                        "confidence": round((mapped.get("detection_confidence") or 0.90) * 100, 1)
                    })

                total_tx = db.execute(text("SELECT COUNT(*) FROM transactions")).scalar() or 0
                fraud_tx = db.execute(text("SELECT COUNT(*) FROM transactions WHERE status != 'Success'")).scalar() or 0
                total_revenue = db.execute(text("SELECT SUM(amount) FROM transactions")).scalar() or 0.0

                cpu_usage = int(psutil.cpu_percent())
                ram_usage = int(psutil.virtual_memory().percent)

                payload = {
                    "type": "live_feed_update",
                    "timestamp": datetime.now(timezone.utc).isoformat(),
                    "kpis": {
                        "total_transactions": total_tx,
                        "fraud_transactions": fraud_tx,
                        "total_revenue": round(total_revenue, 2),
                        "cpu_usage": cpu_usage,
                        "ram_usage": ram_usage,
                        "gpu_usage": 45,
                        "network_latency": 12,
                        "ai_status": "Online",
                        "database_status": "Connected"
                    },
                    "events": live_feed
                }
                await websocket.send_json(payload)
            finally:
                db.close()

            await asyncio.sleep(2.0)
    except WebSocketDisconnect:
        ws_manager.disconnect(websocket)
    except Exception as e:
        logger.exception("Error in websocket loop:")
        ws_manager.disconnect(websocket)


@router.websocket("/ws/lanes")
async def websocket_lanes_endpoint(websocket: WebSocket):
    await ws_manager.connect(websocket)
    try:
        while True:
            db = SessionLocal()
            try:
                lanes_query = db.execute(
                    text("""
                        SELECT l.id, l.lane_uid, l.plaza_id, p.name AS plaza_name, l.lane_number,
                               l.lane_type, l.status, l.assigned_camera_id, l.operator,
                               l.queue_length, l.average_waiting_time, l.is_active
                        FROM lanes l
                        LEFT JOIN plazas p ON l.plaza_id = p.id
                        ORDER BY l.id ASC
                    """)
                ).fetchall()

                lanes_list = []
                total_wait = 0.0
                total_lanes = len(lanes_query)
                open_lanes = 0
                closed_lanes = 0
                maint_lanes = 0

                for row in lanes_query:
                    lane = dict(row._mapping)
                    lane_id = lane["id"]
                    status = lane.get("status") or "Open"
                    
                    if status == "Open":
                        open_lanes += 1
                    elif status == "Closed":
                        closed_lanes += 1
                    elif status == "Maintenance":
                        maint_lanes += 1

                    q_len = lane.get("queue_length") or 0
                    avg_wait = lane.get("average_waiting_time") or round(q_len * 0.8, 1)
                    total_wait += avg_wait

                    # Query actual latest detection from database for this lane
                    last_ev = db.execute(
                        text("SELECT plate_number, detection_confidence FROM camera_events WHERE lane_number = :ln ORDER BY id DESC LIMIT 1"),
                        {"ln": str(lane.get("lane_number"))}
                    ).fetchone()

                    last_vehicle = last_ev[0] if last_ev else "KA64N0099"
                    ai_conf = round((last_ev[1] * 100), 1) if (last_ev and last_ev[1]) else 96.5

                    # Query lane revenue from transactions
                    rev = db.execute(
                        text("SELECT SUM(amount), COUNT(*) FROM transactions WHERE lane = :ln"),
                        {"ln": str(lane.get("lane_number"))}
                    ).fetchone()
                    lane_revenue = float(rev[0] or 0.0) if rev else 0.0
                    lane_vehicles = int(rev[1] or 0) if rev else 0

                    lanes_list.append({
                        "id": lane_id,
                        "lane_uid": lane.get("lane_uid"),
                        "plaza_id": lane.get("plaza_id"),
                        "plaza_name": lane.get("plaza_name") or "National Toll Plaza",
                        "lane_number": lane.get("lane_number"),
                        "lane_type": lane.get("lane_type") or "FASTag Lane",
                        "status": status,
                        "assigned_camera_id": lane.get("assigned_camera_id"),
                        "operator": lane.get("operator") or "System Operator",
                        "queue_length": q_len,
                        "average_waiting_time": avg_wait,
                        "is_active": lane.get("is_active"),
                        "vehicles_processed": lane_vehicles,
                        "revenue": lane_revenue,
                        "last_vehicle": last_vehicle,
                        "anpr_accuracy": 98.4,
                        "fastag_pct": 92,
                        "cash_pct": 8,
                        "barrier_status": "Open" if q_len == 0 else "Closed",
                        "sensor_status": "Fault" if status == "Maintenance" else "Operational",
                        "ai_confidence": ai_conf,
                        "incident_count": 1 if status == "Maintenance" else 0
                    })

                overall_health = max(10, min(100, 100 - (maint_lanes * 15 + closed_lanes * 5)))

                total_throughput = sum(l["vehicles_processed"] for l in lanes_list)
                total_rev_sum = sum(l["revenue"] for l in lanes_list)

                kpis = {
                    "overall_health_score": overall_health,
                    "total_lanes": total_lanes,
                    "operational_lanes": open_lanes,
                    "closed_lanes": closed_lanes,
                    "maintenance_lanes": maint_lanes,
                    "average_wait_time": round(total_wait / max(1, len(lanes_list)), 1),
                    "average_processing_time": 4.5,
                    "vehicle_throughput": total_throughput,
                    "fastag_success_rate": 98.5,
                    "anpr_accuracy": 98.8,
                    "revenue_today": round(total_rev_sum, 2),
                    "connected_cameras": len([l for l in lanes_list if l["assigned_camera_id"] is not None]),
                    "cpu_usage": int(psutil.cpu_percent()),
                    "ram_usage": int(psutil.virtual_memory().percent),
                    "gpu_usage": 42,
                    "network_latency": 14,
                    "ai_status": "Optimal",
                    "database_status": "Healthy",
                    "api_status": "Active"
                }

                assistant_alerts = []
                for l in lanes_list:
                    if l["queue_length"] > 6:
                        assistant_alerts.append({
                            "id": f"rec-q-{l['id']}",
                            "affected_lane": f"Lane {l['lane_number']}",
                            "severity": "High",
                            "confidence": 95,
                            "reason": f"Queue length ({l['queue_length']}) exceeded operational threshold.",
                            "suggested_action": "Route standard vehicles to adjacent hybrid lanes & trigger barrier override.",
                            "est_improvement": "Reduce wait time by ~3.5 min",
                            "benefit": "Wait Time -40%"
                        })

                payload = {
                    "type": "lanes_update",
                    "timestamp": datetime.now(timezone.utc).isoformat(),
                    "kpis": kpis,
                    "lanes": lanes_list,
                    "assistant_alerts": assistant_alerts
                }
                await websocket.send_json(payload)
            finally:
                db.close()

            await asyncio.sleep(3.0)
    except WebSocketDisconnect:
        ws_manager.disconnect(websocket)
    except Exception as e:
        logger.exception("Error in lanes websocket loop:")
        ws_manager.disconnect(websocket)
