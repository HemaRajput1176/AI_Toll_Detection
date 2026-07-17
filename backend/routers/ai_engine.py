from __future__ import annotations

import json
from typing import Any

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from ..db.database import get_db
from ..db.models import AiMetricSnapshot, FraudRule
from ..services.fraud_engine import analyze_ai_metrics, list_rule_templates, record_ai_metric_snapshot

router = APIRouter(prefix="/api/ai", tags=["AI Engine"])


class FraudRulePayload(BaseModel):
    rule_key: str
    name: str
    description: str | None = None
    category: str
    severity: str = "Medium"
    priority: int = 50
    score_delta: float = Field(default=10.0, ge=0, le=100)
    threshold: float | None = None
    rule_confidence: float = Field(default=0.8, ge=0, le=1)
    enabled: bool = True
    conditions: Any | None = None


@router.get("/rules")
def get_rules(db: Session = Depends(get_db)):
    return list_rule_templates(db)


@router.post("/rules")
def create_rule(payload: FraudRulePayload, db: Session = Depends(get_db)):
    existing = db.query(FraudRule).filter(FraudRule.rule_key == payload.rule_key).first()
    if existing:
        raise HTTPException(status_code=409, detail="Rule key already exists")
    row = FraudRule(**payload.model_dump(exclude={"conditions"}), conditions=json.dumps(payload.conditions) if payload.conditions is not None else None)
    db.add(row)
    db.commit()
    db.refresh(row)
    return {"status": "ok", "rule": row.id}


@router.put("/rules/{rule_id}")
def update_rule(rule_id: int, payload: FraudRulePayload, db: Session = Depends(get_db)):
    row = db.query(FraudRule).filter(FraudRule.id == rule_id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Rule not found")
    for key, value in payload.model_dump(exclude={"conditions"}).items():
        setattr(row, key, value)
    row.conditions = json.dumps(payload.conditions) if payload.conditions is not None else row.conditions
    db.add(row)
    db.commit()
    return {"status": "ok"}


@router.patch("/rules/{rule_id}/toggle")
def toggle_rule(rule_id: int, db: Session = Depends(get_db)):
    row = db.query(FraudRule).filter(FraudRule.id == rule_id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Rule not found")
    row.enabled = not bool(row.enabled)
    db.add(row)
    db.commit()
    return {"status": "ok", "enabled": row.enabled}


@router.delete("/rules/{rule_id}")
def delete_rule(rule_id: int, db: Session = Depends(get_db)):
    row = db.query(FraudRule).filter(FraudRule.id == rule_id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Rule not found")
    db.delete(row)
    db.commit()
    return {"status": "ok"}


@router.get("/metrics")
def get_ai_metrics(db: Session = Depends(get_db)):
    return analyze_ai_metrics(db)


@router.get("/dashboard")
def get_ai_dashboard(db: Session = Depends(get_db)):
    """Alias for /metrics consumed by the frontend fetchAiDashboard call."""
    return analyze_ai_metrics(db)


@router.get("/metrics/history")
def get_ai_metrics_history(db: Session = Depends(get_db), limit: int = 30):
    rows = db.query(AiMetricSnapshot).order_by(AiMetricSnapshot.metric_date.desc()).limit(limit).all()
    return [
        {
            "id": row.id,
            "metric_date": row.metric_date,
            "total_detections": row.total_detections,
            "fraud_detections": row.fraud_detections,
            "false_positives": row.false_positives,
            "average_processing_time_ms": row.average_processing_time_ms,
            "average_ai_confidence": row.average_ai_confidence,
            "average_risk_score": row.average_risk_score,
            "ai_confidence_distribution": json.loads(row.ai_confidence_distribution or "[]"),
            "risk_score_distribution": json.loads(row.risk_score_distribution or "[]"),
        }
        for row in rows
    ]
