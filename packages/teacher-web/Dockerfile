FROM node:20-alpine
WORKDIR /app

COPY package.json ./
COPY packages/shared/package.json ./packages/shared/
COPY packages/teacher-web/package.json ./packages/teacher-web/

RUN npm install --workspace=packages/shared --workspace=packages/teacher-web

COPY packages/shared ./packages/shared
COPY packages/teacher-web ./packages/teacher-web

RUN npm -w packages/shared run build

WORKDIR /app/packages/teacher-web
EXPOSE 5173
CMD ["npx", "vite", "--host", "0.0.0.0"]
