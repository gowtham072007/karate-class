import os
import tempfile
from pathlib import Path

# Point DB to a temporary isolated file for tests
TEST_DB_DIR = tempfile.mkdtemp(prefix="karate_empty_test_")
os.environ["KARATE_DB_PATH"] = str(Path(TEST_DB_DIR) / "test_academy.db")

from backend import main as api  # noqa: E402
from backend.models import (  # noqa: E402
    AttendanceBulkMark,
    AttendanceItem,
    BatchCreate,
    ClassRuleCreate,
    FeePaymentCreate,
    StudentCreate,
    StudentFeeSet,
    StudentUpdate,
    TimetableCreate,
)


def test_starts_completely_empty_with_zero_counts():
    assert api.health()["status"] == "ok"

    dash = api.get_dashboard()
    stats = dash["stats"]
    assert stats["total_students"] == 0
    assert stats["active_students"] == 0
    assert stats["today_present"] == 0
    assert stats["today_absent"] == 0
    assert stats["today_unmarked"] == 0
    assert stats["total_fees_collected"] == 0.0
    assert stats["month_fees_collected"] == 0.0
    assert stats["pending_fees"] == 0.0
    assert stats["pending_students_count"] == 0
    assert stats["today_classes_count"] == 0
    assert dash["today_classes"] == []
    assert dash["rules"] == []
    assert dash["recent_payments"] == []

    assert api.list_batches() == []
    assert api.list_students(search=None, batch_id=None, gender=None, status=None) == []
    assert api.list_rules() == []
    assert api.list_timetable(weekday=None, batch_id=None)["schedules"] == []
    assert api.list_fee_payments(month=None, batch_id=None, payment_method=None, search=None) == []

    for rtype in [
        "daily-attendance",
        "monthly-attendance",
        "monthly-fees",
        "pending-fees",
        "student-summary",
    ]:
        rep = api.get_report(
            rtype, att_date="2026-11-29", month="2026-11", batch_id=None, search=None
        )
        assert rep["rows"] == []


def test_full_crud_on_real_user_entered_data():
    batch = api.create_batch(
        BatchCreate(name="Morning Batch", description="Beginner group", default_fee=1200)
    )
    batch_id = batch["id"]

    next_code = api.next_student_code()["student_code"]
    assert next_code == "KRT-001"

    stu = api.create_student(
        StudentCreate(
            student_code=next_code,
            name="Arjun Kumar",
            age=14,
            gender="Male",
            phone="9000011111",
            address="12 Main Street",
            joining_date="2026-11-01",
            batch_id=batch_id,
            belt_rank="White Belt",
            monthly_fee=1200,
            status="Active",
            notes="",
        )
    )
    stu_id = stu["id"]
    assert stu["name"] == "Arjun Kumar"

    searched = api.list_students(search="Arjun", batch_id=None, gender=None, status=None)
    assert len(searched) == 1

    updated = api.update_student(
        stu_id,
        StudentUpdate(
            student_code=next_code,
            name="Arjun Kumar",
            age=14,
            gender="Male",
            phone="9000011111",
            address="12 Main Street",
            joining_date="2026-11-01",
            batch_id=batch_id,
            belt_rank="Yellow Belt",
            monthly_fee=1500,
            status="Active",
            notes="Promoted",
        ),
    )
    assert updated["belt_rank"] == "Yellow Belt"

    # Attendance
    att = api.mark_attendance(
        AttendanceBulkMark(
            date="2026-11-29",
            records=[AttendanceItem(student_id=stu_id, status="Present", remarks="")],
        )
    )
    assert att["updated"] == 1
    monthly_att = api.get_monthly_attendance(month="2026-11", batch_id=None, search=None)
    assert monthly_att["records"][0]["attendance_pct"] == 100.0

    # Fees & Receipt
    api.set_student_monthly_fee(
        StudentFeeSet(
            student_id=stu_id,
            monthly_fee=1500,
            billing_month="2026-11",
            apply_mode="month_only",
        )
    )
    receipt = api.record_fee_payment(
        FeePaymentCreate(
            student_id=stu_id,
            billing_month="2026-11",
            amount_paid=1500,
            payment_date="2026-11-29",
            payment_method="Cash",
            notes="",
        )
    )
    assert receipt["month_status"] == "Paid"
    assert receipt["balance_remaining"] == 0.0

    # Timetable & Rules
    tt = api.create_timetable(
        TimetableCreate(
            weekday="Sunday",
            start_time="08:00",
            end_time="09:00",
            batch_id=batch_id,
            instructor="Coach",
            session_focus="Basics",
            room="Main Hall",
        )
    )
    rule = api.create_rule(
        ClassRuleCreate(
            rule_number=1,
            title="Discipline First",
            description="Arrive 5 minutes early.",
            category="Discipline",
            is_active=True,
        )
    )

    dash = api.get_dashboard()
    assert dash["stats"]["total_students"] == 1
    assert dash["stats"]["month_fees_collected"] == 1500.0
    assert len(dash["rules"]) == 1

    # Excel export with real data
    xl = api.export_report_excel(
        "monthly-fees", att_date="2026-11-29", month="2026-11", batch_id=None, search=None
    )
    assert "spreadsheetml.sheet" in xl.media_type

    # Clean up
    api.delete_timetable(tt["id"])
    api.delete_rule(rule["id"])
    api.delete_student(stu_id)
    api.delete_batch(batch_id)

    dash_after = api.get_dashboard()
    assert dash_after["stats"]["total_students"] == 0


def test_frontend_dist_exists():
    dist_index = Path(__file__).resolve().parent.parent / "frontend" / "dist" / "index.html"
    assert dist_index.exists()
    content = dist_index.read_text(encoding="utf-8")
    assert "Karate Academy" in content
