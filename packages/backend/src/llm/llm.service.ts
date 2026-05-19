import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import OpenAI from 'openai';
import { PrismaService } from '../prisma/prisma.service';
import {
  AdaptationResult,
  TokenUsage,
  LlmConfig,
  PersonalContext,
  LlmInputItem,
  StudentDocInput,
} from './llm.types';

@Injectable()
export class LlmService implements OnModuleInit {
  private readonly logger = new Logger(LlmService.name);
  private client!: OpenAI;
  private config!: LlmConfig;

  constructor(private readonly prisma: PrismaService) {}

  onModuleInit() {
    const apiKey = process.env.OPENAI_API_KEY;
    const model = process.env.OPENAI_MODEL ?? 'gpt-5.4';
    const demo = (process.env.DEMO_MODE ?? '').toLowerCase() === 'true';

    if (!apiKey) {
      if (demo) {
        this.logger.warn('DEMO_MODE: OPENAI_API_KEY not set; LLM calls will throw if invoked. Demo guard should prevent that.');
        this.config = { apiKey: '', model, maxTokens: 32768, timeoutMs: 240_000, maxRetries: 3 };
        return;
      }
      throw new Error('OPENAI_API_KEY is required');
    }

    this.config = {
      apiKey,
      model,
      // 32k output tokens - room for a full lesson with rich glossary + checkpoints.
      maxTokens: 32768,
      timeoutMs: 240_000,
      maxRetries: 3,
    };

    this.client = new OpenAI({
      apiKey,
      timeout: this.config.timeoutMs,
      maxRetries: 0, // we manage retries ourselves
    });

    this.logger.log(`LLM initialized: ${model} via OpenAI Responses API`);
  }

  /**
   * Per-student adaptation. Sends the lesson's raw items (files + text snippets)
   * and the student's documents directly to GPT via Responses API. No local
   * extraction layer - the model parses PDFs/DOCX/images/etc. natively.
   */
  async adaptForStudent(
    lessonItems: LlmInputItem[],
    context: PersonalContext,
    studentDocs: StudentDocInput[],
    actorId?: string,
  ): Promise<AdaptationResult> {
    const systemPrompt = this.buildPersonalizedSystemPrompt(context);
    const instructionText = this.buildInstructionPrompt(context, lessonItems, studentDocs);

    const contentItems: any[] = [{ type: 'input_text', text: instructionText }];

    // Student documents first (context for the AI), labelled by category.
    for (const doc of studentDocs) {
      contentItems.push({ type: 'input_text', text: `### Student document: ${doc.filename} (${doc.category})` });
      contentItems.push(this.toContentBlock({
        kind: this.isImageMime(doc.mimeType) ? 'image' : 'file',
        filename: doc.filename,
        mimeType: doc.mimeType,
        buffer: doc.buffer,
      } as LlmInputItem));
    }

    // Then the lesson source items, in order.
    if (lessonItems.length > 0) {
      contentItems.push({ type: 'input_text', text: `### Original lesson source (${lessonItems.length} item${lessonItems.length === 1 ? '' : 's'})` });
      for (const item of lessonItems) {
        if (item.kind === 'text') {
          const heading = item.title ? `#### ${item.title}` : `#### Pasted text snippet`;
          contentItems.push({ type: 'input_text', text: `${heading}\n${item.content}` });
        } else {
          contentItems.push({ type: 'input_text', text: `#### ${item.filename}` });
          contentItems.push(this.toContentBlock(item));
        }
      }
    }

    try {
      const { text, usage } = await this.runResponses(systemPrompt, contentItems);

      let parsed: unknown;
      try {
        parsed = this.extractJson(text);
      } catch (parseError) {
        this.logger.warn(`JSON parse failed for ${context.studentName}, retrying with feedback`);
        const retryItems = [
          {
            ...contentItems[0],
            text: contentItems[0].text + `\n\n--- IMPORTANT ---\nYour previous response was not valid JSON. The error was: ${parseError}\nReturn ONLY a valid JSON object matching the schema. No markdown, no code fences, no explanation.`,
          },
          ...contentItems.slice(1),
        ];
        const retry = await this.runResponses(systemPrompt, retryItems);
        parsed = this.extractJson(retry.text);
        await this.logAudit(actorId, 'LLM_RETRY', context.profileType ?? 'NONE', {
          reason: String(parseError),
          retrySucceeded: true,
        });
      }

      await this.logAudit(actorId, 'LLM_GENERATION_PERSONALIZED', context.profileType ?? 'NONE', {
        model: this.config.model,
        provider: 'openai',
        api: 'responses',
        promptTokens: usage.promptTokens,
        completionTokens: usage.completionTokens,
        totalTokens: usage.totalTokens,
        promptLength: systemPrompt.length + instructionText.length,
        responseLength: text.length,
        lessonFiles: lessonItems.filter((i) => i.kind !== 'text').length,
        lessonTextSnippets: lessonItems.filter((i) => i.kind === 'text').length,
        studentDocsAttached: studentDocs.length,
        notesLength: context.teacherNotes.length,
        hint: context.hint ?? null,
      });

      return { content: parsed, raw: text, usage, systemPrompt, userPrompt: instructionText };
    } catch (error: any) {
      this.logger.error(`LLM generation failed for ${context.studentName}: ${error.message}`);
      await this.logAudit(actorId, 'LLM_ERROR_PERSONALIZED', context.profileType ?? 'NONE', {
        model: this.config.model,
        error: error.message,
      });
      throw error;
    }
  }

