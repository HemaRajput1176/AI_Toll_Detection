from sqlalchemy.orm import Session
from sqlalchemy import text
from ..db.enterprise_models import SeoConsoleMetric
import random

def seed_seo_metrics(db: Session) -> None:
    # Check if data already exists to make it idempotent
    exists = db.query(SeoConsoleMetric).first()
    if exists:
        return

    print("[SEO Seed] Seeding Google Search Console metrics database...")
    
    # 1. Impressions by Quarter
    quarters = [
        {"key": "Q1", "value1": 22.0},
        {"key": "Q2", "value1": 17.9},
        {"key": "Q3", "value1": 28.1},
        {"key": "Q4", "value1": 32.0}
    ]
    for q in quarters:
        db.add(SeoConsoleMetric(metric_type="impressions_by_quarter", key=q["key"], value1=q["value1"]))

    # 2. Click Through Rate by Search Rank
    ranks = [
        {"key": "1) First Place", "value1": 43.34},
        {"key": "2) Top Three", "value1": 19.08},
        {"key": "3) Top Ten", "value1": 5.16}
    ]
    for r in ranks:
        db.add(SeoConsoleMetric(metric_type="ctr_by_rank", key=r["key"], value1=r["value1"]))

    # 3. Monthly Trend (Impressions and Clicks)
    months = [
        ("Jan", 28000, 120000),
        ("Feb", 18000, 100000),
        ("Mar", 19000, 110000),
        ("Apr", 17000, 95000),
        ("May", 18000, 105000),
        ("Jun", 19000, 102000),
        ("Jul", 15000, 90000),
        ("Aug", 14000, 85000),
        ("Sep", 11000, 75000),
        ("Oct", 10000, 70000),
        ("Nov", 8000, 60000),
        ("Dec", 6000, 55000)
    ]
    for month, clicks, impressions in months:
        db.add(SeoConsoleMetric(
            metric_type="monthly_trend",
            key=month,
            value1=float(clicks),
            value2=float(impressions)
        ))

    # 4. Click Through Rate by Search Result Position (Scatter Plot data)
    # Generate stable points matching exponential decay
    random.seed(42)  # Stable random points
    for pos in range(1, 51):
        # Base CTR decays exponentially: e.g. 75% at pos 1, decaying down to ~1%
        base_ctr = 75.0 / (pos ** 1.15)
        # Add a couple of points per position for scatter spread
        points_count = 2 if pos < 15 else 1
        for _ in range(points_count):
            noise = random.uniform(-1.5, 1.5)
            ctr = max(0.1, round(base_ctr + noise, 2))
            db.add(SeoConsoleMetric(
                metric_type="ctr_by_position",
                key=str(pos),
                value1=float(pos),
                value2=float(ctr)
            ))

    db.commit()
    print("[SEO Seed] Seeding completed successfully.")

def get_seo_metrics_by_type(db: Session, metric_type: str):
    rows = db.query(SeoConsoleMetric).filter(SeoConsoleMetric.metric_type == metric_type).all()
    return [{"key": r.key, "value1": r.value1, "value2": r.value2} for r in rows]
