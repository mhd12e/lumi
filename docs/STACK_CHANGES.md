# Stack Changes: Service Swap to Google Gemini + WhisperX

**Date:** 2026-04-24
**Scope:** LLM, TTS, and word-level alignment services

---

## Summary

Replaced two external service integrations with Google Gemini family + WhisperX:

| Component | Before | After |
|-----------|--------|-------|
| LLM (adaptation engine) | Anthropic Claude API (`claude-sonnet-4-5`) | Google Gemini 2.5 Pro (`@google/genai` SDK) |
| TTS (audio narration) | ElevenLabs API | Google Gemini 2.5 Pro TTS (`gemini-2.5-pro-tts`) |
| Word-level alignment | ElevenLabs timestamps (if available) | WhisperX forced alignment (wav2vec2-based sidecar) |

---

## Rationale

### Why Gemini over Anthropic Claude

- **Unified vendor:** Single SDK (`@google/genai`) for both LLM and TTS, reducing dependency count and auth complexity.
- **Vertex AI data residency:** For UAE deployment (Safe AI Cup 2026), Vertex AI offers regional data processing, which aligns with school data governance requirements.
- **Native structured output:** Gemini supports `responseMimeType: "application/json"` and `responseSchema`, providing schema enforcement at the model level (Zod retained as safety net).
- **Dual backend support:** Same SDK works against AI Studio (free tier, API key auth) for development and Vertex AI (GCP auth) for production, controlled by a single env flag.

### Why Gemini TTS over ElevenLabs

- **Same vendor:** No additional API key or billing account needed beyond the Gemini/GCP setup.
- **Multilingual coverage:** All LearnBridge target languages (Arabic, Spanish, Mandarin, Hindi, French, Urdu, English) supported natively with the same voice names.
- **Style prompts:** Natural-language style instructions allow per-profile voice customization (calm for autism, engaging for ADHD, steady for dyslexia) without maintaining separate voice clones.
- **Cost:** Gemini TTS pricing is competitive with ElevenLabs for the per-student volume LearnBridge targets.

### Why WhisperX over vanilla Whisper / faster-whisper

- **Word-level accuracy:** WhisperX uses wav2vec2 forced alignment after Whisper transcription, producing word timestamps with sub-100ms accuracy (tens of ms drift vs. hundreds for vanilla Whisper).
- **Ground-truth alignment:** Since we already know the exact text sent to TTS, WhisperX can skip ASR entirely and run forced alignment directly, maximizing accuracy.
- **Language coverage:** Per-language wav2vec2 alignment models available for all target languages.
- **Purpose-built:** WhisperX was specifically designed for the accurate word-level timestamp use case that drives our dyslexia profile's synchronized word highlighting.

---

## Architecture Changes

### New service: WhisperX sidecar

- Runs as a Docker container alongside the backend
- Exposes `POST /align` endpoint (FastAPI + uvicorn)
- Accepts: WAV audio file, language code, ground-truth transcript
- Returns: `[{word, start, end}, ...]` with sub-100ms accuracy
- Models cached in `whisperx_models` named volume (~1-2GB across languages, downloaded on first use)
- CPU by default; GPU support via `WHISPERX_DEVICE=cuda` env flag

### Prisma schema change

- Added `audioAlignment Json?` field to `Adaptation` model
- Stores: `{method: "whisperx"|"proportional", words: [{word, start, end}, ...]}`

### Voice mapping

| Profile | Voice | Style |
|---------|-------|-------|
| Dyslexia | Kore (Female) | Clear, steady, moderate pace |
| ADHD | Puck (Male) | Friendly, engaging, not rushed |
| Autism | Charon (Male) | Calm, even, predictable |
| ESL | Aoede (Female) | Clear enunciation |
| Visual impairment | Iapetus (Male) | Authoritative, screen-reader-style |
| Hearing impairment | N/A | No TTS (captions + transcripts only) |

---

## Migration Notes

- Phases 1-4 had no dependency on Anthropic or ElevenLabs SDKs, so no code changes were needed for existing implementations.
- Phase 5 (LLM adaptation) and Phase 7 (TTS) specs updated in PROJECT.md to reference Gemini.
- The `@google/genai` SDK is installed but the LLM and TTS modules will be implemented in their respective phases.
- The WhisperX sidecar uses the community Docker image `ghcr.io/jim60105/whisperx:no_model` as base (includes PyTorch, WhisperX, ffmpeg). A thin FastAPI wrapper is added on top for the `/align` endpoint. Alignment model cache is persisted in the `whisperx_models` Docker volume.

---

## Environment Variables

Removed: `ANTHROPIC_API_KEY`, `ELEVENLABS_API_KEY`, `ELEVENLABS_DEFAULT_VOICE_ID`

Added:
```
GEMINI_BACKEND=ai_studio|vertex
GEMINI_API_KEY=               (for ai_studio backend)
GOOGLE_CLOUD_PROJECT=         (for vertex backend)
GOOGLE_CLOUD_REGION=global    (for vertex backend)
GEMINI_LLM_MODEL=gemini-2.5-pro
GEMINI_TTS_MODEL=gemini-2.5-pro-tts
WHISPERX_SIDECAR_URL=http://whisperx:8000
WHISPERX_DEVICE=cpu|cuda
WHISPERX_COMPUTE_TYPE=int8|float16|float32
ALIGNMENT_FALLBACK_ENABLED=true
```
