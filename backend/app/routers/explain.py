"""
Explainability router — retrieve SHAP contributions for a forecast
"""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.database import get_db
from app.db_models import User, Explanation, Forecast
from app.auth import get_current_user

router = APIRouter()


@router.get("/{forecast_id}")
async def get_explanations(
    forecast_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(select(Forecast).where(Forecast.forecast_id == forecast_id))
    forecast = result.scalar_one_or_none()
    if not forecast:
        raise HTTPException(status_code=404, detail="Forecast not found")

    result = await db.execute(
        select(Explanation)
        .where(Explanation.forecast_id == forecast_id)
        .order_by(Explanation.contribution.desc())
    )
    expls = result.scalars().all()

    evidence_summary = _generate_evidence_text(expls)

    return {
        "forecast_id": forecast_id,
        "method": "shap",
        "evidence_summary": evidence_summary,
        "features": [
            {
                "feature": e.feature,
                "contribution": e.contribution,
                "direction": e.direction,
                "label": _feature_label(e.feature),
            }
            for e in expls
        ],
    }


def _generate_evidence_text(expls) -> str:
    if not expls:
        return "No explanation data available."
    top = expls[:3]
    parts = []
    for e in top:
        direction = "elevated" if e.direction == "positive" else "low"
        label = _feature_label(e.feature)
        parts.append(f"{label} is {direction} (score: {e.contribution:.3f})")
    return "Threat signals: " + "; ".join(parts) + ". This pattern is consistent with network reconnaissance activity."


def _feature_label(feature: str) -> str:
    labels = {
        "syn_ratio": "SYN Flag Ratio",
        "unique_dst_ports": "Unique Destination Ports",
        "mean_bytes": "Mean Bytes per Flow",
        "mean_packets": "Mean Packets per Flow",
        "mean_duration": "Mean Flow Duration",
        "mean_iat": "Mean Inter-Arrival Time",
        "fwd_bwd_ratio": "Forward/Backward Ratio",
        "window_index": "Window Index",
    }
    return labels.get(feature, feature.replace("_", " ").title())
