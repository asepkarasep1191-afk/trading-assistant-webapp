from __future__ import annotations

import hmac
import logging
import os
from typing import Any

from fastapi import APIRouter, Header, HTTPException, Query

from app.core.supabase import get_supabase_client
from app.services.twelve_data import ProviderError, fetch_closed_candles

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/v1/market-data", tags=["market-data"])

CANDLE_COLUMNS = "candle_time,open,high,low,close,source,data_status"


def _get_instrument(client: Any, symbol: str) -> dict[str, Any]:
    result = (
        client.table("instruments")
        .select("id,symbol,name,is_active")
        .eq("symbol", symbol.upper())
        .eq("is_active", True)
        .limit(1)
        .execute()
    )
    records = result.data or []
    if not records:
        raise HTTPException(status_code=404, detail="Active instrument not found.")
    return records[0]


@router.get("")
def get_market_data(
    symbol: str = Query(..., min_length=3, max_length=12),
    timeframe: str = Query("M5", pattern="^(M5|M15|H1|H4)$"),
    limit: int = Query(200, ge=1, le=500),
) -> dict[str, Any]:
    """Return stored candles in chronological order for one active instrument."""
    try:
        client = get_supabase_client()
        instrument = _get_instrument(client, symbol)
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
    expected_token = os.getenv("MARKET_DATA_SYNC_TOKEN", "")
    provider_key = os.getenv("TWELVEDATA_API_KEY", "")
    if not expected_token or not x_market_data_sync_token or not hmac.compare_digest(
        expected_token, x_market_data_sync_token
    ):
        raise HTTPException(status_code=401, detail="Invalid sync credentials.")
    if not provider_key:
        raise HTTPException(status_code=503, detail="Market data provider is not configured.")

    try:
        candles = fetch_closed_candles(
            api_key=provider_key,
            symbol=symbol,
            timeframe=timeframe,
            outputsize=outputsize,
        )
        client = get_supabase_client()
        instrument = _get_instrument(client, symbol)

        if not candles:
            return {
                "symbol": instrument["symbol"],
                "timeframe": timeframe,
                "fetched": 0,
                "inserted": 0,
                "status": "no_closed_candles",
                "latest_candle_time": None,
            }

        timestamps = [item["candle_time"] for item in candles]
        existing_result = (
            client.table("market_data")
            .select("candle_time")
            .eq("instrument_id", instrument["id"])
            .eq("timeframe", timeframe)
            .gte("candle_time", min(timestamps))
            .lte("candle_time", max(timestamps))
            .execute()
        )
        existing = {str(row["candle_time"]).replace("+00:00", "Z") for row in (existing_result.data or [])}

        new_rows = [
            {
                "instrument_id": instrument["id"],
                "timeframe": timeframe,
                **candle,
                "source": "twelvedata",
                "data_status": "validated",
            }
            for candle in candles
            if candle["candle_time"] not in existing
        ]

        if new_rows:
            # Chunk inserts to stay within ordinary REST payload limits.
            for offset in range(0, len(new_rows), 100):
                client.table("market_data").insert(new_rows[offset : offset + 100]).execute()

        return {
            "symbol": instrument["symbol"],
            "timeframe": timeframe,
            "fetched": len(candles),
            "inserted": len(new_rows),
            "skipped_existing": len(candles) - len(new_rows),
            "status": "synced" if new_rows else "up_to_date",
            "latest_candle_time": candles[-1]["candle_time"] if candles else None,
        }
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
