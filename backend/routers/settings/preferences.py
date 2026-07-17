from __future__ import annotations
from typing import Optional
from fastapi import APIRouter, Depends, Request, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session
from ...db.database import get_db
from ...db.enterprise_models import NotificationSetting, User, AuditLog
from ...security.dependencies import get_current_user
from ...services.settings_service import get_system_config, update_system_config
from ...services.audit_service import log_audit, broadcaster

router = APIRouter(tags=["Settings: Preferences"])


class PreferencesUpdate(BaseModel):
    emailAlerts: Optional[bool] = None
    smsAlerts: Optional[bool] = None
    autoUpdates: Optional[bool] = None
    privacyMode: Optional[bool] = None


@router.get("/preferences")
def get_preferences(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    notif = db.query(NotificationSetting).filter(NotificationSetting.id == user.id).first()
    if notif is None:
        notif = NotificationSetting(
            id=user.id,
            email_alerts_enabled=True,
            sms_alerts_enabled=False,
        )
        db.add(notif)
        db.commit()
        db.refresh(notif)

    return {
        "emailAlerts": bool(notif.email_alerts_enabled),
        "smsAlerts": bool(notif.sms_alerts_enabled),
        "autoUpdates": True,
        "privacyMode": False,
    }


@router.put("/preferences")
async def update_preferences(
    payload: PreferencesUpdate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    request: Request = None,
):
    notif = db.query(NotificationSetting).filter(NotificationSetting.id == user.id).first()
    if notif is None:
        notif = NotificationSetting(
            id=user.id,
            email_alerts_enabled=True,
            sms_alerts_enabled=False,
        )
        db.add(notif)
        db.commit()
        db.refresh(notif)

    old = {
        "emailAlerts": bool(notif.email_alerts_enabled),
        "smsAlerts": bool(notif.sms_alerts_enabled),
        "autoUpdates": True,
        "privacyMode": False,
    }

    if payload.emailAlerts is not None:
        notif.email_alerts_enabled = payload.emailAlerts
    if payload.smsAlerts is not None:
        notif.sms_alerts_enabled = payload.smsAlerts

    if payload.autoUpdates is not None:
        notif.push_notification_enabled = payload.autoUpdates
    if payload.privacyMode is not None:
        notif.desktop_notification_enabled = payload.privacyMode

    db.add(notif)
    db.commit()
    db.refresh(notif)

    new_value = {
        "emailAlerts": bool(notif.email_alerts_enabled),
        "smsAlerts": bool(notif.sms_alerts_enabled),
        "autoUpdates": bool(notif.push_notification_enabled),
        "privacyMode": bool(notif.desktop_notification_enabled),
    }

    await log_audit(
        db,
        request,
        username=user.username,
        role=user.role_display,
        action="update",
        module="preferences",
        old_value=old,
        new_value=new_value,
    )

    return {"status": "ok", "preferences": new_value}


# ── GLOBAL SYSTEM CONFIGURATION ENDPOINTS ──────────────────────────────

@router.get("/settings/config")
def fetch_config(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    return get_system_config(db)


@router.put("/settings/config")
async def save_config(
    payload: dict,
    request: Request,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    old_val = get_system_config(db)
    new_val = update_system_config(db, payload)
    
    await log_audit(
        db,
        request,
        username=user.username,
        role=user.role_display,
        action="update_system_config",
        module="system_configurations",
        old_value=old_val,
        new_value=new_val,
        severity="medium",
        description=f"System configuration updated by {user.username}."
    )
    
    # Broadcast config reload notification to all active streams (e.g. YOLO/Camera frames)
    import asyncio
    asyncio.create_task(broadcaster.broadcast({"event": "config_updated", "config": new_val}))
    
    return {"status": "ok", "config": new_val}


@router.get("/settings/history")
def fetch_history(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    rows = db.query(AuditLog).order_by(AuditLog.timestamp.desc()).all()
    return [{
        "id": r.id,
        "timestamp": r.timestamp.isoformat() if r.timestamp else None,
        "username": r.username,
        "role": r.role,
        "action": r.action,
        "module": r.module,
        "old_value": r.old_value,
        "new_value": r.new_value,
        "ip_address": r.ip_address,
        "browser": r.browser,
        "operating_system": r.operating_system,
        "device": r.device,
        "severity": r.severity,
        "description": r.description,
        "camera_id": r.camera_id,
        "camera_name": r.camera_name,
        "vehicle_number": r.vehicle_number,
        "plaza_name": r.plaza_name,
        "status": r.status,
        "metadata_json": r.metadata_json
    } for r in rows]



@router.post("/settings/rollback/{audit_id}")
async def rollback_config(
    audit_id: int,
    request: Request,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    audit = db.query(AuditLog).filter(AuditLog.id == audit_id, AuditLog.module == "system_configurations").first()
    if not audit:
        raise HTTPException(status_code=404, detail="Version log entry not found")
        
    old_val = get_system_config(db)
    rollback_target = audit.new_value
    if not rollback_target:
        rollback_target = audit.old_value
        
    new_val = update_system_config(db, rollback_target)
    
    await log_audit(
        db,
        request,
        username=user.username,
        role=user.role_display,
        action="rollback_system_config",
        module="system_configurations",
        old_value=old_val,
        new_value=new_val,
        severity="high",
        description=f"System configuration rolled back to version from audit log #{audit_id} by {user.username}."
    )
    
    import asyncio
    asyncio.create_task(broadcaster.broadcast({"event": "config_updated", "config": new_val}))
    
    return {"status": "ok", "config": new_val}
