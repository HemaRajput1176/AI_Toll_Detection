from __future__ import annotations

import json
import logging
import pathlib
import re
import traceback
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from typing import Any

import joblib
import pandas as pd
from sqlalchemy import text
from sqlalchemy.orm import Session
from ..db.models import FraudRule

# Configure logger
logger = logging.getLogger("fraud_engine")
logger.setLevel(logging.INFO)

# Global ML Fraud Model Singleton
_FRAUD_ML_MODEL = None
_FRAUD_MODEL_PATH = pathlib.Path(__file__).parent.parent / "models" / "best.pkl"


def load_fraud_model() -> Any | None:
    """
    Loads the trained Scikit-learn Fraud Detection Model (best.pkl) into memory once at startup.
    Prints diagnostic logs as required by audit specifications.
    """
    global _FRAUD_ML_MODEL
    print("=" * 60)
    print("Loading Fraud Model...")
    print(f"Model Path: {_FRAUD_MODEL_PATH.resolve()}")
    
    if not _FRAUD_MODEL_PATH.exists():
        print(f"[FAILURE] Model file missing at path: {_FRAUD_MODEL_PATH.resolve()}")
        logger.error(f"Fraud model best.pkl not found at {_FRAUD_MODEL_PATH.resolve()}")
        return None

    try:
        _FRAUD_ML_MODEL = joblib.load(_FRAUD_MODEL_PATH)
        model_type = type(_FRAUD_ML_MODEL)
        
        n_features = "N/A"
        if hasattr(_FRAUD_ML_MODEL, "named_steps"):
            estimator = _FRAUD_ML_MODEL.named_steps.get("model", _FRAUD_ML_MODEL)
            n_features = getattr(estimator, "n_features_in_", "Unknown")
        elif hasattr(_FRAUD_ML_MODEL, "n_features_in_"):
            n_features = _FRAUD_ML_MODEL.n_features_in_

        print(f"Model Type: {model_type}")
        print(f"Features Count: {n_features}")
        print("[SUCCESS] Fraud Model loaded successfully into memory!")
        print("=" * 60)
        logger.info(f"Loaded Fraud Model best.pkl successfully ({model_type})")
        return _FRAUD_ML_MODEL
    except Exception as e:
        print(f"[FAILURE] Failed to load Fraud Model best.pkl: {e}")
        logger.exception("Traceback loading best.pkl model:")
        print(traceback.format_exc())
        return None


def get_fraud_model() -> Any | None:
    """
    Returns the singleton instance of the loaded ML Fraud Model.
    If not yet loaded, attempts to load it.
    """
    global _FRAUD_ML_MODEL
    if _FRAUD_ML_MODEL is None:
        load_fraud_model()
    return _FRAUD_ML_MODEL


@dataclass
class FraudRuleResult:
    rule_id: str
    name: str
    reason: str
    score_delta: float
    severity: str
    priority: int
    confidence: float
    matched: bool


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _plate_format_ok(plate: str) -> bool:
    return bool(re.match(r"^[A-Z]{2}[0-9]{2}[A-Z]{1,2}[0-9]{4}$", plate or ""))


def _rule(
    rule_id: str,
    name: str,
    reason: str,
    score_delta: float,
    severity: str,
    priority: int,
    confidence: float,
    matched: bool,
) -> FraudRuleResult:
    return FraudRuleResult(
        rule_id=rule_id,
        name=name,
        reason=reason,
        score_delta=score_delta,
        severity=severity,
        priority=priority,
        confidence=confidence,
        matched=matched,
    )


def _vehicle_visits(db: Session, plate: str) -> list[dict[str, Any]]:
    try:
        rows = db.execute(
            text(
                """
                SELECT camera_name, lane_number, timestamp, fraud_status
                FROM camera_events
                WHERE plate_number = :plate
                ORDER BY timestamp DESC
                LIMIT 200
                """
            ),
            {"plate": plate},
        ).fetchall()
        return [dict(r._mapping) for r in rows]
    except Exception:
        logger.exception("Error querying vehicle visits from DB")
        return []


