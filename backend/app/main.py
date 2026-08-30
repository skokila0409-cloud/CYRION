"""
CYRION FastAPI Application — Main entrypoint
"""
import os
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.database import init_db
from app.routers import auth, datasets, forecast, explain, mitre, audit, state, models as model_router


@asynccontextmanager
async def lifespan(app: FastAPI):
    # On startup: initialize DB and seed demo data
    await init_db()
    yield
    # On shutdown: nothing needed


app = FastAPI(
    title="CYRION API",
    description="Predictive Network Security Testing Console — See the attack before it happens.",
    version="1.0.0",
    lifespan=lifespan,
)

# CORS for local Next.js dev
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Ensure upload directory exists
os.makedirs("uploads", exist_ok=True)

# Routers
app.include_router(auth.router, prefix="/api/auth", tags=["auth"])
app.include_router(datasets.router, prefix="/api/datasets", tags=["datasets"])
app.include_router(state.router, prefix="/api/state", tags=["state"])
app.include_router(model_router.router, prefix="/api/models", tags=["models"])
app.include_router(forecast.router, prefix="/api/forecast", tags=["forecast"])
app.include_router(explain.router, prefix="/api/explain", tags=["explainability"])
app.include_router(mitre.router, prefix="/api/mitre", tags=["mitre"])
app.include_router(audit.router, prefix="/api/audit", tags=["audit"])


@app.get("/api/health")
async def health():
    return {"status": "online", "app": "CYRION", "version": "1.0.0"}
