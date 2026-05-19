#!/usr/bin/env node
/**
 * Resume Lumi seed generation from a partial state.
 *
 * Idempotent: queries the live DB for what's already there and only triggers
 * what's missing. Triggers adaptations ONE student at a time so individual HTTP
 * calls stay short (~5 min) and don't trip undici's idle-keepalive timeout.
 *
 * Usage (inside backend container, after seed-gen.mjs ran the bootstrap):
 *   docker cp scripts/seed-resume.mjs lumi-backend-1:/tmp/seed-resume.mjs
 *   docker exec lumi-backend-1 node /tmp/seed-resume.mjs
 */
const API = 'http://localhost:3000/api';
const PRISMA_PKG = '/app/node_modules/@prisma/client/index.js';

const ADMIN = { email: 'm.abdelrahim@alnooris.com', password: 'demo1234' };

let TOKEN = null;

async function request(method, p, body, opts = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (TOKEN) headers.Authorization = `Bearer ${TOKEN}`;
  const init = { method, headers };
  if (body !== undefined) init.body = JSON.stringify(body);
  if (opts.timeoutMs) init.signal = AbortSignal.timeout(opts.timeoutMs);
  const res = await fetch(`${API}${p}`, init);
  const text = await res.text();
  let parsed = null;
  try { parsed = text ? JSON.parse(text) : null; } catch {}
  if (!res.ok) {
    const msg = (parsed && parsed.message) || text || res.statusText;
    throw new Error(`${method} ${p} -> HTTP ${res.status}: ${msg}`);
  }
  return parsed;
}
const get  = (p, opts) => request('GET',  p, undefined, opts);
const post = (p, body, opts) => request('POST', p, body, opts);

function log(stage, msg) {
  const ts = new Date().toISOString().slice(11, 19);
  console.log(`[${ts}] ${stage.padEnd(12)} ${msg}`);
}

async function login() {
  const r = await post('/auth/login', ADMIN);
  TOKEN = r.accessToken;
}

async function waitForInFlight(prisma) {
  while (true) {
    const stuck = await prisma.adaptation.findMany({
      where: { status: { in: ['PENDING', 'PROCESSING'] } },
      include: { student: true, lesson: true },
    });
    if (stuck.length === 0) return;
    log('wait', `${stuck.length} in-flight: ${stuck.map(a => `${a.student.firstName}/${a.lesson.title.slice(0, 25)}`).join(', ')}`);
    await new Promise(r => setTimeout(r, 30_000));
  }
}

async function main() {
  await login();
  const { PrismaClient } = await import(PRISMA_PKG);
  const prisma = new PrismaClient();
  try {
    log('start', 'waiting for any in-flight adaptations to settle...');
    await waitForInFlight(prisma);

    const lessons = await prisma.lesson.findMany({
      include: { class: true, adaptations: { include: { student: true } } },
      orderBy: { createdAt: 'asc' },
    });
    const students = await prisma.student.findMany({ orderBy: { studentCode: 'asc' } });
    log('state', `${lessons.length} lessons, ${students.length} students`);

    // Trigger missing adaptations one student at a time.
    for (const lesson of lessons) {
      for (const student of students) {
        const existing = lesson.adaptations.find(
          a => a.studentId === student.id && a.status === 'COMPLETED',
        );
        if (existing) {
          log('skip', `${student.firstName} × "${lesson.title.slice(0, 30)}" — COMPLETED`);
          continue;
        }
        const failedOrMissing = lesson.adaptations.find(
          a => a.studentId === student.id && a.status === 'FAILED',
        );
        if (failedOrMissing) {
          log('retry', `${student.firstName} × "${lesson.title.slice(0, 30)}" — retrying FAILED`);
        } else {
          log('adapt', `${student.firstName} × "${lesson.title.slice(0, 30)}"`);
        }
        const t0 = Date.now();
        try {
          const results = await post(
            `/lessons/${lesson.id}/adapt`,
            { studentIds: [student.id] },
            { timeoutMs: 15 * 60 * 1000 },
          );
          const r = results[0];
          const elapsed = Math.round((Date.now() - t0) / 1000);
          log('adapt', `  -> ${r.status} (${elapsed}s)`);
        } catch (err) {
          log('adapt', `  -> CLIENT ERROR: ${err.message} — checking server state...`);
          // The server may still finish on its own. Poll until adaptation is COMPLETED or FAILED.
          for (let i = 0; i < 60; i++) { // up to 30 min
            await new Promise(r => setTimeout(r, 30_000));
            const row = await prisma.adaptation.findFirst({
              where: { lessonId: lesson.id, studentId: student.id },
              orderBy: { createdAt: 'desc' },
            });
            if (row && (row.status === 'COMPLETED' || row.status === 'FAILED')) {
              log('adapt', `  -> server settled to ${row.status} after polling`);
              break;
            }
          }
        }
      }
    }

    // Approve + distribute every COMPLETED adaptation.
    const completed = await prisma.adaptation.findMany({
      where: { status: 'COMPLETED' },
      include: { student: true },
    });
    for (const a of completed) {
      log('approve', `${a.student.studentCode}/${a.profileType ?? 'NONE'} (${a.id.slice(0, 8)})`);
      await post(`/adaptations/${a.id}/approve`, {});
      await post(`/adaptations/${a.id}/distribute`, {});
    }

    // Engagement events on the first two distributed adaptations (different students).
    const distributed = await prisma.adaptation.findMany({
      where: { status: 'DISTRIBUTED' },
      include: { student: true },
      orderBy: { createdAt: 'asc' },
    });
    const pickedStudents = new Set();
    const targets = [];
    for (const a of distributed) {
      if (pickedStudents.has(a.studentId)) continue;
      pickedStudents.add(a.studentId);
      targets.push(a);
      if (targets.length === 2) break;
    }
    let dayOffset = 6;
    for (const adaptation of targets) {
      const baseAt = new Date(Date.now() - dayOffset * 86400_000);
      dayOffset -= 2;
      const events = [
        { eventType: 'VIEW',               payload: { sectionIndex: 0 },                       offsetMin: 0  },
        { eventType: 'CHECKPOINT_ANSWER',  payload: { sectionIndex: 1, answer: 0, correct: true  }, offsetMin: 4  },
        { eventType: 'CHECKPOINT_ANSWER',  payload: { sectionIndex: 2, answer: 1, correct: false }, offsetMin: 9  },
        { eventType: 'CHECKPOINT_ANSWER',  payload: { sectionIndex: 2, answer: 2, correct: true  }, offsetMin: 11 },
        { eventType: 'COMPLETE',           payload: {},                                         offsetMin: 18 },
        { eventType: 'FEEDBACK',           payload: { rating: 'up', comment: '' },              offsetMin: 19 },
      ];
      for (const ev of events) {
        const createdAt = new Date(baseAt.getTime() + ev.offsetMin * 60_000);
        await prisma.engagementEvent.create({
          data: {
            adaptationId: adaptation.id,
            studentId: adaptation.studentId,
            eventType: ev.eventType,
            payload: ev.payload,
            createdAt,
          },
        });
      }
      log('engagement', `${events.length} events for ${adaptation.student.studentCode}`);
    }

    log('done', 'resume complete.');
  } finally {
    await prisma.$disconnect();
  }
}

main().catch(err => {
  console.error('\n[FATAL]', err.stack || err.message);
  process.exit(1);
});
