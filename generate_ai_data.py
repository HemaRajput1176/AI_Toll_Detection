"""
generate_ai_data.py — Generates realistic synthetic camera configurations,
camera events, and daily AI metric snapshots directly in PostgreSQL database.
"""
import sys
import json
import random
from datetime import datetime, timedelta, timezone
import psycopg2

DB_URL = "postgresql://postgres:postgres@localhost:5432/toll_db"

def main():
    print(f"Connecting to database: {DB_URL}")
    try:
        conn = psycopg2.connect(DB_URL)
        cur = conn.cursor()
    except Exception as e:
        print(f"Error connecting to database: {e}")
        sys.exit(1)

    # 1. Get existing plazas and vehicles
    cur.execute("SELECT id, name, state FROM plazas")
    plazas = cur.fetchall()
    if not plazas:
        print("ERROR: Plazas table is empty. Please run import_postgres_data.py first.")
        sys.exit(1)

    cur.execute("SELECT plate, make, model FROM vehicles LIMIT 5000")
    vehicles = cur.fetchall()
    if not vehicles:
        print("ERROR: Vehicles table is empty. Please run import_postgres_data.py first.")
        sys.exit(1)

    print(f"Loaded {len(plazas)} plazas and {len(vehicles)} vehicles for linkage reference.")

    # 2. Clear old cameras, events, and metrics
    print("Clearing old AI engine datasets...")
    cur.execute("TRUNCATE TABLE cameras, camera_events, ai_metric_snapshots RESTART IDENTITY CASCADE;")
    conn.commit()

    # 3. Create Cameras (e.g., 2 cameras per plaza for a subset of 10 plazas)
    print("Generating cameras...")
    camera_ids = []
    selected_plazas = random.sample(plazas, min(len(plazas), 12))
    
    cameras_to_insert = []
    for idx, plaza in enumerate(selected_plazas):
        plaza_id, plaza_name, state = plaza
        for lane in [1, 2]:
            cam_name = f"{plaza_name} - Lane {lane} Camera"
            rtsp = f"rtsp://10.24.8.{10 + idx}:{554}/live/lane{lane}"
            location = f"{plaza_name}, {state or ''}"
            lane_num = str(lane)
            
            cameras_to_insert.append((cam_name, rtsp, location, lane_num, True, True))
            
    cur.executemany(
        """INSERT INTO cameras (name, rtsp_url, location, lane_number, enabled, is_online, last_seen_at, created_at, updated_at)
           VALUES (%s, %s, %s, %s, %s, %s, NOW(), NOW(), NOW()) RETURNING id;""",
        cameras_to_insert
    )
    conn.commit()
    
    cur.execute("SELECT id, name, lane_number FROM cameras")
    db_cameras = cur.fetchall()
    print(f"Generated {len(db_cameras)} camera configurations.")

    # 4. Generate Camera Events (e.g., 6000 events spread over the last 30 days)
    print("Generating 6000 camera events over the last 30 days...")
    events_to_insert = []
    start_date = datetime.now(timezone.utc) - timedelta(days=30)
    
    vehicle_types = ["Car", "SUV", "LCV", "Truck", "Bus"]
    fraud_statuses = ["Clear", "FASTag Mismatch", "Cloned Plate", "Suspicious Travel", "Blacklisted Match"]
    
    for i in range(6000):
        camera = random.choice(db_cameras)
        cam_id, cam_name, lane_num = camera
        
        # Vehicle selection (98% valid plates, 2% UNKNOWN)
        if random.random() < 0.02:
            plate = "UNKNOWN"
            vehicle_type = None
            conf = random.uniform(0.3, 0.6)
            fraud_status = "Clear" if random.random() < 0.3 else "Cloned Plate"
        else:
            veh = random.choice(vehicles)
            plate, make, model = veh
            vehicle_type = random.choice(vehicle_types)
            conf = random.uniform(0.75, 0.99)
            
            # Fraud status distribution: 92% Clear, 8% various fraud types
            if random.random() < 0.92:
                fraud_status = "Clear"
            else:
                fraud_status = random.choice(fraud_statuses[1:])
        
        # Timestamp distribution
        secs = random.randint(0, 30 * 24 * 3600)
        timestamp = start_date + timedelta(seconds=secs)
        
        # Event metadata containing processing_ms and risk_score
        proc_ms = random.uniform(70.0, 160.0)
        risk_score = 0.0 if fraud_status == "Clear" else random.uniform(40.0, 95.0)
        meta_dict = {
            "processing_ms": round(proc_ms, 2),
            "risk_score": round(risk_score, 2),
            "vehicle_type": vehicle_type,
            "lane": lane_num
        }
        
        bbox = f"[{random.randint(50, 150)}, {random.randint(50, 100)}, {random.randint(300, 500)}, {random.randint(300, 400)}]"
        image_path = f"/uploads/events/evt_{i}.jpg"
        plate_crop = f"/uploads/events/crop_{i}.jpg"
        
        events_to_insert.append((
            cam_id, cam_name, lane_num, vehicle_type, plate, conf, fraud_status,
            timestamp, image_path, plate_crop, bbox, json.dumps(meta_dict)
        ))
        
    cur.executemany(
        """INSERT INTO camera_events 
           (camera_id, camera_name, lane_number, vehicle_type, plate_number, detection_confidence,
            fraud_status, timestamp, image_path, plate_crop_path, bbox, event_meta)
           VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s);""",
        events_to_insert
    )
    conn.commit()
    print("Successfully generated and inserted camera events!")

    # 5. Generate AI Daily Snapshots
    print("Generating AI daily snapshots for the past 30 days...")
    snapshots_to_insert = []
    
    for day in range(30):
        day_date = start_date + timedelta(days=day)
        
        # Generate summary numbers for this day
        detections = random.randint(180, 250)
        fraud = random.randint(8, 20)
        false_pos = random.randint(2, 6)
        
        avg_proc = random.uniform(85.0, 120.0)
        avg_conf = random.uniform(0.82, 0.91)
        avg_risk = random.uniform(5.0, 15.0)
        
        # Distributions in JSON buckets
        conf_dist = [
            {"range": "0-20", "count": random.randint(1, 4)},
            {"range": "21-40", "count": random.randint(3, 8)},
            {"range": "41-60", "count": random.randint(10, 20)},
            {"range": "61-80", "count": random.randint(35, 60)},
            {"range": "81-100", "count": random.randint(110, 150)},
        ]
        
        risk_dist = [
            {"range": "0-20", "count": random.randint(120, 170)},
            {"range": "21-40", "count": random.randint(25, 45)},
            {"range": "41-60", "count": random.randint(12, 22)},
            {"range": "61-80", "count": random.randint(5, 12)},
            {"range": "81-100", "count": random.randint(2, 6)},
        ]
        
        snapshots_to_insert.append((
            day_date, detections, fraud, false_pos, avg_proc, avg_conf, avg_risk,
            json.dumps(conf_dist), json.dumps(risk_dist)
        ))
        
    cur.executemany(
        """INSERT INTO ai_metric_snapshots 
           (metric_date, total_detections, fraud_detections, false_positives,
            average_processing_time_ms, average_ai_confidence, average_risk_score,
            ai_confidence_distribution, risk_score_distribution)
           VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s);""",
        snapshots_to_insert
    )
    conn.commit()
    print("Successfully generated and inserted AI metrics snapshots!")

    # 6. Verify count
    cur.execute("SELECT COUNT(*) FROM cameras")
    c_cnt = cur.fetchone()[0]
    cur.execute("SELECT COUNT(*) FROM camera_events")
    e_cnt = cur.fetchone()[0]
    cur.execute("SELECT COUNT(*) FROM ai_metric_snapshots")
    s_cnt = cur.fetchone()[0]
    
    print("\nVerification of AI engine database population:")
    print(f"  Cameras: {c_cnt} rows")
    print(f"  Camera Events: {e_cnt} rows")
    print(f"  AI Metric Snapshots: {s_cnt} rows")
    
    conn.close()
    print("DONE! AI Dashboard data is fully seeded and ready!")

if __name__ == "__main__":
    main()
