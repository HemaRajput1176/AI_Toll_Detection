from __future__ import annotations

import hashlib
import os
import secrets
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel
from sqlalchemy import text
from sqlalchemy.orm import Session

from ..db.database import get_db
from ..db.enterprise_models import AuditLog, LoginHistory, Permission, Role, RolePermission, User, UserSession
from ..security.dependencies import get_current_user, require_permissions, require_super_admin
from ..security.jwt import create_access_token, create_refresh_token, decode_token
from ..security.passwords import hash_password, verify_password
from ..services.audit_service import log_audit
from ..services.security_mail import send_security_email

router = APIRouter(tags=["Security"])


def _sha(value: str) -> str:
    return hashlib.sha256(value.encode("utf-8")).hexdigest()


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _issue_otp() -> str:
    return f"{secrets.randbelow(1000000):06d}"


def _permissions_for_user(db: Session, user: User) -> list[str]:
    if user.is_super_admin:
        return [f"{p.module.value.lower()}:{p.action.value.lower()}" for p in db.query(Permission).all()]
    rows = (
        db.execute(
            text(
                """
                SELECT p.module, p.action
                FROM roles r
                JOIN role_permissions rp ON rp.role_id = r.id
                JOIN permissions p ON p.id = rp.permission_id
                WHERE r.name = :role_name
                """
            ),
            {"role_name": user.role_display or ""},
        ).fetchall()
    )
    return [f"{row._mapping['module'].lower()}:{row._mapping['action'].lower()}" for row in rows]


class LoginRequest(BaseModel):
    username: str
    password: str
    device_id: str | None = None
    device_name: str | None = None


class TokenResponse(BaseModel):
    access_token: str | None = None
    refresh_token: str | None = None
    token_type: str = "bearer"
    requires_otp: bool = False
    requires_email_verification: bool = False


class RefreshRequest(BaseModel):
    refresh_token: str


class ForgotPasswordRequest(BaseModel):
    email: str


class ResetPasswordRequest(BaseModel):
    email: str
    token: str
    password: str


class VerifyEmailRequest(BaseModel):
    email: str
    token: str


class VerifyOtpRequest(BaseModel):
    email: str
    otp: str


class SessionRevokeRequest(BaseModel):
    session_id: int


@router.post("/auth/login", response_model=TokenResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db), request: Request = None):
    user = db.query(User).filter(User.username == payload.username).first()
    if not user:
        _log_login(db, request, payload.username, "failed", "invalid_credentials")
        raise HTTPException(status_code=401, detail="Invalid credentials")
    if not user.is_active:
        _log_login(db, request, user.username, "failed", "disabled")
        raise HTTPException(status_code=403, detail="User disabled")
    if user.locked_until and user.locked_until > _now():
        raise HTTPException(status_code=423, detail="Account temporarily locked")
    if not verify_password(payload.password, user.password_hash):
        user.failed_login_attempts += 1
        if user.failed_login_attempts >= 5:
            user.locked_until = _now() + timedelta(minutes=15)
        db.add(user)
        db.commit()
        _log_login(db, request, user.username, "failed", "invalid_credentials")
        raise HTTPException(status_code=401, detail="Invalid credentials")

    if not user.email_verified:
        token = secrets.token_urlsafe(32)
        user.email_verification_token_hash = _sha(token)
        user.email_verification_token_expires_at = _now() + timedelta(hours=24)
        db.add(user)
        db.commit()
        send_security_email(user.email, "Verify your email", f"Verification token: {token}")
        return TokenResponse(requires_email_verification=True)

    if user.two_factor_enabled:
        otp = _issue_otp()
        user.two_factor_secret = otp
        db.add(user)
        db.commit()
        send_security_email(user.email, "Your OTP", f"OTP: {otp}")
        return TokenResponse(requires_otp=True)

    return _issue_tokens(db, user, payload.device_id, payload.device_name, request)


