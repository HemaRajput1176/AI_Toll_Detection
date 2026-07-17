from __future__ import annotations

import os
import uuid
from datetime import datetime, timedelta, timezone
from typing import Any, Dict

from jose import jwt


JWT_ISSUER = os.getenv("JWT_ISSUER") or "toll-detection"
JWT_AUDIENCE = os.getenv("JWT_AUDIENCE") or "toll-detection"
JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY") or "change-me"
JWT_ALGORITHM = os.getenv("JWT_ALGORITHM", "HS256")
JWT_EXPIRE_MINUTES = int(os.getenv("JWT_EXPIRE_MINUTES", "60"))
JWT_REFRESH_EXPIRE_DAYS = int(os.getenv("JWT_REFRESH_EXPIRE_DAYS", "30"))

# If issuer/audience are not set, default them so token decoding is stable
# across different process environments.
JWT_ISSUER = os.getenv("JWT_ISSUER") or JWT_ISSUER
JWT_AUDIENCE = os.getenv("JWT_AUDIENCE") or JWT_AUDIENCE


def create_access_token(*, subject: str, user_id: int, roles: list[str], permissions: list[str]) -> dict[str, Any]:
    now = datetime.now(timezone.utc)
    jti = uuid.uuid4().hex

    payload = {
        "iss": JWT_ISSUER,
        "aud": JWT_AUDIENCE,
        "sub": subject,
        "uid": user_id,
        "roles": roles,
        "perms": permissions,
        "iat": int(now.timestamp()),
        "exp": int((now + timedelta(minutes=JWT_EXPIRE_MINUTES)).timestamp()),
        "jti": jti,
    }
    token = jwt.encode(payload, JWT_SECRET_KEY, algorithm=JWT_ALGORITHM)
    return {"access_token": token, "token_type": "bearer", "jti": jti}


def create_refresh_token(*, subject: str, user_id: int, device_id: str | None = None) -> dict[str, Any]:
    now = datetime.now(timezone.utc)
    jti = uuid.uuid4().hex
    payload = {
        "iss": JWT_ISSUER,
        "aud": JWT_AUDIENCE,
        "sub": subject,
        "uid": user_id,
        "typ": "refresh",
        "did": device_id,
        "iat": int(now.timestamp()),
        "exp": int((now + timedelta(days=JWT_REFRESH_EXPIRE_DAYS)).timestamp()),
        "jti": jti,
    }
    token = jwt.encode(payload, JWT_SECRET_KEY, algorithm=JWT_ALGORITHM)
    return {"refresh_token": token, "jti": jti}


def decode_token(token: str) -> Dict[str, Any]:
    return jwt.decode(
        token,
        JWT_SECRET_KEY,
        algorithms=[JWT_ALGORITHM],
        audience=JWT_AUDIENCE,
        issuer=JWT_ISSUER,
    )

