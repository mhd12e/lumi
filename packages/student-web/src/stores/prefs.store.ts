import { create } from 'zustand';

interface PrefsState {
  // Audio
  playbackSpeed: number;
  autoPlay: boolean;
  autoPlayNextSection: boolean;
  highlightWords: boolean;

  // Focus & Focus Timer
  pomodoroMode: boolean | undefined;
  pomodoroFocusMinutes: number;
  pomodoroBreakMinutes: number;

  // Display
  fontSizeAdjust: number;
  theme: 'profile' | 'light' | 'high-contrast' | 'cream';
  lineSpacing: 'compact' | 'normal' | 'relaxed';

  // Accessibility
  glossaryUnderlines: boolean;
  reduceMotion: boolean;

  // Actions
  set: <K extends keyof PrefsState>(key: K, value: PrefsState[K]) => void;
  reset: () => void;
}

const STORAGE_KEY = 'lumi_prefs';

const DEFAULTS = {
  playbackSpeed: 1,
  autoPlay: false,
  autoPlayNextSection: false,
  highlightWords: true,
  pomodoroMode: undefined,
  pomodoroFocusMinutes: 25,
  pomodoroBreakMinutes: 5,
  fontSizeAdjust: 0,
  theme: 'profile' as const,
  lineSpacing: 'normal' as const,
  glossaryUnderlines: true,
  reduceMotion: false,
};

function loadFromStorage(): Partial<PrefsState> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function saveToStorage(state: any) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {}
}

export const usePrefsStore = create<PrefsState>((set, get) => {
  const saved = loadFromStorage();

  return {
    ...DEFAULTS,
    ...saved,

    set: (key, value) => {
      set({ [key]: value } as any);
      const s = get();
      saveToStorage({
        playbackSpeed: s.playbackSpeed,
        autoPlay: s.autoPlay,
        autoPlayNextSection: s.autoPlayNextSection,
        highlightWords: s.highlightWords,
        pomodoroMode: s.pomodoroMode,
        pomodoroFocusMinutes: s.pomodoroFocusMinutes,
        pomodoroBreakMinutes: s.pomodoroBreakMinutes,
        fontSizeAdjust: s.fontSizeAdjust,
        theme: s.theme,
        lineSpacing: s.lineSpacing,
        glossaryUnderlines: s.glossaryUnderlines,
        reduceMotion: s.reduceMotion,
      });
    },

    reset: () => {
      set(DEFAULTS);
      localStorage.removeItem(STORAGE_KEY);
    },
  };
});
