# db/models.py
from sqlalchemy import Column, Integer, String, Boolean, Numeric, DateTime, ForeignKey, text, Float
from sqlalchemy.sql import func
from .database import Base




class Vehicle(Base):
    __tablename__ = "vehicles"

    id = Column(Integer, primary_key=True, index=True)
    plate = Column(String(20), unique=True, nullable=False, index=True)
    make = Column(String(50), nullable=True)
    model = Column(String(50), nullable=True)
    color = Column(String(30), nullable=True)
    is_blacklisted = Column(Boolean, default=False)
    fastag_id = Column(String(50), nullable=True)
    created_at = Column(DateTime, server_default=func.now())

class Transaction(Base):
    __tablename__ = "transactions"

    id = Column(Integer, primary_key=True, index=True)
    plate = Column(String(20), nullable=True, index=True)
    fastag_id = Column(String(50), nullable=True)
    plaza = Column(String(100), nullable=True)
    lane = Column(String(20), nullable=True)
    amount = Column(Numeric(10, 2), nullable=True)
    status = Column(String(30), nullable=True)  # Success, Failed, Blacklisted, Low Balance
    detected_at = Column(DateTime, server_default=func.now())

class Alert(Base):
    __tablename__ = "alerts"

    id = Column(Integer, primary_key=True, index=True)
    alert_id = Column(String(30), unique=True, nullable=False, index=True)
    type = Column(String(50), nullable=False)  # FASTag Cloning, Plate Spoofing, Tailgating, Watchlist Match
    vehicle = Column(String(20), nullable=True, index=True)
    plaza = Column(String(100), nullable=True)
    severity = Column(String(20), nullable=False)  # Critical, High, Medium, Low
    status = Column(String(30), default="New")  # New, In Progress, Acknowledged
    assigned_to = Column(String(50), nullable=True)
    created_at = Column(DateTime, server_default=func.now())

class Case(Base):
    __tablename__ = "cases"

    id = Column(Integer, primary_key=True, index=True)
    case_id = Column(String(30), unique=True, nullable=False, index=True)
    vehicle = Column(String(20), nullable=True, index=True)
    type = Column(String(50), nullable=False)
    plaza = Column(String(100), nullable=True)
    risk_score = Column(Numeric(5, 2), nullable=True)
    status = Column(String(50), default="New")  # New, Under Review, Evidence Collected, Closed
    priority = Column(String(20), nullable=True)  # High, Medium, New
    created_at = Column(DateTime, server_default=func.now())

class Evidence(Base):
    __tablename__ = "evidence"

    id = Column(Integer, primary_key=True, index=True)
    case_id = Column(String(30), nullable=False, index=True)
    filename = Column(String(255), nullable=False)
    file_type = Column(String(20), nullable=False)  # image, log, csv
    file_path = Column(String(500), nullable=False)
    uploaded_at = Column(DateTime, server_default=func.now())

class Plaza(Base):
    __tablename__ = "plazas"

    id = Column(Integer, primary_key=True, index=True)
    plaza_uid = Column(String(64), unique=True, nullable=True, index=True)
    name = Column(String(100), unique=True, nullable=False, index=True)
    state = Column(String(50), nullable=True)
    city = Column(String(100), nullable=True)
    highway_name = Column(String(120), nullable=True)
    latitude = Column(Numeric(9, 6), nullable=True)
    longitude = Column(Numeric(9, 6), nullable=True)
    status = Column(String(20), nullable=False, default="Online")
    manager = Column(String(120), nullable=True)
    contact_name = Column(String(120), nullable=True)
    contact_phone = Column(String(32), nullable=True)
    contact_email = Column(String(128), nullable=True)
    risk_score = Column(Integer, default=0)
    total_lanes = Column(Integer, default=0)
    active_lanes = Column(Integer, default=0)
    total_vehicles = Column(Integer, default=0)
    total_revenue = Column(Float, default=0)
    total_fraud_cases = Column(Integer, default=0)
    active_alerts = Column(Integer, default=0)
    created_at = Column(DateTime, server_default=func.now())
    updated_at = Column(DateTime, server_default=func.now(), onupdate=func.now())


class Lane(Base):
    __tablename__ = "lanes"

    id = Column(Integer, primary_key=True, index=True)
    lane_uid = Column(String(64), unique=True, nullable=True, index=True)
    plaza_id = Column(Integer, ForeignKey("plazas.id"), nullable=False, index=True)
    lane_number = Column(String(20), nullable=False)
    lane_type = Column(String(30), nullable=False)
    status = Column(String(20), nullable=False, default="Open")
    assigned_camera_id = Column(Integer, ForeignKey("cameras.id"), nullable=True)
    operator = Column(String(120), nullable=True)
    queue_length = Column(Integer, default=0)
    average_waiting_time = Column(Float, default=0.0)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, server_default=func.now())
    updated_at = Column(DateTime, server_default=func.now(), onupdate=func.now())


