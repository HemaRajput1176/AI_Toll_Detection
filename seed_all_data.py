import csv
import os
import json
import random
from datetime import datetime, timezone, timedelta
from sqlalchemy import text
from backend.db.database import engine, SessionLocal, Base, active_database
from backend.db.models import Vehicle, Transaction, Alert, Case, Evidence, Plaza, Lane, SearchHistory, Notification, Camera, CameraEvent, FraudRule, AiMetricSnapshot
from backend.db.enterprise_models import User, Role, Permission, RolePermission, LoginHistory, CameraSetting, AIModel, NotificationSetting, SystemSetting, TollSetting, PermissionModule, PermissionAction
from backend.db.alert_enterprise_models import AlertRule, EscalationMatrix, AlertNotificationConfig
from backend.security.passwords import hash_password

CSV_DIR = "dataset_generator/output"

def read_csv(filename, limit=2000):
    path = os.path.join(CSV_DIR, filename)
    if not os.path.exists(path):
        print(f"Warning: CSV file {path} not found.")
        return []
    with open(path, "r", encoding="utf-8") as f:
        reader = csv.DictReader(f)
        rows = list(reader)
        if limit and len(rows) > limit:
            return rows[:limit]
        return rows

def parse_date(date_str):
    if not date_str:
        return datetime.now(timezone.utc)
    try:
        # standard ISO format: 2026-07-02 15:30:42
        return datetime.strptime(date_str, "%Y-%m-%d %H:%M:%S")
    except ValueError:
        try:
            return datetime.fromisoformat(date_str)
        except Exception:
            return datetime.now(timezone.utc)

