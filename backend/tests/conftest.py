import asyncio
from datetime import datetime, timedelta, timezone
from typing import AsyncGenerator

import httpx
import pytest
import pytest_asyncio
from mongomock_motor import AsyncMongoMockClient

from app.config import get_settings
from app.db import db_manager
from app.limiter import limiter
from app.main import create_app
from app.security import hash_password


@pytest_asyncio.fixture
async def mock_db():
    client = AsyncMongoMockClient()
    db = client["churnscope_test"]
    db_manager.client = client
    db_manager.db = db

    now = datetime.now(timezone.utc)
    await db.users.insert_many([
        {
            "email": "admin@churnscope.io",
            "full_name": "Elena Rostova",
            "role": "admin",
            "password_hash": hash_password("AdminPass123!"),
            "is_active": True,
        },
        {
            "email": "analyst@churnscope.io",
            "full_name": "Marcus Vance",
            "role": "analyst",
            "password_hash": hash_password("AnalystPass123!"),
            "is_active": True,
        },
        {
            "email": "viewer@churnscope.io",
            "full_name": "Priya Nair",
            "role": "viewer",
            "password_hash": hash_password("ViewerPass123!"),
            "is_active": True,
        },
    ])

    customers = [
        {
            "customer_id": "CUST-000001",
            "full_name": "Jordan Mercer",
            "email": "jordan.mercer@example.com",
            "phone": "+1-415-555-0191",
            "region": "North America",
            "plan_tier": "pro",
            "contract_type": "month-to-month",
            "payment_method": "electronic_check",
            "auto_pay": False,
            "tenure_months": 4,
            "monthly_charges": 108.50,
            "total_charges": 434.00,
            "support_tickets_90d": 5,
            "avg_weekly_usage_hours": 2.4,
            "usage_trend_pct": -32.0,
            "days_since_last_login": 14,
            "churn_probability": 0.892,
            "risk_level": "critical",
            "model_version": "v2.4.0-gbt",
            "last_scored_at": now,
            "top_factors": [
                {
                    "factor": "support_tickets_90d",
                    "label": "Support tickets (90d)",
                    "impact": 1.68,
                    "direction": "increases_risk",
                    "value": "5 tickets",
                }
            ],
            "recent_events": [],
        },
        {
            "customer_id": "CUST-000002",
            "full_name": "Claire Moreau",
            "email": "claire.moreau@example.com",
            "phone": "+1-212-555-0144",
            "region": "Europe",
            "plan_tier": "enterprise",
            "contract_type": "two-year",
            "payment_method": "bank_transfer",
            "auto_pay": True,
            "tenure_months": 48,
            "monthly_charges": 210.00,
            "total_charges": 10080.00,
            "support_tickets_90d": 0,
            "avg_weekly_usage_hours": 26.5,
            "usage_trend_pct": 12.0,
            "days_since_last_login": 1,
            "churn_probability": 0.081,
            "risk_level": "low",
            "model_version": "v2.4.0-gbt",
            "last_scored_at": now,
            "top_factors": [
                {
                    "factor": "contract_type",
                    "label": "Two-year contract",
                    "impact": 1.15,
                    "direction": "reduces_risk",
                    "value": "two-year",
                }
            ],
            "recent_events": [],
        },
        {
            "customer_id": "CUST-000003",
            "full_name": "Rohan Sinha",
            "email": "rohan.sinha@example.com",
            "phone": "+1-650-555-0178",
            "region": "APAC",
            "plan_tier": "standard",
            "contract_type": "one-year",
            "payment_method": "credit_card",
            "auto_pay": True,
            "tenure_months": 16,
            "monthly_charges": 62.00,
            "total_charges": 992.00,
            "support_tickets_90d": 2,
            "avg_weekly_usage_hours": 9.5,
            "usage_trend_pct": -6.0,
            "days_since_last_login": 4,
            "churn_probability": 0.445,
            "risk_level": "medium",
            "model_version": "v2.4.0-gbt",
            "last_scored_at": now,
            "top_factors": [],
            "recent_events": [],
        },
        {
            "customer_id": "CUST-000004",
            "full_name": "Camille Brooks",
            "email": "camille.brooks@example.com",
            "phone": "+1-312-555-0112",
            "region": "North America",
            "plan_tier": "basic",
            "contract_type": "month-to-month",
            "payment_method": "electronic_check",
            "auto_pay": False,
            "tenure_months": 7,
            "monthly_charges": 34.00,
            "total_charges": 238.00,
            "support_tickets_90d": 3,
            "avg_weekly_usage_hours": 4.2,
            "usage_trend_pct": -18.0,
            "days_since_last_login": 9,
            "churn_probability": 0.695,
            "risk_level": "high",
            "model_version": "v2.4.0-gbt",
            "last_scored_at": now,
            "top_factors": [],
            "recent_events": [],
        },
    ]
    await db.customers.insert_many(customers)

    await db.model_metrics.insert_one({
        "version": "v2.4.0-gbt",
        "algorithm": "Spark MLlib GBTClassifier",
        "trained_at": now - timedelta(days=1),
        "training_rows": 50000,
        "auc_roc": 0.8845,
        "precision": 0.8065,
        "recall": 0.7610,
        "f1_score": 0.7831,
        "confusion_matrix": {"tp": 2322, "fp": 557, "tn": 6391, "fn": 730},
        "is_active": True,
    })

    await db.feature_importance.insert_many([
        {"model_version": "v2.4.0-gbt", "feature": "contract_type", "label": "Contract Type", "importance": 0.25, "direction_hint": "risk"},
        {"model_version": "v2.4.0-gbt", "feature": "tenure_months", "label": "Account Tenure", "importance": 0.20, "direction_hint": "retention"},
    ])

    yield db
    db_manager.client = None
    db_manager.db = None


@pytest.fixture(autouse=True)
def reset_rate_limiter():
    limiter.reset()
    yield
    limiter.reset()


@pytest_asyncio.fixture
async def client(mock_db) -> AsyncGenerator[httpx.AsyncClient, None]:
    app = create_app()
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="https://testserver") as ac:
        yield ac