class SearchHistory(Base):
    __tablename__ = "search_history"

    id = Column(Integer, primary_key=True, index=True)
    query = Column(String(255), nullable=False, index=True)
    created_at = Column(DateTime, server_default=func.now())


class Notification(Base):
    __tablename__ = "notifications_feed"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(255), nullable=False)
    message = Column(String(2000), nullable=False)
    category = Column(String(50), nullable=False, default="system")  # AI Detection, Fraud, Camera, Toll, User, Security, System
    icon = Column(String(50), nullable=True)
    priority = Column(String(20), nullable=True, default="normal")  # low, normal, high, critical
    status = Column(String(20), nullable=False, default="unread")  # unread, read
    action_url = Column(String(500), nullable=True)
    created_at = Column(DateTime, server_default=func.now())
    # optional free-form metadata (stored as text to remain compatible with SQLite fallback)
    meta = Column(String(2000), nullable=True)


class Camera(Base):
    __tablename__ = "cameras"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(120), nullable=False, index=True)
    rtsp_url = Column(String(500), nullable=False)
    source_type = Column(String(24), nullable=True)
    location = Column(String(255), nullable=True)
    lane_number = Column(String(20), nullable=True)
    enabled = Column(Boolean, default=True)
    is_online = Column(Boolean, default=False)
    recording_enabled = Column(Boolean, default=False)
    ai_enabled = Column(Boolean, default=True)
    health = Column(Integer, default=0)
    motion = Column(Boolean, default=False)
    last_seen_at = Column(DateTime, nullable=True)
    last_error = Column(String(500), nullable=True)
    frame_skip = Column(Integer, default=2)
    process_every_nth_frame = Column(Integer, default=2)
    ai_conf_threshold = Column(Float, default=0.35)
    ocr_conf_threshold = Column(Float, default=0.4)
    created_at = Column(DateTime, server_default=func.now())
    updated_at = Column(DateTime, server_default=func.now(), onupdate=func.now())


class CameraEvent(Base):
    __tablename__ = "camera_events"

    id = Column(Integer, primary_key=True, index=True)
    camera_id = Column(Integer, ForeignKey("cameras.id"), nullable=False, index=True)
    camera_name = Column(String(120), nullable=False, index=True)
    lane_number = Column(String(20), nullable=True)
    vehicle_type = Column(String(50), nullable=True)
    plate_number = Column(String(30), nullable=True, index=True)
    detection_confidence = Column(Float, nullable=True)
    fraud_status = Column(String(50), nullable=False, default="Pending")
    timestamp = Column(DateTime, server_default=func.now(), index=True)
    image_path = Column(String(500), nullable=True)
    plate_crop_path = Column(String(500), nullable=True)
    bbox = Column(String(200), nullable=True)
    event_meta = Column(String(2000), nullable=True)


class FraudRule(Base):
    __tablename__ = "fraud_rules"

    id = Column(Integer, primary_key=True, index=True)
    rule_key = Column(String(64), unique=True, nullable=False, index=True)
    name = Column(String(120), nullable=False)
    description = Column(String(500), nullable=True)
    category = Column(String(80), nullable=False)
    severity = Column(String(20), nullable=False, default="Medium")
    priority = Column(Integer, nullable=False, default=50)
    score_delta = Column(Float, nullable=False, default=10.0)
    threshold = Column(Float, nullable=True)
    rule_confidence = Column(Float, nullable=False, default=0.8)
    enabled = Column(Boolean, default=True)
    conditions = Column(String(2000), nullable=True)
    created_at = Column(DateTime, server_default=func.now())
    updated_at = Column(DateTime, server_default=func.now(), onupdate=func.now())


class AiMetricSnapshot(Base):
    __tablename__ = "ai_metric_snapshots"

    id = Column(Integer, primary_key=True, index=True)
    metric_date = Column(DateTime, server_default=func.now(), index=True)
    total_detections = Column(Integer, nullable=False, default=0)
    fraud_detections = Column(Integer, nullable=False, default=0)
    false_positives = Column(Integer, nullable=False, default=0)
    average_processing_time_ms = Column(Float, nullable=False, default=0.0)
    average_ai_confidence = Column(Float, nullable=False, default=0.0)
    average_risk_score = Column(Float, nullable=False, default=0.0)
    ai_confidence_distribution = Column(String(2000), nullable=True)
    risk_score_distribution = Column(String(2000), nullable=True)
