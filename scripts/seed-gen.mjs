#!/usr/bin/env node
/**
 * Lumi demo seed generator.
 *
 * Runs INSIDE the backend container (it relies on /app/node_modules and the
 * backend HTTP server reachable on localhost:3000). Drives the canonical
 * teacher-portal flow via the HTTP API, then patches teacherNotes / l1Language
 * / engagement events directly via Prisma (those fields aren't exposed on
 * UpdateStudentDto).
 *
 * Usage (from host):
 *   docker cp /root/lumi/scripts/seed-gen.mjs lumi-backend-1:/tmp/seed-gen.mjs
 *   docker exec lumi-backend-1 node /tmp/seed-gen.mjs
 *
 * Requires the backend to be running with DEMO_MODE=false and the API keys
 * (OPENAI_API_KEY, ELEVENLABS_API_KEY, PEXELS_API_KEY) set in its environment.
 */
import fs from 'node:fs/promises';
import path from 'node:path';

const API = 'http://localhost:3000/api';
const PRISMA_PKG = '/app/node_modules/@prisma/client/index.js';

const ADMIN = {
  email: 'm.abdelrahim@alnooris.com',
  password: 'demo1234',
  name: 'Mohamed Abdelrahim',
  schoolName: 'Al Noor International School',
  schoolCode: 'ALNOOR',
};

const STUDENTS = [
  {
    firstName: 'Mohamad',
    lastName: 'Al Hammadi',
    pin: '1234',
    l1Language: 'ar',
    profiles: ['DYSLEXIA'],
    teacherNotes:
      'Bright student who tires quickly on long passages. Pre-teaching vocabulary visually and using larger spacing keeps him engaged. He prefers audio narration over silent reading.',
  },
  {
    firstName: 'Fatima',
    lastName: 'Al Marzooqi',
    pin: '1234',
    l1Language: 'ar',
    profiles: ['ADHD'],
    teacherNotes:
      "Very curious and quick to answer, but easily loses focus on multi-step tasks. Short chunks with checkpoints work well; she lights up when content includes images.",
  },
  {
    firstName: 'Yousef',
    lastName: 'Al Nuaimi',
    pin: '1234',
    l1Language: 'ar',
    profiles: ['DYSLEXIA', 'ADHD'],
    teacherNotes:
      "Combined dyslexia + ADHD profile. Needs the largest accommodations - chunked sections, dyslexia-friendly font, audio narration, frequent comprehension checks. Father is a paediatrician and is actively involved in his learning plan.",
  },
];

const LESSONS = [
  {
    className: 'Grade 5A — Science',
    classGrade: '5',
    classSubject: 'Science',
    title: 'The Water Cycle: Nature\'s Endless Journey',
    description: 'A Grade 5 introduction to evaporation, condensation, precipitation, and collection — and why the water cycle matters for life on Earth.',
    textTitle: 'The Water Cycle',
    sourcePath: '/app/seed-data/lessons/water-cycle.md',
  },
  {
    className: 'Grade 5A — English',
    classGrade: '5',
    classSubject: 'English',
    title: 'The Falcon and the Desert: A Bedouin Folktale',
    description: 'A Grade 5 narrative comprehension lesson built around a UAE folktale. Covers vocabulary in context, character motivation, and theme.',
    textTitle: 'The Falcon and the Desert',
    sourcePath: '/app/seed-data/lessons/falcon-and-the-desert.md',
  },
];

// ─── helpers ──────────────────────────────────────────────────────────────

let TOKEN = null;

async function request(method, path, body, opts = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (TOKEN) headers.Authorization = `Bearer ${TOKEN}`;
  const init = { method, headers };
  if (body !== undefined) init.body = JSON.stringify(body);
  if (opts.timeoutMs) init.signal = AbortSignal.timeout(opts.timeoutMs);

  const res = await fetch(`${API}${path}`, init);
  const text = await res.text();
  let parsed = null;
  try { parsed = text ? JSON.parse(text) : null; } catch { /* keep text */ }
  if (!res.ok) {
    const msg = (parsed && parsed.message) || text || res.statusText;
    throw new Error(`${method} ${path} -> HTTP ${res.status}: ${msg}`);
  }
  return parsed;
}