def _issue_tokens(db: Session, user: User, device_id: str | None, device_name: str | None, request: Request | None):
    perms = _permissions_for_user(db, user)
    access = create_access_token(subject=user.username, user_id=user.id, roles=[user.role_display or ""], permissions=perms)
    refresh = create_refresh_token(subject=user.username, user_id=user.id, device_id=device_id)
    session = UserSession(
        user_id=user.id,
        refresh_token_hash=_sha(refresh["refresh_token"]),
        jwt_jti=access["jti"],
        device_id=device_id,
        device_name=device_name,
        ip_address=request.client.host if request and request.client else None,
        user_agent=request.headers.get("user-agent") if request else None,
        location=None,
        refresh_token_expires_at=_now() + timedelta(days=int(os.getenv("JWT_REFRESH_EXPIRE_DAYS", "30"))),
    )
    user.last_login_at = _now()
    user.failed_login_attempts = 0
    user.locked_until = None
    db.add(session)
    db.add(user)
    db.commit()
    _log_login(db, request, user.username, "success", "login")
    return TokenResponse(access_token=access["access_token"], refresh_token=refresh["refresh_token"])


def _log_login(db: Session, request: Request | None, username: str, status: str, reason: str):
    ip = request.client.host if request and request.client else None
    ua = request.headers.get("user-agent") if request else None
    db.add(LoginHistory(username=username, ip_address=ip, browser=ua, operating_system=ua, device=reason, status=status))
    db.commit()


@router.post("/auth/refresh", response_model=TokenResponse)
def refresh_token(payload: RefreshRequest, db: Session = Depends(get_db)):
    decoded = decode_token(payload.refresh_token)
    if decoded.get("typ") != "refresh":
        raise HTTPException(status_code=401, detail="Invalid refresh token")
    user = db.query(User).filter(User.id == int(decoded["uid"])).first()
    if not user or not user.is_active:
        raise HTTPException(status_code=401, detail="User inactive")
    session = db.query(UserSession).filter(UserSession.user_id == user.id, UserSession.is_active == True).order_by(UserSession.id.desc()).first()
    if not session or session.refresh_token_hash != _sha(payload.refresh_token):
        raise HTTPException(status_code=401, detail="Session revoked")
    return _issue_tokens(db, user, session.device_id, session.device_name, None)


@router.post("/auth/verify-otp", response_model=TokenResponse)
def verify_otp(payload: VerifyOtpRequest, db: Session = Depends(get_db), request: Request = None):
    user = db.query(User).filter(User.email == payload.email).first()
    if not user or not user.two_factor_secret or user.two_factor_secret != payload.otp:
        raise HTTPException(status_code=401, detail="Invalid OTP")
    user.two_factor_secret = None
    db.add(user)
    db.commit()
    return _issue_tokens(db, user, None, None, request)


@router.post("/auth/verify-email", response_model=TokenResponse)
def verify_email(payload: VerifyEmailRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email).first()
    if not user or not user.email_verification_token_hash:
        raise HTTPException(status_code=404, detail="Verification pending not found")
    if user.email_verification_token_expires_at and user.email_verification_token_expires_at < _now():
        raise HTTPException(status_code=400, detail="Verification token expired")
    if user.email_verification_token_hash != _sha(payload.token):
        raise HTTPException(status_code=401, detail="Invalid verification token")
    user.email_verified = True
    user.email_verification_token_hash = None
    user.email_verification_token_expires_at = None
    db.add(user)
    db.commit()
    return TokenResponse(requires_email_verification=False)


@router.post("/auth/forgot-password")
def forgot_password(payload: ForgotPasswordRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email).first()
    if not user:
        return {"status": "ok"}
    token = secrets.token_urlsafe(32)
    user.password_reset_token_hash = _sha(token)
    user.password_reset_token_expires_at = _now() + timedelta(hours=2)
    db.add(user)
    db.commit()
    send_security_email(user.email, "Password reset", f"Reset token: {token}")
    return {"status": "ok"}


