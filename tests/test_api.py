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
    KataScoreCreate,
    KataScoreUpdate,
    KumiteMatchCreate,
    ScorecardConfigUpdate,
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
    assert api.list_kata_scores(student_id=None, competition=None, age_category=None, belt_category=None, search=None) == []
    assert api.list_kumite_matches(student_id=None, competition=None, winner_corner=None, search=None) == []
    assert api.get_scorecard_reports(student_id=None, competition=None, search=None)["competition_results"] == []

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


def test_kata_and_kumite_scorecard_and_reports():
    cfg = api.update_scorecard_config(
        ScorecardConfigUpdate(
            kata_scoring_method="drop_high_low_sum",
            kata_min_score=0.0,
            kata_max_score=10.0,
            kumite_default_duration=120,
            kumite_mercy_spread=8,
            kumite_max_penalties=4,
            kumite_use_senshu=True,
        )
    )
    assert cfg["kata_scoring_method"] == "drop_high_low_sum"

    s1 = api.create_student(
        StudentCreate(
            student_code="KRT-101",
            name="Riya Sen",
            age=15,
            gender="Female",
            phone="9000022221",
            address="",
            joining_date="2026-11-01",
            batch_id=None,
            belt_rank="Brown Belt",
            monthly_fee=1500,
            status="Active",
            notes="",
        )
    )
    s2 = api.create_student(
        StudentCreate(
            student_code="KRT-102",
            name="Dev Patel",
            age=15,
            gender="Male",
            phone="9000022222",
            address="",
            joining_date="2026-11-01",
            batch_id=None,
            belt_rank="Brown Belt",
            monthly_fee=1500,
            status="Active",
            notes="",
        )
    )

    # Kata scoring: drop 7.2 (low) and 8.9 (high) => 7.8 + 8.1 + 8.3 = 24.20
    k1 = api.create_kata_score(
        KataScoreCreate(
            student_id=s1["id"],
            competition_name="State Championship",
            kata_name="Bassai Dai",
            age_category="Cadet (14-15)",
            belt_category="Brown Belt",
            round_number="Final",
            judge1=7.2,
            judge2=8.1,
            judge3=8.9,
            judge4=7.8,
            judge5=8.3,
            scoring_method="drop_high_low_sum",
            notes="",
            event_date="2026-11-29",
        )
    )
    assert k1["highest_score"] == 8.9
    assert k1["lowest_score"] == 7.2
    assert k1["final_score"] == 24.2

    k2 = api.create_kata_score(
        KataScoreCreate(
            student_id=s2["id"],
            competition_name="State Championship",
            kata_name="Kanku Dai",
            age_category="Cadet (14-15)",
            belt_category="Brown Belt",
            round_number="Final",
            judge1=7.0,
            judge2=7.5,
            judge3=8.0,
            judge4=7.6,
            judge5=7.7,
            scoring_method="drop_high_low_sum",
            notes="",
            event_date="2026-11-29",
        )
    )
    assert k2["final_score"] == 22.8

    # Update k2 to all_avg: (7.0+7.5+8.0+7.6+7.7)/5 = 7.56
    k2_upd = api.update_kata_score(
        k2["id"],
        KataScoreUpdate(
            student_id=s2["id"],
            competition_name="State Championship",
            kata_name="Kanku Dai",
            age_category="Cadet (14-15)",
            belt_category="Brown Belt",
            round_number="Final",
            judge1=7.0,
            judge2=7.5,
            judge3=8.0,
            judge4=7.6,
            judge5=7.7,
            scoring_method="all_avg",
            notes="",
            event_date="2026-11-29",
        ),
    )
    assert k2_upd["final_score"] == 7.56

    # Kumite Match
    km = api.create_kumite_match(
        KumiteMatchCreate(
            competition_name="State Championship",
            category="Cadet -55kg",
            round_number="Final",
            red_student_id=s1["id"],
            blue_student_id=s2["id"],
            red_score=5,
            blue_score=3,
            red_yuko=2,
            red_wazaari=0,
            red_ippon=1,
            blue_yuko=1,
            blue_wazaari=1,
            blue_ippon=0,
            red_penalties=1,
            blue_penalties=2,
            senshu="Red",
            duration_seconds=120,
            elapsed_seconds=120,
            winner_corner="Red",
            win_reason="Points (Full Time)",
            match_date="2026-11-29",
            notes="",
        )
    )
    assert km["red_score"] == 5
    assert km["winner_corner"] == "Red"

    # Scorecard Reports check (Winner & Runner-up)
    rep = api.get_scorecard_reports(student_id=None, competition="State Championship", search=None)
    assert len(rep["kata_history"]) == 2
    assert len(rep["kumite_history"]) == 1
    assert len(rep["competition_results"]) == 2
    kata_comp = [c for c in rep["competition_results"] if c["discipline"] == "Kata"][0]
    assert "Riya Sen" in kata_comp["winner_name"]
    assert "Dev Patel" in kata_comp["runner_up_name"]

    kumite_comp = [c for c in rep["competition_results"] if c["discipline"] == "Kumite"][0]
    assert "Riya Sen" in kumite_comp["winner_name"]
    assert "Dev Patel" in kumite_comp["runner_up_name"]

    # Clean up
    api.delete_kata_score(k1["id"])
    api.delete_kata_score(k2["id"])
    api.delete_kumite_match(km["id"])
    api.delete_student(s1["id"])
    api.delete_student(s2["id"])


def test_frontend_dist_exists():
    dist_index = Path(__file__).resolve().parent.parent / "frontend" / "dist" / "index.html"
    assert dist_index.exists()
    content = dist_index.read_text(encoding="utf-8")
    assert "Karate Academy" in content
