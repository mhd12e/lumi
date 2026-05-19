import { useMemo } from 'react';
import { WordClickPopover } from './WordClickPopover';
import { SpeakerLine } from './SpeakerLine';

interface AlignmentWord {
  word: string;
  start: number;
  end: number;
}

interface GlossaryEntry {
  term: string;
  definition: string;
}

interface Props {
  /** Full content string for the section (paragraphs joined by \n\n). */
  text: string;
  glossary?: GlossaryEntry[];
  profileType: string;
  accentColor: string;
  showGlossaryUnderlines: boolean;
  /** Section-local word index of the FIRST content word. The section's
   *  words[] array is indexed by section-local index; we offset into it
   *  to find a sentence's start time. */
  contentStartLocal: number;
  /** Per-section word-level alignment. words[i] = {start,end,word}. */
  words: AlignmentWord[];
  /** Index of the currently-narrated word, relative to the start of the
   *  content range (not the section). -1 if no highlight. */
  contentRelativeHighlight: number;
  /** Called when the student clicks a sentence's speaker icon. The time
   *  is in seconds, relative to the section's audio file. */
  onSeek: (time: number) => void;
}

/**
 * One "row" of the content is one sentence. Each row has a grid: a 1.5rem
 * gutter on the left where the speaker icon appears on hover, and the
 * sentence text on the right (rendered through WordClickPopover so glossary
 * popovers + word-level highlight still work). Sentence boundaries are
 * detected with a regex that respects `.`, `!`, `?` + trailing whitespace.
 * Paragraphs (separated by blank lines in the source) get visible spacing.
 */
export function SentenceContent({
  text,
  glossary,
  profileType,
  accentColor,
  showGlossaryUnderlines,
  contentStartLocal,
  words,
  contentRelativeHighlight,
  onSeek,
}: Props) {
  const rows = useMemo(() => splitIntoSentences(text), [text]);

  return (
    <div className="space-y-1">
      {rows.map((row, rowIdx) => {
        if (row.kind === 'paragraph-gap') {
          // Half-blank line so paragraph breaks read like paragraphs, not
          // a wall of sentences. mt is on the next row, so this just gives
          // the spacer a bit of height.
          return <div key={`gap-${rowIdx}`} className="h-2" aria-hidden="true" />;
        }

        const sentenceLocalIdx = contentStartLocal + row.firstWord;
        const w = words[sentenceLocalIdx];
        const startTime = typeof w?.start === 'number' ? w.start : null;
        const inSentence =
          contentRelativeHighlight >= row.firstWord &&
          contentRelativeHighlight < row.firstWord + row.wordCount;
        const sentenceHighlight = inSentence ? contentRelativeHighlight - row.firstWord : -1;

        return (
          <SpeakerLine
            key={rowIdx}
            onSeek={startTime !== null ? () => onSeek(startTime) : null}
          >
            <WordClickPopover
              text={row.text}
              glossary={glossary}
              profileType={profileType}
              accentColor={accentColor}
              highlightWordIndex={sentenceHighlight}
              showGlossaryUnderlines={showGlossaryUnderlines}
            />
          </SpeakerLine>
        );
      })}
    </div>
  );
}

type Row =
  | { kind: 'sentence'; text: string; firstWord: number; wordCount: number }
  | { kind: 'paragraph-gap' };

/**
 * Split content into a sequence of sentences with their first-word index
 * (cumulative word count from the start of content). Paragraph breaks
 * (\n\n) become 'paragraph-gap' markers between sentences so the renderer
 * can put visible space there.
 *
 * Word-counting MUST mirror the tokenizer used elsewhere in the codebase
 * (split on /\s+/) so the indices line up with the ElevenLabs alignment.
 */
function splitIntoSentences(text: string): Row[] {
  const rows: Row[] = [];
  let cursor = 0;
  const paragraphs = text.split(/\n{2,}/);

  for (let p = 0; p < paragraphs.length; p++) {
    if (p > 0) rows.push({ kind: 'paragraph-gap' });
    const paragraph = paragraphs[p].replace(/\s+/g, ' ').trim();
    if (!paragraph) continue;

    // Split into sentences, keeping the trailing punctuation attached to
    // its sentence. Lookbehind on [.!?] then split on the following spaces.
    const sentences = paragraph.split(/(?<=[.!?])\s+/);
    for (const s of sentences) {
      const trimmed = s.trim();
      if (!trimmed) continue;
      const wordCount = trimmed.split(/\s+/).filter((w) => w.length > 0).length;
      rows.push({ kind: 'sentence', text: trimmed, firstWord: cursor, wordCount });
      cursor += wordCount;
    }
  }

  return rows;
}
