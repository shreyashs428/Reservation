# 74, Vrindavan · Advance Booking

A booking site for a family farm house. Family and friends request 1–2 nights up to 90 days ahead. The owner approves or rejects each request from an email, and can block dates for the family.

- **Backend:** FastAPI + SQLAlchemy (SQLite or Postgres), in [backend/](backend/)
- **Frontend:** React + Vite + Tailwind + Framer Motion, in [frontend/](frontend/)
- **Docs:** [technical plan](docs/TECHNICAL_PLAN.md) · [plain-language overview](docs/OVERVIEW_PLAIN_LANGUAGE.md)

## Run locally

Requirements: Python 3.12, Node 20+, and [uv](https://docs.astral.sh/uv/) (or plain `pip`).

```bash
# 1. Backend: http://127.0.0.1:8000 (API docs at /api/docs)
cd backend
uv venv .venv && uv pip install -p .venv/bin/python -r requirements-dev.txt
cp .env.example .env            # then edit ADMIN_PASSWORD etc.
.venv/bin/uvicorn app.main:app --reload --port 8000

# 2. Frontend: http://localhost:5173 (proxies /api to the backend)
cd frontend
npm install
npm run dev
```

With `SMTP_HOST` empty, emails are printed in the backend terminal. The approve and reject links are there too.

### Tests

```bash
cd backend && .venv/bin/python -m pytest -q
```

## Production build

`npm run build` in `frontend/` writes the site into `backend/static/`, and FastAPI then serves the site and the API from one address:

```bash
cd frontend && npm run build
cd ../backend && .venv/bin/uvicorn app.main:app --host 0.0.0.0 --port 8000 --proxy-headers
```

Or use the [Dockerfile](Dockerfile), which builds both:

```bash
docker build -t vrindavan-booking .
docker run -p 8000:8000 -v vrindavan-data:/data --env-file backend/.env vrindavan-booking
```

### Deploying (Render, Railway or similar)

1. Create a web service from this repo using the Dockerfile.
2. Attach a persistent disk at `/data`, or set `DATABASE_URL` to a Postgres URL (`postgresql+psycopg://…`).
3. Set the environment variables from [backend/.env.example](backend/.env.example). The important ones:
   - `PUBLIC_BASE_URL`: the public URL, e.g. `https://vrindavan-booking.onrender.com`
   - `OWNER_EMAIL`: `chintankatira@gmail.com` for launch, `ashutoshtamrakar57@gmail.com` after
   - `ADMIN_PASSWORD`: a long random string
   - `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=587`, `SMTP_USER`, `SMTP_PASSWORD` (a Gmail app password), `MAIL_FROM`
   - Optional, for the AI chat: `ANTHROPIC_API_KEY` (from the Claude Console). Without it the chat answers with the built-in offline helper. See [Turn it on](docs/FEATURE_IDEAS.md#turn-it-on).
   - Free AI for the chat: `GROQ_API_KEY` from Groq (https://console.groq.com/keys, sign in and press "Create API Key"). Groq runs `llama-3.3-70b-versatile` by default (`GROQ_MODEL`) on its free tier. `GEMINI_API_KEY` from Google AI Studio (https://aistudio.google.com/apikey) is another free option.
   - The chat tries Claude (if `ANTHROPIC_API_KEY` is set), then Groq, then Gemini. A busy provider is retried (`AI_RETRIES`, default 2) and then skipped; if every one is busy, the built-in offline helper answers. `AI_PROVIDER=groq` (or `claude`, `gemini`) puts that provider first.
   - With either key set, the booking form shows a "Polish with AI" button under "Who's coming?" that tidies the guest's note into clear, polite wording while keeping every name and number. The guest can undo it. Without a key the button is hidden.

## Pages

| URL | Who | What |
| --- | --- | --- |
| `/` | Guests | Calendar, rules and booking form |
| `/booked/:reference` | Guests | Confirmation that the request was sent |
| `/review/:token` | Owner (from email) | Approve, or reject with a reason |
| `/admin` | Owner (password) | Block family dates, see upcoming guests |
| `/map` | Guests | 3D satellite map of the location, the visitor's distance, route and Google Maps directions |

### Map location

The pin on `/map` is set in one place: `frontend/src/config/location.js`, or `VITE_LOCATION_*` values in
`frontend/.env` (see `frontend/.env.example`) before `npm run build`. The current pin is an approximate spot in
Ahmedabad; set `VITE_LOCATION_LAT` / `VITE_LOCATION_LNG` to the real pin and `VITE_LOCATION_PLACEHOLDER=false`.
The map uses free OpenFreeMap tiles and Esri imagery, and road routes come from the public OSRM demo server
(best effort; the page falls back to a straight line). No keys are needed.
