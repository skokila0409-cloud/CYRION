"""
Training script — trains LR baseline + LSTM World Model on state windows
Uses chronological 80/20 split (never random flow-level)
"""
import json
import os
import math
import torch
import torch.nn as nn
import numpy as np
from datetime import datetime
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.db_models import StateWindow, MLModel
from world_model.lstm_model import LSTMWorldModel, STATE_DIM, HIDDEN_DIM

MODEL_DIR = os.path.join(os.path.dirname(__file__), "..", "models")
MODEL_PATH = os.path.join(MODEL_DIR, "lstm_world_model.pt")

FEATURE_ORDER = [
    "mean_bytes", "mean_packets", "syn_ratio", "unique_dst_ports",
    "mean_duration", "mean_iat", "fwd_bwd_ratio", "window_index"
]
LABEL_MAP = {"benign": 0, "reconnaissance": 1, "initial_access": 1, "lateral_movement": 1, "c2": 1, "exfiltration": 1}


def _vec_to_array(vec: dict) -> np.ndarray:
    return np.array([float(vec.get(f, 0.0)) for f in FEATURE_ORDER], dtype=np.float32)


def _normalize(X: np.ndarray) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    mean = X.mean(axis=0)
    std = X.std(axis=0) + 1e-8
    return (X - mean) / std, mean, std


async def train_models(db: AsyncSession):
    """Train both LR baseline and LSTM World Model. Save weights + metrics to DB."""
    result = await db.execute(select(StateWindow).order_by(StateWindow.window_index))
    windows = result.scalars().all()

    if len(windows) < 5:
        print("Not enough state windows to train — need at least 5.")
        return

    # Build feature matrix + labels (chronological ordering preserved)
    vectors = [json.loads(w.vector_json) for w in windows]
    X = np.array([_vec_to_array(v) for v in vectors])
    y = np.array([LABEL_MAP.get(w.label, 0) for w in windows], dtype=np.float32)

    # Chronological 80/20 split
    split = int(len(X) * 0.8)
    X_train, X_test = X[:split], X[split:]
    y_train, y_test = y[:split], y[split:]

    X_norm, mean, std = _normalize(X_train)
    X_test_norm = (X_test - mean) / (std + 1e-8)

    # ---- Logistic Regression Baseline ----
    from sklearn.linear_model import LogisticRegression
    from sklearn.metrics import precision_score, recall_score, f1_score, confusion_matrix

    lr = LogisticRegression(max_iter=1000, random_state=42)
    lr.fit(X_norm, y_train)
    y_pred_lr = lr.predict(X_test_norm)

    lr_prec = float(precision_score(y_test, y_pred_lr, zero_division=0))
    lr_rec = float(recall_score(y_test, y_pred_lr, zero_division=0))
    lr_f1 = float(f1_score(y_test, y_pred_lr, zero_division=0))
    cm = confusion_matrix(y_test, y_pred_lr, labels=[0, 1])
    tn, fp, fn, tp = (cm.ravel() if cm.size == 4 else (1, 0, 0, 1))
    lr_fpr = float(fp / max(fp + tn, 1))

    # ---- LSTM World Model ----
    os.makedirs(MODEL_DIR, exist_ok=True)
    model = LSTMWorldModel(state_dim=STATE_DIM)
    optimizer = torch.optim.Adam(model.parameters(), lr=1e-3)
    state_criterion = nn.MSELoss()
    prob_criterion = nn.BCELoss()

    X_t = torch.tensor(X_norm, dtype=torch.float32)
    y_t = torch.tensor(y_train, dtype=torch.float32)

    # Build seq training pairs: (Sₜ) → (Sₜ₊₁, label)
    if len(X_t) < 2:
        return

    x_seq = X_t[:-1].unsqueeze(1)  # (N-1, 1, state_dim)
    x_next = X_t[1:]               # (N-1, state_dim)
    y_seq = y_t[:-1]               # (N-1,)

    model.train()
    for epoch in range(50):
        optimizer.zero_grad()
        out, prob, _ = model(x_seq)
        loss_state = state_criterion(out, x_next)
        loss_prob = prob_criterion(prob.squeeze(-1), y_seq)
        loss = loss_state + loss_prob
        loss.backward()
        optimizer.step()

    torch.save(model.state_dict(), MODEL_PATH)

    # Evaluate LSTM on test set
    model.eval()
    X_test_t = torch.tensor(X_test_norm, dtype=torch.float32)
    if len(X_test_t) > 1:
        x_seq_test = X_test_t[:-1].unsqueeze(1)
        y_seq_test = torch.tensor(y_test[:-1], dtype=torch.float32)
        with torch.no_grad():
            _, prob_test, _ = model(x_seq_test)
        y_pred_lstm = (prob_test.squeeze(-1).numpy() > 0.5).astype(int)
        lstm_prec = float(precision_score(y_test[:-1], y_pred_lstm, zero_division=0))
        lstm_rec = float(recall_score(y_test[:-1], y_pred_lstm, zero_division=0))
        lstm_f1 = float(f1_score(y_test[:-1], y_pred_lstm, zero_division=0))
    else:
        lstm_prec, lstm_rec, lstm_f1 = 0.0, 0.0, 0.0

    # Persist model record
    dataset_hashes = list(set(w.dataset_id for w in windows))
    model_rec = MLModel(
        version=f"v{datetime.utcnow().strftime('%Y%m%d%H%M')}",
        architecture="lstm+lr",
        config_hash="auto",
        lr_precision=lr_prec,
        lr_recall=lr_rec,
        lr_f1=lr_f1,
        lr_fpr=lr_fpr,
        lstm_precision=lstm_prec,
        lstm_recall=lstm_rec,
        lstm_f1=lstm_f1,
        dataset_hash=str(dataset_hashes[0])[:64] if dataset_hashes else "unknown",
    )
    db.add(model_rec)
    await db.commit()
    print(f"Training complete — LR F1: {lr_f1:.3f}, LSTM F1: {lstm_f1:.3f}")
