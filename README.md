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

The landing page pre-fills the teacher credentials, and the student login
page shows a pick-a-student card so judges can sign in as any learner with
one tap.

**Teacher (admin):**

| Field    | Value                          |
|----------|--------------------------------|
| email    | `m.abdelrahim@alnooris.com`    |
| password | `demo1234`                     |

**Students (PIN is `1234` for all):**

| Code         | Name                | Grade     | Profile          |
|--------------|---------------------|-----------|------------------|
| `ALNOOR-001` | Mohamad Al Hammadi  | Grade 5A  | DYSLEXIA         |
| `ALNOOR-002` | Fatima Al Marzooqi  | Grade 5A  | ADHD             |
| `ALNOOR-003` | Yousef Al Nuaimi    | Grade 5A  | DYSLEXIA + ADHD  |

The school is **Al Noor International School** (code `ALNOOR`). Two classes
are seeded — *Grade 5A — Science* and *Grade 5A — English* — and every
student is enrolled in both. Two lessons are pre-adapted for each student:

- **The Water Cycle: Nature's Endless Journey** (Science)
- **The Falcon and the Desert: A Bedouin Folktale** (English)

Every adaptation ships with AI-generated educational infographics
(`gpt-image-2`, medium quality, 1536×1024 landscape) and per-section
ElevenLabs narration with word-level timestamps.

### Demo mode = read-only

The deployed demo runs with `DEMO_MODE=true`. A backend guard returns 403
on every mutating request (POST / PATCH / DELETE / PUT) **except**:

- `POST /api/auth/login` and `POST /api/auth/student-login`
- `POST /api/auth/refresh`
- `POST /api/me/lessons/:adaptationId/events` (engagement events from the
  student portal so judges can answer Quick Checks and mark complete)

Any attempt to create a lesson, register an account, upload a file,
trigger an adaptation, etc. returns `403 Forbidden`, and the frontend
shows a friendly modal pointing at this repo so visitors can clone and
try the real thing. Seed data is restored idempotently on every restart.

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

- 1 school (`Al Noor International School`, code `ALNOOR`)
- 1 admin / teacher account (Mohamed Abdelrahim)
- 2 classes (`Grade 5A — Science`, `Grade 5A — English`)
- 3 students, all enrolled in both classes:
  - Mohamad Al Hammadi · DYSLEXIA
  - Fatima Al Marzooqi · ADHD
  - Yousef Al Nuaimi · DYSLEXIA + ADHD
- 2 lessons with markdown source items in the DB:
  - *The Water Cycle: Nature's Endless Journey* (Science)
  - *The Falcon and the Desert: A Bedouin Folktale* (English)
- 6 fully-completed adaptations (3 students × 2 lessons), each with:
  - Personalised text JSON (sections, glossary, checkpoints, vocab)
  - AI-generated educational infographics (`gpt-image-2`, 1536×1024 medium)
  - Per-section MP3 narrations with ElevenLabs word-level alignment
  - Snapshot of teacher notes + document refs that informed it
- Engagement events seeded against two adaptations so the analytics views
  have real interaction data
- Full audit trail of LLM + image + TTS calls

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
