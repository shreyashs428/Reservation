# 74 Vrindavan booking app: technical implementation plan

_As of 15 Dec 2026_

We will build a mobile-friendly web app at one public link. Family and friends use it to request a stay of 1 or 2 nights at 74, Vrindavan, up to 90 days ahead. Every request goes to the owner by email, and the owner approves or rejects it. The backend is FastAPI (Python) and the frontend is React. A working demo is due at 3 pm on 16 Dec 2026.

## 1. Overview and scope

**In scope for the demo (MVP)**

- A home page titled "Advance Booking for 74, Vrindavan" with a calendar showing available, pending and booked nights.
- A booking form: name, email, phone, comments (number of people, their names).
- Server-side rules: 1 to 2 nights per booking, check-in within the next 90 days, no overlap with other bookings.
- An email to the owner with the booking details and an Approve / Reject button.
- A review page for the owner. Approving sends a confirmation to the guest. Rejecting needs a reason, which is emailed to the guest.
- An owner page, protected by a password, for blocking dates for the family's own use and removing those blocks.
- One deployable service: FastAPI serves both the API and the built React files.

**Out of scope for the demo (possible later)**

- User accounts and logins for guests.
- An owner dashboard listing all bookings, and cancellation by guests.
- Payments, SMS or WhatsApp notifications.

## 2. Architecture and tech stack

One FastAPI process serves the React build, the JSON API and outgoing email, so the whole app is one link and one deployment.

```mermaid
flowchart LR
    G[Guest browser<br/>calendar + booking form] -- HTTPS --> S
    O[Owner browser<br/>review page from email] -- link --> S
    subgraph S[FastAPI service]
        R[React build, served at /]
        A[REST API, served at /api]
        M[Email service, background task]
    end
    S -- SQL --> D[(SQLite or Postgres)]
    S -- SMTP --> P[SMTP provider<br/>Gmail app password]
    P --> I[Owner and guest inboxes]
```

The owner never logs in. Each request email carries a link with a one-time secret token, and that token is the owner's permission to act on that one booking.

| Layer | Choice | Why |
| --- | --- | --- |
| Backend | Python 3.12, FastAPI, Uvicorn | Required stack; async, automatic OpenAPI docs |
| Validation | Pydantic v2 (`EmailStr`) | Request and response schemas in one place |
| Database | SQLAlchemy 2.0 + SQLite (Postgres in production if the host has no persistent disk) | Zero setup for the demo; same code for Postgres |
| Email | `aiosmtplib` + Jinja2 HTML templates, sent as FastAPI `BackgroundTasks` | Booking requests return fast even if SMTP is slow |
| Frontend | React 18 + Vite, React Router, `react-day-picker`, `date-fns` | Range selection with disabled days works out of the box |
| Styling | Tailwind CSS | Quick, mobile-first layout |
| Config | `pydantic-settings` reading environment variables | Owner email and SMTP details change without code changes |

**Repository layout**

```
backend/
  app/main.py          # FastAPI app, mounts /api and static files
  app/config.py        # settings from env vars
  app/models.py        # SQLAlchemy models
  app/schemas.py       # Pydantic models
  app/rules.py         # booking rules (pure functions, unit tested)
  app/routers/         # availability.py, bookings.py, review.py
  app/email/           # sender + HTML templates
  tests/
frontend/
  src/pages/           # Home, BookingSuccess, Review
  src/components/      # Calendar, BookingForm, Legend
  src/api.js
Dockerfile             # builds frontend, copies dist into backend image
```

## 3. Data model

Three tables. `bookings` holds each guest request. `owner_blocks` holds date ranges the owner keeps for the family. `booked_nights` holds one row per night taken by a pending or approved booking, or by an owner block. Its primary key on the date makes a double booking impossible at the database level, even if two people submit at the same moment.

**`bookings`**

