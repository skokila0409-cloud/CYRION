"""
Application configuration — pydantic-settings reads from .env
"""
from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    SECRET_KEY: str = "cyrion-super-secret-jwt-key-change-in-production-2024"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60
    DATABASE_URL: str = "sqlite+aiosqlite:///./cyrion.db"
    UPLOAD_DIR: str = "uploads"
    MAX_UPLOAD_MB: int = 50
    DEMO_SEED_ENABLED: bool = True

    class Config:
        env_file = ".env"


settings = Settings()
