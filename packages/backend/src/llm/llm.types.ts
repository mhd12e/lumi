export interface AdaptationResult {
  content: any;
  raw: string;
  usage: TokenUsage;
  systemPrompt?: string;
  userPrompt?: string;
}

export interface PersonalContextDoc {
  id: string;
  filename: string;
  category: string;
  extractedText: string;
}

export type ProfileTag = 'DYSLEXIA' | 'ADHD';

export interface PersonalContext {
  /**
   * Primary tag for legacy single-tag fields and the Adaptation.profileType
   * column. When the student has BOTH ADHD and DYSLEXIA, ADHD wins (because
   * it drives the heavier render-side change - chunking - while the dyslexia
   * accommodation collapses to a font swap).
   */
  profileType: ProfileTag | null;
  /** All tags assigned to the student (0-2). Source of truth for render behavior. */
  profileTags: ProfileTag[];
  profileBaseline: string;
  documents: PersonalContextDoc[];
  teacherNotes: string;
  studentName: string;
  hint?: string;
}

export interface InputFile {
  buffer: Buffer;
  mimeType: string;
  filename: string;
}

export interface StudentDocFile extends InputFile {
  category: string;
  /** Whether the file is actually present in storage (false for seeded fakes). */
  hasFile: boolean;
  /** Best-effort extracted text - used as a fallback when no file is attached. */
  extractedText?: string;
}

export interface TokenUsage {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
}

export interface LlmConfig {
  apiKey: string;
  model: string;
  temperature: number;
  maxTokens: number;
  timeoutMs: number;
  maxRetries: number;
}
