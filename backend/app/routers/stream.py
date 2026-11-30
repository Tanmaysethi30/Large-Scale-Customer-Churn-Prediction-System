import asyncio
import json
import random
from datetime import datetime, timezone
from typing import AsyncGenerator, Optional

from fastapi import APIRouter, Depends, Query, Request
from motor.motor_asyncio import AsyncIOMotorDatabase
from sse_starlette.sse import EventSourceResponse

from app.db import get_db
from app.models.schemas import UserProfile
from app.security import apply_pii_masking, get_current_user

router = APIRouter(tags=["Live Stream"])

EVENT_TEMPLATES = [
    ("usage_drop", "Weekly usage dropped below 3.5 hours", "warning"),
    ("support_escalation", "Opened priority billing support ticket", "alert"),
    ("payment_retry", "Automated payment retry failed on invoice", "alert"),
    ("contract_expiry", "Term contract nearing renewal window", "warning"),
    ("session_active", "Multi-seat product activity spike", "info"),
    ("risk_threshold_crossed", "Customer crossed high-risk churn threshold", "alert"),
]


@router.get("/stream")
async def stream_events(
    request: Request,
    speed: float = Query(1.0, ge=0.25, le=20.0),
    risk_level: Optional[str] = Query(default=None),
    max_events: Optional[int] = Query(default=None, ge=1, le=500),
    current_user: UserProfile = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    query = {}
    if risk_level and risk_level != "all":
        query["risk_level"] = risk_level

    sample_docs = await (
        db.customers.find(
            query,
            {
                "_id": 0,
                "customer_id": 1,
                "full_name": 1,
                "email": 1,
                "phone": 1,
                "region": 1,
                "plan_tier": 1,
                "churn_probability": 1,
                "risk_level": 1,
                "monthly_charges": 1,
            },
        )
        .sort([("churn_probability", -1)])
        .limit(120)
        .to_list(length=120)
    )

    async def event_generator() -> AsyncGenerator[dict, None]:
        seq = 0
        interval = max(0.12, 1.5 / speed)
        rng = random.Random(42)

        while True:
            if await request.is_disconnected():
                break
            if max_events is not None and seq >= max_events:
                break

            seq += 1
            if sample_docs:
                raw_cust = sample_docs[(seq - 1) % len(sample_docs)]
                cust = apply_pii_masking(raw_cust, current_user.role)
                base_prob = float(cust["churn_probability"])
                delta = round(rng.uniform(-0.04, 0.08), 3)
                prob = round(min(0.99, max(0.02, base_prob + delta)), 4)
            else:
                cust = {
                    "customer_id": f"CUST-{10000 + seq}",
                    "full_name": "S*** C***",
                    "region": "North America",
                    "plan_tier": "pro",
                    "risk_level": "high",
                    "monthly_charges": 89.0,
                }
                delta = 0.04
                prob = 0.72

            if prob >= 0.78:
                level = "critical"
            elif prob >= 0.55:
                level = "high"
            elif prob >= 0.30:
                level = "medium"
            else:
                level = "low"

            evt_type, msg, severity = EVENT_TEMPLATES[(seq + rng.randint(0, 2)) % len(EVENT_TEMPLATES)]
            if level in ("high", "critical") and severity == "info":
                severity = "warning"

            payload = {
                "event_id": f"EVT-{seq:06d}",
                "customer_id": cust["customer_id"],
                "customer_name": cust["full_name"],
                "region": cust["region"],
                "plan_tier": cust["plan_tier"],
                "event_type": evt_type,
                "severity": severity,
                "risk_level": level,
                "churn_probability": prob,
                "delta": delta,
                "monthly_charges": cust.get("monthly_charges", 0.0),
                "message": msg,
                "timestamp": datetime.now(timezone.utc).isoformat(),
            }

            yield {
                "id": str(seq),
                "event": "risk_alert" if level in ("high", "critical") else "customer_event",
                "data": json.dumps(payload),
            }

            await asyncio.sleep(interval)

    return EventSourceResponse(event_generator())
