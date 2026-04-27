import { useState, useMemo, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useLesson, useLessonEvent } from '../lib/queries';
import { AudioPlayer } from '../components/AudioPlayer';
import { WordClickPopover } from '../components/WordClickPopover';
import { usePrefsStore } from '../stores/prefs.store';

// Profile-specific CSS variable themes
const PROFILE_THEMES: Record<string, Record<string, string>> = {
  DYSLEXIA: {
    '--bg': '#FBF0D9',
    '--text': '#1a1a1a',
    '--font': "'OpenDyslexic', 'Lexie Readable', sans-serif",
    '--fontSize': '18px',
    '--lineHeight': '1.8',
    '--letterSpacing': '0.05em',
    '--maxWidth': '60ch',
    '--accent': '#b45309',
    '--accentBg': '#fef3c7',
  },
  ADHD: {
    '--bg': '#ffffff',
    '--text': '#1f2937',
    '--font': "'Inter', sans-serif",
    '--fontSize': '16px',
    '--lineHeight': '1.6',
    '--letterSpacing': '0',
    '--maxWidth': '70ch',
    '--accent': '#2563eb',
    '--accentBg': '#dbeafe',
  },
  AUTISM: {
    '--bg': '#f8f9fa',
    '--text': '#374151',
    '--font': "'Inter', sans-serif",
    '--fontSize': '16px',
    '--lineHeight': '1.7',
    '--letterSpacing': '0',
    '--maxWidth': '70ch',
    '--accent': '#7c3aed',
    '--accentBg': '#ede9fe',
  },
  ESL: {
    '--bg': '#ffffff',
    '--text': '#1f2937',
    '--font': "'Noto Sans', 'Inter', sans-serif",
    '--fontSize': '16px',
    '--lineHeight': '1.7',
    '--letterSpacing': '0',
    '--maxWidth': '70ch',
    '--accent': '#F97316',
    '--accentBg': '#FFF7ED',
  },
  VISUAL: {
    '--bg': '#000000',
    '--text': '#ffffff',
    '--font': "'Inter', sans-serif",
    '--fontSize': '24px',
    '--lineHeight': '1.8',
    '--letterSpacing': '0.02em',
    '--maxWidth': '60ch',
    '--accent': '#fbbf24',
    '--accentBg': '#1f2937',
  },
  HEARING: {
    '--bg': '#ffffff',
    '--text': '#1f2937',
    '--font': "'Inter', sans-serif",
    '--fontSize': '16px',
    '--lineHeight': '1.7',
    '--letterSpacing': '0',
    '--maxWidth': '70ch',
    '--accent': '#0d9488',
    '--accentBg': '#ccfbf1',
  },
};

