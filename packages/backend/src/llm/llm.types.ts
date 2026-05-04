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

/**
 * A single input fed to the LLM. Either a binary file (PDF/DOCX/etc),
 * an image, or a pasted text snippet.
 */
export type LlmInputItem =
  | { kind: 'file'; filename: string; mimeType: string; buffer: Buffer; label?: string }
  | { kind: 'image'; filename: string; mimeType: string; buffer: Buffer; label?: string }
  | { kind: 'text'; title: string | null; content: string; label?: string };

export interface StudentDocInput {
  id: string;
  filename: string;
  mimeType: string;
  category: string;
  buffer: Buffer;
}

export interface TokenUsage {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
}

export interface LlmConfig {
  apiKey: string;
  model: string;
  maxTokens: number;
  timeoutMs: number;
  maxRetries: number;
}