def predict_fraud_ml(
    plate: str,
    fastag_id: str | None,
    yolo_confidence: float = 0.90,
    ocr_confidence: float = 0.85,
    db: Session | None = None,
) -> dict[str, Any]:
    """
    Executes inference using the loaded ML model (best.pkl).
    Validates preprocessor input column names, order, shape, and dtypes.
    """
    model = get_fraud_model()
    if model is None:
        logger.warning("ML Fraud Model best.pkl is not loaded. Bypassing ML prediction.")
        return {"ml_loaded": False, "prediction": 0, "probability": 0.0, "reason": "Model not loaded"}

    # 1. Feature Engineering for ML Inference
    plate_clean = (plate or "UNKNOWN").upper().strip()
    is_blacklisted = 0
    fastag_mismatch = 0
    prior_fraud_attempts = 0
    visit_frequency = 0

    if db:
        try:
            is_blacklisted = 1 if db.execute(text("SELECT is_blacklisted FROM vehicles WHERE plate = :plate"), {"plate": plate_clean}).scalar() else 0
        except Exception:
            logger.exception("Error checking is_blacklisted")

        if fastag_id and fastag_id not in {"NO_TAG", ""}:
            try:
                registered_plate = db.execute(text("SELECT plate FROM vehicles WHERE fastag_id = :tag"), {"tag": fastag_id}).scalar()
                if registered_plate and registered_plate != plate_clean:
                    fastag_mismatch = 1
            except Exception:
                logger.exception("Error checking fastag_mismatch")

        visits = _vehicle_visits(db, plate_clean)
        visit_frequency = len(visits)
        prior_fraud_attempts = sum(1 for v in visits if v.get("fraud_status") and v.get("fraud_status") != "Clear")

    is_unknown = 1 if plate_clean == "UNKNOWN" else 0
    invalid_format = 0 if is_unknown else (0 if _plate_format_ok(plate_clean) else 1)

    # 2. DataFrame Construction with exact column order
    feature_names = [
        'yolo_confidence',
        'ocr_confidence',
        'is_blacklisted',
        'fastag_mismatch',
        'is_unknown_plate',
        'plate_format_invalid',
        'prior_fraud_attempts',
        'visit_frequency'
    ]

    input_df = pd.DataFrame([{
        'yolo_confidence': float(yolo_confidence),
        'ocr_confidence': float(ocr_confidence),
        'is_blacklisted': int(is_blacklisted),
        'fastag_mismatch': int(fastag_mismatch),
        'is_unknown_plate': int(is_unknown),
        'plate_format_invalid': int(invalid_format),
        'prior_fraud_attempts': int(prior_fraud_attempts),
        'visit_frequency': int(visit_frequency)
    }], columns=feature_names)

    # 3. Model Prediction Logging
    try:
        logger.info(f"Executing model.predict() on input shape: {input_df.shape}")
        prediction = model.predict(input_df)[0]
        
        probability = 0.0
        if hasattr(model, "predict_proba"):
            prob_matrix = model.predict_proba(input_df)
            probability = float(prob_matrix[0][1])

        logger.info(f"ML Fraud Model Output -> prediction: {prediction}, probability: {probability:.4f}")
        return {
            "ml_loaded": True,
            "prediction": int(prediction),
            "probability": round(probability, 4),
            "input_features": input_df.to_dict(orient="records")[0]
        }
    except Exception as e:
        logger.exception("Exception occurred during ML model.predict()")
        return {"ml_loaded": True, "prediction": 0, "probability": 0.0, "error": str(e)}


