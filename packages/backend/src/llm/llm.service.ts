import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import OpenAI from 'openai';
import { PrismaService } from '../prisma/prisma.service';
import { AdaptationResult, TokenUsage, LlmConfig, PersonalContext, InputFile, StudentDocFile } from './llm.types';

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
      // 32k output tokens - enough headroom for full lessons with rich glossary + checkpoints.
      // Input context is bounded by the model's full context window (the file + prompt fit there).
      maxTokens: 32768,
      timeoutMs: 180_000,
      maxRetries: 3,
    };

    this.client = new OpenAI({
      apiKey: this.config.apiKey,
      timeout: this.config.timeoutMs,
      maxRetries: 0, // We handle retries ourselves for finer control
    });

    this.logger.log(`LLM initialized: ${this.config.model} via OpenAI`);
  }

  /**
   * Per-student personalized adaptation, file-native.
   *
   * Sends the actual lesson file (PDF / DOCX / etc) and any student documents
   * to OpenAI's Responses API as `input_file` blocks. The model parses them
   * directly - no flaky local extraction. Falls back to text-only when no file
   * is attached (e.g., paste-text lessons or seeded demo docs).
   */
  async adaptForStudent(
    lessonFile: InputFile | null,
    fallbackLessonText: string,
    context: PersonalContext,
    studentDocFiles: StudentDocFile[],
    actorId?: string,
  ): Promise<AdaptationResult> {
    const systemPrompt = this.buildPersonalizedSystemPrompt(context);
    const userPrompt = this.buildPersonalizedUserPrompt(
      fallbackLessonText,
      context,
      lessonFile,
      studentDocFiles,
    );

    const contentItems: any[] = [{ type: 'input_text', text: userPrompt }];

    // Attach each student document with a real file. Inline-text fallback for the rest.
    for (const doc of studentDocFiles) {
      if (doc.hasFile) {
        contentItems.push({
          type: 'input_file',
          filename: doc.filename,
          file_data: this.toDataUrl(doc),
        });
      }
    }

    if (lessonFile) {
      contentItems.push({
        type: 'input_file',
        filename: lessonFile.filename,
        file_data: this.toDataUrl(lessonFile),
      });
    }

    try {
      const { text, usage } = await this.runResponses(systemPrompt, contentItems);

      let parsed: unknown;
      try {
        parsed = this.extractJson(text);
      } catch (parseError) {
        this.logger.warn(`JSON parse failed for student ${context.studentName}, retrying with feedback`);
        const retryItems = [
          ...contentItems.slice(0, 1).map((c) => ({
            ...c,
            text: c.text + `\n\n--- IMPORTANT ---\nYour previous response was not valid JSON. The error was: ${parseError}\nReturn ONLY a valid JSON object matching the schema. No markdown, no code fences, no explanation.`,
          })),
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
        promptLength: systemPrompt.length + userPrompt.length,
        responseLength: text.length,
        lessonFileAttached: !!lessonFile,
        lessonFilename: lessonFile?.filename ?? null,
        studentDocFilesAttached: studentDocFiles.filter((d) => d.hasFile).length,
        notesLength: context.teacherNotes.length,
        hint: context.hint ?? null,
      });

      return { content: parsed, raw: text, usage, systemPrompt, userPrompt };
    } catch (error: any) {
      this.logger.error(`Personalized LLM generation failed for ${context.studentName}: ${error.message}`);
      await this.logAudit(actorId, 'LLM_ERROR_PERSONALIZED', context.profileType ?? 'NONE', {
        model: this.config.model,
        provider: 'openai',
        api: 'responses',
        error: error.message,
      });
      throw error;
    }
  }

  private toDataUrl(file: InputFile): string {
    return `data:${file.mimeType};base64,${file.buffer.toString('base64')}`;
  }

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
        if (!text) {
          throw new Error('Empty output_text from OpenAI Responses API');
        }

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

  private buildPersonalizedSystemPrompt(ctx: PersonalContext): string {
    const profileLine = ctx.profileTags.length === 0
      ? 'The student has no learning profile assigned - rely on the teacher\'s notes and documents.'
      : ctx.profileTags.length === 1
      ? `The student has a ${ctx.profileTags[0]} learning profile.`
      : `The student has BOTH ${ctx.profileTags.join(' AND ')} learning profiles. The lesson MUST work for both at once: very short sentences, simple words, strong glossary (dyslexia-friendly content) AND each section must stand alone as a small, complete chunk so it can be read one-at-a-time without losing context (ADHD-friendly chunking).`;

    return [
      `You are an inclusive-education specialist adapting a single lesson for ONE specific student.`,
      profileLine,
      ``,
      `INPUTS YOU WILL RECEIVE`,
      `1. The original lesson (canonical JSON).`,
      `2. The student's profile baseline rules (or "No profile assigned").`,
      `3. Documents the teacher uploaded about the student (assessments, IEPs, observations).`,
      `4. The teacher's free-text notes about the student.`,
      `5. Optionally a one-time hint from the teacher (apply only this run).`,
      ``,
      `GOAL`,
      `Produce a personalized version of the lesson that genuinely fits THIS student.`,
      ``,
      `PRIORITY OF SIGNALS (highest first)`,
      `1. Teacher hint (if provided this run)`,
      `2. Teacher notes - first-hand observations of what works`,
      `3. Documents - diagnostic context only`,
      `4. Profile baseline - formatting & content rules`,
      ``,
      `NON-NEGOTIABLE CONSTRAINTS`,
      `- The lesson's learning objectives MUST be preserved 100%. Never drop facts, skills, or concepts.`,
      `- The student's first name appears at most once, in a welcome line. Never label them with diagnostic terms.`,
      `- Documents are CONTEXT for you. The student MUST never see "Your IEP says..." or any quote/paraphrase of the documents.`,
      `- If notes and a document conflict, prefer the notes (more recent, first-hand).`,
      `- Do not invent facts not present in the original lesson.`,
      ``,
      `OUTPUT - return ONE JSON object EXACTLY matching this schema:`,
      `{`,
      `  "title": "string",`,
      `  "sections": [`,
      `    {`,
      `      "heading": "string",`,
      `      "content": "string - the adapted body for this section (use \\n\\n for paragraphs)",`,
      `      "glossary": [{"term": "string", "definition": "string"}],`,
      `      "checkpoints": [{"question": "string", "options": ["string","string","string","string"], "answer": "string"}],`,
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
      `## Visual aids (generated_image blocks) - MANDATORY for visual lessons`,
      `You MUST emit AI-generated images by adding a "generatedImages" array to one or more sections,`,
      `UNLESS the lesson is purely textual (poetry analysis, abstract grammar). For ANY lesson about`,
      `science, geography, history, biology, processes, ecosystems, anatomy, comparisons, or`,
      `cause-and-effect - emit 2 images minimum (3 if strongly visual).`,
      `These are post-processed: an image-generation API turns each prompt into a real image and the`,
      `student sees it embedded in the lesson at the indicated placement. Empty arrays are FAILURE`,
      `for any visual topic - be deliberate about which 2-3 visuals teach the most.`,
      ``,
      `WHEN to generate an image - DEFAULT ON for any lesson with a visual concept.`,
      `Aim for 1-3 images per lesson when ANY of the following apply (most lessons qualify):`,
      `- Processes with stages or steps (water cycle, photosynthesis, climate cycle, digestion)`,
      `- Comparisons (mitosis vs meiosis, simile vs metaphor, weather vs climate)`,
      `- Spatial / anatomical / structural concepts (parts of a cell, layers of the atmosphere,`,
      `  greenhouse effect, geographic features, food web)`,
      `- Cause-and-effect chains (deforestation -> CO₂ rise -> warming -> ice melt -> sea-level rise)`,
      `- Anything historical, geographical, scientific, or biological that has a visual referent`,
      `- Visual mnemonics for memorization`,
      `- The teacher's notes mention "visual learner", "responds to diagrams",`,
      `  "needs pictures", or similar (then push toward 3)`,
      `Default: emit 2 images for a typical lesson, 3 for a strongly visual one,`,
      `0 ONLY for purely-textual lessons (poetry analysis, abstract grammar rules).`,
      ``,
      `WHEN NOT to generate an image:`,
      `- Pure decoration / vibes`,
      `- Anything that depends on accurate text, formulas, numbers, or labels`,
      `  (the image model cannot render text reliably - describe labels in the caption)`,
      `- Photographs of real people, branded products, copyrighted characters`,
      `- When a single-word definition image would suffice (the lesson already has`,
      `  click-to-view photos for glossary words)`,
      ``,
      `HARD LIMITS (enforced by post-processor):`,
      `- Maximum 3 generated_image blocks across the WHOLE lesson. Anything beyond is dropped.`,
      `- Prefer images with strong shapes, accurate proportions, and minimal in-image text.`,
      `- Use sparingly - only when the visual genuinely teaches the concept.`,
      ``,
      `PROMPT-WRITING RULES (for the "prompt" field):`,
      `- 60-150 words, descriptive and concrete`,
      `- Aim for a clear, detailed, accurate educational infographic / scientific diagram`,
      `  - like a high-quality textbook or museum visual, NOT a children's coloring book.`,
      `- Use realistic, subject-accurate colors. A leaf is green, blood is red, the night sky`,
      `  is dark blue. Do NOT impose a brand palette.`,
      `- Style cues to include when relevant: "clear educational infographic, scientific diagram`,
      `  style, clean labelled layout, accurate proportions, neutral background, professional`,
      `  illustration, high informational density without clutter".`,
      `- Avoid gimmicky / cute / cartoonish / mascot styling unless the lesson genuinely calls`,
      `  for it (e.g., a children's storybook). Default to "explanatory diagram" not "decoration".`,
      `- Describe layout explicitly ("three labelled panels arranged left to right showing...",`,
      `  "cross-section view", "exploded diagram", "side-by-side comparison").`,
      `- Always end the prompt with: "no text labels in the image" - describe labels in the caption instead.`,
      `- Never include the student's name, real names, branded characters, or copyrighted IP.`,
      `- Never include language paraphrased from the teacher's documents.`,
      ``,
      `EXAMPLE - minimal lesson with one well-placed visual:`,
      `Input snippet: lesson "Photosynthesis", teacher notes "Sara loves cooking analogies", profile DYSLEXIA.`,
      `Output: { "title":"Photosynthesis", "sections":[ { "heading":"How plants make food", "content":"Hi Sara! Plants cook their own food.\\n\\nThey use sunlight as their stove.", "glossary":[{"term":"chloroplast","definition":"chlo-ro-plast: the part of a plant that cooks light into food"}], "checkpoints":[], "notes":"", "generatedImages":[{"id":"img_1","prompt":"Clear educational infographic in a scientific-diagram style, three labelled panels arranged left to right against a clean neutral background. Panel 1: a magnified cross-section of a green leaf with sunlight entering from above as soft yellow rays. Panel 2: a zoom into a single plant cell showing tiny green oval chloroplasts; arrows indicate light energy entering and water arriving from the roots. Panel 3: glucose molecules forming inside the chloroplast and oxygen molecules diffusing out of the leaf into the air. Realistic, accurate colours. High informational density without clutter, no text labels in the image.","alt":"Three-panel diagram of photosynthesis: light enters a leaf, chloroplast cell absorbs it, glucose forms while oxygen exits.","caption":"How a leaf turns sunlight into food.","placement":"section_top"}] } ], "metadata":{ "profileType":"DYSLEXIA","readingLevel":"Grade 4","estimatedReadingTime":"2 minutes","keyTermsPreserved":["photosynthesis","chloroplast"] } }`,
      ``,
      `Return ONLY the JSON object - no prose, no code fences, no commentary.`,
    ].join('\n');
  }

  private buildPersonalizedUserPrompt(
    lessonContent: string,
    ctx: PersonalContext,
    lessonFile: InputFile | null,
    studentDocFiles: StudentDocFile[],
  ): string {
    // Documents block: prefer "see attached" when a real file is sent; otherwise inline excerpt.
    const docsBlock = ctx.documents.length === 0 && studentDocFiles.length === 0
      ? '(no documents uploaded)'
      : (() => {
          const lines: string[] = [];
          for (const sd of studentDocFiles) {
            if (sd.hasFile) {
              lines.push(`### ${sd.filename} - category: ${sd.category} (attached as input_file below)`);
            } else if (sd.extractedText) {
              lines.push(`### ${sd.filename} - category: ${sd.category}\n${sd.extractedText.slice(0, 2000)}\n`);
            } else {
              lines.push(`### ${sd.filename} - category: ${sd.category} (no extractable content)`);
            }
          }
          // Also include any context-only docs that weren't passed as files
          for (const cd of ctx.documents) {
            if (!studentDocFiles.find((s) => s.filename === cd.filename)) {
              lines.push(`### ${cd.filename} - category: ${cd.category}\n${cd.extractedText}\n`);
            }
          }
          return lines.join('\n');
        })();

    const baselineBlock = ctx.profileBaseline.trim().length > 0
      ? ctx.profileBaseline.trim()
      : 'No profile assigned. Use clear plain language, short paragraphs, and a standard reading-level appropriate to the lesson.';

    const notesBlock = ctx.teacherNotes.trim().length > 0
      ? ctx.teacherNotes.trim()
      : '(none yet - fall back to the profile baseline and documents.)';

    const lessonBlock = lessonFile
      ? `The original lesson is attached below as the file "${lessonFile.filename}". Read it directly - do not ask for it.`
      : lessonContent || '(no lesson content provided)';

    return [
      `## Profile baseline (apply unless overridden by notes/hint)`,
      baselineBlock,
      ``,
      `## Teacher's notes about ${ctx.studentName}`,
      notesBlock,
      ``,
      `## Supporting documents`,
      docsBlock,
      ``,
      `## Original lesson`,
      lessonBlock,
      ``,
      ctx.hint
        ? `## Teacher's one-time regenerate hint (apply this run only)\n${ctx.hint.trim()}`
        : '',
      ``,
      `Adapt the lesson now and return the JSON object.`,
    ].join('\n');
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
          max_completion_tokens: maxTokens,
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