| Column | Type | Notes |
| --- | --- | --- |
| `id` | integer, PK | |
| `reference` | string(10), unique | Short code shown to the guest, e.g. `VR-7K3Q9` |
| `guest_name` | string(100) | Required |
| `guest_email` | string(254) | Required, validated |
| `guest_phone` | string(20) | Required, 10 digits with optional +91 |
| `comments` | text, max 1000 chars | Number of people and their names |
| `check_in` | date | First night |
| `check_out` | date | Departure morning; nights = `check_out - check_in` |
| `nights` | smallint | 1 or 2 |
| `status` | enum | `PENDING`, `APPROVED`, `REJECTED` |
| `rejection_reason` | text, nullable | Required when status is `REJECTED` |
| `review_token_hash` | string(64) | SHA-256 of the owner's one-time token; the raw token exists only in the email |
| `created_at`, `decided_at` | timestamp (UTC) | |

**`booked_nights`**

| Column | Type | Notes |
| --- | --- | --- |
| `night` | date, PK | One row per occupied night |
| `booking_id` | integer, FK to `bookings.id`, nullable | Set when a guest booking takes the night |
| `block_id` | integer, FK to `owner_blocks.id`, nullable | Set when an owner block takes the night |

A check constraint requires exactly one of `booking_id` and `block_id` to be set.

**`owner_blocks`**

| Column | Type | Notes |
| --- | --- | --- |
| `id` | integer, PK | |
| `start_date` | date | First blocked night |
| `end_date` | date | Day after the last blocked night (same convention as `check_out`) |
| `note` | string(200), nullable | Private; never sent to guests |
| `created_at` | timestamp (UTC) | |

Creating a booking inserts the booking and its 1 to 2 night rows in one transaction. A primary-key clash rolls everything back and the API answers 409. Rejecting a booking deletes its night rows, which frees the dates. Owner blocks work the same way: creating one inserts its night rows, and deleting it removes them.

## 4. Booking rules and validation

The backend enforces every rule in `app/rules.py`. The frontend repeats them only to guide the user. "Today" is computed in Asia/Kolkata time, not the server's time zone.

| Rule | Check | Error shown |
| --- | --- | --- |
| Minimum stay | `check_out > check_in` | "Pick at least one night." |
| Maximum stay | `check_out - check_in <= 2` nights | "A booking can be at most 2 nights." |
| No past dates (same-day allowed) | `check_in >= today`; today itself is valid | "Check-in can't be in the past." |
| 90-day window | `check_in <= today + 90 days` | "Bookings open 90 days ahead." |
| Availability | No night in `[check_in, check_out)` exists in `booked_nights` | 409: "Those dates were just taken. Please pick others." |
| Contact details | Name 2 to 100 chars; valid email; phone matches `^(\+91)?[6-9]\d{9}$` | Field-level messages |
| Comments | Up to 1000 chars | Field-level message |

A pending request holds its nights, shown as "pending" on the calendar, so two guests cannot ask for the same nights. Check-out day is free for someone else's check-in, because only nights are stored.

The owner can approve only a `PENDING` booking. A token that was already used returns the booking's current status instead of acting again.

**Owner blocks** skip the 2-night and 90-day limits; the only rules are `end_date > start_date` and `start_date >= today`. A block that overlaps a pending or approved booking is refused with 409, and the response lists the conflicting bookings so the owner can reject them first. Same-day requests appear in the owner email with the label "Arriving today".

## 5. API design

Thirteen endpoints under `/api`, all JSON (plus `/api/health`). FastAPI publishes interactive docs at `/api/docs`.

