from __future__ import annotations
import json
from sqlalchemy.orm import Session
from ..db.enterprise_models import SystemConfiguration

DEFAULT_CONFIG = {
    "ai_detection": {
        "enable_vehicle_detection": True,
        "enable_plate_detection": True,
        "enable_ocr": True,
        "enable_fastag": True,
        "enable_fraud_engine": True,
        "confidence_threshold": 0.55,
        "iou_threshold": 0.45,
        "nms_threshold": 0.4,
        "gpu_selection": "cuda:0"
    },
    "live_camera": {
        "fps": 30,
        "resolution": "1080p",
        "recording_enabled": True,
        "motion_detection": True,
        "frame_skip": 2,
        "reconnect_delay": 5,
        "snapshot_interval": 60,
        "auto_restart": True,
        "rtsp_timeout": 15,
        "buffer_size": 1024
    },
    "ocr": {
        "engine": "EasyOCR",
        "language": "en",
        "confidence_threshold": 0.6,
        "use_gpu": True,
        "parallel_workers": 2,
        "retry_count": 3
    },
    "fastag": {
        "verification_enabled": True,
        "retry_limit": 3,
        "timeout_seconds": 5,
        "offline_mode": False,
        "database_sync": True
    },
    "fraud_engine": {
        "duplicate_plate_rule": True,
        "blacklisted_vehicle_rule": True,
        "minimum_speed": 40,
        "lane_validation": True,
        "alert_threshold": 80,
        "evidence_capture": True,
        "auto_lock": False
    },
    "notifications": {
        "email_enabled": True,
        "sms_enabled": False,
        "push_enabled": True,
        "whatsapp_enabled": False,
        "telegram_enabled": False,
        "slack_enabled": False,
        "teams_enabled": False,
        "critical_only": True,
        "daily_summary": True,
        "weekly_report": False
    },
    "security": {
        "two_factor_auth": False,
        "session_timeout": 30,
        "password_policy": "complex",
        "audit_logging": True,
        "role_permissions": "standard",
        "jwt_expiry": 60
    },
    "database": {
        "auto_backup": True,
        "optimize_interval": 7,
        "connection_pool_size": 20
    },
    "appearance": {
        "theme": "light",
        "accent_color": "blue",
        "density": "standard",
        "animation_speed": "normal",
        "dashboard_layout": "default",
        "language": "en-IN",
        "timezone": "Asia/Kolkata",
        "currency": "INR"
    }
}

def seed_system_configurations(db: Session) -> None:
    config = db.query(SystemConfiguration).filter(SystemConfiguration.key == "global_settings").first()
    if not config:
        config = SystemConfiguration(key="global_settings", value=DEFAULT_CONFIG)
        db.add(config)
        db.commit()
        print("[Settings Service] Seeded default global system configurations.")

def get_system_config(db: Session) -> dict:
    config = db.query(SystemConfiguration).filter(SystemConfiguration.key == "global_settings").first()
    if not config:
        return DEFAULT_CONFIG
    return config.value

def update_system_config(db: Session, value: dict) -> dict:
    config = db.query(SystemConfiguration).filter(SystemConfiguration.key == "global_settings").first()
    if not config:
        config = SystemConfiguration(key="global_settings", value=value)
        db.add(config)
    else:
        config.value = value
    db.commit()
    db.refresh(config)
    return config.value
