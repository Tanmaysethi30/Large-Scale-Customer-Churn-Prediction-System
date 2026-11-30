import math
import re
from typing import Any, Dict, List, Literal, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response, status
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.db import get_db
from app.models.schemas import (
    CustomerDetail,
    CustomerListResponse,
    CustomerSummary,
    PaginationMeta,
    UserProfile,
)
from app.security import apply_pii_masking, get_current_user
from app.services.audit import write_audit_log
from app.utils.http_cache import apply_cache_headers

router = APIRouter(prefix="/customers", tags=["Customers"])

ALLOWED_SORT_FIELDS = {
    "churn_probability",
    "monthly_charges",
    "tenure_months",
    "support_tickets_90d",
    "avg_weekly_usage_hours",
    "customer_id",
}


@router.get("", response_model=CustomerListResponse)
async def list_customers(
    request: Request,
    response: Response,
    page: int = Query(1, ge=1, le=10000),
    page_size: int = Query(25, ge=1, le=100),
    search: Optional[str] = Query(default=None, max_length=100),
    risk_level: Optional[str] = Query(default=None, max_length=64),
    plan: Optional[str] = Query(default=None, max_length=64),
    region: Optional[str] = Query(default=None, max_length=128),
    contract_type: Optional[str] = Query(default=None, max_length=64),
    tenure_min: Optional[int] = Query(default=None, ge=0, le=120),
    tenure_max: Optional[int] = Query(default=None, ge=0, le=120),
    sort_by: str = Query("churn_probability"),
    sort_order: Literal["asc", "desc"] = Query("desc"),
    current_user: UserProfile = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    if sort_by not in ALLOWED_SORT_FIELDS:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Invalid sort_by field. Allowed: {sorted(ALLOWED_SORT_FIELDS)}",
        )

    if tenure_min is not None and tenure_max is not None and tenure_min > tenure_max:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="tenure_min cannot exceed tenure_max",
        )

    query: Dict[str, Any] = {}

    if risk_level:
        risks = [r.strip().lower() for r in risk_level.split(",") if r.strip()]
        query["risk_level"] = {"$in": risks} if len(risks) > 1 else risks[0]

    if plan:
        plans = [p.strip().lower() for p in plan.split(",") if p.strip()]
        query["plan_tier"] = {"$in": plans} if len(plans) > 1 else plans[0]

    if region:
        regions = [rg.strip() for rg in region.split(",") if rg.strip()]
        query["region"] = {"$in": regions} if len(regions) > 1 else regions[0]

    if contract_type:
        contracts = [c.strip().lower() for c in contract_type.split(",") if c.strip()]
        query["contract_type"] = {"$in": contracts} if len(contracts) > 1 else contracts[0]

    if tenure_min is not None or tenure_max is not None:
        tenure_filter: Dict[str, int] = {}
        if tenure_min is not None:
            tenure_filter["$gte"] = tenure_min
        if tenure_max is not None:
            tenure_filter["$lte"] = tenure_max
        query["tenure_months"] = tenure_filter

    if search and search.strip():
        escaped = re.escape(search.strip())
        regex = {"$regex": escaped, "$options": "i"}
        search_clauses: List[Dict[str, Any]] = [
            {"customer_id": regex},
            {"region": regex},
            {"plan_tier": regex},
        ]
        # Non-admins cannot search unmasked PII fields directly to prevent oracle leaks
        if current_user.role == "admin":
            search_clauses.extend([{"full_name": regex}, {"email": regex}])
        query["$or"] = search_clauses

    total = await db.customers.count_documents(query)
    total_pages = max(1, math.ceil(total / page_size))
    skip = (page - 1) * page_size
    direction = 1 if sort_order == "asc" else -1

    projection = {
        "_id": 0,
        "customer_id": 1,
        "full_name": 1,
        "email": 1,
        "phone": 1,
        "region": 1,
        "plan_tier": 1,
        "contract_type": 1,
        "tenure_months": 1,
        "monthly_charges": 1,
        "support_tickets_90d": 1,
        "avg_weekly_usage_hours": 1,
        "churn_probability": 1,
        "risk_level": 1,
    }

    cursor = (
        db.customers.find(query, projection)
        .sort([(sort_by, direction), ("customer_id", 1)])
        .skip(skip)
        .limit(page_size)
    )
    docs = await cursor.to_list(length=page_size)
    items = [CustomerSummary(**apply_pii_masking(doc, current_user.role)) for doc in docs]

    result = CustomerListResponse(
        items=items,
        pagination=PaginationMeta(
            page=page,
            page_size=page_size,
            total=total,
            total_pages=total_pages,
        ),
    )
    cache_key_payload = {
        "role": current_user.role,
        "data": result.model_dump(mode="json"),
    }
    not_modified = apply_cache_headers(request, response, cache_key_payload, max_age=20)
    if not_modified is not None:
        return not_modified
    return result


@router.get("/{customer_id}", response_model=CustomerDetail)
async def get_customer_detail(
    customer_id: str,
    request: Request,
    response: Response,
    current_user: UserProfile = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    doc = await db.customers.find_one({"customer_id": customer_id}, {"_id": 0})
    if not doc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Customer '{customer_id}' not found",
        )

    masked_doc = apply_pii_masking(doc, current_user.role)
    detail = CustomerDetail(**masked_doc)

    if current_user.role == "admin":
        await write_audit_log(
            db,
            action="customers.view_pii",
            user_email=current_user.email,
            role=current_user.role,
            ip_address=request.client.host if request.client else None,
            resource=customer_id,
        )

    not_modified = apply_cache_headers(
        request,
        response,
        {"role": current_user.role, "detail": detail.model_dump(mode="json")},
        max_age=30,
    )
    if not_modified is not None:
        return not_modified
    return detail