@router.post("/auth/reset-password")
def reset_password(payload: ResetPasswordRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email).first()
    if not user or not user.password_reset_token_hash:
        raise HTTPException(status_code=404, detail="Reset token missing")
    if user.password_reset_token_expires_at and user.password_reset_token_expires_at < _now():
        raise HTTPException(status_code=400, detail="Reset token expired")
    if user.password_reset_token_hash != _sha(payload.token):
        raise HTTPException(status_code=401, detail="Invalid reset token")
    user.password_hash = hash_password(payload.password)
    user.password_reset_token_hash = None
    user.password_reset_token_expires_at = None
    db.add(user)
    db.commit()
    return {"status": "ok"}


@router.get("/auth/me")
def me(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return {
        "id": user.id,
        "username": user.username,
        "email": user.email,
        "role": user.role_display,
        "is_super_admin": user.is_super_admin,
        "two_factor_enabled": user.two_factor_enabled,
        "email_verified": user.email_verified,
        "permissions": _permissions_for_user(db, user),
    }


@router.post("/auth/logout")
def logout(request: Request, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    auth = request.headers.get("authorization", "")
    if auth.startswith("Bearer "):
        try:
            payload = decode_token(auth.split(" ", 1)[1])
            db.query(UserSession).filter(UserSession.jwt_jti == payload.get("jti")).update({"is_active": False, "revoked_at": _now()})
            db.commit()
        except Exception:
            pass
    return {"status": "ok"}


class RoleCreate(BaseModel):
    name: str
    description: str | None = None


class PermissionGrant(BaseModel):
    permission_ids: list[int]


@router.get("/admin/users")
def list_users(user: User = Depends(require_permissions(["settings:read"])), db: Session = Depends(get_db)):
    rows = db.query(User).order_by(User.id.desc()).all()
    return [{"id": u.id, "username": u.username, "email": u.email, "role": u.role_display, "is_active": u.is_active, "email_verified": u.email_verified, "two_factor_enabled": u.two_factor_enabled, "last_login_at": u.last_login_at, "created_at": u.created_at} for u in rows]


@router.patch("/admin/users/{user_id}")
async def admin_update_user(user_id: int, payload: dict, request: Request, db: Session = Depends(get_db), admin: User = Depends(require_super_admin)):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    old = {"is_active": user.is_active, "role": user.role_display}
    if "is_active" in payload:
        user.is_active = bool(payload["is_active"])
    if "role_display" in payload:
        user.role_display = payload["role_display"]
    if "two_factor_enabled" in payload:
        user.two_factor_enabled = bool(payload["two_factor_enabled"])
    db.add(user)
    db.commit()
    await log_audit(db, request, username=admin.username, role=admin.role_display, action="update", module="admin_users", old_value=old, new_value=payload)
    return {"status": "ok"}


@router.post("/admin/users/{user_id}/reset-password")
async def admin_reset_password(user_id: int, payload: dict, request: Request, db: Session = Depends(get_db), admin: User = Depends(require_super_admin)):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    new_password = payload.get("password") or secrets.token_urlsafe(10)
    user.password_hash = hash_password(new_password)
    db.add(user)
    db.commit()
    await log_audit(db, request, username=admin.username, role=admin.role_display, action="reset_password", module="admin_users", old_value=None, new_value={"user_id": user_id})
    return {"status": "ok", "temporary_password": new_password}


@router.post("/admin/users/{user_id}/disable")
async def admin_disable_user(user_id: int, payload: dict, request: Request, db: Session = Depends(get_db), admin: User = Depends(require_super_admin)):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    user.is_active = False
    user.disabled_reason = payload.get("reason")
    db.add(user)
    db.commit()
    await log_audit(db, request, username=admin.username, role=admin.role_display, action="disable", module="admin_users", old_value=None, new_value={"user_id": user_id, "reason": user.disabled_reason})
    return {"status": "ok"}


@router.get("/admin/sessions")
def list_sessions(db: Session = Depends(get_db), admin: User = Depends(require_super_admin)):
    rows = db.query(UserSession).order_by(UserSession.id.desc()).all()
    res = []
    for s in rows:
        user_row = db.query(User).filter(User.id == s.user_id).first()
        res.append({
            "id": s.id,
            "user_id": s.user_id,
            "username": user_row.username if user_row else "System",
            "role": user_row.role_display if user_row else "Operator",
            "device_id": s.device_id,
            "device_name": s.device_name,
            "device": s.device or "Desktop",
            "operating_system": s.operating_system or "Windows",
            "browser": s.browser or "Chrome",
            "ip_address": s.ip_address or "127.0.0.1",
            "location": s.location or "Unknown Location",
            "is_active": s.is_active,
            "created_at": s.created_at.isoformat() if s.created_at else None,
            "last_seen_at": s.last_seen_at.isoformat() if s.last_seen_at else None,
            "current_page": s.current_page or "/dashboard",
            "session_status": s.session_status or ("Online" if s.is_active else "Offline"),
            "jwt_jti": s.jwt_jti,
        })
    return res


@router.post("/admin/sessions/revoke")
async def revoke_session(payload: SessionRevokeRequest, request: Request, db: Session = Depends(get_db), admin: User = Depends(require_super_admin)):
    sess = db.query(UserSession).filter(UserSession.id == payload.session_id).first()
    if not sess:
        raise HTTPException(status_code=404, detail="Session not found")
    sess.is_active = False
    sess.revoked_at = _now()
    db.add(sess)
    db.commit()
    await log_audit(db, request, username=admin.username, role=admin.role_display, action="revoke_session", module="admin_sessions", old_value=None, new_value={"session_id": payload.session_id})
    return {"status": "ok"}


@router.get("/admin/audit-logs")
def audit_logs(db: Session = Depends(get_db), admin: User = Depends(require_permissions(["audit logs:read"]))):
    rows = db.query(AuditLog).order_by(AuditLog.timestamp.desc()).limit(500).all()
    return [{
        "id": r.id,
        "timestamp": r.timestamp,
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
        "metadata": r.metadata
    } for r in rows]


@router.post("/admin/sessions/seed-demo")
async def seed_demo_sessions(request: Request, db: Session = Depends(get_db), admin: User = Depends(require_super_admin)):
    exists = db.query(UserSession).first()
    users_pool = db.query(User).all()
    if not users_pool:
        raise HTTPException(status_code=400, detail="No users exist in database. Please create users first.")

    import random
    from datetime import timedelta

    devices = ["Desktop", "Laptop", "Mobile", "Tablet"]
    oss = ["Windows 11", "macOS Sequoia", "Ubuntu Linux", "iOS 17", "Android 14"]
    browsers = ["Chrome", "Firefox", "Safari", "Edge"]
    locations = ["Delhi, India", "Noida, India", "Gurgaon, India", "Mumbai, India", "Bengaluru, India"]
    pages = ["/dashboard", "/live-monitoring", "/alerts", "/seo-analytics", "/settings"]
    statuses = ["Online", "Idle", "Offline"]

    for i in range(10):
        user = random.choice(users_pool)
        device = random.choice(devices)
        os_name = random.choice(oss)
        browser = random.choice(browsers)
        loc = random.choice(locations)
        page = random.choice(pages)
        status = random.choice(statuses)
        is_active = status != "Offline"

        sess = UserSession(
            user_id=user.id,
            ip_address=f"192.168.1.{random.randint(10, 254)}",
            user_agent=f"Mozilla/5.0 ({device}; {os_name}) AppleWebKit/537.36 ({browser})",
            is_active=is_active,
            jwt_jti=f"demo-jti-{random.randint(1000, 9999)}",
            device=device,
            operating_system=os_name,
            browser=browser,
            approximate_location=loc,
            current_page=page,
            session_status=status,
            created_at=_now() - timedelta(hours=random.randint(1, 24)),
            last_seen_at=_now() - timedelta(minutes=random.randint(1, 59)),
        )
        db.add(sess)

    db.commit()
    await log_audit(
        db,
        request,
        username=admin.username,
        role=admin.role_display,
        action="seed_demo_sessions",
        module="admin_sessions",
        old_value=None,
        new_value={"seeded_count": 10},
        severity="medium",
        description=f"Generated 10 demo user sessions in database by {admin.username}."
    )
    return {"status": "ok", "message": "Demo sessions generated successfully"}

