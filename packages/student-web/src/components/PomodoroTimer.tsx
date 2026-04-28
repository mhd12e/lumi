import React, { useState, useEffect, useRef } from 'react';
import { Play, Pause, RotateCcw, SkipForward, Clock } from 'lucide-react';
import { usePrefsStore } from '../stores/prefs.store';

/**
 * Soft two-note chime synthesized via Web Audio API. No asset needed.
 * Skipped when the user prefers reduced motion (treats audio cue as
 * non-essential motion) or when the page is hidden.
 */
function playChime() {
  if (typeof window === 'undefined' || document.hidden) return;
  try {
    const Ctx = window.AudioContext || (window as any).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const now = ctx.currentTime;
    const tones = [
      { freq: 880, start: now, dur: 0.35 },        // A5
      { freq: 1318.5, start: now + 0.18, dur: 0.5 }, // E6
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

export function PomodoroTimer() {
  const prefs = usePrefsStore();
  const [isActive, setIsActive] = useState(false);
  const [isFocus, setIsFocus] = useState(true);
  const [timeLeft, setTimeLeft] = useState(prefs.pomodoroFocusMinutes * 60);
  const [isMinimized, setIsMinimized] = useState(false);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  // Sync with prefs change if not active
  useEffect(() => {
    if (!isActive) {
      setTimeLeft((isFocus ? prefs.pomodoroFocusMinutes : prefs.pomodoroBreakMinutes) * 60);
    }
  }, [prefs.pomodoroFocusMinutes, prefs.pomodoroBreakMinutes, isFocus, isActive]);

  useEffect(() => {
    if (isActive && timeLeft > 0) {
      timerRef.current = setInterval(() => {
        setTimeLeft((v) => v - 1);
      }, 1000);
    } else if (timeLeft === 0) {
      handlePhaseEnd();
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isActive, timeLeft]);

  const handlePhaseEnd = () => {
    setIsActive(false);
    const nextIsFocus = !isFocus;
    setIsFocus(nextIsFocus);
    setTimeLeft((nextIsFocus ? prefs.pomodoroFocusMinutes : prefs.pomodoroBreakMinutes) * 60);
    if (!prefs.reduceMotion) playChime();
  };

  const toggleTimer = () => setIsActive(!isActive);
  
  const resetTimer = () => {
    setIsActive(false);
    setTimeLeft((isFocus ? prefs.pomodoroFocusMinutes : prefs.pomodoroBreakMinutes) * 60);
  };

  const skipPhase = () => {
    handlePhaseEnd();
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  if (isMinimized) {
    return (
      <button
        onClick={() => setIsMinimized(false)}
        className="fixed bottom-6 right-6 w-14 h-14 rounded-2xl bg-lumi-500 text-white shadow-lg flex items-center justify-center hover:scale-110 transition-transform z-modal clay"
        style={{ border: '2px solid #EA580C' }}
      >
        <Clock size={28} />
      </button>
    );
  }

  return (
    <div 
      className="fixed bottom-6 right-6 p-4 rounded-2xl bg-white border-2 border-lumi-200 shadow-xl z-modal clay w-64 animate-slide-in"
      style={{ fontFamily: 'Nunito, sans-serif' }}
    >
      <div className="flex justify-between items-center mb-3">
        <div className="flex items-center gap-2">
          <div className={`w-2 h-2 rounded-full ${isActive && !prefs.reduceMotion ? 'animate-pulse' : ''} ${isFocus ? 'bg-orange-500' : 'bg-green-500'}`} />
          <span className="text-sm font-bold text-lumi-800 uppercase tracking-wider">
            {isFocus ? 'Focus Time' : 'Break Time'}
          </span>
        </div>
        <button 
          onClick={() => setIsMinimized(true)}
          className="text-gray-400 hover:text-lumi-600 transition-colors"
        >
          <Pause size={16} className="rotate-90" />
        </button>
      </div>

      <div className="text-4xl font-black text-center mb-4 text-lumi-900 tabular-nums">
        {formatTime(timeLeft)}
      </div>

      <div className="flex justify-center gap-2">
        <button
          onClick={toggleTimer}
          className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-xl font-bold transition-colors ${
            isActive ? 'bg-lumi-100 text-lumi-700 hover:bg-lumi-200' : 'bg-lumi-500 text-white hover:bg-lumi-600'
          }`}
        >
          {isActive ? <Pause size={18} /> : <Play size={18} />}
          {isActive ? 'Pause' : 'Start'}
        </button>
        <button
          onClick={resetTimer}
          className="p-2 rounded-xl bg-gray-50 text-gray-500 hover:bg-gray-100 transition-colors"
          title="Reset"
        >
          <RotateCcw size={18} />
        </button>
        <button
          onClick={skipPhase}
          className="p-2 rounded-xl bg-gray-50 text-gray-500 hover:bg-gray-100 transition-colors"
          title="Skip"
        >
          <SkipForward size={18} />
        </button>
      </div>

      <div className="mt-3 text-[10px] text-center text-gray-400 font-medium">
        Pomodoro &bull; {prefs.pomodoroFocusMinutes}/{prefs.pomodoroBreakMinutes} min
      </div>
    </div>
  );
}
