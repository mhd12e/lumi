import { useState, useEffect, useRef, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { useAuthStore } from '../stores/auth.store';
import {
  BookOpen, Focus, CheckCircle2, Github, ArrowRight, Upload, Sparkles, Send,
  ShieldCheck, FileSearch, ScrollText, Lock as LockIcon,
} from 'lucide-react';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';

// Sample text for live demos
const ORIGINAL_TEXT = `Photosynthesis is the complex biological process through which green plants, algae, and certain bacteria convert light energy - usually from the sun - into chemical energy stored in glucose. This remarkable transformation occurs primarily in the chloroplasts, tiny organelles that contain the green pigment chlorophyll. The process can be summarized by the equation: 6CO₂ + 6H₂O + light energy -> C₆H₁₂O₆ + 6O₂. In essence, plants "eat" sunlight and "breathe out" the very oxygen we depend on - a perfect example of nature's elegant engineering.`;

const DYSLEXIA_TEXT = `Plants make their own food.\nThey use sunlight to do this.\n\nThis is called photosynthesis.\nIt happens in plant cells.\n\nA part called the chloroplast does the work.\nChlorophyll is the green color inside it.\n\nPlants take in water and carbon dioxide.\nThey use light to turn these into sugar.\nThey also make oxygen we breathe.`;

const ADHD_TEXT = `**What you need to know:**\n\nPhotosynthesis is how plants make food from sunlight. Here's the key:\n\n• Plants capture sunlight using chlorophyll (the green pigment)\n• They combine CO₂ from air + water from soil\n• Result: glucose (energy!) + oxygen (what we breathe)\n\nThink of it like a recipe: sunlight + water + CO₂ = plant food + oxygen.`;

type ProfileKey = 'DYSLEXIA' | 'ADHD';

const DEMO_TEXTS: Record<ProfileKey, string> = {
  DYSLEXIA: DYSLEXIA_TEXT,
  ADHD: ADHD_TEXT,
};

const DEMO_STYLES: Record<ProfileKey, React.CSSProperties> = {
  DYSLEXIA: { fontFamily: "'OpenDyslexic', sans-serif", fontSize: '18px', lineHeight: '1.8', letterSpacing: '0.05em', background: '#FBF0D9', color: '#1a1a1a', padding: '24px', borderRadius: '12px', maxWidth: '60ch' },
  ADHD: { fontFamily: 'Inter, sans-serif', fontSize: '16px', lineHeight: '1.6', background: '#ffffff', color: '#1f2937', padding: '24px', borderRadius: '12px', border: '1px solid #e5e7eb' },
};

// Profile data
const PROFILES: {
  key: ProfileKey;
  name: string;
  color: string;
  bgColor: string;
  icon: string;
  prevalence: string;
  what: string;
  challenge: string;
  approach: string[];
  research: { quote: string; source: string; url: string }[];
}[] = [
  {
    key: 'DYSLEXIA',
    name: 'Dyslexia',
    color: '#b45309',
    bgColor: '#fef3c7',
    icon: 'Aa',
    prevalence: '15-20% of the population',
    what: 'A neurological condition affecting reading due to difficulties with phonological processing - the ability to recognize and manipulate the sounds in language.',
    challenge: 'Standard text is visually overwhelming. Long sentences lose comprehension. Complex vocabulary obscures meaning even when the student understands the concept.',
    approach: [
      'Maximum 12 words per sentence - active voice only',
      'OpenDyslexic font on cream (#FBF0D9) background to reduce contrast fatigue',
      'Syllable-broken glossary for complex terms (pho-to-syn-the-sis)',
      'Full audio narration with real-time word-by-word highlighting via WhisperX',
      'Click any word to hear pronunciation and see definition',
    ],
    research: [
      { quote: 'Dyslexia is a specific learning disability that is neurobiological in origin. It is characterized by difficulties with accurate and/or fluent word recognition and by poor spelling and decoding abilities. These difficulties typically result from a deficit in the phonological component of language.', source: 'International Dyslexia Association (IDA), Definition of Dyslexia', url: 'https://dyslexiaida.org/definition-of-dyslexia/' },
      { quote: 'Readers reported the OpenDyslexic font was easier for them to read, leading to less reading anxiety... font choice does have an impact on readability for individuals with dyslexia, with sans serif, monospaced, and roman font types showing increased reading performance.', source: 'Wery & Diliberto (2017), Annals of Dyslexia', url: 'https://link.springer.com/article/10.1007/s11881-016-0127-1' },
      { quote: 'Children with dyslexia can be helped by specific interventions... earlier intervention is more effective than waiting until 2nd or 3rd grade.', source: 'Shaywitz et al., Yale Center for Dyslexia & Creativity', url: 'https://dyslexia.yale.edu/resources/parents/school-strategies/the-vocabulary-of-dyslexia-diagnosis-and-treatment/' },
    ],
  },
  {
    key: 'ADHD',
    name: 'ADHD',
    color: '#2563eb',
    bgColor: '#dbeafe',
    icon: 'Focus',
    prevalence: '9.8% of children ages 3-17',
    what: 'Attention-Deficit/Hyperactivity Disorder affects executive function - the brain\'s ability to regulate attention, manage impulses, and organize tasks.',
    challenge: 'Long, unbroken content causes attention fatigue. Students lose track of where they are, miss key points, and can\'t sustain focus without engagement cues.',
    approach: [
      'Content chunked into 150-200 word segments (3-5 minute reads)',
      'Each chunk ends with a checkpoint question to maintain engagement',
      'Visual progress bar showing percentage completed',
      'Clean interface - minimal distractions, one chunk visible at a time',
      'Dense prose converted to bulleted lists',
    ],
    research: [
      { quote: 'Behavioral and organizational classroom interventions are among the most effective non-pharmacological approaches for improving academic functioning in children with ADHD.', source: 'DuPaul et al. (2020), Journal of the American Academy of Child & Adolescent Psychiatry', url: 'https://www.jaacap.org/article/S0890-8567(20)31333-2/fulltext' },
      { quote: 'There is strong support for the Daily Report Card and structured behavioral classroom interventions for children with ADHD experiencing classroom-based impairment.', source: 'Harrison et al. (2019), Review of Educational Research', url: 'https://journals.sagepub.com/doi/abs/10.3102/0034654319857038' },
      { quote: 'Tasks can be divided into more manageable chunks, which helps students stay focused throughout the session.', source: 'CDC, ADHD in the Classroom Guidelines', url: 'https://www.cdc.gov/adhd/treatment/classroom.html' },
    ],
  },
];

// Glossary data per profile
const DEMO_GLOSSARY: Record<ProfileKey, { term: string; definition: string }[]> = {
  DYSLEXIA: [
    { term: 'photosynthesis', definition: 'pho-to-syn-the-sis: how plants turn sunlight into food' },
    { term: 'chloroplast', definition: 'chlo-ro-plast: the part of a plant cell that makes food from light' },
    { term: 'chlorophyll', definition: 'chlo-ro-phyll: the green color in plants that captures sunlight' },
  ],
  ADHD: [
    { term: 'photosynthesis', definition: 'the process plants use to make food from sunlight' },
    { term: 'chlorophyll', definition: 'green pigment that captures light energy' },
  ],
};

const DEMO_CHECKPOINT: { question: string; options: string[]; answer: string } = {
  question: 'What does a plant produce during photosynthesis?',
  options: ['Only water', 'Glucose and oxygen', 'Carbon dioxide', 'Chlorophyll'],
  answer: 'Glucose and oxygen',
};

// DemoViewer - mini lesson viewer that mirrors the real student experience
function DemoViewer({ profile }: { profile: ProfileKey }) {
  const [speaking, setSpeaking] = useState(false);
  const [wordIdx, setWordIdx] = useState(-1);
  const [checkAnswer, setCheckAnswer] = useState<string | null>(null);
  const [adhdChunk, setAdhdChunk] = useState(0);
  const [clickedWord, setClickedWord] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const text = DEMO_TEXTS[profile];
  const style = DEMO_STYLES[profile];
  const glossary = DEMO_GLOSSARY[profile];
  const profileData = PROFILES.find((p) => p.key === profile)!;

  // Reset state when profile changes
  useEffect(() => {
    if (audioRef.current) { audioRef.current.pause(); audioRef.current = null; }
    if (animRef.current) cancelAnimationFrame(animRef.current);
    setSpeaking(false);
    setWordIdx(-1);
    setCheckAnswer(null);
    setAdhdChunk(0);
    setClickedWord(null);
    setAlignment([]);
  }, [profile]);

  // Close word popup on outside click
  useEffect(() => {
    const handler = () => setClickedWord(null);
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  // Audio playback with WhisperX word-level alignment
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const animRef = useRef<number>();
  const [alignment, setAlignment] = useState<{ word: string; start: number; end: number }[]>([]);
  const [allAlignments, setAllAlignments] = useState<any>(null);

  // Load alignment data once
  useEffect(() => {
    fetch('/demo-audio/alignments.json')
      .then((r) => r.json())
      .then(setAllAlignments)
      .catch(() => {});
  }, []);

  // Set alignment for current profile/chunk
  useEffect(() => {
    if (!allAlignments) return;
    if (profile === 'ADHD' && allAlignments.adhd_chunks?.[adhdChunk]?.words) {
      setAlignment(allAlignments.adhd_chunks[adhdChunk].words);
    } else {
      const key = profile.toLowerCase();
      if (allAlignments[key]?.words) setAlignment(allAlignments[key].words);
      else setAlignment([]);
    }
  }, [profile, adhdChunk, allAlignments]);

  const tick = useCallback(() => {
    if (!audioRef.current || audioRef.current.paused) return;
    const time = audioRef.current.currentTime;
    if (alignment.length > 0) {
      let idx = alignment.findIndex((w) => time >= w.start && time < w.end);
      if (idx === -1) {
        for (let i = alignment.length - 1; i >= 0; i--) {
          if (time >= alignment[i].start) { idx = i; break; }
        }
      }
      if (idx >= 0) setWordIdx(idx);
    }
    animRef.current = requestAnimationFrame(tick);
  }, [alignment]);

  const handleSpeak = useCallback(() => {
    if (speaking && audioRef.current) {
      audioRef.current.pause();
      setSpeaking(false);
      if (animRef.current) cancelAnimationFrame(animRef.current);
      return;
    }

    const audioSrc = profile === 'ADHD'
      ? `/demo-audio/adhd-chunk-${adhdChunk}.mp3`
      : `/demo-audio/${profile.toLowerCase()}.mp3`;
    if (!audioRef.current) {
      audioRef.current = new Audio(audioSrc);
    } else {
      audioRef.current.src = audioSrc;
    }
    audioRef.current.onended = () => {
      setSpeaking(false);
      // Keep last word highlighted - don't reset to -1
      if (animRef.current) cancelAnimationFrame(animRef.current);
    };
    audioRef.current.play().then(() => {
      setSpeaking(true);
      animRef.current = requestAnimationFrame(tick);
    }).catch(() => {});
  }, [speaking, profile, adhdChunk, tick]);

  // Render text with proper markdown, word highlighting, and click-to-define
  // ElevenLabs alignment is 1:1 with the text - direct index matching
  const renderText = (content: string) => {
    const lines = content.split('\n');
    let globalWIdx = 0;

    return lines.map((line, li) => {
      const trimmed = line.trim();
      if (trimmed === '') return <div key={li} className="h-3" />;

      // Parse line into segments: bold spans, bullet markers, plain text
      const parts: React.ReactNode[] = [];
      // Split by **bold** markers
      const boldRegex = /\*\*(.+?)\*\*/g;
      let lastIdx = 0;
      let match;
      const rawParts: { text: string; bold: boolean }[] = [];

      while ((match = boldRegex.exec(trimmed)) !== null) {
        if (match.index > lastIdx) rawParts.push({ text: trimmed.slice(lastIdx, match.index), bold: false });
        rawParts.push({ text: match[1], bold: true });
        lastIdx = match.index + match[0].length;
      }
      if (lastIdx < trimmed.length) rawParts.push({ text: trimmed.slice(lastIdx), bold: false });
      if (rawParts.length === 0) rawParts.push({ text: trimmed, bold: false });

      // Check if line is a bullet
      const isBullet = /^[•\-\d+\.]/.test(trimmed);
      const bulletMatch = trimmed.match(/^([•\-]|\d+\.)\s*/);
      const bulletPrefix = bulletMatch ? bulletMatch[0] : '';
      const lineContent = bulletMatch ? trimmed.slice(bulletPrefix.length) : trimmed;

      // Re-parse without bullet prefix for word rendering
      const contentParts: { text: string; bold: boolean }[] = [];
      const contentStr = isBullet ? lineContent : trimmed;
      let lIdx2 = 0;
      const boldRegex2 = /\*\*(.+?)\*\*/g;
      let m2;
      while ((m2 = boldRegex2.exec(contentStr)) !== null) {
        if (m2.index > lIdx2) contentParts.push({ text: contentStr.slice(lIdx2, m2.index), bold: false });
        contentParts.push({ text: m2[1], bold: true });
        lIdx2 = m2.index + m2[0].length;
      }
      if (lIdx2 < contentStr.length) contentParts.push({ text: contentStr.slice(lIdx2), bold: false });
      if (contentParts.length === 0) contentParts.push({ text: contentStr, bold: false });

      // Render words with highlighting
      const wordSpans: React.ReactNode[] = [];
      for (const part of contentParts) {
        const words = part.text.split(/(\s+)/);
        for (let wi = 0; wi < words.length; wi++) {
          const w = words[wi];
          if (/^\s+$/.test(w)) { wordSpans.push(<span key={`${li}-${wordSpans.length}`}>{w}</span>); continue; }
          if (w.length === 0) continue;

          const cwIdx = globalWIdx++;
          const isHi = cwIdx === wordIdx;
          const clean = w.replace(/[^a-zA-Z'-]/g, '').toLowerCase();
          const isGloss = profile === 'DYSLEXIA' &&
            glossary.some((g) => g.term.toLowerCase().includes(clean) && clean.length > 2);

          wordSpans.push(
            <span
              key={`${li}-${wordSpans.length}`}
              onClick={(e) => {
                if (profile === 'DYSLEXIA' && clean.length > 2) {
                  e.stopPropagation();
                  setClickedWord(clickedWord === clean ? null : clean);
                }
              }}
              className="transition-all duration-100"
              style={{
                backgroundColor: isHi ? profileData.color + '35' : undefined,
                borderBottom: isHi ? `2px solid ${profileData.color}` : isGloss ? `2px dotted ${profileData.color}` : '2px solid transparent',
                borderRadius: '2px',
                fontWeight: part.bold ? 700 : undefined,
                cursor: profile === 'DYSLEXIA' ? 'pointer' : undefined,
              }}
            >
              {w}
            </span>
          );
        }
      }

      if (isBullet) {
        return (
          <div key={li} className="flex gap-2 items-start mb-1">
            <span className="shrink-0 mt-0.5" style={{ color: profileData.color }}>{bulletPrefix.includes('•') || bulletPrefix.includes('-') ? '\u2022' : bulletPrefix}</span>
            <span>{wordSpans}</span>
          </div>
        );
      }

      return <div key={li} className="mb-1">{wordSpans}</div>;
    });
  };

  // ADHD chunks
  const adhdChunks = profile === 'ADHD' ? text.split('\n\n').filter((c) => c.trim()) : [];

  // Word click popup
  const glossaryMatch = clickedWord ? glossary.find((g) =>
    g.term.toLowerCase().includes(clickedWord) || clickedWord.includes(g.term.toLowerCase().split(' ')[0])
  ) : null;

  return (
    <div ref={containerRef} className="rounded-xl overflow-hidden shadow-lg relative" style={{ ...style, padding: 0 }}>
      {/* Profile badge */}
      <div className="px-5 pt-4 pb-2 flex items-center justify-between" style={{ background: style.background, color: style.color }}>
        <span className="text-xs font-medium px-2.5 py-1 rounded-full" style={{ backgroundColor: profileData.color + '25', color: profileData.color }}>
          {profileData.name}
        </span>
        <button
          onClick={handleSpeak}
          aria-label={speaking ? 'Pause audio narration' : 'Play audio narration'}
          className="flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-full transition hover:opacity-80"
          style={{ backgroundColor: profileData.color, color: 'white' }}
        >
          {speaking ? '\u23F8 Pause' : '\u25B6 Listen'}
        </button>
      </div>

      {/* ADHD progress bar */}
      {profile === 'ADHD' && adhdChunks.length > 1 && (
        <div className="px-5 pt-2">
          <div className="flex justify-between text-xs opacity-60 mb-1">
            <span>Part {adhdChunk + 1} of {adhdChunks.length}</span>
            <span>{Math.round(((adhdChunk + 1) / adhdChunks.length) * 100)}%</span>
          </div>
          <div className="w-full rounded-full h-2" style={{ background: 'rgba(128,128,128,0.15)' }}>
            <div className="h-2 rounded-full transition-all duration-300" style={{ width: `${((adhdChunk + 1) / adhdChunks.length) * 100}%`, backgroundColor: profileData.color }} />
          </div>
        </div>
      )}

      {/* Content */}
      <div className="px-5 py-4 whitespace-pre-line" style={{ fontFamily: style.fontFamily, fontSize: style.fontSize, lineHeight: style.lineHeight, letterSpacing: style.letterSpacing }}>
        <h3 className="font-bold text-lg mb-3" style={{ color: profileData.color }}>Photosynthesis</h3>
        {profile === 'ADHD' && adhdChunks.length > 1 ? (
          <div>{renderText(adhdChunks[adhdChunk])}</div>
        ) : (
          <div>{renderText(text)}</div>
        )}
      </div>

      {/* Glossary */}
      {glossary.length > 0 && (
        <div className="mx-5 mb-4 rounded-xl p-3" style={{ backgroundColor: profileData.color + '12' }}>
          <p className="text-xs font-semibold mb-1.5" style={{ color: profileData.color }}>Key Terms</p>
          {glossary.map((g, i) => (
            <p key={i} className="text-xs mb-0.5" style={{ color: style.color, opacity: 0.8 }}>
              <strong>{g.term}:</strong> {g.definition}
            </p>
          ))}
        </div>
      )}

      {/* ADHD checkpoint question */}
      {profile === 'ADHD' && adhdChunk === adhdChunks.length - 1 && (
        <div className="mx-5 mb-4 rounded-xl border-2 p-3" style={{ borderColor: profileData.color + '40' }}>
          <p className="text-xs font-semibold mb-2" style={{ color: profileData.color }}>Quick Check</p>
          <p className="text-sm font-medium mb-2">{DEMO_CHECKPOINT.question}</p>
          <div className="space-y-1.5">
            {DEMO_CHECKPOINT.options.map((opt) => {
              const isSelected = checkAnswer === opt;
              const isCorrect = opt === DEMO_CHECKPOINT.answer;
              let bg = 'rgba(128,128,128,0.08)';
              if (checkAnswer) {
                if (isCorrect) bg = '#dcfce7';
                else if (isSelected) bg = '#fee2e2';
              }
              return (
                <button
                  key={opt}
                  onClick={() => !checkAnswer && setCheckAnswer(opt)}
                  className="w-full text-left px-3 py-2 rounded-xl text-xs transition"
                  style={{ background: bg, border: '1px solid ' + (checkAnswer && isCorrect ? '#22c55e' : checkAnswer && isSelected ? '#ef4444' : 'rgba(128,128,128,0.2)') }}
                >
                  {opt}
                </button>
              );
            })}
          </div>
          {checkAnswer && (
            <p className={`text-xs mt-2 font-medium ${checkAnswer === DEMO_CHECKPOINT.answer ? 'text-green-600' : 'text-red-500'}`}>
              {checkAnswer === DEMO_CHECKPOINT.answer ? 'Correct!' : `The answer is: ${DEMO_CHECKPOINT.answer}`}
            </p>
          )}
        </div>
      )}

      {/* ADHD navigation */}
      {profile === 'ADHD' && adhdChunks.length > 1 && (
        <div className="px-5 pb-4 flex justify-between">
          <button
            onClick={() => { if (audioRef.current) audioRef.current.pause(); setSpeaking(false); setWordIdx(-1); setAdhdChunk((v) => Math.max(0, v - 1)); }}
            disabled={adhdChunk === 0}
            className="text-xs px-3 py-1.5 rounded-xl border disabled:opacity-30"
            style={{ borderColor: profileData.color, color: profileData.color }}
          >
            Previous
          </button>
          <button
            onClick={() => { if (audioRef.current) audioRef.current.pause(); setSpeaking(false); setWordIdx(-1); setAdhdChunk((v) => Math.min(adhdChunks.length - 1, v + 1)); }}
            disabled={adhdChunk >= adhdChunks.length - 1}
            className="text-xs px-3 py-1.5 rounded-xl text-white disabled:opacity-30"
            style={{ backgroundColor: profileData.color }}
          >
            Next
          </button>
        </div>
      )}

      {/* Word click popup */}
      {clickedWord && (
        <div
          className="absolute z-20 bg-white rounded-xl shadow-xl border-2 p-4 max-w-xs"
          style={{ bottom: '20px', left: '50%', transform: 'translateX(-50%)', borderColor: profileData.color + '60' }}
          onClick={(e) => e.stopPropagation()}
          onMouseDown={(e) => e.stopPropagation()}
        >
          <p className="font-bold mb-1" style={{ color: profileData.color }}>{clickedWord}</p>
          {glossaryMatch ? (
            <p className="text-sm text-gray-700">{glossaryMatch.definition}</p>
          ) : (
            <p className="text-sm text-gray-500 italic">
              Click a dotted word for its definition
            </p>
          )}
          <button onClick={() => setClickedWord(null)} className="text-xs text-gray-400 mt-2">Close</button>
        </div>
      )}
    </div>
  );
}

// Component
export function LandingPage() {
  const { needsSetup, checkSetupStatus } = useAuthStore();
  const [activeProfile, setActiveProfile] = useState<ProfileKey>('DYSLEXIA');

  useEffect(() => { checkSetupStatus(); }, []);

  const ctaLink = needsSetup ? '/app/setup' : '/app/login';

  return (
    <div className="min-h-dvh bg-surface">
      {/* Top nav */}
      <nav className="sticky top-0 z-nav border-b border-line bg-surface/85 backdrop-blur supports-[backdrop-filter]:bg-surface/70">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <span className="flex items-center gap-2 font-semibold text-ink-primary">
            <img src="/logo.png" alt="" className="h-7 w-7 rounded-md" />
            <span className="text-base tracking-tight">Lumi</span>
          </span>
          <div className="flex items-center gap-1">
            <a href="#research" className="rounded-md px-3 py-1.5 text-sm text-ink-muted hover:bg-surface-muted hover:text-ink-primary transition-colors">Research</a>
            <a href="#demo"     className="rounded-md px-3 py-1.5 text-sm text-ink-muted hover:bg-surface-muted hover:text-ink-primary transition-colors">Try it</a>
            <Link to={ctaLink} className="btn btn-sm btn-primary">
              {needsSetup ? 'Get started' : 'Sign in'}
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </nav>

      <DemoAccountsBanner />

      {/* Hero */}
      <header className="border-b border-line bg-gradient-to-b from-lumi-50/60 via-surface to-surface">
        <div className="mx-auto max-w-4xl px-4 py-20 text-center sm:px-6 lg:px-8 lg:py-24">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-lumi-200 bg-lumi-50 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-lumi-700">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            Safe AI Cup 2026
          </span>
          <h1 className="mt-5 text-4xl font-semibold tracking-tight text-ink-primary md:text-5xl lg:text-6xl">
            Every lesson, adapted for{' '}
            <span className="text-lumi-600">every learner</span>
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-lg text-ink-muted">
            AI-powered content adaptation, grounded in peer-reviewed research across special education,
            linguistics, and accessibility science.
          </p>

          <div className="mt-10 grid gap-4 sm:grid-cols-3">
            {[
              { stat: '1 in 5', label: 'students have a learning difference', source: 'CDC, 2023' },
              { stat: '6',      label: 'research-backed learner profiles',     source: 'Distinct adaptations' },
              { stat: '<60s',   label: 'to adapt any lesson',                  source: 'All profiles at once' },
            ].map((s) => (
              <Card key={s.label} padded className="text-center">
                <p className="text-3xl font-semibold text-lumi-600">{s.stat}</p>
                <p className="mt-1 text-sm text-ink-secondary">{s.label}</p>
                <p className="mt-0.5 text-xs text-ink-subtle">{s.source}</p>
              </Card>
            ))}
          </div>
        </div>
      </header>

      {/* Live demo */}
      <section id="demo" className="border-b border-line bg-surface-subtle py-20 sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-semibold tracking-tight text-ink-primary sm:text-4xl">See the difference</h2>
            <p className="mt-3 text-base text-ink-muted">
              Pick a learner profile to see how the same lesson looks to each student.
              This is the actual rendering engine.
            </p>
          </div>

          {/* Profile selector */}
          <div className="mt-8 flex flex-wrap justify-center gap-2">
            {PROFILES.map((p) => {
              const active = activeProfile === p.key;
              return (
                <button
                  key={p.key}
                  onClick={() => setActiveProfile(p.key)}
                  aria-pressed={active}
                  className={[
                    'rounded-full border px-4 py-2 text-sm font-medium transition-colors',
                    active
                      ? 'border-transparent bg-ink-primary text-white shadow-card'
                      : 'border-line bg-surface text-ink-secondary hover:bg-surface-muted hover:text-ink-primary',
                  ].join(' ')}
                >
                  {p.name}
                </button>
              );
            })}
          </div>

          {/* Original ↔ Adapted */}
          <div className="mx-auto mt-10 grid max-w-5xl items-start gap-6 md:grid-cols-2">
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-muted">Original lesson</p>
              <Card padded className="text-sm leading-relaxed text-ink-secondary">
                <h3 className="mb-3 font-semibold text-ink-primary">Photosynthesis</h3>
                {ORIGINAL_TEXT}
              </Card>
            </div>
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-muted">
                Student view — {PROFILES.find((p) => p.key === activeProfile)!.name}
              </p>
              <DemoViewer profile={activeProfile} />
            </div>
          </div>
        </div>
      </section>

      {/* Research-backed profiles */}
      <section id="research" className="border-b border-line py-20 sm:py-24">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-semibold tracking-tight text-ink-primary sm:text-4xl">Backed by research</h2>
            <p className="mt-3 text-base text-ink-muted">
              Every adaptation rule in Lumi is grounded in peer-reviewed research from education science,
              cognitive psychology, linguistics, and accessibility studies.
            </p>
          </div>

          <div className="mt-16 space-y-16">
            {PROFILES.map((profile) => (
              <article key={profile.key} id={`profile-${profile.key.toLowerCase()}`}>
                <div className="mb-6 flex items-center gap-4">
                  <div className="flex h-12 w-12 flex-none items-center justify-center rounded-lg bg-lumi-50 text-lumi-700">
                    {profile.key === 'DYSLEXIA' && <BookOpen className="h-6 w-6" aria-hidden="true" />}
                    {profile.key === 'ADHD' && <Focus className="h-6 w-6" aria-hidden="true" />}
                  </div>
                  <div>
                    <h3 className="text-xl font-semibold text-ink-primary">{profile.name}</h3>
                    <p className="text-sm text-ink-muted">Affects {profile.prevalence}</p>
                  </div>
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  <Card padded>
                    <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-lumi-700">What is it?</p>
                    <p className="text-sm text-ink-secondary">{profile.what}</p>
                  </Card>
                  <Card padded className="bg-surface-subtle">
                    <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-ink-muted">Learning challenge</p>
                    <p className="text-sm text-ink-secondary">{profile.challenge}</p>
                  </Card>
                </div>

                <Card padded className="mt-4">
                  <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-lumi-700">How Lumi adapts</p>
                  <ul className="space-y-2">
                    {profile.approach.map((item, i) => (
                      <li key={i} className="flex items-start gap-2.5 text-sm text-ink-secondary">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 flex-none text-lumi-500" aria-hidden="true" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </Card>

                <div className="mt-4 space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Supporting research</p>
                  {profile.research.map((ref, i) => (
                    <blockquote key={i} className="border-l-2 border-lumi-300 pl-4 py-1.5">
                      <p className="text-sm italic text-ink-secondary">"{ref.quote}"</p>
                      <p className="mt-1 text-xs">
                        <a
                          href={ref.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-lumi-600 hover:text-lumi-700 hover:underline"
                        >
                          {ref.source}
                        </a>
                      </p>
                    </blockquote>
                  ))}
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="border-b border-line bg-surface-subtle py-20 sm:py-24">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <h2 className="text-center text-3xl font-semibold tracking-tight text-ink-primary sm:text-4xl">How it works</h2>
          <div className="mt-12 grid gap-4 md:grid-cols-3">
            {[
              { Icon: Upload,   title: 'Upload',  body: 'Upload any lesson — PDF, Word, or text. AI extracts and structures the content automatically.' },
              { Icon: Sparkles, title: 'Adapt',   body: 'One click generates research-backed adaptations with AI narration and word-level audio sync.' },
              { Icon: Send,     title: 'Deliver', body: 'Students receive lessons styled for their profile, on any device — even offline, with progress tracking.' },
            ].map((step, i) => (
              <Card key={step.title} padded>
                <div className="mb-4 flex items-center gap-3">
                  <div className="flex h-9 w-9 flex-none items-center justify-center rounded-lg bg-lumi-50 text-lumi-700">
                    <step.Icon className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <span className="text-xs font-mono text-ink-subtle">{String(i + 1).padStart(2, '0')}</span>
                </div>
                <h4 className="text-md font-semibold text-ink-primary">{step.title}</h4>
                <p className="mt-1 text-sm text-ink-secondary">{step.body}</p>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Ethics */}
      <section className="border-b border-line py-20 sm:py-24">
        <div className="mx-auto max-w-4xl px-4 text-center sm:px-6 lg:px-8">
          <h2 className="text-3xl font-semibold tracking-tight text-ink-primary sm:text-4xl">Ethics first</h2>
          <div className="mt-10 grid gap-4 text-left md:grid-cols-2">
            {[
              { Icon: ShieldCheck, title: 'Human-in-the-loop',     body: 'Every AI adaptation requires teacher review and approval. No content reaches students without human oversight.' },
              { Icon: ScrollText,  title: 'Full audit trail',      body: 'Every prompt, response, and action is logged — complete transparency for bias review and accountability.' },
              { Icon: FileSearch,  title: 'GDPR / FERPA compliant',body: 'Full data export and right-to-erasure built in. Student data isolated by school with row-level permissions.' },
              { Icon: LockIcon,    title: 'No training on student data', body: "Student content is never used to train AI models. Your data stays under your school's control." },
            ].map((item) => (
              <Card key={item.title} padded>
                <div className="mb-2 inline-flex h-8 w-8 items-center justify-center rounded-md bg-lumi-50 text-lumi-700">
                  <item.Icon className="h-4 w-4" aria-hidden="true" />
                </div>
                <h4 className="font-semibold text-ink-primary">{item.title}</h4>
                <p className="mt-1 text-sm text-ink-secondary">{item.body}</p>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="bg-ink-primary py-20 sm:py-24 text-white">
        <div className="mx-auto max-w-3xl px-4 text-center sm:px-6 lg:px-8">
          <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">Ready to transform your classroom?</h2>
          <p className="mt-3 text-base text-white/70">Set up Lumi in under two minutes. No credit card required.</p>
          <Link to={ctaLink} className="btn btn-lg btn-primary mt-8">
            {needsSetup ? 'Start setup' : 'Sign in'}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-surface py-10 text-center text-sm text-ink-muted">
        <p>Lumi — Adaptive learning platform for inclusive education</p>
        <p className="mt-1 text-xs text-ink-subtle">Every lesson, adapted for every learner.</p>
      </footer>
    </div>
  );
}

/**
 * Banner shown above the hero in DEMO_MODE: lists the demo credentials and
 * provides one-click links to either portal. Hidden when VITE_DEMO_MODE != "true".
 */
function DemoAccountsBanner() {
  const enabled = (import.meta.env.VITE_DEMO_MODE ?? 'true') !== 'false';
  if (!enabled) return null;

  // Student portal lives on a separate origin. Production sets VITE_STUDENT_PORTAL_URL
  // to a subdomain; dev falls back to localhost:5174 (the Vite dev server port).
  const envUrl = (import.meta.env.VITE_STUDENT_PORTAL_URL ?? '').toString().trim();
  const studentPortalUrl =
    envUrl ||
    (typeof window !== 'undefined'
      ? `${window.location.protocol}//${window.location.hostname}:5174`
      : 'http://localhost:5174');

  return (
    <div className="border-b border-warning-500/30 bg-warning-50/60">
      <div className="mx-auto max-w-6xl px-4 py-5 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 md:flex-row md:items-stretch">
          <div className="flex items-start gap-2 md:w-48 md:flex-col md:gap-1">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-warning-500/15 px-2 py-0.5 text-xs font-bold uppercase tracking-wide text-warning-700">
              <span className="h-1.5 w-1.5 rounded-full bg-warning-600" /> Demo
            </span>
            <h2 className="text-base font-semibold leading-tight text-warning-700">
              Read-only demo. Try logging in:
            </h2>
          </div>

          <div className="grid flex-1 gap-3 sm:grid-cols-2">
            <Card padded className="bg-surface">
              <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Teacher portal</p>
              <p className="mt-1 font-mono text-sm text-ink-primary">
                <span className="text-ink-subtle">email </span>m.abdelrahim@alnooris.com
              </p>
              <p className="font-mono text-sm text-ink-primary">
                <span className="text-ink-subtle">pass  </span>demo1234
              </p>
              <Link to="/app/login" className="btn btn-sm btn-primary mt-3">
                Open teacher login
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </Card>

            <Card padded className="bg-surface">
              <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Student portal</p>
              <p className="mt-1 text-sm text-ink-secondary">Pick any student in the picker:</p>
              <ul className="mt-1 space-y-0.5 text-xs text-ink-secondary">
                <li><span className="font-mono text-ink-muted">ALNOOR-001</span> · Mohamad (dyslexia)</li>
                <li><span className="font-mono text-ink-muted">ALNOOR-002</span> · Fatima (ADHD)</li>
                <li><span className="font-mono text-ink-muted">ALNOOR-003</span> · Yousef (dyslexia + ADHD)</li>
              </ul>
              <p className="mt-1 text-xs text-ink-subtle">PIN 1234 for all</p>
              <a href={studentPortalUrl} className="btn btn-sm btn-primary mt-3">
                Open student portal
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </Card>
          </div>
        </div>

        {/* Source-code CTA */}
        <div className="mt-4 grid items-center gap-3 rounded-lg bg-ink-primary px-4 py-3 text-white sm:grid-cols-[1fr_auto]">
          <div className="flex items-center gap-3">
            <Github className="h-5 w-5 flex-none" aria-hidden="true" />
            <div>
              <p className="text-sm font-semibold leading-tight">Open source on GitHub</p>
              <p className="mt-0.5 text-xs text-white/70">
                Mutations are disabled in this demo. Clone the repo to run your own with real AI keys.
              </p>
            </div>
          </div>
          <a
            href="https://github.com/mhd12e/lumi"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-1.5 rounded-md bg-white px-3 py-1.5 text-sm font-semibold text-ink-primary hover:bg-white/90 transition-colors"
          >
            <Github className="h-3.5 w-3.5" aria-hidden="true" />
            View on GitHub
          </a>
        </div>
      </div>
    </div>
  );
}
