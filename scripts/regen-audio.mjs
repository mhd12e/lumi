#!/usr/bin/env node
/**
 * Regenerate audio for every Adaptation row that doesn't have audioUrl set.
 * Usage (inside backend container):
 *   docker exec lumi-backend-1 node /tmp/regen-audio.mjs
 */
const API = 'http://localhost:3000/api';
const PRISMA_PKG = '/app/node_modules/@prisma/client/index.js';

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

function log(stage, msg) {
  const ts = new Date().toISOString().slice(11, 19);
  console.log(`[${ts}] ${stage.padEnd(10)} ${msg}`);
}

async function main() {
  const r = await request('POST', '/auth/login', {
    email: 'm.abdelrahim@alnooris.com',
    password: 'demo1234',
  });
  TOKEN = r.accessToken;
  log('login', 'ok');

  const { PrismaClient } = await import(PRISMA_PKG);
  const prisma = new PrismaClient();
  try {
    const missing = await prisma.adaptation.findMany({
      where: { audioUrl: null, status: { in: ['COMPLETED', 'APPROVED', 'DISTRIBUTED'] } },
      include: { student: true, lesson: true },
      orderBy: { createdAt: 'asc' },
    });
    log('found', `${missing.length} adaptations missing audio`);
    for (const a of missing) {
      log('regen', `${a.student.studentCode} × "${a.lesson.title.slice(0, 35)}"`);
      const t0 = Date.now();
      try {
        await request('POST', `/adaptations/${a.id}/generate-audio`, {}, { timeoutMs: 10 * 60 * 1000 });
        const sec = Math.round((Date.now() - t0) / 1000);
        log('regen', `  -> done (${sec}s)`);
      } catch (err) {
        log('regen', `  -> FAILED: ${err.message}`);
      }
    }

    const still = await prisma.adaptation.findMany({
      where: { audioUrl: null },
    });
    log('done', `${still.length} adaptations still missing audio after retry`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch(err => { console.error('\n[FATAL]', err.stack || err.message); process.exit(1); });