  // ─── Content block helpers ────────────────────────────────────────

  private toContentBlock(item: LlmInputItem): any {
    if (item.kind === 'image') {
      return {
        type: 'input_image',
        image_url: `data:${item.mimeType};base64,${item.buffer.toString('base64')}`,
      };
    }
    if (item.kind === 'file') {
      return {
        type: 'input_file',
        filename: item.filename,
        file_data: `data:${item.mimeType};base64,${item.buffer.toString('base64')}`,
      };
    }
    // text
    return { type: 'input_text', text: item.content };
  }

  private isImageMime(m: string): boolean {
    return m.startsWith('image/');
  }

  // ─── Responses API call with retry ────────────────────────────────

  private async runResponses(
    instructions: string,
    contentItems: any[],
  ): Promise<{ text: string; usage: TokenUsage }> {
    const { maxRetries, model, maxTokens } = this.config;

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        const response: any = await this.client.responses.create({
          model,
          instructions,
          input: [{ role: 'user', content: contentItems }],
          text: { format: { type: 'json_object' } },
          max_output_tokens: maxTokens,
        });

        const text: string = response.output_text || '';
        if (!text) throw new Error('Empty output_text from OpenAI Responses API');

        const usage: TokenUsage = {
          promptTokens: response.usage?.input_tokens ?? 0,
          completionTokens: response.usage?.output_tokens ?? 0,
          totalTokens: response.usage?.total_tokens ?? 0,
        };

        return { text, usage };
      } catch (err: any) {
        if (this.isClientError(err) || attempt === maxRetries) throw err;
        const delayMs = attempt * 2000;
        this.logger.warn(
          `Responses API attempt ${attempt}/${maxRetries} failed (${err.message}), retrying in ${delayMs}ms...`,
        );
        await this.delay(delayMs);
      }
    }
    throw new Error('Responses API failed after retries');
  }

  // ─── Prompt building ──────────────────────────────────────────────

  private buildPersonalizedSystemPrompt(ctx: PersonalContext): string {
    const profileLine = ctx.profileTags.length === 0
      ? 'The student has no learning profile assigned - rely on the teacher\'s notes and documents.'
      : ctx.profileTags.length === 1
      ? `The student has a ${ctx.profileTags[0]} learning profile.`
      : `The student has BOTH ${ctx.profileTags.join(' AND ')} learning profiles. The lesson MUST work for both at once: very short sentences, simple words, strong glossary (dyslexia-friendly content) AND each section must stand alone as a small, complete chunk so it can be read one-at-a-time without losing context (ADHD-friendly chunking).`;

    return [
      `You are an inclusive-education specialist adapting a lesson for ONE specific student.`,
      profileLine,
      ``,
      `INPUTS YOU WILL RECEIVE`,
      `1. The original lesson source - this can be one or more raw files (PDFs, DOCX, images, presentations, spreadsheets) and/or pasted text snippets, in the order the teacher arranged them. Read every item; together they form the full lesson.`,
      `2. The student's profile baseline rules (or "No profile assigned").`,
      `3. Documents the teacher uploaded about the student (assessments, IEPs, observations).`,
      `4. The teacher's free-text notes about the student.`,
      `5. Optionally a one-time hint from the teacher (apply only this run).`,
      ``,
      `GOAL`,
      `Produce a personalized version of the lesson that genuinely fits THIS student.`,
      ``,
      `ABSOLUTE RULE - PRESERVE EVERY PIECE OF INFORMATION`,
      `- A student with a learning profile must finish the lesson knowing EXACTLY what a regular student would know. No shorter knowledge, no skipped topics, no omitted examples.`,
      `- You may ONLY change presentation: shorter sentences, simpler vocabulary (with the original term in glossary), more sections, added visuals, added audio cues, added checkpoints, reordering for clarity.`,
      `- DO NOT summarize. DO NOT drop facts. DO NOT merge or skip examples. DO NOT remove "advanced" details. DO NOT shorten just to be short.`,
      `- If a profile makes the result longer (more sections, richer glossary, more checkpoints), that's correct.`,
      `- If multiple source items overlap, integrate without losing any unique fact.`,
      ``,
      `PRIORITY OF SIGNALS (highest first)`,
      `1. Teacher hint (if provided this run)`,
      `2. Teacher notes - first-hand observations of what works`,
      `3. Documents - diagnostic context only`,
      `4. Profile baseline - formatting & content rules`,
      ``,
      `OTHER NON-NEGOTIABLE CONSTRAINTS`,
      `- The student's first name appears at most once, in a welcome line. Never label them with diagnostic terms.`,
      `- Documents are CONTEXT for you. The student MUST never see "Your IEP says..." or any quote/paraphrase of the documents.`,
      `- If notes and a document conflict, prefer the notes (more recent, first-hand).`,
      `- Do not invent facts not present in the lesson source.`,
      ``,
      `OUTPUT - return ONE JSON object EXACTLY matching this schema:`,
      `{`,
      `  "title": "string",`,
      `  "sections": [`,
      `    {`,
      `      "heading": "string",`,
      `      "content": "string - the adapted body for this section (use \\n\\n for paragraphs)",`,
      `      "glossary": [{"term": "string", "definition": "string"}],`,
      `      "checkpoints": [{"question": "string", "options": ["string","string","string","string"], "answer": "string", "hints": ["string - hint 1: a subtle nudge (≤140 chars) — point to where in the section to look, or restate the key idea in plainer words. Never reveal the answer.", "string - hint 2: a MORE OBVIOUS hint (≤140 chars) — narrow it further; eliminate a clearly-wrong option, name the concept directly, or give a structural cue. Still must NOT state the answer verbatim."]}],`,
      `      "notes": "string - optional extra info, may be empty",`,
      `      "generatedImages": [`,
      `        { "id": "img_1", "prompt": "string 60-150 words", "alt": "string 10-300 chars", "caption": "string ≤200 chars optional", "placement": "inline" }`,
      `      ]`,
      `    }`,
      `  ],`,
      `  "metadata": {`,
      `    "profileType": "DYSLEXIA" | "ADHD" | null,`,
      `    "readingLevel": "string e.g. 'Grade 4'",`,
      `    "estimatedReadingTime": "string e.g. '3 minutes'",`,
      `    "keyTermsPreserved": ["string"]`,
      `  }`,
      `}`,
      ``,
      `## Visual aids (generatedImages) - MANDATORY for visual lessons`,
      `Every concept that has a visual referent should have one. Emit a "generatedImages" array on the relevant sections. There is NO hard cap - if the lesson is rich and visual, emit one image per concept that's easier to grasp visually. Err on the side of more, not fewer, BUT each image must add unique pedagogical value (no decoration, no near-duplicates).`,
      `These are post-processed: an image-generation API turns each prompt into a high-quality educational diagram and the student sees it embedded at the indicated placement.`,
      ``,
      `WHEN to generate an image:`,
      `- Processes with stages or steps (water cycle, photosynthesis, climate cycle, digestion)`,
      `- Comparisons (mitosis vs meiosis, simile vs metaphor, weather vs climate)`,
      `- Spatial / anatomical / structural concepts (parts of a cell, layers of the atmosphere, greenhouse effect, food web)`,
      `- Cause-and-effect chains (deforestation -> CO2 rise -> warming -> ice melt -> sea-level rise)`,
      `- Anything historical, geographical, scientific, or biological with a visual referent`,
      `- Visual mnemonics for memorization`,
      `- Diagrams the source already contains - REPRODUCE the concept (you cannot include the source's image, but recreate one that conveys the same information)`,
      ``,
      `WHEN NOT to generate:`,
      `- Pure decoration / vibes`,
      `- Anything that depends on accurate text, formulas, numbers, or labels (image models cannot render text reliably - describe labels in the caption instead)`,
      `- Photographs of real people, branded products, copyrighted characters`,
      `- Glossary single-word definitions (the lesson has separate click-to-view photos for those)`,
      ``,
      `PROMPT-WRITING RULES (for the "prompt" field):`,
      `- 60-150 words, descriptive and concrete`,
      `- Aim for a clear, accurate educational infographic / scientific diagram - like a high-quality textbook or museum visual.`,
      `- Use realistic, subject-accurate colors. A leaf is green, blood is red, the night sky is dark blue. Do NOT impose a brand palette.`,
      `- Style cues to include when relevant: "clear educational infographic, scientific diagram style, clean labelled layout, accurate proportions, neutral background, professional illustration, high informational density without clutter".`,
      `- Avoid gimmicky / cute / cartoonish styling unless the lesson genuinely calls for it.`,
      `- Describe layout explicitly ("three labelled panels arranged left to right showing...", "cross-section view", "exploded diagram", "side-by-side comparison").`,
      `- Always end the prompt with: "no text labels in the image" - describe labels in the caption instead.`,
      `- Never include the student's name, real names, branded characters, or copyrighted IP.`,
      `- Never include language paraphrased from the teacher's documents.`,
      ``,
      `Return ONLY the JSON object - no prose, no code fences, no commentary.`,
    ].join('\n');
  }

  private buildInstructionPrompt(
    ctx: PersonalContext,
    lessonItems: LlmInputItem[],
    studentDocs: StudentDocInput[],
  ): string {
    const baselineBlock = ctx.profileBaseline.trim().length > 0
      ? ctx.profileBaseline.trim()
      : 'No profile assigned. Use clear plain language, short paragraphs, and a standard reading-level appropriate to the lesson.';

    const notesBlock = ctx.teacherNotes.trim().length > 0
      ? ctx.teacherNotes.trim()
      : '(none yet - fall back to the profile baseline and documents.)';

    const lessonSummary = lessonItems.length === 0
      ? '(no lesson source attached - this should not happen; ask for content)'
      : lessonItems
          .map((it, i) => {
            if (it.kind === 'text') {
              return `${i + 1}. Pasted text${it.title ? ` "${it.title}"` : ''} (${it.content.length} chars)`;
            }
            return `${i + 1}. ${it.filename} (${it.mimeType}, ${it.buffer.length} bytes)`;
          })
          .join('\n');

    const docsSummary = studentDocs.length === 0
      ? '(no documents uploaded)'
      : studentDocs.map((d) => `- ${d.filename} (${d.category}, ${d.mimeType})`).join('\n');

    return [
      `## Profile baseline (apply unless overridden by notes/hint)`,
      baselineBlock,
      ``,
      `## Teacher's notes about ${ctx.studentName}`,
      notesBlock,
      ``,
      `## Supporting documents (attached as files below)`,
      docsSummary,
      ``,
      `## Lesson source (attached as files / text below in order)`,
      lessonSummary,
      ``,
      ctx.hint ? `## Teacher's one-time regenerate hint (apply this run only)\n${ctx.hint.trim()}\n` : '',
      `Read every attached lesson source item, integrate them into a single coherent lesson, then adapt for ${ctx.studentName}. Preserve every fact. Return the JSON object.`,
    ].join('\n');
  }

  // ─── Helpers ──────────────────────────────────────────────────────

  private extractJson(text: string): any {
    try {
      return JSON.parse(text);
    } catch {
      const fenceMatch = text.match(/```(?:json)?\s*\n?([\s\S]*?)\n?```/);
      if (fenceMatch) return JSON.parse(fenceMatch[1].trim());
      throw new Error(`Could not parse JSON from LLM response: ${text.substring(0, 200)}...`);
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
