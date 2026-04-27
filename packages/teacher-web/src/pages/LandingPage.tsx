import { useState, useEffect, useRef, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { useAuthStore } from '../stores/auth.store';
import { BookOpen, Focus, LayoutList, Languages, Eye, Ear } from 'lucide-react';

// ─── Sample text for live demos ─────────────────────────────────────────────
const ORIGINAL_TEXT = `Photosynthesis is the complex biological process through which green plants, algae, and certain bacteria convert light energy — usually from the sun — into chemical energy stored in glucose. This remarkable transformation occurs primarily in the chloroplasts, tiny organelles that contain the green pigment chlorophyll. The process can be summarized by the equation: 6CO₂ + 6H₂O + light energy → C₆H₁₂O₆ + 6O₂. In essence, plants "eat" sunlight and "breathe out" the very oxygen we depend on — a perfect example of nature's elegant engineering.`;

const DYSLEXIA_TEXT = `Plants make their own food.\nThey use sunlight to do this.\n\nThis is called photosynthesis.\nIt happens in plant cells.\n\nA part called the chloroplast does the work.\nChlorophyll is the green color inside it.\n\nPlants take in water and carbon dioxide.\nThey use light to turn these into sugar.\nThey also make oxygen we breathe.`;

const ADHD_TEXT = `**What you need to know:**\n\nPhotosynthesis is how plants make food from sunlight. Here's the key:\n\n• Plants capture sunlight using chlorophyll (the green pigment)\n• They combine CO₂ from air + water from soil\n• Result: glucose (energy!) + oxygen (what we breathe)\n\nThink of it like a recipe: sunlight + water + CO₂ = plant food + oxygen.`;

const AUTISM_TEXT = `**In this section, you will learn 1 thing:**\n1. What photosynthesis is and how it works.\n\nPhotosynthesis is a process. It is not a choice a plant makes. It is a chemical reaction.\n\nHere are the exact steps:\n1. The plant takes in carbon dioxide from the air\n2. The plant absorbs water from the soil\n3. Chlorophyll in the chloroplast captures light energy\n4. These combine to produce glucose and oxygen\n\nNote: The phrase "plants eat sunlight" is a metaphor. Plants do not eat. They convert light energy into chemical energy.`;

const ESL_TEXT = `Plants make food from sunlight. This process is called photosynthesis.\n\nPhotosynthesis happens inside the plant cell. A small part called the chloroplast does this work.\n\nThe plant needs three things:\n• Carbon dioxide (CO₂) — a gas in the air\n• Water (H₂O) — from the soil\n• Sunlight — energy from the sun\n\nThe plant makes two things:\n• Glucose — a sugar the plant uses for energy\n• Oxygen — the gas that humans breathe`;

const VISUAL_TEXT = `Section: Photosynthesis — How Plants Make Food\n\nThis section has 3 parts.\n\nPart 1: What is photosynthesis?\nPhotosynthesis is the process plants use to convert light energy into chemical energy stored as glucose.\n\nPart 2: Where does it happen?\nIt happens in chloroplasts, which are small structures inside plant cells. They contain chlorophyll, a green pigment that captures light.\n\nPart 3: The chemical process\nThe equation is: carbon dioxide plus water plus light energy produces glucose plus oxygen. Six molecules of CO2 combine with six molecules of water to produce one molecule of glucose and six molecules of oxygen.`;

const HEARING_TEXT = `**Photosynthesis: How Plants Make Food**\n\nKey Steps (Visual Diagram):\n\n[Sun icon] → Light energy enters the leaf\n[Leaf icon] → Chloroplast captures the light\n[Water drop] → Water absorbed from roots\n[Air icon] → CO₂ taken from air\n[Arrow down] → Chemical reaction occurs\n[Sugar cube] → Glucose produced (plant food)\n[O₂ bubble] → Oxygen released\n\nKey Formula:\n6CO₂ + 6H₂O + light → C₆H₁₂O₆ + 6O₂`;

type ProfileKey = 'DYSLEXIA' | 'ADHD' | 'AUTISM' | 'ESL' | 'VISUAL' | 'HEARING';

const DEMO_TEXTS: Record<ProfileKey, string> = {
  DYSLEXIA: DYSLEXIA_TEXT,
  ADHD: ADHD_TEXT,
  AUTISM: AUTISM_TEXT,
  ESL: ESL_TEXT,
  VISUAL: VISUAL_TEXT,
  HEARING: HEARING_TEXT,
};

const DEMO_STYLES: Record<ProfileKey, React.CSSProperties> = {
  DYSLEXIA: { fontFamily: "'OpenDyslexic', sans-serif", fontSize: '18px', lineHeight: '1.8', letterSpacing: '0.05em', background: '#FBF0D9', color: '#1a1a1a', padding: '24px', borderRadius: '12px', maxWidth: '60ch' },
  ADHD: { fontFamily: 'Inter, sans-serif', fontSize: '16px', lineHeight: '1.6', background: '#ffffff', color: '#1f2937', padding: '24px', borderRadius: '12px', border: '1px solid #e5e7eb' },
  AUTISM: { fontFamily: 'Inter, sans-serif', fontSize: '16px', lineHeight: '1.7', background: '#f8f9fa', color: '#374151', padding: '24px', borderRadius: '12px' },
  ESL: { fontFamily: "'Noto Sans', Inter, sans-serif", fontSize: '16px', lineHeight: '1.7', background: '#ffffff', color: '#1f2937', padding: '24px', borderRadius: '12px', border: '1px solid #d1fae5' },
  VISUAL: { fontFamily: 'Inter, sans-serif', fontSize: '24px', lineHeight: '1.8', letterSpacing: '0.02em', background: '#000000', color: '#ffffff', padding: '24px', borderRadius: '12px' },
  HEARING: { fontFamily: 'Inter, sans-serif', fontSize: '16px', lineHeight: '1.7', background: '#ffffff', color: '#1f2937', padding: '24px', borderRadius: '12px', border: '1px solid #ccfbf1' },
};

// ─── Profile data ────────────────────────────────────────────────────────────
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
    what: 'A neurological condition affecting reading due to difficulties with phonological processing — the ability to recognize and manipulate the sounds in language.',
    challenge: 'Standard text is visually overwhelming. Long sentences lose comprehension. Complex vocabulary obscures meaning even when the student understands the concept.',
    approach: [
      'Maximum 12 words per sentence — active voice only',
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
    what: 'Attention-Deficit/Hyperactivity Disorder affects executive function — the brain\'s ability to regulate attention, manage impulses, and organize tasks.',
    challenge: 'Long, unbroken content causes attention fatigue. Students lose track of where they are, miss key points, and can\'t sustain focus without engagement cues.',
    approach: [
      'Content chunked into 150-200 word segments (3-5 minute reads)',
      'Each chunk ends with a checkpoint question to maintain engagement',
      'Visual progress bar showing percentage completed',
      'Clean interface — minimal distractions, one chunk visible at a time',
      'Dense prose converted to bulleted lists',
    ],
    research: [
      { quote: 'Behavioral and organizational classroom interventions are among the most effective non-pharmacological approaches for improving academic functioning in children with ADHD.', source: 'DuPaul et al. (2020), Journal of the American Academy of Child & Adolescent Psychiatry', url: 'https://www.jaacap.org/article/S0890-8567(20)31333-2/fulltext' },
      { quote: 'There is strong support for the Daily Report Card and structured behavioral classroom interventions for children with ADHD experiencing classroom-based impairment.', source: 'Harrison et al. (2019), Review of Educational Research', url: 'https://journals.sagepub.com/doi/abs/10.3102/0034654319857038' },
      { quote: 'Tasks can be divided into more manageable chunks, which helps students stay focused throughout the session.', source: 'CDC, ADHD in the Classroom Guidelines', url: 'https://www.cdc.gov/adhd/treatment/classroom.html' },
    ],
  },
  {
    key: 'AUTISM',
    name: 'Autism Spectrum',
    color: '#7c3aed',
    bgColor: '#ede9fe',
    icon: 'Structure',
    prevalence: '1 in 36 children (CDC, 2023)',
    what: 'Autism Spectrum Disorder affects social communication and information processing. Many autistic students think literally and prefer predictable structure.',
    challenge: 'Idioms, metaphors, and sarcasm cause confusion. Implicit social context is missed. Unpredictable layouts and sensory overload impede learning.',
    approach: [
      'All idioms and metaphors flagged and rewritten with literal explanations',
      'Explicit structure: "In this lesson, you will learn 3 things..."',
      'Predictable layout — same structure every lesson',
      'Muted color palette — no bright reds or sudden animations',
      'Lesson preview card showing duration, topics, and what to expect',
    ],
    research: [
      { quote: 'Figurative language processing impairments in autism have been widely demonstrated and have been considered a defining feature of autism... individuals with ASD tend to interpret speech literally, not taking context into account.', source: 'Kalandadze et al. (2018), Meta-analytic Review, SAGE Journals', url: 'https://journals.sagepub.com/doi/10.1177/1362361316668652' },
      { quote: 'Children with ASD experience notable difficulties in text comprehension at the morphosyntactic and pragmatic levels, despite achieving receptive vocabulary and nonverbal cognitive scores comparable to typically developing peers.', source: 'Kritsotakis & Morfidi (2025), SAGE Journals', url: 'https://journals.sagepub.com/doi/10.1177/23969415251371544' },
      { quote: 'Cognitive flexibility, the process of switching between literal and conveyed meanings of figurative expressions, can be extremely challenging for autistic individuals.', source: 'Lampri (2024), Autism Research, Wiley', url: 'https://onlinelibrary.wiley.com/doi/full/10.1002/aur.3069' },
    ],
  },
  {
    key: 'ESL',
    name: 'ESL / EAL',
    color: '#059669',
    bgColor: '#d1fae5',
    icon: 'Lang',
    prevalence: '10.3% of US public school students',
    what: 'English as a Second/Additional Language students understand concepts but struggle with English vocabulary, grammar, and cultural references.',
    challenge: 'Complex grammar obscures subject knowledge. Cultural references are meaningless. Students can\'t demonstrate understanding because the language — not the content — is the barrier.',
    approach: [
      'Simplified grammar: one idea per sentence, present tense, active voice',
      'All subject terms preserved but defined in a bilingual glossary',
      'Cultural references explained or replaced with universal equivalents',
      'Click any word for instant definition (L1 translation ready)',
      'Supports Arabic, Spanish, Mandarin, Hindi, French, Urdu, Tagalog',
    ],
    research: [
      { quote: 'We acquire language when we understand messages, when we receive comprehensible input... we move from i to i+1 by understanding input that contains i+1.', source: 'Krashen (1982), Principles and Practice in Second Language Acquisition', url: 'https://www.sdkrashen.com/content/books/principles_and_practice.pdf' },
      { quote: 'Sustained engagement with level-appropriate reading materials has been associated with gains in vocabulary, grammatical accuracy, and fluency.', source: 'Krashen (2003), The Case for Comprehensible Input', url: 'https://www.sdkrashen.com/content/articles/case_for_comprehensible_input.pdf' },
      { quote: 'Meaningful language growth depends on learners detecting and acting on affordances rather than merely processing simplified input.', source: 'Mahmoudi & Gruba (2024), PMC', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC12577063/' },
    ],
  },
  {
    key: 'VISUAL',
    name: 'Visual Impairment',
    color: '#dc2626',
    bgColor: '#fee2e2',
    icon: 'Eye',
    prevalence: '2.2 billion people globally (WHO)',
    what: 'Low vision or blindness requires content that is fully accessible through screen readers, keyboard navigation, and high-contrast visual presentation.',
    challenge: 'Images without descriptions are invisible. Charts convey nothing. Low contrast text is unreadable. Information conveyed by color alone is lost.',
    approach: [
      'AI-generated detailed alt-text for every image and diagram',
      'WCAG AAA compliance: 7:1 contrast ratio minimum',
      'Minimum 24px font, user-scalable to 48px',
      'Full audio narration available for every lesson',
      'Complete keyboard navigation and screen-reader optimization',
    ],
    research: [
      { quote: 'The visual presentation of text and images of text has a contrast ratio of at least 7:1, except for large text, incidental, or logotypes.', source: 'W3C, WCAG 2.2 Level AAA — Success Criterion 1.4.6', url: 'https://www.w3.org/TR/WCAG22/' },
      { quote: 'Screen readers are crucial for people with visual impairments and help them interact with technology by interpreting on-screen content into speech or Braille.', source: 'Vispero — How Screen Readers Support Accessibility', url: 'https://vispero.com/resources/how-screen-readers-and-magnifiers-support-accessibility-compliance/' },
      { quote: 'For people with low vision, magnifiers are crucial tools that transform small text and graphics into perceivable content.', source: 'WebAIM, Screen Reader User Survey', url: 'https://webaim.org/projects/screenreadersurvey10/' },
    ],
  },
  {
    key: 'HEARING',
    name: 'Hearing Impairment',
    color: '#0d9488',
    bgColor: '#ccfbf1',
    icon: 'Visual',
    prevalence: '34 million children worldwide (WHO)',
    what: 'Deaf or hard-of-hearing students need visual-first content with text alternatives for any audio and strong visual hierarchy.',
    challenge: 'Audio-dependent content is inaccessible. Phonetic explanations are meaningless. Without captions and transcripts, entire lessons are lost.',
    approach: [
      'All audio content automatically transcribed and captioned',
      'Visual-first layout with strong hierarchy: icons, bold terms, numbered steps',
      'No information conveyed by audio alone',
      'Sign language resource links (BSL, ASL, Arabic Sign Language)',
      'Icon glossary for abstract concepts',
    ],
    research: [
      { quote: 'Deaf students are no more likely than hearing students to be visual learners and are no stronger in their visual skills and habits than their verbal skills and habits.', source: 'Marschark et al. (2017), "Don\'t Assume Deaf Students are Visual Learners," PMC', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5362161/' },
      { quote: 'Two factors correlated with reading achievement were ASL fluency and exposure to print... an emphasis on visual language development as a path to successful reading acquisition may serve as a better model.', source: 'Strong & Prinz (1997), via NIFDI', url: 'https://www.nifdi.org/resources/hempenstall-blog/756-teaching-reading-to-students-who-are-deaf-and-hard-of-hearing.html' },
      { quote: 'Closed captions play a pivotal role in learners\' content retention and comprehension. However, captions alone are insufficient — they do not account for the visual aspects crucial for learning outcomes.', source: 'Liu et al. (2024), Redesigning Educational Videos for DHH Learners', url: 'https://arxiv.org/html/2410.00196' },
    ],
  },
];

// ─── Glossary data per profile ────────────────────────────────────────────────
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
  AUTISM: [
    { term: '"plants eat sunlight"', definition: 'This is a metaphor. Plants do not eat. They convert light energy into chemical energy through a process.' },
    { term: 'photosynthesis', definition: 'A chemical reaction where light energy is converted to glucose. It is not a choice.' },
  ],
  ESL: [
    { term: 'photosynthesis', definition: 'the process plants use to make food from light' },
    { term: 'glucose', definition: 'a type of sugar that gives the plant energy' },
    { term: 'chloroplast', definition: 'a small part inside a plant cell that makes energy' },
  ],
  VISUAL: [
    { term: 'chloroplast', definition: 'small structures inside plant cells that contain chlorophyll' },
  ],
  HEARING: [],
};

const DEMO_CHECKPOINT: { question: string; options: string[]; answer: string } = {
  question: 'What does a plant produce during photosynthesis?',
  options: ['Only water', 'Glucose and oxygen', 'Carbon dioxide', 'Chlorophyll'],
  answer: 'Glucose and oxygen',
};

// ─── DemoViewer — mini lesson viewer that mirrors the real student experience ─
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
    if (profile === 'HEARING') return;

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
      // Keep last word highlighted — don't reset to -1
      if (animRef.current) cancelAnimationFrame(animRef.current);
    };
    audioRef.current.play().then(() => {
      setSpeaking(true);
      animRef.current = requestAnimationFrame(tick);
    }).catch(() => {});
  }, [speaking, profile, adhdChunk, tick]);

  // Render text with proper markdown, word highlighting, and click-to-define
  // ElevenLabs alignment is 1:1 with the text — direct index matching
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
          const isGloss = (profile === 'DYSLEXIA' || profile === 'ESL') &&
            glossary.some((g) => g.term.toLowerCase().includes(clean) && clean.length > 2);

          wordSpans.push(
            <span
              key={`${li}-${wordSpans.length}`}
              onClick={(e) => {
                if ((profile === 'DYSLEXIA' || profile === 'ESL') && clean.length > 2) {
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
                cursor: (profile === 'DYSLEXIA' || profile === 'ESL') ? 'pointer' : undefined,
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
        {/* Audio button — only for profiles that use TTS */}
        {profile !== 'HEARING' && (
          <button
            onClick={handleSpeak}
            aria-label={speaking ? 'Pause audio narration' : 'Play audio narration'}
            className="flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-full transition hover:opacity-80"
            style={{ backgroundColor: profileData.color, color: 'white' }}
          >
            {speaking ? '\u23F8 Pause' : '\u25B6 Listen'}
          </button>
        )}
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
        <div className="mx-5 mb-4 rounded-lg p-3" style={{ backgroundColor: profileData.color + '12' }}>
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
        <div className="mx-5 mb-4 rounded-lg border-2 p-3" style={{ borderColor: profileData.color + '40' }}>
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
                  className="w-full text-left px-3 py-2 rounded-lg text-xs transition"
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
            className="text-xs px-3 py-1.5 rounded-lg border disabled:opacity-30"
            style={{ borderColor: profileData.color, color: profileData.color }}
          >
            Previous
          </button>
          <button
            onClick={() => { if (audioRef.current) audioRef.current.pause(); setSpeaking(false); setWordIdx(-1); setAdhdChunk((v) => Math.min(adhdChunks.length - 1, v + 1)); }}
            disabled={adhdChunk >= adhdChunks.length - 1}
            className="text-xs px-3 py-1.5 rounded-lg text-white disabled:opacity-30"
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
              {profile === 'ESL' ? 'Translation available in student portal' : 'Click a dotted word for its definition'}
            </p>
          )}
          <button onClick={() => setClickedWord(null)} className="text-xs text-gray-400 mt-2">Close</button>
        </div>
      )}
    </div>
  );
}

