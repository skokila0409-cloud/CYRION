"""
State window builder — segments flow records into chronological Δt windows
and computes normalized state vectors
"""
import json
from datetime import datetime, timedelta
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.db_models import FlowRecord, StateWindow, StateTransition

WINDOW_SECONDS = 100  # Δt — 100-second windows


def _sigmoid(x: float) -> float:
    import math
    return 1 / (1 + math.exp(-x))


def _compute_state_vector(flows: list) -> dict:
    if not flows:
        return {k: 0.0 for k in [
            "mean_bytes", "mean_packets", "syn_ratio", "unique_dst_ports",
            "mean_duration", "mean_iat", "fwd_bwd_ratio", "window_index"
        ]}
    n = len(flows)
    total_fwd = sum(f.fwd_bytes for f in flows)
    total_bwd = sum(max(f.bwd_bytes, 1e-9) for f in flows)
    return {
        "mean_bytes": sum(f.bytes_total for f in flows) / n,
        "mean_packets": sum(f.packets_total for f in flows) / n,
        "syn_ratio": sum(1 for f in flows if "SYN" in (f.tcp_flags or "")) / n,
        "unique_dst_ports": float(len(set(f.dst_port for f in flows))),
        "mean_duration": sum(f.duration for f in flows) / n,
        "mean_iat": sum(f.iat_mean for f in flows) / n,
        "fwd_bwd_ratio": total_fwd / total_bwd,
        "window_index": 0.0,  # filled in below
    }


def _classify_window(vec: dict) -> str:
    if vec["syn_ratio"] > 0.5 and vec["unique_dst_ports"] > 20:
        return "reconnaissance"
    if vec["syn_ratio"] > 0.2 and vec["unique_dst_ports"] > 10:
        return "initial_access"
    if vec["fwd_bwd_ratio"] > 3.0:
        return "lateral_movement"
    return "benign"


async def build_windows(dataset_id: str, db: AsyncSession):
    result = await db.execute(
        select(FlowRecord)
        .where(FlowRecord.dataset_id == dataset_id)
        .order_by(FlowRecord.timestamp)
    )
    flows = result.scalars().all()
    if not flows:
        return

    start_time = flows[0].timestamp
    end_time = flows[-1].timestamp
    current_start = start_time
    windows = []
    wi = 0

    while current_start < end_time:
        current_end = current_start + timedelta(seconds=WINDOW_SECONDS)
        window_flows = [f for f in flows if current_start <= f.timestamp < current_end]
        if window_flows:
            vec = _compute_state_vector(window_flows)
            vec["window_index"] = float(wi)
            label = _classify_window(vec)
            sw = StateWindow(
                dataset_id=dataset_id,
                window_start=current_start,
                window_end=current_end,
                vector_json=json.dumps(vec),
                label=label,
                window_index=wi,
            )
            windows.append(sw)
            wi += 1
        current_start = current_end

    db.add_all(windows)
    await db.flush()

    # Create transitions
    for i in range(len(windows) - 1):
        tr = StateTransition(
            state_id=windows[i].state_id,
            next_state_id=windows[i + 1].state_id,
            label=windows[i + 1].label,
            stage=_label_to_stage(windows[i + 1].label),
        )
        db.add(tr)
    await db.flush()


def _label_to_stage(label: str) -> str:
    mapping = {
        "benign": "None",
        "reconnaissance": "Reconnaissance",
        "initial_access": "Initial Access",
        "lateral_movement": "Lateral Movement",
        "c2": "Command and Control",
        "exfiltration": "Exfiltration",
    }
    return mapping.get(label, "Unknown")
