import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import OpenAI from 'openai';

export interface GeneratedImage {
  buffer: Buffer;
  base64: string;
  model: string;
  quality: 'low';
  size: '1024x1024';
  costUsd: number;
}

export class ImageGenerationRejected extends Error {
  constructor(public readonly reason: string) {
    super(`Image generation rejected by content policy: ${reason}`);
    this.name = 'ImageGenerationRejected';
  }
}

// Model is configurable via OPENAI_IMAGE_MODEL. Default to gpt-image-1 which
// most accounts have access to; gpt-image-2 needs org verification.
const QUALITY = 'low' as const;
const SIZE = '1024x1024' as const;
const COST_USD_PER_IMAGE = 0.006;

@Injectable()
export class ImageGenerationService implements OnModuleInit {
  private readonly logger = new Logger(ImageGenerationService.name);
  private client!: OpenAI;
  private apiKey = '';
  private model = 'gpt-image-1';

  onModuleInit() {
    this.apiKey = process.env.OPENAI_API_KEY ?? '';
    if (!this.apiKey) {
      throw new Error('OPENAI_API_KEY is required');
    }
    const model = process.env.OPENAI_IMAGE_MODEL;
    if (!model) {
      throw new Error('OPENAI_IMAGE_MODEL is required (e.g. gpt-image-2 or gpt-image-1)');
    }
    this.model = model;
    this.client = new OpenAI({ apiKey: this.apiKey, timeout: 120_000, maxRetries: 0 });
    this.logger.log(`Image generation initialized: ${this.model} (${QUALITY}, ${SIZE})`);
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
        if (!b64) {
          throw new Error('No b64_json in image response');
        }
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

        // Content policy / safety refusal - never retry.
        const looksLikePolicy =
          status === 400 &&
          /content[_ ]policy|safety|moderation|inappropriate|disallowed/i.test(message);
        if (looksLikePolicy) {
          this.logger.warn(`Image rejected by content policy: ${message}`);
          throw new ImageGenerationRejected(message);
        }

        // 4xx other than policy - also do not retry.
        if (typeof status === 'number' && status >= 400 && status < 500 && !looksLikePolicy) {
          throw err;
        }

        // 5xx / network: retry once.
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
