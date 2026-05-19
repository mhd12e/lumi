import { useState, useRef, useEffect, useCallback } from 'react';
import { Play, Pause, AlertCircle } from 'lucide-react';
import { usePrefsStore } from '../stores/prefs.store';
import { Spinner } from './ui/Spinner';

interface AlignmentWord {
  word: string;
  start: number;
  end: number;
}

interface AudioPlayerProps {
  audioUrl: string;
  alignment?: {
    method: string;
    words?: AlignmentWord[];
    sections?: Array<{ audioUrl: string | null; words: AlignmentWord[]; structure: any }>;
  };
  sectionIdx?: number;
  onWordHighlight?: (wordIndex: number) => void;
  onSectionEnd?: () => void;
  /** If set, the player auto-pauses when currentTime reaches this value (sec).
   *  Used to hold playback at the start of an interactive Quick Check. Updating
   *  this prop AFTER a pause has fired (e.g. to null) does NOT auto-resume —
   *  the parent should call `resume` externally if desired. */
  pauseAtSec?: number | null;
  /** Fires when the auto-pause threshold is crossed. */
  onAutoPause?: () => void;
}

export function AudioPlayer({
  audioUrl,
  alignment,
  sectionIdx = 0,
  onWordHighlight,
  onSectionEnd,
  pauseAtSec,
  onAutoPause,
}: AudioPlayerProps) {
  const pauseFiredRef = useRef(false);
  const audioRef = useRef<HTMLAudioElement>(null);
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const animFrameRef = useRef<number>();

  const { playbackSpeed, autoPlay, highlightWords } = usePrefsStore();
  const prefs = usePrefsStore();

  const isV2 = alignment?.method === 'elevenlabs_v2';
  const currentSection = isV2 ? alignment?.sections?.[sectionIdx] : null;

  // The URL we actually fetch: section-specific (v2) or the whole-lesson audio.
  const baseAudioUrl = audioUrl.split('?')[0];
  const fetchUrl = isV2 ? `${baseAudioUrl}?section=${sectionIdx}` : baseAudioUrl;

  // Single source of truth for resetting transport state when the section
  // (and therefore the underlying audio file) changes. Previously the RAF
  // tick was the only thing that updated currentTime, so the slider/time
  // display kept showing the previous section's position until the student
  // pressed play. Same story for duration, the play/pause icon, the
  // word-highlight cursor, and the auto-pause "we already fired" flag.
  useEffect(() => {
    pauseFiredRef.current = false;
    setCurrentTime(0);
    setDuration(0);
    setPlaying(false);
    onWordHighlight?.(-1);
    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = undefined;
    }
    if (audioRef.current) {
      audioRef.current.pause();
      // currentTime gets reset to 0 by the metadata load on the new blob,
      // but explicitly zero it so any in-flight seek doesn't survive.
      try { audioRef.current.currentTime = 0; } catch {}
    }
    // We intentionally don't depend on onWordHighlight (it's a callback
    // identity that flips on every parent render and would clobber the
    // slider on unrelated updates).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fetchUrl]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setLoadError(false);

    const token = localStorage.getItem('accessToken');
    fetch(fetchUrl, { headers: token ? { Authorization: `Bearer ${token}` } : {} })
      .then((res) => { if (!res.ok) throw new Error(`HTTP ${res.status}`); return res.blob(); })
      .then((blob) => {
        if (cancelled) return;
        if (blobUrl) URL.revokeObjectURL(blobUrl);
        setBlobUrl(URL.createObjectURL(blob));
        setLoading(false);
      })
      .catch((err) => {
        if (!cancelled) {
          // eslint-disable-next-line no-console
          console.error('Audio load error:', err);
          setLoadError(true);
          setLoading(false);
        }
      });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fetchUrl]);

  useEffect(() => {
    if (blobUrl && autoPlay && audioRef.current) {
      audioRef.current.play().then(() => {
        setPlaying(true);
        if (!animFrameRef.current) animFrameRef.current = requestAnimationFrame(tick);
      }).catch(() => {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [blobUrl, autoPlay]);

  useEffect(() => {
    if (audioRef.current) audioRef.current.playbackRate = playbackSpeed;
  }, [playbackSpeed]);

  const tick = useCallback(() => {
    if (!audioRef.current || audioRef.current.paused) return;
    const time = audioRef.current.currentTime;
    setCurrentTime(time);

    // Auto-pause threshold: hold playback at the start of the Quick Check.
    if (
      typeof pauseAtSec === 'number' &&
      pauseAtSec > 0 &&
      !pauseFiredRef.current &&
      time >= pauseAtSec
    ) {
      pauseFiredRef.current = true;
      audioRef.current.pause();
      setPlaying(false);
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
      onAutoPause?.();
      return;
    }

    const words = isV2 ? currentSection?.words : alignment?.words;

    if (highlightWords && words && words.length > 0) {
      let idx = words.findIndex((w) => time >= w.start && time < w.end);
      if (idx === -1) {
        for (let i = words.length - 1; i >= 0; i--) {
          if (time >= words[i].start) { idx = i; break; }
        }
      }
      if (idx >= 0) onWordHighlight?.(idx);
    } else if (!highlightWords) {
      onWordHighlight?.(-1);
    }
    animFrameRef.current = requestAnimationFrame(tick);
  }, [alignment, currentSection, onWordHighlight, highlightWords, isV2, pauseAtSec, onAutoPause]);

  const togglePlay = async () => {
    if (!audioRef.current || !blobUrl) return;
    if (playing) {
      audioRef.current.pause();
      setPlaying(false);
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    } else {
      try {
        audioRef.current.playbackRate = playbackSpeed;
        await audioRef.current.play();
        setPlaying(true);
        animFrameRef.current = requestAnimationFrame(tick);
      } catch { setLoadError(true); }
    }
  };

  const handleEnded = () => {
    setPlaying(false);
    if (!highlightWords) onWordHighlight?.(-1);
    if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    onSectionEnd?.();
  };

  const seek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const time = parseFloat(e.target.value);
    if (audioRef.current) { audioRef.current.currentTime = time; setCurrentTime(time); }
  };

  const fmt = (t: number) =>
    `${Math.floor(t / 60)}:${Math.floor(t % 60).toString().padStart(2, '0')}`;

  useEffect(() => () => {
    if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
  }, []);

  if (loadError) {
    return (
      <div className="card flex items-center justify-center gap-2 px-4 py-3 text-[0.875em] text-ink-muted" role="status">
        <AlertCircle className="h-4 w-4" aria-hidden="true" />
        Audio unavailable
      </div>
    );
  }

  if (loading) {
    return (
      <div className="card flex items-center justify-center gap-2 px-4 py-3 text-[0.875em] text-ink-muted" role="status">
        <Spinner size="sm" />
        Loading audio…
      </div>
    );
  }

  const methodLabel =
    alignment?.method === 'elevenlabs' || alignment?.method === 'elevenlabs_v2' || alignment?.method === 'whisperx'
      ? 'Word-synced narration'
      : 'Estimated timing';

  return (
    <div className="card p-4">
      {blobUrl && (
        <audio
          ref={audioRef}
          src={blobUrl}
          preload="auto"
          onLoadedMetadata={() => {
            if (audioRef.current) {
              setDuration(audioRef.current.duration);
              audioRef.current.playbackRate = playbackSpeed;
            }
          }}
          onEnded={handleEnded}
        />
      )}

      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={togglePlay}
          aria-label={playing ? 'Pause narration' : 'Play narration'}
          className="inline-flex h-11 w-11 flex-none items-center justify-center rounded-full bg-lumi-500 text-white shadow-card hover:bg-lumi-600 active:bg-lumi-700 transition-colors"
        >
          {playing ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}
        </button>

        <div className="flex-1">
          <input
            type="range"
            min={0}
            max={duration || 0}
            step={0.1}
            value={currentTime}
            onChange={seek}
            className="range-styled"
            aria-label="Audio progress"
          />
          <div className="mt-1 flex justify-between text-[0.75em] font-medium text-ink-muted">
            <span>{fmt(currentTime)}</span>
            <span>{fmt(duration)}</span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            const speeds = [0.5, 0.75, 1, 1.25, 1.5, 2];
            const next = speeds[(speeds.indexOf(playbackSpeed) + 1) % speeds.length] || 1;
            prefs.set('playbackSpeed', next);
          }}
          aria-label={`Playback speed ${playbackSpeed}x`}
          className="inline-flex h-9 min-w-[3rem] flex-none items-center justify-center rounded-md border border-line bg-surface px-2 text-[0.875em] font-bold text-ink-secondary hover:bg-surface-muted transition-colors"
        >
          {playbackSpeed}×
        </button>
      </div>

      <div className="mt-2 flex justify-between text-[0.75em] text-ink-subtle">
        <span>{methodLabel}</span>
        {autoPlay && <span>Auto-play on</span>}
      </div>
    </div>
  );
}
