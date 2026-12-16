import re
from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

PHONE_RE = re.compile(r"^(\+91)?[6-9]\d{9}$")


class ConfigOut(BaseModel):
    property_name: str
    property_city: str
    property_lat: float | None = None
    property_lng: float | None = None
    max_nights: int
    advance_days: int
    arrival_time: str = ""
    departure_time: str = ""
    today: date
    assistant_enabled: bool = False
    chat_mode: str = "off"  # "ai" | "basic" | "off"


class AttractionOut(BaseModel):
    id: str
    name: str
    category: Literal["heritage", "spiritual", "nature", "family", "food", "daytrip"]
    area: str
    lat: float
    lng: float
    summary: str
    time_needed: str
    best_time: str | None = None
    tip: str | None = None
    good_for: list[str] = []


class NightStatus(BaseModel):
    date: date
    status: str  # "pending" | "booked"


class AvailabilityOut(BaseModel):
    start: date
    end: date
    nights: list[NightStatus]


class BookingCreate(BaseModel):
    name: str = Field(min_length=2, max_length=100)
    email: EmailStr
    phone: str
    comments: str = Field(default="", max_length=1000)
    check_in: date
    check_out: date
    website: str = ""  # honeypot: real users never fill this

    # Strip before the length checks, so a name of only spaces is caught.
    @field_validator("name", "comments", mode="before")
    @classmethod
    def _strip(cls, v):
        return v.strip() if isinstance(v, str) else v

    @field_validator("phone")
    @classmethod
    def _phone(cls, v: str) -> str:
        cleaned = re.sub(r"[\s\-()]", "", v)
        if cleaned.startswith("0") and len(cleaned) == 11:
            cleaned = cleaned[1:]
        if cleaned.startswith("91") and len(cleaned) == 12:
            cleaned = "+" + cleaned
        if not PHONE_RE.match(cleaned):
            raise ValueError("Enter a valid 10-digit Indian mobile number.")
        return cleaned


class BookingCreated(BaseModel):
    reference: str
    status: str
    nights: int
    check_in: date
    check_out: date


class AdjacentBooking(BaseModel):
    reference: str
    check_in: date
    check_out: date
    status: str


class ReviewOut(BaseModel):
    reference: str
    status: str
    guest_name: str
    guest_email: str
    guest_phone: str
    comments: str
    check_in: date
    check_out: date
    nights: int
    rejection_reason: str | None
    created_at: datetime
    decided_at: datetime | None
    arriving_today: bool
    adjacent: list[AdjacentBooking]


class RejectIn(BaseModel):
    reason: str = Field(min_length=5, max_length=500)

    @field_validator("reason")
    @classmethod
    def _strip(cls, v: str) -> str:
        v = v.strip()
        if len(v) < 5:
            raise ValueError("Please give a short reason (at least 5 characters).")
        return v


class DecisionOut(BaseModel):
    status: str


class BlockIn(BaseModel):
    start_date: date
    end_date: date
    note: str | None = Field(default=None, max_length=200)


class BlockOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    start_date: date
    end_date: date
    note: str | None


class AdminBookingOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    reference: str
    status: str
    guest_name: str
    guest_email: str
    guest_phone: str
    comments: str
    check_in: date
    check_out: date
    nights: int
    created_at: datetime | None = None
    decided_at: datetime | None = None
    rejection_reason: str | None = None
    arriving_today: bool = False
    back_to_back: list[str] = []
    past: bool = False

    @field_validator("status", mode="before")
    @classmethod
    def _status(cls, v):
        return getattr(v, "value", v)


class MyBookingLookupIn(BaseModel):
    """A guest finds their booking with the reference and the email they booked with."""

    reference: str = Field(min_length=1, max_length=20)
    email: str = Field(min_length=3, max_length=254)

    @field_validator("reference")
    @classmethod
    def _ref(cls, v: str) -> str:
        return v.strip().upper()

    @field_validator("email")
    @classmethod
    def _email(cls, v: str) -> str:
        return v.strip().lower()


class MyBookingCancelIn(MyBookingLookupIn):
    reason: str | None = Field(default=None, max_length=500)

    @field_validator("reason")
    @classmethod
    def _reason(cls, v: str | None) -> str | None:
        v = (v or "").strip()
        return v or None


class MyBookingOut(BaseModel):
    reference: str
    status: str
    name: str
    check_in: date
    check_out: date
    nights: int
    comments: str
    created_at: datetime
    decided_at: datetime | None
    rejection_reason: str | None
    cancelled_at: datetime | None
    cancel_reason: str | None
    can_cancel: bool


class PhotoOut(BaseModel):
    url: str
    width: int | None = None
    height: int | None = None
    caption: str | None = None
    alt: str
