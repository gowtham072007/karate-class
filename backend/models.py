from typing import List, Literal, Optional
from pydantic import BaseModel, Field


class AcademySettingsUpdate(BaseModel):
    academy_name: str = Field(..., min_length=1, max_length=120)
    academy_subtitle: str = Field("", max_length=200)
    academy_phone: str = Field("", max_length=40)
    academy_address: str = Field("", max_length=240)
    currency_symbol: str = Field("₹", min_length=1, max_length=5)


class BatchCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=100)
    description: str = Field("", max_length=240)
    default_fee: float = Field(1500, ge=0)


class BatchUpdate(BaseModel):
    name: str = Field(..., min_length=1, max_length=100)
    description: str = Field("", max_length=240)
    default_fee: float = Field(1500, ge=0)


class StudentCreate(BaseModel):
    student_code: Optional[str] = Field(None, max_length=30)
    name: str = Field(..., min_length=1, max_length=120)
    age: int = Field(..., ge=3, le=100)
    gender: Literal["Male", "Female", "Other"]
    phone: str = Field(..., min_length=4, max_length=30)
    address: str = Field("", max_length=250)
    joining_date: str = Field(..., min_length=8, max_length=20)
    batch_id: Optional[int] = None
    belt_rank: str = Field("White Belt", max_length=60)
    monthly_fee: float = Field(1500, ge=0)
    status: Literal["Active", "Inactive"] = "Active"
    notes: str = Field("", max_length=400)


class StudentUpdate(StudentCreate):
    pass


class AttendanceItem(BaseModel):
    student_id: int
    status: Literal["Present", "Absent"]
    remarks: str = Field("", max_length=200)


class AttendanceBulkMark(BaseModel):
    date: str = Field(..., min_length=8, max_length=20)
    records: List[AttendanceItem]


class StudentFeeSet(BaseModel):
    student_id: int
    monthly_fee: float = Field(..., ge=0)
    billing_month: Optional[str] = None
    apply_mode: Literal["recurring", "month_only"] = "recurring"


class FeePaymentCreate(BaseModel):
    student_id: int
    billing_month: str = Field(..., pattern=r"^\d{4}-\d{2}$")
    amount_paid: float = Field(..., gt=0)
    payment_date: str = Field(..., min_length=8, max_length=20)
    payment_method: Literal["Cash", "UPI", "Card", "Bank Transfer"] = "Cash"
    notes: str = Field("", max_length=250)


class TimetableCreate(BaseModel):
    weekday: Literal[
        "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"
    ]
    start_time: str = Field(..., pattern=r"^\d{2}:\d{2}$")
    end_time: str = Field(..., pattern=r"^\d{2}:\d{2}$")
    batch_id: Optional[int] = None
    instructor: str = Field(..., min_length=1, max_length=100)
    session_focus: str = Field("General Karate & Kata", max_length=140)
    room: str = Field("Main Dojo Hall", max_length=80)


class TimetableUpdate(TimetableCreate):
    pass


class ClassRuleCreate(BaseModel):
    rule_number: Optional[int] = Field(None, ge=1)
    title: str = Field(..., min_length=1, max_length=140)
    description: str = Field(..., min_length=1, max_length=500)
    category: str = Field("Dojo Etiquette", max_length=60)
    is_active: bool = True


class ClassRuleUpdate(ClassRuleCreate):
    pass
