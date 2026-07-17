# db/database.py
import os
from dotenv import load_dotenv
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, declarative_base
from sqlalchemy.exc import OperationalError

load_dotenv()

DATABASE_URL = os.getenv("DATABASE_URL", "postgresql://postgres:postgres@localhost:5432/toll_db")

# Use absolute path for SQLite fallback so it is consistent across all runs
base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sqlite_db_path = os.path.join(base_dir, "toll_db.db")
sqlite_url = f"sqlite:///{sqlite_db_path.replace(os.sep, '/')}"

active_database = "PostgreSQL"
engine = None

if DATABASE_URL.startswith("sqlite"):
    engine = create_engine(DATABASE_URL, connect_args={"check_same_thread": False})
    active_database = "SQLite"
else:
    try:
        # Try connecting to PostgreSQL
        engine = create_engine(DATABASE_URL)
        # Try a quick test connection
        with engine.connect() as conn:
            pass
    except (OperationalError, Exception) as e:
        print(f"PostgreSQL connection failed ({e}). Falling back to SQLite local database...")
        engine = create_engine(sqlite_url, connect_args={"check_same_thread": False})
        active_database = "SQLite Fallback"

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

