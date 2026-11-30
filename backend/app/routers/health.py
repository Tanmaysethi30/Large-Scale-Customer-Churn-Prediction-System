from fastapi import APIRouter, Depends
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.db import get_db
from app.models.schemas import HealthResponse

router = APIRouter(tags=["Health"])


@router.get("/health", response_model=HealthResponse)
async def health_check(db: AsyncIOMotorDatabase = Depends(get_db)) -> HealthResponse:
    collections = {}
    mongo_status = "connected"
    status_flag = "ok"
    try:
        await db.command("ping")
        for col in ("customers", "predictions", "model_metrics", "feature_importance", "users", "audit_logs"):
            collections[col] = await db[col].count_documents({})
    except Exception:
        mongo_status = "disconnected"
        status_flag = "degraded"

    return HealthResponse(
        status=status_flag,
        mongodb=mongo_status,
        version="1.0.0",
        collections=collections,
    )
