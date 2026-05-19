import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, XCircle, Lightbulb, Volume2 } from 'lucide-react';
import { Button } from './ui/Button';
import { WordClickPopover } from './WordClickPopover';
import { usePrefsStore } from '../stores/prefs.store';

export interface Checkpoint {
  question: string;
  options: string[];
  answer: string;
  /** Progressive hints: index 0 is shown after the first wrong attempt, index
   *  1 (more obvious) after the second. Legacy single `hint` is the fallback. */
  hints?: string[];
  hintAudioUrls?: string[];
  /** Legacy single-hint fields, kept for backwards compatibility. */
  hint?: string;
  hintAudioUrl?: string;
  revealAudioUrl?: string;
  questionAudioUrl?: string;
  /** Word-level timing for the question MP3 — used to drive highlighting. */
  questionAudioAlignment?: { word: string; start: number; end: number }[];
  /** Word ranges identifying the question + each option inside the alignment. */
  questionAudioStructure?: {
    question: { start: number; count: number };
    options: { start: number; count: number }[];
  };
}

type AttemptResult = 'correct' | 'wrong';

export interface CheckpointState {
  attempts: AttemptResult[];   // chronological — correct ends the run; max 3 wrongs
  wrongOptions: string[];      // options the student already tried and missed
  locked: boolean;             // locked once correct OR 3 wrongs
}

interface QuickCheckCardProps {
  checkpoints: Checkpoint[];
  storageKey: string;
  adaptationId: string;
  sectionIdx: number;
  accentColor: string;
  font: string;
  profileType: string;
  /** Bump from outside to make the card read the current question now. The
   *  parent uses this when the section audio finishes the content portion
   *  and pauses at the checkpoint intro — that's the moment the card takes
   *  over narration. */
  kick?: number;
  onStateChange?: (states: Record<number, CheckpointState>) => void;
  onCardComplete?: () => void;
  onAttempt?: (questionIdx: number, option: string, isCorrect: boolean) => void;
}

const FEEDBACK = {
  correct: [
    '/audio/feedback/correct-1.mp3',
    '/audio/feedback/correct-2.mp3',
    '/audio/feedback/correct-3.mp3',
    '/audio/feedback/correct-4.mp3',
    '/audio/feedback/correct-5.mp3',
    '/audio/feedback/correct-6.mp3',
  ],
  wrong: [
    '/audio/feedback/wrong-1.mp3',
    '/audio/feedback/wrong-2.mp3',
    '/audio/feedback/wrong-3.mp3',
    '/audio/feedback/wrong-4.mp3',
  ],
  lastTry: ['/audio/feedback/last-try-1.mp3'],
};

const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];

const EMPTY: CheckpointState = { attempts: [], wrongOptions: [], locked: false };

/** Resolve a checkpoint's hints into a normalized progressive list. Honors
 *  the new `hints[]` array first; falls back to the legacy single `hint`. */
function getHints(cp: Checkpoint | undefined): string[] {
  if (!cp) return [];
  const arr = Array.isArray(cp.hints) ? cp.hints.filter((h) => typeof h === 'string' && h.trim()) : [];
  if (arr.length > 0) return arr;
  return cp.hint && cp.hint.trim() ? [cp.hint.trim()] : [];
}

/** Audio URLs parallel to getHints(). Index N is the MP3 for hint[N]. */
function hasHintAudioAt(cp: Checkpoint | undefined, level: number): boolean {
  if (!cp) return false;
  if (Array.isArray(cp.hintAudioUrls) && cp.hintAudioUrls[level]) return true;
  // Legacy single-URL fallback applies only at level 0.
  return level === 0 && !!cp.hintAudioUrl;
}

/** Next unlocked checkpoint index, wrapping once from the start. -1 if none. */
function findNextUnlocked(
  from: number,
  list: Checkpoint[],
  snapshot: Record<number, CheckpointState>,
): number {
  for (let i = from + 1; i < list.length; i++) {
    if (!snapshot[i]?.locked) return i;
  }
  for (let i = 0; i < from; i++) {
    if (!snapshot[i]?.locked) return i;
  }
  return -1;
}

/**
 * Sequential audio queue. Plays clips back-to-back; cancellable.
 *
 * URLs that hit our auth-protected `/api/...` routes are fetched first with
 * the Authorization header, converted to a blob URL, then played. The browser
 * `<audio>` element can't carry custom headers, so a direct `src = "/api/..."`
 * would 401 every time.
 *
 * Static `/audio/feedback/*.mp3` files are public and play directly.
 */
