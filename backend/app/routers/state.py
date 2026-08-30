"""
State router — list state windows, get current network state
"""
import json
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.database import get_db
from app.db_models import User, StateWindow, Dataset
from app.auth import get_current_user

router = APIRouter()


@router.get("/windows")
async def list_state_windows(
    dataset_id: str = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    q = select(StateWindow).order_by(StateWindow.window_index)
    if dataset_id:
        q = q.where(StateWindow.dataset_id == dataset_id)
    result = await db.execute(q)
    windows = result.scalars().all()
    return [
        {
            "state_id": w.state_id,
            "dataset_id": w.dataset_id,
            "window_index": w.window_index,
            "window_start": w.window_start.isoformat(),
            "window_end": w.window_end.isoformat(),
            "label": w.label,
            "vector": json.loads(w.vector_json) if w.vector_json else {},
        }
        for w in windows
    ]


@router.get("/windows/{state_id}")
async def get_state_window(
    state_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(select(StateWindow).where(StateWindow.state_id == state_id))
    w = result.scalar_one_or_none()
    if not w:
        raise HTTPException(status_code=404, detail="State window not found")
    return {
        "state_id": w.state_id,
        "dataset_id": w.dataset_id,
        "window_index": w.window_index,
        "window_start": w.window_start.isoformat(),
        "window_end": w.window_end.isoformat(),
        "label": w.label,
        "vector": json.loads(w.vector_json) if w.vector_json else {},
    }


@router.get("/latest")
async def get_latest_state(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Return the most recent state window for forecasting."""
    result = await db.execute(
        select(StateWindow).order_by(StateWindow.window_index.desc()).limit(1)
    )
    w = result.scalars().first()
    if not w:
        raise HTTPException(status_code=404, detail="No state windows found — upload a dataset first")
    return {
        "state_id": w.state_id,
        "window_index": w.window_index,
        "window_start": w.window_start.isoformat(),
        "window_end": w.window_end.isoformat(),
        "label": w.label,
        "vector": json.loads(w.vector_json) if w.vector_json else {},
    }