// ─── Component ───────────────────────────────────────────────────────────────
export function LandingPage() {
  const { needsSetup, checkSetupStatus } = useAuthStore();
  const [activeProfile, setActiveProfile] = useState<ProfileKey>('DYSLEXIA');

  useEffect(() => { checkSetupStatus(); }, []);

  const ctaLink = needsSetup ? '/app/setup' : '/app/login';

  return (
    <div className="min-h-dvh bg-white">
      {/* ── Nav ── */}
      <nav className="sticky top-0 z-10 bg-white/90 backdrop-blur border-b border-gray-100">
        <div className="max-w-6xl mx-auto px-4 py-3 flex justify-between items-center">
          <span className="flex items-center gap-2"><img src="/logo.png" alt="Lumi" className="h-8 w-8 rounded-lg" /><span className="text-xl font-bold text-lumi-700">Lumi</span></span>
          <div className="flex gap-3">
            <a href="#research" className="text-sm text-gray-600 px-3 py-2 hover:bg-gray-100 rounded-lg transition">Research</a>
            <a href="#demo" className="text-sm text-gray-600 px-3 py-2 hover:bg-gray-100 rounded-lg transition">Try It</a>
            <Link to={ctaLink} className="text-sm bg-lumi-500 text-white px-4 py-2 rounded-lg hover:bg-lumi-600 transition">Get Started</Link>
          </div>
        </div>
      </nav>

      {/* ── Hero ── */}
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

      {/* ── Live Demo ── */}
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

          {/* Side-by-side: Original → Adapted viewer */}
          <div className="grid md:grid-cols-2 gap-6 max-w-5xl mx-auto items-start">
            {/* Original */}
            <div>
              <p className="text-sm font-medium text-gray-500 mb-2 uppercase">Original Lesson</p>
              <div className="bg-white rounded-xl border p-6 text-gray-700 text-sm leading-relaxed">
                <h3 className="font-semibold text-gray-900 mb-3">Photosynthesis</h3>
                {ORIGINAL_TEXT}
              </div>
            </div>

            {/* Adapted — rich interactive viewer */}
            <div>
              <p className="text-sm font-medium uppercase mb-2" style={{ color: PROFILES.find((p) => p.key === activeProfile)!.color }}>
                Student View — {PROFILES.find((p) => p.key === activeProfile)!.name}
              </p>
              <DemoViewer profile={activeProfile} />
            </div>
          </div>
        </div>
      </section>

      {/* ── Research-backed profiles ── */}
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
                    {profile.key === 'AUTISM' && <LayoutList size={28} style={{ color: profile.color }} />}
                    {profile.key === 'ESL' && <Languages size={28} style={{ color: profile.color }} />}
                    {profile.key === 'VISUAL' && <Eye size={28} style={{ color: profile.color }} />}
                    {profile.key === 'HEARING' && <Ear size={28} style={{ color: profile.color }} />}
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
                    {profile.approach.map((item, i) => {
                      const icons: Record<ProfileKey, string[]> = {
                        DYSLEXIA: ['\u270F\uFE0F', '\uD83D\uDDA5\uFE0F', '\uD83D\uDCD6', '\uD83D\uDD0A', '\uD83D\uDC46'],
                        ADHD: ['\u2702\uFE0F', '\u2753', '\uD83D\uDCCA', '\u2728', '\uD83D\uDCDD'],
                        AUTISM: ['\uD83D\uDCA1', '\uD83D\uDCCF', '\uD83D\uDD04', '\uD83C\uDFA8', '\uD83D\uDCC4'],
                        ESL: ['\u270D\uFE0F', '\uD83D\uDCD7', '\uD83C\uDF0D', '\uD83D\uDC46', '\uD83C\uDF10'],
                        VISUAL: ['\uD83D\uDDBC\uFE0F', '\uD83D\uDD32', '\uD83D\uDD20', '\uD83D\uDD0A', '\u2328\uFE0F'],
                        HEARING: ['\uD83D\uDCDD', '\uD83D\uDC41\uFE0F', '\uD83D\uDEAB', '\uD83E\uDD1F', '\uD83C\uDFAD'],
                      };
                      return (
                      <li key={i} className="flex gap-3 text-sm text-gray-700 items-start">
                        <span className="shrink-0 text-base mt-0.5">{icons[profile.key]?.[i] || '\u2713'}</span>
                        {item}
                      </li>
                      );
                    })}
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

      {/* ── How it works ── */}
      <section className="py-20 bg-[#FFFBF5]">
        <div className="max-w-4xl mx-auto px-4">
          <h2 className="text-3xl font-bold text-center text-gray-900 mb-12">How It Works</h2>
          <div className="grid md:grid-cols-3 gap-8">
            <div className="text-center">
              <div className="size-14 bg-lumi-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
                <span className="text-2xl font-bold text-lumi-600">1</span>
              </div>
              <h4 className="text-lg font-semibold text-gray-900 mb-2">Upload</h4>
              <p className="text-gray-600 text-sm">Upload any lesson — PDF, Word, or text. AI extracts and structures the content automatically.</p>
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
              <p className="text-gray-600 text-sm">Students receive lessons styled for their profile — on any device, even offline, with progress tracking.</p>
            </div>
          </div>
        </div>
      </section>

      {/* ── Ethics ── */}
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

      {/* ── CTA ── */}
      <section className="py-20 bg-gray-900 text-white">
        <div className="max-w-3xl mx-auto px-4 text-center">
          <h2 className="text-3xl font-bold mb-4">Ready to transform your classroom?</h2>
          <p className="text-gray-400 mb-8">Set up Lumi in under 2 minutes. No credit card required.</p>
          <Link to={ctaLink} className="inline-block bg-lumi-500 text-white px-10 py-4 rounded-xl text-lg font-medium hover:bg-lumi-600 shadow-lg shadow-lumi-900/30 transition">
            {needsSetup ? 'Start Setup' : 'Sign In'}
          </Link>
        </div>
      </section>

      {/* ── Footer ── */}
      <footer className="py-8 bg-[#FFFBF5] text-center text-sm text-gray-500">
        <p>Lumi &mdash; Adaptive Learning Platform for Inclusive Education</p>
        <p className="mt-1">Every lesson, adapted for every learner</p>
      </footer>
    </div>
  );
}
