
import logging

from fastapi import APIRouter, HTTPException

from app.core.supabase import get_supabase_client

logger = logging.getLogger(__name__)

router = APIRouter()


@router.get("/health")
def health_check():
    return {
        "status": "healthy",
        "service": "trading-assistant-backend",
        "version": "0.1.0",
    }


@router.get("/health/database")
def database_health_check():
    """
    Test Railway backend connectivity to Supabase.

    This endpoint performs a read-only query against
    the existing instruments table.
    """
    try:
        supabase = get_supabase_client()

        result = (
            supabase
            .table("instruments")
            .select("*")
            .limit(1)
            .execute()
        )

        records = result.data or []

        return {
            "status": "healthy",
            "service": "trading-assistant-backend",
            "database": "connected",
            "checked_table": "instruments",
            "sample_records": len(records),
        }

    except Exception:
        logger.exception("Supabase database health check failed")

        raise HTTPException(
            status_code=503,
            detail="Supabase database connection failed",
        )
