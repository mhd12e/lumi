import { useState, useRef, useEffect, useCallback } from 'react';
import { Play, Pause } from 'lucide-react';
import { usePrefsStore } from '../stores/prefs.store';

interface AlignmentWord {
  word: string;
  start: number;
  end: number;
}

interface AudioPlayerProps {
  audioUrl: string;
  alignment?: {
    method: string;
    words: AlignmentWord[];
  };
  onWordHighlight?: (wordIndex: number) => void;
}

export function AudioPlayer({ audioUrl, alignment, onWordHighlight }: AudioPlayerProps) {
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

  // Fetch audio with auth header
  useEffect(() => {
    let cancelled = false;
    const token = localStorage.getItem('accessToken');
    fetch(audioUrl, { headers: token ? { Authorization: `Bearer ${token}` } : {} })
      .then((res) => { if (!res.ok) throw new Error(`HTTP ${res.status}`); return res.blob(); })
      .then((blob) => {
        if (cancelled) return;
        setBlobUrl(URL.createObjectURL(blob));
        setLoading(false);
      })
      .catch(() => { if (!cancelled) { setLoadError(true); setLoading(false); } });
    return () => { cancelled = true; };
  }, [audioUrl]);

  // Auto-play when audio loads
  useEffect(() => {
    if (blobUrl && autoPlay && audioRef.current && !playing) {
      audioRef.current.play().then(() => {
        setPlaying(true);
        animFrameRef.current = requestAnimationFrame(tick);
      }).catch(() => {});
    }
  }, [blobUrl, autoPlay]);

  // Apply speed when it changes
  useEffect(() => {
    if (audioRef.current) audioRef.current.playbackRate = playbackSpeed;
  }, [playbackSpeed]);

  const tick = useCallback(() => {
    if (!audioRef.current || audioRef.current.paused) return;
    const time = audioRef.current.currentTime;
    setCurrentTime(time);
    if (highlightWords && alignment?.words && alignment.words.length > 0) {
      let idx = alignment.words.findIndex((w) => time >= w.start && time < w.end);
      if (idx === -1) {
        for (let i = alignment.words.length - 1; i >= 0; i--) {
          if (time >= alignment.words[i].start) { idx = i; break; }
        }
      }
      if (idx >= 0) onWordHighlight?.(idx);
    } else if (!highlightWords) {
      onWordHighlight?.(-1);
    }
    animFrameRef.current = requestAnimationFrame(tick);
  }, [alignment, onWordHighlight, highlightWords]);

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
  };

  const seek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const time = parseFloat(e.target.value);
    if (audioRef.current) { audioRef.current.currentTime = time; setCurrentTime(time); }
  };

  const fmt = (t: number) => `${Math.floor(t / 60)}:${Math.floor(t % 60).toString().padStart(2, '0')}`;

  useEffect(() => { return () => { if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current); }; }, []);

  if (loadError) {
    return (
      <div
        className="clay-sm"
        style={{
          padding: '12px',
          textAlign: 'center',
          fontSize: '14px',
          opacity: 0.55,
          fontFamily: 'Nunito, sans-serif',
        }}
      >
        Audio unavailable
      </div>
    );
  }

  if (loading) {
    return (
      <div
        className="clay"
        style={{
          padding: '16px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '8px',
          fontFamily: 'Nunito, sans-serif',
        }}
      >
        <div
          style={{
            width: '20px',
            height: '20px',
            border: '2px solid transparent',
            borderBottomColor: '#22c55e',
            borderRadius: '50%',
            animation: 'spin 1s linear infinite',
          }}
        />
        <span style={{ fontSize: '14px', opacity: 0.55 }}>Loading audio...</span>
      </div>
    );
  }

  return (
    <div
      className="clay"
      style={{
        padding: '16px',
        fontFamily: 'Nunito, sans-serif',
      }}
    >
      {blobUrl && (
        <audio ref={audioRef} src={blobUrl} preload="auto"
          onLoadedMetadata={() => { if (audioRef.current) { setDuration(audioRef.current.duration); audioRef.current.playbackRate = playbackSpeed; } }}
          onEnded={handleEnded}
        />
      )}

      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
        {/* Play/Pause */}
        <button
          onClick={togglePlay}
          className="clay-btn clay-green"
          style={{
            width: '48px',
            height: '48px',
            borderRadius: '50%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#fff',
            flexShrink: 0,
            cursor: 'pointer',
            transition: 'transform 0.15s ease',
          }}
          onMouseDown={(e) => (e.currentTarget.style.transform = 'scale(0.93)')}
          onMouseUp={(e) => (e.currentTarget.style.transform = 'scale(1)')}
          onMouseLeave={(e) => (e.currentTarget.style.transform = 'scale(1)')}
          aria-label={playing ? 'Pause' : 'Play'}
        >
          {playing ? <Pause size={22} fill="#fff" /> : <Play size={22} fill="#fff" style={{ marginLeft: '2px' }} />}
        </button>

        {/* Timeline + speed */}
        <div style={{ flex: 1 }}>
          <input type="range" min={0} max={duration || 0} step={0.1} value={currentTime} onChange={seek}
            style={{
              width: '100%',
              height: '8px',
              borderRadius: '999px',
              appearance: 'none',
              WebkitAppearance: 'none',
              cursor: 'pointer',
              accentColor: '#22c55e',
              background: '#d5d0c8',
              border: '2px solid #c2bdb5',
            }}
            aria-label="Audio progress"
          />
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', opacity: 0.5, marginTop: '4px', fontWeight: 600 }}>
            <span>{fmt(currentTime)}</span>
            <span>{fmt(duration)}</span>
          </div>
        </div>

        {/* Speed control */}
        <button
          onClick={() => {
            const speeds = [0.5, 0.75, 1, 1.25, 1.5, 2];
            const next = speeds[(speeds.indexOf(playbackSpeed) + 1) % speeds.length] || 1;
            prefs.set('playbackSpeed', next);
          }}
          className="clay-btn"
          style={{
            fontSize: '12px',
            fontWeight: 800,
            padding: '6px 10px',
            flexShrink: 0,
            minWidth: '3rem',
            textAlign: 'center',
            cursor: 'pointer',
            fontFamily: 'Nunito, sans-serif',
            borderRadius: '12px',
          }}
          aria-label={`Speed ${playbackSpeed}x`}
        >
          {playbackSpeed}x
        </button>
      </div>

      {/* Info line */}
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', opacity: 0.4, marginTop: '8px', fontWeight: 600 }}>
        <span>
          {alignment?.method === 'elevenlabs' ? 'Word-synced' :
           alignment?.method === 'whisperx' ? 'Word-synced' : 'Estimated timing'}
        </span>
        {autoPlay && <span>Auto-play on</span>}
      </div>
    </div>
  );
}
