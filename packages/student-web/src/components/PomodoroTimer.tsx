import { useState, useEffect, useRef, useCallback, useLayoutEffect } from 'react';
import { Play, Pause, RotateCcw, SkipForward, Clock, Minus } from 'lucide-react';
import { usePrefsStore } from '../stores/prefs.store';
import { api } from '../lib/api';

interface PomodoroState {
  isFocus: boolean;
  endsAt: string;
  isActive: boolean;
  focusMinutes: number;
  breakMinutes: number;
}

type Corner = 'br' | 'bl' | 'tr' | 'tl';

const HEARTBEAT_MS = 5000;
const CORNER_KEY = 'lumi.pomodoro.corner';
const EDGE_PAD = 24;        // breathing room from viewport edges
const TOP_PAD  = 80;        // sit below the (sticky) lesson navbar
const DRAG_THRESHOLD = 5;   // px of movement before a click becomes a drag

/**
 * Soft two-note chime synthesized via Web Audio API.
 */
function playChime() {
  if (typeof window === 'undefined' || document.hidden) return;
  try {
    const Ctx = window.AudioContext || (window as any).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const now = ctx.currentTime;
    const tones = [
      { freq: 880, start: now, dur: 0.35 },
      { freq: 1318.5, start: now + 0.18, dur: 0.5 },
    ];
    for (const t of tones) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = t.freq;
      gain.gain.setValueAtTime(0.0001, t.start);
      gain.gain.exponentialRampToValueAtTime(0.18, t.start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, t.start + t.dur);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t.start);
      osc.stop(t.start + t.dur + 0.05);
    }
    setTimeout(() => ctx.close().catch(() => {}), 1200);
  } catch {
    // Ignore - chime is non-essential.
  }
}

