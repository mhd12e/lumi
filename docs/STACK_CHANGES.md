# Stack Changes Log

## 2026-04-26: LLM Migration - Gemini -> OpenAI GPT-4o

**Scope:** LLM content adaptation service

| Component | Before | After |
|-----------|--------|-------|
| LLM (adaptation engine) | Google Gemini 2.5 Pro (`@google/genai` SDK) | OpenAI GPT-4o (`openai` SDK) |
| TTS (audio narration) | ElevenLabs (unchanged) | ElevenLabs (unchanged) |
| Word-level alignment | ElevenLabs built-in timestamps (unchanged) | ElevenLabs built-in timestamps (unchanged) |

### Rationale

- Simpler SDK - single API key, no dual-backend (AI Studio vs Vertex AI) complexity
- Better JSON mode reliability - `response_format: { type: 'json_object' }` with fewer parse failures
- Token usage tracking - `response.usage` provides prompt/completion/total token counts for cost monitoring
- Explicit timeout support - `new OpenAI({ timeout: 90_000 })` vs no timeout config in Gemini SDK

### Files Changed

- `packages/backend/src/llm/llm.service.ts` - full rewrite using OpenAI SDK
- `packages/backend/src/llm/llm.types.ts` - new types file (AdaptationResult, TokenUsage, LlmConfig)
- `packages/backend/src/llm/llm.module.ts` - unchanged
- `packages/backend/package.json` - swapped `@google/genai` -> `openai`
- `.env` / `.env.example` - replaced GEMINI_* vars with OPENAI_API_KEY, OPENAI_MODEL

### Environment Variables

Removed: `GEMINI_BACKEND`, `GEMINI_API_KEY`, `GOOGLE_CLOUD_PROJECT`, `GOOGLE_CLOUD_REGION`, `GEMINI_LLM_MODEL`

Added:
```
OPENAI_API_KEY=sk-...
OPENAI_MODEL=gpt-4o       (default, configurable)
```

### No Breaking Changes

- `adaptations.service.ts` calls `llm.generateAdaptation()` - same interface, no changes needed
- Prompt templates (`prompts/*.md`) are model-agnostic markdown - no changes needed
- TTS (ElevenLabs) is a separate service - unaffected
- Frontend - no changes needed (LLM is backend-only)

---

## 2026-04-24: TTS Migration - Gemini TTS -> ElevenLabs

**Scope:** Text-to-speech and word-level alignment

| Component | Before | After |
|-----------|--------|-------|
| TTS | Gemini 2.5 Pro TTS + WhisperX sidecar | ElevenLabs eleven_multilingual_v2 |
| Alignment | WhisperX forced alignment (wav2vec2) | ElevenLabs built-in character-level timestamps |

### Voice Mapping

| Profile | Voice ID | Voice Name |
|---------|----------|------------|
| Dyslexia | EXAVITQu4vr4xnSDxMaL | Sarah |
| ADHD | TX3LPaxmHKxFdv7VOQHJ | Liam |
| Autism | iP95p4xoKVk53GoZ742B | Chris |
| ESL | Xb7hH8MSUJpSbSDYk0k2 | Alice |
| Visual | onwK4e9ZLuTAKqWW03F9 | Daniel |
| Hearing | N/A | No TTS (captions only) |