def main():
    print(f"Starting seed process. Active database: {active_database}")
    
    # Ensure all tables are created
    print("Re-creating tables...")
    Base.metadata.create_all(bind=engine)
    
    db = SessionLocal()
    
    try:
        # Disable foreign keys temporarily if SQLite for fast/clean deletion
        if "sqlite" in str(engine.url):
            db.execute(text("PRAGMA foreign_keys = OFF;"))
            db.commit()
            
        print("Clearing existing data...")
        # Order of deletion (children first)
        models_to_clear = [
            RolePermission, LoginHistory, Evidence, Case, Alert, Transaction, Lane,
            CameraEvent, Camera, Plaza, Vehicle, SearchHistory, Notification,
            User, Role, Permission, FraudRule, AlertRule, AiMetricSnapshot,
            CameraSetting, AIModel, NotificationSetting, SystemSetting, TollSetting,
            EscalationMatrix, AlertNotificationConfig
        ]
        
        for model in models_to_clear:
            try:
                db.query(model).delete()
            except Exception as e:
                print(f"  Warning: could not clear model {model.__name__}: {e}")
                db.rollback()
        db.commit()
        
        if "sqlite" in str(engine.url):
            db.execute(text("PRAGMA foreign_keys = ON;"))
            db.commit()
            
        print("Database cleared successfully.")
        
        # 1. Seed Plazas (Load all from plazas.csv)
        print("Seeding plazas...")
        plazas_csv = read_csv("plazas.csv", limit=None) # Load all 99 plazas
        plazas_map = {}
        for row in plazas_csv:
            name = row["name"]
            # Deduplicate by name
            if name in plazas_map:
                continue
            p = Plaza(
                name=name,
                state=row.get("state"),
                city=row.get("city") or row.get("state"), # fallback
                highway_name=row.get("highway_name") or "NH-44",
                latitude=float(row["latitude"]) if row.get("latitude") else None,
                longitude=float(row["longitude"]) if row.get("longitude") else None,
                status=row.get("status") or "Online",
                manager=row.get("manager") or "Manager Name",
                contact_name=row.get("contact_name") or "Contact Name",
                contact_phone=row.get("contact_phone") or "+91 9999999999",
                contact_email=row.get("contact_email") or "plaza@example.com",
                risk_score=int(row["risk_score"]) if row.get("risk_score") else 0,
                total_lanes=int(row["total_lanes"]) if row.get("total_lanes") else 4,
                active_lanes=int(row["active_lanes"]) if row.get("active_lanes") else 4,
                total_vehicles=0,
                total_revenue=0.0,
                total_fraud_cases=0,
                active_alerts=0
            )
            db.add(p)
            plazas_map[name] = p
        db.commit()
        print(f"  Seeded {len(plazas_map)} plazas.")
        
        # 2. Seed Lanes (4 lanes for each plaza)
        print("Seeding lanes...")
        lanes_count = 0
        for plaza_name, plaza_obj in plazas_map.items():
            for i in range(1, 5):
                l = Lane(
                    plaza_id=plaza_obj.id,
                    lane_number=str(i),
                    lane_type="FASTag Lane" if i < 4 else "Hybrid Lane",
                    status="Open" if i < 4 else "Closed",
                    assigned_camera_id=None,
                    operator=f"Operator {plaza_obj.id}-{i}",
                    queue_length=random.randint(0, 15),
                    average_waiting_time=round(random.uniform(0.5, 8.0), 1),
                    is_active=True if i < 4 else False
                )
                db.add(l)
                lanes_count += 1
        db.commit()
        print(f"  Seeded {lanes_count} lanes.")
        
        # 3. Seed Vehicles
        print("Seeding vehicles...")
        vehicles_csv = read_csv("vehicles.csv", limit=2000)
        vehicles_map = {}
        for row in vehicles_csv:
            plate = row["plate"]
            if plate in vehicles_map:
                continue
            v = Vehicle(
                plate=plate,
                make=row.get("make"),
                model=row.get("model"),
                color=row.get("color"),
                is_blacklisted=row.get("is_blacklisted") in ("True", "1", "true"),
                fastag_id=row.get("fastag_id")
            )
            db.add(v)
            vehicles_map[plate] = v
        db.commit()
        print(f"  Seeded {len(vehicles_map)} vehicles.")
        
        # 4. Seed Transactions
        print("Seeding transactions...")
        transactions_csv = read_csv("transactions.csv", limit=2000)
        tx_count = 0
        for row in transactions_csv:
            t = Transaction(
                plate=row.get("plate"),
                fastag_id=row.get("fastag_id"),
                plaza=row.get("plaza"),
                lane=row.get("lane"),
                amount=float(row["amount"]) if row.get("amount") else 0.0,
                status=row.get("status") or "Success",
                detected_at=parse_date(row.get("detected_at"))
            )
            db.add(t)
            tx_count += 1
        db.commit()
        print(f"  Seeded {tx_count} transactions.")
        
        # 5. Seed Alerts
        print("Seeding alerts...")
        alerts_csv = read_csv("alerts.csv", limit=2000)
        alert_count = 0
        for row in alerts_csv:
            a = Alert(
                alert_id=row["alert_id"],
                type=row["type"],
                vehicle=row.get("vehicle"),
                plaza=row.get("plaza"),
                severity=row["severity"],
                status=row.get("status") or "New",
                assigned_to=row.get("assigned_to"),
                created_at=parse_date(row.get("created_at"))
            )
            db.add(a)
            alert_count += 1
        db.commit()
        print(f"  Seeded {alert_count} alerts.")
        
        # 6. Seed Cases
        print("Seeding cases...")
        cases_csv = read_csv("cases.csv", limit=2000)
        case_count = 0
        for row in cases_csv:
            c = Case(
                case_id=row["case_id"],
                vehicle=row.get("vehicle"),
                type=row["type"],
                plaza=row.get("plaza"),
                risk_score=float(row["risk_score"]) if row.get("risk_score") else 0.0,
                status=row.get("status") or "New",
                priority=row.get("priority"),
                created_at=parse_date(row.get("created_at"))
            )
            db.add(c)
            case_count += 1
        db.commit()
        print(f"  Seeded {case_count} cases.")
        
        # 7. Seed Evidence
        print("Seeding evidence...")
        evidence_csv = read_csv("evidence.csv", limit=2000)
        ev_count = 0
        for row in evidence_csv:
            e = Evidence(
                case_id=row["case_id"],
                filename=row["filename"],
                file_type=row["file_type"],
                file_path=row["file_path"],
                uploaded_at=parse_date(row.get("uploaded_at"))
            )
            db.add(e)
            ev_count += 1
        db.commit()
        print(f"  Seeded {ev_count} evidence files.")
        
        # 8. Seed Notifications
        print("Seeding notifications...")
        notifications_csv = read_csv("notifications.csv", limit=2000)
        notif_count = 0
        for row in notifications_csv:
            n = Notification(
                title=row["title"],
                message=row["message"],
                category=row.get("category") or "system",
                icon=row.get("icon"),
                priority=row.get("priority") or "normal",
                status=row.get("status") or "unread",
                action_url=row.get("action_url"),
                created_at=parse_date(row.get("created_at")),
                meta=row.get("meta")
            )
            db.add(n)
            notif_count += 1
        db.commit()
        print(f"  Seeded {notif_count} notifications.")
        
        # 9. Seed Search History
        print("Seeding search history...")
        search_csv = read_csv("search_history.csv", limit=2000)
        sh_count = 0
        for row in search_csv:
            sh = SearchHistory(
                query=row["query"],
                created_at=parse_date(row.get("created_at"))
            )
            db.add(sh)
            sh_count += 1
        db.commit()
        print(f"  Seeded {sh_count} search history records.")
        
        # 10. Seed Cameras (Generate 24 cameras linked to plazas)
        print("Seeding cameras...")
        cameras_list = []
        plazas_list = list(plazas_map.values())
        for idx, plaza in enumerate(plazas_list[:12]):
            for lane in [1, 2]:
                c = Camera(
                    name=f"{plaza.name} - Lane {lane} Camera",
                    rtsp_url=f"rtsp://10.24.8.{10 + idx}:{554}/live/lane{lane}",
                    location=f"{plaza.name}, {plaza.state or ''}",
                    lane_number=str(lane),
                    enabled=True,
                    is_online=True,
                    last_seen_at=datetime.now(timezone.utc),
                    last_error=None,
                    frame_skip=2,
                    process_every_nth_frame=2,
                    ai_conf_threshold=0.35,
                    ocr_conf_threshold=0.4
                )
                db.add(c)
                cameras_list.append(c)
        db.commit()
        print(f"  Seeded {len(cameras_list)} cameras.")
        
        # 11. Seed Camera Events (Generate 2,000 events)
        print("Seeding camera events...")
        events_to_insert = []
        start_date = datetime.now(timezone.utc) - timedelta(days=30)
        vehicle_types = ["Car", "SUV", "LCV", "Truck", "Bus"]
        fraud_statuses = ["Clear", "FASTag Mismatch", "Cloned Plate", "Suspicious Travel", "Blacklisted Match"]
        vehicles_list = list(vehicles_map.values())
        
        for i in range(2000):
            camera = random.choice(cameras_list)
            
            if random.random() < 0.02 or not vehicles_list:
                plate = "UNKNOWN"
                vehicle_type = None
                conf = random.uniform(0.3, 0.6)
                fraud_status = "Clear" if random.random() < 0.3 else "Cloned Plate"
            else:
                veh = random.choice(vehicles_list)
                plate = veh.plate
                vehicle_type = random.choice(vehicle_types)
                conf = random.uniform(0.75, 0.99)
                fraud_status = "Clear" if random.random() < 0.92 else random.choice(fraud_statuses[1:])
            
            secs = random.randint(0, 30 * 24 * 3600)
            timestamp = start_date + timedelta(seconds=secs)
            
            proc_ms = random.uniform(70.0, 160.0)
            risk_score = 0.0 if fraud_status == "Clear" else random.uniform(40.0, 95.0)
            meta_dict = {
                "processing_ms": round(proc_ms, 2),
                "risk_score": round(risk_score, 2),
                "vehicle_type": vehicle_type,
                "lane": camera.lane_number
            }
            
            bbox = f"[{random.randint(50, 150)}, {random.randint(50, 100)}, {random.randint(300, 500)}, {random.randint(300, 400)}]"
            image_path = f"/uploads/events/evt_{i}.jpg"
            plate_crop = f"/uploads/events/crop_{i}.jpg"
            
            ce = CameraEvent(
                camera_id=camera.id,
                camera_name=camera.name,
                lane_number=camera.lane_number,
                vehicle_type=vehicle_type,
                plate_number=plate,
                detection_confidence=conf,
                fraud_status=fraud_status,
                timestamp=timestamp,
                image_path=image_path,
                plate_crop_path=plate_crop,
                bbox=bbox,
                event_meta=json.dumps(meta_dict)
            )
            db.add(ce)
        db.commit()
        print("  Seeded 2000 camera events.")
        
        # 12. Seed AI daily snapshots
        print("Seeding AI daily snapshots...")
        for day in range(30):
            day_date = start_date + timedelta(days=day)
            detections = random.randint(180, 250)
            fraud = random.randint(8, 20)
            false_pos = random.randint(2, 6)
            avg_proc = random.uniform(85.0, 120.0)
            avg_conf = random.uniform(0.82, 0.91)
            avg_risk = random.uniform(5.0, 15.0)
            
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
            
            snap = AiMetricSnapshot(
                metric_date=day_date,
                total_detections=detections,
                fraud_detections=fraud,
                false_positives=false_pos,
                average_processing_time_ms=avg_proc,
                average_ai_confidence=avg_conf,
                average_risk_score=avg_risk,
                ai_confidence_distribution=json.dumps(conf_dist),
                risk_score_distribution=json.dumps(risk_dist)
            )
            db.add(snap)
        db.commit()
        print("  Seeded 30 AI snapshots.")
        
        # 13. Seed User, Roles, and Permissions
        print("Seeding user, roles, and permissions...")
        # Create permissions
        all_modules = list(PermissionModule)
        all_actions = list(PermissionAction)
        perms = []
        for m in all_modules:
            for a in all_actions:
                p = Permission(module=m, action=a)
                db.add(p)
                perms.append(p)
        db.flush()
        
        super_role = Role(name="SuperAdmin", description="System Super Administrator", is_system=True)
        db.add(super_role)
        db.flush()
        
        for p in perms:
            db.add(RolePermission(role_id=super_role.id, permission_id=p.id))
            
        # Seed Hema superadmin user
        username = os.getenv("ENTERPRISE_SEED_SUPERADMIN_USERNAME", "Hema")
        password = os.getenv("ENTERPRISE_SEED_SUPERADMIN_PASSWORD", "Hema@7877")
        email = os.getenv("ENTERPRISE_SEED_SUPERADMIN_EMAIL", "rajputhema1008@gmail.com")
        
        u = db.query(User).filter(User.username == username).first()
        if u:
            u.password_hash = hash_password(password)
            u.is_active = True
            u.is_super_admin = True
            u.role_display = "SuperAdmin"
            print("  Updated existing user 'Hema' with password 'Hema@7877'.")
        else:
            u = User(
                username=username,
                email=email,
                role_display="SuperAdmin",
                is_active=True,
                is_super_admin=True,
                password_hash=hash_password(password)
            )
            db.add(u)
            print("  Seeded new user 'Hema' with password 'Hema@7877' successfully.")
        db.commit()
        
        # 14. Seed default settings and configurations
        print("Seeding settings...")
        db.add(SystemSetting(
            dark_theme_enabled=True,
            light_theme_enabled=True,
            accent_color="Teal",
            language="en",
            timezone="Asia/Kolkata",
            date_format="YYYY-MM-DD",
            company_name="NHAI Toll Security Intelligence",
            footer_text="National Highways Authority of India"
        ))
        
        db.add(NotificationSetting(
            email_alerts_enabled=True,
            sms_alerts_enabled=False,
            whatsapp_alerts_enabled=False,
            push_notification_enabled=True,
            desktop_notification_enabled=True,
            sound_alerts_enabled=True,
            emergency_alerts_enabled=True
        ))
        
        db.add(TollSetting(
            penalty_rules=json.dumps({"cloning_penalty": 5000, "blacklist_penalty": 10000}),
            blacklist_rules=json.dumps({"auto_blacklist_on_alert": True}),
            emergency_vehicle_rules=json.dumps({"bypass_allowed": True}),
            vip_vehicle_rules=json.dumps({"exempt_allowed": True})
        ))
        
        # 15. Seed default Fraud Rules
        print("Seeding fraud rules...")
        rules_to_seed = [
            ("cloning", "FASTag Cloning Detection", "Triggered when the same FASTag is read at two distant plazas within an impossible timeframe.", "FASTag Cloning", "Critical", 90, 45.0, 0.95),
            ("spoofing", "Plate Spoofing / Duplicate Plates", "Triggered when easyOCR extracts a plate that doesn't match the model class or physical make/model.", "Plate Spoofing", "High", 80, 30.0, 0.85),
            ("tailgating", "Tailgating / Piggybacking Detection", "Detections of vehicle trailing too closely to bypass barriers without transaction logging.", "Tailgating", "Medium", 60, 15.0, 0.75),
            ("blacklist", "Watchlist / Blacklisted Match", "Identifies vehicles on national search watchlist or local blacklists.", "Watchlist Match", "Critical", 95, 50.0, 0.99),
            ("balance", "Low Balance Bypass Alert", "Flags vehicles that repeatedly bypass toll checkpoints with negative accounts.", "Low Balance", "Low", 40, 10.0, 0.70)
        ]
        
        for key, name, desc, cat, sev, pri, delta, conf in rules_to_seed:
            db.add(FraudRule(
                rule_key=key,
                name=name,
                description=desc,
                category=cat,
                severity=sev,
                priority=pri,
                score_delta=delta,
                rule_confidence=conf,
                enabled=True
            ))
            
        # 16. Post-processing: update plaza aggregated metrics
        print("Updating plaza aggregates...")
        for plaza_name, plaza in plazas_map.items():
            tx_count_plaza = db.query(Transaction).filter(Transaction.plaza == plaza_name).count()
            rev_result = db.execute(
                text("SELECT COALESCE(SUM(amount), 0) FROM transactions WHERE plaza = :plaza AND status IN ('Success', 'Paid')"),
                {"plaza": plaza_name}
            ).scalar() or 0.0
            fraud_count_plaza = db.query(Alert).filter(Alert.plaza == plaza_name).count()
            active_alert_count = db.query(Alert).filter(Alert.plaza == plaza_name, Alert.status == "New").count()
            plaza.total_vehicles = tx_count_plaza
            plaza.total_revenue = float(rev_result)
            plaza.total_fraud_cases = fraud_count_plaza
            plaza.active_alerts = active_alert_count
            
        db.commit()
        print("  Plaza aggregates updated successfully.")
        
        print("\nSUCCESS! Seeding completed successfully.")
        
    except Exception as e:
        db.rollback()
        print(f"\nERROR during seed process: {e}")
        raise e
    finally:
        db.close()

if __name__ == "__main__":
    main()
