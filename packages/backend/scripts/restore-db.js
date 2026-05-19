#!/usr/bin/env node
/* eslint-disable */
/**
 * Restore the Lumi demo database from a pg_dump SQL file.
 *
 *   - Reads DATABASE_URL from env.
 *   - Counts rows in "User". If 0, executes the dump file.
 *   - Skips silently if data is already present (idempotent).
 *
 * Usage:  node restore-db.js <path-to-db.sql>
 */
const fs = require('fs');
const { Client } = require('pg');

const dumpPath = process.argv[2];
if (!dumpPath) {
  console.error('[restore-db] usage: restore-db.js <path-to-db.sql>');
  process.exit(1);
}
if (!fs.existsSync(dumpPath)) {
  console.log('[restore-db] dump file not found, skipping:', dumpPath);
  process.exit(0);
}

const url = process.env.DATABASE_URL;
if (!url) {
  console.error('[restore-db] DATABASE_URL is required');
  process.exit(1);
}

(async () => {
  const client = new Client({ connectionString: url });
  await client.connect();

  // Make sure the migration has run (User table exists).
  const tbl = await client.query(`SELECT to_regclass('public."User"') AS t`);
  if (!tbl.rows[0].t) {
    console.log('[restore-db] User table missing - prisma migrate must run first');
    await client.end();
    process.exit(0);
  }

  const { rows } = await client.query('SELECT COUNT(*)::int AS n FROM "User"');
  const n = rows[0].n;
  if (n > 0) {
    console.log(`[restore-db] DB already has ${n} users; skipping restore.`);
    await client.end();
    process.exit(0);
  }

  let raw = fs.readFileSync(dumpPath, 'utf8');

  // pg_dump v16 emits psql backslash commands (\restrict, \unrestrict). Strip
  // them - they're a no-op for the node pg driver.
  raw = raw
    .split('\n')
    // Drop psql backslash commands and standalone SQL comment lines. Stripping
    // comments before splitting is important: pg_dump emits "-- Data for Name:
    // <Table>; Type: TABLE DATA; ..." headers, and the semicolons inside those
    // comments would otherwise produce phantom chunks that start with `--` and
    // get dropped together with the real INSERT that follows them.
    .filter((line) => !/^\s*\\\w/.test(line))
    .filter((line) => !/^\s*--/.test(line))
    .join('\n');

  console.log(`[restore-db] restoring from ${dumpPath} (${raw.length} bytes)...`);

  const statements = raw
    .split(/;\s*\n/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);

  console.log(`[restore-db] executing ${statements.length} statements...`);
  await client.query('BEGIN');
  try {
    for (let i = 0; i < statements.length; i++) {
      const stmt = statements[i];
      try {
        await client.query(stmt);
      } catch (err) {
        const preview = stmt.replace(/\s+/g, ' ').slice(0, 200);
        console.error(`[restore-db] statement ${i + 1}/${statements.length} failed: ${err.message}`);
        console.error(`[restore-db]   sql: ${preview}${stmt.length > 200 ? '...' : ''}`);
        throw err;
      }
    }
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  }

  // The dump set search_path = '' on this session, so re-qualify the table name.
  const after = await client.query('SELECT COUNT(*)::int AS n FROM public."User"');
  console.log(`[restore-db] done. Users now: ${after.rows[0].n}`);
  await client.end();
})().catch(async (err) => {
  console.error('[restore-db] error:', err.message);
  process.exit(2);
});
