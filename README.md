# LearnBridge

**Adaptive Learning Platform for Inclusive Education**

Every lesson, adapted for every learner — automatically.

LearnBridge lets teachers upload any lesson material and instantly generates adapted versions tailored to each student's learning profile (dyslexia, ADHD, autism, ESL, visual impairment, hearing impairment).

## Quick Start

### Prerequisites

- [Docker](https://docs.docker.com/get-docker/) and [Docker Compose](https://docs.docker.com/compose/install/)
- [Node.js 20+](https://nodejs.org/) (for local development without Docker)

### Setup

```bash
# 1. Clone the repository
git clone <repo-url>
cd LearnBridge

# 2. Copy environment variables
cp .env.example .env
# Edit .env — set OPENAI_API_KEY and ELEVENLABS_API_KEY

# 3. Start all services
docker compose up --build

# 4. Verify everything is running
curl http://localhost:3000/health
```

### Access Points

| Service         | URL                          |
| --------------- | ---------------------------- |
| Backend API     | http://localhost:3000         |
| API Docs        | http://localhost:3000/api/docs|
| Health Check    | http://localhost:3000/health  |
| Teacher Portal  | http://localhost:5173         |
| Student Portal  | http://localhost:5174         |
| MinIO Console   | http://localhost:9001         |

### First-Time Setup

1. Open the Teacher Portal at http://localhost:5173
2. You'll be redirected to `/app/setup` — create your admin account and school
3. Create classes, add students, upload lessons, and adapt them

### Development Mode

For hot-reloading with source file mounting:

```bash
docker compose -f docker-compose.dev.yml up --build
```

### Local Development (without Docker)

```bash
# Install dependencies
npm install

# Build shared package
npm -w packages/shared run build

# Start backend
npm -w packages/backend run start:dev

# Start teacher web (in another terminal)
npm -w packages/teacher-web run dev

# Start student web (in another terminal)
npm -w packages/student-web run dev
```

Requires local PostgreSQL and MinIO instances running.

### API Keys

| Service | Env Variable | Purpose | Get it from |
|---------|-------------|---------|-------------|
| OpenAI | `OPENAI_API_KEY` | Content adaptation (GPT-4o) | [platform.openai.com](https://platform.openai.com) |
| ElevenLabs | `ELEVENLABS_API_KEY` | Text-to-speech with word timestamps | [elevenlabs.io](https://elevenlabs.io) |

## Project Structure

```
LearnBridge/
├── docker-compose.yml          # Docker setup
├── .env.example                # Environment variable template
├── packages/
│   ├── backend/                # NestJS API server
│   ├── teacher-web/            # React teacher portal (Vite)
│   ├── student-web/            # React student portal (Vite PWA)
│   └── shared/                 # Shared types and constants
└── prompts/                    # LLM adaptation prompt templates (6 profiles)
```

## Tech Stack

- **Backend:** NestJS 10, Prisma 5, PostgreSQL 16, MinIO (S3-compatible storage)
- **Frontend:** React 18, Vite, Tailwind CSS, TanStack React Query, Zustand
- **AI:** OpenAI GPT-4o (content adaptation), ElevenLabs (TTS with word-level timestamps)
- **Auth:** JWT with bcrypt, dual login flows (teacher email/password, student code/PIN)
- **Infrastructure:** Docker Compose, multi-stage builds
