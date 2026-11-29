import os
import sqlite3
from datetime import date, datetime, timedelta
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
        conn.commit()
        seed_initial_data(conn)
    finally:
        conn.close()


def seed_initial_data(conn: sqlite3.Connection) -> None:
    row = conn.execute(
        "SELECT value FROM academy_settings WHERE key = 'seeded'"
    ).fetchone()
    if row is not None:
        return

    settings = [
        ("seeded", "1"),
        ("academy_name", "KUROOBI KARATE ACADEMY"),
        ("academy_subtitle", "Shotokan Traditional & Sport Karate Dojo"),
        ("academy_phone", "+91 98400 72190"),
        ("academy_address", "42 Budo Avenue, Martial Arts Complex, Chennai 600001"),
        ("currency_symbol", "₹"),
    ]
    conn.executemany(
        "INSERT OR IGNORE INTO academy_settings (key, value) VALUES (?, ?)",
        settings,
    )

    batches = [
        ("Morning Kids (6-11 yrs)", "Foundational balance, discipline & basic kihon", 1200),
        ("Evening Juniors (12-17 yrs)", "Kata mastery, agility & point kumite", 1500),
        ("Seniors & Black Belt", "Advanced bunkai, kumite & tournament prep", 2000),
        ("Weekend Intensive", "All-belt kata refinement & conditioning", 1400),
    ]
    conn.executemany(
        "INSERT INTO batches (name, description, default_fee) VALUES (?, ?, ?)",
        batches,
    )

    batch_map = {
        r["name"]: r["id"]
        for r in conn.execute("SELECT id, name FROM batches").fetchall()
    }

    today = date.today()
    cur_month = today.strftime("%Y-%m")
    prev_month = (today.replace(day=1) - timedelta(days=1)).strftime("%Y-%m")

    students = [
        ("KRT-001", "Aarav Sharma", 9, "Male", "9876543210", "14 Anna Nagar East", (today - timedelta(days=240)).isoformat(), batch_map["Morning Kids (6-11 yrs)"], "Orange Belt", 1200, "Active", "Focused in kihon drills"),
        ("KRT-002", "Diya Nair", 10, "Female", "9876543211", "22 Adyar Main Road", (today - timedelta(days=185)).isoformat(), batch_map["Morning Kids (6-11 yrs)"], "Green Belt", 1200, "Active", "Excellent kata stance"),
        ("KRT-003", "Rohan Verma", 14, "Male", "9876543212", "8 Velachery Bypass", (today - timedelta(days=310)).isoformat(), batch_map["Evening Juniors (12-17 yrs)"], "Blue Belt", 1500, "Active", "District kumite silver medalist"),
        ("KRT-004", "Meera Krishnan", 15, "Female", "9876543213", "51 Mylapore Tank Rd", (today - timedelta(days=400)).isoformat(), batch_map["Evening Juniors (12-17 yrs)"], "Brown Belt", 1500, "Active", "Assistant lead for warmups"),
        ("KRT-005", "Vikramaditya Rao", 23, "Male", "9876543214", "19 T. Nagar North", (today - timedelta(days=620)).isoformat(), batch_map["Seniors & Black Belt"], "Black Belt (1st Dan)", 2000, "Active", "Senior tournament squad"),
        ("KRT-006", "Ananya Iyer", 20, "Female", "9876543215", "77 Besant Nagar Beach Rd", (today - timedelta(days=510)).isoformat(), batch_map["Seniors & Black Belt"], "Brown Belt", 2000, "Active", "Preparing for Shodan grading"),
        ("KRT-007", "Kabir Malhotra", 8, "Male", "9876543216", "33 Kilpauk Garden", (today - timedelta(days=75)).isoformat(), batch_map["Morning Kids (6-11 yrs)"], "Yellow Belt", 1200, "Active", "Improving flexibility"),
        ("KRT-008", "Sanya Deshmukh", 16, "Female", "9876543217", "11 Nungambakkam High Rd", (today - timedelta(days=140)).isoformat(), batch_map["Weekend Intensive"], "Green Belt", 1400, "Active", "Strong sparring reflexes"),
        ("KRT-009", "Karthik Subramanian", 27, "Male", "9876543218", "5 Guindy Industrial Estate", (today - timedelta(days=290)).isoformat(), batch_map["Seniors & Black Belt"], "Blue Belt", 2000, "Active", "Consistent evening attendance"),
        ("KRT-010", "Ishita Menon", 13, "Female", "9876543219", "64 Alwarpet Street", (today - timedelta(days=95)).isoformat(), batch_map["Evening Juniors (12-17 yrs)"], "Yellow Belt", 1500, "Active", "Shows high discipline"),
    ]
    conn.executemany(
        """
        INSERT INTO students (
            student_code, name, age, gender, phone, address, joining_date,
            batch_id, belt_rank, monthly_fee, status, notes
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        students,
    )

    student_rows = conn.execute("SELECT id, student_code, batch_id, monthly_fee FROM students").fetchall()
    student_by_code = {r["student_code"]: r for r in student_rows}

    # Seed 10 days of realistic attendance including today
    for day_offset in range(9, -1, -1):
        d = (today - timedelta(days=day_offset)).isoformat()
        for idx, s in enumerate(student_rows):
            if day_offset == 0:
                # Today: 8 Present, 2 Absent
                st = "Absent" if idx in (2, 7) else "Present"
            else:
                st = "Absent" if (idx + day_offset) % 6 == 0 else "Present"
            conn.execute(
                """
                INSERT OR IGNORE INTO attendance (student_id, batch_id, date, status, remarks)
                VALUES (?, ?, ?, ?, ?)
                """,
                (s["id"], s["batch_id"], d, st, ""),
            )

    # Seed fee payments for previous month (all paid) and current month (7 paid, 3 pending)
    receipt_counter = 1
    for s in student_rows:
        rno = f"REC-{prev_month.replace('-', '')}-{receipt_counter:04d}"
        receipt_counter += 1
        conn.execute(
            """
            INSERT INTO fee_payments (
                receipt_no, student_id, billing_month, expected_fee, amount_paid,
                payment_date, payment_method, notes
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                rno,
                s["id"],
                prev_month,
                s["monthly_fee"],
                s["monthly_fee"],
                f"{prev_month}-05",
                "UPI" if receipt_counter % 2 == 0 else "Cash",
                "Monthly tuition fee",
            ),
        )

    paid_codes_cur = ["KRT-001", "KRT-002", "KRT-004", "KRT-005", "KRT-006", "KRT-008", "KRT-009"]
    methods = ["UPI", "Cash", "Card", "Bank Transfer"]
    for idx, code in enumerate(paid_codes_cur):
        s = student_by_code[code]
        rno = f"REC-{cur_month.replace('-', '')}-{receipt_counter:04d}"
        receipt_counter += 1
        conn.execute(
            """
            INSERT INTO fee_payments (
                receipt_no, student_id, billing_month, expected_fee, amount_paid,
                payment_date, payment_method, notes
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                rno,
                s["id"],
                cur_month,
                s["monthly_fee"],
                s["monthly_fee"],
                (today - timedelta(days=(idx + 1))).isoformat(),
                methods[idx % len(methods)],
                "Monthly dojo tuition",
            ),
        )

    # Seed weekly timetable covering every day including today
    schedules = [
        ("Monday", "06:30", "07:30", batch_map["Morning Kids (6-11 yrs)"], "Sensei Kenji Takahashi", "Kihon & Balance Drills", "Main Dojo Hall"),
        ("Monday", "17:30", "18:45", batch_map["Evening Juniors (12-17 yrs)"], "Sensei Arjun Menon", "Heian Kata & Footwork", "Main Dojo Hall"),
        ("Monday", "19:00", "20:30", batch_map["Seniors & Black Belt"], "Shihan Hiroshi Sato", "Advanced Kumite & Bunkai", "Tatami Arena A"),
        ("Tuesday", "17:30", "18:45", batch_map["Evening Juniors (12-17 yrs)"], "Sensei Arjun Menon", "Point Sparring Tactics", "Main Dojo Hall"),
        ("Tuesday", "19:00", "20:30", batch_map["Seniors & Black Belt"], "Shihan Hiroshi Sato", "Strength & Weapon Kata", "Tatami Arena A"),
        ("Wednesday", "06:30", "07:30", batch_map["Morning Kids (6-11 yrs)"], "Sensei Kenji Takahashi", "Basic Strikes & Blocks", "Main Dojo Hall"),
        ("Wednesday", "17:30", "18:45", batch_map["Evening Juniors (12-17 yrs)"], "Sensei Priya Nair", "Kata Precision & Stances", "Main Dojo Hall"),
        ("Thursday", "18:00", "19:15", batch_map["Seniors & Black Belt"], "Shihan Hiroshi Sato", "Full-Contact Conditioning", "Tatami Arena A"),
        ("Friday", "06:30", "07:30", batch_map["Morning Kids (6-11 yrs)"], "Sensei Kenji Takahashi", "Agility Games & Discipline", "Main Dojo Hall"),
        ("Friday", "17:30", "18:45", batch_map["Evening Juniors (12-17 yrs)"], "Sensei Arjun Menon", "Belt Grading Preparation", "Main Dojo Hall"),
        ("Saturday", "07:30", "09:00", batch_map["Weekend Intensive"], "Sensei Priya Nair", "All-Belt Kata Marathon", "Main Dojo Hall"),
        ("Saturday", "09:30", "11:00", batch_map["Seniors & Black Belt"], "Shihan Hiroshi Sato", "Tournament Kumite Scrimmage", "Tatami Arena A"),
        ("Sunday", "08:00", "09:30", batch_map["Weekend Intensive"], "Sensei Kenji Takahashi", "Flexibility, Breathing & Forms", "Main Dojo Hall"),
        ("Sunday", "10:00", "11:15", batch_map["Morning Kids (6-11 yrs)"], "Sensei Priya Nair", "Sunday Youth Fundamentals", "Main Dojo Hall"),
    ]
    conn.executemany(
        """
        INSERT INTO timetable (weekday, start_time, end_time, batch_id, instructor, session_focus, room)
        VALUES (?, ?, ?, ?, ?, ?, ?)
        """,
        schedules,
    )

    rules = [
        (1, "Bow Upon Entering & Leaving (Rei)", "Always perform a respectful standing bow (Ritsu-rei) toward the Shomen when entering or exiting the dojo floor.", "Dojo Etiquette", 1),
        (2, "Spotless Gi & Tied Belt", "Arrive wearing a clean, ironed white karate-gi with your obi tied properly. Remove all watches, rings, and jewelry before training.", "Uniform & Hygiene", 1),
        (3, "Punctuality & Seiza Line-Up", "Be on the mat at least 5 minutes before class starts. Latecomers must kneel in Seiza at the edge until invited onto the floor by Sensei.", "Discipline", 1),
        (4, "Absolute Focus During Instruction", "Listen in silence when the instructor demonstrates. Respond clearly with 'Oss!' to acknowledge directions.", "Dojo Etiquette", 1),
        (5, "Controlled Contact & Partner Safety", "Never strike recklessly during kumite. Protect your training partners and report any injury immediately.", "Safety", 1),
        (6, "No Footwear, Food, or Phones on the Mat", "Leave shoes neatly aligned at the entrance rack. Keep water bottles off the tatami and silence mobile devices.", "Facility Care", 1),
        (7, "Seek Perfection of Character (Dojo Kun)", "Practice humility, self-control, and respect inside and outside the academy. Karate begins and ends with courtesy.", "Philosophy", 1),
    ]
    conn.executemany(
        """
        INSERT INTO class_rules (rule_number, title, description, category, is_active)
        VALUES (?, ?, ?, ?, ?)
        """,
        rules,
    )

    conn.commit()
