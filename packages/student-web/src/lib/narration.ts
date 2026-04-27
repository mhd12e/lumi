/**
 * Build narration text for TTS, plus a structure that maps each chunk
 * (heading, content, glossary entries, checkpoint questions/options) to its
 * word-index range. Backend feeds the text to ElevenLabs; frontend uses the
 * structure to drive word-by-word highlighting on UI elements outside the
 * main paragraph (glossary card, checkpoint card).
 *
 * Both sides MUST use this exact function so word indices align.
 */

export interface WordRange {
  start: number;
  count: number;
}

export interface NarrationCheckpoint {
  prompt: WordRange;
  question: WordRange;
  optionsIntro: WordRange;
  options: WordRange[];
}

export interface NarrationSection {
  heading?: WordRange;
  content?: WordRange;
  glossaryIntro?: WordRange;
  glossary: { term: WordRange; def: WordRange }[];
  checkpointsIntro?: WordRange;
  checkpoints: NarrationCheckpoint[];
}

export interface NarrationStructure {
  text: string;
  sections: NarrationSection[];
}

interface AdaptedContentLike {
  sections?: Array<{
    heading?: string;
    content?: string;
    glossary?: Array<{ term: string; definition: string }>;
    checkpoints?: Array<{
      question: string;
      options?: string[];
      answer?: string;
    }>;
  }>;
}

const countWords = (s: string | undefined): number => {
  if (!s) return 0;
  const trimmed = s.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).filter((w) => w.length > 0).length;
};

export function buildNarration(content: AdaptedContentLike | null | undefined): NarrationStructure {
  if (!content?.sections) return { text: '', sections: [] };

  const parts: string[] = [];
  const sections: NarrationSection[] = [];
  let wordIdx = 0;

  const push = (s: string): WordRange => {
    const count = countWords(s);
    const range: WordRange = { start: wordIdx, count };
    if (count > 0) parts.push(s);
    wordIdx += count;
    return range;
  };

  for (const section of content.sections) {
    const sec: NarrationSection = { glossary: [], checkpoints: [] };

    if (section.heading) {
      sec.heading = push(section.heading + '.');
    }
    if (section.content) {
      sec.content = push(section.content);
    }

    if (section.glossary && section.glossary.length > 0) {
      sec.glossaryIntro = push('Key terms.');
      for (const g of section.glossary) {
        const term = push(g.term + '.');
        const def = push(g.definition + '.');
        sec.glossary.push({ term, def });
      }
    }

    if (section.checkpoints && section.checkpoints.length > 0) {
      sec.checkpointsIntro = push('Quick check.');
      for (const cp of section.checkpoints) {
        const prompt = push('Choose the correct answer.');
        const question = push(cp.question);
        const optionsIntro = push('Your options are:');
        const options = (cp.options || []).map((opt) => push(opt + '.'));
        sec.checkpoints.push({ prompt, question, optionsIntro, options });
      }
    }

    sections.push(sec);
  }

  return { text: parts.join('\n\n'), sections };
}

/** Quick helper for callers that only need the flat text. */
export function flattenForTts(content: AdaptedContentLike | null | undefined): string {
  return buildNarration(content).text;
}
