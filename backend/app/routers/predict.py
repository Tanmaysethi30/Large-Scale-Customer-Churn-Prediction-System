from datetime import datetime, timezone
from fastapi import APIRouter, Depends, Request
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.db import get_db
from app.models.schemas import PredictRequest, PredictResponse, UserProfile
from app.security import require_roles
from app.services.audit import write_audit_log
from app.services.predictor import score_features

router = APIRouter(tags=["Prediction"])


@router.post("/predict", response_model=PredictResponse)
async def predict_churn(
    request: Request,
    payload: PredictRequest,
    current_user: UserProfile = Depends(require_roles(["admin", "analyst"])),
    db: AsyncIOMotorDatabase = Depends(get_db),
) -> PredictResponse:
    prob, risk_level, top_factors, model_version = score_features(payload)
    now = datetime.now(timezone.utc)

    record = {
        "customer_id": payload.customer_id or "SIMULATED",
        "features": payload.model_dump(),
        "churn_probability": prob,
        "risk_level": risk_level,
        "model_version": model_version,
        "top_factors": [f.model_dump() for f in top_factors],
        "predicted_at": now,
        "requested_by": current_user.email,
    }
    await db.predictions.insert_one(record)
    await write_audit_log(
        db,
        action="predict.score",
        user_email=current_user.email,
        role=current_user.role,
        ip_address=request.client.host if request.client else None,
        resource=payload.customer_id or "SIMULATED",
        metadata={"risk_level": risk_level, "probability": prob},
    )

    return PredictResponse(
        customer_id=payload.customer_id,
        churn_probability=prob,
        risk_level=risk_level,
        model_version=model_version,
        top_factors=top_factors,
        predicted_at=now,
    )
