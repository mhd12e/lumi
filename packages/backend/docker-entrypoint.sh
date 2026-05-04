#!/bin/sh
# Backend entrypoint:
#   1. Run prisma migrate deploy.
#   2. If DEMO_MODE=true and the DB is empty, restore the seed dump.
#   3. If DEMO_MODE=true and the MinIO bucket is empty, restore objects.
#   4. Start the Nest app.
set -e

echo "[entrypoint] running prisma migrate deploy..."
node /app/node_modules/prisma/build/index.js migrate deploy --schema=/app/packages/backend/prisma/schema.prisma

if [ "${DEMO_MODE:-false}" = "true" ]; then
  echo "[entrypoint] DEMO_MODE=true - restoring seed data (idempotent)..."
  node /app/packages/backend/scripts/restore-db.js /app/seed-data/db.sql
  if [ -d /app/seed-data/minio ]; then
    node /app/packages/backend/scripts/restore-minio.js /app/seed-data/minio || \
      echo "[entrypoint] MinIO restore failed (non-fatal); continuing."
  fi
fi

echo "[entrypoint] starting backend..."
exec node /app/packages/backend/dist/main.js
