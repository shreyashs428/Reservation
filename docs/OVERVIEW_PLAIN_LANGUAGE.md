# 74 Vrindavan booking app: plain-language overview

_As of 15 Dec 2026_

Family and friends will be able to request a stay at the farm house through one web link. The owner approves or declines each request with one click from their email. It works on any phone or computer with no app to install. We will show a working version at 3 pm on 16 Dec.

## What we are building and why

74, Vrindavan belongs to one family, who now want to share it with extended family and friends. Today that takes phone calls and messages, and it is easy to lose track of who is coming when.

The booking website fixes this:

- Everyone sees the same calendar, so they know which days are free before they ask.
- Every request reaches the owner by email, with all the details in one place.
- The owner always has the final say. Nothing is confirmed until they approve it.
- Guests get an email either way, so nobody is left waiting without an answer.

## How a family member or friend books

Booking takes about a minute.

1. Open the link. The page says "Advance Booking for 74, Vrindavan" and shows a calendar.
2. Look at the colours. White days are free, amber days have a request waiting for the owner, and red days are booked.
3. Tap the day you arrive, then the day you leave. You can pick 1 or 2 nights.
4. Fill in your name, email and phone number. In the comments box, write how many people are coming and their names.
5. Tap **Request booking**. You get a reference number on screen and an email saying the request was received.
6. Wait for a second email, which tells you whether the stay is confirmed.

## How the owner approves or rejects

The owner does not need an account or a password. Everything happens from the email.

```
 Email arrives  ──►  Owner opens it  ──┬──►  Approve
 (all details)       (taps a button)   │     → guest is told the stay is confirmed
                                       │
                                       └──►  Reject, with a reason
                                             → guest is told it could not be confirmed, and why
```

The email says who is asking, for which dates, for how many nights, and what they wrote in the comments. Tapping **Approve** or **Reject** opens a short page with the same details, where the owner confirms the choice. Rejecting needs a short reason, such as "the family is using the house that weekend", and that reason goes to the guest.

If an email gets lost or lands in spam, the owner can also approve or reject any waiting request from the owner page (see below). The guest gets exactly the same email either way.

While a request waits for an answer, its days show as amber on the calendar, so nobody else asks for them. A rejection frees those days again.

## How the owner blocks days for the family

The owner can mark days as unavailable when the family wants the house for themselves.

1. Open the owner page (a link at the bottom of every owner email) and enter the owner password.
2. Pick the days to block, and optionally add a private note such as "Diwali family gathering".
3. Tap **Block these days**. They show as unavailable to everyone else right away.

The same page lists upcoming guests, with **Approve** and **Reject** buttons on any request still waiting for an answer. Blocks have no 2-night limit and no 90-day limit, so the owner can block a whole week, months ahead. A block can be removed from the same page. Guests only see "unavailable" and never see the owner's note. If someone has already requested one of those days, the owner is asked to reject that request first.

## Booking rules

- **Up to 2 nights per booking.** For example, arrive Saturday and leave Monday.
- **Up to 90 days ahead.** Days further out are greyed out until they come within range.
- **Same-day booking is allowed.** You can request a stay starting tonight, but it still needs the owner's approval.
- **No overlaps.** Days that are booked, or waiting for the owner's answer, cannot be picked.
- **Back-to-back is fine.** One group can arrive on the day another group leaves.
- **Contact details are required.** Name, email and phone, so the owner knows who is coming and can reach them.

The calendar shows only which days are taken. Guests' names and phone numbers are never shown to other visitors.

## Emails people receive

| When | Who gets it | What it says |
| --- | --- | --- |
| A request is made | Owner | "[Name] has requested a booking for [n] nights from [date] to [date]", with phone, email, comments, and **Approve** / **Reject** buttons |
| A request is made | Guest | "We received your booking request", with the dates and reference number |
| The owner approves | Guest | "Your booking is confirmed", with the dates |
| The owner rejects | Guest | "Your booking could not be confirmed due to [reason]" |

For the demo and launch, owner emails go to chintankatira@gmail.com. After launch they go to ashutoshtamrakar57@gmail.com. Switching addresses is a settings change, not a rebuild.

## Timeline

1. **15 Dec:** Build the booking system, the emails and the web pages.
2. **16 Dec, morning:** Connect real email, put the site online, and test it on phones.
3. **16 Dec, 3 pm:** Demo. We make a booking, approve one request and reject another, live.
4. **16 Dec, 6 pm:** Final approval. If this app is chosen, Alpesh helps publish the link.

## Decisions

**Decided**

- [x] The owner can block days for the family's own use. This is part of the demo.
- [x] Same-day booking is allowed: someone can book for tonight.
- [x] After launch, requests go to ashutoshtamrakar57@gmail.com.

**Using a default until someone says otherwise**

- [ ] "90 days ahead" applies to the arrival day only.
- [ ] A request the owner hasn't answered never expires. It waits for the owner.

- [x] The same person can book two stays back to back (for example Fri–Sun, then Sun–Tue), but the owner's email clearly warns them so they can decide.
