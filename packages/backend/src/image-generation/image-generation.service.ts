import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import OpenAI from 'openai';

export interface GeneratedImage {
  buffer: Buffer;
  base64: string;
  model: string;
  quality: 'low' | 'medium' | 'high';
  size: string;
  costUsd: number;
}

export class ImageGenerationRejected extends Error {
  constructor(public readonly reason: string) {
    super(`Image generation rejected by content policy: ${reason}`);
    this.name = 'ImageGenerationRejected';
  }
}

// gpt-image-2, medium quality, 1536x1024 (landscape).
// Landscape suits inline educational infographics (water-cycle diagrams,
// narrative scenes) better than square or portrait, and matches the lesson
// viewer's horizontal flow. Medium quality is the right balance for a demo —
// "high" is overkill for inline illustrations and triples the cost.
// Pricing reference: $0.041 / image at this size+quality.
const QUALITY = 'medium' as const;
const SIZE = '1536x1024' as const;
const COST_USD_PER_IMAGE = 0.041;

@Injectable()
export class ImageGenerationService implements OnModuleInit {
  private readonly logger = new Logger(ImageGenerationService.name);
  private client!: OpenAI;
  private apiKey = '';
  private model = 'gpt-image-2';

  onModuleInit() {
    this.apiKey = process.env.OPENAI_API_KEY ?? '';
    const model = process.env.OPENAI_IMAGE_MODEL ?? 'gpt-image-2';
    const demo = (process.env.DEMO_MODE ?? '').toLowerCase() === 'true';

    if (!this.apiKey) {
      if (demo) {
        this.logger.warn('DEMO_MODE: OPENAI_API_KEY not set; image generation disabled.');
        this.model = model;
        return;
      }
      throw new Error('OPENAI_API_KEY is required');
    }
    this.model = model;
    this.client = new OpenAI({ apiKey: this.apiKey, timeout: 180_000, maxRetries: 0 });
    this.logger.log(`Image generation initialized: ${this.model} quality=${QUALITY} size=${SIZE}`);
  }

  /**
   * Generate one image. Retries once on transient (5xx, network) errors.
   * Throws ImageGenerationRejected on content-policy refusal - caller should not retry that.
   */
  async generateImage(prompt: string): Promise<GeneratedImage> {
    const trimmed = (prompt ?? '').trim();
    if (trimmed.length < 20) {
      throw new Error(`Image prompt too short (${trimmed.length} chars). Need at least 20.`);
    }

    let lastErr: any;
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        const response: any = await this.client.images.generate({
          model: this.model as any,
          prompt: trimmed,
          quality: QUALITY as any,
          size: SIZE as any,
          n: 1,
        } as any);

        const data = response?.data?.[0];
        const b64 = data?.b64_json as string | undefined;
        if (!b64) throw new Error('No b64_json in image response');
        const buffer = Buffer.from(b64, 'base64');

        return {
          buffer,
          base64: b64,
          model: this.model,
          quality: QUALITY,
          size: SIZE,
          costUsd: COST_USD_PER_IMAGE,
        };
      } catch (err: any) {
        lastErr = err;
        const status = err?.status ?? err?.statusCode;
        const message: string = err?.message ?? '';

        const looksLikePolicy =
          status === 400 &&
          /content[_ ]policy|safety|moderation|inappropriate|disallowed/i.test(message);
        if (looksLikePolicy) {
          this.logger.warn(`Image rejected by content policy: ${message}`);
          throw new ImageGenerationRejected(message);
        }

        if (typeof status === 'number' && status >= 400 && status < 500 && !looksLikePolicy) {
          throw err;
        }

        if (attempt < 2) {
          this.logger.warn(`Image gen attempt ${attempt} failed (${message}), retrying once`);
          await new Promise((r) => setTimeout(r, 1500));
          continue;
        }
        throw err;
      }
    }
    throw lastErr;
  }
}
