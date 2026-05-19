#!/usr/bin/env node
/**
 * One-shot: add `hint` text and hint/reveal audio URLs to every checkpoint in
 * every existing adaptation. Idempotent — already-hinted checkpoints are
 * skipped. Designed to run inside the backend container (where MinIO,
 * Postgres, OpenAI, and ElevenLabs are all reachable) via:
 *
 *   docker compose exec backend node /app/packages/backend/scripts/backfill-checkpoint-feedback.mjs
 *
 * Requires OPENAI_API_KEY + ELEVENLABS_API_KEY in env.
 */
import { PrismaClient } from '@prisma/client';
import OpenAI from 'openai';
import { Client as MinioClient } from 'minio';
import { randomUUID } from 'node:crypto';

const prisma = new PrismaClient();
const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

const MODEL = process.env.OPENAI_MODEL || 'gpt-5.4';
const ELEVENLABS_KEY = process.env.ELEVENLABS_API_KEY;
const VOICE_ID = process.env.ELEVENLABS_VOICE_ID || 'onwK4e9ZLuTAKqWW03F9';
const BUCKET = process.env.MINIO_BUCKET || 'lumi';

const minio = new MinioClient({
  endPoint: process.env.MINIO_ENDPOINT || 'minio',
  port: parseInt(process.env.MINIO_PORT || '9000', 10),
  useSSL: (process.env.MINIO_USE_SSL || 'false').toLowerCase() === 'true',
  accessKey: process.env.MINIO_ACCESS_KEY || 'minioadmin',
  secretKey: process.env.MINIO_SECRET_KEY || 'minioadmin',
});

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function ttsClip(text, retries = 3) {
  let lastErr;
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const res = await fetch(
        `https://api.elevenlabs.io/v1/text-to-speech/${VOICE_ID}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'xi-api-key': ELEVENLABS_KEY,
          },
          body: JSON.stringify({
            text,
            model_id: 'eleven_multilingual_v2',
            output_format: 'mp3_44100_128',
            voice_settings: {
              stability: 0.7,
              similarity_boost: 0.75,
              style: 0,
              use_speaker_boost: true,
            },
          }),
        },
      );
      if (!res.ok) {
        const body = await res.text().catch(() => '');
        throw new Error(`ElevenLabs ${res.status}: ${body.substring(0, 200)}`);
      }
      return Buffer.from(await res.arrayBuffer());
    } catch (err) {
      lastErr = err;
      if (attempt < retries) await sleep(attempt * 2000);
    }
  }
  throw lastErr;
}

/**
 * Same as ttsClip but uses the /with-timestamps endpoint and returns the
 * audio buffer + a word-level alignment array.
 */
async function ttsClipTimed(text, retries = 3) {
  let lastErr;
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const res = await fetch(
        `https://api.elevenlabs.io/v1/text-to-speech/${VOICE_ID}/with-timestamps`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'xi-api-key': ELEVENLABS_KEY },
          body: JSON.stringify({
            text,
            model_id: 'eleven_multilingual_v2',
            output_format: 'mp3_44100_128',
            voice_settings: { stability: 0.7, similarity_boost: 0.75, style: 0, use_speaker_boost: true },
          }),
        },
      );
      if (!res.ok) {
        const body = await res.text().catch(() => '');
        throw new Error(`ElevenLabs ${res.status}: ${body.substring(0, 200)}`);
      }
      const data = await res.json();
      const buffer = Buffer.from(data.audio_base64, 'base64');
      const align = data.alignment || {};
      // Collapse character-level → word-level (whitespace-separated).
      const words = [];
      let current = '';
      let wordStart = -1;
      let wordEnd = 0;
      const chars = align.characters || [];
      const starts = align.character_start_times_seconds || [];
      const ends = align.character_end_times_seconds || [];
      for (let k = 0; k < chars.length; k++) {
        const c = chars[k];
        if (c === ' ' || c === '\n') {
          if (current.length > 0) {
            words.push({ word: current, start: wordStart, end: wordEnd });
            current = '';
            wordStart = -1;
          }
        } else {
          if (wordStart < 0) wordStart = starts[k];
          current += c;
          wordEnd = ends[k];
        }
      }
      if (current.length > 0) words.push({ word: current, start: wordStart, end: wordEnd });
      return { buffer, alignment: words };
    } catch (err) {
      lastErr = err;
      if (attempt < retries) await sleep(attempt * 2000);
    }
  }
  throw lastErr;
}

const stripTrail = (s) => String(s).trim().replace(/[.!?]+$/g, '');
const tokenize = (s) => s.split(/\s+/).filter((t) => t.length > 0);

async function uploadAudio(key, buffer) {
  await minio.putObject(BUCKET, key, buffer, buffer.length, { 'Content-Type': 'audio/mpeg' });
}

