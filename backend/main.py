
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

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


@app.get("/")
def root():
    return {
        "app": "Trading Assistant",
        "status": "running",
        "environment": "development",
    }


@app.get("/health")
def health_check():
    return {
        "status": "healthy",
        "service": "trading-assistant-backend",
    }
