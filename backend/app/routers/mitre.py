"""
MITRE ATT&CK router — get mappings for a forecast
"""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.database import get_db
from app.db_models import User, MitreMapping
from app.auth import get_current_user

router = APIRouter()


@router.get("/{forecast_id}")
async def get_mitre_mappings(
    forecast_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(select(MitreMapping).where(MitreMapping.forecast_id == forecast_id))
    mappings = result.scalars().all()
    return [
        {
            "mapping_id": m.mapping_id,
            "technique_id": m.technique_id,
            "tactic": m.tactic,
            "evidence": m.evidence,
            "mitre_url": f"https://attack.mitre.org/techniques/{m.technique_id.replace('.', '/')}/",
        }
        for m in mappings
    ]
