from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from ..db.database import get_db
from ..services.seo_service import get_seo_metrics_by_type

router = APIRouter(prefix="/api/seo", tags=["SEO Analytics"])

@router.get("/metrics")
def get_seo_metrics(db: Session = Depends(get_db)):
    """
    Returns all SEO Console metrics grouped by chart categories
    """
    return {
        "impressions_by_quarter": get_seo_metrics_by_type(db, "impressions_by_quarter"),
        "ctr_by_rank": get_seo_metrics_by_type(db, "ctr_by_rank"),
        "monthly_trend": get_seo_metrics_by_type(db, "monthly_trend"),
        "ctr_by_position": get_seo_metrics_by_type(db, "ctr_by_position"),
    }
