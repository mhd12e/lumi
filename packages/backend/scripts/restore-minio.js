#!/usr/bin/env node
/* eslint-disable */
/**
 * Restore MinIO objects from a directory tree shaped like:
 *   <root>/<bucket>/<object/path/key>
 *
 * Skips upload if the object already exists. Uses connection settings from
 * env (MINIO_ENDPOINT, MINIO_PORT, MINIO_USE_SSL, MINIO_ACCESS_KEY,
 * MINIO_SECRET_KEY).
 */
const fs = require('fs');
const path = require('path');
const { Client } = require('minio');

const root = process.argv[2];
if (!root) {
  console.error('usage: restore-minio.js <seed-minio-root>');
  process.exit(1);
}
if (!fs.existsSync(root)) {
  console.error('[restore-minio] root not found:', root);
  process.exit(0);
}

const client = new Client({
  endPoint: process.env.MINIO_ENDPOINT || 'localhost',
  port: parseInt(process.env.MINIO_PORT || '9000', 10),
  useSSL: (process.env.MINIO_USE_SSL || 'false').toLowerCase() === 'true',
  accessKey: process.env.MINIO_ACCESS_KEY || 'minioadmin',
  secretKey: process.env.MINIO_SECRET_KEY || 'minioadmin',
});

function mimeFor(name) {
  const ext = path.extname(name).toLowerCase();
  switch (ext) {
    case '.png': return 'image/png';
    case '.jpg':
    case '.jpeg': return 'image/jpeg';
    case '.mp3': return 'audio/mpeg';
    case '.wav': return 'audio/wav';
    case '.webm': return 'audio/webm';
    case '.pdf': return 'application/pdf';
    case '.txt': return 'text/plain';
    case '.json': return 'application/json';
    default: return 'application/octet-stream';
  }
}

async function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...await walk(full));
    else out.push(full);
  }
  return out;
}

(async () => {
  const buckets = fs.readdirSync(root, { withFileTypes: true })
    .filter((e) => e.isDirectory());
  if (buckets.length === 0) {
    console.log('[restore-minio] nothing to restore');
    return;
  }

  for (const b of buckets) {
    const bucket = b.name;
    const bucketRoot = path.join(root, bucket);

    const exists = await client.bucketExists(bucket).catch(() => false);
    if (!exists) {
      console.log(`[restore-minio] creating bucket ${bucket}`);
      await client.makeBucket(bucket);
    }

    const files = await walk(bucketRoot);
    console.log(`[restore-minio] ${bucket}: ${files.length} candidate files`);

    let uploaded = 0;
    let skipped = 0;
    for (const f of files) {
      const key = path.relative(bucketRoot, f).split(path.sep).join('/');
      let already = false;
      try {
        await client.statObject(bucket, key);
        already = true;
      } catch {
        already = false;
      }
      if (already) { skipped++; continue; }
      const stat = fs.statSync(f);
      await client.putObject(bucket, key, fs.createReadStream(f), stat.size, {
        'Content-Type': mimeFor(f),
      });
      uploaded++;
    }
    console.log(`[restore-minio] ${bucket}: uploaded=${uploaded} skipped=${skipped}`);
  }
})().catch((err) => {
  console.error('[restore-minio] error:', err.message);
  process.exit(2);
});
