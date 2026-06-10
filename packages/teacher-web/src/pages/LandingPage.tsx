import { useState, useEffect, useRef, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { useAuthStore } from '../stores/auth.store';
import {
  BookOpen, Focus, CheckCircle2, Github, ArrowRight, Upload, Sparkles, Send,
  ShieldCheck, FileSearch, ScrollText, Lock as LockIcon,
  Volume2, MousePointerClick, Lightbulb, Image as ImageIcon, Timer, Eye,
  Headphones, Languages, Layers, ChevronDown, Mail, X as XIcon,
  Users, Zap, Mic,
} from 'lucide-react';
import { Card } from '../components/ui/Card';
import { VideoTour } from '../components/VideoTour';

const CONTACT_EMAIL = 'mhd12@devlix.org';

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
  DYSLEXIA: { fontFamily: "'OpenDyslexic', sans-serif", fontSize: '17px', lineHeight: '1.8', letterSpacing: '0.04em', background: '#FBF0D9', color: '#1a1a1a', borderRadius: '12px', maxWidth: '60ch' },
  ADHD:     { fontFamily: 'Inter, sans-serif',          fontSize: '15px', lineHeight: '1.6', background: '#ffffff', color: '#1f2937', borderRadius: '12px', border: '1px solid #e5e7eb' },
};

// Profile data
const PROFILES: {
  key: ProfileKey;
  name: string;
  color: string;
  bgColor: string;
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
    prevalence: '15–20% of the population',
    what: 'A neurological condition affecting reading due to difficulties with phonological processing - the ability to recognize and manipulate the sounds in language.',
    challenge: 'Standard text is visually overwhelming. Long sentences lose comprehension. Complex vocabulary obscures meaning even when the student understands the concept.',
    approach: [
      'Maximum 12 words per sentence, active voice only',
      'OpenDyslexic font on cream (#FBF0D9) to reduce contrast fatigue',
      'Syllable-broken glossary (pho-to-syn-the-sis) with click-to-define + Pexels imagery',
      'Word-synced narration via ElevenLabs alignment',
      'Click any word for pronunciation, definition, and an image',
    ],
    research: [
      { quote: 'Dyslexia is a specific learning disability that is neurobiological in origin. It is characterized by difficulties with accurate and/or fluent word recognition and by poor spelling and decoding abilities. These difficulties typically result from a deficit in the phonological component of language.', source: 'International Dyslexia Association (IDA), Definition of Dyslexia', url: 'https://dyslexiaida.org/definition-of-dyslexia/' },
      { quote: 'Readers reported the OpenDyslexic font was easier for them to read, leading to less reading anxiety… font choice does have an impact on readability for individuals with dyslexia, with sans serif, monospaced, and roman font types showing increased reading performance.', source: 'Wery & Diliberto (2017), Annals of Dyslexia', url: 'https://link.springer.com/article/10.1007/s11881-016-0127-1' },
      { quote: 'Children with dyslexia can be helped by specific interventions… earlier intervention is more effective than waiting until 2nd or 3rd grade.', source: 'Shaywitz et al., Yale Center for Dyslexia & Creativity', url: 'https://dyslexia.yale.edu/resources/parents/school-strategies/the-vocabulary-of-dyslexia-diagnosis-and-treatment/' },
    ],
  },
  {
    key: 'ADHD',
    name: 'ADHD',
    color: '#2563eb',
    bgColor: '#dbeafe',
    prevalence: '9.8% of children ages 3–17',
    what: "Attention-Deficit/Hyperactivity Disorder affects executive function - the brain's ability to regulate attention, manage impulses, and organize tasks.",
    challenge: "Long, unbroken content causes attention fatigue. Students lose track of where they are, miss key points, and can't sustain focus without engagement cues.",
    approach: [
      'Content chunked into 150–200 word segments (3–5 min reads)',
      'Each section ends with a voice-narrated Quick Check (3 tries + hints)',
      'Pomodoro timer drag-anywhere, server-persisted across refresh',
      'Visual progress bar; one chunk visible at a time',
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
    { term: 'chloroplast',    definition: 'chlo-ro-plast: the part of a plant cell that makes food from light' },
    { term: 'chlorophyll',    definition: 'chlo-ro-phyll: the green color in plants that captures sunlight' },
  ],
  ADHD: [
    { term: 'photosynthesis', definition: 'the process plants use to make food from sunlight' },
    { term: 'chlorophyll',    definition: 'green pigment that captures light energy' },
  ],
};

const DEMO_CHECKPOINT: { question: string; options: string[]; answer: string; hints: [string, string] } = {
  question: 'What does a plant produce during photosynthesis?',
  options: ['Only water', 'Glucose and oxygen', 'Carbon dioxide', 'Chlorophyll'],
  answer: 'Glucose and oxygen',
  hints: [
    'Re-read the last bullet - it lists the two things a plant produces.',
    'Plants give off the air we breathe + a sugar they store as energy.',
  ],
};

// Resolve the student portal URL. In production it's set via env; in dev we
// fall back to localhost:5174 which is the student Vite dev server port.
function getStudentPortalUrl(): string {
  const envUrl = (import.meta.env.VITE_STUDENT_PORTAL_URL ?? '').toString().trim();
  if (envUrl) return envUrl;
  if (typeof window !== 'undefined') {
    return `${window.location.protocol}//${window.location.hostname}:5174`;
  }
  return 'http://localhost:5174';
}

