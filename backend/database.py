import os
import secrets
import sqlite3
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = BASE_DIR / "data"
DB_PATH = Path(os.environ.get("KARATE_DB_PATH", str(DATA_DIR / "karate_academy.db")))

AUDIT_TABLES = [
    "batches",
    "students",
    "attendance",
    "fee_payments",
    "timetable",
    "class_rules",
    "kata_scores",
    "kumite_matches",
    "tournaments",
    "tournament_participants",
    "tournament_matches",
]

AUDIT_COLUMNS = [
    ("created_by_role", "TEXT NOT NULL DEFAULT ''"),
    ("created_by_id", "INTEGER"),
    ("created_by_name", "TEXT NOT NULL DEFAULT ''"),
    ("updated_by_role", "TEXT NOT NULL DEFAULT ''"),
    ("updated_by_id", "INTEGER"),
    ("updated_by_name", "TEXT NOT NULL DEFAULT ''"),
]


def get_connection() -> sqlite3.Connection:
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(DB_PATH), check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    conn.execute("PRAGMA journal_mode = WAL;")
    return conn


def _ensure_extra_columns(conn: sqlite3.Connection) -> None:
    """Safely add new optional columns to existing tables without losing data."""
    stu_cols = {
        row["name"]
        for row in conn.execute("PRAGMA table_info(students)").fetchall()
    }
    if "photo_url" not in stu_cols:
        conn.execute("ALTER TABLE students ADD COLUMN photo_url TEXT NOT NULL DEFAULT '';")


def _ensure_audit_columns(conn: sqlite3.Connection) -> None:
    """Safely add created_by / updated_by audit columns to existing tables without losing data."""
    for table in AUDIT_TABLES:
        existing_cols = {
            row["name"]
            for row in conn.execute(f"PRAGMA table_info({table})").fetchall()
        }
        for col_name, col_def in AUDIT_COLUMNS:
            if col_name not in existing_cols:
                conn.execute(f"ALTER TABLE {table} ADD COLUMN {col_name} {col_def};")


