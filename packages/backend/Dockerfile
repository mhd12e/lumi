# syntax=docker/dockerfile:1.6
FROM node:20-slim AS builder
WORKDIR /app

RUN apt-get update && apt-get install -y openssl && rm -rf /var/lib/apt/lists/*

# Lockfile + every workspace package.json so npm can resolve the full tree.
COPY package.json package-lock.json* ./
COPY packages/shared/package.json ./packages/shared/
COPY packages/backend/package.json ./packages/backend/
COPY packages/teacher-web/package.json ./packages/teacher-web/
COPY packages/student-web/package.json ./packages/student-web/

# BuildKit cache mount keeps ~/.npm warm across builds.
RUN --mount=type=cache,target=/root/.npm \
    npm ci --include=dev --prefer-offline --no-audit --no-fund \
 && npm install -g typescript@5.4 --prefer-offline --no-audit --no-fund

COPY packages/shared ./packages/shared
COPY packages/backend ./packages/backend

RUN npm -w packages/shared run build \
 && node ./node_modules/prisma/build/index.js generate --schema=packages/backend/prisma/schema.prisma \
 && npm -w packages/backend run build

# ────────── Runner ──────────
FROM node:20-slim AS runner
WORKDIR /app

RUN apt-get update && apt-get install -y openssl && rm -rf /var/lib/apt/lists/*

COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/packages/shared ./packages/shared
COPY --from=builder /app/packages/backend/dist ./packages/backend/dist
COPY --from=builder /app/packages/backend/prisma ./packages/backend/prisma
COPY --from=builder /app/packages/backend/scripts ./packages/backend/scripts
COPY --from=builder /app/packages/backend/package.json ./packages/backend/package.json
COPY --from=builder /app/package.json ./
COPY prompts ./prompts
COPY seed-data ./seed-data
COPY packages/backend/docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
RUN chmod +x /usr/local/bin/docker-entrypoint.sh

WORKDIR /app/packages/backend
EXPOSE 3000
ENTRYPOINT ["/usr/local/bin/docker-entrypoint.sh"]
