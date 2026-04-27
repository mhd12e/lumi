FROM node:20-alpine
WORKDIR /app

COPY package.json ./
COPY packages/shared/package.json ./packages/shared/
COPY packages/student-web/package.json ./packages/student-web/

RUN npm install --workspace=packages/shared --workspace=packages/student-web

COPY packages/shared ./packages/shared
COPY packages/student-web ./packages/student-web

RUN npm -w packages/shared run build

WORKDIR /app/packages/student-web
EXPOSE 5174
CMD ["npx", "vite", "--host", "0.0.0.0"]
