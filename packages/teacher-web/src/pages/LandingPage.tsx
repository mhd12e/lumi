import { useState, useEffect, useRef, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { useAuthStore } from '../stores/auth.store';
import { BookOpen, Focus, CheckCircle2, Github, Star } from 'lucide-react';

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
    <div className="min-h-dvh bg-white">
      {/* Nav */}
      <nav className="sticky top-0 z-10 bg-white/90 backdrop-blur border-b border-gray-100">
        <div className="max-w-6xl mx-auto px-4 py-3 flex justify-between items-center">
          <span className="flex items-center gap-2"><img src="/logo.png" alt="Lumi" className="h-8 w-8 rounded-xl" /><span className="text-xl font-bold text-lumi-700">Lumi</span></span>
          <div className="flex gap-3">
            <a href="#research" className="text-sm text-gray-600 px-3 py-2 hover:bg-gray-100 rounded-xl transition">Research</a>
            <a href="#demo" className="text-sm text-gray-600 px-3 py-2 hover:bg-gray-100 rounded-xl transition">Try It</a>
            <Link to={ctaLink} className="text-sm bg-lumi-500 text-white px-4 py-2 rounded-xl hover:bg-lumi-600 transition">Get Started</Link>
          </div>
        </div>
      </nav>

      {/* Demo accounts banner - prominent */}
      <DemoAccountsBanner />

      {/* Hero */}
      <header className="bg-lumi-50 pt-20 pb-16">
        <div className="max-w-4xl mx-auto px-4 text-center">
          <h1 className="text-5xl md:text-6xl font-bold text-gray-900 leading-tight">
            Every lesson, adapted for<br />
            <span className="text-lumi-600">every learner</span>
          </h1>
          <p className="text-xl text-gray-600 mt-6 max-w-2xl mx-auto">
            AI-powered content adaptation backed by peer-reviewed research in special education, linguistics, and accessibility science.
          </p>
          <div className="flex justify-center gap-6 mt-10">
            <div className="bg-white rounded-xl shadow-sm border px-6 py-4 text-center">
              <p className="text-3xl font-bold text-lumi-600">1 in 5</p>
              <p className="text-sm text-gray-500 mt-1">students have a learning difference</p>
              <p className="text-xs text-gray-400 mt-1">CDC, 2023</p>
            </div>
            <div className="bg-white rounded-xl shadow-sm border px-6 py-4 text-center">
              <p className="text-3xl font-bold text-lumi-600">6</p>
              <p className="text-sm text-gray-500 mt-1">research-backed learner profiles</p>
              <p className="text-xs text-gray-400 mt-1">Distinct adaptations</p>
            </div>
            <div className="bg-white rounded-xl shadow-sm border px-6 py-4 text-center">
              <p className="text-3xl font-bold text-lumi-600">&lt;60s</p>
              <p className="text-sm text-gray-500 mt-1">to adapt any lesson</p>
              <p className="text-xs text-gray-400 mt-1">All 6 profiles at once</p>
            </div>
          </div>
        </div>
      </header>

      {/* Live Demo */}
      <section id="demo" className="py-20 bg-[#FFFBF5]">
        <div className="max-w-6xl mx-auto px-4">
          <h2 className="text-3xl font-bold text-center text-gray-900 mb-2">See the Difference</h2>
          <p className="text-center text-gray-600 mb-10 max-w-2xl mx-auto">
            Click a profile to see how the same lesson looks to each student. This is the actual rendering engine.
          </p>

          {/* Profile selector */}
          <div className="flex flex-wrap justify-center gap-2 mb-8">
            {PROFILES.map((p) => (
              <button
                key={p.key}
                onClick={() => setActiveProfile(p.key)}
                className={`px-4 py-2.5 rounded-full text-sm font-medium transition ${
                  activeProfile === p.key
                    ? 'text-white shadow-lg scale-105'
                    : 'bg-white border border-gray-200 text-gray-600 hover:border-gray-400'
                }`}
                style={activeProfile === p.key ? { backgroundColor: p.color } : {}}
              >
                {p.name}
              </button>
            ))}
          </div>

          {/* Side-by-side: Original -> Adapted viewer */}
          <div className="grid md:grid-cols-2 gap-6 max-w-5xl mx-auto items-start">
            {/* Original */}
            <div>
              <p className="text-sm font-medium text-gray-500 mb-2 uppercase">Original Lesson</p>
              <div className="bg-white rounded-xl border p-6 text-gray-700 text-sm leading-relaxed">
                <h3 className="font-semibold text-gray-900 mb-3">Photosynthesis</h3>
                {ORIGINAL_TEXT}
              </div>
            </div>

            {/* Adapted - rich interactive viewer */}
            <div>
              <p className="text-sm font-medium uppercase mb-2" style={{ color: PROFILES.find((p) => p.key === activeProfile)!.color }}>
                Student View - {PROFILES.find((p) => p.key === activeProfile)!.name}
              </p>
              <DemoViewer profile={activeProfile} />
            </div>
          </div>
        </div>
      </section>

      {/* Research-backed profiles */}
      <section id="research" className="py-20">
        <div className="max-w-4xl mx-auto px-4">
          <h2 className="text-3xl font-bold text-center text-gray-900 mb-2">Backed by Research</h2>
          <p className="text-center text-gray-600 mb-16 max-w-2xl mx-auto">
            Every adaptation rule in Lumi is grounded in peer-reviewed research from education science, cognitive psychology, linguistics, and accessibility studies.
          </p>

          <div className="space-y-20">
            {PROFILES.map((profile) => (
              <div key={profile.key} id={`profile-${profile.key.toLowerCase()}`}>
                {/* Profile header */}
                <div className="flex items-center gap-4 mb-6">
                  <div className="size-14 rounded-2xl flex items-center justify-center shrink-0" style={{ backgroundColor: profile.bgColor }}>
                    {profile.key === 'DYSLEXIA' && <BookOpen size={28} style={{ color: profile.color }} />}
                    {profile.key === 'ADHD' && <Focus size={28} style={{ color: profile.color }} />}
                  </div>
                  <div>
                    <h3 className="text-2xl font-bold text-gray-900">{profile.name}</h3>
                    <p className="text-sm text-gray-500">Affects {profile.prevalence}</p>
                  </div>
                </div>

                {/* What & Challenge */}
                <div className="grid md:grid-cols-2 gap-6 mb-6">
                  <div className="rounded-xl p-5" style={{ backgroundColor: profile.bgColor + '80' }}>
                    <p className="text-sm font-semibold mb-2" style={{ color: profile.color }}>What is it?</p>
                    <p className="text-sm text-gray-700">{profile.what}</p>
                  </div>
                  <div className="bg-gray-50 rounded-xl p-5">
                    <p className="text-sm font-semibold text-gray-700 mb-2">The Learning Challenge</p>
                    <p className="text-sm text-gray-600">{profile.challenge}</p>
                  </div>
                </div>

                {/* Our approach */}
                <div className="bg-white rounded-xl border p-5 mb-6">
                  <p className="text-sm font-semibold mb-3" style={{ color: profile.color }}>How Lumi Adapts</p>
                  <ul className="space-y-2">
                    {profile.approach.map((item, i) => (
                      <li key={i} className="flex gap-3 text-sm text-gray-700 items-start">
                        <CheckCircle2
                          className="shrink-0 mt-0.5"
                          size={16}
                          style={{ color: profile.color }}
                          aria-hidden="true"
                        />
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Research citations */}
                <div className="space-y-3">
                  <p className="text-sm font-semibold text-gray-700">Supporting Research</p>
                  {profile.research.map((ref, i) => (
                    <blockquote key={i} className="border-l-3 pl-4 py-2" style={{ borderColor: profile.color + '60' }}>
                      <p className="text-sm text-gray-600 italic">"{ref.quote}"</p>
                      <p className="text-xs mt-1">
                        <a href={ref.url} target="_blank" rel="noopener noreferrer" className="hover:underline" style={{ color: profile.color }}>
                          {ref.source}
                        </a>
                      </p>
                    </blockquote>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="py-20 bg-[#FFFBF5]">
        <div className="max-w-4xl mx-auto px-4">
          <h2 className="text-3xl font-bold text-center text-gray-900 mb-12">How It Works</h2>
          <div className="grid md:grid-cols-3 gap-8">
            <div className="text-center">
              <div className="size-14 bg-lumi-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
                <span className="text-2xl font-bold text-lumi-600">1</span>
              </div>
              <h4 className="text-lg font-semibold text-gray-900 mb-2">Upload</h4>
              <p className="text-gray-600 text-sm">Upload any lesson - PDF, Word, or text. AI extracts and structures the content automatically.</p>
            </div>
            <div className="text-center">
              <div className="size-14 bg-green-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
                <span className="text-2xl font-bold text-green-600">2</span>
              </div>
              <h4 className="text-lg font-semibold text-gray-900 mb-2">Adapt</h4>
              <p className="text-gray-600 text-sm">One click generates 6 research-backed adaptations with AI narration and word-level audio sync.</p>
            </div>
            <div className="text-center">
              <div className="size-14 bg-purple-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
                <span className="text-2xl font-bold text-purple-600">3</span>
              </div>
              <h4 className="text-lg font-semibold text-gray-900 mb-2">Deliver</h4>
              <p className="text-gray-600 text-sm">Students receive lessons styled for their profile - on any device, even offline, with progress tracking.</p>
            </div>
          </div>
        </div>
      </section>

      {/* Ethics */}
      <section className="py-20">
        <div className="max-w-4xl mx-auto px-4 text-center">
          <h2 className="text-3xl font-bold text-gray-900 mb-8">Ethics First</h2>
          <div className="grid md:grid-cols-2 gap-6 text-left">
            <div className="bg-green-50 rounded-xl p-6">
              <h4 className="font-semibold text-green-800 mb-2">Human-in-the-Loop</h4>
              <p className="text-green-700 text-sm">Every AI adaptation requires teacher review and approval. No content reaches students without human oversight.</p>
            </div>
            <div className="bg-lumi-50 rounded-xl p-6">
              <h4 className="font-semibold text-lumi-800 mb-2">Full Audit Trail</h4>
              <p className="text-lumi-700 text-sm">Every prompt, response, and action is logged. Complete transparency for bias review and accountability.</p>
            </div>
            <div className="bg-purple-50 rounded-xl p-6">
              <h4 className="font-semibold text-purple-800 mb-2">GDPR/FERPA Compliant</h4>
              <p className="text-purple-700 text-sm">Full data export and right-to-erasure built in. Student data isolated by school with row-level permissions.</p>
            </div>
            <div className="bg-amber-50 rounded-xl p-6">
              <h4 className="font-semibold text-amber-800 mb-2">No Training on Student Data</h4>
              <p className="text-amber-700 text-sm">Student content is never used to train AI models. Your data stays under your school's control.</p>
            </div>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-20 bg-gray-900 text-white">
        <div className="max-w-3xl mx-auto px-4 text-center">
          <h2 className="text-3xl font-bold mb-4">Ready to transform your classroom?</h2>
          <p className="text-gray-400 mb-8">Set up Lumi in under 2 minutes. No credit card required.</p>
          <Link to={ctaLink} className="inline-block bg-lumi-500 text-white px-10 py-4 rounded-xl text-lg font-medium hover:bg-lumi-600 shadow-lg shadow-lumi-900/30 transition">
            {needsSetup ? 'Start Setup' : 'Sign In'}
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-8 bg-[#FFFBF5] text-center text-sm text-gray-500">
        <p>Lumi &mdash; Adaptive Learning Platform for Inclusive Education</p>
        <p className="mt-1">Every lesson, adapted for every learner</p>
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

  // Student portal lives on a separate origin (different vite dev server / port).
  const studentPortalUrl =
    typeof window !== 'undefined'
      ? `${window.location.protocol}//${window.location.hostname}:5174`
      : 'http://localhost:5174';

  return (
    <div className="bg-amber-50 border-b border-amber-200">
      <div className="max-w-6xl mx-auto px-4 py-5">
        <div className="flex flex-col md:flex-row gap-4 items-stretch">
          <div className="md:w-48 flex md:flex-col items-start gap-2 md:gap-1">
            <span className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-wide bg-amber-200 text-amber-900 px-2 py-0.5 rounded-full">
              <span className="size-1.5 rounded-full bg-amber-700" /> Demo
            </span>
            <h2 className="text-base font-semibold text-amber-900 leading-tight">
              Read-only demo. Try logging in:
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1">
            <div className="bg-white rounded-xl border border-amber-200 p-4">
              <p className="text-xs font-bold uppercase tracking-wide text-amber-700">Teacher portal</p>
              <p className="text-sm font-mono text-gray-900 mt-1">
                <span className="text-gray-500">email:</span> l.bukai@alnooris.com
              </p>
              <p className="text-sm font-mono text-gray-900">
                <span className="text-gray-500">pass:</span> demo1234
              </p>
              <Link
                to="/app/login"
                className="inline-block mt-2 text-sm bg-lumi-500 text-white px-3 py-1.5 rounded-lg font-semibold hover:bg-lumi-600 transition"
              >
                Open teacher login →
              </Link>
            </div>
            <div className="bg-white rounded-xl border border-amber-200 p-4">
              <p className="text-xs font-bold uppercase tracking-wide text-amber-700">Student portal</p>
              <p className="text-sm font-mono text-gray-900 mt-1">
                <span className="text-gray-500">code:</span> ALNOOR-001
              </p>
              <p className="text-sm font-mono text-gray-900">
                <span className="text-gray-500">PIN:</span> 1234
              </p>
              <a
                href={studentPortalUrl}
                className="inline-block mt-2 text-sm bg-lumi-500 text-white px-3 py-1.5 rounded-lg font-semibold hover:bg-lumi-600 transition"
              >
                Open student portal →
              </a>
            </div>
          </div>
        </div>
        {/* Source-code CTA - sits right under the demo cards */}
        <div className="mt-4 grid sm:grid-cols-[1fr_auto] items-center gap-3 bg-gray-900 text-white rounded-xl p-4">
          <div className="flex items-center gap-3">
            <Github className="h-6 w-6 shrink-0" aria-hidden="true" />
            <div>
              <p className="text-sm font-semibold leading-tight">Open source on GitHub</p>
              <p className="text-xs text-gray-300 mt-0.5">
                New lessons, students, and accounts are disabled in this demo.
                Clone the repo to run your own copy with real AI keys.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 sm:flex-nowrap">
            <a
              href="https://github.com/mhd12e/lumi"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 bg-white text-gray-900 px-3 py-2 rounded-lg text-sm font-semibold hover:bg-gray-100 transition"
            >
              <Github className="h-4 w-4" aria-hidden="true" /> View source
            </a>
            <a
              href="https://github.com/mhd12e/lumi"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 bg-amber-400 text-gray-900 px-3 py-2 rounded-lg text-sm font-semibold hover:bg-amber-300 transition"
            >
              <Star className="h-4 w-4 fill-current" aria-hidden="true" /> Star us
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
