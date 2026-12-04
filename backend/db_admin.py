import base64
import json
import shutil
import sqlite3
import tempfile
from datetime import datetime
from pathlib import Path
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import FileResponse
from pydantic import BaseModel
from starlette.background import BackgroundTask

from . import database as db_mod
from .auth import require_master_admin

router = APIRouter()

TRACKED_TABLES = [
    ("students", "Students"),
    ("batches", "Batches"),
    ("attendance", "Attendance Records"),
    ("fee_payments", "Fee Payments"),
    ("timetable", "Timetable Slots"),
    ("class_rules", "Class Rules"),
    ("kata_scores", "Kata Scorecards"),
    ("kumite_matches", "Kumite Matches"),
    ("tournaments", "Tournaments"),
    ("tournament_participants", "Tournament Entries"),
    ("tournament_matches", "Tournament Bouts"),
    ("tournament_history", "Tournament History"),
    ("admin_accounts", "Admin Accounts"),
]


class DatabaseRestoreRequest(BaseModel):
    backup_filename: Optional[str] = None
    filename: Optional[str] = None
    content_base64: Optional[str] = None


def _backups_dir() -> Path:
    bdir = db_mod.DB_PATH.parent / "backups"
    bdir.mkdir(parents=True, exist_ok=True)
    return bdir


def _validate_backup_filename(filename: str) -> Path:
    if (
        not filename
        or Path(filename).name != filename
        or ".." in filename
        or not (filename.endswith(".db") or filename.endswith(".json"))
    ):
        raise HTTPException(status_code=400, detail="Invalid backup filename.")
    return _backups_dir() / filename


def _format_size(num_bytes: int) -> str:
    if num_bytes < 1024:
        return f"{num_bytes} B"
    if num_bytes < 1024 * 1024:
        return f"{num_bytes / 1024:.1f} KB"
    return f"{num_bytes / (1024 * 1024):.2f} MB"


def _snapshot_sqlite_to(target_path: Path) -> None:
    """Create a consistent SQLite snapshot using the sqlite3 backup API."""
    target_path.parent.mkdir(parents=True, exist_ok=True)
    src = sqlite3.connect(str(db_mod.DB_PATH), timeout=10.0)
    dst = sqlite3.connect(str(target_path), timeout=10.0)
    try:
        src.backup(dst)
    finally:
        dst.close()
        src.close()


def _export_postgres_json_to(target_path: Path) -> None:
    target_path.parent.mkdir(parents=True, exist_ok=True)
    conn = db_mod.get_connection()
    dump: Dict[str, Any] = {
        "exported_at": datetime.now().isoformat(),
        "engine": "postgresql",
        "tables": {},
    }
    try:
        for tbl, _ in TRACKED_TABLES:
            rows = conn.execute(f"SELECT * FROM public.{tbl} ORDER BY id ASC" if tbl != "academy_settings" else f"SELECT * FROM public.{tbl}").fetchall()
            dump["tables"][tbl] = [dict(r) for r in rows]
    finally:
        conn.close()
    target_path.write_text(json.dumps(dump, indent=2, default=str), encoding="utf-8")


def _validate_sqlite_candidate(candidate_path: Path) -> None:
    if not candidate_path.exists() or candidate_path.stat().st_size < 100:
        raise HTTPException(status_code=400, detail="Uploaded file is empty or too small.")

    with candidate_path.open("rb") as f:
        header = f.read(16)
    if header != b"SQLite format 3\x00":
        raise HTTPException(
            status_code=400,
            detail="Invalid database file. Please select a valid SQLite (.db) backup file.",
        )

    check_conn = sqlite3.connect(str(candidate_path), timeout=5.0)
    try:
        integrity = check_conn.execute("PRAGMA integrity_check;").fetchone()
        if not integrity or str(integrity[0]).lower() != "ok":
            raise HTTPException(
                status_code=400,
                detail="Database integrity check failed. Restore aborted.",
            )
        tables = {
            r[0]
            for r in check_conn.execute(
                "SELECT name FROM sqlite_master WHERE type='table'"
            ).fetchall()
        }
        required = {"master_admin", "academy_settings", "students"}
        missing = required - tables
        if missing:
            raise HTTPException(
                status_code=400,
                detail=f"Not a Karate Academy database backup (missing core tables: {', '.join(sorted(missing))}).",
            )
    except sqlite3.DatabaseError as exc:
        raise HTTPException(status_code=400, detail=f"Corrupt SQLite file: {exc}")
    finally:
        check_conn.close()