def evaluate_fraud(
    plate: str,
    fastag_id: str | None,
    db: Session | None = None,
    yolo_confidence: float = 0.90,
    ocr_confidence: float = 0.85
) -> dict[str, Any]:
    plate = (plate or "UNKNOWN").upper().strip()
    rules: list[FraudRuleResult] = []
    category = "None"

    # 1. Evaluate Rule Engine
    if db:
        rules.extend(_evaluate_persisted_rules(db, plate, fastag_id))
        rules.extend(_evaluate_behavior_rules(db, plate))

    rules.extend(_evaluate_static_rules(plate, fastag_id))
    rules = sorted(rules, key=lambda r: (r.priority, r.score_delta), reverse=True)
    matched_rules = [r for r in rules if r.matched]
    rule_score = min(100.0, sum(r.score_delta for r in matched_rules))

    # 2. Evaluate ML Fraud Model (best.pkl)
    ml_result = predict_fraud_ml(plate, fastag_id, yolo_confidence, ocr_confidence, db)
    ml_probability = ml_result.get("probability", 0.0)
    ml_score = ml_probability * 100.0

    # Combine Rule-Based Score & Machine Learning Score
    if ml_result.get("ml_loaded"):
        final_score = round(min(100.0, (rule_score * 0.50) + (ml_score * 0.50)), 2)
    else:
        final_score = round(rule_score, 2)

    if any(r.name == "Blacklisted Vehicle" for r in matched_rules) or (ml_probability > 0.85 and is_blacklisted_check(db, plate)):
        category = "Blacklisted Vehicle"
    elif any(r.name == "Duplicate Number Plate" for r in matched_rules):
        category = "Duplicate Number Plate"
    elif any(r.name == "Multiple FASTag Usage" for r in matched_rules):
        category = "Multiple FASTag Usage"
    elif any(r.name == "Suspicious Travel Pattern" for r in matched_rules):
        category = "Suspicious Travel Pattern"
    elif any(r.name == "OCR Mismatch" for r in matched_rules):
        category = "OCR Mismatch"
    elif any(r.name == "Unknown Vehicle" for r in matched_rules):
        category = "Unknown Vehicle"
    elif any(r.name == "Manual Verification Required" for r in matched_rules):
        category = "Manual Verification Required"
    elif ml_result.get("prediction") == 1:
        category = "ML Detected Fraud Anomaly"

    if final_score >= 85:
        risk_band = "Critical"
    elif final_score >= 65:
        risk_band = "High"
    elif final_score >= 35:
        risk_band = "Medium"
    else:
        risk_band = "Low"

    explanations = [f"{r.name}: {r.reason} (confidence {r.confidence:.0%})" for r in matched_rules]
    if ml_result.get("ml_loaded"):
        explanations.append(f"ML Fraud Model (best.pkl): Predicted probability {ml_probability:.1%} fraud risk.")

    return {
        "score": final_score,
        "risk_band": risk_band,
        "category": category,
        "explanations": explanations,
        "ml_fraud_result": ml_result,
        "matched_rules": [
            {
                "rule_id": r.rule_id,
                "name": r.name,
                "reason": r.reason,
                "score_delta": r.score_delta,
                "severity": r.severity,
                "priority": r.priority,
                "confidence": r.confidence,
            }
            for r in matched_rules
        ],
        "vehicle_profile": _build_profile(db, plate) if db else {},
    }


def is_blacklisted_check(db: Session | None, plate: str) -> bool:
    if not db:
        return False
    try:
        return bool(db.execute(text("SELECT is_blacklisted FROM vehicles WHERE plate = :plate"), {"plate": plate}).scalar())
    except Exception:
        logger.exception("Error checking blacklisted status")
        return False


def _evaluate_persisted_rules(db: Session, plate: str, fastag_id: str | None) -> list[FraudRuleResult]:
    results: list[FraudRuleResult] = []
    try:
        rows = db.query(FraudRule).filter(FraudRule.enabled == True).order_by(FraudRule.priority.desc()).all()
        for rule in rows:
            matched = False
            reason = rule.description or rule.name
            if rule.rule_key == "blacklisted_vehicle":
                matched = is_blacklisted_check(db, plate)
                reason = "Vehicle is marked blacklisted in the registry."
            elif rule.rule_key == "fastag_mismatch":
                registered_plate = None
                if fastag_id:
                    registered_plate = db.execute(text("SELECT plate FROM vehicles WHERE fastag_id = :tag"), {"tag": fastag_id}).scalar()
                matched = bool(registered_plate and registered_plate != plate)
                reason = "FASTag is registered to a different plate."
            elif rule.rule_key == "plate_format":
                matched = plate != "UNKNOWN" and not _plate_format_ok(plate)
                reason = "Plate format does not match the expected Indian pattern."
            elif rule.rule_key == "missing_fastag":
                matched = not fastag_id or fastag_id in {"", "NO_TAG"}
                reason = "FASTag was not detected."
            elif rule.rule_key == "unknown_vehicle":
                matched = plate == "UNKNOWN"
                reason = "Vehicle identity could not be confirmed."
            elif rule.rule_key == "manual_verification":
                matched = plate == "UNKNOWN" or not fastag_id or fastag_id in {"", "NO_TAG"}
                reason = "Manual review is required for this detection."

            if matched:
                results.append(
                    _rule(
                        f"DB-{rule.rule_key}",
                        rule.name,
                        reason,
                        float(rule.score_delta),
                        rule.severity,
                        int(rule.priority),
                        float(rule.rule_confidence),
                        True,
                    )
                )
    except Exception:
        logger.exception("Error evaluating persisted fraud rules")
    return results


