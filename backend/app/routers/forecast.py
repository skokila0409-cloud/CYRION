"""
Forecast router — trigger K-step LSTM rollout, return timeline
"""
import json
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.database import get_db
from app.db_models import User, StateWindow, MLModel, Forecast, ForecastStep, MitreMapping, Explanation, AuditLog
from app.auth import get_current_user

router = APIRouter()


@router.post("/{state_id}")
async def run_forecast(
    state_id: str,
    k: int = 5,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    # Load starting state
    result = await db.execute(select(StateWindow).where(StateWindow.state_id == state_id))
    state = result.scalar_one_or_none()
    if not state:
        raise HTTPException(status_code=404, detail="State window not found")

    # Load latest model
    result = await db.execute(select(MLModel).order_by(MLModel.trained_at.desc()))
    model_rec = result.scalars().first()
    if not model_rec:
        raise HTTPException(status_code=404, detail="No trained model found — upload a dataset and train first")

    # Run rollout
    from world_model.rollout import k_step_rollout
    from explainability.shap_explainer import get_shap_contributions
    from mitre.mapping import map_to_mitre

    state_vec = json.loads(state.vector_json)
    rollout_results = k_step_rollout(state_vec, k=k)

    # Persist forecast
    overall_prob = rollout_results[-1]["probability"]
    overall_conf = sum(r["confidence"] for r in rollout_results) / len(rollout_results)

    forecast = Forecast(
        state_id=state_id,
        model_id=model_rec.model_id,
        probability=overall_prob,
        confidence=overall_conf,
        k_steps=k,
    )
    db.add(forecast)
    await db.flush()

    steps = []
    for r in rollout_results:
        step = ForecastStep(
            forecast_id=forecast.forecast_id,
            k=r["k"],
            future_time_offset_s=r["k"] * 100,
            state_ref=json.dumps(r["state"]),
            probability=r["probability"],
            stage=r["stage"],
            confidence=r["confidence"],
        )
        steps.append(step)
    db.add_all(steps)

    # MITRE mappings
    mitre_hits = map_to_mitre(state_vec, rollout_results)
    for hit in mitre_hits:
        db.add(MitreMapping(
            forecast_id=forecast.forecast_id,
            technique_id=hit["technique_id"],
            tactic=hit["tactic"],
            evidence=hit["evidence"],
        ))

    # SHAP explanations
    shap_contributions = get_shap_contributions(state_vec)
    for feat, val, direction in shap_contributions:
        db.add(Explanation(
            forecast_id=forecast.forecast_id,
            method="shap",
            feature=feat,
            contribution=abs(val),
            direction=direction,
        ))

    db.add(AuditLog(
        user_id=current_user.user_id,
        action="run_forecast",
        object_id=forecast.forecast_id,
        object_type="forecast",
    ))
    await db.commit()

    return {
        "forecast_id": forecast.forecast_id,
        "model_version": model_rec.version,
        "dataset_hash": model_rec.dataset_hash,
        "overall_probability": overall_prob,
        "overall_confidence": overall_conf,
        "steps": [
            {
                "k": r["k"],
                "probability": r["probability"],
                "stage": r["stage"],
                "confidence": r["confidence"],
                "is_forecast": True,
            }
            for r in rollout_results
        ],
        "current_state": {"vector": state_vec, "label": state.label, "is_forecast": False},
        "mitre_mappings": mitre_hits,
        "explanations": [{"feature": f, "contribution": abs(v), "direction": d} for f, v, d in shap_contributions],
    }


@router.get("/{forecast_id}/detail")
async def get_forecast(
    forecast_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(select(Forecast).where(Forecast.forecast_id == forecast_id))
    forecast = result.scalar_one_or_none()
    if not forecast:
        raise HTTPException(status_code=404, detail="Forecast not found")

    steps_result = await db.execute(select(ForecastStep).where(ForecastStep.forecast_id == forecast_id))
    steps = steps_result.scalars().all()

    mitre_result = await db.execute(select(MitreMapping).where(MitreMapping.forecast_id == forecast_id))
    mitres = mitre_result.scalars().all()

    expl_result = await db.execute(select(Explanation).where(Explanation.forecast_id == forecast_id))
    expls = expl_result.scalars().all()

    return {
        "forecast_id": forecast.forecast_id,
        "probability": forecast.probability,
        "confidence": forecast.confidence,
        "steps": [{"k": s.k, "probability": s.probability, "stage": s.stage, "confidence": s.confidence} for s in steps],
        "mitre": [{"technique_id": m.technique_id, "tactic": m.tactic, "evidence": m.evidence} for m in mitres],
        "explanations": [{"feature": e.feature, "contribution": e.contribution, "direction": e.direction} for e in expls],
    }


@router.get("/list/all")
async def list_forecasts(db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    result = await db.execute(select(Forecast).order_by(Forecast.created_at.desc()))
    forecasts = result.scalars().all()
    return [
        {
            "forecast_id": f.forecast_id,
            "probability": f.probability,
            "confidence": f.confidence,
            "k_steps": f.k_steps,
            "created_at": f.created_at.isoformat(),
        }
        for f in forecasts
    ]