const get = (p, opts) => request('GET', p, undefined, opts);
const post = (p, body, opts) => request('POST', p, body, opts);
const patch = (p, body, opts) => request('PATCH', p, body, opts);

async function waitForHealth() {
  for (let i = 0; i < 60; i++) {
    try {
      const res = await fetch(`http://localhost:3000/health`);
      if (res.ok) return;
    } catch {/* not up yet */}
    await new Promise(r => setTimeout(r, 1000));
  }
  throw new Error('Backend never became healthy');
}

function log(stage, msg) {
  const ts = new Date().toISOString().slice(11, 19);
  console.log(`[${ts}] ${stage.padEnd(14)} ${msg}`);
}

// ─── workflow ─────────────────────────────────────────────────────────────

async function bootstrap() {
  const status = await get('/auth/setup-status');
  if (!status.needsSetup) {
    log('bootstrap', 'DB already initialized — aborting to keep seed deterministic.');
    log('bootstrap', 'Wipe volumes (docker compose down -v) before running this script.');
    process.exit(1);
  }

  log('bootstrap', `creating admin "${ADMIN.name}" + school "${ADMIN.schoolName}"`);
  const reg = await post('/auth/register', ADMIN);
  TOKEN = reg.accessToken;
}

async function createClasses() {
  const seen = new Map();
  const out = {};
  for (const lesson of LESSONS) {
    if (seen.has(lesson.className)) {
      out[lesson.className] = seen.get(lesson.className);
      continue;
    }
    log('classes', `creating "${lesson.className}"`);
    const cls = await post('/classes', {
      name: lesson.className,
      grade: lesson.classGrade,
      subject: lesson.classSubject,
    });
    seen.set(lesson.className, cls);
    out[lesson.className] = cls;
  }
  return out;
}

async function createStudents(classMap) {
  const created = [];
  for (const s of STUDENTS) {
    log('students', `creating ${s.firstName} ${s.lastName}`);
    const student = await post('/students', {
      firstName: s.firstName,
      lastName: s.lastName,
      pin: s.pin,
    });
    created.push({ ...s, id: student.id, studentCode: student.studentCode });

    // assign to every class
    for (const cls of Object.values(classMap)) {
      await post(`/classes/${cls.id}/students/${student.id}/assign`, {});
    }
    // attach profiles
    for (const profileType of s.profiles) {
      await post(`/students/${student.id}/profiles`, { profileType });
    }
  }
  return created;
}

async function patchStudentMetadata(students) {
  // teacherNotes + l1Language are not on UpdateStudentDto. Use Prisma directly.
  const { PrismaClient } = await import(PRISMA_PKG);
  const prisma = new PrismaClient();
  try {
    for (const s of students) {
      log('students', `patching teacherNotes for ${s.firstName}`);
      await prisma.student.update({
        where: { id: s.id },
        data: { l1Language: s.l1Language, teacherNotes: s.teacherNotes },
      });
    }
  } finally {
    await prisma.$disconnect();
  }
}

async function createLessons(classMap) {
  const lessons = [];
  for (const l of LESSONS) {
    const cls = classMap[l.className];
    log('lessons', `creating "${l.title}" in ${l.className}`);
    const lesson = await post(`/classes/${cls.id}/lessons`, {
      title: l.title,
      description: l.description,
    });

    const content = await fs.readFile(l.sourcePath, 'utf8');
    log('lessons', `attaching text (${content.length} chars)`);
    await post(`/lessons/${lesson.id}/items/text`, {
      title: l.textTitle,
      content,
    });

    lessons.push({ ...l, id: lesson.id, classId: cls.id });
  }
  return lessons;
}

