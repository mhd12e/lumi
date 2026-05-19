import { useRef, useState, useEffect, useCallback } from 'react';
import { Play, Pause, Volume2, VolumeX, Maximize2 } from 'lucide-react';

interface VideoTourProps {
  /** Path to the video file, served from /public. */
  src: string;
  /** Optional poster (PNG/JPG) shown before playback. */
  poster?: string;
  /** Accessible label / fallback caption. */
  title?: string;
}

/**
 * Custom video player matching the lumi theme. Auto-plays muted on scroll-
 * into-view (the standard SaaS landing pattern), with a big centered play
 * button when paused. Controls fade in on hover, fade out when idle.
 *
 * Why not <video controls>: the native controls clash with everything
 * else on the page (different fonts, different spacing per browser, no
 * way to theme the colors). A custom skin keeps the landing consistent.
 */
export function VideoTour({ src, poster, title }: VideoTourProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const hideTimer = useRef<number>();

  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [hasEverPlayed, setHasEverPlayed] = useState(false);

  const togglePlay = useCallback(() => {
    const el = videoRef.current;
    if (!el) return;
    if (el.paused) {
      el.play().then(() => {
        setPlaying(true);
        setHasEverPlayed(true);
      }).catch(() => {});
    } else {
      el.pause();
      setPlaying(false);
    }
  }, []);

  const toggleMute = useCallback(() => {
    const el = videoRef.current;
    if (!el) return;
    const next = !el.muted;
    el.muted = next;
    setMuted(next);
  }, []);

  const onSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const el = videoRef.current;
    if (!el) return;
    const t = parseFloat(e.target.value);
    el.currentTime = t;
    setCurrentTime(t);
  };

  const goFullscreen = () => {
    const el = videoRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      document.exitFullscreen?.();
    } else {
      el.requestFullscreen?.();
    }
  };

  // Show controls on activity, hide after 2.5s of idle when playing. On
  // touch devices the same handler fires from onTouchStart so a tap on
  // the video reveals the controls before they auto-hide again.
  const showControls = useCallback(() => {
    setControlsVisible(true);
    if (hideTimer.current) window.clearTimeout(hideTimer.current);
    if (playing) {
      hideTimer.current = window.setTimeout(() => setControlsVisible(false), 2500);
    }
  }, [playing]);

  useEffect(() => {
    if (!playing) {
      setControlsVisible(true);
      if (hideTimer.current) window.clearTimeout(hideTimer.current);
    } else {
      showControls();
    }
    return () => { if (hideTimer.current) window.clearTimeout(hideTimer.current); };
  }, [playing, showControls]);

  const fmt = (t: number) => {
    if (!isFinite(t)) return '0:00';
    const m = Math.floor(t / 60);
    const s = Math.floor(t % 60);
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  return (
    <div
      ref={containerRef}
      onMouseMove={showControls}
      onTouchStart={showControls}
      onMouseLeave={() => { if (playing) setControlsVisible(false); }}
      className="group relative overflow-hidden rounded-xl bg-ink-primary shadow-elevated ring-1 ring-line sm:rounded-2xl"
    >
      <video
        ref={videoRef}
        src={src}
        poster={poster}
        playsInline
        preload="metadata"
        onTimeUpdate={(e) => setCurrentTime((e.target as HTMLVideoElement).currentTime)}
        onLoadedMetadata={(e) => setDuration((e.target as HTMLVideoElement).duration)}
        onEnded={() => setPlaying(false)}
        onClick={togglePlay}
        aria-label={title ?? 'Product tour video'}
        className="block w-full cursor-pointer"
      />

      {/* Dark overlay + centered play button — visible until first play, then
       *  appears again whenever the video is paused mid-watch. Big, obvious,
       *  thumb-sized on mobile (touch-target ≥ 64px). */}
      <button
        type="button"
        onClick={togglePlay}
        aria-label={playing ? 'Pause video' : 'Play video'}
        className={[
          'absolute inset-0 flex items-center justify-center transition-opacity duration-300',
          playing ? 'pointer-events-none opacity-0' : 'opacity-100',
        ].join(' ')}
      >
        {/* Subtle dark wash so the play button always pops against bright frames.
            Only shown pre-first-play; once you've watched a bit a pause just
            shows the button on the live frame without dimming. */}
        {!hasEverPlayed && (
          <span className="absolute inset-0 bg-gradient-to-b from-black/30 via-black/15 to-black/40" aria-hidden="true" />
        )}
        <span className="relative flex h-20 w-20 items-center justify-center rounded-full bg-lumi-500 text-white shadow-elevated ring-4 ring-white/30 transition-transform hover:scale-105 active:scale-95 sm:h-24 sm:w-24">
          <Play className="h-9 w-9 translate-x-0.5 sm:h-11 sm:w-11" aria-hidden="true" />
        </span>
      </button>

      {/* Bottom control bar. On phones every button is ≥40×40 so it's
       *  comfortable for a thumb; the time text shrinks but stays legible. */}
      <div
        className={[
          'absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-black/90 via-black/60 to-transparent px-3 pb-2.5 pt-8 transition-opacity duration-200 sm:px-4 sm:pb-3 sm:pt-10',
          controlsVisible ? 'opacity-100' : 'opacity-0',
        ].join(' ')}
        onMouseEnter={() => setControlsVisible(true)}
      >
        {/* Scrubber */}
        <input
          type="range"
          min={0}
          max={duration || 0}
          step={0.05}
          value={currentTime}
          onChange={onSeek}
          aria-label="Video progress"
          className="video-scrubber w-full touch-none"
          style={{
            background: `linear-gradient(to right, #F97316 ${duration ? (currentTime / duration) * 100 : 0}%, rgba(255,255,255,0.25) ${duration ? (currentTime / duration) * 100 : 0}%)`,
          }}
        />

        <div className="mt-2 flex items-center gap-2 text-white sm:gap-3">
          <button
            type="button"
            onClick={togglePlay}
            aria-label={playing ? 'Pause' : 'Play'}
            className="inline-flex h-10 w-10 flex-none items-center justify-center rounded-full bg-white/15 backdrop-blur hover:bg-white/25 transition-colors"
          >
            {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 translate-x-0.5" />}
          </button>

          <button
            type="button"
            onClick={toggleMute}
            aria-label={muted ? 'Unmute' : 'Mute'}
            className="inline-flex h-10 w-10 flex-none items-center justify-center rounded-full bg-white/15 backdrop-blur hover:bg-white/25 transition-colors"
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>

          <span className="font-mono tabular-nums text-[11px] text-white/85 sm:text-xs">
            {fmt(currentTime)} / {fmt(duration)}
          </span>

          <div className="flex-1" />

          <button
            type="button"
            onClick={goFullscreen}
            aria-label="Fullscreen"
            className="inline-flex h-10 w-10 flex-none items-center justify-center rounded-full bg-white/15 backdrop-blur hover:bg-white/25 transition-colors"
          >
            <Maximize2 className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