| Method and path | Purpose | Request | Response |
| --- | --- | --- | --- |
| `GET /api/config` | Rules for the UI | | `{max_nights: 2, advance_days: 90, today: "2026-12-16"}` |
| `GET /api/availability?start=&end=` | Calendar data | ISO dates, range at most 100 days | `{nights: [{date, status: "pending" \| "booked"}]}`; days not listed are free |
| `POST /api/bookings` | Create a request | `{name, email, phone, comments, check_in, check_out}` | 201 `{reference, status: "PENDING", nights}`; 409 if taken; 422 if a rule fails |
| `GET /api/review/{token}` | Owner opens the email link | | Booking details and current status; 404 if the token is unknown |
| `POST /api/review/{token}/approve` | Approve | | 200 `{status: "APPROVED"}`; 409 if already decided |
| `POST /api/review/{token}/reject` | Reject | `{reason}`, 5 to 500 chars | 200 `{status: "REJECTED"}`; 409 if already decided |
| `GET /api/admin/blocks` | List owner blocks | Header `X-Admin-Key` | `[{id, start_date, end_date, note}]`; 401 if the key is wrong |
| `POST /api/admin/blocks` | Block dates | `{start_date, end_date, note?}` + `X-Admin-Key` | 201 block; 409 with the conflicting bookings if any overlap |
| `DELETE /api/admin/blocks/{id}` | Remove a block | `X-Admin-Key` | 204 |
| `POST /api/admin/login` | Check the owner password | `X-Admin-Key` | 204; 401 if wrong; 10 tries a minute |
| `GET /api/admin/bookings` | Upcoming pending and approved guest bookings | `X-Admin-Key` | List with guest details, `arriving_today` and `back_to_back` flags |
| `POST /api/admin/bookings/{reference}/approve` | Approve from the owner area | `X-Admin-Key` | Same result and guest email as the review-page approve |
| `POST /api/admin/bookings/{reference}/reject` | Reject from the owner area | `{reason}` + `X-Admin-Key` | Same result and guest email as the review-page reject |

Both approve paths (email link and owner area) call the same functions in `app/decisions.py`, so the rules and emails cannot drift apart.

Personal details (name, email, phone) are never returned by `/api/availability`. The public calendar shows only dates and their status. Owner-blocked nights are returned as `"booked"`, so guests cannot tell a family block from a guest booking.

Errors follow one shape: `{detail: "message for the user", code: "MAX_NIGHTS"}`. The frontend shows `detail` as is.

## 6. Approval workflow and email

The email's Approve and Reject buttons open a review page; they never change the booking on their own. Email security scanners often open every link in an email automatically, so a plain approve link could approve bookings nobody looked at. A rejection also needs a typed reason, which an email cannot collect.

```mermaid
flowchart LR
    A[Guest submits<br/>dates + details] --> B[Saved as Pending<br/>nights held]
    B --> C[Email to owner<br/>details + review link]
    C --> D[Review page<br/>owner opens link]
    D --> E{Decision}
    E -- approve --> F[Approved<br/>dates booked,<br/>guest gets confirmation]
    E -- reject --> G[Owner adds reason<br/>required]
    G --> H[Rejected<br/>nights freed,<br/>guest gets the reason]
```

**Review token.** On creation the server makes a 32-byte random token (`secrets.token_urlsafe`), emails it inside the link `/review/<token>`, and stores only its SHA-256 hash. The link works until the booking is decided; after that it shows the decision. No owner login is needed.

**Emails**

| Trigger | To | Subject | Body |
| --- | --- | --- | --- |
| Booking created | Owner (`OWNER_EMAIL`) | New booking request: {name}, {n} night(s) from {date} | Name, email, phone, dates, nights, comments; buttons **Approve** and **Reject** linking to the review page |
| Booking created | Guest | We received your booking request {reference} | Dates and "the owner will confirm by email" |
| Approved | Guest | Your booking at 74, Vrindavan is confirmed | Reference, check-in and check-out dates |
| Rejected | Guest | Your booking could not be confirmed | "Your booking could not be confirmed due to: {reason}" |

Emails are HTML with a plain-text part and are sent as background tasks after the database commit. A send failure is logged and does not undo the booking. `OWNER_EMAIL` is chintankatira@gmail.com for the demo and launch, then ashutoshtamrakar57@gmail.com after launch. The change is an environment-variable update with no code change. Every owner email also links to the `/admin` page.

