"""
create_admin.py — Directly creates the superadmin user in the SQLite database.
Run from the project root:
    python -m backend.scripts.create_admin
OR:
    python backend/scripts/create_admin.py
"""
import os
import sys
import sqlite3
from pathlib import Path

# ── locate the db file ────────────────────────────────────────────────────────
SCRIPT_DIR = Path(__file__).resolve().parent
BACKEND_DIR = SCRIPT_DIR.parent
DB_PATH = BACKEND_DIR / "toll_db.db"

if not DB_PATH.exists():
    # Try root-level db
    ROOT_DB = BACKEND_DIR.parent / "toll_db.db"
    if ROOT_DB.exists():
        DB_PATH = ROOT_DB

print(f"[create_admin] Using database: {DB_PATH}")

# ── hash the password ─────────────────────────────────────────────────────────
try:
    from passlib.context import CryptContext
    pwd_context = CryptContext(schemes=["pbkdf2_sha256"], deprecated="auto")
except ImportError:
    print("[create_admin] ERROR: passlib not installed. Run: pip install passlib")
    sys.exit(1)

USERNAME = os.getenv("ENTERPRISE_SEED_SUPERADMIN_USERNAME", "Hema")
PASSWORD = os.getenv("ENTERPRISE_SEED_SUPERADMIN_PASSWORD", "Hema@7877")
EMAIL    = os.getenv("ENTERPRISE_SEED_SUPERADMIN_EMAIL", "rajputhema1008@gmail.com")

password_hash = pwd_context.hash(PASSWORD)

# ── create tables + user via raw SQLite ───────────────────────────────────────
conn = sqlite3.connect(str(DB_PATH))
cur = conn.cursor()

# Create users table if not exists (minimal schema for SQLite fallback)
cur.executescript("""
CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username VARCHAR(64) UNIQUE NOT NULL,
    email VARCHAR(128) UNIQUE NOT NULL,
    phone_number VARCHAR(32),
    employee_id VARCHAR(64),
    department VARCHAR(128),
    designation VARCHAR(128),
    role_display VARCHAR(128),
    address TEXT,
    is_active BOOLEAN NOT NULL DEFAULT 1,
    is_super_admin BOOLEAN NOT NULL DEFAULT 0,
    password_hash VARCHAR(255) NOT NULL,
    last_login_at DATETIME,
    two_factor_enabled BOOLEAN NOT NULL DEFAULT 0,
    two_factor_secret VARCHAR(255),
    email_verified BOOLEAN NOT NULL DEFAULT 0,
    disabled_reason VARCHAR(255),
    failed_login_attempts INTEGER NOT NULL DEFAULT 0,
    locked_until DATETIME,
    password_reset_token_hash VARCHAR(255),
    password_reset_token_expires_at DATETIME,
    email_verification_token_hash VARCHAR(255),
    email_verification_token_expires_at DATETIME,
    profile_image_path VARCHAR(500),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS roles (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name VARCHAR(128) UNIQUE NOT NULL,
    description VARCHAR(255),
    is_system BOOLEAN NOT NULL DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS permissions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    module VARCHAR(64) NOT NULL,
    action VARCHAR(64) NOT NULL,
    UNIQUE(module, action)
);

CREATE TABLE IF NOT EXISTS role_permissions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    role_id INTEGER NOT NULL REFERENCES roles(id),
    permission_id INTEGER NOT NULL REFERENCES permissions(id),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS login_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER REFERENCES users(id),
    username VARCHAR(64),
    ip_address VARCHAR(64),
    browser VARCHAR(128),
    operating_system VARCHAR(128),
    device VARCHAR(128),
    status VARCHAR(32) NOT NULL DEFAULT 'success',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS user_sessions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id),
    refresh_token_hash VARCHAR(255),
    jwt_jti VARCHAR(64) UNIQUE,
    device_id VARCHAR(128),
    device_name VARCHAR(255),
    location VARCHAR(255),
    refresh_token_expires_at DATETIME,
    revoked_at DATETIME,
    user_agent VARCHAR(255),
    ip_address VARCHAR(64),
    is_active BOOLEAN NOT NULL DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    last_seen_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
""")

# Check if user already exists
cur.execute("SELECT id, username, is_super_admin FROM users WHERE username = ?", (USERNAME,))
existing = cur.fetchone()

if existing:
    # Update password hash in case it changed
    cur.execute(
        "UPDATE users SET password_hash = ?, is_active = 1, is_super_admin = 1, email = ? WHERE username = ?",
        (password_hash, EMAIL, USERNAME)
    )
    conn.commit()
    print(f"[create_admin] OK  User '{USERNAME}' already exists -- password hash refreshed.")
else:
    cur.execute(
        """INSERT INTO users 
           (username, email, is_active, is_super_admin, password_hash, role_display, two_factor_enabled, email_verified, failed_login_attempts)
           VALUES (?, ?, 1, 1, ?, 'SuperAdmin', 0, 0, 0)""",
        (USERNAME, EMAIL, password_hash)
    )
    conn.commit()
    print(f"[create_admin] SUCCESS  SuperAdmin user '{USERNAME}' created!")

# Verify
cur.execute("SELECT id, username, email, is_active, is_super_admin FROM users WHERE username = ?", (USERNAME,))
row = cur.fetchone()
print(f"[create_admin] User in DB: id={row[0]}, username={row[1]}, email={row[2]}, is_active={row[3]}, is_super_admin={row[4]}")

conn.close()
print(f"[create_admin] Done. Login with: username='{USERNAME}' password='{PASSWORD}'")
