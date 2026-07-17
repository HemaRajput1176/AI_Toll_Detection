"""
import_postgres_data.py — Performs missing schema migrations on plazas table
and loads all generated datasets from CSV files into PostgreSQL.
"""
import sys
import psycopg2
from pathlib import Path

DB_URL = "postgresql://postgres:postgres@localhost:5432/toll_db"
CSV_DIR = Path("dataset_generator/output")

def main():
    print(f"Connecting to database: {DB_URL}")
    try:
        conn = psycopg2.connect(DB_URL)
        cur = conn.cursor()
    except Exception as e:
        print(f"Error connecting to database: {e}")
        sys.exit(1)

    # 1. Alter plazas table to add all missing columns from current models.py schema
    print("Performing migrations on 'plazas' table...")
    columns_to_add = [
        ("status", "VARCHAR(20) NOT NULL DEFAULT 'Online'"),
        ("manager", "VARCHAR(120)"),
        ("contact_name", "VARCHAR(120)"),
        ("contact_phone", "VARCHAR(32)"),
        ("contact_email", "VARCHAR(128)"),
        ("total_vehicles", "INTEGER DEFAULT 0"),
        ("total_revenue", "DOUBLE PRECISION DEFAULT 0"),
        ("total_fraud_cases", "INTEGER DEFAULT 0"),
        ("active_alerts", "INTEGER DEFAULT 0"),
        ("plaza_uid", "VARCHAR(64) UNIQUE"),
        ("city", "VARCHAR(100)"),
        ("highway_name", "VARCHAR(120)"),
        ("created_at", "TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW()"),
        ("updated_at", "TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW()"),
    ]

    for col, col_def in columns_to_add:
        try:
            cur.execute(f"ALTER TABLE plazas ADD COLUMN IF NOT EXISTS {col} {col_def}")
            conn.commit()
            print(f"  Added/verified column: {col}")
        except Exception as e:
            conn.rollback()
            print(f"  Column {col} already exists or failed: {e}")

    # 2. Clear old data (Truncate table)
    # We must truncate with CASCADE to clear foreign keys cleanly.
    tables_to_load = [
        ("vehicles", "vehicles.csv"),
        ("plazas", "plazas.csv"),
        ("transactions", "transactions.csv"),
        ("alerts", "alerts.csv"),
        ("cases", "cases.csv"),
        ("evidence", "evidence.csv"),
        ("notifications_feed", "notifications.csv"),
        ("search_history", "search_history.csv"),
    ]

    print("Truncating old tables to prevent duplicates...")
    for table_name, _ in tables_to_load:
        try:
            cur.execute(f"TRUNCATE TABLE {table_name} RESTART IDENTITY CASCADE;")
            conn.commit()
            print(f"  Truncated table: {table_name}")
        except Exception as e:
            conn.rollback()
            print(f"  Failed to truncate {table_name}: {e}")

    # 3. Load CSV files using copy_expert
    print("Loading CSV files into PostgreSQL...")
    for table_name, csv_filename in tables_to_load:
        csv_path = CSV_DIR / csv_filename
        if not csv_path.exists():
            print(f"  ERROR: CSV file {csv_path} does not exist. Skipping.")
            continue

        print(f"  Loading {csv_filename} into {table_name}...")
        try:
            if table_name == "plazas":
                # Deduplicate plaza records based on name to avoid unique constraints violations
                import io
                import csv
                seen_names = set()
                deduped_rows = []
                with open(csv_path, 'r', encoding='utf-8') as f:
                    reader = csv.reader(f)
                    header = next(reader)
                    for row in reader:
                        # header: ['id', 'name', 'state', 'latitude', 'longitude', 'total_lanes', 'active_lanes', 'risk_score']
                        name = row[1]
                        if name not in seen_names:
                            seen_names.add(name)
                            deduped_rows.append(row)
                
                # Write to string buffer
                output_buf = io.StringIO()
                writer = csv.writer(output_buf)
                writer.writerow(header)
                writer.writerows(deduped_rows)
                output_buf.seek(0)
                
                columns_str = ", ".join(header)
                copy_sql = f"COPY {table_name} ({columns_str}) FROM STDIN WITH (FORMAT CSV, HEADER true, DELIMITER ',');"
                cur.copy_expert(copy_sql, output_buf)
                conn.commit()
                print(f"    Successfully loaded {csv_filename} (deduplicated: {len(deduped_rows)} unique plazas)!")
            else:
                with open(csv_path, 'r', encoding='utf-8') as f:
                    # Read header to specify the column list in COPY
                    header = f.readline().strip().split(',')
                    # If loading into notifications_feed, but CSV header doesn't match perfectly, mapping column list
                    columns_str = ", ".join(header)
                    
                    # Reset file pointer to beginning for COPY
                    f.seek(0)
                    
                    copy_sql = f"COPY {table_name} ({columns_str}) FROM STDIN WITH (FORMAT CSV, HEADER true, DELIMITER ',');"
                    cur.copy_expert(copy_sql, f)
                    conn.commit()
                    print(f"    Successfully loaded {csv_filename}!")
        except Exception as e:
            conn.rollback()
            print(f"    Failed to load {csv_filename} into {table_name}: {e}")

    # 4. Update Plaza aggregated metrics so dashboard has good numbers
    print("Post-processing: Aggregating plaza metrics...")
    try:
        # Compute total vehicles, revenue and active alerts per plaza from transactions
        cur.execute("""
            UPDATE plazas p
            SET 
                total_vehicles = sub.cnt,
                total_revenue = sub.rev
            FROM (
                SELECT plaza, COUNT(*) as cnt, COALESCE(SUM(amount), 0) as rev
                FROM transactions
                GROUP BY plaza
            ) sub
            WHERE p.name = sub.plaza;
        """)
        
        cur.execute("""
            UPDATE plazas p
            SET 
                total_fraud_cases = sub.cnt
            FROM (
                SELECT plaza, COUNT(*) as cnt
                FROM cases
                GROUP BY plaza
            ) sub
            WHERE p.name = sub.plaza;
        """)
        
        cur.execute("""
            UPDATE plazas p
            SET 
                active_alerts = sub.cnt
            FROM (
                SELECT plaza, COUNT(*) as cnt
                FROM alerts
                WHERE status = 'New'
                GROUP BY plaza
            ) sub
            WHERE p.name = sub.plaza;
        """)
        
        conn.commit()
        print("  Successfully updated plaza aggregates!")
    except Exception as e:
        conn.rollback()
        print(f"  Failed to update plaza aggregates: {e}")

    # 5. Check row counts
    print("Verification of loaded row counts:")
    for table_name, _ in tables_to_load:
        try:
            cur.execute(f"SELECT COUNT(*) FROM {table_name}")
            print(f"  {table_name}: {cur.fetchone()[0]} rows")
        except Exception as e:
            conn.rollback()
            print(f"  Failed to count {table_name}: {e}")

    conn.close()
    print("DONE! Database is fully populated with synthetic data!")

if __name__ == "__main__":
    main()
