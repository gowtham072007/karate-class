import os
import tempfile
from pathlib import Path

# Point DB to a temporary isolated file for tests
TEST_DB_DIR = tempfile.mkdtemp(prefix="karate_test_")
os.environ["KARATE_DB_PATH"] = str(Path(TEST_DB_DIR) / "test_academy.db")

from backend import main as api  # noqa: E402
from backend.models import (  # noqa: E402
    AttendanceBulkMark,
    AttendanceItem,
    ClassRuleCreate,
    FeePaymentCreate,
    StudentCreate,
    StudentFeeSet,
    StudentUpdate,
    TimetableCreate,
)


def test_health_and_no_login_required():
    assert api.health()["status"] == "ok"
    dash = api.get_dashboard()
    assert "stats" in dash
    assert dash["stats"]["total_students"] >= 10
    assert "today_classes" in dash
    assert "rules" in dash


def test_student_crud_and_search():
    next_code = api.next_student_code()["student_code"]
    assert next_code.startswith("KRT-")

    batches = api.list_batches()
    assert len(batches) >= 1
    batch_id = batches[0]["id"]

    stu = api.create_student(
        StudentCreate(
            student_code=next_code,
            name="Test Karateka",
            age=16,
            gender="Male",
            phone="9998887776",
            address="10 Dojo Lane",
            joining_date="2026-11-01",
            batch_id=batch_id,
            belt_rank="Green Belt",
            monthly_fee=1500,
            status="Active",
            notes="Test entry",
        )
    )
    stu_id = stu["id"]
    assert stu["name"] == "Test Karateka"

    searched = api.list_students(search="Test Karateka", batch_id=None, gender=None, status=None)
    assert any(s["id"] == stu_id for s in searched)

    detail = api.get_student_detail(stu_id)
    assert detail["student"]["student_code"] == next_code

    updated = api.update_student(
        stu_id,
        StudentUpdate(
            student_code=next_code,
            name="Test Karateka Updated",
            age=17,
            gender="Male",
            phone="9998887776",
            address="10 Dojo Lane",
            joining_date="2026-11-01",
            batch_id=batch_id,
            belt_rank="Blue Belt",
            monthly_fee=1800,
            status="Active",
            notes="Promoted",
        ),
    )
    assert updated["belt_rank"] == "Blue Belt"

    deleted = api.delete_student(stu_id)
    assert deleted["message"] == "Student deleted"


def test_attendance_mark_and_monthly_pct():
    students = api.list_students(search=None, batch_id=None, gender=None, status=None)
    s1 = students[0]["id"]
    s2 = students[1]["id"]

    res = api.mark_attendance(
        AttendanceBulkMark(
            date="2026-11-28",
            records=[
                AttendanceItem(student_id=s1, status="Present", remarks="On time"),
                AttendanceItem(student_id=s2, status="Absent", remarks="Sick"),
            ],
        )
    )
    assert res["updated"] == 2

    daily = api.get_daily_attendance(att_date="2026-11-28", batch_id=None, search=None)
    rec_map = {r["student_id"]: r["status"] for r in daily["records"]}
    assert rec_map[s1] == "Present"
    assert rec_map[s2] == "Absent"

    monthly = api.get_monthly_attendance(month="2026-11", batch_id=None, search=None)
    assert len(monthly["records"]) >= 2
    for r in monthly["records"]:
        assert 0.0 <= r["attendance_pct"] <= 100.0


def test_fees_payment_receipt_and_pending_status():
    monthly = api.get_monthly_fees_status(month="2026-10", batch_id=None, status="All", search=None)
    target = monthly["records"][0]
    sid = target["student_id"]

    set_res = api.set_student_monthly_fee(
        StudentFeeSet(
            student_id=sid,
            monthly_fee=2000,
            billing_month="2026-10",
            apply_mode="month_only",
        )
    )
    assert set_res["monthly_fee"] == 2000

    receipt = api.record_fee_payment(
        FeePaymentCreate(
            student_id=sid,
            billing_month="2026-10",
            amount_paid=2000,
            payment_date="2026-10-10",
            payment_method="UPI",
            notes="Test full payment",
        )
    )
    assert receipt["receipt_no"].startswith("REC-202610-")
    assert receipt["balance_remaining"] == 0.0
    assert receipt["month_status"] == "Paid"

    fetched = api.get_receipt(receipt["id"])
    assert fetched["receipt_no"] == receipt["receipt_no"]

    history = api.list_fee_payments(
        month=None, batch_id=None, payment_method=None, search=receipt["receipt_no"]
    )
    assert len(history) == 1


def test_timetable_and_rules_crud():
    tt = api.create_timetable(
        TimetableCreate(
            weekday="Wednesday",
            start_time="16:00",
            end_time="17:00",
            batch_id=None,
            instructor="Sensei Test",
            session_focus="Test Kata",
            room="Hall B",
        )
    )
    assert api.delete_timetable(tt["id"])["message"] == "Schedule deleted"

    rule = api.create_rule(
        ClassRuleCreate(
            rule_number=99,
            title="Test Rule",
            description="Respect the mat.",
            category="Dojo Etiquette",
            is_active=True,
        )
    )
    assert api.delete_rule(rule["id"])["message"] == "Rule deleted"


def test_reports_and_excel_export():
    for rtype in [
        "daily-attendance",
        "monthly-attendance",
        "monthly-fees",
        "pending-fees",
        "student-summary",
    ]:
        data = api.get_report(
            rtype,
            att_date="2026-11-29",
            month="2026-11",
            batch_id=None,
            search=None,
        )
        assert "columns" in data and "rows" in data

        xl = api.export_report_excel(
            rtype,
            att_date="2026-11-29",
            month="2026-11",
            batch_id=None,
            search=None,
        )
        assert (
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            in xl.media_type
        )


def test_frontend_dist_exists():
    dist_index = Path(__file__).resolve().parent.parent / "frontend" / "dist" / "index.html"
    assert dist_index.exists()
    content = dist_index.read_text(encoding="utf-8")
    assert "Kuroobi Karate Academy" in content
