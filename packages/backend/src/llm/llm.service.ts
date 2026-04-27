import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import OpenAI from 'openai';
import { PrismaService } from '../prisma/prisma.service';
import { AdaptationResult, TokenUsage, LlmConfig } from './llm.types';

@Injectable()
export class LlmService implements OnModuleInit {
  private readonly logger = new Logger(LlmService.name);
  private client: OpenAI;
  private config: LlmConfig;

  constructor(private readonly prisma: PrismaService) {}

  onModuleInit() {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
      throw new Error('OPENAI_API_KEY is required');
    }

    const model = process.env.OPENAI_MODEL;
    if (!model) {
      throw new Error('OPENAI_MODEL is required');
    }

    this.config = {
      apiKey,
      model,
      temperature: 0.3,
      maxTokens: 8192,
      timeoutMs: 90_000,
      maxRetries: 3,
    };

    this.client = new OpenAI({
      apiKey: this.config.apiKey,
      timeout: this.config.timeoutMs,
      maxRetries: 0, // We handle retries ourselves for finer control
    });

    this.logger.log(`LLM initialized: ${this.config.model} via OpenAI`);
  }

  async generateAdaptation(
    systemPrompt: string,
    lessonContent: string,
    profileType: string,
    actorId?: string,
  ): Promise<AdaptationResult> {
    const userPrompt = [
      'Adapt the following lesson content according to your instructions.',
      'Return ONLY valid JSON.\n',
      'Lesson Content:',
      lessonContent,
    ].join('\n');

    try {
      const { text, usage } = await this.complete(systemPrompt, userPrompt);

      let parsed: unknown;
      try {
        parsed = this.extractJson(text);
      } catch (parseError) {
        this.logger.warn(`JSON parse failed for ${profileType}, retrying with feedback`);

        const retryPrompt = [
          userPrompt,
          '\n--- IMPORTANT ---',
          `Your previous response was not valid JSON. The error was: ${parseError}`,
          'Please return ONLY valid JSON matching the schema. No markdown, no code fences, no explanation.',
        ].join('\n');

        const retry = await this.complete(systemPrompt, retryPrompt);
        parsed = this.extractJson(retry.text);

        await this.logAudit(actorId, 'LLM_RETRY', profileType, {
          reason: String(parseError),
          retrySucceeded: true,
        });
      }

      await this.logAudit(actorId, 'LLM_GENERATION', profileType, {
        model: this.config.model,
        provider: 'openai',
        promptTokens: usage.promptTokens,
        completionTokens: usage.completionTokens,
        totalTokens: usage.totalTokens,
        promptLength: systemPrompt.length + userPrompt.length,
        responseLength: text.length,
      });

      return { content: parsed, raw: text, usage };
    } catch (error: any) {
      this.logger.error(`LLM generation failed for ${profileType}: ${error.message}`);

      await this.logAudit(actorId, 'LLM_ERROR', profileType, {
        model: this.config.model,
        provider: 'openai',
        error: error.message,
      });

      throw error;
    }
  }

  // ── Private ───────────────────────────────────────────

  private async complete(
    systemPrompt: string,
    userPrompt: string,
  ): Promise<{ text: string; usage: TokenUsage }> {
    const { maxRetries, model, temperature, maxTokens } = this.config;

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        const response = await this.client.chat.completions.create({
          model,
          temperature,
          max_tokens: maxTokens,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
        });

        const text = response.choices[0]?.message?.content;
        if (!text) {
          throw new Error('Empty response from OpenAI');
        }

        const usage: TokenUsage = {
          promptTokens: response.usage?.prompt_tokens ?? 0,
          completionTokens: response.usage?.completion_tokens ?? 0,
          totalTokens: response.usage?.total_tokens ?? 0,
        };

        return { text, usage };
      } catch (err: any) {
        if (this.isClientError(err) || attempt === maxRetries) {
          throw err;
        }

        const delayMs = attempt * 2000;
        this.logger.warn(
          `LLM attempt ${attempt}/${maxRetries} failed (${err.message}), retrying in ${delayMs}ms...`,
        );
        await this.delay(delayMs);
      }
    }

    throw new Error('LLM generation failed after retries');
  }

  private extractJson(text: string): any {
    try {
      return JSON.parse(text);
    } catch {
      // OpenAI's json_object mode should prevent this, but handle fenced output just in case
      const fenceMatch = text.match(/```(?:json)?\s*\n?([\s\S]*?)\n?```/);
      if (fenceMatch) {
        return JSON.parse(fenceMatch[1].trim());
      }
      throw new Error(
        `Could not parse JSON from LLM response: ${text.substring(0, 200)}...`,
      );
    }
  }

  private isClientError(err: any): boolean {
    const status = err.status ?? err.statusCode;
    return status >= 400 && status < 500;
  }

  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  private async logAudit(
    actorId: string | undefined,
    action: string,
    profileType: string,
    payload: any,
  ): Promise<void> {
    try {
      await this.prisma.auditLog.create({
        data: {
          actorId: actorId || null,
          action,
          resourceType: 'Adaptation',
          resourceId: profileType,
          payload,
        },
      });
    } catch (err) {
      this.logger.warn(`Failed to write audit log: ${err}`);
    }
  }
}
