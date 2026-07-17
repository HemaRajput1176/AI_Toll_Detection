# main.py
import uvicorn
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import sessionmaker
# NOTE:
# main.py is intended to be executed as a module: `python -m uvicorn backend.main:app`.
# In some environments uvicorn may import it without package context, so we
# support both relative and absolute imports.
try:
    from .db.database import engine, Base, DATABASE_URL, active_database
    from .db import models  # noqa: F401 - register SQLAlchemy models before create_all()
    from .db import enterprise_models  # noqa: F401
    from .db import alert_enterprise_models  # noqa: F401
    from .routers import dashboard, alerts, vehicle, live, fraud, maps, reports, health, investigation, search, notifications, alert_quick_actions, cameras, plazas, seo_analytics
    from .routers.settings import profile as settings_profile
    from .routers.settings import preferences as settings_preferences
    from .services.camera_service import load_cameras_from_db, camera_manager
    from .routers import security_admin
    from .routers import ai_engine
    from .routers import enterprise_auth


except ImportError:  # pragma: no cover
    from backend.db.database import engine, Base, DATABASE_URL, active_database
    from backend.db import models  # noqa: F401
    from backend.db import enterprise_models  # noqa: F401
    from backend.db import alert_enterprise_models  # noqa: F401
    from backend.routers import dashboard, alerts, vehicle, live, fraud, maps, reports, health, investigation, search, notifications, alert_quick_actions, cameras, plazas, seo_analytics
    from backend.routers.settings import profile as settings_profile
    from backend.routers.settings import preferences as settings_preferences
    from backend.services.camera_service import load_cameras_from_db, camera_manager
    from backend.routers import security_admin
    from backend.routers import ai_engine
    from backend.routers import enterprise_auth


# Fallback auto-creation of tables

print("Initializing database tables...")
try:
    Base.metadata.create_all(bind=engine)
    print(f"Database tables initialized successfully on {active_database}.")
except Exception as e:
    print(f"Database initialization failed: {e}")



app = FastAPI(
    title="Toll Detection API Backend",
    description="Backend service loading custom Kaggle-trained YOLOv11 model & EasyOCR plate extraction.",
    version="1.0",
)

# Enable CORS for frontend connection
# NOTE: allow_origins=["*"] cannot be combined with allow_credentials=True per the CORS spec.
# Use CORS_ORIGINS env var (comma-separated) to list explicit allowed origins in production.
import os as _os
_cors_origins_raw = _os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173,http://localhost:3000")
_cors_origins = [o.strip() for o in _cors_origins_raw.split(",") if o.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=_cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include API endpoints
app.include_router(dashboard.router, prefix="/api")
app.include_router(alerts.router, prefix="/api")
app.include_router(alert_quick_actions.router, prefix="/api")
app.include_router(vehicle.router, prefix="/api")
app.include_router(live.router)  # WebSocket ws/live is mounted at root
app.include_router(fraud.router, prefix="/api")
app.include_router(maps.router, prefix="/api")
app.include_router(reports.router, prefix="/api")
app.include_router(search.router, prefix="/api")
app.include_router(notifications.router, prefix="/api")
app.include_router(health.router, prefix="/api")
app.include_router(investigation.router, prefix="/api")
app.include_router(cameras.router)
app.include_router(ai_engine.router)
app.include_router(plazas.router)

# Auth + Settings (Enterprise)
app.include_router(enterprise_auth.router, prefix="/api")  # /api/auth/login, /api/auth/me
app.include_router(security_admin.router, prefix="/api")
app.include_router(settings_profile.router, prefix="/api")
app.include_router(settings_preferences.router, prefix="/api")
app.include_router(seo_analytics.router)



@app.get("/")
def read_root():
    return {
        "status": "online",
        "message": "Toll Detection Backend Server is running.",
        "database": active_database,
    }


@app.on_event("startup")
def startup_camera_workers():
    import threading

    def _background_startup():
        # 1. Seed super admin
        try:
            enterprise_auth.seed_super_admin()
        except Exception as e:
            print(f"[startup] Super admin seed failed (non-fatal): {e}")

        # 2. DB schema migrations + seeders
        try:
            from .db.database import SessionLocal
            from .services.audit_service import (
                alter_audit_logs_table_if_needed,
                seed_demo_audit_logs,
                alter_user_sessions_table_if_needed,
                alter_users_table_if_needed,
            )
            from .services.settings_service import seed_system_configurations
            db = SessionLocal()
            try:
                alter_audit_logs_table_if_needed(db)
                alter_user_sessions_table_if_needed(db)
                alter_users_table_if_needed(db)
                seed_demo_audit_logs(db)
                seed_system_configurations(db)
            finally:
                db.close()
        except Exception as e:
            print(f"[startup] DB migration / seed failed (non-fatal): {e}")

        # 3. SEO metrics seed
        try:
            from .db.database import SessionLocal
            from .services.seo_service import seed_seo_metrics
            db = SessionLocal()
            try:
                seed_seo_metrics(db)
            finally:
                db.close()
        except Exception as e:
            print(f"[startup] SEO seed failed (non-fatal): {e}")

        # 4. ML Fraud Model (best.pkl) Loading
        try:
            from .services.fraud_engine import load_fraud_model
            load_fraud_model()
        except Exception as e:
            print(f"[startup] ML Fraud Model loading failed: {e}")

        # 5. Camera workers
        try:
            load_cameras_from_db()
            if camera_manager.cameras:
                camera_manager.start()
        except Exception as e:
            print(f"[startup] Camera worker start failed (non-fatal): {e}")

        print("[startup] Background initialization complete.")

    threading.Thread(target=_background_startup, daemon=True).start()


if __name__ == "__main__":
    uvicorn.run("backend.main:app", host="0.0.0.0", port=8000, reload=True)




if __name__ == "__main__":
    uvicorn.run("backend.main:app", host="0.0.0.0", port=8000, reload=True)
