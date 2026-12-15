import enum
from datetime import date, datetime, timezone

from sqlalchemy import CheckConstraint, Date, DateTime, Enum, ForeignKey, Integer, SmallInteger, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .db import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class BookingStatus(str, enum.Enum):
    PENDING = "PENDING"
    APPROVED = "APPROVED"
    REJECTED = "REJECTED"
    CANCELLED = "CANCELLED"


class Booking(Base):
    __tablename__ = "bookings"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    reference: Mapped[str] = mapped_column(String(10), unique=True, index=True)
    guest_name: Mapped[str] = mapped_column(String(100))
    guest_email: Mapped[str] = mapped_column(String(254), index=True)
    guest_phone: Mapped[str] = mapped_column(String(20), index=True)
    comments: Mapped[str] = mapped_column(Text, default="")
    check_in: Mapped[date] = mapped_column(Date)
    check_out: Mapped[date] = mapped_column(Date)
    nights: Mapped[int] = mapped_column(SmallInteger)
    status: Mapped[BookingStatus] = mapped_column(Enum(BookingStatus), default=BookingStatus.PENDING, index=True)
    rejection_reason: Mapped[str | None] = mapped_column(Text, nullable=True)
    review_token_hash: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    decided_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    reminded_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    cancelled_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    cancel_reason: Mapped[str | None] = mapped_column(Text, nullable=True)

    booked_nights: Mapped[list["BookedNight"]] = relationship(
        back_populates="booking", cascade="all, delete-orphan"
    )


class OwnerBlock(Base):
    __tablename__ = "owner_blocks"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    start_date: Mapped[date] = mapped_column(Date)
    end_date: Mapped[date] = mapped_column(Date)  # exclusive, like check_out
    note: Mapped[str | None] = mapped_column(String(200), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    booked_nights: Mapped[list["BookedNight"]] = relationship(
        back_populates="block", cascade="all, delete-orphan"
    )


class BookedNight(Base):
    """One row per occupied night. The primary key on `night` makes double booking impossible."""

    __tablename__ = "booked_nights"
    __table_args__ = (
        CheckConstraint("(booking_id IS NULL) <> (block_id IS NULL)", name="night_has_one_owner"),
    )

    night: Mapped[date] = mapped_column(Date, primary_key=True)
    booking_id: Mapped[int | None] = mapped_column(ForeignKey("bookings.id", ondelete="CASCADE"), nullable=True)
    block_id: Mapped[int | None] = mapped_column(ForeignKey("owner_blocks.id", ondelete="CASCADE"), nullable=True)

    booking: Mapped[Booking | None] = relationship(back_populates="booked_nights")
    block: Mapped[OwnerBlock | None] = relationship(back_populates="booked_nights")


class AppState(Base):
    """Small key/value store for background jobs (e.g. the date of the last daily summary)."""

    __tablename__ = "app_state"

    key: Mapped[str] = mapped_column(String(50), primary_key=True)
    value: Mapped[str] = mapped_column(String(200))
