from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.config import get_settings
from app.db import get_db
from app.limiter import limiter
from app.models.schemas import AuthResponse, LoginRequest, UserProfile
from app.security import (
    REFRESH_COOKIE_NAME,
    clear_auth_cookies,
    create_access_token,
    create_refresh_token,
    decode_refresh_token,
    get_current_user,
    set_auth_cookies,
    verify_password,
)
from app.services.audit import write_audit_log

router = APIRouter(prefix="/auth", tags=["Authentication"])
settings = get_settings()


@router.post("/login", response_model=AuthResponse)
@limiter.limit(settings.rate_limit_login)
async def login(
    request: Request,
    response: Response,
    payload: LoginRequest,
    db: AsyncIOMotorDatabase = Depends(get_db),
) -> AuthResponse:
    ip = request.client.host if request.client else None
    email_norm = payload.email.lower().strip()
    user_doc = await db.users.find_one({"email": email_norm})

    if not user_doc or not verify_password(payload.password, user_doc["password_hash"]):
        await write_audit_log(
            db,
            action="auth.login",
            user_email=email_norm,
            role=None,
            ip_address=ip,
            status="failed",
            metadata={"reason": "invalid_credentials"},
        )
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
        )

    if not user_doc.get("is_active", True):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="User account is disabled",
        )

    user = UserProfile(
        id=str(user_doc["_id"]),
        email=user_doc["email"],
        full_name=user_doc["full_name"],
        role=user_doc["role"],
    )

    access_token = create_access_token(user)
    refresh_token, jti, family_id, expires_at = create_refresh_token(user.id)

    await db.refresh_tokens.insert_one({
        "jti": jti,
        "family_id": family_id,
        "user_email": user.email,
        "revoked": False,
        "created_at": datetime.now(timezone.utc),
        "expires_at": expires_at,
    })

    set_auth_cookies(response, access_token, refresh_token)
    await write_audit_log(
        db,
        action="auth.login",
        user_email=user.email,
        role=user.role,
        ip_address=ip,
        status="success",
    )
    return AuthResponse(user=user, message="Login successful")


@router.post("/refresh", response_model=AuthResponse)
async def refresh_session(
    request: Request,
    response: Response,
    db: AsyncIOMotorDatabase = Depends(get_db),
) -> AuthResponse:
    ip = request.client.host if request.client else None
    raw_refresh = request.cookies.get(REFRESH_COOKIE_NAME)
    if not raw_refresh:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Refresh token cookie missing",
        )

    payload = decode_refresh_token(raw_refresh)
    jti = payload.get("jti")
    family_id = payload.get("family_id")

    token_doc = await db.refresh_tokens.find_one({"jti": jti})
    if not token_doc:
        clear_auth_cookies(response)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Refresh token unrecognized",
        )

    if token_doc.get("revoked", False):
        # Reuse detected: revoke entire token family
        await db.refresh_tokens.update_many(
            {"family_id": family_id},
            {"$set": {"revoked": True}},
        )
        clear_auth_cookies(response)
        await write_audit_log(
            db,
            action="auth.refresh_reuse_detected",
            user_email=token_doc.get("user_email"),
            role=None,
            ip_address=ip,
            status="blocked",
            metadata={"family_id": family_id},
        )
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Refresh token has already been rotated",
        )

    user_doc = await db.users.find_one({"email": token_doc["user_email"]})
    if not user_doc or not user_doc.get("is_active", True):
        clear_auth_cookies(response)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User account not available",
        )

    # Rotate refresh token
    await db.refresh_tokens.update_one({"jti": jti}, {"$set": {"revoked": True}})

    user = UserProfile(
        id=str(user_doc["_id"]),
        email=user_doc["email"],
        full_name=user_doc["full_name"],
        role=user_doc["role"],
    )
    new_access = create_access_token(user)
    new_refresh, new_jti, _, new_expires = create_refresh_token(user.id, family_id=family_id)

    await db.refresh_tokens.insert_one({
        "jti": new_jti,
        "family_id": family_id,
        "user_email": user.email,
        "revoked": False,
        "created_at": datetime.now(timezone.utc),
        "expires_at": new_expires,
    })

    set_auth_cookies(response, new_access, new_refresh)
    return AuthResponse(user=user, message="Session refreshed")


@router.post("/logout")
async def logout(
    request: Request,
    response: Response,
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    ip = request.client.host if request.client else None
    raw_refresh = request.cookies.get(REFRESH_COOKIE_NAME)
    user_email = None
    if raw_refresh:
        try:
            payload = decode_refresh_token(raw_refresh)
            jti = payload.get("jti")
            doc = await db.refresh_tokens.find_one_and_update(
                {"jti": jti},
                {"$set": {"revoked": True}},
            )
            if doc:
                user_email = doc.get("user_email")
        except HTTPException:
            pass

    clear_auth_cookies(response)
    await write_audit_log(
        db,
        action="auth.logout",
        user_email=user_email,
        role=None,
        ip_address=ip,
        status="success",
    )
    return {"message": "Logged out"}


@router.get("/me", response_model=UserProfile)
async def me(current_user: UserProfile = Depends(get_current_user)) -> UserProfile:
    return current_user