async function generateHintsForAdaptation(adaptationContent) {
  // Build a compact prompt that lists every (section, cpIdx, question, options, answer)
  // and asks for TWO progressively-more-obvious hints per row. ONE OpenAI call
  // per adaptation. A row is skipped if the checkpoint already has a `hints`
  // array of length ≥ 2.
  const rows = [];
  adaptationContent.sections?.forEach((s, si) => {
    (s.checkpoints || []).forEach((cp, ci) => {
      const existing = Array.isArray(cp.hints) ? cp.hints.filter((h) => typeof h === 'string' && h.trim()) : [];
      if (existing.length >= 2) return; // already done
      rows.push({
        sectionIdx: si,
        checkpointIdx: ci,
        sectionHeading: s.heading || '',
        sectionContent: (s.content || '').substring(0, 1200),
        question: cp.question,
        options: cp.options || [],
        answer: cp.answer,
        legacyHint: cp.hint || '',
      });
    });
  });
  if (rows.length === 0) return new Map();

  const prompt = [
    'For each row, produce TWO hints that progressively get more obvious. The student sees hint 1 after their first wrong answer, and hint 2 after their second wrong answer. Both hints must be ≤140 chars.',
    '',
    'HINT 1 — a subtle nudge: point to where in the section to re-read, or restate the key idea in plainer words, or name the concept area. Should make a thoughtful student go "oh right, let me think again." Should NOT eliminate options.',
    'HINT 2 — much more obvious: narrow it down significantly. Eliminate a clearly-wrong option, give a structural cue ("it starts with..." / "two of the options are about X — neither is right"), or directly describe the property of the correct answer without naming it. A struggling student should be able to choose correctly after hint 2.',
    '',
    'STRICT RULES:',
    '- Neither hint may quote the correct answer verbatim.',
    '- Hint 2 must be CLEARLY more revealing than hint 1 — never duplicate or paraphrase hint 1.',
    '- Write in plain, friendly language. Aim for Grade-5 reading level.',
    '- If the legacyHint field is non-empty, use it as inspiration for hint 1; do not just copy it.',
    '',
    'Return ONE JSON object EXACTLY:',
    '{ "hints": [{ "sectionIdx": int, "checkpointIdx": int, "h1": "...", "h2": "..." }, ...] }',
    'Match rows by (sectionIdx, checkpointIdx).',
    '',
    'Rows:',
    JSON.stringify(rows, null, 2),
  ].join('\n');

  const res = await openai.responses.create({
    model: MODEL,
    instructions: 'You write concise, pedagogically sound progressive hints. Always return valid JSON only.',
    input: [{ role: 'user', content: [{ type: 'input_text', text: prompt }] }],
    text: { format: { type: 'json_object' } },
    max_output_tokens: 8192,
  });

  const txt = res.output_text || '';
  let parsed;
  try {
    parsed = JSON.parse(txt);
  } catch (e) {
    console.error('  ⚠️  Failed to parse hint JSON:', txt.substring(0, 200));
    throw e;
  }
  const map = new Map();
  for (const h of parsed.hints || []) {
    const h1 = String(h.h1 || '').trim();
    const h2 = String(h.h2 || '').trim();
    if (!h1 && !h2) continue;
    map.set(`${h.sectionIdx}-${h.checkpointIdx}`, [h1, h2].filter(Boolean));
  }
  return map;
}

