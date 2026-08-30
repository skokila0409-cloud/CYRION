"""
Models router — list models, trigger training, get metrics
"""
from fastapi import APIRouter, Depends, BackgroundTasks
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.database import get_db
from app.db_models import User, MLModel, AuditLog
from app.auth import get_current_user, require_role

router = APIRouter()


@router.get("/")
async def list_models(db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    result = await db.execute(select(MLModel).order_by(MLModel.trained_at.desc()))
    models = result.scalars().all()
    return [
        {
            "model_id": m.model_id,
            "version": m.version,
            "architecture": m.architecture,
            "trained_at": m.trained_at.isoformat(),
            "dataset_hash": m.dataset_hash,
            "metrics": {
                "lr": {"precision": m.lr_precision, "recall": m.lr_recall, "f1": m.lr_f1, "fpr": m.lr_fpr},
                "lstm": {"precision": m.lstm_precision, "recall": m.lstm_recall, "f1": m.lstm_f1},
            },
        }
        for m in models
    ]


@router.post("/train")
async def trigger_training(
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role("Administrator", "Analyst")),
):
    """Trigger async model training on the current state windows."""
    db.add(AuditLog(user_id=current_user.user_id, action="trigger_training", object_type="model"))
    await db.commit()

    background_tasks.add_task(_run_training)
    return {"status": "training_started", "message": "Model training started in background. Check /api/models for results."}


async def _run_training():
    """Background training job: LR baseline + LSTM."""
    from world_model.train import train_models
    from app.database import AsyncSessionLocal
    async with AsyncSessionLocal() as db:
        await train_models(db)