// ─────────────────────────────────────────────────────────────────────────
// DemoViewer - interactive mini lesson with the new audio + speaker affordances
// ─────────────────────────────────────────────────────────────────────────
function DemoViewer({ profile }: { profile: ProfileKey }) {
  const [speaking, setSpeaking] = useState(false);
  const [wordIdx, setWordIdx] = useState(-1);
  const [adhdChunk, setAdhdChunk] = useState(0);
  const [clickedWord, setClickedWord] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Quick Check state (per-question 3 tries + progressive hints)
  const [attempts, setAttempts] = useState<('correct' | 'wrong')[]>([]);
  const [wrongChoices, setWrongChoices] = useState<string[]>([]);
  const wrongCount = attempts.filter((a) => a === 'wrong').length;
  const locked = attempts.some((a) => a === 'correct') || wrongCount >= 3;
  const hintLevel = Math.min(Math.max(wrongCount - 1, 0), 1);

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
    setAdhdChunk(0);
    setClickedWord(null);
    setAlignment([]);
    setAttempts([]);
    setWrongChoices([]);
  }, [profile]);

  // Close word popup on outside click
  useEffect(() => {
    const handler = () => setClickedWord(null);
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  // Audio playback with word-level alignment
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const animRef = useRef<number>();
  const [alignment, setAlignment] = useState<{ word: string; start: number; end: number }[]>([]);
  const [allAlignments, setAllAlignments] = useState<any>(null);

  useEffect(() => {
    fetch('/demo-audio/alignments.json')
      .then((r) => r.json())
      .then(setAllAlignments)
      .catch(() => {});
  }, []);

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

  const audioSrc = profile === 'ADHD'
    ? `/demo-audio/adhd-chunk-${adhdChunk}.mp3`
    : `/demo-audio/${profile.toLowerCase()}.mp3`;

  const playFromTime = useCallback((from = 0) => {
    if (!audioRef.current) audioRef.current = new Audio(audioSrc);
    else if (audioRef.current.src.indexOf(audioSrc) === -1) audioRef.current.src = audioSrc;
    audioRef.current.onended = () => {
      setSpeaking(false);
      if (animRef.current) cancelAnimationFrame(animRef.current);
    };
    try { audioRef.current.currentTime = from; } catch {}
    audioRef.current.play().then(() => {
      setSpeaking(true);
      if (animRef.current) cancelAnimationFrame(animRef.current);
      animRef.current = requestAnimationFrame(tick);
    }).catch(() => {});
  }, [audioSrc, tick]);

  const handleSpeak = useCallback(() => {
    if (speaking && audioRef.current) {
      audioRef.current.pause();
      setSpeaking(false);
      if (animRef.current) cancelAnimationFrame(animRef.current);
      return;
    }
    playFromTime(0);
  }, [speaking, playFromTime]);

  // Render text with word-level highlighting + per-line speaker icons.
  // Each visible line in the source maps to a row with a left gutter that
  // holds an opacity-0 speaker; group-hover reveals it. Click → seek the
  // narration audio to that line's first word and play.
  const renderText = (content: string) => {
    const lines = content.split('\n');
    let globalWIdx = 0;

    return lines.map((line, li) => {
      const trimmed = line.trim();
      if (trimmed === '') return <div key={li} className="h-3" />;

      const isBullet = /^[•\-\d+\.]/.test(trimmed);
      const bulletMatch = trimmed.match(/^([•\-]|\d+\.)\s*/);
      const bulletPrefix = bulletMatch ? bulletMatch[0] : '';
      const contentStr = isBullet ? trimmed.slice(bulletPrefix.length) : trimmed;

      // Parse bold spans
      const contentParts: { text: string; bold: boolean }[] = [];
      let lIdx = 0;
      const boldRegex = /\*\*(.+?)\*\*/g;
      let m;
      while ((m = boldRegex.exec(contentStr)) !== null) {
        if (m.index > lIdx) contentParts.push({ text: contentStr.slice(lIdx, m.index), bold: false });
        contentParts.push({ text: m[1], bold: true });
        lIdx = m.index + m[0].length;
      }
      if (lIdx < contentStr.length) contentParts.push({ text: contentStr.slice(lIdx), bold: false });
      if (contentParts.length === 0) contentParts.push({ text: contentStr, bold: false });

      // Record the FIRST word's index for the speaker icon's seek target.
      const lineFirstWord = globalWIdx;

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
                cursor: profile === 'DYSLEXIA' && clean.length > 2 ? 'pointer' : undefined,
              }}
            >
              {w}
            </span>
          );
        }
      }

      const seekTime = alignment[lineFirstWord]?.start;
      const onSeek = typeof seekTime === 'number'
        ? () => playFromTime(seekTime)
        : null;

      return (
        <div key={li} className="group relative pr-8 mb-1">
          {isBullet ? (
            <div className="flex gap-2 items-start">
              <span className="shrink-0 mt-0.5" style={{ color: profileData.color }}>
                {bulletPrefix.includes('•') || bulletPrefix.includes('-') ? '•' : bulletPrefix}
              </span>
              <span>{wordSpans}</span>
            </div>
          ) : (
            <span>{wordSpans}</span>
          )}
          {onSeek && (
            <button
              type="button"
              onClick={onSeek}
              aria-label="Play from this line"
              title="Play from here"
              className="absolute right-0 top-0 inline-flex h-6 w-6 items-center justify-center rounded-md opacity-0 group-hover:opacity-100 focus-visible:opacity-100 hover:bg-black/5 transition-opacity"
              style={{ color: profileData.color }}
            >
              <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      );
    });
  };

  // ADHD chunks
  const adhdChunks = profile === 'ADHD' ? text.split('\n\n').filter((c) => c.trim()) : [];

  // Quick Check handler - mirrors production: locks options on use, wrong
  // attempts reveal progressive hints, third wrong reveals the answer.
  const onAnswer = (opt: string) => {
    if (locked || wrongChoices.includes(opt)) return;
    const correct = opt === DEMO_CHECKPOINT.answer;
    setAttempts((prev) => [...prev, correct ? 'correct' : 'wrong']);
    if (!correct) setWrongChoices((prev) => [...prev, opt]);
  };

  // Word click popup
  const glossaryMatch = clickedWord ? glossary.find((g) =>
    g.term.toLowerCase().includes(clickedWord) || clickedWord.includes(g.term.toLowerCase().split(' ')[0])
  ) : null;

  const dotStates: Array<'idle' | 'correct' | 'wrong'> = [0, 1, 2].map((slot) => {
    const a = attempts[slot];
    return a === 'correct' ? 'correct' : a === 'wrong' ? 'wrong' : 'idle';
  });

  return (
    <div ref={containerRef} className="rounded-xl overflow-hidden shadow-lg relative" style={{ ...style, padding: 0 }}>
      {/* Profile badge + Listen */}
      <div className="px-5 pt-4 pb-2 flex items-center justify-between" style={{ background: style.background, color: style.color }}>
        <span className="text-xs font-medium px-2.5 py-1 rounded-full" style={{ backgroundColor: profileData.color + '25', color: profileData.color }}>
          {profileData.name}-adapted
        </span>
        <button
          onClick={handleSpeak}
          aria-label={speaking ? 'Pause audio narration' : 'Play audio narration'}
          className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full transition hover:opacity-90"
          style={{ backgroundColor: profileData.color, color: 'white' }}
        >
          {speaking ? '⏸ Pause' : '▶ Listen'}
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
        <h3 className="font-bold text-lg mb-3 pr-8 relative group" style={{ color: profileData.color }}>
          Photosynthesis
          <button
            type="button"
            onClick={() => playFromTime(0)}
            aria-label="Play from heading"
            className="absolute right-0 top-0 inline-flex h-6 w-6 items-center justify-center rounded-md opacity-0 group-hover:opacity-100 focus-visible:opacity-100 hover:bg-black/5 transition-opacity"
            style={{ color: profileData.color }}
          >
            <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </h3>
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
            <p key={i} className="text-xs mb-0.5" style={{ color: style.color, opacity: 0.85 }}>
              <strong>{g.term}:</strong> {g.definition}
            </p>
          ))}
        </div>
      )}

      {/* ADHD Quick Check - full production-style: 3 tries, dots, hints */}
      {profile === 'ADHD' && adhdChunk === adhdChunks.length - 1 && (
        <div className="mx-5 mb-4 rounded-xl border-2 p-3" style={{ borderColor: profileData.color + '40' }}>
          <div className="flex items-center justify-between mb-2">
            <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: profileData.color }}>
              Quick Check
            </p>
            {/* try indicator dots */}
            <div className="flex items-center gap-1">
              {dotStates.map((kind, i) => (
                <span
                  key={i}
                  className="inline-flex h-3 w-3 items-center justify-center rounded-full"
                  style={{
                    backgroundColor: kind === 'correct' ? '#22c55e' : kind === 'wrong' ? '#ef4444' : 'transparent',
                    border: kind === 'idle' ? '1.5px solid #d1d5db' : 'none',
                  }}
                />
              ))}
            </div>
          </div>
          <p className="text-sm font-medium mb-2">{DEMO_CHECKPOINT.question}</p>
          <div className="space-y-1.5">
            {DEMO_CHECKPOINT.options.map((opt) => {
              const isCorrect = opt === DEMO_CHECKPOINT.answer;
              const wasTriedWrong = wrongChoices.includes(opt);
              const showAsCorrect = locked && isCorrect;
              const disabled = locked || wasTriedWrong;
              let bg = 'rgba(128,128,128,0.06)';
              let border = 'rgba(128,128,128,0.2)';
              if (showAsCorrect) { bg = '#dcfce7'; border = '#22c55e'; }
              else if (wasTriedWrong) { bg = '#fee2e2'; border = '#ef4444'; }
              return (
                <button
                  key={opt}
                  onClick={() => onAnswer(opt)}
                  disabled={disabled}
                  className="w-full text-left px-3 py-2 rounded-xl text-xs transition disabled:cursor-not-allowed"
                  style={{
                    background: bg,
                    border: '1px solid ' + border,
                    opacity: wasTriedWrong ? 0.7 : 1,
                    textDecoration: wasTriedWrong ? 'line-through' : 'none',
                  }}
                >
                  {opt}
                </button>
              );
            })}
          </div>
          {/* Progressive hint after first wrong */}
          {wrongCount >= 1 && !locked && (
            <div className="mt-2 flex items-start gap-2 rounded-lg border p-2" style={{ borderColor: profileData.color + '55', backgroundColor: profileData.color + '0d' }}>
              <Lightbulb className="mt-0.5 h-3.5 w-3.5 flex-none" style={{ color: profileData.color }} />
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: profileData.color }}>
                  {hintLevel === 0 ? 'Hint' : 'Bigger hint'}
                </p>
                <p className="text-xs mt-0.5" style={{ color: style.color, opacity: 0.85 }}>
                  {DEMO_CHECKPOINT.hints[hintLevel]}
                </p>
              </div>
            </div>
          )}
          {locked && (
            <p className={`text-xs mt-2 font-semibold`} style={{ color: attempts.includes('correct') ? '#16a34a' : '#dc2626' }}>
              {attempts.includes('correct') ? 'Nice - locked in!' : `The answer was: ${DEMO_CHECKPOINT.answer}`}
            </p>
          )}
          <p className="text-[10px] mt-2 opacity-60">
            In the live demo each question is voice-narrated, with progressive voice hints + reveal.
          </p>
        </div>
      )}

      {/* ADHD navigation */}
      {profile === 'ADHD' && adhdChunks.length > 1 && (
        <div className="px-5 pb-4 flex justify-between">
          <button
            onClick={() => { if (audioRef.current) audioRef.current.pause(); setSpeaking(false); setWordIdx(-1); setAdhdChunk((v) => Math.max(0, v - 1)); setAttempts([]); setWrongChoices([]); }}
            disabled={adhdChunk === 0}
            className="text-xs px-3 py-1.5 rounded-xl border disabled:opacity-30"
            style={{ borderColor: profileData.color, color: profileData.color }}
          >
            Previous
          </button>
          <button
            onClick={() => { if (audioRef.current) audioRef.current.pause(); setSpeaking(false); setWordIdx(-1); setAdhdChunk((v) => Math.min(adhdChunks.length - 1, v + 1)); setAttempts([]); setWrongChoices([]); }}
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
            <p className="text-sm text-gray-500 italic">Click a dotted word for its definition.</p>
          )}
          <button onClick={() => setClickedWord(null)} className="text-xs text-gray-400 mt-2">Close</button>
        </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────
