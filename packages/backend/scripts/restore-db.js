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
    .filter((line) => !/^\s*\\\w/.test(line))
    .join('\n');

  console.log(`[restore-db] restoring from ${dumpPath} (${raw.length} bytes)...`);
  await client.query(raw);
  const after = await client.query('SELECT COUNT(*)::int AS n FROM "User"');
  console.log(`[restore-db] done. Users now: ${after.rows[0].n}`);
  await client.end();
})().catch(async (err) => {
  console.error('[restore-db] error:', err.message);
  process.exit(2);
});
