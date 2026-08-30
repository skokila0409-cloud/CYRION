"""
Audit Log router
"""
from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.database import get_db
from app.db_models import User, AuditLog
from app.auth import require_role

router = APIRouter()


@router.get("/")
async def get_audit_logs(
    limit: int = 100,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role("Administrator", "Analyst")),
):
    result = await db.execute(
        select(AuditLog, User.username)
        .join(User, AuditLog.user_id == User.user_id, isouter=True)
        .order_by(AuditLog.timestamp.desc())
        .limit(limit)
    )
    rows = result.all()
    return [
        {
            "audit_id": row.AuditLog.audit_id,
            "username": row.username or "system",
            "action": row.AuditLog.action,
            "object_type": row.AuditLog.object_type,
            "object_id": row.AuditLog.object_id,
            "detail": row.AuditLog.detail,
            "timestamp": row.AuditLog.timestamp.isoformat(),
        }
        for row in rows
    ]
