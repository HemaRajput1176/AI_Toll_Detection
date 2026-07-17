"""
Standalone Diagnostic Test Script for ML Fraud Model (best.pkl)
Verifies:
1. Working Directory & Absolute/Expected/Actual Model Paths
2. File existence & Size
3. Model Loading with joblib/pickle & Exception/Traceback catching
4. Pipeline inspection (n_features_in_, steps, feature names)
5. Preprocessing & Dataframe Input alignment (shape, dtype)
6. Model Inference execution (predict, predict_proba)
"""
import os
import sys
import pathlib
import traceback
import joblib
import pandas as pd
import numpy as np

def run_fraud_model_audit():
    print("=" * 60)
    print("STEP 2 & STEP 3: FRAUD MODEL PATH & LOADING DIAGNOSTICS AUDIT")
    print("=" * 60)
    
    cwd = pathlib.Path.cwd().resolve()
    print(f"Current Working Directory : {cwd}")
    
    # Target path relative to backend root
    expected_path = (pathlib.Path(__file__).parent / "models" / "best.pkl").resolve()
    print(f"Expected Model Path       : {expected_path}")
    
    actual_exists = expected_path.exists()
    print(f"Actual Path Exists        : {actual_exists}")
    
    if not actual_exists:
        print("[ERROR] best.pkl path does not exist!")
        return False
        
    file_size = expected_path.stat().st_size
    print(f"Model File Size           : {file_size} bytes")
    
    print("\n--- Loading Fraud Model ---")
    print(f"Loading from: {expected_path}")
    
    model = None
    try:
        model = joblib.load(expected_path)
        print("[SUCCESS] Fraud model loaded successfully!")
        print(f"Model Class Type          : {type(model)}")
    except Exception as e:
        print("[FAILURE] Failed to load model!")
        print(f"Exception Type            : {type(e).__name__}")
        print(f"Error Message             : {e}")
        print("Full Traceback:")
        traceback.print_exc()
        return False
        
    print("\n=" * 60)
    print("STEP 7 & STEP 8: PIPELINE & FEATURE COUNT AUDIT")
    print("=" * 60)
    
    if hasattr(model, "named_steps"):
        print(f"Pipeline Steps            : {list(model.named_steps.keys())}")
        estimator = model.named_steps.get("model", model)
    else:
        estimator = model
        
    n_features = getattr(estimator, "n_features_in_", None)
    print(f"Expected Input Features   : {n_features}")
    
    expected_feature_names = [
        'yolo_confidence',
        'ocr_confidence',
        'is_blacklisted',
        'fastag_mismatch',
        'is_unknown_plate',
        'plate_format_invalid',
        'prior_fraud_attempts',
        'visit_frequency'
    ]
    print(f"Expected Feature Names    : {expected_feature_names}")
    
    print("\n=" * 60)
    print("STEP 5 & STEP 6: PREPROCESSING & PREDICTION EXECUTION TEST")
    print("=" * 60)
    
    # Construct test sample matching inference schema
    sample_input = pd.DataFrame([{
        'yolo_confidence': 0.95,
        'ocr_confidence': 0.88,
        'is_blacklisted': 1,
        'fastag_mismatch': 1,
        'is_unknown_plate': 0,
        'plate_format_invalid': 0,
        'prior_fraud_attempts': 2,
        'visit_frequency': 4
    }], columns=expected_feature_names)
    
    print("Sample Input DataFrame:")
    print(sample_input)
    print(f"DataFrame Shape           : {sample_input.shape}")
    print(f"DataFrame Dtypes          :\n{sample_input.dtypes}")
    
    print("\n--- Running model.predict() ---")
    try:
        prediction = model.predict(sample_input)
        print(f"Prediction (is_fraud)     : {prediction} (dtype: {prediction.dtype})")
        
        if hasattr(model, "predict_proba"):
            probabilities = model.predict_proba(sample_input)
            print(f"Prediction Probabilities  : {probabilities} (shape: {probabilities.shape})")
            print(f"Fraud Risk Probability    : {probabilities[0][1]:.4f} ({probabilities[0][1]*100:.2f}%)")
        else:
            print("Model does not implement predict_proba()")
            
        print("\n[VERIFICATION CLEAN] Standalone prediction test PASSED flawlessly!")
        return True
    except Exception as e:
        print("[FAILURE] Prediction execution failed!")
        print("Traceback:")
        traceback.print_exc()
        return False

if __name__ == "__main__":
    success = run_fraud_model_audit()
    sys.exit(0 if success else 1)
