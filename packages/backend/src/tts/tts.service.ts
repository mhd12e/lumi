import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { StorageService } from '../storage/storage.service';
import { v4 as uuid } from 'uuid';
import { buildNarration, NarrationStructure } from '@lumi/shared';

interface VoiceConfig {
  voiceId: string;
  voiceName: string;
}

const VOICE_MAP: Record<string, VoiceConfig> = {
  DYSLEXIA: { voiceId: 'EXAVITQu4vr4xnSDxMaL', voiceName: 'Sarah' },
  ADHD: { voiceId: 'TX3LPaxmHKxFdv7VOQHJ', voiceName: 'Liam' },
};

const DEFAULT_VOICE: VoiceConfig = { voiceId: 'EXAVITQu4vr4xnSDxMaL', voiceName: 'Sarah' };

@Injectable()
export class TtsService {
  private readonly logger = new Logger(TtsService.name);
  private readonly apiKey: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
  ) {
    this.apiKey = process.env.ELEVENLABS_API_KEY || '';
    if (this.apiKey) {
      this.logger.log('TTS initialized: ElevenLabs eleven_multilingual_v2');
    } else {
      this.logger.warn('ELEVENLABS_API_KEY not set — TTS will fail');
    }
  }

  async generateAudio(
    adaptationId: string,
    contentOrText: any,
    profileType: string | null | undefined,
  ): Promise<{ audioUrl: string; audioKey: string }> {
    // Accept either pre-flattened text (legacy callers) or the full adapted content JSON.
    // When we get the JSON, we also capture the narration structure for highlighting.
    let text: string;
    let structure: NarrationStructure | null = null;
    if (typeof contentOrText === 'string') {
      text = contentOrText;
    } else {
      const narration = buildNarration(contentOrText);
      text = narration.text;
      structure = narration;
    }

    // Adaptations may have null profileType (student with no profile baseline).
    // Fall back to the default narrator rather than throwing — TTS is still useful.
    const voiceConfig = (profileType && VOICE_MAP[profileType]) || DEFAULT_VOICE;

    // H4 fix: ElevenLabs has 10K char limit — truncate if needed
    const MAX_TTS_CHARS = 9500;
    if (text.length > MAX_TTS_CHARS) {
      this.logger.warn(`TTS text truncated from ${text.length} to ${MAX_TTS_CHARS} chars for ${adaptationId}`);
      text = text.substring(0, MAX_TTS_CHARS);
    }

    this.logger.log(`Generating TTS for ${adaptationId} (${profileType ?? 'default'}, voice: ${voiceConfig.voiceName}, ${text.length} chars)`);

    const maxRetries = 3;
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        const response = await fetch(
          `https://api.elevenlabs.io/v1/text-to-speech/${voiceConfig.voiceId}/with-timestamps`,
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
            }),
            signal: AbortSignal.timeout(120000),
          },
        );

        if (!response.ok) {
          const errBody = await response.text().catch(() => '');
          throw new Error(`ElevenLabs ${response.status}: ${errBody.substring(0, 200)}`);
        }

        const data = await response.json();

        if (!data.audio_base64) {
          throw new Error('No audio data in ElevenLabs response');
        }

        // Decode audio
        const audioBuffer = Buffer.from(data.audio_base64, 'base64');

        // Store MP3 in MinIO
        const audioKey = `audio/${uuid()}.mp3`;
        await this.storage.upload(audioKey, audioBuffer, 'audio/mpeg');

        // Convert character-level alignment to word-level
        const alignment = this.charAlignmentToWords(data.alignment);

        // Update adaptation with audio URL and alignment + narration structure
        await this.prisma.adaptation.update({
          where: { id: adaptationId },
          data: {
            audioUrl: audioKey,
            audioAlignment: {
              method: 'elevenlabs',
              words: alignment,
              ...(structure ? { structure: structure.sections } : {}),
            } as any,
          },
        });

        this.logger.log(`TTS completed for ${adaptationId}: ${audioKey} (${audioBuffer.length} bytes, ${alignment.length} words)`);

        return { audioUrl: audioKey, audioKey };
      } catch (err: any) {
        if (attempt < maxRetries && (err.message?.includes('fetch failed') || err.message?.includes('500') || err.message?.includes('429'))) {
          this.logger.warn(`TTS attempt ${attempt} failed, retrying in ${attempt * 3}s...`);
          await new Promise((r) => setTimeout(r, attempt * 3000));
        } else {
          this.logger.error(`TTS failed for ${adaptationId}: ${err.message}`);
          throw err;
        }
      }
    }
    throw new Error('TTS failed after retries');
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
