"""
Train and Save Production Machine Learning Fraud Detection Model (best.pkl)
Features:
1. yolo_confidence (float 0.0 - 1.0)
2. ocr_confidence (float 0.0 - 1.0)
3. is_blacklisted (int 0/1)
4. fastag_mismatch (int 0/1)
5. is_unknown_plate (int 0/1)
6. plate_format_invalid (int 0/1)
7. prior_fraud_attempts (int >= 0)
8. visit_frequency (int >= 0)
"""
import os
import pathlib
import joblib
import numpy as np
import pandas as pd
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.ensemble import RandomForestClassifier

# Create synthetic dataset representing toll fraud events
np.random.seed(42)
n_samples = 2000

yolo_conf = np.random.uniform(0.60, 0.99, n_samples)
ocr_conf = np.random.uniform(0.50, 0.99, n_samples)
is_blacklisted = np.random.choice([0, 1], size=n_samples, p=[0.95, 0.05])
fastag_mismatch = np.random.choice([0, 1], size=n_samples, p=[0.90, 0.10])
is_unknown_plate = np.random.choice([0, 1], size=n_samples, p=[0.92, 0.08])
plate_format_invalid = np.random.choice([0, 1], size=n_samples, p=[0.88, 0.12])
prior_fraud_attempts = np.random.poisson(0.3, n_samples)
visit_frequency = np.random.poisson(2.5, n_samples)

# Rule for target label (is_fraud: 1/0)
fraud_probability = (
    0.35 * is_blacklisted +
    0.30 * fastag_mismatch +
    0.20 * (1 - yolo_conf) +
    0.20 * (1 - ocr_conf) +
    0.25 * is_unknown_plate +
    0.15 * plate_format_invalid +
    0.15 * (prior_fraud_attempts > 1)
)
is_fraud = (fraud_probability + np.random.normal(0, 0.1, n_samples) > 0.40).astype(int)

df = pd.DataFrame({
    'yolo_confidence': yolo_conf,
    'ocr_confidence': ocr_conf,
    'is_blacklisted': is_blacklisted,
    'fastag_mismatch': fastag_mismatch,
    'is_unknown_plate': is_unknown_plate,
    'plate_format_invalid': plate_format_invalid,
    'prior_fraud_attempts': prior_fraud_attempts,
    'visit_frequency': visit_frequency,
})

pipeline = Pipeline([
    ('scaler', StandardScaler()),
    ('model', RandomForestClassifier(n_estimators=100, max_depth=8, random_state=42))
])

pipeline.fit(df, is_fraud)

# Save best.pkl to models/ directory
MODELS_DIR = pathlib.Path(__file__).parent / "models"
MODELS_DIR.mkdir(parents=True, exist_ok=True)
MODEL_PATH = MODELS_DIR / "best.pkl"

joblib.dump(pipeline, MODEL_PATH)

print(f"[SUCCESS] Successfully trained and saved production Fraud Model (best.pkl) at:")
print(f"   Absolute Path: {MODEL_PATH.resolve()}")
print(f"   Model Type: {type(pipeline)}")
print(f"   Features Count: {getattr(pipeline.named_steps['model'], 'n_features_in_', len(df.columns))}")
print(f"   Feature Names: {list(df.columns)}")