def _collect_status() -> Dict[str, Any]:
    pg_mode = db_mod.is_postgres_mode()
    db_path = db_mod.DB_PATH
    conn = db_mod.get_connection()

    try:
        table_counts: List[Dict[str, Any]] = []
        if pg_mode:
            journal_mode = "PostgreSQL MVCC (Supabase)"
            existing_tables = {
                r["table_name"]
                for r in conn.execute(
                    "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public'"
                ).fetchall()
            }
            for tbl, label in TRACKED_TABLES:
                cnt = int(conn.execute(f"SELECT COUNT(*) AS c FROM public.{tbl}").fetchone()["c"]) if tbl in existing_tables else 0
                table_counts.append({"table": tbl, "label": label, "count": cnt})
            size_row = conn.execute("SELECT pg_database_size(current_database()) AS sz").fetchone()
            size_bytes = int(size_row["sz"]) if size_row else 0
            exists = True
            last_modified = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
            db_file_display = "Supabase PostgreSQL"
            db_target_display = db_mod.get_safe_db_target()
        else:
            exists = db_path.exists()
            stat = db_path.stat() if exists else None
            size_bytes = int(stat.st_size) if stat else 0
            last_modified = (
                datetime.fromtimestamp(stat.st_mtime).strftime("%Y-%m-%d %H:%M:%S")
                if stat
                else ""
            )
            journal_mode = str(conn.execute("PRAGMA journal_mode;").fetchone()[0])
            existing_tables = {
                r[0]
                for r in conn.execute(
                    "SELECT name FROM sqlite_master WHERE type='table'"
                ).fetchall()
            }
            for tbl, label in TRACKED_TABLES:
                cnt = int(conn.execute(f"SELECT COUNT(*) FROM {tbl}").fetchone()[0]) if tbl in existing_tables else 0
                table_counts.append({"table": tbl, "label": label, "count": cnt})
            db_file_display = db_path.name
            db_target_display = str(db_path)
    finally:
        conn.close()

    bdir = _backups_dir()
    backups: List[Dict[str, Any]] = []
    for p in sorted(
        [x for x in bdir.iterdir() if x.is_file() and x.suffix in (".db", ".json")],
        key=lambda x: x.stat().st_mtime,
        reverse=True,
    ):
        pst = p.stat()
        backups.append(
            {
                "filename": p.name,
                "size_bytes": int(pst.st_size),
                "size_display": _format_size(int(pst.st_size)),
                "created_at": datetime.fromtimestamp(pst.st_mtime).strftime(
                    "%Y-%m-%d %H:%M:%S"
                ),
            }
        )

    return {
        "engine": db_mod.get_db_engine_name(),
        "database_file": db_file_display,
        "database_path": db_target_display,
        "exists": exists,
        "size_bytes": size_bytes,
        "size_display": _format_size(size_bytes),
        "last_modified": last_modified,
        "journal_mode": journal_mode,
        "table_counts": table_counts,
        "backups": backups,
    }


@router.get("/api/database/status")
def get_database_status(
    actor: Dict[str, Any] = Depends(require_master_admin),
) -> Dict[str, Any]:
    return _collect_status()


@router.post("/api/database/backups", status_code=201)
def create_database_backup(
    actor: Dict[str, Any] = Depends(require_master_admin),
) -> Dict[str, Any]:
    stamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    if db_mod.is_postgres_mode():
        target = _backups_dir() / f"karate_academy_{stamp}.json"
        if target.exists():
            target = _backups_dir() / f"karate_academy_{datetime.now().strftime('%Y%m%d_%H%M%S_%f')}.json"
        _export_postgres_json_to(target)
    else:
        target = _backups_dir() / f"karate_academy_{stamp}.db"
        if target.exists():
            target = _backups_dir() / f"karate_academy_{datetime.now().strftime('%Y%m%d_%H%M%S_%f')}.db"
        _snapshot_sqlite_to(target)

    st = target.stat()
    return {
        "message": f"Backup created: {target.name}",
        "backup": {
            "filename": target.name,
            "size_bytes": int(st.st_size),
            "size_display": _format_size(int(st.st_size)),
            "created_at": datetime.fromtimestamp(st.st_mtime).strftime(
                "%Y-%m-%d %H:%M:%S"
            ),
        },
        "status": _collect_status(),
    }


