import os
import tempfile
from pathlib import Path

import pytest
from fastapi import HTTPException

# Point DB to a temporary isolated file for tests
TEST_DB_DIR = tempfile.mkdtemp(prefix="karate_rbac_test_")
os.environ["KARATE_DB_PATH"] = str(Path(TEST_DB_DIR) / "test_academy.db")

from backend import auth as auth_mod  # noqa: E402
from backend import main as api  # noqa: E402
from backend.database import get_connection  # noqa: E402
from backend.models import (  # noqa: E402
    AcademySettingsUpdate,
    AdminAccountCreate,
    AdminAccountUpdate,
    AttendanceBulkMark,
    AttendanceItem,
    BatchCreate,
    ClassRuleCreate,
    FeePaymentCreate,
    ForgotPasswordRequest,
    KataScoreCreate,
    KumiteMatchCreate,
    LoginRequest,
    MasterSetupRequest,
    ScorecardConfigUpdate,
    StudentCreate,
    StudentFeeSet,
    StudentUpdate,
    TimetableCreate,
)


def _actor_from_token(token: str):
    return auth_mod.get_current_actor(authorization=f"Bearer {token}")


def test_unauthenticated_blocked_and_single_master_setup():
    assert api.health()["status"] == "ok"
    pub = api.public_home_data()
    assert "academy" in pub
    assert pub["batches"] == []
    assert pub["timetable"] == []
    assert pub["rules"] == []
    assert "students" not in pub
    assert "fee_payments" not in pub
    assert "jwt_secret" not in pub["academy"]

    status = api.auth_status()
    assert status["master_configured"] is False

    # Unauthenticated access must fail with 401
    with pytest.raises(HTTPException) as exc:
        auth_mod.get_current_actor(authorization=None)
    assert exc.value.status_code == 401

    # One-time Master Admin setup succeeds
    setup_res = api.setup_master_admin(
        MasterSetupRequest(
            username="master1",
            full_name="Grand Master",
            password="MasterPassword123",
            recovery_key="dojo-recover-99",
        )
    )
    assert setup_res["user"]["role"] == "master_admin"
    assert api.auth_status()["master_configured"] is True

    # Verify bcrypt hashing in SQLite
    conn = get_connection()
    row = conn.execute("SELECT password_hash, recovery_key_hash FROM master_admin WHERE id = 1").fetchone()
    conn.close()
    assert row["password_hash"].startswith("$2b$")
    assert row["recovery_key_hash"].startswith("$2b$")

    # Second Master Admin setup MUST be blocked (only one Master Admin allowed)
    with pytest.raises(HTTPException) as exc2:
        api.setup_master_admin(
            MasterSetupRequest(
                username="master2",
                full_name="Fake Master",
                password="Password123",
                recovery_key="key123",
            )
        )
    assert exc2.value.status_code == 403


