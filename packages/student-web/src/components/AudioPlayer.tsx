import { useState, useRef, useEffect, useCallback, forwardRef, useImperativeHandle } from 'react';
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

/** Imperative API exposed via `ref`. Used by the parent to seek the player
 *  from places that aren't the player itself — e.g. the per-sentence
 *  speaker icons in the lesson body. */
export interface AudioPlayerHandle {
  /** Seek the underlying <audio> element to `time` (seconds). If `play` is
   *  true (default), starts playback after the seek. Safe to call before
   *  the blob has loaded — the value is buffered and applied once
   *  `loadedmetadata` fires. */
  seekTo: (time: number, play?: boolean) => void;
}

export const AudioPlayer = forwardRef<AudioPlayerHandle, AudioPlayerProps>(function AudioPlayer(
  {
    audioUrl,
    alignment,
    sectionIdx = 0,
    onWordHighlight,
    onSectionEnd,
    pauseAtSec,
    onAutoPause,
  },
  ref,
) {
  const pauseFiredRef = useRef(false);
  const audioRef = useRef<HTMLAudioElement>(null);
  // If `seekTo` fires before the blob finishes fetching, stash the target
  // until `loadedmetadata` applies it.
  const pendingSeekRef = useRef<{ time: number; play: boolean } | null>(null);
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
    // Bail when paused, but reset animFrameRef so the next play/seek can
    // see "no RAF running" and schedule a fresh tick. Forgetting this left
    // a stale id in the ref, so applySeek's `if (!animFrameRef.current)`
    // guard silently skipped scheduling — highlighting never restarted.
    if (!audioRef.current || audioRef.current.paused) {
      animFrameRef.current = undefined;
      return;
    }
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

  /** Programmatic seek (+ optional autoplay). Used by the lesson body's
   *  per-sentence speaker icons. If the section's blob hasn't finished
   *  fetching yet, the request is stashed and applied by `loadedmetadata`. */
  const applySeek = useCallback(async (time: number, play: boolean) => {
    const el = audioRef.current;
    if (!el || !blobUrl || el.readyState < 1) {
      pendingSeekRef.current = { time, play };
      return;
    }
    el.currentTime = time;
    setCurrentTime(time);
    pauseFiredRef.current = time < (pauseAtSec ?? Infinity) ? false : pauseFiredRef.current;
    if (play) {
      try {
        el.playbackRate = playbackSpeed;
        await el.play();
        setPlaying(true);
        if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
        animFrameRef.current = requestAnimationFrame(tick);
      } catch { /* user gesture lost — leave paused */ }
    }
  }, [blobUrl, playbackSpeed, pauseAtSec, tick]);

  useImperativeHandle(ref, () => ({
    seekTo: (time: number, play = true) => { applySeek(time, play); },
  }), [applySeek]);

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
              // Apply any seek that arrived before the blob was ready.
              const pending = pendingSeekRef.current;
              if (pending) {
                pendingSeekRef.current = null;
                applySeek(pending.time, pending.play);
              }
            }
          }}
          // Any time content narration starts (button, autoplay, seek, after
          // a metadata-pending seek drains, etc.) the browser fires `play`
          // on the element. We broadcast a global event so Quick Check
          // audio (a separate Audio() instance) can mute itself and avoid
          // two voices playing on top of each other.
          onPlay={() => {
            if (typeof window !== 'undefined') {
              window.dispatchEvent(new CustomEvent('lumi:contentAudioPlay'));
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
});
