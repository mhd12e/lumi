# Lumi - Adaptive Learning Platform for Inclusive Education

> **For Claude Code:** This document defines the complete project. The phased plan in §8 is the historical build order. The system is now feature-complete through Phase 11; treat that section as reference rather than a forward roadmap. When extending the platform, fit changes into the architecture in §2-§7.

## Implementation status (as of 2026-04-27)

All 11 phases are implemented. Beyond the original spec, the platform now also has:
- **Per-student personalization (latest)** - adaptations are no longer one-per-profile; each is generated for ONE specific student using their uploaded documents (assessments, IEPs, behavior logs) + the teacher's free-text notes against a single `prompts/baseline.md`. The profile (DYSLEXIA / ADHD / none) is now a **render-side tag** only - it controls font and chunking in the student app, NOT content. Documents and notes do the real personalization.
- **Per-section TTS + Pomodoro (latest)** - audio is generated per section so playback stops at each boundary; an auto-play-next preference advances automatically. A floating Pomodoro timer ships with a synthesized WebAudio chime (no asset needed); it's ON by default for ADHD and OFF for DYSLEXIA, with full toggle + duration controls in Settings -> Focus.
- **Lumi rebrand** - warm orange palette (#F97316 / #EA580C), Nunito typeface, custom logo, claymorphism design system across the student portal with tactile press animations.
- **In-lesson Pexels word-click photos** - clicking an underlined glossary word in a lesson shows a relevant photo (via a backend Pexels proxy with a 24h Redis cache) alongside the definition. Multi-word glossary terms (e.g. "climate change") are tokenized as a single clickable unit.
- **Persistent AppShell** in student-web - layout route renders `StudentNav` once and swaps page content via `<Outlet />`, so navigation no longer remounts the chrome.
- **React Query everywhere** - all data fetching in both portals uses typed `useQuery` hooks (`lib/queries.ts`) with prefetch links and a top loading bar.
- **Many-to-many Student <-> Class** via the `ClassStudent` junction table (a student can belong to multiple classes).
- **OpenAI migration** - replaced the original Gemini integration with the OpenAI SDK using `response_format: { type: 'json_object' }`. Model is configurable via `OPENAI_MODEL` (default `gpt-5.4-mini`).
- **Compliance + admin modules** - GDPR/FERPA export (now includes documents and teacher notes) and right-to-erasure endpoints (deletes documents from MinIO, cascades the rest), school-admin CRUD over teachers and students, audit log read API, engagement analytics.

---

## 1. Project Vision

**One-line pitch:** Every lesson, adapted for every learner - automatically.

**The problem:** In every classroom of 30 students, roughly 6 have learning differences (dyslexia, ADHD, autism, ESL, visual/hearing impairments). Teachers are legally required to "differentiate" instruction but cannot physically create 5+ versions of every worksheet. These students fall behind silently.

**The solution:** Lumi is a B2B SaaS platform that lets teachers upload any lesson material (PDF, Word, text, images) and instantly generates adapted versions tailored to each student's learning profile - delivered directly to their devices with custom formatting, audio, simplified language, and accessibility features.

**Target buyer:** Schools (K-12). Specifically: Head of Inclusion, SENCO, Learning Support Directors, IT Directors.

**Business model:** Per-student annual SaaS license ($8-15/student/year) OR per-school flat rate ($4-8K/year).

**Competition context:** Built for Safe AI Cup 2026 (UAE) - judged on Innovation (25%), Technical Execution (25%), Creative Tool Use (20%), Ethics/Sustainability (20%), Presentation (10%).

---

## 2. Core Architecture

The system has **three sides** connected through a central API:

```
┌──────────────────────┐       ┌──────────────────────┐
│  TEACHER PORTAL      │       │  STUDENT PORTAL      │
│  (web dashboard)     │       │  (PWA, mobile-first) │
│                      │       │                      │
│  - Upload lessons    │       │  - View assignments  │
│  - Manage classes    │       │  - Read adapted      │
│  - Define profiles   │       │    content           │
│  - Review AI output  │       │  - Listen to audio   │
│  - Distribute        │       │  - Track progress    │
│  - Track engagement  │       │  - Give feedback     │
└──────────┬───────────┘       └──────────┬───────────┘
           │                              │
           │      ┌────────────────┐      │
           └─────>│   NEST.JS API  │<─────┘
                  │  (Monolith)    │
                  │                │
                  │  - Auth (JWT)  │
                  │  - Upload      │
                  │  - Extract     │
                  │  - Adapt (LLM) │
                  │  - TTS         │
                  │  - Deliver     │
                  └────────┬───────┘
                           │
              ┌────────────┼────────────┐
              v            v            v
        ┌─────────┐  ┌─────────┐  ┌──────────┐
        │POSTGRES │  │  S3/    │  │EXTERNAL  │
        │         │  │  MinIO  │  │ APIs     │
        │- Users  │  │         │  │          │
        │- Classes│  │- Files  │  │- OpenAI  │
        │- Profs  │  │- Audio  │  │-ElevenLab│
        │- Adapts │  │- PDFs   │  │          │
        └─────────┘  └─────────┘  └──────────┘
```

---

## 3. Tech Stack (Fixed - do not substitute)

### Backend
- **Framework:** NestJS 10.x (TypeScript)
- **Database:** PostgreSQL 16
- **ORM:** Prisma 5.x
- **Auth:** Passport + JWT (access + refresh tokens)
- **File Storage:** MinIO (S3-compatible, runs in Docker) - swappable for AWS S3 in prod
- **File Processing:** Synchronous extraction (PDF, DOCX, TXT)
- **Validation:** class-validator + class-transformer
- **Docs:** Swagger/OpenAPI auto-generated

### Frontend
- **Framework:** React 18 + Vite (TypeScript)
- **Routing:** React Router v6
- **State:** TanStack Query (server state) + Zustand (client state)
- **Styling:** Tailwind CSS + shadcn/ui components
- **Forms:** React Hook Form + Zod
- **PWA:** vite-plugin-pwa (for student portal offline support)

### External Services
- **LLM:** OpenAI (via `openai` SDK) with JSON mode for structured output. Model is configurable via `OPENAI_MODEL` env (default `gpt-5.4-mini`). The adaptation pipeline uses the Responses API with `input_file` so the original lesson PDF/DOCX/etc. is read directly by the model.
- **Image generation:** OpenAI Images API, model `gpt-image-2`, fixed at `quality: low` and `size: 1024x1024`. Hard cap of **3 generated images per adaptation**, enforced in code. Each image stored in MinIO and served via an authenticated proxy. Cost recorded per adaptation.
- **TTS:** ElevenLabs (eleven_multilingual_v2) with built-in character-level timestamps for word-level timing.
- **Image search:** Pexels API (proxied through backend, Redis-cached 24h) - powers the in-lesson word-click photo popover.
- **OCR:** Tesseract.js (client or worker-side, free).

### Infrastructure
- **Local dev:** Docker Compose - postgres, redis, minio, backend, teacher-web, student-web
- **Cache:** Redis 7 (Pexels image-search cache, future rate-limit / session use)
- **Production (future):** Any VPS or Railway/Render - keep it swappable

### Project Structure (monorepo)
```
lumi/
├── docker-compose.yml
├── docker-compose.dev.yml
├── .env.example
├── README.md
├── PROJECT.md                    # This file
├── packages/
│   ├── backend/                  # NestJS API
│   │   ├── src/
│   │   │   ├── main.ts
│   │   │   ├── app.module.ts
│   │   │   ├── auth/             # JWT (teacher) + code/PIN (student)
│   │   │   ├── users/
│   │   │   ├── schools/
│   │   │   ├── classes/
│   │   │   ├── students/
│   │   │   ├── profiles/
│   │   │   ├── lessons/
│   │   │   ├── adaptations/
│   │   │   ├── llm/              # OpenAI integration (gpt-5.4-mini default)
│   │   │   ├── tts/              # ElevenLabs integration
│   │   │   ├── extraction/       # PDF/DOCX/TXT/image parsing
│   │   │   ├── storage/          # MinIO abstraction
│   │   │   ├── minio/            # MinIO client/bootstrap
│   │   │   ├── redis/            # Redis client (Pexels cache, rate limiting)
│   │   │   ├── student-portal/   # Student-facing API (lessons, events, image-search)
│   │   │   ├── analytics/        # Engagement metrics for teachers
│   │   │   ├── admin/            # School-admin CRUD (teachers, students)
│   │   │   ├── audit/            # Audit log read API
│   │   │   ├── compliance/       # GDPR/FERPA export + erasure
│   │   │   ├── health/           # /health endpoint
│   │   │   ├── prisma/           # Prisma service + bootstrapping
│   │   │   └── common/
│   │   ├── prisma/
│   │   │   ├── schema.prisma
│   │   │   └── migrations/
│   │   ├── test/
│   │   ├── Dockerfile
│   │   └── package.json
│   ├── teacher-web/              # React app (teacher portal)
│   │   ├── src/
│   │   ├── Dockerfile
│   │   └── package.json
│   ├── student-web/              # React PWA (student portal)
│   │   ├── src/
│   │   ├── Dockerfile
│   │   └── package.json
│   └── shared/                   # Shared types, constants
│       ├── src/
│       │   ├── types/
│       │   └── constants/
│       └── package.json
└── prompts/                      # Adaptation prompt
    └── baseline.md               # Single baseline used for every student
```

**Student-web component highlights:**
- `AppShell.tsx` - persistent layout route (`<Outlet />`) so `StudentNav` never re-mounts on navigation
- `WordClickPopover.tsx` - greedy longest-match tokenizer groups multi-word glossary terms (e.g. "climate change") into a single clickable span; popover renders Pexels image + photographer attribution + glossary definition, inheriting the active profile's font (incl. OpenDyslexic)
- `AudioPlayer.tsx` - claymorphism player driven by ElevenLabs character-level timestamps (converted to word-level)
- `PrefetchLink.tsx`, `LoadingBar.tsx`, `OfflineIndicator.tsx`, `ErrorBoundary.tsx`, `SkipLink.tsx`
- `lib/queries.ts` - typed React Query hooks (server state); `lib/usePexelsImage.ts` - image-search hook (1h staleTime, 24h gcTime)

**Design system:** Lumi orange palette (`lumi-500: #F97316`, `lumi-600: #EA580C`), Nunito typeface, claymorphism (`clay`, `clay-sm`, `clay-lg`, `clay-btn` utilities) with tactile press animations.

---

## 4. Learner Profiles (single baseline + render-side tags + per-student personalization)

> The profile is now a **render-side tag**, not a content branch. Every student gets the same baseline lesson - same words, same TTS, same checkpoints, same theme. The tag (DYSLEXIA / ADHD / none) only flips font and chunking in the student app. Documents and teacher notes do the real per-student personalization.

The single LLM baseline lives in `prompts/baseline.md` and is fed for every student regardless of tag. The system prompt does include `profileType` in the metadata it asks the model to emit, but content rules do NOT branch on it.

### Render-side differences

| Tag         | Font                     | Section view             | Pomodoro default |
|-------------|--------------------------|--------------------------|------------------|
| DYSLEXIA    | OpenDyslexic             | All-at-once (one scroll) | OFF (toggle on)  |
| ADHD        | Nunito/Inter (default)   | Chunked (one at a time)  | ON (toggle off)  |
| No profile  | Nunito/Inter (default)   | All-at-once              | OFF              |

Theme, voice, audio, glossary, and checkpoints are identical for every student. The student can override font size, line spacing, theme bg, and Pomodoro on/off in Settings -> Display / Focus.

### Shared content rules (baseline.md)

- Max 12 words per sentence
- Active voice only
- Replace complex everyday vocabulary with simpler alternatives (preserve subject terminology)
- Break long paragraphs into 2-3 sentence micro-paragraphs
- Glossary entries with syllable breaks for 3+-syllable subject terms
- Never remove learning objectives or factual content
- Each section stands alone (so chunked viewers can read out of order)

### Shared assistive features

- **Per-section TTS** with calm narrator voice (ElevenLabs `eleven_multilingual_v2`, default voice `onwK4e9ZLuTAKqWW03F9` - Daniel - overridable via `ELEVENLABS_VOICE_ID`). `voice_settings: { stability: 0.75, similarity_boost: 0.75, style: 0, use_speaker_boost: true }`. Audio is generated and stored per section so the player can stop at section boundaries.
- **Word-by-word highlighting** synced from per-section character-level alignment. The narration structure (heading / content / glossary / checkpoint ranges) is stored alongside each section's audio with **local** word indices so highlighting works correctly section-by-section.
- **Auto-play next section** (optional, off by default) - the player advances to the next section automatically when audio ends.
- **Pomodoro timer** (floating clay widget, bottom-right) - Focus 25 / Break 5 by default, durations adjustable in Settings. Default ON for ADHD, OFF for DYSLEXIA, both overridable in Settings -> Focus. Phase transitions play a synthesized two-note WebAudio chime (skipped under prefers-reduced-motion).

### Per-student context (the personalization layer)

Beyond the baseline profile, each student has:
- **Teacher notes** (`Student.teacherNotes`) - free-text observations from the teacher about what works. Highest-priority signal during adaptation.
- **Documents** (`StudentDocument`) - PDFs/DOCX/TXT/JPG/PNG uploaded by the teacher. Categorized as `ASSESSMENT`, `IEP`, `MEDICAL`, `BEHAVIORAL`, `WORK_SAMPLE`, `OTHER`. Text-bearing files are extracted and used as diagnostic context for the LLM. Documents themselves are NEVER quoted to the student.

When generating an adaptation, the LLM receives: profile baseline rules + teacher notes + first ~2k chars of each document (concatenated, labeled by category) + the original lesson + an optional one-time teacher hint. Priority order (highest first): hint > notes > documents > profile baseline. Learning objectives are preserved 100%.

---

## 5. Feature Set

### 5.1 Teacher Portal Features

**Authentication & setup**
- Email/password signup (school-code validated)
- JWT auth with refresh tokens
- School admin approves teacher accounts
- Profile: name, subjects, grade levels

**Class management**
- Create classes (name, grade, subject)
- Add students manually OR via CSV import
- Assign students to learner profiles (multiple allowed per student)
- Customize profile defaults per student (e.g., dyslexia + L1 Spanish)

**Lesson upload & adaptation (per-student)**
- Drag-and-drop upload: PDF, DOCX, TXT, image (JPG/PNG)
- Paste-text option
- Auto text extraction preview (editable)
- Click "Adapt" -> student-picker (defaults to every student in the class who has any context). Indicators per student: profile pill, doc count, notes flag.
- Filter: All / With profile / With context / Missing context.
- Warning banner if any selected student has zero context (adaptation will be generic).
- Submit -> per-student generation in sequence -> progress dot per student.
- Review per-student tabs: original vs personalized side-by-side, "Why this version?" panel showing the documents + notes + profile that fed the LLM, regenerate-with-hint, inline edit, approve & distribute.
- Each adaptation row stores a `personalContext` snapshot (document IDs, notes, hint, generated-at) for trust + audit.

**Distribution & monitoring**
- Student-facing link OR push to student portal accounts
- Track: who opened, time spent, completion, checkpoint answers
- Simple engagement dashboard
- Export class report (PDF)

**Settings**
- Default voice for TTS per profile
- Default L1 for ESL students in their class
- Branding: school logo on student-facing materials

### 5.2 Student Portal Features (PWA)

**Authentication**
- Login with school-issued code + PIN (simple for young students)
- OR magic link via teacher

**Home**
- "My lessons" list (most recent first)
- Progress summary
- Streak/encouragement (age-appropriate)

**Lesson viewer** (adapts UI to student's profile)
- Render adapted content per their profile's format rules
- Audio controls (play, pause, speed)
- Word-click interactions (definitions, translations)
- Checkpoint/comprehension questions
- Mark as complete

**Accessibility controls** (always available)
- Font size adjustment (+/- buttons)
- Theme toggle (light / dark / high contrast / dyslexia-cream)
- Read aloud (master toggle)
- Language toggle (for ESL: English <-> L1)

**Feedback**
- Thumbs up/down on adaptation ("Was this helpful?")
- Free-text feedback (optional, reviewed by teacher)

**Offline mode**
- Cached lessons work without internet
- Audio pre-downloaded when on wifi

### 5.3 System Features (Backend)

**Extraction pipeline**
- PDF -> text + structure (pdf-parse or pdfjs)
- DOCX -> text + structure (mammoth)
- Image -> text (Tesseract.js worker)
- Normalize all inputs to canonical JSON format: `{title, sections: [{heading, paragraphs, images, lists}]}`

**Adaptation pipeline (per-student personalization)**
- Receives a lesson + a list of `studentIds`
- For each studentId in sequence:
  1. Load student -> profile tag (DYSLEXIA / ADHD / null), `documents` (extracted text + raw file from MinIO when available), `teacherNotes`. The single baseline (`prompts/baseline.md`) is loaded for every student regardless of tag.
  2. Build `personalContext` object (profileType, documents [id+filename+category+excerpt], teacherNotes, studentName, optional hint).
  3. Build system + user prompt (`LlmService.adaptForStudent`) that explicitly forbids leaking document content to the student, preserves learning objectives 100%, and prioritises hint > notes > documents > baseline. Includes a "Visual aids" section explaining when to emit `generatedImages` blocks.
  4. Call OpenAI Responses API with `text.format = { type: 'json_object' }` and `input_file` blocks for the lesson + student documents.
  5. **Image post-processor**: walk the JSON, find every `generatedImages` block, hard-cap at 3, kick off `images.generate({ model: env OPENAI_IMAGE_MODEL, quality: 'low', size: '1024x1024' })` for each in parallel via `Promise.allSettled`. Successes upload PNG to MinIO at `lessons/{lessonId}/adaptations/{adaptationId}/generated/{imageId}.png` and rewrite into a final `images[]` entry. Failures are dropped (no broken placeholders) and audited. Cost + count are persisted on the `Adaptation` row.
  6. Validate JSON, persist `Adaptation` row keyed by `(lessonId, studentId)` with `personalContext` snapshot, `profileType`, image cost, image count.
  7. Auto-trigger TTS for any student with a DYSLEXIA or ADHD tag.
  8. Audit-log full prompt, response, document IDs, hash of `teacherNotes`, hint, token usage. Each generated image gets its own `IMAGE_GENERATED` audit row carrying the full prompt sent to the image model.
  9. Run inline PII-leak probes on both the adapted output AND each image prompt; flag (don't block) any leak.
- Regenerate-with-hint: `POST /adaptations/:id/regenerate { hint }` re-runs the per-student flow for that pair with the hint added.
- Per-image controls: `POST /adaptations/:id/generated-images/:imageId/regenerate { prompt? }` and `DELETE` the same. Both are teacher-only.

**TTS pipeline (per-section)**
- Walks the adaptation's sections; for each one slices the section's narration text, calls ElevenLabs `/with-timestamps` (`eleven_multilingual_v2`, single calm voice from `ELEVENLABS_VOICE_ID`, conservative `voice_settings`), and stores the resulting audio + per-section character-level alignment.
- Converts character alignment to word-level. Localizes the narration structure (heading / content / glossary / checkpoint ranges) so word indices are zero-based PER SECTION and the frontend can highlight correctly section-by-section.
- Stores audio files in MinIO at `audio/{adaptationId}/section-{idx}-{uuid}.mp3` and an `audioAlignment` JSON of shape `{ method: 'elevenlabs_v2', sections: [{ audioUrl, words, structure }] }` on the `Adaptation` row.
- Student endpoint `GET /me/lessons/:id/audio?section=N` streams the requested section; legacy single-file requests fall back to the root audio.

**Analytics**
- Log all adaptations (for bias auditing)
- Student engagement events (view, complete, time-spent)
- Weekly report generation for teachers

**Ethics safeguards**
- Human-in-the-loop: no adaptation reaches student without teacher approval (configurable)
- Bias audit log: every prompt + response stored for review
- Student data isolation: strict row-level permissions by school
- No student data sent to external services for training

---

## 6. Data Model (Prisma Schema Overview)

```
School
  - id, name, country, createdAt
  - <-> teachers, students, classes

User (teacher)
  - id, schoolId, email, passwordHash, role (TEACHER|ADMIN), name
  - <-> classes

Class
  - id, schoolId, teacherId, name, grade, subject
  - <-> students (many-to-many via ClassStudent), lessons

Student
  - id, schoolId, studentCode, pin, firstName, lastName, l1Language, teacherNotes
  - <-> classes (many-to-many via ClassStudent), profiles (many-to-many), adaptations, documents

StudentDocument
  - id, studentId, uploadedById, originalFileUrl, filename, mimeType, fileSize
  - category (ASSESSMENT|IEP|MEDICAL|BEHAVIORAL|WORK_SAMPLE|OTHER)
  - extractionStatus (PENDING|COMPLETED|FAILED), extractedText (Json), extractionError

ClassStudent (junction: many-to-many between Class and Student)
  - studentId, classId   (composite PK)

LearnerProfile (two baselines)
  - id, type (DYSLEXIA|ADHD), config (JSON)

StudentProfile (join: which profiles apply to which students, with overrides)
  - studentId, profileId, overrides (JSON)

Lesson
  - id, classId, teacherId, title, originalFileUrl, extractedContent (JSON), status, createdAt
  - <-> adaptations

Adaptation
  - id, lessonId, studentId (NOT NULL - adaptations are now student-scoped),
    profileType (nullable - DYSLEXIA / ADHD / null), adaptedContent (JSON),
    audioUrl, audioAlignment, personalContext (JSON snapshot of documents+notes+hint),
    imageGenerationCostUsd (Decimal), generatedImageCount (Int),
    status, createdAt, approvedAt, approvedBy
  - <-> engagement events
  - adaptedContent.sections[*].images[]: { id, url, alt, caption, placement,
    generated: true, generationPrompt, model, quality, size, costUsd, storageKey }

EngagementEvent
  - id, adaptationId, studentId, eventType (VIEW|COMPLETE|CHECKPOINT_ANSWER|FEEDBACK), payload (JSON), createdAt

AuditLog
  - id, actorId, action, resourceType, resourceId, payload, createdAt
```

---

## 7. API Surface (High-Level)

```
Auth
  POST   /auth/register          (teacher signup with school code)
  POST   /auth/login
  POST   /auth/refresh
  POST   /auth/student-login     (student code + PIN)

Schools (admin only)
  GET    /schools/:id
  PATCH  /schools/:id

Classes
  GET    /classes                (teacher's classes)
  POST   /classes
  GET    /classes/:id
  PATCH  /classes/:id
  DELETE /classes/:id

Students
  GET    /students                     (list)
  GET    /students/:id                 (one student with profile, classes, notes)
  POST   /students                     (create)
  PATCH  /students/:id                 (update)
  DELETE /students/:id
  GET    /classes/:id/students
  POST   /classes/:id/students/import  (CSV)
  POST   /students/:id/profiles        (assign DYSLEXIA or ADHD baseline)
  DELETE /students/:id/profiles/:type
  PATCH  /students/:id/notes           (update teacherNotes)

Student documents
  GET    /students/:id/documents
  POST   /students/:id/documents       (multipart upload - PDF/DOCX/TXT/JPG/PNG)
  GET    /students/:id/documents/:docId
  GET    /students/:id/documents/:docId/file   (stream raw file)
  PATCH  /students/:id/documents/:docId        (update category)
  DELETE /students/:id/documents/:docId        (deletes from MinIO too)

Lessons
  POST   /lessons/upload         (multipart: file + classId)
  POST   /lessons/text           (paste-in)
  GET    /lessons/:id
  GET    /lessons/:id/extraction (preview extracted content)
  PATCH  /lessons/:id/extraction (edit extraction before adaptation)
  POST   /lessons/:id/adapt      ({ studentIds: string[] })  <- student-picker, per-student generation
  GET    /lessons/:id/adaptations

Adaptations
  GET    /adaptations/:id
  PATCH  /adaptations/:id              (teacher edits adaptedContent)
  POST   /adaptations/:id/approve
  POST   /adaptations/:id/distribute
  POST   /adaptations/:id/regenerate   ({ hint })  <- regenerate this student's adaptation with a one-time teacher hint
  POST   /adaptations/:id/generate-audio

  GET    /adaptations/:id/generated-images/:imageId                     (student or teacher; streams PNG)
  POST   /adaptations/:id/generated-images/:imageId/regenerate ({ prompt? })  (teacher; regenerates one image, optionally with a new prompt)
  DELETE /adaptations/:id/generated-images/:imageId                    (teacher; removes from MinIO + content)

Student portal  (all under /api/me, JWT-guarded)
  GET    /me/lessons             (student's assigned adaptations)
  GET    /me/lessons/:id
  POST   /me/lessons/:id/event   (view/complete/feedback)
  GET    /me/progress            (streak, completed, in-progress, recent activity)
  GET    /me/image-search?q=word (Pexels proxy - Redis-cached 24h)

Admin / audit / compliance
  GET    /audit                  (filterable audit log)
  /admin/*                       (school-admin CRUD over teachers, students)
  /compliance/*                  (GDPR/FERPA: data export + right-to-erasure)
  /analytics/*                   (engagement aggregates for teachers)
```

---

## 8. Development Phases

> **Rules for Claude Code:**
> 1. Complete ONE phase at a time. Do not proceed to the next phase until the user explicitly says so.
> 2. At the end of each phase, provide a brief summary of what was done and how to verify it runs.
> 3. Write clean, documented code. Use DTOs, proper typing, comments on non-obvious logic.
> 4. Each phase should leave the project in a runnable state.
> 5. Use environment variables for all secrets/URLs (never hardcode).
> 6. Write meaningful error messages - this will be demoed to judges.

---

### **Phase 1 - Foundation & Docker Setup**

**Goal:** A working monorepo with Docker Compose spinning up all services. No features yet, just skeleton.

**Tasks:**
1. Initialize monorepo structure (`packages/backend`, `packages/teacher-web`, `packages/student-web`, `packages/shared`)
2. Set up `docker-compose.yml` with: postgres, minio, backend, teacher-web, student-web
3. Create NestJS backend skeleton with health check endpoint (`GET /health` returns `{status: 'ok', services: {db, minio}}`)
4. Create Vite + React skeletons for both teacher-web (port 5173) and student-web (port 5174) with Tailwind configured
5. Set up `shared` package with basic types export
6. Create `.env.example` with every needed variable documented
7. Write a clear `README.md` with setup instructions: `git clone -> cp .env.example .env -> docker compose up -> visit localhost:3000/health`
8. Configure ESLint + Prettier across packages
9. Set up Prisma with empty schema, verify it connects to Postgres

**Deliverable:** `docker compose up` works. Health check returns OK with all 3 services connected. Both React apps load a "Lumi - Teacher Portal / Student Portal" landing page with Tailwind styles applied.

---

### **Phase 2 - Database Schema & Auth**

**Goal:** Full data model migrated. Teacher signup/login working. Student code-based login working.

**Tasks:**
1. Implement complete Prisma schema from Section 6
2. Run initial migration
3. Create seed script with: 1 school, 2 teachers, 1 class, 6 students (one per profile type), all 6 learner profiles
4. Implement `AuthModule`: register, login, refresh, JWT guard, role guard (TEACHER, ADMIN, STUDENT)
5. Implement `UsersModule` and `SchoolsModule` (basic CRUD for teachers)
6. Implement student login flow (code + PIN)
7. Teacher-web: login + register pages, auth context, protected route wrapper
8. Student-web: login page (code + PIN, large buttons, simple UI)
9. Swagger docs at `/api/docs`

**Deliverable:** Seed runs. Teacher can register/login at teacher-web and see an empty dashboard. Student can log in at student-web with seeded code+PIN. Swagger shows all auth endpoints.

---

### **Phase 3 - Class & Student Management**

**Goal:** Teachers can create classes, add students, assign learner profiles.

**Tasks:**
1. Backend: `ClassesModule`, `StudentsModule`, `ProfilesModule` with full CRUD per API spec
2. CSV import endpoint for bulk student creation
3. Learner profile assignment with overrides support
4. Teacher-web: Classes page (list, create, edit, delete)
5. Teacher-web: Class detail page (student roster, add student modal, CSV import)
6. Teacher-web: Student detail panel (assign/remove learner profiles, set L1 for ESL, overrides UI)
7. Proper authorization: teachers only see their own school's data

**Deliverable:** Teacher can create a class, add 5 students, assign different profiles to each, import 20 more students via CSV. All data persists. Authorization prevents cross-school access.

---

### **Phase 4 - Lesson Upload & Content Extraction**

**Goal:** Teachers can upload lesson materials in multiple formats and the system extracts clean structured content.

**Tasks:**
1. Backend: `StorageModule` abstraction over MinIO (upload, signed URL generation)
2. Backend: `ExtractionModule` with handlers for PDF (pdf-parse), DOCX (mammoth), TXT, image (Tesseract worker)
3. Normalize all outputs to canonical JSON: `{title, sections: [{heading, paragraphs[], images[], lists[]}]}`
4. Backend: `LessonsModule` with upload endpoint (multipart), text-paste endpoint, get endpoint, extraction-preview endpoint, extraction-edit endpoint
5. Run extraction synchronously (move to background processing in future)
6. Teacher-web: Upload page with drag-drop zone, paste-text tab, file-type validation
7. Teacher-web: Extraction preview page - shows parsed content with ability to edit before adaptation

**Deliverable:** Teacher uploads a real PDF worksheet, sees extracted content in canonical format in browser, can edit and save corrections.

---

### **Phase 5 - LLM Adaptation Engine (Core IP)**

**Goal:** The heart of the product. Teacher clicks "Adapt" and gets quality adaptations for all 6 profiles.

**Tasks:**
1. Create `prompts/` directory with detailed system prompts for all 6 profiles. Each prompt:
   - Defines the profile's rationale
   - Gives transformation rules
   - Specifies strict output JSON schema
   - Includes 1-2 few-shot examples
2. Backend: `LlmModule` wrapping OpenAI SDK (`openai`) with retry/error handling, JSON mode, token usage tracking
3. Backend: `AdaptationsModule` - receives lesson + profile, runs LLM, validates response, stores
4. Run adaptations sequentially per profile (move to background processing in future)
5. Progress tracking: frontend can poll or subscribe for completion
6. Schema validation on LLM output (Zod) - if invalid, retry once with error feedback in prompt
6b. Use OpenAI's `response_format: { type: 'json_object' }` for structured output enforcement, with Zod as safety net
7. Store raw prompt + response in AuditLog for bias review
8. Teacher-web: Adaptation trigger UI (select profiles, confirm), progress view, side-by-side diff (original vs each adapted version)
9. Teacher-web: Inline editor for adapted content (teacher can fix mistakes)
10. Teacher-web: Approve & distribute button

**Deliverable:** Teacher uploads a real 8th-grade science worksheet, hits "Adapt for all 6 profiles", and within ~60 seconds sees 6 visibly different, high-quality adaptations. Can edit and approve each.

---

### **Phase 6 - Student Portal & Lesson Viewer**

**Goal:** Students log in and experience lessons rendered in their profile's format.

**Tasks:**
1. Student-web: Home screen (assigned lessons list, progress indicators)
2. Student-web: Lesson viewer component that renders adapted content
3. Six distinct CSS themes (one per profile) applied via CSS variables
4. OpenDyslexic font bundled, served from student-web
5. Accessibility controls bar (font size, theme, read-aloud toggle)
6. Checkpoint/comprehension question UI (for ADHD chunked mode and others)
7. Progress tracking events sent to backend (`POST /me/lessons/:id/event`)
8. Complete button + feedback thumbs up/down
9. Mobile-first responsive layout

**Deliverable:** Demo flow works end-to-end. Login as dyslexia-profile student -> open assigned lesson -> see OpenDyslexic font, cream background, short sentences. Log in as ADHD student -> same lesson but chunked with progress bar. Etc for all 6.

---

### **Phase 7 - TTS Audio Generation**

**Goal:** Audio narration works for profiles that need it (dyslexia, visual impairment, ESL).

**Tasks:**
1. Backend: `TtsModule` wrapping ElevenLabs TTS (eleven_multilingual_v2) with profile-specific voices
2. Voice config per profile (Sarah/Liam/Chris/Alice/Daniel), auto-generated per adaptation
3. ElevenLabs returns audio + character-level timestamps in one API call - no separate alignment step
4. Audio generation runs inline after adaptation (auto-triggered, TTS failure non-blocking)
5. Store audio MP3 in MinIO, serve via authenticated proxy endpoint
6. Student-web: claymorphism audio player with play/pause/speed controls
7. Word-level highlighting driven by ElevenLabs character-to-word timestamp conversion

**Deliverable:** Dyslexia student hits play -> hears ElevenLabs TTS narration with words highlighting as spoken, driven by built-in character-level timestamps. ESL student hears English with word-synced highlighting.

---

### **Phase 8 - Delivery, Monitoring & Analytics**

**Goal:** Teachers see who engaged with what, how long, completion rates.

**Tasks:**
1. Backend: engagement event aggregation queries
2. Teacher-web: Class engagement dashboard
   - Who opened each lesson
   - Time spent per student per lesson
   - Completion rates
   - Checkpoint answer summaries
   - Feedback thumbs
3. Weekly report PDF generation (background job)
4. Student-web: personal progress page (streak, lessons completed)
5. Notifications: teacher gets alert when student completes OR struggles (low time + no completion)

**Deliverable:** Teacher dashboard shows real engagement data from seeded demo students. Weekly report PDF can be downloaded.

---

### **Phase 9 - Ethics, Audit & Safeguards**

**Goal:** The 20% ethics judging criterion, embodied in actual code.

**Tasks:**
1. Backend: `AuditModule` with full audit logging of all adaptations, approvals, data access
2. Admin UI: audit log viewer with filters (actor, action, date, resource)
3. Backend: bias detection probe - scheduled job that samples adaptations and checks for: oversimplification (compare reading-level target vs actual), content omission (key terms preserved?), stereotype flags
4. Bias audit dashboard (school admin view)
5. Data export tool (GDPR/FERPA compliance - export all data on a student)
6. Data deletion tool (right to erasure)
7. Settings page: configure whether adaptations auto-distribute or require manual approval
8. Privacy policy + ethics statement page linked from both portals
9. Rate limiting on all APIs

**Deliverable:** Admin can pull up complete audit trail for any adaptation. Bias probe runs weekly and surfaces flagged adaptations for review. Data export produces a clean JSON file for any student.

---

### **Phase 10 - PWA, Offline & Polish**

**Goal:** Student app installable as PWA, works offline with cached lessons. Production-quality polish throughout.

**Tasks:**
1. Configure vite-plugin-pwa on student-web
2. Service worker strategy: cache adapted lesson JSON + audio files + fonts
3. Offline indicator + graceful offline UX
4. "Install app" prompt
5. Teacher-web polish: loading states, empty states, error boundaries, toast notifications
6. Student-web polish: encouragement animations, accessibility audit (axe-core), keyboard nav test, screen-reader test
7. Performance: lazy loading, code splitting, Lighthouse score 90+
8. i18n scaffolding for Arabic/English UI (prepare for future expansion)
9. Final UX pass on all pages

**Deliverable:** Student-web installs on phone as PWA, loads previously-viewed lessons offline. Both apps feel polished and professional.

---

### **Phase 11 - Demo Readiness**

**Goal:** The product is ready to show to judges and pilot schools.

**Tasks:**
1. Rich demo seed data: 1 demo school, 3 teachers, 3 classes, 20 realistic students with varied profiles, 5 pre-uploaded sample lessons (science, history, English, math, art), pre-generated adaptations for all
2. "Demo mode" toggle: one-click reset to pristine demo state
3. Landing page for the marketing site (`/`) - teacher and student login clearly labeled, explainer video placeholder, feature highlights, ethics commitment
4. Admin-generated test credentials printed in console on first boot
5. Deployment guide: how to deploy this to a VPS (nginx config, SSL, production env vars, backup strategy)
6. Performance test: 50 concurrent adaptations don't crash the system
7. Final polish pass on copy, error messages, empty states
8. Record a 3-minute demo video script (included as `DEMO_SCRIPT.md`)

**Deliverable:** `docker compose up` on a fresh machine produces a fully-working, demo-ready environment in under 5 minutes. Every user flow works flawlessly end-to-end. Ready to pitch.

---

## 9. Success Criteria (End State)

When all phases are complete, the following statements should all be true:

- A teacher can sign up, create a class, add 30 students with varied profiles, upload a real PDF lesson, click one button, review 6 adaptations, approve and distribute - all in under 5 minutes.
- A student can log in on their phone, see their assigned lesson rendered specifically for their profile, interact with it (audio, definitions, checkpoints), and complete it.
- The teacher sees real-time engagement data and gets a weekly report.
- Every adaptation is auditable; the bias probe runs weekly; data export/deletion works.
- The entire system runs on a single `docker compose up` command.
- The codebase is clean, typed, tested where critical, and documented.
- The project can be demoed to judges with zero hiccups in a 5-minute live demo.

---

## 9b. Cost controls

- **Generated images** are capped at 3 per adaptation, enforced in the post-processor (not just the prompt). Anything beyond is dropped with a warning + `IMAGE_GENERATION_CAPPED` audit row.
- All images are `gpt-image-2` low-quality 1024×1024 (~$0.006 each at integration time). Each adaptation row stores `imageGenerationCostUsd` and `generatedImageCount`.
- Image-generation failures NEVER fail the adaptation - failed blocks are dropped silently from the lesson; the text + audio still get delivered.

## 10. Non-Goals (Explicitly Out of Scope for MVP)

- Real-time collaboration between teachers
- Parent accounts/portal (future phase)
- Video content adaptation
- Live tutoring / chatbot features
- Grading / assessment generation (adjacent product)
- Full LMS replacement (we integrate with, we don't replace)
- Mobile native apps (PWA is enough for MVP)

---

## 11. Notes for Claude Code

- **Pace yourself.** Each phase is designed to be completable in one focused session.
- **Don't over-engineer.** MVP quality, not FAANG-scale. We need working demos, not perfect architecture.
- **Keep commits atomic.** One phase = one or more clean commits with clear messages.
- **Ask before deviating.** If a task in a phase seems wrong or unclear, ask the user before implementing differently.
- **Document as you go.** Update README.md whenever setup changes.
- **Test the critical path.** Auth, adaptation generation, and student lesson rendering must never break.
- **Use the shared package.** Any type or constant used by both frontend and backend lives in `packages/shared`.

When the user says **"Start Phase N"**, begin that phase. When finished, reply with:
1. A summary of what was built
2. How to verify it works (exact commands to run)
3. Any deviations from the spec and why
4. "Ready for Phase N+1 when you are."

Then wait.
