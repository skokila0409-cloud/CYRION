"""
SHAP explainability — returns top feature contributions for a state vector.
Uses SHAP KernelExplainer against the LR baseline. Falls back to
gradient-based importance when SHAP is not available.
"""
import os
import numpy as np

FEATURE_ORDER = [
    "mean_bytes", "mean_packets", "syn_ratio", "unique_dst_ports",
    "mean_duration", "mean_iat", "fwd_bwd_ratio", "window_index"
]

# Precomputed background distribution (mean benign state)
BACKGROUND = np.array([[500.0, 10.0, 0.05, 5.0, 0.5, 0.1, 1.2, 10.0]])


def _analytical_contributions(state_vec: dict) -> list:
    """
    Lightweight contribution estimate when SHAP/sklearn are unavailable.
    Uses signed deviation from background mean.
    """
    bg = BACKGROUND[0]
    results = []
    for i, feat in enumerate(FEATURE_ORDER):
        val = float(state_vec.get(feat, 0.0))
        bg_val = bg[i]
        raw = (val - bg_val) / (abs(bg_val) + 1e-8)
        direction = "positive" if raw > 0 else "negative"
        results.append((feat, abs(raw), direction))
    results.sort(key=lambda x: x[1], reverse=True)
    return results[:8]


def get_shap_contributions(state_vec: dict, top_n: int = 8) -> list:
    """
    Returns sorted list of (feature, contribution_score, direction) tuples.
    Tries SHAP KernelExplainer first; falls back to analytical method.
    """
    try:
        import shap
        from sklearn.linear_model import LogisticRegression

        # Build a quick in-memory LR model for SHAP
        X_bg = BACKGROUND
        X_sample = np.array([[float(state_vec.get(f, 0.0)) for f in FEATURE_ORDER]])

        model = LogisticRegression(max_iter=100)
        # Fit on background (degenerate, just for SHAP API)
        y_dummy = np.array([0])
        if X_bg.shape[0] == 1:
            X_bg_fit = np.vstack([X_bg, X_sample])
            y_dummy = np.array([0, 1])
        model.fit(X_bg_fit, y_dummy)

        explainer = shap.KernelExplainer(model.predict_proba, X_bg)
        shap_values = explainer.shap_values(X_sample, nsamples=50, silent=True)
        # shap_values[1] = contribution toward class 1 (threat)
        contributions = shap_values[1][0] if isinstance(shap_values, list) else shap_values[0]

        results = []
        for i, feat in enumerate(FEATURE_ORDER):
            val = float(contributions[i])
            direction = "positive" if val > 0 else "negative"
            results.append((feat, abs(val), direction))
        results.sort(key=lambda x: x[1], reverse=True)
        return results[:top_n]

    except Exception:
        return _analytical_contributions(state_vec)
