from datetime import datetime, timezone
from typing import Any, Dict, Optional
from motor.motor_asyncio import AsyncIOMotorDatabase


async def write_audit_log(
    db: AsyncIOMotorDatabase,
    *,
    action: str,
    user_email: Optional[str],
    role: Optional[str],
    ip_address: Optional[str],
    resource: Optional[str] = None,
    status: str = "success",
    metadata: Optional[Dict[str, Any]] = None,
) -> None:
    """Persist a structured security/operational audit record."""
    await db.audit_logs.insert_one({
        "timestamp": datetime.now(timezone.utc),
        "action": action,
        "user_email": user_email,
        "role": role,
        "ip_address": ip_address,
        "resource": resource,
        "status": status,
        "metadata": metadata or {},
    })
