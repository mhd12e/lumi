# Lumi

**Adaptive Learning Platform for Inclusive Education** -
every lesson, adapted for every learner, automatically.

Lumi is a B2B SaaS platform for K-12 schools. A teacher uploads any lesson
source - PDF, DOCX, slide deck, image - writes a few sentences of
observation notes, and optionally drops in an assessment, IEP, or behavior
log. With one click, Lumi produces a **different, personalized version of
that lesson for each student** - shorter sentences for dyslexia, chunked
sections for ADHD, audio narration with word-level highlighting, generated
educational infographics, and click-to-define glossary photos for every
underlined word.

Built for the **Safe AI Cup 2026** (UAE), aligned with the UAE National
Strategy for AI 2031 and the MOE 2025-2026 AI curriculum.

---

## Quick start (demo mode)

You need **Docker** + **Docker Compose**. Nothing else - no Node, no API
keys, no `.env` file.

```bash
git clone https://github.com/mhd12e/lumi.git
cd lumi
docker compose up -d
```

That's it. First boot takes ~3 minutes (the cold `npm ci` builds three
images and the seed restore loads the baked-in demo data). Subsequent
`docker compose up -d` calls take seconds.

Open the portals once everything is healthy (`docker compose ps`):

- **Teacher portal**: http://localhost:5173
- **Student portal**: http://localhost:5174
- **Backend health**: http://localhost:3000/health
- **MinIO console**: http://localhost:9001 (`minioadmin` / `minioadmin`)

### Demo accounts

The landing page and both login screens display these credentials and
pre-fill the forms.

| Portal  | Field      | Value                  |
|---------|------------|------------------------|
| Teacher | email      | `l.bukai@alnooris.com` |
| Teacher | password   | `demo1234`             |
| Student | code       | `ALNOOR-001`           |
| Student | PIN        | `1234`                 |

The student account belongs to **Mohamad Moneer** (dyslexia + ADHD profile)
in the `8A Science` class. They have one fully personalised lesson - **CVC
Words** - with eight AI-generated educational infographics and per-section
ElevenLabs narration baked in.

### Demo mode = read-only

The deployed demo runs with `DEMO_MODE=true`. A backend guard returns 403
on every mutating request (POST / PATCH / DELETE / PUT) **except**:

- `POST /api/auth/login` and `/login/student`
- `POST /api/auth/refresh` and `/logout`
- `POST /api/me/lessons/:id/events` (engagement events from the student
  portal so judges can answer Quick Checks and mark complete)

Any attempt to create a lesson, register an account, upload a file,
trigger an adaptation, etc. returns `403 Forbidden`. The seed data stays
intact across restarts.

---

## Running with real AI

Want to actually adapt new lessons? Copy the example env, drop in your
keys, and disable demo mode:

```bash
cp .env.example .env
# edit .env: set DEMO_MODE=false and add OPENAI_API_KEY + ELEVENLABS_API_KEY
docker compose up -d --build
```

Required keys (when `DEMO_MODE=false`):

- `OPENAI_API_KEY` - https://platform.openai.com/api-keys (uses GPT-5.4 + gpt-image-2)
- `ELEVENLABS_API_KEY` - https://elevenlabs.io/app/settings (TTS narration)
- `PEXELS_API_KEY` - https://www.pexels.com/api/ (optional - word-click photos)

---

## Architecture

```
Teacher uploads files -> MinIO (raw, untouched)
                            |
                    +-------+-------+
                    |               |
   Student notes + IEPs              Lesson source items
                    |               |
                    +-------+-------+
                            v
              GPT-5.4 Responses API (file-native)
                            |
                            v
                  Structured JSON adaptation
                            |
              +-------------+-------------+
              v             v             v
        Image gen     ElevenLabs        PII probe
       (gpt-image-2)   (per-section      + audit log
                        TTS w/ alignment)
              \             |             /
               +------------+------------+
                            v
                 Student portal (PWA)
              (login w/ code + PIN, audio-
               synced highlighting, Pomodoro,
               click-to-define photos, Quick
               Check gating)
```

### Stack

| Layer          | Tech                                          |
|----------------|-----------------------------------------------|
| Web portals    | React 18 + Vite + TanStack Query + Zustand    |
| Design system  | Tailwind + Lucide icons + claymorphism        |
| Backend        | NestJS 10 + Prisma 5 + class-validator        |
| Database       | PostgreSQL 16                                 |
| Cache / queue  | Redis 7                                       |
| Object storage | MinIO (S3-compatible)                         |
| Adaptation LLM | OpenAI GPT-5.4 (1.05M ctx, file-native)       |
| Image gen      | gpt-image-2                                   |
| TTS            | ElevenLabs v2 (per-section, word-aligned)     |
| Glossary photos| Pexels API + 24h Redis cache                  |
| Container      | Docker + Docker Compose (BuildKit cache)      |

---

## Repo layout

```
.
├── docker-compose.yml      # 6 services, env defaults baked in
├── packages/
│   ├── backend/            # NestJS API (TypeScript)
│   ├── teacher-web/        # Teacher React app (Vite)
│   ├── student-web/        # Student PWA (Vite + offline cache)
│   └── shared/             # Cross-cutting types + narration helpers
├── prompts/baseline.md     # Single per-student adaptation prompt
├── seed-data/              # DB dump + MinIO objects for demo restore
│   ├── db.sql
│   └── minio/lumi/...
├── PROJECT.html            # Safe AI Cup technical one-pager
└── README.md
```

---

## What's bundled in `seed-data/`

- 1 school (`alnoor school`)
- 1 teacher / admin account (Lana)
- 1 class (`8A Science`)
- 1 student (Mohamad Moneer · DYSLEXIA + ADHD profiles)
- 1 lesson (`CVC Words`) with raw lesson files in MinIO
- 1 fully-completed adaptation:
  - Personalised text JSON
  - 8 generated educational infographics (PNG)
  - 8 per-section MP3 narrations w/ ElevenLabs alignment
  - Snapshot of teacher notes + document IDs that informed it
- Full audit trail of the LLM + image + TTS calls

---

## Stopping & cleaning up

```bash
docker compose down            # stop, keep volumes
docker compose down -v         # stop + wipe DB + MinIO (next boot will re-seed)
```

---

## Project context

- Submission: **Safe AI Cup 2026 · CCDI** (Applications of Generative AI in
  Education)
- Strategic alignment: **UAE National Strategy for AI 2031**, **MOE AI
  subjects 2025-2026**
- SDGs: **4** (Quality Education), **10** (Reduced Inequalities),
  **5** (Gender Equality), **3** (Good Health & Well-being)

See `PROJECT.html` (open in any browser, then Print -> Save as PDF) for the
full technical one-pager.
