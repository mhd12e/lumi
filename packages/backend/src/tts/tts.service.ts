import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { StorageService } from '../storage/storage.service';
import { v4 as uuid } from 'uuid';
import { buildNarration, NarrationStructure, NarrationSection, WordRange } from '@lumi/shared';

const DEFAULT_VOICE_ID = 'onwK4e9ZLuTAKqWW03F9'; // Daniel (calm, slow narrator)

@Injectable()
export class TtsService {
  private readonly logger = new Logger(TtsService.name);
  private readonly apiKey: string;
  private readonly voiceId: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
  ) {
    this.apiKey = process.env.ELEVENLABS_API_KEY || '';
    this.voiceId = process.env.ELEVENLABS_VOICE_ID || DEFAULT_VOICE_ID;
    const demo = (process.env.DEMO_MODE ?? '').toLowerCase() === 'true';
    if (this.apiKey) {
      this.logger.log(`TTS initialized: ElevenLabs with voice ${this.voiceId}`);
    } else if (demo) {
      this.logger.warn('DEMO_MODE: ELEVENLABS_API_KEY not set; TTS calls will throw if invoked. Demo guard should prevent that.');
    } else {
      this.logger.warn('ELEVENLABS_API_KEY not set - TTS will fail');
    }
  }

  async generateAudio(
    adaptationId: string,
    content: any,
    profileType: string | null | undefined,
  ): Promise<any> {
    const narration = buildNarration(content);
    if (!narration.sections.length) return;

    this.logger.log(`Generating per-section TTS for ${adaptationId} (${profileType ?? 'default'}, voice: ${this.voiceId})`);

    // Split the joined narration into per-section text blocks. The order matches
    // narration.sections[]. Each section's word indices in `narration.sections[i]`
    // are GLOBAL - we localize them so the frontend can map per-section
    // ElevenLabs alignment back onto the structure for highlighting.
    const fullWords = narration.text.split(/\s+/).filter((w) => w.length > 0);
    const sectionResults: any[] = [];

    for (let i = 0; i < narration.sections.length; i++) {
      const section = narration.sections[i];
      const { text: sectionText, base } = this.extractSectionText(fullWords, section);

      if (!sectionText.trim()) {
        sectionResults.push({ audioUrl: null, words: [], structure: this.localizeSection(section, base) });
        continue;
      }

      const result = await this.generateSingleAudio(adaptationId, sectionText, i);
      sectionResults.push({
        audioUrl: result.audioKey,
        words: result.alignment,
        structure: this.localizeSection(section, base),
      });
    }

    // Generate per-checkpoint hint + reveal audio for the interactive Quick
    // Check experience. Patches storage keys directly into the content JSON
    // so the frontend can request the audio via /me/lessons/:id/checkpoint-audio.
    const patchedContent = await this.generateCheckpointFeedbackAudio(adaptationId, content);

    // Update adaptation with the new per-section alignment structure.
    // legacy audioUrl is set to the first section for backwards compatibility.
    await this.prisma.adaptation.update({
      where: { id: adaptationId },
      data: {
        audioUrl: sectionResults[0]?.audioUrl || null,
        audioAlignment: {
          method: 'elevenlabs_v2',
          sections: sectionResults,
        } as any,
        adaptedContent: patchedContent as any,
      },
    });

    this.logger.log(`TTS completed for ${adaptationId}: ${sectionResults.length} sections + checkpoint feedback`);
    return sectionResults;
  }

  /**
   * Walk every checkpoint in the adaptation. For each one with a `hint`,
   * synthesize a short hint clip and a short reveal clip ("The answer was X.
   * Let's move on.") via ElevenLabs and embed the storage keys directly on
   * the checkpoint JSON. The returned object is the same shape as input,
   * just with `hintAudioUrl` / `revealAudioUrl` added per checkpoint.
   *
   * Failures are isolated per-checkpoint: a single dropped clip should never
   * abort the whole adaptation, because the frontend gracefully falls back
   * to browser TTS when these URLs are missing.
   */
  async generateCheckpointFeedbackAudio(adaptationId: string, content: any): Promise<any> {
    if (!this.apiKey) return content;
    const sections = content?.sections;
    if (!Array.isArray(sections)) return content;

    for (let i = 0; i < sections.length; i++) {
      const checkpoints = sections[i]?.checkpoints;
      if (!Array.isArray(checkpoints)) continue;
      for (let j = 0; j < checkpoints.length; j++) {
        const cp = checkpoints[j];
        if (!cp || typeof cp !== 'object') continue;

        // Question audio with word-level alignment so the client can highlight
        // each word of the question + flash the option being read.
        if (cp.question && typeof cp.question === 'string' && cp.question.trim() && !cp.questionAudioAlignment) {
          try {
            const result = await this.synthesizeQuestionClip(adaptationId, i, j, cp);
            if (result) {
              cp.questionAudioUrl = result.key;
              cp.questionAudioAlignment = result.alignment;
              cp.questionAudioStructure = result.structure;
            }
          } catch (err: any) {
            this.logger.warn(`Question audio failed for ${adaptationId} s${i}/c${j}: ${err.message}`);
          }
        }

        // Progressive hints — one audio clip per hint level. Level 0 is the
        // subtle nudge shown after the first wrong answer; level 1 is the
        // more obvious one shown after the second. The schema is `hints: []`
        // but we keep a fallback to the legacy single `hint` string so older
        // adaptations don't lose their audio when a regenerate runs.
        const hintTexts: string[] = Array.isArray(cp.hints)
          ? cp.hints.filter((h: any) => typeof h === 'string' && h.trim())
          : cp.hint && typeof cp.hint === 'string' && cp.hint.trim()
          ? [cp.hint.trim()]
          : [];
        if (hintTexts.length > 0) {
          if (!Array.isArray(cp.hintAudioUrls)) cp.hintAudioUrls = [];
          for (let h = 0; h < hintTexts.length; h++) {
            if (cp.hintAudioUrls[h]) continue;
            try {
              cp.hintAudioUrls[h] = await this.synthesizeShortClip(
                adaptationId,
                `Here's a hint. ${hintTexts[h].trim()}`,
                `checkpoint-${i}-${j}-hint-${h}`,
              );
            } catch (err: any) {
              this.logger.warn(`Hint audio failed for ${adaptationId} s${i}/c${j}/h${h}: ${err.message}`);
            }
          }
          if (!cp.hintAudioUrl && cp.hintAudioUrls[0]) cp.hintAudioUrl = cp.hintAudioUrls[0];
        }

        // Reveal audio — used on third-wrong lockout
        if (cp.answer && typeof cp.answer === 'string' && cp.answer.trim() && !cp.revealAudioUrl) {
          try {
            cp.revealAudioUrl = await this.synthesizeShortClip(
              adaptationId,
              `The answer was: ${cp.answer.trim()}. Let's keep going.`,
              `checkpoint-${i}-${j}-reveal`,
            );
          } catch (err: any) {
            this.logger.warn(`Reveal audio failed for ${adaptationId} s${i}/c${j}: ${err.message}`);
          }
        }
      }
    }

    return content;
  }

  /**
   * Short, no-alignment ElevenLabs clip. Used for hints, lockout reveals,
   * and the canned feedback bank pre-generation.
   */
  async synthesizeShortClip(adaptationId: string, text: string, label: string): Promise<string> {
    const maxRetries = 3;
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        const response = await fetch(
          `https://api.elevenlabs.io/v1/text-to-speech/${this.voiceId}`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'xi-api-key': this.apiKey,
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
            signal: AbortSignal.timeout(60000),
          },
        );

        if (!response.ok) {
          const errBody = await response.text().catch(() => '');
          throw new Error(`ElevenLabs ${response.status}: ${errBody.substring(0, 200)}`);
        }

        const audioBuffer = Buffer.from(await response.arrayBuffer());
        const audioKey = `audio/${adaptationId}/${label}-${uuid()}.mp3`;
        await this.storage.upload(audioKey, audioBuffer, 'audio/mpeg');
        return audioKey;
      } catch (err: any) {
        if (attempt < maxRetries && (err.message?.includes('fetch failed') || err.message?.includes('500') || err.message?.includes('429'))) {
          await new Promise((r) => setTimeout(r, attempt * 2000));
        } else {
          throw err;
        }
      }
    }
    throw new Error('Short TTS clip failed after retries');
  }

  /**
   * Question audio with word-level timestamps. Strips trailing punctuation
   * from the displayed question/options so the spoken text and the visual
   * tokens line up 1:1 word-for-word. Returns the storage key plus
   * `alignment` (word array) and `structure` (which word range is the
   * question and which is each option) — both written onto the checkpoint
   * JSON so the frontend can highlight as the audio plays.
   */
  async synthesizeQuestionClip(
    adaptationId: string,
    sectionIdx: number,
    cpIdx: number,
    cp: any,
  ): Promise<{
    key: string;
    alignment: { word: string; start: number; end: number }[];
    structure: {
      question: { start: number; count: number };
      options: { start: number; count: number }[];
    };
  } | null> {
    if (!cp.question || typeof cp.question !== 'string') return null;
    const opts = (Array.isArray(cp.options) ? cp.options : []).filter((o: any) => typeof o === 'string') as string[];
    const stripTrail = (s: string) => s.trim().replace(/[.!?]+$/g, '');
    const questionText = stripTrail(cp.question);
    const optionTexts = opts.map(stripTrail);

    const text =
      `Quick check. ${questionText}.` +
      (optionTexts.length > 0
        ? ` Your options are: ${optionTexts.join('. ')}.`
        : '');

    // ─── Compute word ranges by tokenizing the same way ElevenLabs does. ──
    // The wire format word-splits on whitespace, so we mirror that exactly.
    const tokenize = (s: string) => s.split(/\s+/).filter((t) => t.length > 0);
    const PREFIX_COUNT = tokenize('Quick check.').length;        // 2
    const INTRO_COUNT = tokenize('Your options are:').length;    // 3
    const questionTokens = tokenize(questionText);
    const optionTokenCounts = optionTexts.map((o) => tokenize(o).length);

    let cursor = PREFIX_COUNT;
    const questionRange = { start: cursor, count: questionTokens.length };
    cursor += questionTokens.length;
    if (optionTexts.length > 0) cursor += INTRO_COUNT;
    const optionRanges: { start: number; count: number }[] = [];
    for (const cnt of optionTokenCounts) {
      optionRanges.push({ start: cursor, count: cnt });
      cursor += cnt;
    }

    const maxRetries = 3;
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        const response = await fetch(
          `https://api.elevenlabs.io/v1/text-to-speech/${this.voiceId}/with-timestamps`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'xi-api-key': this.apiKey,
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
            signal: AbortSignal.timeout(60000),
          },
        );

        if (!response.ok) {
          const errBody = await response.text().catch(() => '');
          throw new Error(`ElevenLabs ${response.status}: ${errBody.substring(0, 200)}`);
        }

        const data = await response.json();
        const audioBuffer = Buffer.from(data.audio_base64, 'base64');
        const key = `audio/${adaptationId}/checkpoint-${sectionIdx}-${cpIdx}-question-${uuid()}.mp3`;
        await this.storage.upload(key, audioBuffer, 'audio/mpeg');

        const alignment = this.charAlignmentToWords(data.alignment);
        return { key, alignment, structure: { question: questionRange, options: optionRanges } };
      } catch (err: any) {
        if (attempt < maxRetries && (err.message?.includes('fetch failed') || err.message?.includes('500') || err.message?.includes('429'))) {
          await new Promise((r) => setTimeout(r, attempt * 2000));
        } else {
          throw err;
        }
      }
    }
    throw new Error('Question TTS clip failed after retries');
  }

  private async generateSingleAudio(adaptationId: string, text: string, sectionIdx: number) {
    const maxRetries = 3;
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        const response = await fetch(
          `https://api.elevenlabs.io/v1/text-to-speech/${this.voiceId}/with-timestamps`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'xi-api-key': this.apiKey,
            },
            body: JSON.stringify({
              text,
              model_id: 'eleven_multilingual_v2',
              output_format: 'mp3_44100_128',
              voice_settings: {
                stability: 0.75,
                similarity_boost: 0.75,
                style: 0,
                use_speaker_boost: true,
              },
            }),
            signal: AbortSignal.timeout(120000),
          },
        );

        if (!response.ok) {
          const errBody = await response.text().catch(() => '');
          throw new Error(`ElevenLabs ${response.status}: ${errBody.substring(0, 200)}`);
        }

        const data = await response.json();
        const audioBuffer = Buffer.from(data.audio_base64, 'base64');
        const audioKey = `audio/${adaptationId}/section-${sectionIdx}-${uuid()}.mp3`;
        await this.storage.upload(audioKey, audioBuffer, 'audio/mpeg');

        const alignment = this.charAlignmentToWords(data.alignment);
        return { audioKey, alignment };
      } catch (err: any) {
        if (attempt < maxRetries && (err.message?.includes('fetch failed') || err.message?.includes('500') || err.message?.includes('429'))) {
          await new Promise((r) => setTimeout(r, attempt * 3000));
        } else {
          throw err;
        }
      }
    }
    throw new Error('TTS failed after retries');
  }

  /**
   * Pull the words belonging to a single section out of the full narration word array,
   * and return both the slice as text + the base offset (global index of the first word).
   * The base lets us shift the section's WordRanges from global to local.
   */
  private extractSectionText(fullWords: string[], section: NarrationSection): { text: string; base: number } {
    let min = Infinity;
    let max = -1;
    const ranges = this.collectSectionRanges(section);
    for (const r of ranges) {
      if (r && r.count > 0) {
        min = Math.min(min, r.start);
        max = Math.max(max, r.start + r.count);
      }
    }
    if (max === -1) return { text: '', base: 0 };
    return { text: fullWords.slice(min, max).join(' '), base: min };
  }

  private collectSectionRanges(section: NarrationSection): (WordRange | undefined)[] {
    // Section MP3 covers heading + body + glossary ONLY. The Quick Check
    // intro/question/options are deliberately excluded — they are voiced
    // interactively by `synthesizeQuestionClip()` and played by the
    // QuickCheckCard, so including them in the section MP3 would double
    // the audio and inflate the player's duration past what's narrated.
    return [
      section.heading,
      section.content,
      section.glossaryIntro,
      ...section.glossary.flatMap((g) => [g.term, g.def]),
    ];
  }

  /**
   * Rewrite every WordRange in the section so its `start` is relative to this
   * section's first word (instead of the global narration). Required because
   * ElevenLabs returns word alignment that starts at index 0 for each section.
   */
  private localizeSection(section: NarrationSection, base: number): NarrationSection {
    const shift = (r?: WordRange): WordRange | undefined =>
      r ? { start: Math.max(0, r.start - base), count: r.count } : undefined;
    return {
      heading: shift(section.heading),
      content: shift(section.content),
      glossaryIntro: shift(section.glossaryIntro),
      glossary: section.glossary.map((g) => ({
        term: shift(g.term)!,
        def: shift(g.def)!,
      })),
      checkpointsIntro: shift(section.checkpointsIntro),
      checkpoints: section.checkpoints.map((cp) => ({
        prompt: shift(cp.prompt)!,
        question: shift(cp.question)!,
        optionsIntro: shift(cp.optionsIntro)!,
        options: cp.options.map((o) => shift(o)!),
      })),
    };
  }

  /**
   * Convert ElevenLabs character-level alignment to word-level timestamps.
   */
  private charAlignmentToWords(
    alignment: { characters: string[]; character_start_times_seconds: number[]; character_end_times_seconds: number[] } | undefined,
  ): { word: string; start: number; end: number }[] {
    if (!alignment?.characters) return [];

    const words: { word: string; start: number; end: number }[] = [];
    let currentWord = '';
    let wordStart = -1;
    let wordEnd = 0;

    for (let i = 0; i < alignment.characters.length; i++) {
      const char = alignment.characters[i];
      const start = alignment.character_start_times_seconds[i];
      const end = alignment.character_end_times_seconds[i];

      if (char === ' ' || char === '\n') {
        if (currentWord.length > 0) {
          words.push({ word: currentWord, start: wordStart, end: wordEnd });
          currentWord = '';
          wordStart = -1;
        }
      } else {
        if (wordStart < 0) wordStart = start;
        currentWord += char;
        wordEnd = end;
      }
    }

    // Flush last word
    if (currentWord.length > 0) {
      words.push({ word: currentWord, start: wordStart, end: wordEnd });
    }

    return words;
  }

  /**
   * Flatten adapted content sections into plain narration text for TTS.
   * Includes glossary ("Key terms…") and checkpoints ("Quick check…")
   * so the audio walks the student through the whole lesson.
   */
  flattenContentForTts(adaptedContent: any): string {
    return buildNarration(adaptedContent).text;
  }

  /**
   * Build the narration structure (word-index ranges per section element).
   * Stored alongside word alignment so the frontend can highlight words
   * inside glossary entries and checkpoint options as they're read.
   */
  buildNarrationStructure(adaptedContent: any): NarrationStructure {
    return buildNarration(adaptedContent);
  }
}