function formatTime(seconds: number) {
  const safe = Math.max(0, seconds);
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function loadCorner(): Corner {
  if (typeof window === 'undefined') return 'br';
  const saved = window.localStorage.getItem(CORNER_KEY);
  return saved === 'br' || saved === 'bl' || saved === 'tr' || saved === 'tl' ? (saved as Corner) : 'br';
}

function cornerToPos(corner: Corner, w: number, h: number) {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  switch (corner) {
    case 'br': return { x: vw - w - EDGE_PAD, y: vh - h - EDGE_PAD };
    case 'bl': return { x: EDGE_PAD,          y: vh - h - EDGE_PAD };
    case 'tr': return { x: vw - w - EDGE_PAD, y: TOP_PAD };
    case 'tl': return { x: EDGE_PAD,          y: TOP_PAD };
  }
}

function nearestCorner(cx: number, cy: number): Corner {
  const onRight  = cx > window.innerWidth  / 2;
  const onBottom = cy > window.innerHeight / 2;
  return ((onBottom ? 'b' : 't') + (onRight ? 'r' : 'l')) as Corner;
}

export function PomodoroTimer() {
  const prefs = usePrefsStore();
  const [isActive, setIsActive] = useState(false);
  const [isFocus, setIsFocus] = useState(true);
  // While running, `endsAt` is the absolute deadline (ms epoch). While paused
  // it MUST be null — leaving a stale deadline lying around makes the display
  // "leak" because remainingMs = endsAt - now keeps shrinking on every render.
  // While paused, `remainingMs` is the frozen snapshot.
  const [endsAt, setEndsAt] = useState<number | null>(null);
  const [remainingMs, setRemainingMs] = useState<number | null>(null);
  const [tick, setTick] = useState(0);
  const [isMinimized, setIsMinimized] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const tickRef = useRef<NodeJS.Timeout | null>(null);
  const heartbeatRef = useRef<NodeJS.Timeout | null>(null);

  // ─── Drag-to-corner state ─────────────────────────────────────────────

  const elRef = useRef<HTMLDivElement>(null);
  const [corner, setCorner] = useState<Corner>(loadCorner);
  const [dragPos, setDragPos] = useState<{ x: number; y: number } | null>(null);
  const [size, setSize] = useState<{ w: number; h: number }>({ w: 256, h: 200 });
  // Re-render on resize so the corner position recomputes against the new viewport.
  const [, setResizeTick] = useState(0);
  const grabRef = useRef<{ dx: number; dy: number; startX: number; startY: number } | null>(null);
  const draggedRef = useRef(false);

  // Re-measure whenever the wrapper element changes (it's a different DOM
  // node when collapsed vs. expanded — React unmounts/mounts on that switch)
  // OR when its size changes (the collapsed pill shrinks/grows based on
  // whether the timer is active).
  //
  // CRITICAL: always measure with getBoundingClientRect(). That reports the
  // border-box visual width. ResizeObserver's `entry.contentRect` is the
  // CONTENT box (excludes padding and border), which on this widget is ~34px
  // smaller than the border-box — mixing the two makes the corner position
  // and drag clamp jitter every time the observer fires.
  useLayoutEffect(() => {
    const el = elRef.current;
    if (!el) return;
    const remeasure = () => {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        setSize((prev) => (prev.w === r.width && prev.h === r.height ? prev : { w: r.width, h: r.height }));
      }
    };
    remeasure();
    if (typeof ResizeObserver === 'undefined') return;
    const obs = new ResizeObserver(remeasure);
    obs.observe(el);
    return () => obs.disconnect();
  }, [isMinimized, isActive]);

  useEffect(() => {
    const onResize = () => setResizeTick((t) => t + 1);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    // Don't initiate a drag from interactive controls — they need their own
    // click semantics. Drag from the chrome of the widget instead.
    const target = e.target as HTMLElement;
    if (target.closest('[data-pomodoro-control]')) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const rect = elRef.current?.getBoundingClientRect();
    if (!rect) return;
    grabRef.current = {
      dx: e.clientX - rect.left,
      dy: e.clientY - rect.top,
      startX: e.clientX,
      startY: e.clientY,
    };
    draggedRef.current = false;
    // Lock to the drag start position so movement is responsive immediately.
    setDragPos({ x: rect.left, y: rect.top });
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!grabRef.current) return;
    const dx = e.clientX - grabRef.current.startX;
    const dy = e.clientY - grabRef.current.startY;
    if (!draggedRef.current && Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
    draggedRef.current = true;
    const w = size.w;
    const h = size.h;
    let nx = e.clientX - grabRef.current.dx;
    let ny = e.clientY - grabRef.current.dy;
    nx = Math.max(EDGE_PAD, Math.min(window.innerWidth  - w - EDGE_PAD, nx));
    ny = Math.max(TOP_PAD,  Math.min(window.innerHeight - h - EDGE_PAD, ny));
    setDragPos({ x: nx, y: ny });
  };

  const handlePointerUp = () => {
    if (!grabRef.current) return;
    grabRef.current = null;
    if (draggedRef.current && dragPos) {
      const cx = dragPos.x + size.w / 2;
      const cy = dragPos.y + size.h / 2;
      const next = nearestCorner(cx, cy);
      setCorner(next);
      try { window.localStorage.setItem(CORNER_KEY, next); } catch {}
    }
    setDragPos(null);
    // Reset the drag-occurred flag next tick so the synthetic click that may
    // follow on touch devices is suppressed.
    setTimeout(() => { draggedRef.current = false; }, 0);
  };

  const settledPos = cornerToPos(corner, size.w, size.h);
  const pos = dragPos ?? settledPos;
  const baseTransition = prefs.reduceMotion
    ? 'none'
    : 'transform 220ms cubic-bezier(0.16, 1, 0.3, 1)';

  const wrapperStyle: React.CSSProperties = {
    position: 'fixed',
    top: 0,
    left: 0,
    transform: `translate3d(${pos.x}px, ${pos.y}px, 0)`,
    transition: dragPos ? 'none' : baseTransition,
    willChange: 'transform',
    touchAction: 'none',
    cursor: dragPos ? 'grabbing' : 'grab',
  };

  // ─── Server sync helpers ─────────────────────────────────────────────

  const pushState = useCallback(
    async (next: { isActive: boolean; isFocus: boolean; endsAt: number }) => {
      try {
        await api.put('/me/pomodoro', {
          isActive: next.isActive,
          isFocus: next.isFocus,
          endsAt: new Date(next.endsAt).toISOString(),
          focusMinutes: prefs.pomodoroFocusMinutes,
          breakMinutes: prefs.pomodoroBreakMinutes,
        });
      } catch {
        // Silent: pomodoro is best-effort. Refresh-survival degrades gracefully.
      }
    },
    [prefs.pomodoroFocusMinutes, prefs.pomodoroBreakMinutes],
  );

  const clearServer = useCallback(async () => {
    try {
      await api.delete('/me/pomodoro');
    } catch {
      // best-effort
    }
  }, []);

  // ─── Hydration: restore session on mount ─────────────────────────────

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data: PomodoroState | null = await api.get('/me/pomodoro');
        if (cancelled || !data) return;
        const ends = new Date(data.endsAt).getTime();
        if (Number.isFinite(ends) && ends > Date.now() && data.isActive) {
          // Resume an active session that survived a refresh.
          setIsFocus(data.isFocus);
          setEndsAt(ends);
          setRemainingMs(null);
          setIsActive(true);
        }
      } catch {
        // ignore — fresh start
      } finally {
        if (!cancelled) setHydrated(true);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  // ─── Phase length sync when not active ───────────────────────────────
  //
  // ONLY touches the paused-snapshot. We must never reset endsAt while paused
  // — the previous version did, and that caused remainingSec to silently
  // count down whenever any re-render happened (drag, focus, anything).

  useEffect(() => {
    if (isActive) return;
    const mins = isFocus ? prefs.pomodoroFocusMinutes : prefs.pomodoroBreakMinutes;
    setRemainingMs(mins * 60 * 1000);
    setEndsAt(null);
  }, [prefs.pomodoroFocusMinutes, prefs.pomodoroBreakMinutes, isFocus, isActive]);

  // ─── 1Hz tick to drive countdown re-renders ──────────────────────────

  useEffect(() => {
    if (!isActive) {
      if (tickRef.current) clearInterval(tickRef.current);
      return;
    }
    tickRef.current = setInterval(() => setTick((t) => t + 1), 1000);
    return () => {
      if (tickRef.current) clearInterval(tickRef.current);
    };
  }, [isActive]);

  // Source of truth for displayed time:
  //   - running: derived from the live deadline so the seconds tick down
  //   - paused: frozen at the remainingMs snapshot
  //   - neither set yet: full phase length (initial mount, before sync runs)
  const remainingSec = (() => {
    if (isActive && endsAt !== null) {
      return Math.max(0, Math.round((endsAt - Date.now()) / 1000));
    }
    if (remainingMs !== null) {
      return Math.max(0, Math.round(remainingMs / 1000));
    }
    const mins = isFocus ? prefs.pomodoroFocusMinutes : prefs.pomodoroBreakMinutes;
    return mins * 60;
  })();

  // ─── Phase end detection ─────────────────────────────────────────────

  useEffect(() => {
    if (!isActive) return;
    if (remainingSec === 0) {
      const nextIsFocus = !isFocus;
      const nextMins = nextIsFocus ? prefs.pomodoroFocusMinutes : prefs.pomodoroBreakMinutes;
      setIsActive(false);
      setIsFocus(nextIsFocus);
      setEndsAt(null);
      setRemainingMs(nextMins * 60 * 1000);
      if (!prefs.reduceMotion) playChime();
      clearServer();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tick, isActive, remainingSec]);

  // ─── Heartbeat to keep the 15s server TTL alive ──────────────────────

  useEffect(() => {
    if (!isActive || !endsAt) {
      if (heartbeatRef.current) clearInterval(heartbeatRef.current);
      return;
    }
    pushState({ isActive: true, isFocus, endsAt });
    heartbeatRef.current = setInterval(() => {
      pushState({ isActive: true, isFocus, endsAt });
    }, HEARTBEAT_MS);
    return () => {
      if (heartbeatRef.current) clearInterval(heartbeatRef.current);
    };
  }, [isActive, endsAt, isFocus, pushState]);

  // ─── Visibility-aware heartbeat ──────────────────────────────────────

  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden) {
        if (heartbeatRef.current) clearInterval(heartbeatRef.current);
      } else if (isActive && endsAt) {
        pushState({ isActive: true, isFocus, endsAt });
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [isActive, endsAt, isFocus, pushState]);

  // ─── Controls ────────────────────────────────────────────────────────

  const toggleTimer = () => {
    if (draggedRef.current) return;
    if (!isActive) {
      // Resume — pick up where we paused, or start a fresh phase.
      const mins = isFocus ? prefs.pomodoroFocusMinutes : prefs.pomodoroBreakMinutes;
      const leftMs = remainingMs !== null && remainingMs > 0 ? remainingMs : mins * 60 * 1000;
      setEndsAt(Date.now() + leftMs);
      setRemainingMs(null);
      setIsActive(true);
    } else {
      // Pause — snapshot remaining time and stop the server-side session.
      const leftMs = endsAt !== null ? Math.max(0, endsAt - Date.now()) : 0;
      setRemainingMs(leftMs);
      setEndsAt(null);
      setIsActive(false);
      clearServer();
    }
  };

  const resetTimer = () => {
    if (draggedRef.current) return;
    setIsActive(false);
    const mins = isFocus ? prefs.pomodoroFocusMinutes : prefs.pomodoroBreakMinutes;
    setRemainingMs(mins * 60 * 1000);
    setEndsAt(null);
    clearServer();
  };

  const skipPhase = () => {
    if (draggedRef.current) return;
    setIsActive(false);
    const nextIsFocus = !isFocus;
    const nextMins = nextIsFocus ? prefs.pomodoroFocusMinutes : prefs.pomodoroBreakMinutes;
    setIsFocus(nextIsFocus);
    setRemainingMs(nextMins * 60 * 1000);
    setEndsAt(null);
    if (!prefs.reduceMotion) playChime();
    clearServer();
  };

  if (!hydrated) return null;

  // ─── Collapsed view ──────────────────────────────────────────────────

  if (isMinimized) {
    const showTime = isActive;
    return (
      <div
        ref={elRef}
        style={wrapperStyle}
        className="z-modal"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
      >
        <button
          type="button"
          onClick={() => { if (draggedRef.current) return; setIsMinimized(false); }}
          aria-label={showTime ? `Expand Pomodoro timer (${formatTime(remainingSec)} remaining)` : 'Expand Pomodoro timer'}
          className={[
            'inline-flex h-12 items-center justify-center rounded-lg shadow-overlay transition-colors',
            showTime ? 'gap-2 px-3' : 'w-12 px-0',
            isFocus ? 'bg-lumi-500 text-white hover:bg-lumi-600' : 'bg-success-500 text-white hover:bg-success-600',
          ].join(' ')}
        >
          <Clock className="h-5 w-5 flex-none" aria-hidden="true" />
          {showTime && (
            <span className="text-base font-bold tabular-nums" aria-hidden="true">
              {formatTime(remainingSec)}
            </span>
          )}
        </button>
      </div>
    );
  }

  // ─── Expanded view ───────────────────────────────────────────────────

  return (
    <div
      ref={elRef}
      role="region"
      aria-label="Pomodoro timer"
      style={wrapperStyle}
      className="z-modal w-64 rounded-xl border border-line bg-surface p-4 shadow-overlay select-none"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
    >
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span
            className={[
              'h-2 w-2 rounded-full',
              isActive && !prefs.reduceMotion ? 'animate-pulse' : '',
              isFocus ? 'bg-lumi-500' : 'bg-success-500',
            ].join(' ')}
            aria-hidden="true"
          />
          <span className="text-xs font-bold uppercase tracking-wider text-ink-secondary">
            {isFocus ? 'Focus time' : 'Break time'}
          </span>
        </div>
        <button
          type="button"
          data-pomodoro-control
          onClick={() => { if (draggedRef.current) return; setIsMinimized(true); }}
          aria-label="Minimize timer"
          className="inline-flex h-7 w-7 items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink-primary"
        >
          <Minus className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="mb-4 text-center text-4xl font-bold tabular-nums text-ink-primary" aria-live="polite">
        {formatTime(remainingSec)}
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          data-pomodoro-control
          onClick={toggleTimer}
          className={['btn btn-md flex-1', isActive ? 'btn-soft' : 'btn-primary'].join(' ')}
        >
          {isActive ? <Pause className="h-4 w-4" aria-hidden="true" /> : <Play className="h-4 w-4" aria-hidden="true" />}
          {isActive ? 'Pause' : 'Start'}
        </button>
        <button
          type="button"
          data-pomodoro-control
          onClick={resetTimer}
          aria-label="Reset timer"
          className="btn btn-md btn-secondary w-11 px-0"
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          data-pomodoro-control
          onClick={skipPhase}
          aria-label="Skip current phase"
          className="btn btn-md btn-secondary w-11 px-0"
        >
          <SkipForward className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <p className="mt-3 text-center text-[11px] font-medium text-ink-subtle">
        Pomodoro · {prefs.pomodoroFocusMinutes}/{prefs.pomodoroBreakMinutes} min
      </p>
    </div>
  );
}
