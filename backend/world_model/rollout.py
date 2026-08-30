"""
K-step recursive rollout — Sₜ → Ŝₜ₊₁ → ... → Ŝₜ₊ₖ
Uses saved LSTM weights if available; falls back to analytical simulation.
"""
import os
import json
import math
import torch
from world_model.lstm_model import LSTMWorldModel, STATE_DIM

MODEL_PATH = os.path.join(os.path.dirname(__file__), "..", "models", "lstm_world_model.pt")

FEATURE_ORDER = [
    "mean_bytes", "mean_packets", "syn_ratio", "unique_dst_ports",
    "mean_duration", "mean_iat", "fwd_bwd_ratio", "window_index"
]

STAGE_THRESHOLDS = [
    (0.80, "Command and Control"),
    (0.65, "Lateral Movement"),
    (0.45, "Initial Access"),
    (0.25, "Reconnaissance"),
    (0.00, "Benign"),
]


def _vec_to_tensor(vec: dict) -> torch.Tensor:
    return torch.tensor(
        [float(vec.get(f, 0.0)) for f in FEATURE_ORDER],
        dtype=torch.float32,
    )


def _tensor_to_vec(t: torch.Tensor) -> dict:
    return {FEATURE_ORDER[i]: float(t[i].item()) for i in range(len(FEATURE_ORDER))}


def _prob_to_stage(prob: float) -> str:
    for threshold, stage in STAGE_THRESHOLDS:
        if prob >= threshold:
            return stage
    return "Benign"


def _confidence_from_prob(prob: float, step: int) -> float:
    """Confidence decays with rollout depth."""
    decay = 0.85 ** step
    return round(max(0.2, min(0.95, (1.0 - abs(0.5 - prob)) * decay + 0.05)), 3)


def _load_model():
    model = LSTMWorldModel(state_dim=STATE_DIM)
    if os.path.exists(MODEL_PATH):
        try:
            state_dict = torch.load(MODEL_PATH, map_location="cpu")
            model.load_state_dict(state_dict)
            model.eval()
            return model
        except Exception:
            pass
    return None


def _analytical_rollout(state_vec: dict, k: int) -> list:
    """
    Fallback rollout when model weights aren't available.
    Simulates threat escalation based on current state features.
    """
    results = []
    current = dict(state_vec)
    base_prob = min(0.95, (
        current.get("syn_ratio", 0) * 0.4 +
        min(current.get("unique_dst_ports", 0) / 50.0, 1.0) * 0.3 +
        min(current.get("fwd_bwd_ratio", 1) / 5.0, 1.0) * 0.2 +
        0.05
    ))

    hidden_state = base_prob
    for step in range(1, k + 1):
        # Simulate escalation
        escalation = 0.04 * step * (1 + current.get("syn_ratio", 0))
        prob = min(0.97, hidden_state + escalation * (1 - hidden_state))

        # Evolve state
        next_state = dict(current)
        next_state["syn_ratio"] = min(1.0, current.get("syn_ratio", 0) * 1.15 + 0.02 * step)
        next_state["unique_dst_ports"] = min(65535, current.get("unique_dst_ports", 0) * 1.1 + step * 2)
        next_state["mean_bytes"] = current.get("mean_bytes", 500) * (0.8 if prob > 0.5 else 1.05)
        next_state["window_index"] = current.get("window_index", 0) + step

        results.append({
            "k": step,
            "probability": round(prob, 4),
            "stage": _prob_to_stage(prob),
            "confidence": _confidence_from_prob(prob, step),
            "state": next_state,
        })
        current = next_state
        hidden_state = prob

    return results


def k_step_rollout(state_vec: dict, k: int = 5) -> list:
    """
    K-step recursive rollout.
    Args:
        state_vec: current normalized state vector (dict)
        k: number of forward steps
    Returns:
        list of {k, probability, stage, confidence, state}
    """
    model = _load_model()

    if model is None:
        return _analytical_rollout(state_vec, k)

    results = []
    current_tensor = _vec_to_tensor(state_vec)
    hidden = None

    with torch.no_grad():
        for step in range(1, k + 1):
            next_tensor, prob_tensor, hidden = model.predict_step(current_tensor, hidden)
            prob = float(prob_tensor.item())
            next_vec = _tensor_to_vec(next_tensor)
            results.append({
                "k": step,
                "probability": round(prob, 4),
                "stage": _prob_to_stage(prob),
                "confidence": _confidence_from_prob(prob, step),
                "state": next_vec,
            })
            current_tensor = next_tensor

    return results
