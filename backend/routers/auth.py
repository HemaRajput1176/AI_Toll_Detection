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
