from __future__ import annotations

import hmac
import logging
import os
from typing import Any

from fastapi import APIRouter, Header, HTTPException, Query

from app.core.supabase import get_supabase_client
from app.services.market_data_sync import (
    get_active_instrument,
    sync_all_active,
    sync_symbol_timeframe,
)
from app.services.twelve_data import ProviderError

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/v1/market-data", tags=["market-data"])

CANDLE_COLUMNS = "candle_time,open,high,low,close,source,data_status"


def _require_sync_credentials(token: str | None) -> str:
    expected_token = os.getenv("MARKET_DATA_SYNC_TOKEN", "")
    provider_key = os.getenv("TWELVEDATA_API_KEY", "")
    if not expected_token or not token or not hmac.compare_digest(expected_token, token):
        raise HTTPException(status_code=401, detail="Invalid sync credentials.")
    if not provider_key:
        raise HTTPException(status_code=503, detail="Market data provider is not configured.")
    return provider_key


@router.get("")
def get_market_data(
    symbol: str = Query(..., min_length=3, max_length=12),
    timeframe: str = Query("M5", pattern="^(M5|M15|H1|H4)$"),
    limit: int = Query(200, ge=1, le=500),
) -> dict[str, Any]:
    """Return stored candles in chronological order for one active instrument."""
    try:
        client = get_supabase_client()
        instrument = get_active_instrument(client, symbol)
        if instrument is None:
            raise HTTPException(status_code=404, detail="Active instrument not found.")
        result = (
            client.table("market_data")
            .select(CANDLE_COLUMNS)
            .eq("instrument_id", instrument["id"])
            .eq("timeframe", timeframe)
            .order("candle_time", desc=True)
            .limit(limit)
            .execute()
        )
        rows = list(result.data or [])
        rows.reverse()
        return {
            "symbol": instrument["symbol"],
            "timeframe": timeframe,
            "count": len(rows),
            "status": "ready" if rows else "empty",
            "latest_candle_time": rows[-1]["candle_time"] if rows else None,
            "items": rows,
        }
    except HTTPException:
        raise
    except Exception:
        logger.exception("Failed to read stored market data")
        raise HTTPException(
            status_code=503,
            detail="Market data storage is temporarily unavailable.",
        ) from None


@router.post("/sync")
def sync_market_data(
    symbol: str = Query(..., min_length=3, max_length=12),
    timeframe: str = Query("M5", pattern="^(M5|M15|H1|H4)$"),
    outputsize: int = Query(200, ge=1, le=500),
    x_market_data_sync_token: str | None = Header(default=None),
) -> dict[str, Any]:
    """Fetch closed candles and store only timestamps not already present.

    This operational endpoint is protected by MARKET_DATA_SYNC_TOKEN. The
    Twelve Data key stays exclusively in Railway's backend environment.
    """
    provider_key = _require_sync_credentials(x_market_data_sync_token)

    try:
        client = get_supabase_client()
        return sync_symbol_timeframe(
            client,
            provider_key=provider_key,
            symbol=symbol,
            timeframe=timeframe,
            outputsize=outputsize,
        )
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from None
    except HTTPException:
        raise
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from None
    except ProviderError as exc:
        logger.warning("Market data provider failure for %s %s: %s", symbol, timeframe, exc)
        raise HTTPException(status_code=502, detail=str(exc)) from None
    except Exception:
        logger.exception("Market data sync failed for %s %s", symbol, timeframe)
        raise HTTPException(
            status_code=503,
            detail="Market data sync failed. Check backend logs for details.",
        ) from None


@router.post("/sync-all")
def sync_all_market_data(
    outputsize: int = Query(200, ge=1, le=500),
    x_market_data_sync_token: str | None = Header(default=None),
) -> dict[str, Any]:
    """Sync every active instrument across M5, M15, H1 and H4."""
    provider_key = _require_sync_credentials(x_market_data_sync_token)

    try:
        client = get_supabase_client()
        results = sync_all_active(client, provider_key=provider_key, outputsize=outputsize)
        errors = sum(1 for item in results if item.get("status") == "error")
        return {
            "status": "completed",
            "combinations": len(results),
            "inserted": sum(int(item.get("inserted") or 0) for item in results),
            "errors": errors,
            "results": results,
        }
    except HTTPException:
        raise
    except Exception:
        logger.exception("Full market data sync failed")
        raise HTTPException(
            status_code=503,
            detail="Market data sync failed. Check backend logs for details.",
        ) from None
