"""Twelve Data adapter for normalized OHLC candle retrieval.

The provider API key is read only from the backend environment and is never
returned to clients or written to logs.
"""
from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

import httpx

BASE_URL = "https://api.twelvedata.com/time_series"

SYMBOL_MAP = {
    "XAUUSD": "XAU/USD",
    "EURUSD": "EUR/USD",
    "GBPUSD": "GBP/USD",
    "USDJPY": "USD/JPY",
    "BTCUSD": "BTC/USD",
}

INTERVAL_MAP = {
    "M5": ("5min", 300),
    "M15": ("15min", 900),
    "H1": ("1h", 3600),
    "H4": ("4h", 14400),
}


class ProviderError(RuntimeError):
    """Raised when the provider response is unavailable or invalid."""


def _parse_utc(value: str) -> datetime:
    parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
    if parsed.tzinfo is None:
        parsed = parsed.replace(tzinfo=timezone.utc)
    return parsed.astimezone(timezone.utc)


def fetch_closed_candles(
    *, api_key: str, symbol: str, timeframe: str, outputsize: int = 200
) -> list[dict[str, Any]]:
    """Fetch and normalize closed OHLC candles from Twelve Data."""
    symbol_key = symbol.upper().strip()
    timeframe_key = timeframe.upper().strip()
    provider_symbol = SYMBOL_MAP.get(symbol_key)
    interval = INTERVAL_MAP.get(timeframe_key)

    if not provider_symbol:
        raise ValueError("Unsupported instrument symbol.")
    if not interval:
        raise ValueError("Unsupported timeframe.")
    if not 1 <= outputsize <= 500:
        raise ValueError("outputsize must be between 1 and 500.")

    provider_interval, seconds = interval
    params = {
        "symbol": provider_symbol,
        "interval": provider_interval,
        "outputsize": outputsize,
        "timezone": "UTC",
        "apikey": api_key,
    }

    try:
        with httpx.Client(timeout=20.0) as client:
            response = client.get(BASE_URL, params=params)
    except httpx.RequestError as exc:
        # Do not include exception text: request URLs may contain the API key.
        raise ProviderError("Twelve Data request could not be completed.") from None

    if response.status_code != 200:
        raise ProviderError(f"Twelve Data returned HTTP {response.status_code}.")

    try:
        payload = response.json()
    except ValueError:
        raise ProviderError("Twelve Data returned an unreadable response.") from None

    if not isinstance(payload, dict) or payload.get("status") == "error":
        # Do not forward provider payloads; they may include request details.
        message = payload.get("message", "Provider rejected the request.") if isinstance(payload, dict) else "Invalid provider response."
        safe_message = str(message)[:180]
        raise ProviderError(f"Twelve Data: {safe_message}")

    values = payload.get("values")
    if not isinstance(values, list):
        raise ProviderError("Twelve Data response did not contain candle values.")

    now = datetime.now(timezone.utc)
    candles: list[dict[str, Any]] = []
    seen: set[str] = set()

    for item in values:
        if not isinstance(item, dict):
            continue
        try:
            candle_time = _parse_utc(str(item["datetime"]))
            open_price = float(item["open"])
            high_price = float(item["high"])
            low_price = float(item["low"])
            close_price = float(item["close"])
        except (KeyError, TypeError, ValueError, OverflowError):
            continue

        # Never store the still-forming candle as a closed historical candle.
        if (candle_time.timestamp() + seconds) > now.timestamp():
            continue

        prices = (open_price, high_price, low_price, close_price)
        if any(price <= 0 for price in prices):
            continue
        if high_price < max(open_price, close_price, low_price):
            continue
        if low_price > min(open_price, close_price, high_price):
            continue

        timestamp = candle_time.isoformat().replace("+00:00", "Z")
        if timestamp in seen:
            continue
        seen.add(timestamp)
        candles.append(
            {
                "candle_time": timestamp,
                "open": open_price,
                "high": high_price,
                "low": low_price,
                "close": close_price,
            }
        )

    candles.sort(key=lambda candle: candle["candle_time"])
    return candles