def init_db() -> None:
    conn = get_connection()
    try:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS academy_settings (
                key TEXT PRIMARY KEY,
                value TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS master_admin (
                id INTEGER PRIMARY KEY CHECK (id = 1),
                username TEXT NOT NULL UNIQUE,
                full_name TEXT NOT NULL DEFAULT 'Master Admin',
                password_hash TEXT NOT NULL,
                recovery_key_hash TEXT NOT NULL,
                token_version INTEGER NOT NULL DEFAULT 1,
                last_login_at TEXT NOT NULL DEFAULT '',
                created_at TEXT NOT NULL DEFAULT (datetime('now')),
                updated_at TEXT NOT NULL DEFAULT (datetime('now'))
            );

            CREATE TABLE IF NOT EXISTS admin_accounts (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                username TEXT NOT NULL UNIQUE,
                full_name TEXT NOT NULL,
                password_hash TEXT NOT NULL,
                recovery_key_hash TEXT NOT NULL DEFAULT '',
                is_active INTEGER NOT NULL DEFAULT 1,
                token_version INTEGER NOT NULL DEFAULT 1,
                created_by_master_id INTEGER REFERENCES master_admin(id) ON DELETE SET NULL,
                last_login_at TEXT NOT NULL DEFAULT '',
                created_at TEXT NOT NULL DEFAULT (datetime('now')),
                updated_at TEXT NOT NULL DEFAULT (datetime('now'))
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
                photo_url TEXT NOT NULL DEFAULT '',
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

            CREATE TABLE IF NOT EXISTS kata_scores (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
                competition_name TEXT NOT NULL,
                kata_name TEXT NOT NULL DEFAULT '',
                age_category TEXT NOT NULL,
                belt_category TEXT NOT NULL,
                round_number TEXT NOT NULL,
                judge1 REAL NOT NULL,
                judge2 REAL NOT NULL,
                judge3 REAL NOT NULL,
                judge4 REAL NOT NULL,
                judge5 REAL NOT NULL,
                highest_score REAL NOT NULL,
                lowest_score REAL NOT NULL,
                final_score REAL NOT NULL,
                scoring_method TEXT NOT NULL DEFAULT 'drop_high_low_sum',
                notes TEXT NOT NULL DEFAULT '',
                event_date TEXT NOT NULL DEFAULT (date('now')),
                created_at TEXT NOT NULL DEFAULT (datetime('now'))
            );

            CREATE TABLE IF NOT EXISTS kumite_matches (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                competition_name TEXT NOT NULL,
                category TEXT NOT NULL DEFAULT '',
                round_number TEXT NOT NULL,
                red_student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
                blue_student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
                red_score INTEGER NOT NULL DEFAULT 0,
                blue_score INTEGER NOT NULL DEFAULT 0,
                red_yuko INTEGER NOT NULL DEFAULT 0,
                red_wazaari INTEGER NOT NULL DEFAULT 0,
                red_ippon INTEGER NOT NULL DEFAULT 0,
                blue_yuko INTEGER NOT NULL DEFAULT 0,
                blue_wazaari INTEGER NOT NULL DEFAULT 0,
                blue_ippon INTEGER NOT NULL DEFAULT 0,
                red_penalties INTEGER NOT NULL DEFAULT 0,
                blue_penalties INTEGER NOT NULL DEFAULT 0,
                senshu TEXT NOT NULL DEFAULT 'None' CHECK (senshu IN ('None', 'Red', 'Blue')),
                duration_seconds INTEGER NOT NULL DEFAULT 120,
                elapsed_seconds INTEGER NOT NULL DEFAULT 0,
                winner_corner TEXT NOT NULL DEFAULT 'Draw' CHECK (winner_corner IN ('Red', 'Blue', 'Draw')),
                win_reason TEXT NOT NULL DEFAULT 'Points',
                match_date TEXT NOT NULL DEFAULT (date('now')),
                notes TEXT NOT NULL DEFAULT '',
                created_at TEXT NOT NULL DEFAULT (datetime('now'))
            );

            CREATE TABLE IF NOT EXISTS tournaments (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                tournament_type TEXT NOT NULL CHECK (tournament_type IN ('Weekly', 'Monthly')),
                scheduled_date TEXT NOT NULL,
                pairing_mode TEXT NOT NULL DEFAULT 'random' CHECK (pairing_mode IN ('random', 'manual')),
                status TEXT NOT NULL DEFAULT 'Draft' CHECK (status IN ('Draft', 'Active', 'Completed')),
                is_enabled INTEGER NOT NULL DEFAULT 1,
                is_published INTEGER NOT NULL DEFAULT 1,
                match_duration_seconds INTEGER NOT NULL DEFAULT 120,
                winning_gap INTEGER NOT NULL DEFAULT 8,
                max_penalties INTEGER NOT NULL DEFAULT 4,
                use_senshu INTEGER NOT NULL DEFAULT 1,
                champion_student_id INTEGER REFERENCES students(id) ON DELETE SET NULL,
                notes TEXT NOT NULL DEFAULT '',
                created_at TEXT NOT NULL DEFAULT (datetime('now')),
                updated_at TEXT NOT NULL DEFAULT (datetime('now'))
            );

            CREATE TABLE IF NOT EXISTS tournament_categories (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                tournament_id INTEGER NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
                name TEXT NOT NULL,
                age_group TEXT NOT NULL DEFAULT 'All Ages',
                min_age INTEGER NOT NULL DEFAULT 0,
                max_age INTEGER NOT NULL DEFAULT 100,
                gender TEXT NOT NULL DEFAULT 'All' CHECK (gender IN ('All', 'Male', 'Female', 'Other')),
                belt_group TEXT NOT NULL DEFAULT 'All Belts',
                status TEXT NOT NULL DEFAULT 'Open' CHECK (status IN ('Open', 'Bracket Generated', 'Completed')),
                champion_student_id INTEGER REFERENCES students(id) ON DELETE SET NULL,
                created_at TEXT NOT NULL DEFAULT (datetime('now'))
            );

            CREATE TABLE IF NOT EXISTS tournament_participants (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                tournament_id INTEGER NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
                category_id INTEGER REFERENCES tournament_categories(id) ON DELETE SET NULL,
                student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
                seed_order INTEGER NOT NULL DEFAULT 0,
                status TEXT NOT NULL DEFAULT 'Active' CHECK (status IN ('Active', 'Eliminated', 'Champion')),
                age_group TEXT NOT NULL DEFAULT '',
                gender TEXT NOT NULL DEFAULT '',
                belt_rank TEXT NOT NULL DEFAULT '',
                registered_at TEXT NOT NULL DEFAULT (datetime('now')),
                UNIQUE (tournament_id, student_id)
            );

            CREATE TABLE IF NOT EXISTS tournament_rounds (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                tournament_id INTEGER NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
                category_id INTEGER REFERENCES tournament_categories(id) ON DELETE SET NULL,
                round_number INTEGER NOT NULL,
                round_name TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'In Progress', 'Completed')),
                created_at TEXT NOT NULL DEFAULT (datetime('now'))
            );

            CREATE TABLE IF NOT EXISTS tournament_matches (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                tournament_id INTEGER NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
                category_id INTEGER REFERENCES tournament_categories(id) ON DELETE SET NULL,
                round_id INTEGER NOT NULL REFERENCES tournament_rounds(id) ON DELETE CASCADE,
                round_number INTEGER NOT NULL,
                match_order INTEGER NOT NULL DEFAULT 0,
                bracket_slot TEXT NOT NULL DEFAULT '',
                next_match_id INTEGER REFERENCES tournament_matches(id) ON DELETE SET NULL,
                next_corner TEXT NOT NULL DEFAULT '' CHECK (next_corner IN ('', 'Red', 'Blue')),
                red_student_id INTEGER REFERENCES students(id) ON DELETE SET NULL,
                blue_student_id INTEGER REFERENCES students(id) ON DELETE SET NULL,
                winner_student_id INTEGER REFERENCES students(id) ON DELETE SET NULL,
                loser_student_id INTEGER REFERENCES students(id) ON DELETE SET NULL,
                winner_corner TEXT NOT NULL DEFAULT 'None' CHECK (winner_corner IN ('None', 'Red', 'Blue')),
                win_reason TEXT NOT NULL DEFAULT '',
                is_bye INTEGER NOT NULL DEFAULT 0,
                status TEXT NOT NULL DEFAULT 'Scheduled' CHECK (status IN ('Scheduled', 'Live', 'Completed', 'Bye')),
                confirmed_at TEXT NOT NULL DEFAULT '',
                created_at TEXT NOT NULL DEFAULT (datetime('now'))
            );

            CREATE TABLE IF NOT EXISTS tournament_match_scores (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                match_id INTEGER NOT NULL UNIQUE REFERENCES tournament_matches(id) ON DELETE CASCADE,
                red_score INTEGER NOT NULL DEFAULT 0,
                blue_score INTEGER NOT NULL DEFAULT 0,
                red_yuko INTEGER NOT NULL DEFAULT 0,
                red_wazaari INTEGER NOT NULL DEFAULT 0,
                red_ippon INTEGER NOT NULL DEFAULT 0,
                blue_yuko INTEGER NOT NULL DEFAULT 0,
                blue_wazaari INTEGER NOT NULL DEFAULT 0,
                blue_ippon INTEGER NOT NULL DEFAULT 0,
                red_penalties INTEGER NOT NULL DEFAULT 0,
                blue_penalties INTEGER NOT NULL DEFAULT 0,
                senshu TEXT NOT NULL DEFAULT 'None' CHECK (senshu IN ('None', 'Red', 'Blue')),
                duration_seconds INTEGER NOT NULL DEFAULT 120,
                elapsed_seconds INTEGER NOT NULL DEFAULT 0,
                notes TEXT NOT NULL DEFAULT '',
                updated_at TEXT NOT NULL DEFAULT (datetime('now'))
            );

            CREATE TABLE IF NOT EXISTS tournament_match_results (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                match_id INTEGER NOT NULL REFERENCES tournament_matches(id) ON DELETE CASCADE,
                tournament_id INTEGER NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
                winner_student_id INTEGER REFERENCES students(id) ON DELETE SET NULL,
                loser_student_id INTEGER REFERENCES students(id) ON DELETE SET NULL,
                winner_corner TEXT NOT NULL CHECK (winner_corner IN ('Red', 'Blue')),
                red_score INTEGER NOT NULL DEFAULT 0,
                blue_score INTEGER NOT NULL DEFAULT 0,
                win_reason TEXT NOT NULL DEFAULT 'Points',
                is_correction INTEGER NOT NULL DEFAULT 0,
                correction_reason TEXT NOT NULL DEFAULT '',
                previous_summary TEXT NOT NULL DEFAULT '',
                confirmed_by_role TEXT NOT NULL DEFAULT '',
                confirmed_by_id INTEGER,
                confirmed_by_name TEXT NOT NULL DEFAULT '',
                created_at TEXT NOT NULL DEFAULT (datetime('now'))
            );

            CREATE TABLE IF NOT EXISTS tournament_leaderboard (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
                tournament_type TEXT NOT NULL CHECK (tournament_type IN ('Weekly', 'Monthly', 'Overall')),
                tournaments_played INTEGER NOT NULL DEFAULT 0,
                championships_won INTEGER NOT NULL DEFAULT 0,
                matches_played INTEGER NOT NULL DEFAULT 0,
                matches_won INTEGER NOT NULL DEFAULT 0,
                matches_lost INTEGER NOT NULL DEFAULT 0,
                total_points_scored INTEGER NOT NULL DEFAULT 0,
                ranking_points INTEGER NOT NULL DEFAULT 0,
                current_rank INTEGER NOT NULL DEFAULT 0,
                last_win_date TEXT NOT NULL DEFAULT '',
                updated_at TEXT NOT NULL DEFAULT (datetime('now')),
                UNIQUE (student_id, tournament_type)
            );

            CREATE TABLE IF NOT EXISTS tournament_history (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                tournament_id INTEGER NOT NULL UNIQUE REFERENCES tournaments(id) ON DELETE CASCADE,
                tournament_name TEXT NOT NULL,
                tournament_type TEXT NOT NULL CHECK (tournament_type IN ('Weekly', 'Monthly')),
                scheduled_date TEXT NOT NULL,
                participant_count INTEGER NOT NULL DEFAULT 0,
                matches_completed INTEGER NOT NULL DEFAULT 0,
                champion_student_id INTEGER REFERENCES students(id) ON DELETE SET NULL,
                champion_name TEXT NOT NULL DEFAULT '',
                runner_up_student_id INTEGER REFERENCES students(id) ON DELETE SET NULL,
                runner_up_name TEXT NOT NULL DEFAULT '',
                is_published INTEGER NOT NULL DEFAULT 1,
                completed_at TEXT NOT NULL DEFAULT '',
                updated_at TEXT NOT NULL DEFAULT (datetime('now'))
            );
            """
        )

        _ensure_extra_columns(conn)
        _ensure_audit_columns(conn)

        # Ensure default empty settings keys & JWT secret exist without inserting sample data
        default_settings = [
            ("academy_name", "Karate Academy"),
            ("academy_subtitle", ""),
            ("academy_phone", ""),
            ("academy_address", ""),
            ("currency_symbol", "₹"),
            ("kata_scoring_method", "drop_high_low_sum"),
            ("kata_min_score", "0.0"),
            ("kata_max_score", "10.0"),
            ("kumite_default_duration", "120"),
            ("kumite_mercy_spread", "8"),
            ("kumite_max_penalties", "4"),
            ("kumite_use_senshu", "1"),
            ("weekly_tournament_enabled", "1"),
            ("monthly_tournament_enabled", "1"),
            ("jwt_secret", os.environ.get("KARATE_JWT_SECRET") or secrets.token_hex(32)),
        ]
        conn.executemany(
            "INSERT OR IGNORE INTO academy_settings (key, value) VALUES (?, ?)",
            default_settings,
        )
        conn.commit()
    finally:
        conn.close()