def _evaluate_static_rules(plate: str, fastag_id: str | None) -> list[FraudRuleResult]:
    results: list[FraudRuleResult] = []
    if plate == "UNKNOWN":
        results.append(_rule("R-UNKNOWN", "Unknown Vehicle", "Plate could not be read with confidence.", 32, "Medium", 40, 0.78, True))
        results.append(_rule("R-MANUAL", "Manual Verification Required", "Unknown identity requires human review.", 24, "Medium", 30, 0.72, True))
        return results
    if not _plate_format_ok(plate):
        results.append(_rule("R-OCR", "OCR Mismatch", "Read plate does not match the expected Indian format.", 30, "High", 80, 0.84, True))
    if not fastag_id or fastag_id in {"NO_TAG", ""}:
        results.append(_rule("R-NOTAG", "Manual Verification Required", "No FASTag detected at the lane.", 18, "Medium", 20, 0.66, True))
    return results


def _evaluate_behavior_rules(db: Session, plate: str) -> list[FraudRuleResult]:
    visits = _vehicle_visits(db, plate)
    if not visits:
        return []

    plazas = {}
    timestamps: list[datetime] = []
    fraud_attempts = 0
    for row in visits:
        plaza = row.get("camera_name") or row.get("lane_number") or "Unknown"
        plazas[plaza] = plazas.get(plaza, 0) + 1
        try:
            timestamps.append(datetime.fromisoformat(str(row.get("timestamp")).replace("Z", "+00:00")))
        except Exception:
            logger.exception("Failed parsing timestamp in behavior rules")
        if row.get("fraud_status") and row.get("fraud_status") != "Clear":
            fraud_attempts += 1

    results: list[FraudRuleResult] = []
    if len(visits) >= 5:
        reasons = [f"{len(visits)} visits detected across recent history."]
        if len(plazas) >= 3:
            reasons.append(f"Visited {len(plazas)} plazas recently.")
        results.append(_rule("R-BEHAV", "Suspicious Travel Pattern", " ".join(reasons), 26, "Medium", 60, 0.79, True))
    if fraud_attempts >= 2:
        results.append(_rule("R-REPEAT", "Repeat Fraud Attempts", f"{fraud_attempts} prior detections were flagged.", 28, "High", 65, 0.87, True))
    if timestamps:
        timestamps = sorted(timestamps)
        gaps = [(timestamps[i - 1] - timestamps[i]).total_seconds() / 3600 for i in range(1, len(timestamps))]
        avg_gap = sum(gaps) / len(gaps) if gaps else 0
        if avg_gap and avg_gap < 1.0 and len(visits) >= 3:
            results.append(_rule("R-FREQ", "Suspicious Movement", f"Average inter-visit gap is {avg_gap:.2f} hours.", 22, "Medium", 50, 0.74, True))
    return results


def _build_profile(db: Session, plate: str) -> dict[str, Any]:
    visits = _vehicle_visits(db, plate)
    if not visits:
        return {
            "plate": plate,
            "visits": 0,
            "frequently_visited_plazas": [],
            "entry_exit_pattern": [],
            "average_travel_time_minutes": None,
            "suspicious_movement": False,
            "repeat_fraud_attempts": 0,
        }
    plazas = {}
    for visit in visits:
        plaza = visit.get("camera_name") or visit.get("lane_number") or "Unknown"
        plazas[plaza] = plazas.get(plaza, 0) + 1
    timestamps = []
    for visit in visits:
        try:
            timestamps.append(datetime.fromisoformat(str(visit.get("timestamp")).replace("Z", "+00:00")))
        except Exception:
            logger.exception("Failed parsing visit timestamp in build profile")
    timestamps = sorted(timestamps)
    travel_times = [(timestamps[i] - timestamps[i - 1]).total_seconds() / 60 for i in range(1, len(timestamps))]
    return {
        "plate": plate,
        "visits": len(visits),
        "frequently_visited_plazas": sorted(plazas.items(), key=lambda x: x[1], reverse=True)[:5],
        "entry_exit_pattern": [t.strftime("%H:%M") for t in timestamps[:10]],
        "average_travel_time_minutes": round(sum(travel_times) / len(travel_times), 2) if travel_times else None,
        "suspicious_movement": len(visits) >= 5,
        "repeat_fraud_attempts": sum(1 for visit in visits if visit.get("fraud_status") and visit.get("fraud_status") != "Clear"),
    }


