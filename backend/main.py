from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes.health import router as health_router
from app.api.routes.instruments import router as instruments_router
from app.api.routes.market_data import router as market_data_router

app = FastAPI(
    title="Trading Assistant API",
    description="Backend API for Trading Assistant Central Analysis Engine",
    version="0.1.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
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
        "environment": "development",
    }
