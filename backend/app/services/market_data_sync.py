"""Shared market-data sync logic for API routes and the background scheduler."""
from __future__ import annotations

import logging
from typing import Any

from app.services.twelve_data import fetch_closed_candles

logger = logging.getLogger(__name__)

TIMEFRAMES = ("M5", "M15", "H1", "H4")


def get_active_instrument(client: Any, symbol: str) -> dict[str, Any] | None:
    result = (
        client.table("instruments")
        .select("id,symbol,name,is_active")
        .eq("symbol", symbol.upper())
        .eq("is_active", True)
        .limit(1)
        .execute()
    )
    records = result.data or []
    return records[0] if records else None


def sync_symbol_timeframe(
    client: Any,
    *,
    provider_key: str,
    symbol: str,
    timeframe: str,
    outputsize: int = 200,
) -> dict[str, Any]:
    """Fetch closed candles for one instrument/timeframe and store only new rows."""
    instrument = get_active_instrument(client, symbol)
    if instrument is None:
        raise LookupError("Active instrument not found.")

    candles = fetch_closed_candles(
        api_key=provider_key,
        symbol=symbol,
        timeframe=timeframe,
        outputsize=outputsize,
    )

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
    existing = {
        str(row["candle_time"]).replace("+00:00", "Z")
        for row in (existing_result.data or [])
    }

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
        "latest_candle_time": candles[-1]["candle_time"],
    }


def sync_all_active(
    client: Any,
    *,
    provider_key: str,
    outputsize: int = 200,
) -> list[dict[str, Any]]:
    """Sync every active instrument across all supported timeframes.

    One failed combination never stops the rest of the run.
    """
    result = (
        client.table("instruments")
        .select("symbol")
        .eq("is_active", True)
        .order("symbol")
        .execute()
    )
    summary: list[dict[str, Any]] = []
    for row in result.data or []:
        symbol = str(row.get("symbol") or "").upper().strip()
        if not symbol:
            continue
        for timeframe in TIMEFRAMES:
            try:
                summary.append(
                    sync_symbol_timeframe(
                        client,
                        provider_key=provider_key,
                        symbol=symbol,
                        timeframe=timeframe,
                        outputsize=outputsize,
                    )
                )
            except Exception as exc:  # noqa: BLE001 - keep the batch running
                logger.warning("Market data sync failed for %s %s: %s", symbol, timeframe, exc)
                summary.append(
                    {
                        "symbol": symbol,
                        "timeframe": timeframe,
                        "status": "error",
                        "detail": str(exc)[:180],
                    }
                )
    return summary
