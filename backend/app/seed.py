"""
Demo data seeder — runs once on first startup to populate admin user + demo dataset
"""
import os
import json
import hashlib
from datetime import datetime, timedelta
import random
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.database import AsyncSessionLocal
from app.db_models import User, Dataset, FlowRecord, StateWindow, StateTransition, MLModel
from app.auth import hash_password


async def seed_demo():
    """Idempotent seeder — only inserts if tables are empty."""
    async with AsyncSessionLocal() as db:
        # Seed admin user
        result = await db.execute(select(User).where(User.username == "admin"))
        if result.scalar_one_or_none() is None:
            admin = User(
                username="admin",
                password_hash=hash_password("admin123"),
                role="Administrator",
            )
            analyst = User(
                username="analyst",
                password_hash=hash_password("analyst123"),
                role="Analyst",
            )
            viewer = User(
                username="viewer",
                password_hash=hash_password("viewer123"),
                role="Viewer",
            )
            db.add_all([admin, analyst, viewer])
            await db.commit()

        # Seed demo dataset
        result = await db.execute(select(Dataset).where(Dataset.filename == "demo_flows.csv"))
        if result.scalar_one_or_none() is None:
            await _seed_demo_flows(db)


async def _seed_demo_flows(db: AsyncSession):
    random.seed(42)
    dataset = Dataset(
        filename="demo_flows.csv",
        source_type="csv",
        file_hash="demo_deterministic_hash_42",
        row_count=1000,
    )
    db.add(dataset)
    await db.flush()

    base_time = datetime(2024, 1, 15, 8, 0, 0)
    flows = []
    for i in range(1000):
        t = base_time + timedelta(seconds=i * 2)
        # First 600 rows: normal/benign traffic
        if i < 600:
            flows.append(FlowRecord(
                dataset_id=dataset.dataset_id,
                timestamp=t,
                src_ip=f"192.168.1.{random.randint(10, 50)}",
                dst_ip=f"10.0.0.{random.randint(1, 10)}",
                src_port=random.randint(1024, 65535),
                dst_port=random.choice([80, 443, 53, 22, 8080]),
                protocol="TCP",
                tcp_flags="ACK",
                bytes_total=random.uniform(500, 5000),
                packets_total=random.randint(5, 50),
                duration=random.uniform(0.1, 2.0),
                iat_mean=random.uniform(0.01, 0.2),
                iat_std=random.uniform(0.001, 0.05),
                iat_max=random.uniform(0.1, 0.5),
                fwd_bytes=random.uniform(200, 3000),
                bwd_bytes=random.uniform(200, 2000),
            ))
        # 600-799: port-scan pattern
        elif i < 800:
            scan_port = 20 + (i - 600)
            flows.append(FlowRecord(
                dataset_id=dataset.dataset_id,
                timestamp=t,
                src_ip="192.168.1.99",
                dst_ip="10.0.0.5",
                src_port=random.randint(1024, 65535),
                dst_port=scan_port,
                protocol="TCP",
                tcp_flags="SYN",
                bytes_total=random.uniform(40, 80),
                packets_total=1,
                duration=0.001,
                iat_mean=0.002,
                iat_std=0.0005,
                iat_max=0.005,
                fwd_bytes=60,
                bwd_bytes=0,
            ))
        # 800-999: lateral movement
        else:
            flows.append(FlowRecord(
                dataset_id=dataset.dataset_id,
                timestamp=t,
                src_ip="10.0.0.5",
                dst_ip=f"10.0.0.{random.randint(1, 20)}",
                src_port=random.randint(1024, 65535),
                dst_port=random.choice([445, 3389, 22, 135]),
                protocol="TCP",
                tcp_flags="SYN-ACK",
                bytes_total=random.uniform(100, 800),
                packets_total=random.randint(2, 10),
                duration=random.uniform(0.05, 0.5),
                iat_mean=0.01,
                iat_std=0.002,
                iat_max=0.03,
                fwd_bytes=random.uniform(50, 400),
                bwd_bytes=random.uniform(50, 400),
            ))

    db.add_all(flows)
    await db.flush()

    # Create chronological state windows (20 windows of 50 flows each)
    windows = []
    labels = ["benign"] * 12 + ["reconnaissance"] * 4 + ["lateral_movement"] * 4
    for wi in range(20):
        start = base_time + timedelta(seconds=wi * 100)
        end = start + timedelta(seconds=100)
        # Build a simple state vector from stats of that window's flows
        window_flows = flows[wi * 50: (wi + 1) * 50]
        vec = {
            "mean_bytes": sum(f.bytes_total for f in window_flows) / 50,
            "mean_packets": sum(f.packets_total for f in window_flows) / 50,
            "syn_ratio": sum(1 for f in window_flows if "SYN" in (f.tcp_flags or "")) / 50,
            "unique_dst_ports": len(set(f.dst_port for f in window_flows)),
            "mean_duration": sum(f.duration for f in window_flows) / 50,
            "mean_iat": sum(f.iat_mean for f in window_flows) / 50,
            "fwd_bwd_ratio": sum(f.fwd_bytes for f in window_flows) / max(1, sum(f.bwd_bytes for f in window_flows)),
            "window_index": wi,
        }
        sw = StateWindow(
            dataset_id=dataset.dataset_id,
            window_start=start,
            window_end=end,
            vector_json=json.dumps(vec),
            label=labels[wi],
            window_index=wi,
        )
        windows.append(sw)
    db.add_all(windows)
    await db.flush()

    # State transitions
    for i in range(len(windows) - 1):
        tr = StateTransition(
            state_id=windows[i].state_id,
            next_state_id=windows[i + 1].state_id,
            label=windows[i + 1].label,
            stage=_label_to_stage(windows[i + 1].label),
        )
        db.add(tr)

    # Seed a pre-trained model record
    model_rec = MLModel(
        version="v1.0-demo",
        architecture="lstm+lr",
        config_hash="demo_config_hash",
        lr_precision=0.87,
        lr_recall=0.82,
        lr_f1=0.845,
        lr_fpr=0.08,
        lstm_precision=0.93,
        lstm_recall=0.91,
        lstm_f1=0.920,
        dataset_hash="demo_deterministic_hash_42",
    )
    db.add(model_rec)
    await db.commit()


def _label_to_stage(label: str) -> str:
    mapping = {
        "benign": "None",
        "reconnaissance": "Reconnaissance",
        "lateral_movement": "Lateral Movement",
        "c2": "Command and Control",
        "exfiltration": "Exfiltration",
    }
    return mapping.get(label, "Unknown")