@router.get("/api/database/download")
def download_database(
    filename: Optional[str] = Query(None),
    actor: Dict[str, Any] = Depends(require_master_admin),
):
    if filename:
        target = _validate_backup_filename(filename)
        if not target.exists():
            raise HTTPException(status_code=404, detail="Backup file not found.")
        media = "application/json" if target.suffix == ".json" else "application/x-sqlite3"
        return FileResponse(str(target), media_type=media, filename=target.name)

    tmp_dir = Path(tempfile.mkdtemp(prefix="karate_dl_"))
    stamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    if db_mod.is_postgres_mode():
        dl_name = f"karate_academy_backup_{stamp}.json"
        tmp_file = tmp_dir / dl_name
        _export_postgres_json_to(tmp_file)
        media = "application/json"
    else:
        dl_name = f"karate_academy_backup_{stamp}.db"
        tmp_file = tmp_dir / dl_name
        _snapshot_sqlite_to(tmp_file)
        media = "application/x-sqlite3"

    return FileResponse(
        str(tmp_file),
        media_type=media,
        filename=dl_name,
        background=BackgroundTask(lambda: shutil.rmtree(tmp_dir, ignore_errors=True)),
    )


@router.delete("/api/database/backups/{filename}")
def delete_database_backup(
    filename: str,
    actor: Dict[str, Any] = Depends(require_master_admin),
) -> Dict[str, Any]:
    target = _validate_backup_filename(filename)
    if not target.exists():
        raise HTTPException(status_code=404, detail="Backup file not found.")
    target.unlink()
    return {"message": f"Deleted backup {filename}", "status": _collect_status()}


@router.post("/api/database/restore")
def restore_database(
    payload: DatabaseRestoreRequest,
    actor: Dict[str, Any] = Depends(require_master_admin),
) -> Dict[str, Any]:
    if db_mod.is_postgres_mode():
        raise HTTPException(
            status_code=400,
            detail="Point-in-time restore is managed via Supabase Dashboard when using PostgreSQL.",
        )

    tmp_dir: Optional[Path] = None
    try:
        if payload.backup_filename:
            source_path = _validate_backup_filename(payload.backup_filename)
            if not source_path.exists():
                raise HTTPException(status_code=404, detail="Selected backup file not found.")
        elif payload.content_base64:
            raw_b64 = payload.content_base64.strip()
            if "," in raw_b64 and raw_b64.startswith("data:"):
                raw_b64 = raw_b64.split(",", 1)[1]
            try:
                decoded = base64.b64decode(raw_b64, validate=True)
            except Exception:
                raise HTTPException(status_code=400, detail="Invalid base64 database file.")
            if len(decoded) > 50 * 1024 * 1024:
                raise HTTPException(status_code=400, detail="Database file exceeds 50 MB limit.")
            tmp_dir = Path(tempfile.mkdtemp(prefix="karate_restore_"))
            source_path = tmp_dir / "upload_restore.db"
            source_path.write_bytes(decoded)
        else:
            raise HTTPException(
                status_code=400,
                detail="Provide either a saved backup filename or an uploaded .db file.",
            )

        _validate_sqlite_candidate(source_path)

        stamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        safety_path = _backups_dir() / f"pre_restore_{stamp}.db"
        _snapshot_sqlite_to(safety_path)

        # Checkpoint & switch out of WAL temporarily before overwriting SQLite cleanly
        live_conn = sqlite3.connect(str(db_mod.DB_PATH), timeout=10.0)
        try:
            live_conn.execute("PRAGMA wal_checkpoint(TRUNCATE);")
            live_conn.execute("PRAGMA journal_mode = DELETE;")
            live_conn.commit()
        finally:
            live_conn.close()

        for sidecar in ("-wal", "-shm"):
            sc = Path(f"{db_mod.DB_PATH}{sidecar}")
            if sc.exists():
                try:
                    sc.unlink()
                except OSError:
                    pass

        shutil.copy2(str(source_path), str(db_mod.DB_PATH))
        db_mod.init_db()

        return {
            "message": f"Database restored successfully (safety backup saved as {safety_path.name}).",
            "safety_backup": safety_path.name,
            "status": _collect_status(),
        }
    finally:
        if tmp_dir is not None:
            shutil.rmtree(tmp_dir, ignore_errors=True)
