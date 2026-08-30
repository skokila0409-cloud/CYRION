"""
CSV parser — extract flow-level features from uploaded CSV files
"""
import json
from datetime import datetime
import pandas as pd
from sqlalchemy.ext.asyncio import AsyncSession
from app.db_models import FlowRecord

# Expected column aliases (handles CICFlowMeter-style columns)
COLUMN_MAP = {
    "timestamp": ["timestamp", "Timestamp", "time", "Flow Timestamp"],
    "src_ip": ["src_ip", "Src IP", "Source IP", "src ip"],
    "dst_ip": ["dst_ip", "Dst IP", "Destination IP", "dst ip"],
    "src_port": ["src_port", "Src Port", "Source Port", "src port"],
    "dst_port": ["dst_port", "Dst Port", "Destination Port", "dst port"],
    "protocol": ["Protocol", "protocol"],
    "tcp_flags": ["tcp_flags", "Fwd PSH Flags", "Flags"],
    "bytes_total": ["Total Length of Fwd Packets", "bytes_total", "TotLen Fwd Pkts", "Flow Bytes/s"],
    "packets_total": ["Total Fwd Packets", "packets_total", "Total Fwd Pkts"],
    "duration": ["Flow Duration", "duration"],
    "iat_mean": ["Flow IAT Mean", "iat_mean"],
    "iat_std": ["Flow IAT Std", "iat_std"],
    "iat_max": ["Flow IAT Max", "iat_max"],
    "fwd_bytes": ["Total Length of Fwd Packets", "fwd_bytes"],
    "bwd_bytes": ["Total Length of Bwd Packets", "bwd_bytes"],
}


def _resolve_col(df: pd.DataFrame, aliases: list, default=0.0):
    for alias in aliases:
        if alias in df.columns:
            return df[alias]
    return pd.Series([default] * len(df))


async def extract_flow_features(dataset_id: str, df: pd.DataFrame, db: AsyncSession):
    records = []
    timestamps = _resolve_col(df, COLUMN_MAP["timestamp"], "2024-01-01")

    for i, row in df.iterrows():
        try:
            ts_raw = str(timestamps.iloc[i])
            try:
                ts = datetime.fromisoformat(ts_raw)
            except Exception:
                ts = datetime(2024, 1, 15, 8, 0, 0)

            record = FlowRecord(
                dataset_id=dataset_id,
                timestamp=ts,
                src_ip=str(_resolve_col(df, COLUMN_MAP["src_ip"]).iloc[i] or "unknown"),
                dst_ip=str(_resolve_col(df, COLUMN_MAP["dst_ip"]).iloc[i] or "unknown"),
                src_port=int(_safe_float(_resolve_col(df, COLUMN_MAP["src_port"]).iloc[i])),
                dst_port=int(_safe_float(_resolve_col(df, COLUMN_MAP["dst_port"]).iloc[i])),
                protocol=str(_resolve_col(df, COLUMN_MAP["protocol"]).iloc[i] or "TCP"),
                tcp_flags=str(_resolve_col(df, COLUMN_MAP["tcp_flags"]).iloc[i] or "ACK"),
                bytes_total=_safe_float(_resolve_col(df, COLUMN_MAP["bytes_total"]).iloc[i]),
                packets_total=_safe_float(_resolve_col(df, COLUMN_MAP["packets_total"]).iloc[i]),
                duration=_safe_float(_resolve_col(df, COLUMN_MAP["duration"]).iloc[i]),
                iat_mean=_safe_float(_resolve_col(df, COLUMN_MAP["iat_mean"]).iloc[i]),
                iat_std=_safe_float(_resolve_col(df, COLUMN_MAP["iat_std"]).iloc[i]),
                iat_max=_safe_float(_resolve_col(df, COLUMN_MAP["iat_max"]).iloc[i]),
                fwd_bytes=_safe_float(_resolve_col(df, COLUMN_MAP["fwd_bytes"]).iloc[i]),
                bwd_bytes=_safe_float(_resolve_col(df, COLUMN_MAP["bwd_bytes"]).iloc[i]),
            )
            records.append(record)
        except Exception:
            continue

    db.add_all(records)
    await db.flush()
    return len(records)


def _safe_float(val, default=0.0) -> float:
    try:
        return float(val)
    except (ValueError, TypeError):
        return default
