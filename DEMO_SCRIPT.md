# Lumi Demo Script (3 Minutes - Per-Student Personalization)

## Setup
- Open two browser tabs: Teacher Portal (`localhost:5173`) and Student Portal (`localhost:5174`)
- `docker compose up` with the seeded database (`npx prisma migrate deploy && npx ts-node prisma/seed.ts`)
- The seed creates a demo class with 6 students - Sara, Maya (dyslexia), Ahmad, Layla (ADHD), Omar, Noura (no profile). Sara and Ahmad already have a fake assessment + IEP / behavior log seeded.

---

## Act 1 - The Problem (30 s)

> "In every classroom of 30, around 6 students have learning differences. Each student is different from the next. The current 'one adapted version per profile' approach still produces a generic Dyslexia version that doesn't know that Sara loves football and freezes on long passages. Lumi fixes this by adapting every lesson **per student**, using the teacher's notes and uploaded documents."

---

## Act 2 - Build Sara's Context (45 s)

In **Teacher Portal**:

1. **Students -> Sara Al-Marzouqi**.
2. Show the **Documents** card already has `sara-assessment-q3-2025.txt` and `sara-iep-2026.txt` (seeded). Drag in one new file (or skip - the seeded ones are enough).
3. Show the **Teacher notes** card: "Sara responds well to lessons broken into 3 mini-quests with small wins… loves football." Add one sentence and watch the "Saving… / Saved 2s ago" indicator confirm auto-save.

> "Anything I drop here - assessments, IEPs, or just my own observations - flows into the AI when I adapt a lesson. Sara's documents stay private to me; the AI never quotes them back to her."

---

## Act 3 - Adapt the Lesson for the Whole Class (60 s)

1. **Lessons -> Photosynthesis Worksheet -> Adapt** (or upload a new lesson if none exists).
2. The student-picker appears with all 6 demo students. Indicators show which have profiles, documents, and notes; the bottom warning flags any student with no context.
3. Default selection picks the 4 students with context. Click **Adapt for 4 students**.
4. Watch the per-student progress dots flip from yellow (generating) to green (done). Sara's also runs TTS automatically (DYSLEXIA profile).

> "One click, four personalized versions. Sara's uses football examples and 12-word sentences because that's what her notes say. Ahmad's chunks every 150 words with a quick quiz because his behavior log says he drifts after 3 minutes."

---

## Act 4 - Review with "Why this version?" (30 s)

1. The review tabs appear. Click **Sara**.
2. Expand **> Why this version for Sara?** - the panel shows Profile: DYSLEXIA, both documents (`sara-assessment-q3-2025.txt - ASSESSMENT`, `sara-iep-2026.txt - IEP`), and the verbatim teacher notes that fed the LLM.
3. Show the side-by-side: original technical paragraph on the left, Sara's short-sentence football-flavored version on the right.
4. Click **Approve & Distribute**.

> "Trust comes from transparency. Every adaptation lists exactly which documents and notes the AI saw - and the audit log saves the full prompt and response for school admins."

---

## Act 5 - Sara's View (30 s)

In **Student Portal**, log in as Sara (code printed by seed, PIN `1234`):

1. Sara's home shows the new lesson.
2. Open it - OpenDyslexic, cream background, short sentences, click any underlined glossary word and a Pexels photo + definition appears.
3. Tap the audio player; watch words highlight in real time.

> "She gets a lesson made for her - not a generic Dyslexia version, but one that uses her teacher's notes. Same lesson, completely different experience for Ahmad next door."

---

## Optional: Regenerate-with-hint demo (15 s)

In the review screen, click **Regenerate with hint…**, type "Make examples about basketball this time," click Regenerate. New version appears in seconds with basketball examples - and the personalContext snapshot for that adaptation now records the hint.

---

## Closing

> "Two profile baselines, infinite per-student variations - driven by the teacher's own knowledge and documents, not just a category label. That is real differentiated instruction, automated."
