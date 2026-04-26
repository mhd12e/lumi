FROM node:20-slim AS builder
WORKDIR /app

RUN apt-get update -y && apt-get install -y openssl && rm -rf /var/lib/apt/lists/*

COPY package.json ./
COPY packages/shared/package.json ./packages/shared/
COPY packages/backend/package.json ./packages/backend/

RUN npm install --workspace=packages/shared --workspace=packages/backend

COPY packages/shared ./packages/shared
COPY packages/backend ./packages/backend

RUN npm -w packages/shared run build
RUN cd packages/backend && npx prisma generate
RUN npm -w packages/backend run build

FROM node:20-slim AS runner
WORKDIR /app

RUN apt-get update -y && apt-get install -y openssl && rm -rf /var/lib/apt/lists/*

COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/packages/shared ./packages/shared
COPY --from=builder /app/packages/backend/dist ./packages/backend/dist
COPY --from=builder /app/packages/backend/prisma ./packages/backend/prisma
COPY --from=builder /app/packages/backend/package.json ./packages/backend/package.json
COPY --from=builder /app/package.json ./
COPY prompts ./prompts

WORKDIR /app/packages/backend
EXPOSE 3000
CMD ["sh", "-c", "npx prisma migrate deploy 2>/dev/null; node dist/main"]
