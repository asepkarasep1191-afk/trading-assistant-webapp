import asyncio
import logging
import os
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes.health import router as health_router
from app.api.routes.instruments import router as instruments_router
from app.api.routes.market_data import router as market_data_router
from app.services.scheduler import market_data_sync_loop


logging.basicConfig(
    level=os.getenv("LOG_LEVEL", "INFO"),
    format="%(asctime)s %(levelname)s %(name)s: %(message)s",
)

# Prevent HTTP request URLs and API credentials
# from appearing in routine INFO logs.
logging.getLogger("httpx").setLevel(logging.WARNING)
logging.getLogger("httpcore").setLevel(logging.WARNING)

logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    sync_task = asyncio.create_task(market_data_sync_loop())
    try:
        yield
    finally:
        sync_task.cancel()
        try:
            await sync_task
        except (asyncio.CancelledError, Exception):
            pass


app = FastAPI(
    title="Trading Assistant API",
    description="Backend API for Trading Assistant Central Analysis Engine",
    version="0.1.0",
    lifespan=lifespan,
)

_default_origins = os.getenv("CORS_ALLOW_ORIGINS", "*")
allowed_origins = [
    origin.strip()
    for origin in _default_origins.split(",")
    if origin.strip()
] or ["*"]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(health_router)
app.include_router(instruments_router)
app.include_router(market_data_router)


@app.get("/")
def root():
    return {
        "app": "Trading Assistant",
        "status": "running",
        "environment": os.getenv("APP_ENV", "development"),
    }
