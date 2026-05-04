# syntax=docker/dockerfile:1.6
FROM node:20-slim
WORKDIR /app

COPY package.json package-lock.json* ./
COPY packages/shared/package.json ./packages/shared/
COPY packages/backend/package.json ./packages/backend/
COPY packages/teacher-web/package.json ./packages/teacher-web/
COPY packages/student-web/package.json ./packages/student-web/

RUN --mount=type=cache,target=/root/.npm \
    npm ci --include=dev --prefer-offline --no-audit --no-fund \
 && npm install -g typescript@5.4 --prefer-offline --no-audit --no-fund

COPY packages/shared ./packages/shared
COPY packages/teacher-web ./packages/teacher-web

RUN npm -w packages/shared run build

WORKDIR /app/packages/teacher-web
EXPOSE 5173
CMD ["npx", "vite", "--host", "0.0.0.0"]
