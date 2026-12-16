# 74, Vrindavan: feature ideas and the AI plan

This note answers two questions:

1. What else could the site offer to feel better for guests and save the owner work?
2. How do we include AI, and what exactly should it do?

The AI part is already built into the project. It switches on as soon as an API key is added (see [Turn it on](#turn-it-on)).

---

## At a glance: the best next steps

| # | Feature | Helps | Effort | Why it matters |
|---|---------|-------|--------|----------------|
| 1 | **AI booking assistant** ("Ask 74, Vrindavan") | Guests | Built | Answers questions, finds free dates and fills the form. |
| 2 | **"Polish with AI"** for rejection reasons | Owner | Built | Turns a two-word note into a kind message to the guest. |
| 3 | **Arrival guide** emailed after approval | Both | Built | Map pin, check-in time, gate, Wi-Fi and contacts. Stops the "how do we get there?" calls. |
| 4 | **Add to calendar** (.ics file) on confirmation | Guests | S | The stay appears in their phone calendar in one tap. |
| 5 | **WhatsApp share with a rich preview** | Guests | Built | Families plan in WhatsApp groups. A good preview card makes the link look trustworthy. |
| 6 | **Reminder for waiting requests** and a daily summary email | Owner | Built | Nothing waits for days by accident. |
| 7 | **Bookings in the owner's Google Calendar** (calendar feed) | Owner | S | See every stay without opening the site. |
| 8 | **Caretaker notice** the day before arrivals | Owner | S | The house is ready without the owner relaying messages. |

Effort: **S** is under a day, **M** is 1 to 3 days, **L** is a week or more. These are rough guesses.

### How to use the three new features

- **Arrival guide:** fill in `backend/app/data/arrival_guide.json` (map link, check-in and check-out times, directions, gate, Wi-Fi, house rules, contacts) and restart. Only filled-in fields appear in the confirmation email. India's emergency numbers 112 and 108 (ambulance) are included already.
- **WhatsApp share:** a "Share on WhatsApp" button on the "request sent" page sends the dates and reference to the guest's group. The footer has a "Share" link for the site. Pasted links show a preview card (`frontend/public/og-image.png`) once the site is live and `PUBLIC_BASE_URL` is its real address.
- **Reminders and daily summary:** the owner gets one email per request still waiting after 24 hours (`REMINDER_HOURS`). They also get a morning summary at 8 am (`DAILY_SUMMARY_HOUR`, or -1 to turn it off) listing requests waiting, check-outs today and confirmed stays in the next 7 days. The summary is sent only on days with something to report.

---

## The AI part

### What to build

#### 1. "Ask 74, Vrindavan": the guest assistant (built)

A small **Ask** button sits at the bottom right of every guest page and opens a chat. Guests can ask:

- "Which weekends are free in January?" It answers from the live calendar and suggests dates. A **Use these dates** button fills the booking form, and the guest still sends the request the normal way.
- "What can the kids do nearby?" It answers from the Nearby places list, with distances.
- "How does approval work?" It explains the rules: 2 nights at most, up to 90 days ahead, and the owner confirms by email.
- Questions in **Gujarati or Hindi** get answers in the same language.

What it will **not** do:

- It never books or confirms anything. Only the owner approves.
- It never invents facts about the house. It only states what is written in `backend/app/data/property.md`. For anything else it says it doesn't know and suggests asking the owner in the request's comments.

#### 2. "Polish with AI": the owner helper (built)

When the owner rejects a request, the email to the guest needs a reason. The owner can type something short, such as "family function", and press **Polish with AI**. It becomes something like: *"Our family has a function at the house on these dates, so we can't host you this time. We hope to welcome you on another weekend soon."*

The owner can edit it or undo it before sending. It works on the email review page and in the owner area.

#### 3. More AI ideas for later

| Idea | What it does | Effort |
|------|--------------|--------|
| **Request summary for the owner** (built, see below) | Reads the guest's comments and puts a short summary at the top of the approval email, e.g. "6 adults, 2 kids; birthday dinner; arriving late." It also flags anything unusual, such as a party or a large group. | S |
| **A day plan in the confirmation email** (built, see below) | A short plan for each day of the stay, built only from the Nearby list, suited to the group (kids, elders). | S |
| **Emails in Gujarati or Hindi** | Guest emails go out in the language the guest used. | S |
| **Owner's weekly digest** | "This week: 2 arrivals, 1 request waiting, 3 nights kept for family." | S |
| **Type a date in plain words** | Typing "second weekend of January" on the calendar jumps to and selects those dates. | S |
| **Draft replies to guest emails** | Drafts an answer to a guest's question; the owner checks it before it is sent. | M |

**Built: the request summary and the day plan.** When the assistant is on, the owner's request email starts with an **At a glance** box (headcount, the names listed, the occasion, and up to two things worth a look, such as more people than names), read only from the guest's comments; names the guest didn't write are dropped, and requests without comments skip it. The confirmation email gets **Ideas for your stay**: one plan per day of the stay (arrival day to check-out day), 2 or 3 places each, grouped by area and skipping places on their closed day. The AI only picks place ids from `backend/app/data/attractions.json`; names, timings, tips and Google Maps directions come from that file, so nothing is invented, and the section is marked "Suggested by AI — check timings before you go". Only the guest's first name and comments are sent, never their email or phone. Both are worked out while the email is being sent in the background, with a 20-second limit: on any error, timeout or refusal the email simply goes out without that section. Code: `backend/app/ai_emails.py`; tests: `backend/tests/test_ai_emails.py`.

### How it works

```
Guest's browser ──► our server: POST /api/assistant/chat ──► Claude API
                       adds: house facts (property.md), booking rules,
                       nearby places with distances, and the free,
                       booked and requested dates for the next 90 days
                    ◄── { reply, suggested_check_in, suggested_check_out }
"Use these dates" ──► booking form is filled ──► owner approves as usual
```

Why it is built this way:

- **The API key stays on our server.** The browser never sees it.
- **One request per question.** All the facts the assistant needs are small enough to send with every question. So there is no "agent" and no tools, and the AI cannot change anything in the system. That also makes it simpler, faster and cheaper.
- **Our server checks every suggestion.** Suggested dates must follow the rules and still be free, or they are dropped.
- **Privacy.** No guest names, emails or phone numbers are sent to the AI, only dates and their status. The polish helper gets only the owner's note and the stay dates.
- **Limits.** Each visitor can send 30 messages an hour, and messages have a maximum length.

#### Technical details, for developers

- It uses the official Python SDK (`anthropic`) and the model `claude-opus-5-5`. The model is set by `AI_MODEL`.
- **Thinking and effort.** The model always thinks adaptively. `output_config.effort` is `low`, so chat replies stay quick.
- **Structured replies.** The reply comes back as JSON that follows a schema (`output_config.format`): the reply text plus any suggested check-in and check-out.
- **Prompt caching.** The stable part of the instructions (rules, facts, places) is cached. Only today's date and the availability change between requests.
- **Refusal fallback.** It is turned on (`server-side-fallback-2026-07-01` with `fallbacks="default"`): if the model declines a request, the API re-runs it on a fallback model.
- **Errors.** API errors are handled by type and shown to the user as friendly messages.
- **Code.** `backend/app/assistant.py` and `backend/app/routers/assistant.py` on the server; `frontend/src/components/Concierge.jsx` and `PolishReason.jsx` in the browser. Tests are in `backend/tests/test_assistant.py` and run without a key or network.

### Turn it on

1. **Get access to the Claude API.** This is a Claude Console account, which is separate from a claude.ai subscription and needs API credits.
   - **Signing in on this laptop.** Install Anthropic's `ant` command-line tool. On Linux, use the install command on the CLI quickstart page: https://platform.claude.com/docs/en/cli-sdks-libraries/cli/quickstart. Then run `ant auth login` in your own terminal and approve in the browser tab that opens. Finally, add `AI_ASSISTANT=on` to `backend/.env`.
   - **Or use an API key.** Create one at https://platform.claude.com/keys/api-keys and add `ANTHROPIC_API_KEY=...` to `backend/.env`. The assistant switches on by itself. The live website needs a key in any case, set in the hosting dashboard. Never commit the key.
   - **If you use Claude Code on this laptop:** when it warns that its own `/login` is about to expire or has ended, run `/login` before going on. Otherwise Claude Code may switch to the `ant` sign-in without asking, which sends the conversation so far to the Console organization and bills it.
2. **Fill in the facts.** Edit `backend/app/data/property.md` with real details: check-in and check-out times, how many guests fit, house rules and what to bring. The assistant can only share what is written there.
3. **Restart the server.** The **Ask** chat switches from quick offline answers to Claude, which checks the live calendar with its own tools before it answers, and **Polish with AI** shows up under the rejection reason box.

**Free options: Groq and Google Gemini.** For Groq, create a key at https://console.groq.com/keys and add `GROQ_API_KEY=...`; for Gemini, create one at https://aistudio.google.com/apikey and add `GEMINI_API_KEY=...` (in `backend/.env` or the hosting dashboard). The chat tries Claude first if a Claude key is set, then Groq, then Gemini, with the same calendar and places tools. A provider that answers "busy" is retried twice (`AI_RETRIES`) and then skipped, and if none answers, the offline helper replies. `AI_PROVIDER=groq` (or `gemini`, `claude`) puts one provider first; `GROQ_MODEL` (default `llama-3.3-70b-versatile`) and `GEMINI_MODEL` (default `gemini-3.5-flash`) pick the models. Both "Polish with AI" buttons use the same order; the AI touches in emails stay Claude-only. Check each provider's current free-tier limits when you create a key.

Without a key the **Ask** button still works: a built-in helper answers common questions (free dates, free weekends, a specific stay, how booking works, places nearby) from the live calendar, in English. Set `AI_ASSISTANT=off` to hide the chat completely.

### What it costs

The figures below are for Claude Opus 5.5 ($4 per million input tokens, $20 per million output tokens, and cached input at $0.20 per million).

| Use | Cost each | Example month | Monthly cost |
|-----|-----------|---------------|--------------|
| Guest chat message | about 1 to 3 US cents | 100 conversations of 4 messages | about $8 |
| Polish a reason | under 1 cent | 10 rejections | under $0.10 |

`AI_MODEL` in `backend/.env` can point to a cheaper model if the bill ever matters:

- Claude Sonnet 5.5 costs about half as much.
- Claude Haiku 5.5 costs a small fraction.
- Opus 5.5 gives the best answers.

### Showing it in the demo

1. On the home page, open **Ask** and type *"Which weekends are free in January?"* Press **Use these dates**, and the booking form is filled.
2. Ask *"What can kids do nearby?"* The answer has distances and links back to the Nearby page.
3. Ask *"Is there a swimming pool?"* It says it doesn't know rather than making something up.
4. Ask the same question in Gujarati or Hindi.
5. As the owner, open a review link, choose **Reject**, type "family function" and press **Polish with AI**.

---

## More features to consider

### For guests: more appealing, smoother

| Feature | What it does | Effort |
|---------|--------------|--------|
| Real photo gallery | A few good photos of the house. A 360° view can be added later from phone panoramas. | S |
| Add to calendar | An .ics file in the confirmation email and on the "request sent" page. | S |
| WhatsApp share and preview | A share button, plus a preview image and title when the link is pasted in a group. | S |
| "My booking" page | Status by reference and email, with buttons to cancel or ask to change dates. The owner gets an email. | M |
| Waitlist | "Tell me if these dates become free" when someone cancels or is rejected. | M |
| Arrival guide | Sent after approval: map pin, check-in time, gate, Wi-Fi, house rules, emergency numbers, nearest hospital. | S |
| Weather for the stay | A forecast for the stay dates on the confirmation page and in the reminder email. Open-Meteo is free and needs no key. | S |
| Festival hints on the calendar | Marks busy dates such as Uttarayan (14 January), Navratri and Diwali so guests plan early. | S |
| Group details as fields | Adults and kids counts and names as separate fields, instead of one comment box. | S |
| Gujarati and Hindi site | The whole site in the family's languages. | M |
| Install as an app | Add to the home screen (a PWA), with quick access to the booking status. | S |
| Thank-you note and guestbook | A short thank-you after the stay, with an optional note for the family. | S |

### For the owner: less work

| Feature | What it does | Effort |
|---------|--------------|--------|
| Approve from WhatsApp | Request alerts with Approve and Reject buttons in WhatsApp, the fastest channel in India. Needs a WhatsApp Business account and has a small per-message cost. | L |
| Waiting-request reminder | A nudge if a request waits more than 24 hours, plus a daily summary email. | S |
| Trusted guests | Optional automatic approval for close family. | S |
| Calendar feed | A private link that shows every stay and family block in Google Calendar. | S |
| Caretaker notice | The arrivals for the next day sent to the caretaker by email, or later by WhatsApp. | S |
| Cancel or move a confirmed stay | Done from the owner area, with an automatic email to the guest. | M |
| Private notes and guest history | Notes on a booking, and a list of past guests that spots repeat visitors. | M |
| Recurring family blocks | For example, "every Diwali week", set once. | S |
| Settings in the app | Change the owner email or the rules without redeploying. | M |
| Co-owners | More than one approver, with a log of who approved what. | M |
| Export | Download bookings as an Excel or CSV file. | S |

### Trust and running the site

| Feature | What it does | Effort |
|---------|--------------|--------|
| Daily database backup | Copies the bookings database somewhere safe every day. | S |
| Uptime and error alerts | Free monitoring tools email you if the site goes down or shows errors. | S |
| Owner sign-in by email link | A sign-in link sent to the owner's email instead of a shared password. | M |
| Privacy note and clean-up | Says what is stored, and deletes old guest details after a set time. | S |
| Stronger spam protection | A free bot check (for example Cloudflare Turnstile) if bots get past the current hidden-field trap. | S |

---

## Suggested order

- **Before the demo:**
  - Add the API key.
  - Fill in `property.md`.
  - Run through the demo script above.
- **This week:**
  - Arrival guide and add-to-calendar.
  - Waiting-request reminder and daily summary.
  - Caretaker notice and the calendar feed.
  - WhatsApp share preview.
- **This month:**
  - "My booking" page with cancel.
  - Photo gallery.
  - AI request summary and day plan.
  - Gujarati and Hindi.
  - WhatsApp approvals.
