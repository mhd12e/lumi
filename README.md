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

# 3. Start all services
docker compose up --build

# 4. Verify everything is running
curl http://localhost:3000/health
```

You should see:

```json
{
  "status": "ok",
  "services": {
    "db": "connected",
    "redis": "connected",
    "minio": "connected"
  }
}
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
| WhisperX Sidecar| http://localhost:8000/health  |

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

Requires local PostgreSQL, Redis, and MinIO instances running.

### OpenAI API Setup

LearnBridge uses OpenAI (GPT-4o) for content adaptation. Set `OPENAI_API_KEY` in `.env` with your API key from [platform.openai.com](https://platform.openai.com). Optionally set `OPENAI_MODEL` to use a different model (default: `gpt-4o`).

## Project Structure

```
LearnBridge/
├── docker-compose.yml          # Production-like Docker setup
├── docker-compose.dev.yml      # Development with hot-reload
├── .env.example                # Environment variable template
├── packages/
│   ├── backend/                # NestJS API server
│   ├── teacher-web/            # React teacher portal (Vite)
│   ├── student-web/            # React student portal (Vite PWA)
│   ├── shared/                 # Shared types and constants
│   └── whisperx-sidecar/       # WhisperX alignment API (Python)
└── prompts/                    # LLM adaptation prompt templates
```

## Tech Stack

- **Backend:** NestJS, Prisma, PostgreSQL, Redis, BullMQ, MinIO
- **Frontend:** React 18, Vite, Tailwind CSS, TanStack Query, Zustand
- **AI:** OpenAI GPT-4o (content adaptation), ElevenLabs (TTS with word-level timestamps), Tesseract.js OCR
- **Infrastructure:** Docker Compose