async function main() {
  if (!ELEVENLABS_KEY) {
    console.error('ELEVENLABS_API_KEY is required.');
    process.exit(1);
  }
  if (!process.env.OPENAI_API_KEY) {
    console.error('OPENAI_API_KEY is required.');
    process.exit(1);
  }

  const adaptations = await prisma.adaptation.findMany({
    select: { id: true, adaptedContent: true },
  });
  console.log(`Found ${adaptations.length} adaptations.\n`);

  let totalHints = 0;
  let totalAudio = 0;

  for (const ad of adaptations) {
    const content = ad.adaptedContent;
    if (!content || !Array.isArray(content.sections)) continue;

    const cpTotal = content.sections.reduce(
      (n, s) => n + (Array.isArray(s.checkpoints) ? s.checkpoints.length : 0),
      0,
    );
    console.log(`▶ ${ad.id}  (${cpTotal} checkpoints)`);

    // 1) Generate hints in one OpenAI call
    let hintMap = new Map();
    try {
      hintMap = await generateHintsForAdaptation(content);
      console.log(`  Generated ${hintMap.size} new hints via OpenAI`);
    } catch (err) {
      console.error(`  ⚠️  Hint generation failed: ${err.message}. Skipping audio for this adaptation.`);
      continue;
    }

    // 2) Patch checkpoints with hints + generate audio
    for (let si = 0; si < content.sections.length; si++) {
      const checkpoints = content.sections[si].checkpoints || [];
      for (let ci = 0; ci < checkpoints.length; ci++) {
        const cp = checkpoints[ci];
        if (!cp) continue;

        // Patch in the progressive hints if we just generated them. We keep
        // the legacy single `hint` string populated with the first hint so
        // older clients (and the static seed dump) stay valid.
        const generated = hintMap.get(`${si}-${ci}`);
        const existingHints = Array.isArray(cp.hints) ? cp.hints.filter((h) => typeof h === 'string' && h.trim()) : [];
        if (existingHints.length < 2 && generated && generated.length > 0) {
          cp.hints = generated;
          totalHints += generated.length;
        } else if (existingHints.length > 0) {
          cp.hints = existingHints;
        }
        if (!cp.hint && Array.isArray(cp.hints) && cp.hints[0]) {
          cp.hint = cp.hints[0];
        }

        // Question audio with word-level alignment. Regenerate if the
        // alignment is missing (so older runs that only wrote questionAudioUrl
        // pick up the timestamps + structure on the next pass).
        if (cp.question && !cp.questionAudioAlignment) {
          try {
            const opts = Array.isArray(cp.options) ? cp.options.filter((o) => typeof o === 'string') : [];
            const questionText = stripTrail(cp.question);
            const optionTexts = opts.map(stripTrail);
            const text =
              `Quick check. ${questionText}.` +
              (optionTexts.length > 0 ? ` Your options are: ${optionTexts.join('. ')}.` : '');

            // Word-range structure (must mirror tokenize() exactly).
            const PREFIX_COUNT = tokenize('Quick check.').length;        // 2
            const INTRO_COUNT = tokenize('Your options are:').length;    // 3
            const questionTokens = tokenize(questionText);
            const optionTokenCounts = optionTexts.map((o) => tokenize(o).length);

            let cursor = PREFIX_COUNT;
            const questionRange = { start: cursor, count: questionTokens.length };
            cursor += questionTokens.length;
            if (optionTexts.length > 0) cursor += INTRO_COUNT;
            const optionRanges = [];
            for (const cnt of optionTokenCounts) {
              optionRanges.push({ start: cursor, count: cnt });
              cursor += cnt;
            }

            const { buffer, alignment } = await ttsClipTimed(text);
            const key = `audio/${ad.id}/checkpoint-${si}-${ci}-question-${randomUUID()}.mp3`;
            await uploadAudio(key, buffer);
            cp.questionAudioUrl = key;
            cp.questionAudioAlignment = alignment;
            cp.questionAudioStructure = { question: questionRange, options: optionRanges };
            totalAudio++;
            process.stdout.write('q');
          } catch (err) {
            console.error(`\n  ⚠️  question audio s${si}/c${ci}: ${err.message}`);
          }
        }

        // Generate one MP3 per hint level. We always regenerate when the
        // length of `hintAudioUrls` doesn't match the length of `hints` so a
        // later run of this backfill (after adding the second hint) picks up
        // the missing clip.
        const hintTexts = Array.isArray(cp.hints) && cp.hints.length > 0
          ? cp.hints
          : cp.hint
          ? [cp.hint]
          : [];
        if (hintTexts.length > 0) {
          if (!Array.isArray(cp.hintAudioUrls)) cp.hintAudioUrls = [];
          for (let h = 0; h < hintTexts.length; h++) {
            if (cp.hintAudioUrls[h]) continue;
            try {
              const buf = await ttsClip(`Here's a hint. ${hintTexts[h]}`);
              const key = `audio/${ad.id}/checkpoint-${si}-${ci}-hint${h}-${randomUUID()}.mp3`;
              await uploadAudio(key, buf);
              cp.hintAudioUrls[h] = key;
              totalAudio++;
              process.stdout.write('h');
            } catch (err) {
              console.error(`\n  ⚠️  hint${h} audio s${si}/c${ci}: ${err.message}`);
            }
          }
          if (!cp.hintAudioUrl && cp.hintAudioUrls[0]) cp.hintAudioUrl = cp.hintAudioUrls[0];
        }

        // Generate reveal audio
        if (cp.answer && !cp.revealAudioUrl) {
          try {
            const buf = await ttsClip(`The answer was: ${cp.answer}. Let's keep going.`);
            const key = `audio/${ad.id}/checkpoint-${si}-${ci}-reveal-${randomUUID()}.mp3`;
            await uploadAudio(key, buf);
            cp.revealAudioUrl = key;
            totalAudio++;
            process.stdout.write('r');
          } catch (err) {
            console.error(`\n  ⚠️  reveal audio s${si}/c${ci}: ${err.message}`);
          }
        }
      }
    }
    console.log(); // newline after dot progress

    // 3) Save updated JSON
    await prisma.adaptation.update({
      where: { id: ad.id },
      data: { adaptedContent: content },
    });
    console.log(`  ✓ saved\n`);
  }

  console.log(`\nDone. ${totalHints} hints added, ${totalAudio} audio clips generated.`);
  await prisma.$disconnect();
}

main().catch(async (err) => {
  console.error(err);
  await prisma.$disconnect();
  process.exit(1);
});