async function adaptAll(lessons, students) {
  const allAdaptations = [];
  for (const lesson of lessons) {
    log('adapt', `triggering adaptation for "${lesson.title}" (3 students)`);
    const ids = students.map(s => s.id);
    const t0 = Date.now();
    // adapt is synchronous server-side — let it run up to 30 min per lesson
    const results = await post(`/lessons/${lesson.id}/adapt`, { studentIds: ids }, { timeoutMs: 30 * 60 * 1000 });
    const elapsed = Math.round((Date.now() - t0) / 1000);
    log('adapt', `  finished in ${elapsed}s — ${results.map(r => r.status).join(', ')}`);

    // Fetch the persisted Adaptation rows to get IDs
    const persisted = await get(`/lessons/${lesson.id}/adaptations`);
    for (const a of persisted) {
      allAdaptations.push({ ...a, lessonTitle: lesson.title });
    }
  }
  return allAdaptations;
}

async function approveAndDistribute(adaptations) {
  for (const a of adaptations) {
    if (a.status === 'FAILED') {
      log('approve', `SKIP failed adaptation ${a.id} (student ${a.student?.studentCode})`);
      continue;
    }
    log('approve', `approve+distribute ${a.id} (${a.student?.studentCode}, ${a.profileType ?? 'NONE'})`);
    await post(`/adaptations/${a.id}/approve`, {});
    await post(`/adaptations/${a.id}/distribute`, {});
  }
}

async function seedEngagement(adaptations, students) {
  // Pick the first two DISTRIBUTED adaptations belonging to two different
  // students and fabricate a believable engagement trail (view → checkpoints
  // → complete → feedback).
  const distributed = adaptations.filter(a => a.status !== 'FAILED');
  if (distributed.length === 0) return;

  const { PrismaClient } = await import(PRISMA_PKG);
  const prisma = new PrismaClient();
  try {
    const targets = distributed.slice(0, 2);
    let dayOffset = 6;
    for (const adaptation of targets) {
      const studentId = adaptation.studentId;
      const baseAt = new Date(Date.now() - dayOffset * 86400_000);
      dayOffset -= 2;
      const events = [
        { eventType: 'VIEW', payload: { sectionIndex: 0 }, offsetMin: 0 },
        { eventType: 'CHECKPOINT_ANSWER', payload: { sectionIndex: 1, answer: 0, correct: true }, offsetMin: 4 },
        { eventType: 'CHECKPOINT_ANSWER', payload: { sectionIndex: 2, answer: 1, correct: false }, offsetMin: 9 },
        { eventType: 'CHECKPOINT_ANSWER', payload: { sectionIndex: 2, answer: 2, correct: true }, offsetMin: 11 },
        { eventType: 'COMPLETE', payload: {}, offsetMin: 18 },
        { eventType: 'FEEDBACK', payload: { rating: 'up', comment: '' }, offsetMin: 19 },
      ];
      for (const ev of events) {
        const createdAt = new Date(baseAt.getTime() + ev.offsetMin * 60_000);
        await prisma.engagementEvent.create({
          data: {
            adaptationId: adaptation.id,
            studentId,
            eventType: ev.eventType,
            payload: ev.payload,
            createdAt,
          },
        });
      }
      log('engagement', `seeded ${events.length} events for ${adaptation.student?.studentCode ?? studentId}`);
    }
  } finally {
    await prisma.$disconnect();
  }
}

// ─── main ─────────────────────────────────────────────────────────────────

async function main() {
  log('start', 'waiting for backend health...');
  await waitForHealth();
  log('start', 'backend is up');

  await bootstrap();
  const classes = await createClasses();
  const students = await createStudents(classes);
  await patchStudentMetadata(students);
  const lessons = await createLessons(classes);
  const adaptations = await adaptAll(lessons, students);
  await approveAndDistribute(adaptations);
  await seedEngagement(adaptations, students);

  log('done', 'seed generation complete.');
  log('done', `   admin:    ${ADMIN.email} / ${ADMIN.password}`);
  for (const s of students) {
    log('done', `   student:  ${s.studentCode} / ${s.pin}  (${s.firstName} ${s.lastName})`);
  }
}

main().catch(err => {
  console.error('\n[FATAL]', err.stack || err.message);
  process.exit(1);
});
