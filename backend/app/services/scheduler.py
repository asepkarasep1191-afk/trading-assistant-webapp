
"""Throttled XAUUSD market-data scheduler.

- XAUUSD only.
- M5, M15, H1 and H4 have independent schedules.
- Fetches closed candles through the existing sync service.
- Uses request spacing and cooldown after rate-limit responses.
- MARKET_DATA_SYNC_INTERVAL_MINUTES=0 keeps the scheduler disabled.
"""

from __future__ import annotations

import asyncio
import logging
import os
import time
from datetime import datetime, timezone

from app.core.supabase import get_supabase_client
from app.services.market_data_sync import sync_symbol_timeframe

logger = logging.getLogger(__name__)

SYMBOL = "XAUUSD"
OUTPUTSIZE = 200

# Minimum time between successful updates for each timeframe.
TIMEFRAME_INTERVALS = {
    "M5": 5 * 60,
    "M15": 15 * 60,
    "H1": 60 * 60,
    "H4": 4 * 60 * 60,
}


def sync_interval_minutes() -> int:
    """Return scheduler polling interval. Zero means disabled."""
    raw = os.getenv("MARKET_DATA_SYNC_INTERVAL_MINUTES", "0")

    try:
        value = int(raw)
    except ValueError:
        logger.warning(
            "Invalid MARKET_DATA_SYNC_INTERVAL_MINUTES; scheduler remains disabled."
        )
        return 0

    return 0 if value <= 0 else max(1, value)


def request_delay_seconds() -> int:
    """Minimum spacing between provider requests."""
    raw = os.getenv("MARKET_DATA_SYNC_REQUEST_DELAY_SECONDS", "15")

    try:
        value = int(raw)
    except ValueError:
        value = 15

    return max(10, min(value, 60))


def is_weekend_utc() -> bool:
    """Basic weekend guard. Detailed broker holidays are not yet implemented."""
    return datetime.now(timezone.utc).weekday() >= 5


def looks_like_rate_limit(message: object) -> bool:
    """Detect rate-limit errors without writing provider details to logs."""
    value = str(message).lower()

    return (
        "429" in value
        or "rate limit" in value
        or "too many request" in value
    )


async def market_data_sync_loop() -> None:
    poll_minutes = sync_interval_minutes()

    if poll_minutes <= 0:
        logger.info("Automatic market data sync is disabled.")
        return

    provider_key = os.getenv("TWELVEDATA_API_KEY", "").strip()

    if not provider_key:
        logger.warning(
            "Automatic market data sync is disabled: "
            "TWELVEDATA_API_KEY is not configured."
        )
        return

    poll_seconds = poll_minutes * 60
    request_delay = request_delay_seconds()

    # Each timeframe tracks its own next execution time.
    next_run: dict[str, float] = {}

    # One initial pass synchronizes all four XAUUSD timeframes.
    first_run = True

    cooldown_until = 0.0
    rate_limit_backoff = 60

    logger.info(
        "Automatic XAUUSD sync enabled. "
        "Timeframes=M5,M15,H1,H4; poll=%s minute(s); "
        "request_delay=%s seconds.",
        poll_minutes,
        request_delay,
    )

    while True:
        try:
            # Avoid routine provider requests during the UTC weekend.
            # The next request uses outputsize=200 to catch up recent candles.
            if is_weekend_utc():
                await asyncio.sleep(300)
                continue

            now = time.monotonic()

            if now < cooldown_until:
                await asyncio.sleep(
                    min(poll_seconds, max(1, cooldown_until - now))
                )
                continue

            if first_run:
                due_timeframes = list(TIMEFRAME_INTERVALS.keys())
                first_run = False
            else:
                due_timeframes = [
                    timeframe
                    for timeframe, interval_seconds
                    in TIMEFRAME_INTERVALS.items()
                    if now >= next_run.get(timeframe, 0.0)
                ]

            if not due_timeframes:
                await asyncio.sleep(poll_seconds)
                continue

            client = get_supabase_client()

            for index, timeframe in enumerate(due_timeframes):
                if time.monotonic() < cooldown_until:
                    break

                try:
                    result = await asyncio.to_thread(
                        sync_symbol_timeframe,
                        client,
                        symbol=SYMBOL,
                        timeframe=timeframe,
                        provider_key=provider_key,
                        outputsize=OUTPUTSIZE,
                    )

                    status = str(result.get("status") or "unknown")

                    if status.lower() == "error":
                        error_hint = (
                            result.get("error")
                            or result.get("detail")
                            or result.get("message")
                            or ""
                        )

                        if looks_like_rate_limit(error_hint):
                            wait_seconds = rate_limit_backoff
                            cooldown_until = time.monotonic() + wait_seconds
                            rate_limit_backoff = min(
                                rate_limit_backoff * 2,
                                900,
                            )

                            logger.warning(
                                "Provider rate limit detected for XAUUSD %s. "
                                "Cooling down for %s seconds.",
                                timeframe,
                                wait_seconds,
                            )
                            break

                        next_run[timeframe] = time.monotonic() + 60

                        logger.warning(
                            "XAUUSD %s sync returned error status.",
                            timeframe,
                        )

                    else:
                        fetched = int(result.get("fetched") or 0)
                        inserted = int(result.get("inserted") or 0)
                        skipped = int(
                            result.get("skipped_existing") or 0
                        )

                        next_run[timeframe] = (
                            time.monotonic()
                            + TIMEFRAME_INTERVALS[timeframe]
                        )

                        rate_limit_backoff = 60

                        logger.info(
                            "XAUUSD %s sync completed: "
                            "status=%s fetched=%s inserted=%s skipped=%s.",
                            timeframe,
                            status,
                            fetched,
                            inserted,
                            skipped,
                        )

                except asyncio.CancelledError:
                    raise

                except Exception as exc:
                    message = str(exc)

                    if looks_like_rate_limit(message):
                        wait_seconds = rate_limit_backoff
                        cooldown_until = time.monotonic() + wait_seconds
                        rate_limit_backoff = min(
                            rate_limit_backoff * 2,
                            900,
                        )

                        logger.warning(
                            "Provider rate limit detected for XAUUSD %s. "
                            "Cooling down for %s seconds.",
                            timeframe,
                            wait_seconds,
                        )
                        break

                    next_run[timeframe] = time.monotonic() + 60

                    # Never print raw exception messages: they may contain
                    # provider URLs or sensitive request details.
                    logger.error(
                        "XAUUSD %s sync failed (%s).",
                        timeframe,
                        type(exc).__name__,
                    )

                if index < len(due_timeframes) - 1:
                    await asyncio.sleep(request_delay)

        except asyncio.CancelledError:
            logger.info("Automatic market data sync is stopping.")
            raise

        except Exception as exc:
            logger.error(
                "Market data scheduler cycle failed (%s).",
                type(exc).__name__,
            )

        await asyncio.sleep(poll_seconds)
