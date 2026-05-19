#!/usr/bin/env node
/**
 * Mirror the live MinIO bucket out to ./seed-data/minio/<bucket>/<key>.
 * Mirrors restore-minio.js in reverse. Run INSIDE the backend container
 * after seed generation, before pg_dump-ing the database:
 *
 *   docker cp scripts/dump-minio.mjs lumi-backend-1:/tmp/dump-minio.mjs
 *   docker exec lumi-backend-1 node /tmp/dump-minio.mjs /tmp/minio-out
 *   docker cp lumi-backend-1:/tmp/minio-out/. /root/lumi/seed-data/minio/
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire('/app/packages/backend/');
const { Client } = require('minio');

const outRoot = process.argv[2];
if (!outRoot) {
  console.error('usage: dump-minio.mjs <output-root>');
  process.exit(1);
}

const bucket = process.env.MINIO_BUCKET || 'lumi';
const client = new Client({
  endPoint: process.env.MINIO_ENDPOINT || 'localhost',
  port: parseInt(process.env.MINIO_PORT || '9000', 10),
  useSSL: (process.env.MINIO_USE_SSL || 'false').toLowerCase() === 'true',
  accessKey: process.env.MINIO_ACCESS_KEY || 'minioadmin',
  secretKey: process.env.MINIO_SECRET_KEY || 'minioadmin',
});

fs.mkdirSync(path.join(outRoot, bucket), { recursive: true });

const objects = [];
await new Promise((resolve, reject) => {
  const stream = client.listObjectsV2(bucket, '', true);
  stream.on('data', (o) => objects.push(o));
  stream.on('error', reject);
  stream.on('end', resolve);
});

console.log(`[dump-minio] ${objects.length} objects in bucket "${bucket}"`);

let bytes = 0;
for (const o of objects) {
  const dst = path.join(outRoot, bucket, o.name);
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  const stream = await client.getObject(bucket, o.name);
  const ws = fs.createWriteStream(dst);
  await new Promise((resolve, reject) => {
    stream.pipe(ws);
    ws.on('finish', resolve);
    ws.on('error', reject);
    stream.on('error', reject);
  });
  bytes += o.size;
}

console.log(`[dump-minio] wrote ${objects.length} files (${(bytes / 1024 / 1024).toFixed(2)} MB) to ${outRoot}/${bucket}`);