def test_two_level_login_rbac_and_audit_tracking():
    # Master Login works; Admin Login rejects Master credentials
    master_res = api.master_login(LoginRequest(username="master1", password="MasterPassword123"))
    master_actor = _actor_from_token(master_res["token"])
    assert master_actor["role"] == "master_admin"

    with pytest.raises(HTTPException) as wrong_portal:
        api.admin_login(LoginRequest(username="master1", password="MasterPassword123"))
    assert wrong_portal.value.status_code == 401

    # Starts completely empty of sample data
    dash = api.get_dashboard(created_by_admin_id=None, actor=master_actor)
    assert dash["stats"]["total_students"] == 0
    assert dash["today_classes"] == []
    assert dash["rules"] == []

    # Master creates an Admin account
    admin_row = api.create_admin_account(
        AdminAccountCreate(
            username="coach_admin",
            full_name="Coach Admin",
            password="AdminPassword123",
            recovery_key="admin-pin-42",
            is_active=True,
        ),
        actor=master_actor,
    )
    admin_id = admin_row["id"]
    assert admin_row["username"] == "coach_admin"

    # Admin Login works; Master Login rejects Admin credentials
    admin_res = api.admin_login(LoginRequest(username="coach_admin", password="AdminPassword123"))
    admin_actor = _actor_from_token(admin_res["token"])
    assert admin_actor["role"] == "admin"

    with pytest.raises(HTTPException) as wrong_portal2:
        api.master_login(LoginRequest(username="coach_admin", password="AdminPassword123"))
    assert wrong_portal2.value.status_code == 401

    # Admin MUST be blocked (403) from Master-only endpoints
    with pytest.raises(HTTPException) as e1:
        auth_mod.require_master_admin(admin_actor)
    assert e1.value.status_code == 403

    with pytest.raises(HTTPException) as e2:
        api.list_admin_accounts(actor=auth_mod.require_master_admin(admin_actor))
    assert e2.value.status_code == 403

    with pytest.raises(HTTPException) as e3:
        api.update_settings(
            AcademySettingsUpdate(academy_name="Hacked"),
            actor=auth_mod.require_master_admin(admin_actor),
        )
    assert e3.value.status_code == 403

    with pytest.raises(HTTPException) as e4:
        api.update_scorecard_config(
            ScorecardConfigUpdate(),
            actor=auth_mod.require_master_admin(admin_actor),
        )
    assert e4.value.status_code == 403

    # Admin CAN add/edit/view students, attendance, fees, timetable, rules, Kata & Kumite
    batch = api.create_batch(
        BatchCreate(name="Evening Batch", description="", default_fee=1500),
        actor=admin_actor,
    )
    s1 = api.create_student(
        StudentCreate(
            student_code="KRT-001",
            name="Student One",
            age=14,
            gender="Male",
            phone="9000011111",
            address="10 Dojo Road",
            joining_date="2026-11-01",
            batch_id=batch["id"],
            belt_rank="Green Belt",
            monthly_fee=1500,
            status="Active",
            notes="",
        ),
        actor=admin_actor,
    )
    assert s1["created_by_role"] == "admin"
    assert s1["created_by_id"] == admin_id
    assert "coach_admin" in s1["created_by_name"]

    s2 = api.create_student(
        StudentCreate(
            student_code="KRT-002",
            name="Student Two",
            age=15,
            gender="Female",
            phone="9000011112",
            address="11 Dojo Road",
            joining_date="2026-11-01",
            batch_id=batch["id"],
            belt_rank="Blue Belt",
            monthly_fee=1500,
            status="Active",
            notes="",
        ),
        actor=admin_actor,
    )

    api.update_student(
        s1["id"],
        StudentUpdate(
            student_code="KRT-001",
            name="Student One Edited",
            age=14,
            gender="Male",
            phone="9000011111",
            address="10 Dojo Road",
            joining_date="2026-11-01",
            batch_id=batch["id"],
            belt_rank="Blue Belt",
            monthly_fee=1500,
            status="Active",
            notes="",
        ),
        actor=admin_actor,
    )

    # Admin marks attendance, fees, timetable, rules, Kata, Kumite
    api.mark_attendance(
        AttendanceBulkMark(
            date="2026-11-29",
            records=[AttendanceItem(student_id=s1["id"], status="Present", remarks="")],
        ),
        actor=admin_actor,
    )
    api.set_student_monthly_fee(
        StudentFeeSet(student_id=s1["id"], monthly_fee=1500, billing_month="2026-11", apply_mode="month_only"),
        actor=admin_actor,
    )
    receipt = api.record_fee_payment(
        FeePaymentCreate(
            student_id=s1["id"],
            billing_month="2026-11",
            amount_paid=1500,
            payment_date="2026-11-29",
            payment_method="Cash",
            notes="",
        ),
        actor=admin_actor,
    )
    assert receipt["month_status"] == "Paid"

    tt = api.create_timetable(
        TimetableCreate(
            weekday="Sunday",
            start_time="08:00",
            end_time="09:00",
            batch_id=batch["id"],
            instructor="Coach",
            session_focus="Kata",
            room="Main Hall",
        ),
        actor=admin_actor,
    )
    rule = api.create_rule(
        ClassRuleCreate(
            rule_number=1,
            title="Respect",
            description="Bow on entry",
            category="Dojo Etiquette",
            is_active=True,
        ),
        actor=admin_actor,
    )
    kata = api.create_kata_score(
        KataScoreCreate(
            student_id=s1["id"],
            competition_name="Dojo Cup",
            kata_name="Heian Nidan",
            age_category="Cadet (14-15)",
            belt_category="Blue - Purple",
            round_number="Final",
            judge1=7.5,
            judge2=7.8,
            judge3=8.0,
            judge4=7.7,
            judge5=7.6,
            scoring_method="drop_high_low_sum",
            notes="",
            event_date="2026-11-29",
        ),
        actor=admin_actor,
    )
    kumite = api.create_kumite_match(
        KumiteMatchCreate(
            competition_name="Dojo Cup",
            category="Cadet",
            round_number="Final",
            red_student_id=s1["id"],
            blue_student_id=s2["id"],
            red_score=4,
            blue_score=2,
            red_yuko=2,
            red_wazaari=1,
            red_ippon=0,
            blue_yuko=0,
            blue_wazaari=1,
            blue_ippon=0,
            red_penalties=0,
            blue_penalties=1,
            senshu="Red",
            duration_seconds=120,
            elapsed_seconds=120,
            winner_corner="Red",
            win_reason="Points (Full Time)",
            match_date="2026-11-29",
            notes="",
        ),
        actor=admin_actor,
    )

    # Master Admin sees all Admin-entered data + oversight activity
    master_dash = api.get_dashboard(created_by_admin_id=None, actor=master_actor)
    assert "master_overview" in master_dash
    assert master_dash["master_overview"]["total_admins"] == 1
    assert len(master_dash["master_overview"]["admin_activity"]) >= 3

    admin_dash = api.get_dashboard(created_by_admin_id=None, actor=admin_actor)
    assert "master_overview" not in admin_dash

    # Master Admin filters students by created_by_admin_id
    by_admin = api.list_students(
        search=None, batch_id=None, gender=None, status=None,
        created_by_admin_id=admin_id, actor=master_actor
    )
    assert len(by_admin) == 2

    # Forgot Password flows
    api.admin_forgot_password(
        ForgotPasswordRequest(
            username="coach_admin",
            recovery_key="admin-pin-42",
            new_password="NewAdminPassword123",
        )
    )
    # Old Admin token must now be invalidated
    with pytest.raises(HTTPException) as old_tok:
        _actor_from_token(admin_res["token"])
    assert old_tok.value.status_code == 401

    # New password works
    new_admin_res = api.admin_login(
        LoginRequest(username="coach_admin", password="NewAdminPassword123")
    )
    assert new_admin_res["user"]["role"] == "admin"

    # Master Admin disables Admin account -> Admin cannot log in
    api.update_admin_account(
        admin_id,
        AdminAccountUpdate(
            username="coach_admin",
            full_name="Coach Admin",
            is_active=False,
        ),
        actor=master_actor,
    )
    with pytest.raises(HTTPException) as disabled_login:
        api.admin_login(LoginRequest(username="coach_admin", password="NewAdminPassword123"))
    assert disabled_login.value.status_code == 403

    # Master Admin cleans up
    api.delete_kata_score(kata["id"], actor=master_actor)
    api.delete_kumite_match(kumite["id"], actor=master_actor)
    api.delete_timetable(tt["id"], actor=master_actor)
    api.delete_rule(rule["id"], actor=master_actor)
    api.delete_student(s1["id"], actor=master_actor)
    api.delete_student(s2["id"], actor=master_actor)
    api.delete_batch(batch["id"], actor=master_actor)
    api.delete_admin_account(admin_id, actor=master_actor)


def test_frontend_dist_exists():
    dist_index = Path(__file__).resolve().parent.parent / "frontend" / "dist" / "index.html"
    assert dist_index.exists()
    content = dist_index.read_text(encoding="utf-8")
    assert "Karate Academy" in content
