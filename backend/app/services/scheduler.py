"""Optional background scheduler that refreshes stored candles periodically.

It starts only when TWELVEDATA_API_KEY is set and
MARKET_DATA_SYNC_INTERVAL_MINUTES is greater than zero.
"""
from __future__ import annotations

import asyncio
import logging
import os

from app.core.supabase import get_supabase_client
from app.services.market_data_sync import sync_all_active

logger = logging.getLogger(__name__)


def sync_interval_minutes() -> int:
    raw = os.getenv("MARKET_DATA_SYNC_INTERVAL_MINUTES", "15")
    try:
        value = int(raw)
    except ValueError:
        logger.warning("Invalid MARKET_DATA_SYNC_INTERVAL_MINUTES=%r; using 15.", raw)
        value = 15
    return max(0, value)


async def market_data_sync_loop() -> None:
    interval = sync_interval_minutes()
    if interval <= 0:
        logger.info("Automatic market data sync is disabled.")
        return
    provider_key = os.getenv("TWELVEDATA_API_KEY", "")
    if not provider_key:
        logger.info("Automatic market data sync is off: TWELVEDATA_API_KEY is not set.")
        return

    logger.info("Automatic market data sync runs every %s minute(s).", interval)
    while True:
        try:
            client = get_supabase_client()
            results = await asyncio.to_thread(
                sync_all_active,
                client,
                provider_key=provider_key,
                outputsize=200,
            )
            inserted = sum(int(item.get("inserted") or 0) for item in results)
            errors = sum(1 for item in results if item.get("status") == "error")
            logger.info(
                "Market data auto-sync done: %s combinations, %s new candles, %s errors.",
                len(results),
                inserted,
                errors,
            )
        except asyncio.CancelledError:
            raise
        except Exception:  # noqa: BLE001 - keep the loop alive
            logger.exception("Market data auto-sync failed")
        await asyncio.sleep(interval * 60)
