"""Fill the database with realistic demo data covering every screen and state.

Run from the backend folder:
    .venv/bin/python -m scripts.seed_demo            # add demo data
    .venv/bin/python -m scripts.seed_demo --reset    # wipe all bookings and blocks first

Prints an owner review link for every booking (the links normally arrive by email).
"""

import sys
from datetime import timedelta

from sqlalchemy import delete

from app.config import settings
from app.db import Base, SessionLocal, engine
from app.models import Booking, BookedNight, BookingStatus, OwnerBlock, utcnow
from app.rules import iter_nights, today
from app.services import hash_token, new_reference, new_token

# (name, email, phone, comments, check-in offset, nights, status, rejection reason)
BOOKINGS = [
    ("Priya Desai", "priya.desai@example.com", "9820012345",
     "Just the two of us: Priya and Arjun. Arriving around 6 pm.", 0, 1, "PENDING", None),
    ("Rahul Sharma", "rahul.sharma@example.com", "9876501234",
     "6 people: Rahul, Neha, Aarav, Diya, and Rahul's parents. We'll bring our own food.", 5, 2, "PENDING", None),
    ("Anil Mehta", "anil.mehta@example.com", "9811122233",
     "4 people: Anil, Sunita, Kabir, Meera. Kabir's birthday weekend!", 9, 2, "APPROVED", None),
    ("Vikram Joshi", "vikram.joshi@example.com", "9900011122",
     "8 friends from college reunion.", 14, 2, "REJECTED",
     "The family is using the house that weekend. Please try the following week!"),
    ("Kavita Iyer", "kavita.iyer@example.com", "9845098450",
     "3 people: Kavita, Ramesh, Ananya.", 19, 2, "APPROVED", None),
    # Same guest, right after the stay above -> triggers the back-to-back warning.
    ("Kavita Iyer", "kavita.iyer@example.com", "9845098450",
     "Would love to extend our stay. Same 3 people.", 21, 2, "PENDING", None),
    ("Deepak Rao", "deepak.rao@example.com", "9123456780",
     "5 people: Deepak, Lata, and our three kids (8, 11, 14).", 40, 2, "APPROVED", None),
    ("Meenakshi Nair", "meenakshi.nair@example.com", "9988776655",
     "2 people: Meenakshi and her mother. Quiet weekend retreat.", 47, 1, "PENDING", None),
    ("Sneha Kapoor", "sneha.kapoor@example.com", "9765432109",
     "10 people: family get-together. Names to follow.", 85, 2, "PENDING", None),
]

# (start offset, nights, note)
BLOCKS = [
    (28, 3, "Family puja and get-together"),
    (60, 7, "Grandparents' anniversary week"),
]


def main(reset: bool) -> None:
    Base.metadata.create_all(engine)
    t = today()
    base = settings.public_base_url.rstrip("/")
    links = []
    with SessionLocal() as db:
        if reset:
            db.execute(delete(BookedNight))
            db.execute(delete(Booking))
            db.execute(delete(OwnerBlock))
            db.commit()

        for name, email, phone, comments, off, nights, status, reason in BOOKINGS:
            ci = t + timedelta(days=off)
            co = ci + timedelta(days=nights)
            token = new_token()
            b = Booking(
                reference=new_reference(db),
                guest_name=name, guest_email=email, guest_phone=phone, comments=comments,
                check_in=ci, check_out=co, nights=nights,
                status=BookingStatus(status), rejection_reason=reason,
                review_token_hash=hash_token(token),
                decided_at=utcnow() if status != "PENDING" else None,
            )
            if status != "REJECTED":  # rejected bookings free their nights
                b.booked_nights = [BookedNight(night=n) for n in iter_nights(ci, co)]
            db.add(b)
            db.flush()
            links.append((b.reference, name, ci, co, status, f"{base}/review/{token}"))

        for off, nights, note in BLOCKS:
            s = t + timedelta(days=off)
            blk = OwnerBlock(start_date=s, end_date=s + timedelta(days=nights), note=note)
            blk.booked_nights = [BookedNight(night=n) for n in iter_nights(blk.start_date, blk.end_date)]
            db.add(blk)

        db.commit()

    print(f"\nSeeded {len(BOOKINGS)} bookings and {len(BLOCKS)} owner blocks (today = {t}).\n")
    for ref, name, ci, co, status, url in links:
        print(f"{ref}  {status:<9} {name:<16} {ci:%d %b} -> {co:%d %b}\n           {url}")
    print()


if __name__ == "__main__":
    main(reset="--reset" in sys.argv)
