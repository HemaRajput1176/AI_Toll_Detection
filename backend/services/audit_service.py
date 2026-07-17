from __future__ import annotations
import json
from datetime import datetime, timezone
from typing import Any, Optional, List
from fastapi import Request, WebSocket
from sqlalchemy.orm import Session
from sqlalchemy import text
from ..db.enterprise_models import AuditLog

# ── WEBSOCKET BROADCASTER ───────────────────────────────────────────
class AuditLogBroadcaster:
    def __init__(self):
        self.active_connections: List[WebSocket] = []

    async def connect(self, websocket: WebSocket):
        await websocket.accept()
        self.active_connections.append(websocket)

    def disconnect(self, websocket: WebSocket):
        if websocket in self.active_connections:
            self.active_connections.remove(websocket)

    async def broadcast(self, message: dict):
        for connection in list(self.active_connections):
            try:
                await connection.send_json(message)
            except Exception:
                self.disconnect(connection)

broadcaster = AuditLogBroadcaster()

# ── TABLE ALTERATION (MIGRATION HELPERS) ───────────────────────────
def alter_audit_logs_table_if_needed(db: Session):
    print("[DevOps Schema Audit] Verifying columns for audit_logs table...")
    # Alter commands to add columns if they do not exist
    # SQLite does not support ADD COLUMN IF NOT EXISTS, so try-except block handles it cross-platform
    for col, col_type in [
        ("severity", "VARCHAR(50)"),
        ("description", "TEXT"),
        ("camera_id", "INTEGER"),
        ("camera_name", "VARCHAR(128)"),
        ("vehicle_number", "VARCHAR(64)"),
        ("plaza_name", "VARCHAR(128)"),
        ("status", "VARCHAR(50)"),
        ("metadata", "JSON"),
    ]:
        try:
            db.execute(text(f"ALTER TABLE audit_logs ADD COLUMN {col} {col_type}"))
            db.commit()
            print(f"[DevOps Schema Audit] Successfully added column {col} ({col_type})")
        except Exception:
            db.rollback() # Column already exists, safe to ignore


def alter_user_sessions_table_if_needed(db: Session):
    print("[DevOps Schema Session] Verifying columns for user_sessions table...")
    for col, col_type in [
        ("device", "VARCHAR(128)"),
        ("operating_system", "VARCHAR(128)"),
        ("browser", "VARCHAR(128)"),
        ("approximate_location", "VARCHAR(255)"),
        ("current_page", "VARCHAR(128)"),
        ("session_status", "VARCHAR(50)"),
    ]:
        try:
            db.execute(text(f"ALTER TABLE user_sessions ADD COLUMN {col} {col_type}"))
            db.commit()
            print(f"[DevOps Schema Session] Successfully added column {col} ({col_type})")
        except Exception:
            db.rollback()


def alter_users_table_if_needed(db: Session):
    print("[DevOps Schema Users] Verifying columns for users table...")
    for col, col_type in [
        ("disabled_reason", "VARCHAR(255)"),
    ]:
        try:
            db.execute(text(f"ALTER TABLE users ADD COLUMN {col} {col_type}"))
            db.commit()
            print(f"[DevOps Schema Users] Successfully added column {col} ({col_type})")
        except Exception:
            db.rollback()


