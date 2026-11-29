import os
import sqlite3
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = BASE_DIR / "data"
DB_PATH = Path(os.environ.get("KARATE_DB_PATH", str(DATA_DIR / "karate_academy.db")))


def get_connection() -> sqlite3.Connection:
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(DB_PATH), check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    conn.execute("PRAGMA journal_mode = WAL;")
    return conn


def init_db() -> None:
    conn = get_connection()
    try:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS academy_settings (
                key TEXT PRIMARY KEY,
                value TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS batches (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL UNIQUE,
                description TEXT NOT NULL DEFAULT '',
                default_fee REAL NOT NULL DEFAULT 1500,
                created_at TEXT NOT NULL DEFAULT (datetime('now'))
            );

            CREATE TABLE IF NOT EXISTS students (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                student_code TEXT NOT NULL UNIQUE,
                name TEXT NOT NULL,
                age INTEGER NOT NULL,
                gender TEXT NOT NULL CHECK (gender IN ('Male', 'Female', 'Other')),
                phone TEXT NOT NULL,
                address TEXT NOT NULL DEFAULT '',
                joining_date TEXT NOT NULL,
                batch_id INTEGER REFERENCES batches(id) ON DELETE SET NULL,
                belt_rank TEXT NOT NULL DEFAULT 'White Belt',
                monthly_fee REAL NOT NULL DEFAULT 1500,
                status TEXT NOT NULL DEFAULT 'Active' CHECK (status IN ('Active', 'Inactive')),
                notes TEXT NOT NULL DEFAULT '',
                created_at TEXT NOT NULL DEFAULT (datetime('now'))
            );

            CREATE TABLE IF NOT EXISTS attendance (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
                batch_id INTEGER REFERENCES batches(id) ON DELETE SET NULL,
                date TEXT NOT NULL,
                status TEXT NOT NULL CHECK (status IN ('Present', 'Absent')),
                remarks TEXT NOT NULL DEFAULT '',
                updated_at TEXT NOT NULL DEFAULT (datetime('now')),
                UNIQUE (student_id, date)
            );

            CREATE TABLE IF NOT EXISTS student_monthly_fees (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
                billing_month TEXT NOT NULL,
                fee_amount REAL NOT NULL,
                updated_at TEXT NOT NULL DEFAULT (datetime('now')),
                UNIQUE (student_id, billing_month)
            );

            CREATE TABLE IF NOT EXISTS fee_payments (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                receipt_no TEXT NOT NULL UNIQUE,
                student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
                billing_month TEXT NOT NULL,
                expected_fee REAL NOT NULL,
                amount_paid REAL NOT NULL,
                payment_date TEXT NOT NULL,
                payment_method TEXT NOT NULL DEFAULT 'Cash',
                notes TEXT NOT NULL DEFAULT '',
                created_at TEXT NOT NULL DEFAULT (datetime('now'))
            );

            CREATE TABLE IF NOT EXISTS timetable (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                weekday TEXT NOT NULL CHECK (weekday IN (
                    'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'
                )),
                start_time TEXT NOT NULL,
                end_time TEXT NOT NULL,
                batch_id INTEGER REFERENCES batches(id) ON DELETE SET NULL,
                instructor TEXT NOT NULL,
                session_focus TEXT NOT NULL DEFAULT 'General Karate & Kata',
                room TEXT NOT NULL DEFAULT 'Main Dojo Hall',
                created_at TEXT NOT NULL DEFAULT (datetime('now'))
            );

            CREATE TABLE IF NOT EXISTS class_rules (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                rule_number INTEGER NOT NULL,
                title TEXT NOT NULL,
                description TEXT NOT NULL,
                category TEXT NOT NULL DEFAULT 'Dojo Etiquette',
                is_active INTEGER NOT NULL DEFAULT 1,
                created_at TEXT NOT NULL DEFAULT (datetime('now'))
            );
            """
        )

        # Ensure default empty settings keys exist without inserting any sample data
        default_settings = [
            ("academy_name", "Karate Academy"),
            ("academy_subtitle", ""),
            ("academy_phone", ""),
            ("academy_address", ""),
            ("currency_symbol", "₹"),
        ]
        conn.executemany(
            "INSERT OR IGNORE INTO academy_settings (key, value) VALUES (?, ?)",
            default_settings,
        )
        conn.commit()
    finally:
        conn.close()