## 7. Frontend design

Three pages, built mobile-first, since most guests will open the link from WhatsApp on a phone.

| Route | Page | Contents |
| --- | --- | --- |
| `/` | Home | Heading "Advance Booking for 74, Vrindavan"; calendar; legend; rules line ("Up to 2 nights, up to 90 days ahead"); booking form |
| `/booked/:reference` | Request sent | Reference, dates, "You'll get an email once the owner confirms." |
| `/review/:token` | Owner review | Booking details, status, **Approve** button, **Reject** button that opens a required reason box |
| `/admin` | Owner area | Password prompt (key kept in `sessionStorage`); calendar to select a range with no length limit; note field; list of upcoming blocks with **Remove**; upcoming guests with **Approve** / **Reject** on pending requests |

**Calendar behaviour** (`react-day-picker` in range mode)

- Shows the current month and the next three, with month navigation. Days before today and after today + 90 are disabled.
- Each night is colour-coded: available (white), pending (amber, striped), booked (red). A legend explains the colours.
- The guest clicks a check-in day, then a check-out day. A range longer than 2 nights, or one that crosses a pending or booked night, cannot be selected. A hint explains why.
- The summary under the calendar reads, for example, "Sat 20 Dec to Mon 22 Dec · 2 nights".

**Booking form.** Name, email, phone and comments fields, with a placeholder in comments: "Number of people and their names". The submit button stays disabled until dates are picked and the fields pass validation. On a 409 response the calendar refreshes and the user is asked to choose again.

**State.** Plain `useState` plus a small `api.js` wrapper around `fetch`. No global state library is needed.

## 8. Security

The link is public, so anyone can submit a request, but only the holder of an email's token can decide one.

| Risk | Mitigation |
| --- | --- |
| Someone guesses a review link | 256-bit random token; only its hash is stored; unknown tokens return 404 |
| Guest details leak | Availability API returns dates only; review page needs the token |
| Spam or flood of fake requests | Rate limit `POST /api/bookings` to 5 per hour per IP (`slowapi`); hidden honeypot field in the form |
| Double booking by simultaneous submits | Primary key on `booked_nights.night`; transaction rolls back on clash |
| Email header or HTML injection | Pydantic validation; Jinja2 autoescaping in templates |
| Leaked SMTP password | Read from environment variables only; never committed; `.env` in `.gitignore` |
| Plain HTTP | Host-provided HTTPS; CORS limited to the app's own origin |
| Someone guesses the admin password | Long random `ADMIN_PASSWORD`, compared with `secrets.compare_digest`; `/api/admin/*` limited to 10 tries a minute per IP |

## 9. Deployment

Ship one Docker image to a managed host such as Render or Railway, which gives an HTTPS link like `https://vrindavan-booking.onrender.com`. A custom domain can be added later.

1. A multi-stage `Dockerfile`: stage 1 runs `npm ci && npm run build` in `frontend/`; stage 2 installs the Python requirements and copies `frontend/dist` into the backend's static folder.
2. FastAPI mounts `/api` routers first, then serves `index.html` for every other path, so React Router's routes such as `/review/<token>` work on refresh.
3. Database: SQLite on a persistent disk where the host offers one. Otherwise, point `DATABASE_URL` at a free managed Postgres (Neon or Supabase). The code does not change.
4. Email: a Gmail account with 2-step verification and an app password over SMTP (port 587, STARTTLS). Gmail's daily limit is far above this app's volume.
5. Set the environment variables below in the host dashboard, then deploy.