# ── AUDIT LOGGING FUNCTION ──────────────────────────────────────────
async def log_audit(
    db: Session,
    request: Optional[Request] = None,
    *,
    username: Optional[str] = "System",
    role: Optional[str] = "Operator",
    action: str,
    module: Optional[str] = "system",
    old_value: Any = None,
    new_value: Any = None,
    severity: str = "info",
    description: Optional[str] = None,
    camera_id: Optional[int] = None,
    camera_name: Optional[str] = None,
    vehicle_number: Optional[str] = None,
    plaza_name: Optional[str] = None,
    status: str = "success",
    metadata: Optional[dict] = None,
):
    ip = None
    user_agent = None
    browser = None
    os_name = None
    device = None

    if request:
        ip = request.client.host if request.client else None
        user_agent = request.headers.get("user-agent")
        if user_agent:
            if "Chrome" in user_agent:
                browser = "Chrome"
            elif "Firefox" in user_agent:
                browser = "Firefox"
            elif "Safari" in user_agent and "Chrome" not in user_agent:
                browser = "Safari"

            if "Windows" in user_agent:
                os_name = "Windows"
            elif "Linux" in user_agent:
                os_name = "Linux"
            elif "Android" in user_agent:
                os_name = "Android"

        device = request.headers.get("sec-ch-ua-platform")

    # Autodetect severity based on action keywords if not explicitly passed
    act_lower = action.lower()
    if severity == "info":
        if "fail" in act_lower or "deny" in act_lower or "unauthorized" in act_lower or "error" in act_lower:
            severity = "high"
        elif "fraud" in act_lower or "critical" in act_lower:
            severity = "critical"
        elif "delete" in act_lower or "remove" in act_lower or "lock" in act_lower:
            severity = "medium"

    # Default description
    if not description:
        description = f"User {username or 'System'} triggered {action} event on module {module}."

    log = AuditLog(
        username=username,
        role=role,
        action=action,
        module=module,
        old_value=old_value,
        new_value=new_value,
        ip_address=ip,
        browser=browser,
        operating_system=os_name,
        device=device,
        severity=severity,
        description=description,
        camera_id=camera_id,
        camera_name=camera_name,
        vehicle_number=vehicle_number,
        plaza_name=plaza_name,
        status=status,
        metadata_json=metadata
    )
    db.add(log)
    db.commit()
    db.refresh(log)

    # Broadcast real-time message via WebSocket
    payload = {
        "id": log.id,
        "timestamp": log.timestamp.isoformat() if log.timestamp else datetime.now(timezone.utc).isoformat(),
        "username": log.username,
        "role": log.role,
        "action": log.action,
        "module": log.module,
        "ip_address": log.ip_address,
        "browser": log.browser,
        "operating_system": log.operating_system,
        "device": log.device,
        "severity": log.severity,
        "description": log.description,
        "camera_id": log.camera_id,
        "camera_name": log.camera_name,
        "vehicle_number": log.vehicle_number,
        "plaza_name": log.plaza_name,
        "status": log.status,
        "metadata": log.metadata_json
    }
    
    import asyncio
    asyncio.create_task(broadcaster.broadcast(payload))