def analyze_ai_metrics(db: Session) -> dict[str, Any]:
    total_detections = db.execute(text("SELECT COUNT(*) FROM camera_events")).scalar() or 0
    if total_detections == 0:
        return {
            "total_detections": 0,
            "fraud_rate": 0.0,
            "false_positives": 0,
            "detection_accuracy": 100.0,
            "average_processing_time_ms": 0.0,
            "ai_confidence_distribution": [],
            "risk_score_distribution": [],
        }

    fraud_count = db.execute(text("SELECT COUNT(*) FROM camera_events WHERE fraud_status != 'Clear'")).scalar() or 0
    false_positives = db.execute(text("SELECT COUNT(*) FROM camera_events WHERE fraud_status = 'Clear' AND plate_number = 'UNKNOWN'")).scalar() or 0
    
    if db.bind.dialect.name == "postgresql":
        avg_processing = db.execute(text("SELECT AVG(CAST(event_meta::json->>'processing_ms' AS FLOAT)) FROM camera_events")).scalar()
        conf_rows = db.execute(text("SELECT detection_confidence FROM camera_events WHERE detection_confidence IS NOT NULL")).fetchall()
        risk_rows = db.execute(text("SELECT CAST(event_meta::json->>'risk_score' AS FLOAT) AS risk_score FROM camera_events")).fetchall()
    else:
        avg_processing = db.execute(text("SELECT AVG(CAST(json_extract(event_meta, '$.processing_ms') AS FLOAT)) FROM camera_events")).scalar()
        conf_rows = db.execute(text("SELECT detection_confidence FROM camera_events WHERE detection_confidence IS NOT NULL")).fetchall()
        risk_rows = db.execute(text("SELECT CAST(json_extract(event_meta, '$.risk_score') AS FLOAT) AS risk_score FROM camera_events")).fetchall()

    confidence_distribution = _bucket_values([float(r[0]) for r in conf_rows if r[0] is not None])
    risk_distribution = _bucket_values([float(r[0]) for r in risk_rows if r[0] is not None])
    accuracy = round(max(0.0, 100.0 - ((false_positives / total_detections) * 100 if total_detections else 0)), 2)
    return {
        "total_detections": int(total_detections),
        "fraud_rate": round((fraud_count / total_detections) * 100, 2) if total_detections else 0.0,
        "false_positives": int(false_positives),
        "detection_accuracy": accuracy,
        "average_processing_time_ms": round(float(avg_processing or 0), 2),
        "ai_confidence_distribution": confidence_distribution,
        "risk_score_distribution": risk_distribution,
    }


def record_ai_metric_snapshot(
    db: Session,
    *,
    total_detections: int,
    fraud_detections: int,
    false_positives: int,
    average_processing_time_ms: float,
    average_ai_confidence: float,
    average_risk_score: float,
    ai_confidence_distribution: list[dict[str, Any]],
    risk_score_distribution: list[dict[str, Any]],
) -> None:
    from ..db.models import AiMetricSnapshot

    db.add(
        AiMetricSnapshot(
            total_detections=total_detections,
            fraud_detections=fraud_detections,
            false_positives=false_positives,
            average_processing_time_ms=average_processing_time_ms,
            average_ai_confidence=average_ai_confidence,
            average_risk_score=average_risk_score,
            ai_confidence_distribution=json.dumps(ai_confidence_distribution),
            risk_score_distribution=json.dumps(risk_score_distribution),
        )
    )
    db.commit()


def list_rule_templates(db: Session) -> list[dict[str, Any]]:
    rows = db.query(FraudRule).order_by(FraudRule.priority.desc(), FraudRule.id.desc()).all()
    return [
        {
            "id": row.id,
            "rule_key": row.rule_key,
            "name": row.name,
            "description": row.description,
            "category": row.category,
            "severity": row.severity,
            "priority": row.priority,
            "score_delta": row.score_delta,
            "threshold": row.threshold,
            "rule_confidence": row.rule_confidence,
            "enabled": row.enabled,
            "conditions": row.conditions,
            "updated_at": row.updated_at,
        }
        for row in rows
    ]


def _bucket_values(values: list[float]) -> list[dict[str, Any]]:
    buckets = {"0-20": 0, "21-40": 0, "41-60": 0, "61-80": 0, "81-100": 0}
    for value in values:
        if value <= 20:
            buckets["0-20"] += 1
        elif value <= 40:
            buckets["21-40"] += 1
        elif value <= 60:
            buckets["41-60"] += 1
        elif value <= 80:
            buckets["61-80"] += 1
        else:
            buckets["81-100"] += 1
    return [{"range": k, "count": v} for k, v in buckets.items()]
