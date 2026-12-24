# trading-assistant-webapp

Trading Assistant Webapp - market data dashboard and trading intelligence platform.

## Structure

- `backend/` - FastAPI API (instruments, stored market data, sync, auto-sync scheduler)
- `frontend/` - React + TypeScript dashboard (Vite)
- `database/` - reference SQL schema
- `analysis_engine/`, `tradingview/`, `tests/`, `docs/` - planned modules (not built yet)

## What works now

- Live instrument list from Supabase (BTCUSD, EURUSD, GBPUSD, USDJPY, XAUUSD).
- Candletick chart on the Dashboard from stored candles (`/api/v1/market-data`), timeframe switch M5/M15/H1/H4, EMA 20/50 overlay and hover details.
- Market regime and decision bias from a simple EMA 20/50 multi-timeframe rule. Informational only, not financial advice.
- Market Intelligence page with a multi-timeframe table: trend, close, change, RSI 14, ATR 14.
- Market data sync:
  - `POST /api/v1/market-data/sync?symbol=XAUUSD&timeframe=H1` for one pair.
  - `POST /api/v1/market-data/sync-all` for every active instrument and timeframe.
  - Optional automatic sync in the background when `TWELVEDATA_API_KEY` is set. Interval is `MARKET_DATA_SYNC_INTERVAL_MINUTES` (default 15, `0` disables it).
- Setup Scanner page: scans every active instrument with the same EMA 20/50 alignment rule and shows BUY BIAS / SELL BIAS / WAIT per instrument. Reference levels use the M15 close and ATR 14 (stop = 1.5×ATR, target = 2.5×ATR).
- Setup Monitor page: tracks aligned setups (watching, target reached, invalidated) against the latest stored close.
- Performance page: simple EMA 20/50 crossover backtest on stored candles (trades, win rate, net %, average trade, max drawdown). No fees or slippage.
- Dashboard shows active setups, latest setups, and derived market insights from stored candles. The news feed is not connected; Account and Contact Admin pages are still placeholders.

## Backend - run locally

```bash
cd backend
python -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env             # fill in real values
uvicorn main:app --reload --port 8000
```

Required env vars: `SUPABASE_URL`, `SUPABASE_SECRET_KEY`. Optional: `TWELVEDATA_API_KEY`, `MARKET_DATA_SYNC_TOKEN`, `MARKET_DATA_SYNC_INTERVAL_MINUTES`, `CORS_ALLOW_ORIGINS`, `APP_ENV`. See `backend/.env.example`.

### Sync market data manually

```bash
curl -X POST "https://YOUR-BACKEND/api/v1/market-data/sync-all" \
  -H "x-market-data-sync-token: YOUR_TOKEN"
```

The Twelve Data key stays on the backend. The frontend never sees it and cannot start a sync.

## Frontend - run locally

```bash
cd frontend
npm install
cp .env.example .env.local       # set VITE_API_BASE_URL
npm run dev
```

Build: `npm run build`. Output goes to `frontend/dist/`.

## API endpoints

| Method | Path | Description |
| --- | --- | --- |
| GET | `/` | App info and environment label |
| GET | `/health` | Service health |
| GET | `/health/database` | Supabase connection check |
| GET | `/api/v1/instruments` | Active instruments |
| GET | `/api/v1/market-data?symbol=&timeframe=&limit=` | Stored candles, chronological |
| POST | `/api/v1/market-data/sync?symbol=&timeframe=&outputsize=` | Sync one instrument/timeframe (token required) |
| POST | `/api/v1/market-data/sync-all?outputsize=` | Sync all active instruments and timeframes (token required) |

## Notes

- The default branch is `develop`. `main` only holds README files until it is updated.
- If `/api/v1/market-data` returns `count: 0`, the database has no candles yet. Run a sync or set `TWELVEDATA_API_KEY` on the backend so auto-sync fills the tables.