def seed_demo_audit_logs(db: Session) -> None:
    # Check if audit logs exist already
    exists = db.query(AuditLog).first()
    if exists:
        return

    print("[Audit Seeding] Database is empty, generating 100+ demo audit logs...")

    import random
    from datetime import timedelta

    users_pool = [
        {"username": "Hema", "role": "SuperAdmin"},
        {"username": "Operator_Delhi", "role": "Operator"},
        {"username": "Operator_Gurgaon", "role": "Operator"},
        {"username": "Analyst_Mumbai", "role": "Analyst"},
        {"username": "System", "role": "Operator"}
    ]

    plazas_pool = ["Ghaziabad Outer Plaza", "Kherki Daula Plaza", "Delhi Border Toll", "Mumbai Highway Plaza"]
    cameras_pool = ["Cam-01-Entry", "Cam-02-OCR", "Cam-03-Speed", "Cam-04-Exit"]
    plates_pool = ["HR-26-DJ-8932", "DL-1C-AA-0922", "MH-12-GP-3049", "UP-16-TR-7822", "KA-51-MM-0012"]

    actions_pool = [
        # Authentication
        {"action": "login", "module": "auth", "severity": "info", "description": "User login completed successfully.", "status": "success"},
        {"action": "failed_login", "module": "auth", "severity": "high", "description": "Failed login attempt detected from client IP.", "status": "failed"},
        {"action": "password_reset", "module": "auth", "severity": "medium", "description": "Password reset link requested for account.", "status": "success"},
        
        # User Actions
        {"action": "user_created", "module": "admin_users", "severity": "medium", "description": "New operator account generated.", "status": "success"},
        {"action": "role_change", "module": "admin_users", "severity": "high", "description": "User permission role updated.", "status": "success"},

        # Cameras
        {"action": "camera_online", "module": "camera", "severity": "info", "description": "Video stream source connection online.", "status": "success"},
        {"action": "camera_offline", "module": "camera", "severity": "high", "description": "RTSP signal lost on camera module.", "status": "failed"},
        {"action": "camera_added", "module": "camera", "severity": "medium", "description": "New camera instance registered in plaza configuration.", "status": "success"},

        # AI Detection
        {"action": "vehicle_detected", "module": "ai_models", "severity": "info", "description": "YOLOv11 vehicle frame detection completed.", "status": "success"},
        {"action": "ocr_completed", "module": "ai_models", "severity": "info", "description": "EasyOCR license plate extraction completed.", "status": "success"},
        {"action": "fastag_verified", "module": "ai_models", "severity": "info", "description": "FASTag balance check returned positive response.", "status": "success"},
        {"action": "fastag_failed", "module": "ai_models", "severity": "high", "description": "Insufficient balance or invalid blacklist flag on RFID check.", "status": "failed"},
        {"action": "fraud_detected", "module": "fraud_rules", "severity": "critical", "description": "Mismatch between detected vehicle class and FASTag registration class.", "status": "failed"},
        {"action": "alert_generated", "module": "notification", "severity": "critical", "description": "Critical toll fraud incident broadcasted to active command desk.", "status": "success"},

        # Security
        {"action": "unauthorized_access", "module": "security", "severity": "high", "description": "Attempt to query API route without valid authorization header.", "status": "failed"},

        # System
        {"action": "backup_completed", "module": "database", "severity": "medium", "description": "Database backup completed successfully.", "status": "success"},
        {"action": "configuration_updated", "module": "settings", "severity": "medium", "description": "AI model confidence threshold updated.", "status": "success"}
    ]

    base_time = datetime.now(timezone.utc) - timedelta(days=7)

    for i in range(110):
        user = random.choice(users_pool)
        act = random.choice(actions_pool)
        plaza = random.choice(plazas_pool)
        cam = random.choice(cameras_pool)
        plate = random.choice(plates_pool)

        # Stagger timestamps back in time
        timestamp = base_time + timedelta(minutes=random.randint(10, 10000))
        
        # Build description dynamically depending on context
        desc = act["description"]
        if "camera" in act["action"]:
            desc = f"{desc} Plaza: {plaza}, Camera: {cam}"
        elif "vehicle" in act["action"] or "ocr" in act["action"] or "fastag" in act["action"] or "fraud" in act["action"]:
            desc = f"{desc} Vehicle Plate: {plate}, Plaza: {plaza}"

        log = AuditLog(
            timestamp=timestamp,
            username=user["username"],
            role=user["role"],
            action=act["action"],
            module=act["module"],
            ip_address=f"192.168.1.{random.randint(10, 254)}",
            browser=random.choice(["Chrome", "Firefox", "Safari"]),
            operating_system=random.choice(["Windows", "Linux", "macOS"]),
            device="Desktop",
            severity=act["severity"],
            description=desc,
            camera_id=random.randint(1, 10),
            camera_name=cam,
            vehicle_number=plate if "vehicle" in act["action"] or "ocr" in act["action"] or "fraud" in act["action"] else None,
            plaza_name=plaza,
            status=act["status"],
            metadata_json={"source": "demo_generator", "event_index": i}
        )
        db.add(log)

    db.commit()
    print("[Audit Seeding] 110 demo audit logs seeded successfully.")

