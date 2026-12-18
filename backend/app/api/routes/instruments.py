import logging
from typing import Any

from fastapi import APIRouter, HTTPException

from app.core.supabase import get_supabase_client

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/v1/instruments", tags=["instruments"])

# Explicit allowlist: never expose arbitrary database columns or service-role data.
INSTRUMENT_COLUMNS = (
    "id,symbol,name,asset_class,quote_currency,contract_size,is_active"
)


@router.get("")
def list_instruments() -> dict[str, Any]:
    """Return active instruments using an explicit, read-only column allowlist."""
    try:
        client = get_supabase_client()
        result = (
            client.table("instruments")
            .select(INSTRUMENT_COLUMNS)
            .eq("is_active", True)
            .order("symbol")
            .execute()
        )
        records = result.data or []
        return {"items": records, "count": len(records)}
    except Exception:
        logger.exception("Failed to load instruments from Supabase")
        raise HTTPException(
            status_code=503,
            detail="Instrument data is temporarily unavailable.",
        ) from None
