from __future__ import annotations

from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from fastapi.security import OAuth2PasswordRequestForm
from pydantic import BaseModel
from sqlalchemy.orm import Session

from db.database import get_db
from db.enterprise_models import User
from security.jwt import create_access_token
from security.passwords import verify_password

router = APIRouter(tags=["Auth"])



class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"


@router.post("/auth/login", response_model=AuthResponse)
def login(
    form_data: OAuth2PasswordRequestForm = Depends(),
    db: Session = Depends(get_db),
):
    user = db.query(User).filter(User.username == form_data.username).first()
    if not user:
        raise HTTPException(status_code=401, detail="Invalid credentials")

    if not user.is_active:
        raise HTTPException(status_code=403, detail="User inactive")

    if not verify_password(form_data.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid credentials")

    user.last_login_at = datetime.now(timezone.utc)
    db.add(user)
    db.commit()

    # minimal: roles/perms empty for now (seed will populate)
    roles = []
    perms = []
    token_payload = create_access_token(subject=user.username, user_id=user.id, roles=roles, permissions=perms)

    return AuthResponse(access_token=token_payload["access_token"])


@router.get("/auth/me")
def me(current_user: User = Depends(lambda: None)):
    # placeholder: wired via get_current_user later
    return {"username": current_user.username if current_user else None}