| Variable | Example | Purpose |
| --- | --- | --- |
| `OWNER_EMAIL` | chintankatira@gmail.com (after launch: ashutoshtamrakar57@gmail.com) | Receives booking requests |
| `ADMIN_PASSWORD` | long random string | Protects the owner's `/admin` page |
| `PUBLIC_BASE_URL` | https://vrindavan-booking.onrender.com | Builds the links in emails |
| `DATABASE_URL` | `sqlite:////data/bookings.db` | Database location |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `MAIL_FROM` | smtp.gmail.com, 587, … | Outgoing email |
| `TIMEZONE` | Asia/Kolkata | Defines "today" |
| `MAX_NIGHTS`, `ADVANCE_DAYS` | 2, 90 | Booking rules, adjustable without code changes |

For local development, `uvicorn app.main:app --reload` runs on port 8000 and `npm run dev` on port 5173, with Vite proxying `/api`. Emails go to the console when `SMTP_HOST` is empty.

## 10. Build plan and timeline to 16 Dec demo

The work fits in about 13 focused hours, so a deployed app is ready by about 1 pm on 16 Dec. That leaves 2 hours of buffer before the 3 pm demo. Each step ends in something that can be checked.

- [ ] **15 Dec, 2 h: Backend core.** Project scaffold, settings, models, `rules.py` with unit tests, `GET /api/config`, `GET /api/availability`, `POST /api/bookings`. Check: pytest passes; a booking via `/api/docs` appears in the database.
- [ ] **15 Dec, 2 h: Review flow and email.** Token creation, the review endpoints, four email templates, console mail in development. Check: approve and reject work end to end from the console links.
- [ ] **15 Dec, 3 h: Frontend.** Vite + Tailwind scaffold, Home page with calendar, legend and form; Request-sent page; Review page. Check: full flow in a phone-sized browser window.
- [ ] **15 Dec, 1 h: Owner blocks.** `owner_blocks` table, the three admin endpoints, the `/admin` page. Check: a blocked range shows as booked on the public calendar and can be removed.
- [ ] **16 Dec, 1.5 h: Real email.** Gmail app password, HTML emails checked in Gmail on phone and desktop.
- [ ] **16 Dec, 2 h: Deploy.** Dockerfile, host setup, environment variables, persistent storage. Check: the public link works on a phone over mobile data.
- [ ] **16 Dec, 1.5 h: Polish and test.** Edge cases from the testing section, copy review, favicon and page title.
- [ ] **16 Dec, 3 pm: Demo.** Live walkthrough: book, receive the owner email, approve one request, reject another with a reason.
- [ ] **16 Dec, 6 pm: Final approval.** If selected, switch `OWNER_EMAIL` if needed and hand the link to Alpesh for publishing.

## 11. Testing and open questions

**Automated tests (pytest + FastAPI `TestClient`)**

- Rules: 0, 1, 2 and 3 nights; check-in today (allowed), at day 90 and at day 91; a date in the past.
- Owner blocks: wrong or missing key (401); a 10-night block months ahead (allowed); a block over a pending booking (409); removing a block frees its dates.
- Overlap: a request touching a pending night or a booked night is refused; back-to-back stays (one checks out, the next checks in) are allowed.
- Concurrency: two requests for the same night, one succeeds and one gets 409.
- Review: approve, reject without a reason (422), reject with a reason, a second decision on the same token (409), an unknown token (404).
- Emails: the right template goes to the right address for each event (mail sender mocked).

**Manual checks before the demo**

- The full flow on Android Chrome and iPhone Safari.
- The owner email renders correctly in the Gmail app, and the buttons open the review page.
- The calendar updates after approval and after rejection.

**Decisions**

| Question | Answer |
| --- | --- |
| Owner can block dates for family use | Yes, in the MVP (`/admin`) |
| Same-day booking | Allowed |
| Owner email after launch | ashutoshtamrakar57@gmail.com |
| "90 days" limits check-in or the last night | Check-in (default) |
| Pending requests expire | No (default) |
| Same person books back-to-back stays | Allowed, but the owner is warned (option B): a "[Check: back-to-back]" subject tag, a warning box in the email and on the review page, matched by email or phone |
