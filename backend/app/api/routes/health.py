
from fastapi import APIRouter

router = APIRouter(tags=["System"])


@router.get("/health")
def health_check():
    return {
        "status": "healthy",
        "service": "trading-assistant-backend",
        "version": "0.1.0",
    }
