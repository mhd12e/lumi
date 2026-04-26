FROM node:20-alpine
WORKDIR /app

COPY package.json ./
COPY packages/teacher-web/package.json ./packages/teacher-web/

RUN npm install --workspace=packages/teacher-web

COPY packages/teacher-web ./packages/teacher-web

WORKDIR /app/packages/teacher-web
EXPOSE 5173
CMD ["npx", "vite", "--host", "0.0.0.0"]
