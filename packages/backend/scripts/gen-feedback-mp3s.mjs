#!/usr/bin/env node
// One-shot: generate the canned voice-feedback MP3 bank for the Quick Check
// experience using ElevenLabs, and write them into the student-web public
// directory so they ship with the SPA. Re-run to refresh.

import fs from 'node:fs/promises';
import path from 'node:path';

const API_KEY = process.env.ELEVENLABS_API_KEY;
const VOICE_ID = process.env.ELEVENLABS_VOICE_ID || 'onwK4e9ZLuTAKqWW03F9';

if (!API_KEY) {
  console.error('ELEVENLABS_API_KEY is not set. Set it in .env and retry.');
  process.exit(1);
}

// Multiple takes per intent so the experience varies. The Quick Check picks
// one at random per event. Phrases are short, encouraging, and age-neutral.
const PHRASES = {
  correct: [
    "Good job!",
    "Nice work!",
    "Excellent!",
    "You got it!",
    "That's right — well done!",
    "Way to go!",
  ],
  wrong: [
    "Not quite. Let's try again.",
    "Hmm, that's not it. Give it another go.",
    "Almost — try once more.",
    "Close, but not quite. Try again.",
  ],
  lastTry: [
    "One more try!",
  ],
};

const OUT_DIR = path.resolve(
  process.cwd(),
  // When run from packages/backend, jump to the sibling student-web public dir.
  process.cwd().endsWith('packages/backend')
    ? '../student-web/public/audio/feedback'
    : 'packages/student-web/public/audio/feedback',
);

async function synthesize(text) {
  const res = await fetch(
    `https://api.elevenlabs.io/v1/text-to-speech/${VOICE_ID}`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'xi-api-key': API_KEY,
      },
      body: JSON.stringify({
        text,
        model_id: 'eleven_multilingual_v2',
        output_format: 'mp3_44100_128',
        voice_settings: {
          stability: 0.6,
          similarity_boost: 0.75,
          style: 0.15,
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
}

async function main() {
  await fs.mkdir(OUT_DIR, { recursive: true });
  const manifest = { correct: [], wrong: [], lastTry: [] };

  for (const kind of /** @type {const} */ (['correct', 'wrong', 'lastTry'])) {
    const list = PHRASES[kind];
    for (let i = 0; i < list.length; i++) {
      const phrase = list[i];
      const label = kind === 'lastTry' ? 'last-try' : kind;
      const filename = `${label}-${i + 1}.mp3`;
      const target = path.join(OUT_DIR, filename);
      process.stdout.write(`  ${filename.padEnd(15)} "${phrase}" ... `);
      const buf = await synthesize(phrase);
      await fs.writeFile(target, buf);
      console.log(`${buf.length} bytes`);
      manifest[kind].push({ filename, phrase });
    }
  }

  const manifestPath = path.join(OUT_DIR, 'manifest.json');
  await fs.writeFile(manifestPath, JSON.stringify(manifest, null, 2));
  console.log(`\nWrote manifest → ${manifestPath}`);
  console.log(`All ${PHRASES.correct.length + PHRASES.wrong.length + PHRASES.lastTry.length} clips ready under ${OUT_DIR}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
