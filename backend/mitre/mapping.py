"""
MITRE ATT&CK mapping — rule-based mapping from observed features to techniques.
Only maps when evidence supports it; labels unknown activity as "anomalous / unknown".
"""
from typing import List, Dict


# Mapping rules: (condition_fn, technique_id, tactic, evidence_template)
RULES = [
    {
        "technique_id": "T1046",
        "tactic": "Discovery",
        "name": "Network Service Discovery",
        "condition": lambda sv, steps: (
            sv.get("syn_ratio", 0) > 0.4 and sv.get("unique_dst_ports", 0) > 15
        ),
        "evidence": lambda sv, steps: (
            f"Detected {int(sv.get('unique_dst_ports', 0))} unique destination ports with "
            f"SYN ratio {sv.get('syn_ratio', 0):.2f} — consistent with port scanning (T1046)."
        ),
    },
    {
        "technique_id": "T1021",
        "tactic": "Lateral Movement",
        "name": "Remote Services",
        "condition": lambda sv, steps: (
            any(s["stage"] == "Lateral Movement" for s in steps)
            and sv.get("fwd_bwd_ratio", 1.0) > 2.0
        ),
        "evidence": lambda sv, steps: (
            f"Forecast predicts Lateral Movement with forward/backward ratio "
            f"{sv.get('fwd_bwd_ratio', 0):.2f} — consistent with remote service exploitation (T1021)."
        ),
    },
    {
        "technique_id": "T1498",
        "tactic": "Impact",
        "name": "Network Denial of Service",
        "condition": lambda sv, steps: (
            sv.get("mean_packets", 0) > 200 and sv.get("mean_bytes", 0) > 100000
        ),
        "evidence": lambda sv, steps: (
            f"High packet volume ({sv.get('mean_packets', 0):.0f} packets/flow) and "
            f"byte rate ({sv.get('mean_bytes', 0):.0f} bytes/flow) — possible DoS indicator (T1498)."
        ),
    },
    {
        "technique_id": "T1595",
        "tactic": "Reconnaissance",
        "name": "Active Scanning",
        "condition": lambda sv, steps: (
            sv.get("syn_ratio", 0) > 0.6 and sv.get("mean_duration", 1.0) < 0.05
        ),
        "evidence": lambda sv, steps: (
            f"Very short flows (mean duration {sv.get('mean_duration', 0):.4f}s) with "
            f"high SYN ratio ({sv.get('syn_ratio', 0):.2f}) — consistent with active scanning (T1595)."
        ),
    },
]


def map_to_mitre(state_vec: dict, rollout_steps: list) -> List[Dict]:
    """
    Returns list of MITRE ATT&CK technique hits where evidence supports the mapping.
    Never fabricates a technique — returns empty list if no rules fire.
    """
    hits = []
    for rule in RULES:
        try:
            if rule["condition"](state_vec, rollout_steps):
                hits.append({
                    "technique_id": rule["technique_id"],
                    "tactic": rule["tactic"],
                    "name": rule["name"],
                    "evidence": rule["evidence"](state_vec, rollout_steps),
                })
        except Exception:
            continue

    if not hits:
        hits.append({
            "technique_id": "UNKNOWN",
            "tactic": "Unknown",
            "name": "Anomalous / Unknown Activity",
            "evidence": (
                "No specific MITRE technique could be confidently mapped to the observed features. "
                "Activity is flagged as anomalous pending further analysis."
            ),
        })

    return hits
