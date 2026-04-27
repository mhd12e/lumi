import { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { X, BookOpen } from 'lucide-react';
import { usePexelsImage } from '../lib/usePexelsImage';

interface GlossaryEntry {
  term: string;
  definition: string;
}

interface WordClickPopoverProps {
  text: string;
  glossary?: GlossaryEntry[];
  profileType: string;
  accentColor: string;
  highlightWordIndex?: number;
  showGlossaryUnderlines?: boolean;
}

/** A rendered segment — either a glossary term (possibly multi-word) or a plain word. */
interface Segment {
  text: string;
  glossaryTerm: string | null; // the full glossary term this segment matches, or null
  wordStart: number;           // index of first word in this segment (for TTS highlight)
  wordCount: number;           // how many words this segment spans
}

/**
 * Tokenize text into segments, grouping consecutive words that form a glossary term.
 * E.g. "The climate change affects us" with glossary ["climate change"] →
 *   [{text:"The", term:null}, {text:" "}, {text:"climate change", term:"climate change"}, ...]
 */
function tokenize(text: string, glossary: GlossaryEntry[] | undefined): Segment[] {
  const words = text.split(/(\s+)/);
  // Build lookup: lowercased terms sorted longest-first for greedy matching
  const terms = (glossary || [])
    .map((g) => g.term.toLowerCase())
    .sort((a, b) => b.split(/\s+/).length - a.split(/\s+/).length);

  const segments: Segment[] = [];
  let i = 0;
  let wordIdx = 0;

  while (i < words.length) {
    const token = words[i];

    // Whitespace — pass through
    if (/^\s+$/.test(token)) {
      segments.push({ text: token, glossaryTerm: null, wordStart: wordIdx, wordCount: 0 });
      i++;
      continue;
    }

    // Try to match a multi-word glossary term starting at this word
    let matched = false;
    for (const term of terms) {
      const termWords = term.split(/\s+/);
      if (termWords.length < 2) continue; // single-word terms handled below

      // Collect the next N non-whitespace tokens and check if they match
      const candidateTokens: string[] = [];
      const candidateIndices: number[] = [];
      let j = i;
      while (j < words.length && candidateTokens.length < termWords.length) {
        if (!/^\s+$/.test(words[j])) {
          candidateTokens.push(words[j]);
          candidateIndices.push(j);
        }
        j++;
      }

      if (candidateTokens.length === termWords.length) {
        const candidateLower = candidateTokens.map((w) =>
          w.replace(/[^a-zA-Z''\-]/g, '').toLowerCase(),
        );
        if (candidateLower.every((w, k) => w === termWords[k])) {
          // Match! Gather all tokens (including whitespace between) into one segment
          const lastIdx = candidateIndices[candidateIndices.length - 1];
          const fullText = words.slice(i, lastIdx + 1).join('');
          segments.push({
            text: fullText,
            glossaryTerm: term,
            wordStart: wordIdx,
            wordCount: termWords.length,
          });
          wordIdx += termWords.length;
          i = lastIdx + 1;
          matched = true;
          break;
        }
      }
    }

    if (matched) continue;

    // Single word — check if it matches a single-word glossary term
    const cleaned = token.replace(/[^a-zA-Z''\-]/g, '').toLowerCase();
    const singleMatch = terms.find((t) => t === cleaned);
    segments.push({
      text: token,
      glossaryTerm: singleMatch || null,
      wordStart: wordIdx,
      wordCount: 1,
    });
    wordIdx++;
    i++;
  }

  return segments;
}

export function WordClickPopover({ text, glossary, profileType, accentColor, highlightWordIndex = -1, showGlossaryUnderlines = true }: WordClickPopoverProps) {
  const [selectedTerm, setSelectedTerm] = useState<string | null>(null);
  const [popoverPos, setPopoverPos] = useState({ x: 0, y: 0 });
  const containerRef = useRef<HTMLDivElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const justClickedWord = useRef(false);

  const clickEnabled = profileType === 'DYSLEXIA' || profileType === 'ESL';

  const { data: pexels, isLoading: imageLoading } = usePexelsImage(selectedTerm);

  const segments = useMemo(() => tokenize(text, glossary), [text, glossary]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (justClickedWord.current) { justClickedWord.current = false; return; }
      if (popoverRef.current && popoverRef.current.contains(e.target as Node)) return;
      setSelectedTerm(null);
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleClick = useCallback((term: string, e: React.MouseEvent) => {
    if (term.length < 2) return;
    justClickedWord.current = true;
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const containerRect = containerRef.current?.getBoundingClientRect();
    setPopoverPos({
      x: rect.left - (containerRect?.left || 0) + rect.width / 2,
      y: rect.top - (containerRect?.top || 0) - 8,
    });
    setSelectedTerm(term);
  }, []);

  const glossaryMatch = selectedTerm ? glossary?.find(
    (g) => g.term.toLowerCase() === selectedTerm,
  ) : null;

  return (
    <div ref={containerRef} style={{ position: 'relative', whiteSpace: 'pre-line' }}>
      {segments.map((seg, idx) => {
        // Whitespace
        if (seg.wordCount === 0) {
          return <span key={idx}>{seg.text}</span>;
        }

        const isGlossary = showGlossaryUnderlines && !!seg.glossaryTerm;
        // Check if ANY word in this segment is the currently highlighted TTS word
        const isHighlighted =
          highlightWordIndex >= 0 &&
          highlightWordIndex >= seg.wordStart &&
          highlightWordIndex < seg.wordStart + seg.wordCount;

        // For glossary terms, clicking sends the full term; for plain words, send the single word
        const clickTerm = seg.glossaryTerm || seg.text.replace(/[^a-zA-Z''\- ]/g, '').toLowerCase();

        return (
          <span
            key={idx}
            style={{
              cursor: clickEnabled ? 'pointer' : undefined,
              backgroundColor: isHighlighted ? accentColor + '35' : undefined,
              borderBottom: isHighlighted
                ? `2px solid ${accentColor}`
                : isGlossary
                ? `2px dotted ${accentColor}`
                : '2px solid transparent',
              borderRadius: '2px',
            }}
            role={clickEnabled ? 'button' : undefined}
            tabIndex={clickEnabled ? 0 : undefined}
            onClick={clickEnabled ? (e) => handleClick(clickTerm, e) : undefined}
            onKeyDown={clickEnabled ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                handleClick(clickTerm, e as any);
              }
            } : undefined}
          >
            {seg.text}
          </span>
        );
      })}

      {selectedTerm && (
        <div
          ref={popoverRef}
          role="dialog"
          aria-label="Word definition"
          className="clay"
          style={{
            position: 'absolute',
            zIndex: 20,
            padding: '16px',
            maxWidth: '300px',
            left: `${Math.max(20, Math.min(popoverPos.x, 280))}px`,
            top: `${popoverPos.y}px`,
            transform: 'translate(-50%, -100%)',
            backgroundColor: '#fff',
            color: '#1f2937',
          }}
          onClick={(e) => e.stopPropagation()}
          onMouseDown={(e) => e.stopPropagation()}
        >
          <button
            onClick={() => setSelectedTerm(null)}
            className="clay-btn"
            style={{
              position: 'absolute',
              top: '8px',
              right: '8px',
              width: '26px',
              height: '26px',
              borderRadius: '50%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              padding: 0,
            }}
            aria-label="Close"
          >
            <X size={14} />
          </button>

          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '8px' }}>
            <BookOpen size={16} style={{ color: accentColor, flexShrink: 0 }} />
            <p style={{ fontWeight: 800, fontSize: '18px', color: accentColor, margin: 0 }}>{selectedTerm}</p>
          </div>

          {imageLoading && (
            <div
              className="animate-pulse"
              style={{
                width: '100%',
                height: '90px',
                borderRadius: '8px',
                backgroundColor: '#f3f4f6',
                marginBottom: '8px',
              }}
            />
          )}
          {pexels?.image && !imageLoading && (
            <div style={{ marginBottom: '8px' }}>
              <img
                src={pexels.image}
                alt={selectedTerm}
                style={{ width: '100%', height: 'auto', borderRadius: '8px', display: 'block' }}
              />
              <p style={{ fontSize: '10px', color: '#9ca3af', margin: '4px 0 0 0', textAlign: 'right' }}>
                Photo by{' '}
                <a href={pexels.photographerUrl || '#'} target="_blank" rel="noopener noreferrer" style={{ color: '#9ca3af', textDecoration: 'underline' }}>
                  {pexels.photographer}
                </a>
                {' on '}
                <a href="https://www.pexels.com" target="_blank" rel="noopener noreferrer" style={{ color: '#9ca3af', textDecoration: 'underline' }}>
                  Pexels
                </a>
              </p>
            </div>
          )}

          {glossaryMatch ? (
            <p style={{ fontSize: '14px', color: '#374151', margin: 0, lineHeight: 1.5 }}>{glossaryMatch.definition}</p>
          ) : (
            <p style={{ fontSize: '14px', fontStyle: 'italic', color: '#6b7280', margin: 0, lineHeight: 1.5 }}>
              {profileType === 'ESL' ? 'Translation available in full version' : 'Tap a dotted word for its definition'}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
