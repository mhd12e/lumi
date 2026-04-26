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

### Gemini API Setup

LearnBridge uses Google Gemini for LLM and TTS. Set `GEMINI_BACKEND` in `.env`:

- **AI Studio (development):** Set `GEMINI_BACKEND=ai_studio` and provide `GEMINI_API_KEY` from [aistudio.google.com](https://aistudio.google.com).
- **Vertex AI (production):** Set `GEMINI_BACKEND=vertex`, provide `GOOGLE_CLOUD_PROJECT` and `GOOGLE_CLOUD_REGION`. Run `gcloud auth application-default login` locally and uncomment the credentials volume mount in `docker-compose.yml`.

### WhisperX Alignment

The WhisperX sidecar provides word-level timestamps for audio narration. On first startup, it downloads alignment models (~1-2GB across languages) into a `whisperx_models` Docker volume. Subsequent starts are fast. GPU acceleration is available via `WHISPERX_DEVICE=cuda` in `.env`.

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
- **AI:** Google Gemini 2.5 Pro (LLM + TTS), WhisperX (word-level alignment), Tesseract.js OCR
- **Infrastructure:** Docker Compose
