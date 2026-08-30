"""
Auth router — login, logout, me
"""
from datetime import timedelta
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from pydantic import BaseModel

from app.database import get_db
from app.db_models import User, AuditLog
from app.auth import verify_password, create_access_token, get_current_user
from app.config import settings

router = APIRouter()


class TokenResponse(BaseModel):
    access_token: str
    token_type: str
    user_id: str
    username: str
    role: str


class UserOut(BaseModel):
    user_id: str
    username: str
    role: str


@router.post("/login", response_model=TokenResponse)
async def login(form: OAuth2PasswordRequestForm = Depends(), db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(User).where(User.username == form.username))
    user = result.scalar_one_or_none()
    if not user or not verify_password(form.password, user.password_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Incorrect username or password")

    token = create_access_token({"sub": user.user_id}, timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES))

    # Audit log
    db.add(AuditLog(user_id=user.user_id, action="login", object_type="session"))
    await db.commit()

    return TokenResponse(
        access_token=token,
        token_type="bearer",
        user_id=user.user_id,
        username=user.username,
        role=user.role,
    )


@router.get("/me", response_model=UserOut)
async def me(current_user: User = Depends(get_current_user)):
    return UserOut(user_id=current_user.user_id, username=current_user.username, role=current_user.role)


@router.post("/logout")
async def logout(current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    db.add(AuditLog(user_id=current_user.user_id, action="logout", object_type="session"))
    await db.commit()
    return {"message": "Logged out"}