export function LessonViewerPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data: lesson, isLoading: loading, error: queryError } = useLesson(id);
  const error = queryError?.message || '';
  const [currentChunk, setCurrentChunk] = useState(0);
  const prefs = usePrefsStore();
  const fontSizeAdjust = prefs.fontSizeAdjust;
  const [showFeedback, setShowFeedback] = useState(false);
  const [feedbackSent, setFeedbackSent] = useState(false);
  const [checkAnswers, setCheckAnswers] = useState<Record<string, string>>({});
  const [completed, setCompleted] = useState(false);

  // Sync completion/feedback state from server data
  const serverCompleted = lesson?.isCompleted ?? false;
  const serverFeedback = lesson?.hasFeedback ?? false;
  const isCompleted = completed || serverCompleted;
  const isFeedbackSent = feedbackSent || serverFeedback;
  const [globalWordIndex, setGlobalWordIndex] = useState(-1);

  // Compute word offsets per section matching TTS flattening:
  // TTS text = "heading.\n\ncontent\n\nheading.\n\ncontent..."
  // ElevenLabs alignment words map 1:1 to this flattened text.
  const sectionOffsets = useMemo(() => {
    const sects = lesson?.adaptedContent?.sections || [];
    const offsets: { headingStart: number; headingCount: number; contentStart: number; contentCount: number }[] = [];
    let total = 0;
    for (const s of sects) {
      const headingText = s.heading ? s.heading + '.' : '';
      const headingWords = headingText.split(/\s+/).filter((w: string) => w.length > 0).length;
      const contentWords = s.content ? s.content.split(/\s+/).filter((w: string) => w.length > 0).length : 0;
      offsets.push({
        headingStart: total,
        headingCount: headingWords,
        contentStart: total + headingWords,
        contentCount: contentWords,
      });
      total += headingWords + contentWords;
    }
    return offsets;
  }, [lesson]);

  const handleWordHighlight = useCallback((idx: number) => {
    setGlobalWordIndex(idx);
  }, []);

  const event = useLessonEvent(id);

  const theme = lesson ? PROFILE_THEMES[lesson.profileType] || PROFILE_THEMES.ADHD : PROFILE_THEMES.ADHD;
  const sections = lesson?.adaptedContent?.sections || [];
  const isChunked = lesson?.profileType === 'ADHD';
  const visibleSections = isChunked ? [sections[currentChunk]] : sections;

  const handleComplete = () => {
    setCompleted(true);
    setShowFeedback(true);
    event.mutate({ eventType: 'COMPLETE', payload: { completedAt: new Date().toISOString() } });
  };

  const handleFeedback = (rating: 'up' | 'down', comment?: string) => {
    setFeedbackSent(true);
    event.mutate({
      eventType: 'FEEDBACK',
      payload: { rating, comment: comment || '', submittedAt: new Date().toISOString() },
    });
  };

  const handleCheckpointAnswer = (questionIdx: string, answer: string) => {
    setCheckAnswers((prev) => ({ ...prev, [questionIdx]: answer }));
    event.mutate({
      eventType: 'CHECKPOINT_ANSWER',
      payload: { questionIdx, answer, answeredAt: new Date().toISOString() },
    });
  };

  if (loading) {
    return (
      <div className="min-h-dvh flex items-center justify-center" style={{ background: theme['--bg'] }}>
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-lumi-600" />
      </div>
    );
  }

  if (error || !lesson) {
    return (
      <div className="min-h-dvh flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <p className="text-red-500 mb-4">{error || 'Lesson not found'}</p>
          <button onClick={() => navigate('/')} className="text-lumi-600 hover:underline active:translate-y-0.5 transition-transform">Go Home</button>
        </div>
      </div>
    );
  }

  const baseFontSize = parseInt(theme['--fontSize']) + fontSizeAdjust;

  // Custom theme overrides from preferences
  const customThemes: Record<string, { bg: string; text: string }> = {
    light: { bg: '#ffffff', text: '#1f2937' },
    dark: { bg: '#1a1a2e', text: '#e5e5e5' },
    'high-contrast': { bg: '#000000', text: '#ffffff' },
    cream: { bg: '#FBF0D9', text: '#1a1a1a' },
  };
  const themeOverride = prefs.theme !== 'profile' ? customThemes[prefs.theme] : null;
  const lineHeightMap = { compact: '1.4', normal: theme['--lineHeight'], relaxed: '2.2' };
  const effectiveLineHeight = lineHeightMap[prefs.lineSpacing] || theme['--lineHeight'];

  return (
    <div
      className={`min-h-dvh ${prefs.reduceMotion ? '' : 'transition-colors'}`}
      style={{
        background: themeOverride?.bg || theme['--bg'],
        color: themeOverride?.text || theme['--text'],
        fontFamily: theme['--font'],
        fontSize: `${baseFontSize}px`,
        lineHeight: effectiveLineHeight,
        letterSpacing: theme['--letterSpacing'],
      } as React.CSSProperties}
    >
      {/* Lesson Nav — same layout as StudentNav but with A-/A+ instead of analytics/settings/logout */}
      <nav className="sticky top-0 z-nav backdrop-blur-md border-b border-gray-200" style={{ background: 'rgba(255,251,245,0.9)', fontFamily: 'Nunito, sans-serif', fontSize: '16px', letterSpacing: '0', lineHeight: '1.5' }}>
        <div className="max-w-3xl mx-auto px-4 py-3 flex justify-between items-center">
          <Link to="/" className="flex items-center gap-2">
            <img src="/logo.png" alt="Lumi" className="h-8 w-8 rounded-lg" />
            <span className="text-xl font-bold text-lumi-700">Lumi</span>
          </Link>
          <div className="flex items-center gap-2">
            <button onClick={() => prefs.set('fontSizeAdjust', Math.max(fontSizeAdjust - 2, -8))} aria-label="Decrease font size" className="clay-btn p-2 bg-white text-gray-500 hover:text-lumi-600 text-sm font-bold">
              A-
            </button>
            <button onClick={() => prefs.set('fontSizeAdjust', Math.min(fontSizeAdjust + 2, 16))} aria-label="Increase font size" className="clay-btn p-2 bg-white text-gray-500 hover:text-lumi-600 text-sm font-bold">
              A+
            </button>
          </div>
        </div>
      </nav>

      {/* Done banner — diagonal stripe tape, sticky under nav */}
      {isCompleted && (
        <div
          className="sticky z-nav text-center py-2 text-sm font-bold text-white"
          style={{
            top: 64.5,
            background: `repeating-linear-gradient(
              -45deg,
              #F97316,
              #F97316 10px,
              #EA580C 10px,
              #EA580C 20px
            )`,
            letterSpacing: '0.1em',
            textShadow: '0 1px 2px rgba(0,0,0,0.2)',
          }}
        >
          LESSON COMPLETE
        </div>
      )}

      {/* Audio Player */}
      {lesson.audioUrl && (
        <div className="max-w-3xl mx-auto px-4 pt-4" style={{ maxWidth: theme['--maxWidth'] }}>
          <AudioPlayer
            audioUrl={lesson.audioUrl}
            alignment={lesson.audioAlignment as any}
            onWordHighlight={handleWordHighlight}
          />
        </div>
      )}

      {/* ADHD Progress Bar */}
      {isChunked && sections.length > 1 && (
        <div className="max-w-3xl mx-auto px-4 pt-4">
          <div className="flex justify-between text-xs opacity-60 mb-1">
            <span>Part {currentChunk + 1} of {sections.length}</span>
            <span>{Math.round(((currentChunk + 1) / sections.length) * 100)}%</span>
          </div>
          <div className="w-full rounded-full h-2" style={{ background: theme['--text'] + '15' }}>
            <div
              className="h-2 rounded-full transition-all duration-300"
              style={{ width: `${((currentChunk + 1) / sections.length) * 100}%`, background: theme['--accent'] }}
            />
          </div>
        </div>
      )}

      {/* Content */}
      <div className="max-w-3xl mx-auto px-4 py-6" role="region" aria-label="Lesson content" aria-live="polite" style={{ maxWidth: theme['--maxWidth'] }}>
        <div className="flex items-center gap-3 mb-2">
          <span className="text-xs font-medium px-2.5 py-1 rounded-full" style={{ backgroundColor: theme['--accentBg'], color: theme['--accent'] }}>
            {lesson.profileType === 'DYSLEXIA' ? 'Dyslexia-friendly' :
             lesson.profileType === 'ADHD' ? 'Focus mode' :
             lesson.profileType === 'AUTISM' ? 'Structured view' :
             lesson.profileType === 'ESL' ? 'Language support' :
             lesson.profileType === 'VISUAL' ? 'Screen reader' :
             lesson.profileType === 'HEARING' ? 'Visual-first' : lesson.profileType}
          </span>
        </div>
        <h1 className="text-2xl font-bold mb-6">{lesson.adaptedContent?.title || lesson.lessonTitle}</h1>

        {/* Metadata */}
        {lesson.adaptedContent?.metadata && (
          <div className="text-sm opacity-60 mb-6">
            {lesson.adaptedContent.metadata.readingLevel} &middot; {lesson.adaptedContent.metadata.estimatedReadingTime}
          </div>
        )}

        {visibleSections.filter(Boolean).map((section, idx) => {
          // Compute local highlight index for this section
          const actualIdx = isChunked ? currentChunk : idx;
          const off = sectionOffsets[actualIdx];
          const headingLocalIdx = off && globalWordIndex >= off.headingStart && globalWordIndex < off.headingStart + off.headingCount
            ? globalWordIndex - off.headingStart : -1;
          const contentLocalIdx = off && globalWordIndex >= off.contentStart && globalWordIndex < off.contentStart + off.contentCount
            ? globalWordIndex - off.contentStart : -1;

          return (
          <div key={idx} className="mb-8">
            {section.heading && (
              <h2 className="text-xl font-semibold mb-3" style={{ color: theme['--accent'] }}>
                <WordClickPopover
                  text={section.heading}
                  profileType={lesson.profileType}
                  accentColor={theme['--accent']}
                  highlightWordIndex={prefs.highlightWords ? headingLocalIdx : -1}
                  showGlossaryUnderlines={prefs.glossaryUnderlines}
                />
              </h2>
            )}

            {/* Content */}
            <div className="mb-4" aria-live="polite">
              <WordClickPopover
                text={section.content}
                glossary={section.glossary}
                profileType={lesson.profileType}
                accentColor={theme['--accent']}
                highlightWordIndex={prefs.highlightWords ? contentLocalIdx : -1}
                showGlossaryUnderlines={prefs.glossaryUnderlines}
              />
            </div>

            {/* Glossary */}
            {section.glossary && section.glossary.length > 0 && (
              <div className="rounded-xl p-4 mb-4" style={{ background: theme['--accentBg'] }}>
                <p className="text-sm font-semibold mb-2" style={{ color: theme['--accent'] }}>Key Terms</p>
                {section.glossary.map((g, gi) => (
                  <p key={gi} className="text-sm mb-1">
                    <strong>{g.term}:</strong> {g.definition}
                  </p>
                ))}
              </div>
            )}

            {/* Checkpoints */}
            {section.checkpoints && section.checkpoints.length > 0 && (
              <div className="rounded-xl border-2 p-4 mb-4" style={{ borderColor: theme['--accent'] + '40' }}>
                <p className="text-sm font-semibold mb-3" style={{ color: theme['--accent'] }}>Quick Check</p>
                {section.checkpoints.map((cp, ci) => {
                  const key = `${idx}-${ci}`;
                  const answered = checkAnswers[key];
                  const correct = answered === cp.answer;
                  return (
                    <div key={ci} className="mb-3">
                      <p className="font-medium mb-2">{cp.question}</p>
                      <div className="space-y-2">
                        {cp.options.map((opt) => {
                          const isSelected = answered === opt;
                          const isCorrect = opt === cp.answer;
                          let btnStyle = { background: theme['--text'] + '08', borderColor: theme['--text'] + '20' };
                          if (answered) {
                            if (isCorrect) btnStyle = { background: '#FFF7ED', borderColor: '#F97316' };
                            else if (isSelected) btnStyle = { background: '#fee2e2', borderColor: '#ef4444' };
                          }
                          return (
                            <button
                              key={opt}
                              onClick={() => !answered && handleCheckpointAnswer(key, opt)}
                              disabled={!!answered}
                              className="clay-press w-full text-left px-4 py-3 rounded-xl border text-sm"
                              style={btnStyle}
                            >
                              {opt}
                            </button>
                          );
                        })}
                      </div>
                      {answered && (
                        <p className={`text-sm mt-2 font-medium ${correct ? 'text-lumi-600' : 'text-red-500'}`}>
                          {correct ? 'Correct!' : `The answer is: ${cp.answer}`}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        );
        })}

        {/* ADHD Navigation */}
        {isChunked && sections.length > 1 && (
          <div className="flex justify-between items-center py-4">
            <button
              onClick={() => setCurrentChunk((v) => Math.max(0, v - 1))}
              disabled={currentChunk === 0}
              className="clay-press px-5 py-2.5 rounded-xl border font-medium disabled:opacity-30"
              style={{ borderColor: theme['--accent'], color: theme['--accent'] }}
            >
              Previous
            </button>
            {currentChunk < sections.length - 1 ? (
              <button
                onClick={() => setCurrentChunk((v) => v + 1)}
                className="clay-press-green px-5 py-2.5 rounded-xl font-medium text-white"
                style={{ background: theme['--accent'] }}
              >
                Next
              </button>
            ) : !isCompleted ? (
              <button
                onClick={handleComplete}
                className="clay-press-green px-5 py-2.5 rounded-xl font-medium text-white"
                style={{ background: '#F97316' }}
              >
                Complete Lesson
              </button>
            ) : null}
          </div>
        )}

        {/* Complete Button (non-chunked) */}
        {!isChunked && !isCompleted && (
          <div className="text-center py-6">
            <button
              onClick={handleComplete}
              className="clay-press-green px-8 py-3 rounded-xl font-medium text-white text-lg"
              style={{ background: '#F97316' }}
            >
              Mark as Complete
            </button>
          </div>
        )}

        {/* Completed + Feedback */}
        {isCompleted && (
          <div className="text-center py-6 space-y-4">
            <div className="text-2xl font-bold">Lesson Complete!</div>
            <div>
              <button onClick={() => navigate('/')} className="text-sm underline opacity-60 hover:opacity-100 active:translate-y-0.5 transition-transform" style={{ color: theme['--accent'] }}>
                Back to Home
              </button>
            </div>
            {!isFeedbackSent && !showFeedback && (
              <div>
                <button onClick={() => setShowFeedback(true)} className="text-sm opacity-60 hover:opacity-100 underline active:translate-y-0.5 transition-transform">
                  Give feedback
                </button>
              </div>
            )}
            {showFeedback && !isFeedbackSent && (
              <div className="space-y-3">
                <p className="text-sm opacity-70">Was this helpful?</p>
                <div className="flex justify-center gap-4">
                  <button
                    onClick={() => handleFeedback('up')}
                    className="clay-press-green px-6 py-3 rounded-xl border-2 text-lg"
                    style={{ borderColor: '#F97316' }}
                  >
                    Yes
                  </button>
                  <button
                    onClick={() => handleFeedback('down')}
                    className="clay-press px-6 py-3 rounded-xl border-2 text-lg"
                    style={{ borderColor: '#ef4444', boxShadow: '3px 3px 0px #fca5a5' }}
                  >
                    No
                  </button>
                </div>
              </div>
            )}
            {isFeedbackSent && (
              <p className="text-sm opacity-60">Thank you for your feedback!</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
