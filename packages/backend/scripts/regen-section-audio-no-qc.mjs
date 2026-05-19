#!/usr/bin/env node
/**
 * One-shot: regenerate per-section narration audio for every existing
 * adaptation WITHOUT the Quick Check intro/question/options portion. After
 * this script runs, the player's time bar reflects only what's actually
 * narrated — the QC audio is handled separately by the interactive card.
 *
 * Idempotent-ish: a section is regenerated when its current alignment still
 * contains a `checkpointsIntro` word range with count > 0. After regen the
 * old section MP3 stays in MinIO (unreferenced) but the DB swaps in the new
 * one.
 *
 * Run inside the backend container:
 *   docker compose exec backend node /app/packages/backend/scripts/regen-section-audio-no-qc.mjs
 *
 * Requires ELEVENLABS_API_KEY.
 */
import { PrismaClient } from '@prisma/client';
import { Client as MinioClient } from 'minio';
import { randomUUID } from 'node:crypto';

const prisma = new PrismaClient();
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

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * ElevenLabs /with-timestamps call → { buffer, alignment: [{word,start,end}] }.
 * Matches the tokenization used elsewhere in the codebase (whitespace split).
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

/**
 * Recreate the narration text the same way buildNarration() does, but with
 * checkpoints excluded. Returns { text, structure } where structure mirrors
 * NarrationSection (localized, base 0) — heading/content/glossary intact,
 * checkpoints range cleared so the front-end no longer pause-targets it.
 */
function buildSectionText(section) {
  const out = [];
  const ranges = {};
  let cursor = 0;
  const push = (text, key) => {
    if (!text || !text.trim()) return;
    const tokens = text.trim().split(/\s+/);
    ranges[key] = { start: cursor, count: tokens.length };
    out.push(text.trim());
    cursor += tokens.length;
  };

  // Heading (omit if missing)
  if (section.heading) push(section.heading, 'heading');

  // Body content
  push((section.content || '').replace(/\s+/g, ' '), 'content');

  // Glossary
  const gloss = Array.isArray(section.glossary) ? section.glossary : [];
  const gItems = [];
  if (gloss.length > 0) {
    push("Key terms.", 'glossaryIntro');
    for (const g of gloss) {
      const beforeTerm = cursor;
      out.push(g.term);
      const termTokens = g.term.trim().split(/\s+/).length;
      cursor += termTokens;
      const beforeDef = cursor;
      out.push(g.definition);
      const defTokens = g.definition.trim().split(/\s+/).length;
      cursor += defTokens;
      gItems.push({
        term: { start: beforeTerm, count: termTokens },
        def: { start: beforeDef, count: defTokens },
      });
    }
  }

  return {
    text: out.join(' '),
    structure: {
      heading: ranges.heading,
      content: ranges.content,
      glossaryIntro: ranges.glossaryIntro,
      glossary: gItems,
      // Checkpoints are no longer in the MP3 — front-end uses these for
      // the QuickCheckCard's own audio anyway. Keep the original ranges
      // intact so anything that still reads them stays consistent.
      checkpointsIntro: undefined,
      checkpoints: [],
    },
  };
}

async function uploadAudio(key, buffer) {
  await minio.putObject(BUCKET, key, buffer, buffer.length, { 'Content-Type': 'audio/mpeg' });
}

async function main() {
  if (!ELEVENLABS_KEY) {
    console.error('ELEVENLABS_API_KEY is required.');
    process.exit(1);
  }

  const adaptations = await prisma.adaptation.findMany({
    select: { id: true, adaptedContent: true, audioAlignment: true, audioUrl: true },
  });
  console.log(`Found ${adaptations.length} adaptations.\n`);

  let regenCount = 0;
  let skipCount = 0;

  for (const ad of adaptations) {
    const content = ad.adaptedContent;
    const align = ad.audioAlignment;
    if (!content || !Array.isArray(content.sections)) continue;
    if (!align || align.method !== 'elevenlabs_v2' || !Array.isArray(align.sections)) {
      console.log(`▶ ${ad.id} — no v2 alignment, skipping`);
      continue;
    }

    console.log(`▶ ${ad.id} (${content.sections.length} sections)`);

    const newSections = [];
    let firstAudioKey = null;

    for (let i = 0; i < content.sections.length; i++) {
      const section = content.sections[i];
      const existing = align.sections[i] || {};
      const oldStructure = existing.structure || {};
      const hasCheckpointAudio =
        oldStructure?.checkpointsIntro?.count > 0 ||
        (Array.isArray(oldStructure?.checkpoints) && oldStructure.checkpoints.length > 0);

      if (!hasCheckpointAudio) {
        // Already clean (or never had QC). Preserve existing entry as-is.
        newSections.push(existing);
        if (i === 0) firstAudioKey = existing.audioUrl || firstAudioKey;
        skipCount++;
        process.stdout.write('-');
        continue;
      }

      const { text, structure } = buildSectionText(section);
      if (!text.trim()) {
        newSections.push({ audioUrl: null, words: [], structure });
        process.stdout.write('.');
        continue;
      }

      try {
        const { buffer, alignment } = await ttsClipTimed(text);
        const key = `audio/${ad.id}/section-${i}-${randomUUID()}.mp3`;
        await uploadAudio(key, buffer);
        newSections.push({ audioUrl: key, words: alignment, structure });
        if (i === 0) firstAudioKey = key;
        regenCount++;
        process.stdout.write('s');
      } catch (err) {
        console.error(`\n  ⚠️  section ${i}: ${err.message}`);
        newSections.push(existing); // fall back to old data
      }
    }

    await prisma.adaptation.update({
      where: { id: ad.id },
      data: {
        audioUrl: firstAudioKey ?? ad.audioUrl,
        audioAlignment: { method: 'elevenlabs_v2', sections: newSections },
      },
    });
    console.log(`\n  ✓ saved`);
  }

  console.log(`\nDone. ${regenCount} sections regenerated, ${skipCount} already clean.`);
  await prisma.$disconnect();
}

main().catch(async (err) => {
  console.error(err);
  await prisma.$disconnect();
  process.exit(1);
});
