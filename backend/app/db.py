from typing import Optional
from motor.motor_asyncio import AsyncIOMotorClient, AsyncIOMotorDatabase
from pymongo import ASCENDING, DESCENDING, IndexModel

from app.config import get_settings


class DatabaseManager:
    client: Optional[AsyncIOMotorClient] = None
    db: Optional[AsyncIOMotorDatabase] = None


db_manager = DatabaseManager()


async def connect_db() -> None:
    """Connect to MongoDB and ensure required indexes exist."""
    settings = get_settings()
    db_manager.client = AsyncIOMotorClient(
        settings.mongodb_uri,
        serverSelectionTimeoutMS=5000,
    )
    db_manager.db = db_manager.client[settings.mongodb_db]
    await ensure_indexes(db_manager.db)


async def close_db() -> None:
    if db_manager.client is not None:
        db_manager.client.close()
        db_manager.client = None
        db_manager.db = None


def get_db() -> AsyncIOMotorDatabase:
    if db_manager.db is None:
        raise RuntimeError("Database connection is not initialized.")
    return db_manager.db


async def ensure_indexes(db: AsyncIOMotorDatabase) -> None:
    """Create indexes on filtering, sorting, and auth fields."""
    await db.customers.create_indexes([
        IndexModel([("customer_id", ASCENDING)], unique=True),
        IndexModel([("risk_level", ASCENDING)]),
        IndexModel([("plan_tier", ASCENDING)]),
        IndexModel([("region", ASCENDING)]),
        IndexModel([("tenure_months", ASCENDING)]),
        IndexModel([("churn_probability", DESCENDING)]),
        IndexModel([("monthly_charges", DESCENDING)]),
        IndexModel([("contract_type", ASCENDING)]),
        IndexModel([
            ("risk_level", ASCENDING),
            ("plan_tier", ASCENDING),
            ("region", ASCENDING),
            ("tenure_months", ASCENDING),
        ]),
        IndexModel([("full_name", ASCENDING)]),
    ])

    await db.predictions.create_indexes([
        IndexModel([("customer_id", ASCENDING)]),
        IndexModel([("predicted_at", DESCENDING)]),
        IndexModel([("model_version", ASCENDING)]),
        IndexModel([("risk_level", ASCENDING)]),
    ])

    await db.model_metrics.create_indexes([
        IndexModel([("version", ASCENDING)], unique=True),
        IndexModel([("trained_at", DESCENDING)]),
    ])

    await db.feature_importance.create_indexes([
        IndexModel([("model_version", ASCENDING), ("importance", DESCENDING)]),
    ])

    await db.users.create_indexes([
        IndexModel([("email", ASCENDING)], unique=True),
        IndexModel([("role", ASCENDING)]),
    ])

    await db.audit_logs.create_indexes([
        IndexModel([("timestamp", DESCENDING)]),
        IndexModel([("user_email", ASCENDING)]),
        IndexModel([("action", ASCENDING)]),
    ])

    await db.refresh_tokens.create_indexes([
        IndexModel([("jti", ASCENDING)], unique=True),
        IndexModel([("family_id", ASCENDING)]),
        IndexModel([("expires_at", ASCENDING)], expireAfterSeconds=0),
    ])
