import { useState, useRef, useEffect, useCallback } from 'react';
import { X, BookOpen } from 'lucide-react';

interface GlossaryEntry {
  term: string;
  definition: string;
}

interface WordClickPopoverProps {
  text: string;
  glossary?: GlossaryEntry[];
  profileType: string;
  accentColor: string;
  /** The local word index to highlight within THIS text block. -1 = no highlight. */
  highlightWordIndex?: number;
  /** Whether to show glossary dotted underlines */
  showGlossaryUnderlines?: boolean;
}

export function WordClickPopover({ text, glossary, profileType, accentColor, highlightWordIndex = -1, showGlossaryUnderlines = true }: WordClickPopoverProps) {
  const [selectedWord, setSelectedWord] = useState<string | null>(null);
  const [popoverPos, setPopoverPos] = useState({ x: 0, y: 0 });
  const containerRef = useRef<HTMLDivElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const justClickedWord = useRef(false);

  const clickEnabled = profileType === 'DYSLEXIA' || profileType === 'ESL';

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (justClickedWord.current) { justClickedWord.current = false; return; }
      if (popoverRef.current && popoverRef.current.contains(e.target as Node)) return;
      setSelectedWord(null);
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleWordClick = useCallback((word: string, e: React.MouseEvent) => {
    const cleaned = word.replace(/[^a-zA-Z''-]/g, '').toLowerCase();
    if (cleaned.length < 2) return;
    justClickedWord.current = true;
    const rect = (e.target as HTMLElement).getBoundingClientRect();
    const containerRect = containerRef.current?.getBoundingClientRect();
    setPopoverPos({
      x: rect.left - (containerRect?.left || 0) + rect.width / 2,
      y: rect.top - (containerRect?.top || 0) - 8,
    });
    setSelectedWord(cleaned);
  }, []);

  const glossaryMatch = selectedWord ? glossary?.find(
    (g) => g.term.toLowerCase() === selectedWord ||
           g.term.toLowerCase().split(' ').includes(selectedWord || '')
  ) : null;

  // Simple word splitting -- no fuzzy matching needed
  const words = text.split(/(\s+)/);
  let wordIdx = 0;

  return (
    <div ref={containerRef} style={{ position: 'relative', whiteSpace: 'pre-line', fontFamily: 'Nunito, sans-serif' }}>
      {words.map((word, idx) => {
        if (/^\s+$/.test(word)) {
          return <span key={idx}>{word}</span>;
        }

        const currentWordIdx = wordIdx;
        wordIdx++;

        const cleaned = word.replace(/[^a-zA-Z''-]/g, '').toLowerCase();
        const isGlossaryWord = showGlossaryUnderlines && glossary?.some(
          (g) => g.term.toLowerCase() === cleaned ||
                 g.term.toLowerCase().split(' ').includes(cleaned)
        );
        // Direct index match -- no fuzzy mapping needed with ElevenLabs
        const isHighlighted = currentWordIdx === highlightWordIndex;

        return (
          <span
            key={idx}
            style={{
              cursor: clickEnabled ? 'pointer' : undefined,
              backgroundColor: isHighlighted ? accentColor + '35' : undefined,
              borderBottom: isHighlighted ? `2px solid ${accentColor}` : isGlossaryWord ? `2px dotted ${accentColor}` : '2px solid transparent',
              borderRadius: '2px',
            }}
            role={clickEnabled ? 'button' : undefined}
            tabIndex={clickEnabled ? 0 : undefined}
            onClick={clickEnabled ? (e) => handleWordClick(word, e) : undefined}
            onKeyDown={clickEnabled ? (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handleWordClick(word, e as any); } } : undefined}
          >
            {word}
          </span>
        );
      })}

      {selectedWord && (
        <div
          ref={popoverRef}
          role="dialog"
          aria-label="Word definition"
          className="clay"
          style={{
            position: 'absolute',
            zIndex: 20,
            padding: '16px',
            maxWidth: '280px',
            left: `${Math.max(20, Math.min(popoverPos.x, 280))}px`,
            top: `${popoverPos.y}px`,
            transform: 'translate(-50%, -100%)',
            backgroundColor: '#fff',
            color: '#1f2937',
            fontFamily: 'Nunito, sans-serif',
          }}
          onClick={(e) => e.stopPropagation()}
          onMouseDown={(e) => e.stopPropagation()}
        >
          {/* Close button */}
          <button
            onClick={() => setSelectedWord(null)}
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

          {/* Header with icon */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '6px' }}>
            <BookOpen size={16} style={{ color: accentColor, flexShrink: 0 }} />
            <p style={{ fontWeight: 800, fontSize: '18px', color: accentColor, margin: 0 }}>{selectedWord}</p>
          </div>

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