function useAudioQueue() {
  const elRef = useRef<HTMLAudioElement | null>(null);
  const queueRef = useRef<string[]>([]);
  const playingRef = useRef(false);
  const onEndRef = useRef<(() => void) | null>(null);
  const blobCacheRef = useRef<Map<string, string>>(new Map());
  const inflightRef = useRef<Map<string, Promise<string>>>(new Map());
  const cancelRef = useRef(0); // bumped on each stop() to abort stale playNext loops

  // Eagerly create the <audio> element so consumers can subscribe to its
  // events (playing/pause/ended) BEFORE enqueue() runs — the highlight
  // tracker calls getElement() and would otherwise see null on the first
  // pass (since playNext() is async and only sets elRef inside resolveSrc()).
  if (typeof window !== 'undefined' && !elRef.current) {
    elRef.current = new Audio();
  }

  const resolveSrc = useCallback(async (url: string): Promise<string> => {
    if (!url.startsWith('/api/')) return url;
    const cached = blobCacheRef.current.get(url);
    if (cached) return cached;
    const existing = inflightRef.current.get(url);
    if (existing) return existing;
    const job = (async () => {
      const token = typeof window !== 'undefined' ? localStorage.getItem('accessToken') : null;
      const res = await fetch(url, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) throw new Error(`Audio fetch failed: ${res.status}`);
      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      blobCacheRef.current.set(url, blobUrl);
      return blobUrl;
    })();
    inflightRef.current.set(url, job);
    try {
      return await job;
    } finally {
      inflightRef.current.delete(url);
    }
  }, []);

  const playNext = useCallback(async () => {
    const ticket = cancelRef.current;
    const url = queueRef.current.shift();
    if (!url) {
      playingRef.current = false;
      const cb = onEndRef.current;
      onEndRef.current = null;
      cb?.();
      return;
    }
    let src: string;
    try {
      src = await resolveSrc(url);
    } catch {
      // Skip and try the next clip silently.
      playingRef.current = false;
      if (ticket === cancelRef.current) playNext();
      return;
    }
    if (ticket !== cancelRef.current) return; // we were stop()'d while fetching
    if (!elRef.current) elRef.current = new Audio();
    const el = elRef.current;
    // Detach old handlers BEFORE assigning new src — otherwise the previous
    // resource's `ended`/`error` events can race with the new clip.
    el.onended = null;
    el.onerror = null;
    el.src = src;
    el.onended = () => { if (ticket !== cancelRef.current) return; playingRef.current = false; playNext(); };
    el.onerror = () => { if (ticket !== cancelRef.current) return; playingRef.current = false; playNext(); };
    playingRef.current = true;
    el.play().catch(() => {
      if (ticket !== cancelRef.current) return;
      playingRef.current = false;
      playNext();
    });
  }, [resolveSrc]);

  const enqueue = useCallback((urls: string[], onAllDone?: () => void) => {
    queueRef.current.push(...urls);
    if (onAllDone) onEndRef.current = onAllDone;
    if (!playingRef.current) playNext();
  }, [playNext]);

  const stop = useCallback(() => {
    // Bumping the cancel ticket invalidates every in-flight playNext callback;
    // they all guard against the bumped value before doing anything.
    cancelRef.current += 1;
    queueRef.current = [];
    onEndRef.current = null;
    if (elRef.current) {
      // Detach handlers so the `abort`/`emptied`/`error` events from pausing
      // can't trigger another playNext mid-transition. CRITICAL: do NOT clear
      // `src` — that fires its own error event that races with the next
      // enqueue and silently swallows the feedback clip.
      elRef.current.onended = null;
      elRef.current.onerror = null;
      elRef.current.pause();
    }
    playingRef.current = false;
  }, []);

  // Revoke cached blob URLs on unmount.
  useEffect(() => () => {
    stop();
    for (const u of blobCacheRef.current.values()) URL.revokeObjectURL(u);
    blobCacheRef.current.clear();
  }, [stop]);

  // Yield to the main content narration. When the lesson's AudioPlayer
  // starts playing (button click, seek, or autoplay) it broadcasts a
  // `lumi:contentAudioPlay` event — we stop whatever the Quick Check is
  // narrating so the student never hears two voices at once.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handler = () => stop();
    window.addEventListener('lumi:contentAudioPlay', handler);
    return () => window.removeEventListener('lumi:contentAudioPlay', handler);
  }, [stop]);

  const getElement = useCallback(() => elRef.current, []);

  // CRITICAL: memoize so the returned object reference is stable across
  // renders. If we returned a fresh object literal each render, every
  // consumer-side `useEffect([audio])` cleanup would fire on every render —
  // which was silently stopping freshly-enqueued feedback clips before they
  // could play.
  return useMemo(() => ({ enqueue, stop, getElement }), [enqueue, stop, getElement]);
}

