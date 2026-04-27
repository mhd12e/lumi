# LearnBridge Demo Script (3 Minutes)

## Setup
- Open two browser tabs: Teacher Portal (localhost:5173) and Student Portal (localhost:5174)
- Have the demo seed data running (`docker compose up` with seeded database)

---

## Act 1: The Problem (30 seconds)

**Narration:**
> "In every classroom of 30 students, roughly 6 have learning differences — dyslexia, ADHD, autism, ESL needs, visual or hearing impairments. Teachers are required to differentiate instruction, but creating 5+ versions of every worksheet is physically impossible. These students fall behind silently."

---

## Act 2: Teacher Uploads a Lesson (45 seconds)

**In Teacher Portal (teacher1@learnbridge.demo / password123):**

1. Show the dashboard — 3 classes, 20 students, lessons overview
2. Navigate to **8A Science** class — show the student roster with profile badges
3. Click **Lessons** — show existing lessons
4. Click **+ New Lesson** → **Paste Text** tab
5. Paste a short science paragraph about the water cycle
6. Show the **extraction preview** — structured sections, headings, paragraphs

**Say:** "Any teacher can upload a PDF, Word doc, or paste text. LearnBridge automatically structures the content."

---

## Act 3: AI Adapts for Every Profile (60 seconds)

1. Click **Adapt** on the lesson
2. Select all 6 profiles → click **"Adapt for 6 Profiles"**
3. Wait ~30-60 seconds for GPT-4o to generate all adaptations
4. Show the **side-by-side results**:
   - **Dyslexia**: Short sentences, simple vocabulary, glossary with syllable breaks
   - **ADHD**: Chunked content with checkpoint questions
   - **Autism**: Literal language, idioms flagged and explained
   - **ESL**: Simplified grammar, bilingual glossary terms
   - **Visual**: Detailed text descriptions, navigation cues
   - **Hearing**: Visual-first layout, icon indicators
5. Click **Approve** then **Distribute**

**Say:** "One click, six different versions — each backed by research on how these students learn best. The teacher reviews and approves before anything reaches students."

---

## Act 4: Student Experience (30 seconds)

**In Student Portal (STU-001 / PIN 1234 — Layla, Dyslexia profile):**

1. Show the home screen — lesson appears with "New" badge
2. Open the lesson — point out:
   - **OpenDyslexic font** on cream background
   - **Short sentences** (max 12 words)
   - **Glossary** with syllable breaks
   - **Audio player** with word highlighting (if TTS generated)
   - **Font size controls** (A-/A+)
3. Complete the lesson, give thumbs-up feedback

**Say:** "Layla sees her lesson in OpenDyslexic font with short sentences and audio narration. Every word highlights as it's spoken."

**Quick switch to STU-002 (Omar, ADHD):**
4. Show the same lesson but chunked with progress bar and checkpoint questions

**Say:** "Omar sees the exact same lesson — but chunked with progress tracking and quiz questions to stay engaged."

---

## Act 5: Ethics & Analytics (15 seconds)

**Back in Teacher Portal:**
1. Show **Analytics** — who opened, completed, gave feedback
2. Show **Audit Log** — every AI generation logged
3. Show **Ethics** page — human-in-the-loop, data privacy, no training on student data

**Say:** "Every adaptation is auditable. Data export and deletion comply with GDPR and FERPA. Teachers always have the final say."

---

## Closing (10 seconds)

**Say:** "LearnBridge: every lesson, adapted for every learner — automatically. Built for the Safe AI Cup 2026."

---

## Key Points to Emphasize for Judges

- **Innovation (25%)**: 6 research-backed learner profiles with distinct UI themes and content transformations
- **Technical Execution (25%)**: Full-stack NestJS + React + GPT-4o + ElevenLabs, Docker Compose, 49 API endpoints
- **Creative Tool Use (20%)**: GPT-4o for LLM adaptation, ElevenLabs for TTS with word-level highlighting, structured JSON output
- **Ethics (20%)**: Human-in-the-loop, full audit trail, GDPR compliance, bias monitoring, no training on student data
- **Presentation (10%)**: Live end-to-end demo, real AI-generated content, installable PWA

## Demo Credentials

| Portal   | Credential | Password/PIN |
|----------|-----------|-------------|
| Teacher  | teacher1@learnbridge.demo | password123 |
| Admin    | teacher2@learnbridge.demo | password123 |
| Teacher  | teacher3@learnbridge.demo | password123 |
| Student  | STU-001 through STU-020   | PIN: 1234   |

School code for registration: **DEMO-2026**
