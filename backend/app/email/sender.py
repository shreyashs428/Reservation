"""Renders and sends emails. With no SMTP_HOST configured, emails are printed to the console."""

import logging
from email.message import EmailMessage
from pathlib import Path

import aiosmtplib
from jinja2 import Environment, FileSystemLoader, select_autoescape

from .. import ai_emails
from ..arrival import load_guide
from ..config import settings
from ..models import Booking

log = logging.getLogger("vrindavan.email")

_env = Environment(
    loader=FileSystemLoader(Path(__file__).parent / "templates"),
    autoescape=select_autoescape(["html"]),
)


def _fmt(d) -> str:
    return d.strftime("%a, %d %b %Y")


_env.filters["nice_date"] = _fmt

# Emails sent in this process (used by tests).
outbox: list[EmailMessage] = []


def _render(template: str, **ctx) -> str:
    return _env.get_template(template).render(
        property_name=settings.property_name,
        site_url=settings.public_base_url.rstrip("/") + "/",
        arrival_time=settings.expected_arrival_time,
        departure_time=settings.expected_departure_time,
        **ctx,
    )


async def send_email(to: str, subject: str, html: str, text: str) -> None:
    msg = EmailMessage()
    msg["From"] = settings.mail_from or settings.smtp_user or "no-reply@localhost"
    msg["To"] = to
    msg["Subject"] = subject
    msg.set_content(text)
    msg.add_alternative(html, subtype="html")
    outbox.append(msg)

    if not settings.smtp_host:
        log.warning("EMAIL (console mode) to=%s subject=%s\n%s", to, subject, text)
        print(f"\n===== EMAIL to {to} =====\nSubject: {subject}\n\n{text}\n=========================\n", flush=True)
        return
    try:
        await aiosmtplib.send(
            msg,
            hostname=settings.smtp_host,
            port=settings.smtp_port,
            username=settings.smtp_user or None,
            password=settings.smtp_password or None,
            start_tls=settings.smtp_port == 587,
            use_tls=settings.smtp_port == 465,
            timeout=20,
        )
    except Exception:  # a mail failure must never undo a booking
        log.exception("Failed to send email to %s (%s)", to, subject)


def _nights_word(n: int) -> str:
    return "night" if n == 1 else "nights"


async def send_owner_request(booking: Booking, token: str, adjacent: list[Booking], arriving_today: bool) -> None:
    review_url = f"{settings.public_base_url.rstrip('/')}/review/{token}"
    admin_url = f"{settings.public_base_url.rstrip('/')}/admin"
    ctx = dict(
        b=booking,
        nights_word=_nights_word(booking.nights),
        approve_url=f"{review_url}?action=approve",
        reject_url=f"{review_url}?action=reject",
        admin_url=admin_url,
        adjacent=adjacent,
        arriving_today=arriving_today,
        # Optional AI summary of the guest's comments; None (section hidden) when off or on any failure.
        glance=await ai_emails.owner_glance(booking.guest_name, booking.comments, booking.nights),
    )
    subject = f"New booking request: {booking.guest_name}, {booking.nights} {_nights_word(booking.nights)} from {_fmt(booking.check_in)}"
    if arriving_today:
        subject = "[Arriving today] " + subject
    if adjacent:
        subject = "[Check: back-to-back] " + subject
    await send_email(settings.owner_email, subject, _render("owner_request.html", **ctx), _render("owner_request.txt", **ctx))


async def send_guest_received(booking: Booking) -> None:
    ctx = dict(b=booking, nights_word=_nights_word(booking.nights))
    await send_email(
        booking.guest_email,
        f"We received your booking request {booking.reference}",
        _render("guest_received.html", **ctx),
        _render("guest_received.txt", **ctx),
    )


async def send_guest_confirmed(booking: Booking) -> None:
    ctx = dict(
        b=booking,
        nights_word=_nights_word(booking.nights),
        guide=load_guide(),
        manage_url=f"{settings.public_base_url.rstrip('/')}/my-booking?ref={booking.reference}",
        # Optional AI day plan from the Nearby list; None (section hidden) when off or on any failure.
        plan=await ai_emails.day_plan(booking.comments, booking.check_in, booking.check_out),
    )
    await send_email(
        booking.guest_email,
        f"Your booking at {settings.property_name} is confirmed",
        _render("guest_confirmed.html", **ctx),
        _render("guest_confirmed.txt", **ctx),
    )


async def send_guest_rejected(booking: Booking) -> None:
    ctx = dict(b=booking, nights_word=_nights_word(booking.nights))
    await send_email(
        booking.guest_email,
        "Your booking could not be confirmed",
        _render("guest_rejected.html", **ctx),
        _render("guest_rejected.txt", **ctx),
    )


def _admin_url() -> str:
    return f"{settings.public_base_url.rstrip('/')}/admin"


async def send_owner_reminder(waiting: list[Booking], now) -> None:
    """One nudge listing requests that have waited longer than the reminder window."""
    n = len(waiting)
    ctx = dict(waiting=waiting, admin_url=_admin_url(), hours=settings.reminder_hours, nights_word=_nights_word)
    subject = f"Reminder: {n} booking request{'s' if n != 1 else ''} waiting for your decision"
    await send_email(settings.owner_email, subject, _render("owner_reminder.html", **ctx), _render("owner_reminder.txt", **ctx))


async def send_owner_daily_summary(day, pending, upcoming, departing, blocks) -> None:
    ctx = dict(
        day=day, pending=pending, upcoming=upcoming, departing=departing, blocks=blocks,
        admin_url=_admin_url(), nights_word=_nights_word,
    )
    bits = []
    if pending:
        bits.append(f"{len(pending)} waiting")
    arriving_today = [b for b in upcoming if b.check_in == day]
    if arriving_today:
        bits.append(f"{len(arriving_today)} arriving today")
    subject = f"Today at {settings.property_name}: " + (", ".join(bits) if bits else "this week's stays")
    await send_email(settings.owner_email, subject, _render("owner_summary.html", **ctx), _render("owner_summary.txt", **ctx))


async def send_guest_cancelled(booking: Booking, was) -> None:
    """Confirms to the guest that their request or stay is cancelled. `was` is the status before cancelling."""
    was_confirmed = getattr(was, "value", was) == "APPROVED"
    ctx = dict(b=booking, nights_word=_nights_word(booking.nights), was_confirmed=was_confirmed)
    noun = "booking" if was_confirmed else "booking request"
    await send_email(
        booking.guest_email,
        f"Your {noun} {booking.reference} is cancelled",
        _render("guest_cancelled.html", **ctx),
        _render("guest_cancelled.txt", **ctx),
    )


async def send_owner_cancelled(booking: Booking, was) -> None:
    """Tells the owner a guest cancelled. Confirmed stays are flagged: those dates are free again."""
    was_confirmed = getattr(was, "value", was) == "APPROVED"
    ctx = dict(b=booking, nights_word=_nights_word(booking.nights), was_confirmed=was_confirmed, admin_url=_admin_url())
    if was_confirmed:
        subject = f"[Confirmed stay cancelled] {booking.guest_name}, {_fmt(booking.check_in)}: dates are free again"
    else:
        subject = f"Request withdrawn: {booking.guest_name}, {booking.nights} {_nights_word(booking.nights)} from {_fmt(booking.check_in)}"
    await send_email(settings.owner_email, subject, _render("owner_cancelled.html", **ctx), _render("owner_cancelled.txt", **ctx))
