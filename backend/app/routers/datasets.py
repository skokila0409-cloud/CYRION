"""
Datasets router — CSV/PCAP upload, validation, list
"""
import os
import hashlib
import shutil
from typing import Optional
from fastapi import APIRouter, Depends, UploadFile, File, HTTPException, BackgroundTasks
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from pydantic import BaseModel

from app.database import get_db
from app.db_models import User, Dataset, AuditLog
from app.auth import get_current_user
from app.config import settings

router = APIRouter()

ALLOWED_TYPES = {
    "csv": ["text/csv", "application/csv", "text/plain"],
    "pcap": ["application/vnd.tcpdump.pcap", "application/octet-stream", "application/x-pcap"],
}
MAX_BYTES = settings.MAX_UPLOAD_MB * 1024 * 1024


class DatasetOut(BaseModel):
    dataset_id: str
    filename: str
    source_type: str
    file_hash: str
    row_count: int
    uploaded_at: str


@router.get("/", response_model=list[DatasetOut])
async def list_datasets(db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    result = await db.execute(select(Dataset).order_by(Dataset.uploaded_at.desc()))
    datasets = result.scalars().all()
    return [DatasetOut(
        dataset_id=d.dataset_id,
        filename=d.filename,
        source_type=d.source_type,
        file_hash=d.file_hash,
        row_count=d.row_count,
        uploaded_at=d.uploaded_at.isoformat(),
    ) for d in datasets]


@router.post("/upload/csv")
async def upload_csv(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _validate_filename(file.filename, "csv")
    content = await file.read()
    if len(content) > MAX_BYTES:
        raise HTTPException(status_code=413, detail=f"File exceeds {settings.MAX_UPLOAD_MB}MB limit")

    file_hash = hashlib.sha256(content).hexdigest()
    save_path = _safe_save(file.filename, content)

    # Parse CSV
    import pandas as pd
    import io
    try:
        df = pd.read_csv(io.StringIO(content.decode("utf-8", errors="replace")))
    except Exception as e:
        raise HTTPException(status_code=422, detail=f"CSV parse error: {e}")

    dataset = Dataset(
        filename=file.filename,
        source_type="csv",
        file_hash=file_hash,
        row_count=len(df),
    )
    db.add(dataset)
    await db.flush()

    # Background: extract features and build state windows
    background_tasks.add_task(_process_csv, dataset.dataset_id, df, db._get_party())

    db.add(AuditLog(user_id=current_user.user_id, action="upload_csv", object_id=dataset.dataset_id, object_type="dataset"))
    await db.commit()
    return {"dataset_id": dataset.dataset_id, "filename": file.filename, "row_count": len(df), "file_hash": file_hash}


@router.post("/upload/pcap")
async def upload_pcap(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _validate_filename(file.filename, "pcap")
    content = await file.read()
    if len(content) > MAX_BYTES:
        raise HTTPException(status_code=413, detail=f"File exceeds {settings.MAX_UPLOAD_MB}MB limit")

    file_hash = hashlib.sha256(content).hexdigest()
    save_path = _safe_save(file.filename, content)

    dataset = Dataset(
        filename=file.filename,
        source_type="pcap",
        file_hash=file_hash,
        row_count=0,
    )
    db.add(dataset)
    await db.flush()
    background_tasks.add_task(_process_pcap, dataset.dataset_id, save_path)

    db.add(AuditLog(user_id=current_user.user_id, action="upload_pcap", object_id=dataset.dataset_id, object_type="dataset"))
    await db.commit()
    return {"dataset_id": dataset.dataset_id, "filename": file.filename, "file_hash": file_hash, "status": "processing"}


def _validate_filename(filename: str, expected_ext: str):
    if not filename:
        raise HTTPException(status_code=400, detail="No filename provided")
    # Path traversal guard
    safe_name = os.path.basename(filename)
    if safe_name != filename.replace("\\", "/").split("/")[-1]:
        raise HTTPException(status_code=400, detail="Invalid filename")
    ext = safe_name.rsplit(".", 1)[-1].lower()
    if ext not in ("csv", "pcap", "cap"):
        raise HTTPException(status_code=415, detail=f"Unsupported file type: .{ext}")
    if expected_ext == "pcap" and ext not in ("pcap", "cap"):
        raise HTTPException(status_code=415, detail="Expected PCAP file")
    if expected_ext == "csv" and ext != "csv":
        raise HTTPException(status_code=415, detail="Expected CSV file")


def _safe_save(filename: str, content: bytes) -> str:
    os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
    safe_name = os.path.basename(filename)
    save_path = os.path.join(settings.UPLOAD_DIR, safe_name)
    with open(save_path, "wb") as f:
        f.write(content)
    return save_path


async def _process_csv(dataset_id: str, df, session_factory):
    """Background task: extract flow features and build state windows."""
    from ingestion.csv_parser import extract_flow_features
    from state_model.window_builder import build_windows
    async with session_factory() as db:
        await extract_flow_features(dataset_id, df, db)
        await build_windows(dataset_id, db)
        await db.commit()


async def _process_pcap(dataset_id: str, pcap_path: str):
    """Background task: parse PCAP, extract packet features."""
    from ingestion.pcap_parser import extract_packet_features
    from app.database import AsyncSessionLocal
    async with AsyncSessionLocal() as db:
        await extract_packet_features(dataset_id, pcap_path, db)
        await db.commit()
