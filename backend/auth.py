import os
import sqlite3
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, Optional

import bcrypt
import jwt
from fastapi import Depends, Header, HTTPException

from .database import get_connection

ALGORITHM = "HS256"
TOKEN_EXPIRE_HOURS = 24


def hash_secret(plain: str) -> str:
    return bcrypt.hashpw(plain.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def verify_secret(plain: str, hashed: str) -> bool:
    if not plain or not hashed:
        return False
    try:
        return bcrypt.checkpw(plain.encode("utf-8"), hashed.encode("utf-8"))
    except Exception:
        return False


def get_jwt_secret(conn: sqlite3.Connection) -> str:
    env_secret = os.environ.get("KARATE_JWT_SECRET")
    if env_secret:
        return env_secret
    row = conn.execute(
        "SELECT value FROM academy_settings WHERE key = 'jwt_secret'"
    ).fetchone()
    if row and row["value"]:
        return row["value"]
    raise RuntimeError("JWT secret is not initialized in academy_settings")


def create_access_token(
    conn: sqlite3.Connection,
    user_id: int,
    role: str,
    username: str,
    full_name: str,
    token_version: int,
) -> str:
    secret = get_jwt_secret(conn)
    now = datetime.now(timezone.utc)
    payload = {
        "sub": str(user_id),
        "role": role,
        "username": username,
        "full_name": full_name,
        "tv": token_version,
        "iat": now,
        "exp": now + timedelta(hours=TOKEN_EXPIRE_HOURS),
    }
    return jwt.encode(payload, secret, algorithm=ALGORITHM)


def get_current_actor(
    authorization: Optional[str] = Header(None),
) -> Dict[str, Any]:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Authentication required.")

    token = authorization.split(" ", 1)[1].strip()
    conn = get_connection()
    try:
        secret = get_jwt_secret(conn)
        try:
            payload = jwt.decode(token, secret, algorithms=[ALGORITHM])
        except jwt.ExpiredSignatureError:
            raise HTTPException(
                status_code=401, detail="Session expired. Please log in again."
            )
        except jwt.InvalidTokenError:
            raise HTTPException(status_code=401, detail="Invalid authentication token.")

        role = payload.get("role")
        user_id = int(payload.get("sub", 0))
        token_version = int(payload.get("tv", -1))

        if role == "master_admin":
            row = conn.execute(
                "SELECT id, username, full_name, token_version FROM master_admin WHERE id = ?",
                (user_id,),
            ).fetchone()
            if not row or int(row["token_version"]) != token_version:
                raise HTTPException(
                    status_code=401, detail="Session invalidated. Please log in again."
                )
            return {
                "id": int(row["id"]),
                "role": "master_admin",
                "username": row["username"],
                "full_name": row["full_name"],
            }

        if role == "admin":
            row = conn.execute(
                """
                SELECT id, username, full_name, is_active, token_version
                FROM admin_accounts WHERE id = ?
                """,
                (user_id,),
            ).fetchone()
            if not row:
                raise HTTPException(
                    status_code=401, detail="Admin account no longer exists."
                )
            if not row["is_active"]:
                raise HTTPException(
                    status_code=403, detail="Admin account has been disabled."
                )
            if int(row["token_version"]) != token_version:
                raise HTTPException(
                    status_code=401, detail="Session invalidated. Please log in again."
                )
            return {
                "id": int(row["id"]),
                "role": "admin",
                "username": row["username"],
                "full_name": row["full_name"],
            }

        raise HTTPException(status_code=401, detail="Invalid user role.")
    finally:
        conn.close()


def require_any_admin(
    actor: Dict[str, Any] = Depends(get_current_actor),
) -> Dict[str, Any]:
    if actor.get("role") not in ("master_admin", "admin"):
        raise HTTPException(status_code=403, detail="Access denied.")
    return actor


def require_master_admin(
    actor: Dict[str, Any] = Depends(get_current_actor),
) -> Dict[str, Any]:
    if actor.get("role") != "master_admin":
        raise HTTPException(
            status_code=403,
            detail="Forbidden: Master Admin permission is required.",
        )
    return actor