export function QuickCheckCard({
  checkpoints,
  storageKey,
  adaptationId,
  sectionIdx,
  accentColor,
  font,
  profileType,
  kick = 0,
  onStateChange,
  onCardComplete,
  onAttempt,
}: QuickCheckCardProps) {
  const autoPlayFeedback = usePrefsStore((s) => s.autoPlayFeedback);
  const autoPlayHint = usePrefsStore((s) => s.autoPlayHint);

  const [active, setActive] = useState(0);
  const [states, setStates] = useState<Record<number, CheckpointState>>(() => {
    if (typeof window === 'undefined') return {};
    try {
      const raw = window.localStorage.getItem(storageKey);
      if (raw) return JSON.parse(raw);
    } catch {}
    return {};
  });
  const [toast, setToast] = useState<Record<number, 'right' | 'wrong' | null>>({});
  const audio = useAudioQueue();

  // Persist + notify
  useEffect(() => {
    try { window.localStorage.setItem(storageKey, JSON.stringify(states)); } catch {}
    onStateChange?.(states);
    if (checkpoints.length === 0) return;
    const allLocked = checkpoints.every((_, i) => (states[i] ?? EMPTY).locked);
    if (allLocked) onCardComplete?.();
  }, [states, storageKey, onStateChange, onCardComplete, checkpoints]);

  useEffect(() => () => audio.stop(), [audio]);

  // Highlight target while question audio is reading.
  //  - questionWordIdx >= 0: a word inside the question text is being read
  //  - optionIdx >= 0: that option is being read
  //  - both -1: silence or preamble (Quick check / Your options are)
  const [questionHighlight, setQuestionHighlight] = useState<number>(-1);
  const [optionReading, setOptionReading] = useState<number>(-1);
  const trackerRef = useRef<(() => void) | null>(null);

  const clearHighlights = useCallback(() => {
    setQuestionHighlight(-1);
    setOptionReading(-1);
    trackerRef.current?.();
    trackerRef.current = null;
  }, []);

  /** Subscribe to the audio element. The RAF loop only runs while the audio
   *  is actually playing — kicked off by the `play` event and torn down by
   *  `pause`/`ended`. This sidesteps the previous race where the loop bailed
   *  out 250ms after enqueue because the blob fetch hadn't started playback
   *  yet (so el.paused was still true). */
  const startTracking = useCallback(
    (
      alignment: { word: string; start: number; end: number }[],
      structure: {
        question: { start: number; count: number };
        options: { start: number; count: number }[];
      },
    ) => {
      // Tear down any previous tracker.
      trackerRef.current?.();
      trackerRef.current = null;

      const el = audio.getElement();
      if (!el) return;

      let rafId: number | null = null;
      let disposed = false;

      const tick = () => {
        if (disposed || !el || el.paused || el.ended) {
          rafId = null;
          return;
        }
        const t = el.currentTime;
        // Find the active word.
        let idx = alignment.findIndex((w) => t >= w.start && t < w.end);
        if (idx === -1) {
          for (let i = alignment.length - 1; i >= 0; i--) {
            if (t >= alignment[i].start) { idx = i; break; }
          }
        }
        if (idx >= 0) {
          const q = structure.question;
          if (idx >= q.start && idx < q.start + q.count) {
            setQuestionHighlight(idx - q.start);
            setOptionReading(-1);
          } else {
            const optIdx = structure.options.findIndex(
              (r) => idx >= r.start && idx < r.start + r.count,
            );
            if (optIdx >= 0) {
              setOptionReading(optIdx);
              setQuestionHighlight(-1);
            } else {
              setQuestionHighlight(-1);
              setOptionReading(-1);
            }
          }
        }
        rafId = requestAnimationFrame(tick);
      };

      const onPlaying = () => {
        if (rafId === null) rafId = requestAnimationFrame(tick);
      };
      const onStopPlaying = () => {
        if (rafId !== null) { cancelAnimationFrame(rafId); rafId = null; }
        setQuestionHighlight(-1);
        setOptionReading(-1);
      };

      el.addEventListener('playing', onPlaying);
      el.addEventListener('pause', onStopPlaying);
      el.addEventListener('ended', onStopPlaying);

      // Already playing? Start immediately. (Happens when feedback audio
      // ends and we re-enter the same question, etc.)
      if (!el.paused && !el.ended) onPlaying();

      const dispose = () => {
        if (disposed) return;
        disposed = true;
        if (rafId !== null) { cancelAnimationFrame(rafId); rafId = null; }
        el.removeEventListener('playing', onPlaying);
        el.removeEventListener('pause', onStopPlaying);
        el.removeEventListener('ended', onStopPlaying);
      };
      trackerRef.current = dispose;
    },
    [audio],
  );

  // Stop the RAF loop on unmount.
  useEffect(() => () => clearHighlights(), [clearHighlights]);

  // Read the active question's audio. Always plays (no setting toggle for the
  // question itself — settings only gate feedback/hint). Skipped if locked.
  const readCurrentQuestion = useCallback(() => {
    const cp = checkpoints[active];
    if (!cp) return;
    if (states[active]?.locked) return;
    audio.stop();
    clearHighlights();
    if (cp.questionAudioUrl) {
      // Subscribe to the audio element FIRST so the `playing` event that
      // fires when the blob fetch completes triggers the RAF loop. No
      // setTimeout — the previous version raced the network and lost.
      if (cp.questionAudioAlignment && cp.questionAudioStructure) {
        startTracking(cp.questionAudioAlignment, cp.questionAudioStructure);
      }
      audio.enqueue(
        [`/api/me/lessons/${adaptationId}/checkpoint-audio?section=${sectionIdx}&checkpoint=${active}&kind=question`],
        clearHighlights,
      );
      return;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        const text = `Quick check. ${cp.question}. Your options are: ${cp.options.join('. ')}.`;
        const u = new SpeechSynthesisUtterance(text);
        u.rate = 0.95;
        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(u);
      } catch {}
    }
  }, [active, checkpoints, states, audio, adaptationId, sectionIdx, clearHighlights, startTracking]);

  // Trigger 1: parent says "the section audio just paused here — take over."
  // We skip kick === 0 to avoid playing on initial mount before the student
  // has actually engaged with the lesson.
  useEffect(() => {
    if (kick === 0) return;
    readCurrentQuestion();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kick]);

  // Trigger 2: active question changes — internal Prev/Next, dot click, or
  // auto-advance after a lockout. Don't fire on initial mount (handled by
  // mountedRef) and don't fire if the parent hasn't kicked us yet either
  // (otherwise dropping into a section mid-lesson would start reading).
  const mountedRef = useRef(false);
  useEffect(() => {
    if (!mountedRef.current) {
      mountedRef.current = true;
      return;
    }
    if (kick === 0) return; // student hasn't reached this card yet
    readCurrentQuestion();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);

  const cp = checkpoints[active];
  const cpState = states[active] ?? EMPTY;
  const wrongCount = cpState.attempts.filter((a) => a === 'wrong').length;
  const isLocked = cpState.locked;
  const lastAttempt = cpState.attempts[cpState.attempts.length - 1];
  const wasCorrect = isLocked && lastAttempt === 'correct';
  const showHint = wrongCount >= 1;
  const triesLeft = 3 - wrongCount;

  // Progressive hint level: 1st wrong → level 0, 2nd wrong → level 1, etc.
  // Clamped to the available hints array so legacy single-hint checkpoints
  // (where length === 1) keep working without surfacing undefined.
  const hintList = getHints(cp);
  const hintLevel = Math.min(Math.max(wrongCount - 1, 0), Math.max(hintList.length - 1, 0));
  const currentHintText = hintList[hintLevel] ?? '';

  const checkpointAudioUrl = useCallback(
    (cpIdx: number, kind: 'hint' | 'reveal' | 'question', level: number = 0) => {
      const base = `/api/me/lessons/${adaptationId}/checkpoint-audio?section=${sectionIdx}&checkpoint=${cpIdx}&kind=${kind}`;
      return kind === 'hint' ? `${base}&level=${level}` : base;
    },
    [adaptationId, sectionIdx],
  );

  const browserSay = useCallback((text: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      const u = new SpeechSynthesisUtterance(text);
      u.rate = 0.95;
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(u);
    } catch {}
  }, []);

  const playHintAudio = useCallback(() => {
    if (!cp || !currentHintText) return;
    audio.stop();
    if (hasHintAudioAt(cp, hintLevel)) {
      audio.enqueue([checkpointAudioUrl(active, 'hint', hintLevel)]);
    } else {
      browserSay(`Here's a hint. ${currentHintText}`);
    }
  }, [audio, browserSay, checkpointAudioUrl, cp, active, currentHintText, hintLevel]);

  const recordAttempt = (option: string) => {
    if (isLocked || !cp) return;
    if (cpState.wrongOptions.includes(option)) return; // already tried & wrong

    const isCorrect = option === cp.answer;
    onAttempt?.(active, option, isCorrect);

    const nextAttempts: AttemptResult[] = [...cpState.attempts, isCorrect ? 'correct' : 'wrong'];
    const nextWrongs = isCorrect ? cpState.wrongOptions : [...cpState.wrongOptions, option];
    const wrongsAfter = nextAttempts.filter((a) => a === 'wrong').length;
    const nowLocked = isCorrect || wrongsAfter >= 3;

    setStates((prev) => ({
      ...prev,
      [active]: { attempts: nextAttempts, wrongOptions: nextWrongs, locked: nowLocked },
    }));

    setToast((prev) => ({ ...prev, [active]: isCorrect ? 'right' : 'wrong' }));
    setTimeout(() => setToast((prev) => ({ ...prev, [active]: null })), 1500);

    audio.stop();
    clearHighlights();

    // When the question locks (correct or 3 wrongs), the queue's onAllDone
    // bumps to the next unlocked question — so the audio flow naturally moves
    // through the card without manual clicks.
    const advanceIfPossible = () => {
      const next = findNextUnlocked(active, checkpoints, {
        ...states,
        [active]: { attempts: nextAttempts, wrongOptions: nextWrongs, locked: nowLocked },
      });
      if (next !== -1 && next !== active) {
        // Briefly let the result animation breathe before swapping cards.
        setTimeout(() => setActive(next), 350);
      }
    };

    if (isCorrect) {
      if (autoPlayFeedback) audio.enqueue([pick(FEEDBACK.correct)], advanceIfPossible);
      else advanceIfPossible();
      return;
    }
    if (wrongsAfter >= 3) {
      // Lock-out: wrong feedback + reveal. Reveal is part of the feedback
      // contract — the student needs the explicit close-out.
      if (!autoPlayFeedback) {
        advanceIfPossible();
        return;
      }
      const queue = [pick(FEEDBACK.wrong)];
      if (cp.revealAudioUrl) queue.push(checkpointAudioUrl(active, 'reveal'));
      audio.enqueue(queue, () => {
        if (!cp.revealAudioUrl) browserSay(`The answer was: ${cp.answer}. Let's keep going.`);
        advanceIfPossible();
      });
      return;
    }
    // Not locked yet — build a queue of:
    //   wrong-feedback (gated by autoPlayFeedback)
    //   last-try warning on attempt 3 (also feedback)
    //   hint audio at the level matching wrongsAfter (gated by autoPlayHint)
    const hints = getHints(cp);
    // wrongsAfter=1 → level 0, wrongsAfter=2 → level 1, clamped to available.
    const nextHintLevel = hints.length > 0
      ? Math.min(wrongsAfter - 1, hints.length - 1)
      : -1;
    const nextHintText = nextHintLevel >= 0 ? hints[nextHintLevel] : '';
    const hasMp3ForLevel = nextHintLevel >= 0 && hasHintAudioAt(cp, nextHintLevel);

    const queue: string[] = [];
    if (autoPlayFeedback) {
      queue.push(pick(FEEDBACK.wrong));
      if (wrongsAfter === 2) queue.push(...FEEDBACK.lastTry);
    }
    if (autoPlayHint && hasMp3ForLevel) {
      queue.push(checkpointAudioUrl(active, 'hint', nextHintLevel));
    }
    if (queue.length === 0 && autoPlayHint && nextHintText && !hasMp3ForLevel) {
      browserSay(`Here's a hint. ${nextHintText}`);
      return;
    }
    if (queue.length > 0) {
      audio.enqueue(queue, () => {
        if (autoPlayHint && nextHintText && !hasMp3ForLevel) {
          browserSay(`Here's a hint. ${nextHintText}`);
        }
      });
    }
  };


  const total = checkpoints.length;
  const completedCount = useMemo(
    () => checkpoints.reduce((n, _, i) => n + ((states[i] ?? EMPTY).locked ? 1 : 0), 0),
    [checkpoints, states],
  );

  if (total === 0 || !cp) return null;

  const hasNext = active < total - 1;
  const hasPrev = active > 0;

  const dotStates: Array<'idle' | 'correct' | 'wrong'> = [0, 1, 2].map((slot) => {
    const a = cpState.attempts[slot];
    if (a === 'correct') return 'correct';
    if (a === 'wrong') return 'wrong';
    return 'idle';
  });

  return (
    <section
      role="region"
      aria-label="Quick Check"
      className="my-5 overflow-hidden rounded-2xl border-2 bg-surface shadow-card"
      style={{ borderColor: accentColor + '55', fontFamily: font }}
    >
      <header
        className="flex items-center justify-between gap-3 px-5 py-3"
        style={{ backgroundColor: accentColor + '15' }}
      >
        <div className="flex items-center gap-2">
          <Lightbulb className="h-5 w-5 flex-none" style={{ color: accentColor }} aria-hidden="true" />
          <span className="text-[1em] font-bold" style={{ color: accentColor }}>
            Quick Check
          </span>
        </div>
        {total > 1 && (
          <span
            className="text-[0.75em] font-bold uppercase tracking-wider"
            style={{ color: accentColor }}
            aria-live="polite"
          >
            Question {active + 1} of {total}
            {completedCount > 0 && ` · ${completedCount} done`}
          </span>
        )}
      </header>

      <div className="px-5 py-5">
        <p className="mb-4 text-[1em] font-semibold text-ink-primary md:text-[1.125em]">
          <WordClickPopover
            text={cp.question}
            profileType={profileType}
            accentColor={accentColor}
            highlightWordIndex={questionHighlight}
            showGlossaryUnderlines={false}
          />
        </p>

        {/* Try-indicator dots */}
        <div
          className="mb-4 flex items-center gap-2"
          role="status"
          aria-label={
            isLocked
              ? wasCorrect ? 'Locked in correctly' : 'Locked out after three attempts'
              : `${triesLeft} ${triesLeft === 1 ? 'try' : 'tries'} remaining`
          }
        >
          {dotStates.map((kind, i) => {
            if (kind === 'correct') {
              return (
                <span key={i} className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-success-500 text-white">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              );
            }
            if (kind === 'wrong') {
              return (
                <span key={i} className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-danger-500 text-white">
                  <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              );
            }
            return <span key={i} className="inline-flex h-5 w-5 rounded-full border-2 border-line-strong bg-surface" />;
          })}
          <span className="ml-2 text-[0.75em] font-semibold text-ink-muted">
            {isLocked
              ? wasCorrect
                ? 'Locked in.'
                : 'Out of tries.'
              : wrongCount === 0
              ? '3 tries'
              : `${triesLeft} ${triesLeft === 1 ? 'try' : 'tries'} left`}
          </span>
        </div>

        {/* Options */}
        <ul className="space-y-2" aria-label="Answer choices">
          {cp.options.map((opt, oi) => {
            const isCorrectChoice = opt === cp.answer;
            const wasTriedWrong = cpState.wrongOptions.includes(opt);
            const showAsCorrect = isLocked && isCorrectChoice;
            const showAsWrong = wasTriedWrong;
            const isBeingRead = optionReading === oi && !isLocked;
            const disabled = isLocked || wasTriedWrong;

            let cls = 'w-full rounded-lg border-2 px-4 py-3 text-left text-[1em] font-semibold transition-colors';
            let extra = '';
            let inlineStyle: React.CSSProperties | undefined;
            if (showAsCorrect) {
              extra = 'bg-success-50 border-success-500 text-success-700';
            } else if (showAsWrong) {
              extra = 'bg-danger-50 border-danger-300 text-danger-700 line-through opacity-70';
            } else if (disabled) {
              extra = 'bg-surface-muted border-line text-ink-muted opacity-60';
            } else if (isBeingRead) {
              // Subtle pulse using the lesson accent color so the option being
              // narrated visibly stands out without overpowering the question.
              extra = 'text-ink-primary';
              inlineStyle = {
                backgroundColor: accentColor + '18',
                borderColor: accentColor,
                boxShadow: `0 0 0 3px ${accentColor}22`,
              };
            } else {
              extra = 'bg-surface border-line text-ink-primary hover:bg-surface-subtle hover:border-line-strong active:bg-surface-muted';
            }

            return (
              <li key={opt}>
                <button
                  type="button"
                  onClick={() => recordAttempt(opt)}
                  disabled={disabled}
                  className={`${cls} ${extra}`}
                  style={inlineStyle}
                  aria-disabled={disabled}
                >
                  {opt}
                </button>
              </li>
            );
          })}
        </ul>

        {/* Hint — text + label progress as the student burns through tries. */}
        {showHint && currentHintText && (
          <div
            key={hintLevel}
            className="mt-4 flex items-start gap-3 rounded-lg border-2 p-3"
            style={{ borderColor: accentColor + '55', backgroundColor: accentColor + '0d' }}
            role="status"
            aria-live="polite"
          >
            <Lightbulb className="mt-0.5 h-4 w-4 flex-none" style={{ color: accentColor }} aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <p className="text-[0.75em] font-bold uppercase tracking-wider" style={{ color: accentColor }}>
                {hintList.length > 1
                  ? hintLevel === 0
                    ? 'Hint'
                    : `Bigger hint`
                  : 'Hint'}
              </p>
              <p className="mt-0.5 text-[0.875em] leading-relaxed text-ink-secondary">{currentHintText}</p>
            </div>
            <button
              type="button"
              onClick={playHintAudio}
              aria-label="Hear hint"
              className="inline-flex h-9 w-9 flex-none items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink-primary"
            >
              <Volume2 className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}

        {/* Lockout reveal note (visual reinforcement of audio reveal) */}
        {isLocked && !wasCorrect && (
          <p className="mt-4 rounded-lg bg-info-50 px-3 py-2 text-[0.875em] font-semibold text-info-700">
            The answer was: <span className="font-bold">{cp.answer}</span>
          </p>
        )}

        {/* Brief reaction tag */}
        {toast[active] === 'right' && (
          <p className="mt-3 inline-flex items-center gap-1 rounded-full bg-success-50 px-3 py-1 text-[0.875em] font-bold text-success-700">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> Nice!
          </p>
        )}
        {toast[active] === 'wrong' && (
          <p className="mt-3 inline-flex items-center gap-1 rounded-full bg-danger-50 px-3 py-1 text-[0.875em] font-bold text-danger-700">
            <XCircle className="h-4 w-4" aria-hidden="true" /> Try again
          </p>
        )}
      </div>

      {/* Footer pagination */}
      {total > 1 && (
        <footer
          className="flex items-center justify-between gap-3 border-t border-line px-5 py-3"
          style={{ backgroundColor: accentColor + '08' }}
        >
          <Button
            size="md"
            variant="secondary"
            leadingIcon={<ArrowLeft className="h-4 w-4" />}
            onClick={() => setActive((v) => Math.max(0, v - 1))}
            disabled={!hasPrev}
          >
            Previous
          </Button>
          <div className="flex items-center gap-1.5" aria-hidden="true">
            {checkpoints.map((_, i) => {
              const s = states[i] ?? EMPTY;
              const last = s.attempts[s.attempts.length - 1];
              const status =
                s.locked
                  ? last === 'correct'
                    ? 'done-correct'
                    : 'done-wrong'
                  : i === active
                  ? 'active'
                  : 'idle';
              const cls =
                status === 'done-correct'
                  ? 'bg-success-500'
                  : status === 'done-wrong'
                  ? 'bg-danger-500'
                  : status === 'active'
                  ? ''
                  : 'bg-line-strong';
              const style = status === 'active' ? { backgroundColor: accentColor } : undefined;
              return (
                <button
                  key={i}
                  type="button"
                  onClick={() => setActive(i)}
                  className={`h-2 w-6 rounded-full transition-colors ${cls}`}
                  style={style}
                  aria-label={`Go to question ${i + 1}`}
                />
              );
            })}
          </div>
          <Button
            size="md"
            trailingIcon={<ArrowRight className="h-4 w-4" />}
            onClick={() => setActive((v) => Math.min(total - 1, v + 1))}
            disabled={!hasNext}
          >
            Next
          </Button>
        </footer>
      )}
    </section>
  );
}