// Page
// ─────────────────────────────────────────────────────────────────────────
export function LandingPage() {
  const { needsSetup, checkSetupStatus } = useAuthStore();
  const [activeProfile, setActiveProfile] = useState<ProfileKey>('DYSLEXIA');
  const [subscribePlan, setSubscribePlan] = useState<string | null>(null);
  const [billingPeriod, setBillingPeriod] = useState<'monthly' | 'annual'>('annual');
  const studentUrl = getStudentPortalUrl();

  useEffect(() => { checkSetupStatus(); }, []);

  const teacherLink = needsSetup ? '/app/setup' : '/app/login';

  return (
    <div className="min-h-dvh bg-surface">
      {/* Top nav - minimal. Primary CTA is the student demo. */}
      <nav className="sticky top-0 z-nav border-b border-line bg-surface/85 backdrop-blur supports-[backdrop-filter]:bg-surface/70">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <span className="flex items-center gap-2 font-semibold text-ink-primary">
            <img src="/logo.png" alt="" className="h-7 w-7 rounded-md" />
            <span className="text-base tracking-tight">Lumi</span>
            <span className="hidden text-xs font-medium text-ink-muted sm:inline">
              · Adaptive learning
            </span>
          </span>
          <div className="flex items-center gap-1">
            <a href="#features" className="hidden rounded-md px-3 py-1.5 text-sm text-ink-muted hover:bg-surface-muted hover:text-ink-primary transition-colors md:inline">What's inside</a>
            <a href="#pricing"  className="hidden rounded-md px-3 py-1.5 text-sm text-ink-muted hover:bg-surface-muted hover:text-ink-primary transition-colors md:inline">Pricing</a>
            <a href="#research" className="hidden rounded-md px-3 py-1.5 text-sm text-ink-muted hover:bg-surface-muted hover:text-ink-primary transition-colors md:inline">Research</a>
            <Link to={teacherLink} className="hidden rounded-md px-3 py-1.5 text-xs text-ink-subtle hover:text-ink-muted transition-colors lg:inline">
              Teacher / school
            </Link>
            <a href={studentUrl} className="btn btn-sm btn-primary">
              Try free
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </div>
        </div>
      </nav>

      {/* Hero - student CTA front and center */}
      <header className="relative overflow-hidden border-b border-line bg-gradient-to-b from-lumi-50/70 via-surface to-surface">
        <div className="mx-auto grid max-w-6xl gap-12 px-4 py-16 sm:px-6 lg:grid-cols-[1.15fr_1fr] lg:gap-16 lg:px-8 lg:py-24">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-lumi-200 bg-lumi-50 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-lumi-700">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              For UAE parents · Built by the Al Noor Innovators
            </span>
            <h1 className="mt-5 text-4xl font-semibold tracking-tight text-ink-primary md:text-5xl lg:text-6xl">
              A lesson built for{' '}
              <span className="bg-gradient-to-r from-lumi-600 to-lumi-400 bg-clip-text text-transparent">your child</span>
            </h1>
            <p className="mt-5 max-w-xl text-lg text-ink-muted">
              If your child has dyslexia, ADHD, or both, every classroom lesson can be
              rebuilt around how they actually learn. Word-synced narration. Voice-narrated
              Quick Checks. Glossary with images. Focus mode. In under sixty seconds.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
              <a
                href={studentUrl}
                className="group inline-flex h-12 items-center justify-center gap-2 rounded-full bg-lumi-500 px-6 text-base font-bold text-white shadow-elevated transition-colors hover:bg-lumi-600 active:bg-lumi-700"
              >
                Start 14-day free trial
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </a>
              <a
                href="#demo"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-muted hover:text-ink-primary"
              >
                or see the live demo
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </div>

            <p className="mt-3 text-xs font-medium text-ink-subtle">
              No credit card required. Cancel anytime.
            </p>

            {/* Demo-student picker: parents can try the actual experience as
                Yousef (dyslexia + ADHD) or one of the other demo profiles. */}
            <StudentPicker className="mt-6" />
          </div>

          {/* Hero stat panel */}
          <aside className="relative">
            <div className="grid h-full grid-cols-2 gap-3">
              {[
                { Icon: Users,      stat: '1 in 5',    label: 'children learn differently',     source: 'CDC + Yale CDC' },
                { Icon: Zap,        stat: '< 60s',     label: 'to rebuild any lesson for them', source: 'AI-adapted, end-to-end' },
                { Icon: Mic,        stat: '14 days',   label: 'free trial, no card required',   source: 'Then AED 1,098 / month' },
                { Icon: Lightbulb,  stat: '6+ / day',  label: 'lessons, every school day',      source: 'Unlimited daily use' },
              ].map((s, i) => (
                <Card
                  key={i}
                  className={`p-5 ${i % 3 === 0 ? 'bg-gradient-to-br from-lumi-50 to-surface' : ''}`}
                >
                  <div className="mb-2 inline-flex h-9 w-9 items-center justify-center rounded-lg bg-lumi-50 text-lumi-700">
                    <s.Icon className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <p className="text-3xl font-bold text-lumi-600">{s.stat}</p>
                  <p className="mt-1 text-sm font-medium text-ink-primary">{s.label}</p>
                  <p className="mt-0.5 text-xs text-ink-subtle">{s.source}</p>
                </Card>
              ))}
            </div>
          </aside>
        </div>

        {/* Partner / origin strip - Al Noor International School + Safe AI
            Cup 2026 logos side-by-side, with team attribution beneath. */}
        <div className="mx-auto max-w-6xl px-4 pb-12 sm:px-6 lg:px-8">
          <div className="border-t border-line/60 pt-8">
            <div className="mx-auto flex max-w-md items-center justify-center gap-8 sm:gap-12">
              <a
                href="https://safeaicup.com"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Safe AI Cup 2026"
                className="opacity-80 transition-opacity hover:opacity-100"
              >
                <img
                  src="/logos/safeaicup.png"
                  alt="Safe AI Cup 2026"
                  className="h-12 w-auto sm:h-14"
                />
              </a>
              <span className="h-10 w-px bg-line" aria-hidden="true" />
              <img
                src="/logos/alnoor.png"
                alt="Al Noor International School"
                className="h-12 w-auto opacity-80 sm:h-14"
              />
            </div>
            <p className="mt-4 text-center text-xs font-semibold uppercase tracking-wider text-ink-muted">
              Built by the Al Noor Innovators Team
            </p>
          </div>
        </div>
      </header>

      {/* Video tour - first thing after the hero. Big play-button hero so
          attention catches before judges scroll further. */}
      <section className="border-b border-line py-16 sm:py-20">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-bold uppercase tracking-wider text-lumi-700">2-minute walkthrough</p>
            <h2 className="mt-2 text-3xl font-semibold tracking-tight text-ink-primary sm:text-4xl">
              See exactly what your child sees
            </h2>
            <p className="mt-3 text-base text-ink-muted">
              From sign-in to a voice-narrated Quick Check, the full experience in one take.
            </p>
          </div>

          <div className="mt-10">
            <VideoTour src="/demo-video/saas.mp4" title="Lumi product tour" />
            <p className="mt-3 text-center text-xs text-ink-subtle">
              Hover for controls · Click for fullscreen ·{' '}
              <a href={studentUrl} className="font-semibold text-lumi-600 hover:text-lumi-700 hover:underline">
                or try it yourself →
              </a>
            </p>
          </div>
        </div>
      </section>

      {/* Live demo */}
      <section id="demo" className="border-b border-line bg-surface-subtle py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-bold uppercase tracking-wider text-lumi-700">Live preview</p>
            <h2 className="mt-2 text-3xl font-semibold tracking-tight text-ink-primary sm:text-4xl">
              The same lesson, rebuilt for how your child reads
            </h2>
            <p className="mt-3 text-base text-ink-muted">
              Hover any line for a play-from-here speaker. Click dotted words for definitions.
              Pick a profile to see how the same Photosynthesis chapter changes.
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
          <div className="mx-auto mt-8 grid max-w-5xl items-start gap-6 md:grid-cols-2">
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-muted">Original lesson</p>
              <Card padded className="text-sm leading-relaxed text-ink-secondary">
                <h3 className="mb-3 font-semibold text-ink-primary">Photosynthesis</h3>
                {ORIGINAL_TEXT}
              </Card>
            </div>
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-muted">
                Student view - {PROFILES.find((p) => p.key === activeProfile)!.name}
              </p>
              <DemoViewer profile={activeProfile} />
            </div>
          </div>

          <div className="mx-auto mt-8 max-w-3xl text-center">
            <p className="text-sm text-ink-muted">
              This is a simplified preview. The full version inside the trial has voice-narrated Quick Checks,
              per-sentence audio seek, AI-generated lesson images, glossary photos, and a draggable Pomodoro.
            </p>
            <a
              href={studentUrl}
              className="mt-3 inline-flex items-center gap-2 rounded-full bg-ink-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-ink-secondary"
            >
              Try the real experience
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </a>
          </div>
        </div>
      </section>

      {/* What's inside - dense feature grid */}
      <section id="features" className="border-b border-line py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-bold uppercase tracking-wider text-lumi-700">What's inside</p>
            <h2 className="mt-2 text-3xl font-semibold tracking-tight text-ink-primary sm:text-4xl">
              Every detail engineered for accessible learning
            </h2>
            <p className="mt-3 text-base text-ink-muted">
              Twelve features your child gets from day one. Every one of them is shipping in the demo today, not a roadmap promise.
            </p>
          </div>

          <div className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => (
              <Card key={f.title} padded className="h-full">
                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 flex-none items-center justify-center rounded-lg bg-lumi-50 text-lumi-700">
                    <f.Icon className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <h4 className="text-sm font-semibold text-ink-primary">{f.title}</h4>
                    <p className="mt-1 text-sm text-ink-secondary">{f.body}</p>
                  </div>
                </div>
              </Card>
            ))}
          </div>

          <div className="mt-10 flex justify-center">
            <a
              href={studentUrl}
              className="inline-flex items-center gap-2 rounded-full bg-lumi-500 px-6 py-3 text-sm font-bold text-white shadow-elevated hover:bg-lumi-600"
            >
              Start 14-day free trial
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </a>
          </div>
        </div>
      </section>

      {/* Pricing - B2C per-child plans + 14-day free trial */}
      <section id="pricing" className="border-b border-line bg-surface-subtle py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-bold uppercase tracking-wider text-lumi-700">Pricing</p>
            <h2 className="mt-2 text-3xl font-semibold tracking-tight text-ink-primary sm:text-4xl">
              For families, not procurement committees
            </h2>
            <p className="mt-3 text-base text-ink-muted">
              Per-child pricing. Every plan starts with a 14-day free trial. No card required.
              Every plan starts with a 30-day free pilot. No card required.
            </p>
            <div className="mt-5 flex justify-center">
              <span className="inline-flex items-center gap-2 rounded-full border border-success-500/40 bg-success-50 px-3 py-1 text-xs font-bold text-success-700">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                14 days free · Cancel anytime · No card required
              </span>
            </div>

            {/* Monthly / Annual toggle. On its own block row beneath the pilot
                pill (was inline-flex, which let them wrap onto one line at
                wider viewports). Annual gives ~17% off (2 months free) - the
                badge swaps to a white-on-dark pill when annual is active so
                it stays legible against the dark button background. */}
            <div className="mt-6 flex justify-center">
              <div className="inline-flex items-center rounded-full border border-line bg-surface p-1 shadow-card">
                <button
                  type="button"
                  onClick={() => setBillingPeriod('monthly')}
                  aria-pressed={billingPeriod === 'monthly'}
                  className={[
                    'rounded-full px-5 py-2 text-sm font-bold transition-colors',
                    billingPeriod === 'monthly'
                      ? 'bg-ink-primary text-white shadow-card'
                      : 'text-ink-muted hover:text-ink-primary',
                  ].join(' ')}
                >
                  Monthly
                </button>
                <button
                  type="button"
                  onClick={() => setBillingPeriod('annual')}
                  aria-pressed={billingPeriod === 'annual'}
                  className={[
                    'inline-flex items-center gap-2 rounded-full px-5 py-2 text-sm font-bold transition-colors',
                    billingPeriod === 'annual'
                      ? 'bg-ink-primary text-white shadow-card'
                      : 'text-ink-muted hover:text-ink-primary',
                  ].join(' ')}
                >
                  Annual
                  <span className={[
                    'rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ring-1',
                    billingPeriod === 'annual'
                      ? 'bg-white text-success-700 ring-success-500/30'
                      : 'bg-success-500 text-white ring-success-600/40',
                  ].join(' ')}>
                    Save 17%
                  </span>
                </button>
              </div>
            </div>
          </div>

          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {PRICING_TIERS.map((tier) => {
              const featured = tier.featured;
              const isCustom = !!tier.priceLabel;
              // Annual = ~2 months free → 5/6 of the monthly rate, rounded.
              const monthlyEffective = isCustom
                ? null
                : billingPeriod === 'annual'
                  ? Math.round(((tier.priceMonthly ?? 0) * 10) / 12)
                  : (tier.priceMonthly ?? 0);
              const annualTotal = isCustom ? null : (tier.priceMonthly ?? 0) * 10;
              return (
                <div
                  key={tier.name}
                  className={[
                    'relative flex flex-col rounded-2xl bg-surface p-6 transition-all',
                    featured
                      ? 'border-2 border-lumi-500 shadow-elevated lg:-mt-3 lg:mb-3'
                      : 'border border-line shadow-card',
                  ].join(' ')}
                >
                  {featured && (
                    <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-lumi-500 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-white shadow-card">
                      Recommended
                    </span>
                  )}

                  <div className="mb-4">
                    <h3 className="text-lg font-bold text-ink-primary">{tier.name}</h3>
                    <p className="mt-1 text-xs text-ink-muted">{tier.tagline}</p>
                  </div>

                  <div className="mb-5 min-h-[5rem]">
                    {isCustom ? (
                      <>
                        <p className="text-3xl font-extrabold text-ink-primary">{tier.priceLabel}</p>
                        {tier.priceSub && (
                          <p className="mt-0.5 text-xs text-ink-subtle">{tier.priceSub}</p>
                        )}
                      </>
                    ) : (
                      <>
                        <p className="flex items-baseline gap-1">
                          <span className="text-3xl font-extrabold text-ink-primary">${monthlyEffective}</span>
                          <span className="text-sm font-medium text-ink-muted">/mo</span>
                        </p>
                        <p className="mt-0.5 text-xs text-ink-subtle">
                          {billingPeriod === 'annual'
                            ? <>Billed <span className="font-semibold text-ink-secondary">${annualTotal?.toLocaleString()}/yr</span> · 2 months free</>
                            : <>Billed monthly · {tier.priceSub}</>
                          }
                        </p>
                      </>
                    )}
                  </div>

                  <ul className="mb-6 flex-1 space-y-2.5">
                    {tier.features.map((f) => (
                      <li key={f} className="flex items-start gap-2 text-sm text-ink-secondary">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 flex-none text-lumi-500" aria-hidden="true" />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>

                  <button
                    type="button"
                    onClick={() => setSubscribePlan(tier.name)}
                    className={[
                      'inline-flex h-11 w-full items-center justify-center gap-1.5 rounded-full text-sm font-bold transition-colors',
                      featured
                        ? 'bg-lumi-500 text-white hover:bg-lumi-600 active:bg-lumi-700'
                        : 'bg-ink-primary text-white hover:bg-ink-secondary',
                    ].join(' ')}
                  >
                    {tier.cta}
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              );
            })}
          </div>

          <p className="mt-8 text-center text-xs text-ink-muted">
            Prices in USD · {billingPeriod === 'annual' ? 'Billed annually · 2 months free' : 'Billed monthly · switch to annual to save 17%'} · Cancel anytime ·{' '}
            <a href={`mailto:${CONTACT_EMAIL}`} className="font-semibold text-lumi-600 hover:text-lumi-700 hover:underline">
              Tutors and centres: talk to us
            </a>
          </p>

          {/* Pricing-rationale PDF link. Substantial doc (13 pages) so a
              head of inclusion can take it into a procurement meeting. */}
          <div className="mt-8 flex justify-center">
            <a
              href="/pricing/lumi-pricing-2026.pdf"
              target="_blank"
              rel="noopener noreferrer"
              className="group inline-flex items-center gap-3 rounded-2xl border-2 border-line bg-surface px-5 py-3 transition-all hover:border-lumi-300 hover:shadow-elevated"
            >
              <span className="inline-flex h-10 w-10 flex-none items-center justify-center rounded-lg bg-lumi-50 text-lumi-700">
                <FileSearch className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="text-left">
                <span className="block text-sm font-bold text-ink-primary">
                  Parent brochure with full cost transparency (PDF)
                </span>
                <span className="block text-xs text-ink-muted">
                  Real per-lesson cost range ($0.48 to $8.10), per-plan margin math, our 30% operating-margin floor, technical sustainability commitment
                </span>
              </span>
              <ArrowRight className="h-4 w-4 text-ink-muted transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
            </a>
          </div>
        </div>
      </section>

      {/* Research-backed profiles */}
      <section id="research" className="border-b border-line bg-surface-subtle py-16 sm:py-20">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-bold uppercase tracking-wider text-lumi-700">Research</p>
            <h2 className="mt-2 text-3xl font-semibold tracking-tight text-ink-primary sm:text-4xl">Every rule is sourced</h2>
            <p className="mt-3 text-base text-ink-muted">
              Adaptation rules come from peer-reviewed work in education science, cognitive psychology, linguistics, and accessibility studies.
            </p>
          </div>

          <div className="mt-12 space-y-12">
            {PROFILES.map((profile) => (
              <article key={profile.key} id={`profile-${profile.key.toLowerCase()}`}>
                <div className="mb-5 flex items-center gap-4">
                  <div className="flex h-11 w-11 flex-none items-center justify-center rounded-lg bg-lumi-50 text-lumi-700">
                    {profile.key === 'DYSLEXIA' && <BookOpen className="h-5 w-5" aria-hidden="true" />}
                    {profile.key === 'ADHD' && <Focus className="h-5 w-5" aria-hidden="true" />}
                  </div>
                  <div>
                    <h3 className="text-xl font-semibold text-ink-primary">{profile.name}</h3>
                    <p className="text-sm text-ink-muted">Affects {profile.prevalence}</p>
                  </div>
                </div>

                <div className="grid gap-3 md:grid-cols-2">
                  <Card padded>
                    <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-lumi-700">What is it?</p>
                    <p className="text-sm text-ink-secondary">{profile.what}</p>
                  </Card>
                  <Card padded className="bg-surface">
                    <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-ink-muted">Learning challenge</p>
                    <p className="text-sm text-ink-secondary">{profile.challenge}</p>
                  </Card>
                </div>

                <Card padded className="mt-3">
                  <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-lumi-700">How Lumi adapts</p>
                  <ul className="grid gap-2 sm:grid-cols-2">
                    {profile.approach.map((item, i) => (
                      <li key={i} className="flex items-start gap-2.5 text-sm text-ink-secondary">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 flex-none text-lumi-500" aria-hidden="true" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </Card>

                <details className="group mt-3 rounded-xl border border-line bg-surface">
                  <summary className="flex cursor-pointer items-center justify-between gap-2 px-4 py-3 text-xs font-semibold uppercase tracking-wide text-ink-muted">
                    Supporting research ({profile.research.length} sources)
                    <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" aria-hidden="true" />
                  </summary>
                  <div className="space-y-3 px-4 pb-4">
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
                </details>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* How it works - compact */}
      <section className="border-b border-line py-16 sm:py-20">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-bold uppercase tracking-wider text-lumi-700">Workflow</p>
            <h2 className="mt-2 text-3xl font-semibold tracking-tight text-ink-primary sm:text-4xl">How a lesson reaches a student</h2>
          </div>
          <div className="mt-10 grid gap-4 md:grid-cols-3">
            {[
              { Icon: Upload,   title: 'Upload',  body: 'Drop a PDF, Word doc, or text. The pipeline parses, structures, and stores the original.' },
              { Icon: Sparkles, title: 'Adapt',   body: 'One click generates a per-profile adaptation with images, glossary, narration MP3s, and Quick Checks.' },
              { Icon: Send,     title: 'Deliver', body: "Students open the lesson and Lumi serves their profile's variant - works offline once cached." },
            ].map((step, i) => (
              <Card key={step.title} padded>
                <div className="mb-3 flex items-center gap-3">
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

      {/* Ethics - compact 4-up */}
      <section className="border-b border-line bg-surface-subtle py-16 sm:py-20">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-bold uppercase tracking-wider text-lumi-700">Ethics</p>
            <h2 className="mt-2 text-3xl font-semibold tracking-tight text-ink-primary sm:text-4xl">Built so a school can defend it</h2>
          </div>
          <div className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { Icon: ShieldCheck, title: 'Human-in-the-loop',     body: 'Every adaptation requires teacher review before students see it.' },
              { Icon: ScrollText,  title: 'Full audit trail',      body: 'Every prompt, response, and edit is logged.' },
              { Icon: FileSearch,  title: 'GDPR / FERPA compliant',body: 'Data export + right-to-erasure. School-scoped row-level permissions.' },
              { Icon: LockIcon,    title: 'No training on student data', body: "Student content never trains AI models." },
            ].map((item) => (
              <Card key={item.title} padded className="h-full">
                <div className="mb-2 inline-flex h-8 w-8 items-center justify-center rounded-md bg-lumi-50 text-lumi-700">
                  <item.Icon className="h-4 w-4" aria-hidden="true" />
                </div>
                <h4 className="text-sm font-semibold text-ink-primary">{item.title}</h4>
                <p className="mt-1 text-sm text-ink-secondary">{item.body}</p>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Final CTA - full-width, student-first */}
      <section className="relative overflow-hidden bg-ink-primary py-20 text-white sm:py-24">
        <div className="absolute inset-0 bg-gradient-to-br from-lumi-600/30 via-transparent to-transparent" aria-hidden="true" />
        <div className="relative mx-auto max-w-4xl px-4 text-center sm:px-6 lg:px-8">
          <p className="text-xs font-bold uppercase tracking-wider text-lumi-200">14-day free trial</p>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl md:text-5xl">
            Try it as your child would.
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-base text-white/75 sm:text-lg">
            Three demo profiles, one for each common learning pattern. Open the one closest to
            your child, run a complete lesson, hear the narration. No card, nothing saved.
          </p>

          <StudentPicker className="mt-10 mx-auto max-w-3xl" dark />

          <p className="mt-8 text-sm text-white/60">
            Run a school or learning centre?{' '}
            <Link to={teacherLink} className="font-medium text-white underline-offset-4 hover:underline">
              Teacher / school login
            </Link>
          </p>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-surface py-10 text-center text-sm text-ink-muted">
        <div className="mx-auto max-w-3xl px-4">
          <p>Lumi - Adaptive learning platform for inclusive education</p>
          <p className="mt-1 text-xs text-ink-subtle">Built for Safe AI Cup 2026 · Every lesson, adapted for every learner.</p>
          <a
            href="https://github.com/mhd12e/lumi"
            target="_blank"
            rel="noopener noreferrer"
            className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted hover:text-ink-primary"
          >
            <Github className="h-3.5 w-3.5" aria-hidden="true" />
            github.com/mhd12e/lumi
          </a>
        </div>
      </footer>

      <SubscribeDialog plan={subscribePlan} onClose={() => setSubscribePlan(null)} />
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────
// SubscribeDialog - honest "we can't take card payments yet" modal
// ─────────────────────────────────────────────────────────────────────────
function SubscribeDialog({ plan, onClose }: { plan: string | null; onClose: () => void }) {
  const open = plan !== null;

  // Lock body scroll + Escape to close while open.
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  const mailto = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(
    `Lumi free trial - ${plan} plan`,
  )}&body=${encodeURIComponent(
    `Hi Mohamed,\n\nI'd like to start a 14-day free trial of Lumi on the "${plan}" plan.\n\nMy name: \nChild's first name: \nChild's grade: \nLearning profile (dyslexia / ADHD / both / not sure): \n\nThanks!`,
  )}`;

  return (
    <div
      className="fixed inset-0 z-modal flex items-center justify-center p-4 bg-black/40 animate-fade-in"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="subscribe-title"
        className="w-full max-w-md card-elevated p-6 animate-slide-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 mb-4">
          <div className="flex items-start gap-3 min-w-0">
            <span className="inline-flex h-10 w-10 flex-none items-center justify-center rounded-xl bg-gradient-to-br from-lumi-100 to-lumi-50 text-lumi-700 ring-1 ring-lumi-500/30">
              <Mail className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2 id="subscribe-title" className="text-base font-bold text-ink-primary">
                One last step before checkout
              </h2>
              <p className="mt-0.5 text-xs font-medium text-ink-muted">
                {plan} plan · 14-day free trial waiting
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="flex-none -mt-1 -mr-1 inline-flex h-8 w-8 items-center justify-center rounded-md text-ink-muted hover:text-ink-primary hover:bg-surface-muted transition-colors"
          >
            <XIcon className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-3 text-sm leading-relaxed text-ink-secondary">
          <p>
            Lumi is pre-launch. Our business isn't registered yet, so we
            can't process card payments through the site today.
          </p>
          <p>
            Email us with your child's first name and grade. We'll open your{' '}
            <span className="font-semibold text-ink-primary">14-day free trial</span>{' '}
            of the <span className="font-semibold text-ink-primary">{plan}</span> plan
            within one business day. No card. No commitment.
          </p>
          <a
            href={`mailto:${CONTACT_EMAIL}`}
            className="block rounded-lg border border-line bg-surface-muted px-4 py-3 font-mono text-sm font-semibold text-ink-primary hover:bg-surface transition-colors"
          >
            {CONTACT_EMAIL}
          </a>
        </div>

        <div className="mt-6 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="btn btn-md btn-secondary"
          >
            Close
          </button>
          <a
            href={mailto}
            className="btn btn-md btn-primary"
          >
            <Mail className="h-4 w-4" aria-hidden="true" />
            Email us
          </a>
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────
// Pricing tier data - UAE B2C consumer plans (per-child)
// ─────────────────────────────────────────────────────────────────────────
const PRICING_TIERS: {
  name: string;
  tagline: string;
  priceMonthly?: number;
  priceLabel?: string;
  priceSub?: string;
  cta: string;
  featured?: boolean;
  features: string[];
}[] = [
  {
    name: 'Free trial',
    tagline: '14 days, full features, no card required.',
    priceLabel: 'Free',
    priceSub: '14 days · 1 child · no commitment',
    cta: 'Start free trial',
    features: [
      '1 child',
      'Unlimited lessons during the trial',
      'Full per-lesson adaptation',
      'Word-synced narration + voice Quick Checks',
      'Click-to-define glossary + auto images',
      'All profiles (dyslexia, ADHD, dual)',
      'Parent dashboard',
      'No card required',
    ],
  },
  {
    name: 'Solo',
    tagline: 'All-day learning for one child.',
    priceMonthly: 299,
    priceSub: '~AED 1,098 / month · less than 2 tutor sessions',
    cta: 'Start subscription',
    features: [
      '1 child',
      'Unlimited daily lessons (6+ per day, every school day)',
      'Per-child IEP-aware adaptation',
      'Word-synced narration + voice Quick Checks',
      'Click-to-define glossary + AI-generated images',
      'Pomodoro timer for ADHD focus',
      'Parent dashboard + monthly progress reports',
      'Email support',
    ],
  },
  {
    name: 'Family',
    tagline: 'All-day learning for up to 3 children.',
    priceMonthly: 699,
    priceSub: '~AED 2,568 / month · AED 856 per child',
    cta: 'Start subscription',
    featured: true,
    features: [
      'Up to 3 children',
      'Unlimited daily lessons per child',
      'Each child gets their own profile and pace',
      'Two parent accounts (you + your partner)',
      'Family dashboard with per-child progress',
      'All Solo features for each child',
      'Priority email support',
    ],
  },
  {
    name: 'Tutoring Pro',
    tagline: 'SEN tutors, learning centres, homeschool co-ops.',
    priceMonthly: 1499,
    priceSub: '~AED 5,508 / month · scale your practice',
    cta: 'Start subscription',
    features: [
      'Up to 10 children',
      'Unlimited daily lessons per child',
      'Multi-student dashboard for tutors',
      'Per-child progress + engagement reports',
      'Custom-branded shareable progress PDFs',
      'Bulk lesson upload',
      'All Family features included',
      'Live onboarding + 24-hr support',
    ],
  },
];

// ─────────────────────────────────────────────────────────────────────────
// Features grid data
// ─────────────────────────────────────────────────────────────────────────
const FEATURES: { Icon: typeof Volume2; title: string; body: string }[] = [
  { Icon: Headphones,        title: 'Word-synced narration',        body: 'ElevenLabs MP3 + per-section alignment. Each word lights up as it\'s spoken.' },
  { Icon: Volume2,           title: 'Per-sentence speakers',        body: 'Hover any line, click the speaker, and audio seeks to that exact word.' },
  { Icon: MousePointerClick, title: 'Click-to-define',              body: 'Tap a glossary term to see a syllable-broken definition plus a Pexels image.' },
  { Icon: ImageIcon,         title: 'AI-generated lesson images',   body: 'Diagrams and visuals are generated per lesson and tagged "AI-generated".' },
  { Icon: Lightbulb,         title: 'Voice-narrated Quick Checks',  body: '3 tries per question. Wrong answers trigger progressive voice hints.' },
  { Icon: CheckCircle2,      title: 'Try-indicator dots',           body: 'Each Quick Check shows three dots that fill green/red as you go.' },
  { Icon: Layers,            title: 'Chunked sections (ADHD)',      body: 'Lessons split into 150–200 word parts with progress bar and Next/Prev.' },
  { Icon: Timer,             title: 'Drag-anywhere Pomodoro',       body: 'Server-persisted across refresh. Snaps to any corner. ADHD-default on.' },
  { Icon: Eye,               title: 'OpenDyslexic + cream theme',   body: 'Dyslexia-friendly font and low-contrast palette by default.' },
  { Icon: Languages,         title: 'Multi-tag profiles',           body: 'A student can carry both dyslexia and ADHD; both adaptations apply.' },
  { Icon: ShieldCheck,       title: 'Demo-mode lock',               body: 'Public demo is read-only. Mutations stay client-side so judges see all features without leaking state.' },
  { Icon: ScrollText,        title: 'Audit log + activity',         body: 'Teachers see every prompt, regeneration, and student interaction in the audit panel.' },
];

// ─────────────────────────────────────────────────────────────────────────
// StudentPicker - three big cards, one click → student portal at right code
// ─────────────────────────────────────────────────────────────────────────
// Yousef leads because he carries both tags - judges hitting him land on
// the full feature surface (dyslexia theme + ADHD chunking + Pomodoro
// + voice-narrated Quick Checks). The single-profile students follow.
const DEMO_STUDENTS: { code: string; name: string; tag: string; tags: ('DYSLEXIA' | 'ADHD')[] }[] = [
  { code: 'ALNOOR-003', name: 'Yousef',   tag: 'Dyslexia + ADHD',   tags: ['DYSLEXIA', 'ADHD'] },
  { code: 'ALNOOR-001', name: 'Mohamad',  tag: 'Dyslexia',          tags: ['DYSLEXIA'] },
  { code: 'ALNOOR-002', name: 'Fatima',   tag: 'ADHD',              tags: ['ADHD'] },
];

function StudentPicker({ className, dark }: { className?: string; dark?: boolean }) {
  const studentUrl = getStudentPortalUrl();
  const tagColor = (t: 'DYSLEXIA' | 'ADHD') =>
    t === 'DYSLEXIA' ? { bg: '#fef3c7', fg: '#b45309' } : { bg: '#dbeafe', fg: '#2563eb' };

  return (
    <div className={className}>
      <p className={`mb-3 text-xs font-bold uppercase tracking-wider ${dark ? 'text-lumi-200' : 'text-ink-muted'}`}>
        Pick a demo profile
      </p>
      <div className="grid gap-3 sm:grid-cols-3">
        {DEMO_STUDENTS.map((s) => (
          <a
            key={s.code}
            href={`${studentUrl}/?code=${encodeURIComponent(s.code)}`}
            className={[
              'group flex flex-col items-start gap-3 rounded-xl border p-4 text-left transition-all',
              dark
                ? 'border-white/15 bg-white/5 hover:border-lumi-300 hover:bg-white/10'
                : 'border-line bg-surface hover:border-lumi-300 hover:shadow-elevated',
            ].join(' ')}
          >
            <div className="flex w-full items-center justify-between">
              <span className={`font-mono text-xs ${dark ? 'text-white/60' : 'text-ink-subtle'}`}>{s.code}</span>
              <ArrowRight className={`h-4 w-4 transition-transform group-hover:translate-x-0.5 ${dark ? 'text-lumi-200' : 'text-lumi-500'}`} aria-hidden="true" />
            </div>
            <div>
              <p className={`text-base font-bold ${dark ? 'text-white' : 'text-ink-primary'}`}>{s.name}</p>
              <div className="mt-1 flex flex-wrap gap-1">
                {s.tags.map((t) => {
                  const c = tagColor(t);
                  return (
                    <span key={t} className="rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide" style={{ background: c.bg, color: c.fg }}>
                      {t === 'DYSLEXIA' ? 'Dyslexia' : 'ADHD'}
                    </span>
                  );
                })}
              </div>
            </div>
            <p className={`text-xs ${dark ? 'text-white/60' : 'text-ink-muted'}`}>
              PIN <span className="font-mono">1234</span>
            </p>
          </a>
        ))}
      </div>
    </div>
  );
}
