import { Injectable, Logger } from '@nestjs/common';
import { GoogleGenAI } from '@google/genai';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class LlmService {
  private readonly logger = new Logger(LlmService.name);
  private readonly client: GoogleGenAI;
  private readonly model: string;

  constructor(private readonly prisma: PrismaService) {
    const backend = process.env.GEMINI_BACKEND || 'ai_studio';
    this.model = process.env.GEMINI_LLM_MODEL || 'gemini-2.5-pro';

    if (backend === 'vertex') {
      this.client = new GoogleGenAI({
        vertexai: true,
        project: process.env.GOOGLE_CLOUD_PROJECT,
        location: process.env.GOOGLE_CLOUD_REGION || 'global',
      });
    } else {
      this.client = new GoogleGenAI({
        apiKey: process.env.GEMINI_API_KEY,
      });
    }

    this.logger.log(`LLM initialized: ${this.model} via ${backend}`);
  }

  async generateAdaptation(
    systemPrompt: string,
    lessonContent: string,
    profileType: string,
    actorId?: string,
  ): Promise<{ content: any; raw: string }> {
    const userPrompt = `Adapt the following lesson content according to your instructions. Return ONLY valid JSON.\n\nLesson Content:\n${lessonContent}`;

    try {
      const result = await this.callGemini(systemPrompt, userPrompt);

      // Try to parse the JSON response
      let parsed: any;
      try {
        parsed = this.extractJson(result);
      } catch (parseError) {
        // Retry once with error feedback
        this.logger.warn(`First attempt failed to parse for ${profileType}, retrying with feedback`);
        const retryPrompt = `${userPrompt}\n\n--- IMPORTANT ---\nYour previous response was not valid JSON. The error was: ${parseError}\nPlease return ONLY valid JSON matching the schema. No markdown, no code fences, no explanation.`;

        const retryResult = await this.callGemini(systemPrompt, retryPrompt);
        parsed = this.extractJson(retryResult);

        // Log retry to audit
        await this.logAudit(actorId, 'LLM_RETRY', profileType, {
          reason: String(parseError),
          retrySucceeded: true,
        });
      }

      // Log successful generation
      await this.logAudit(actorId, 'LLM_GENERATION', profileType, {
        model: this.model,
        backend: process.env.GEMINI_BACKEND || 'ai_studio',
        promptLength: systemPrompt.length + userPrompt.length,
        responseLength: result.length,
      });

      return { content: parsed, raw: result };
    } catch (error: any) {
      this.logger.error(`LLM generation failed for ${profileType}: ${error.message}`);

      await this.logAudit(actorId, 'LLM_ERROR', profileType, {
        model: this.model,
        error: error.message,
      });

      throw error;
    }
  }

  private async callGemini(systemPrompt: string, userPrompt: string): Promise<string> {
    const maxRetries = 3;
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        const response = await this.client.models.generateContent({
          model: this.model,
          contents: userPrompt,
          config: {
            systemInstruction: systemPrompt,
            responseMimeType: 'application/json',
            temperature: 0.3,
            maxOutputTokens: 8192,
          },
        });

        const text = response.text;
        if (!text) {
          throw new Error('Empty response from Gemini');
        }
        return text;
      } catch (err: any) {
        // Retry on any error except 4xx client errors
        const is4xx = err.message?.includes('400') || err.message?.includes('401') || err.message?.includes('403') || err.message?.includes('422');
        if (attempt < maxRetries && !is4xx) {
          this.logger.warn(`LLM attempt ${attempt} failed, retrying in ${attempt * 2}s...`);
          await new Promise((r) => setTimeout(r, attempt * 2000));
        } else {
          throw err;
        }
      }
    }
    throw new Error('LLM generation failed after retries');
  }

  private extractJson(text: string): any {
    // Try direct parse first
    try {
      return JSON.parse(text);
    } catch {
      // Try extracting from markdown code fences
      const fenceMatch = text.match(/```(?:json)?\s*\n?([\s\S]*?)\n?```/);
      if (fenceMatch) {
        return JSON.parse(fenceMatch[1].trim());
      }
      throw new Error(`Could not parse JSON from LLM response: ${text.substring(0, 200)}...`);
    }
  }

  private async logAudit(actorId: string | undefined, action: string, profileType: string, payload: any) {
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
