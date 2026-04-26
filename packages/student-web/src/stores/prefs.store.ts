import { create } from 'zustand';

interface PrefsState {
  // Audio
  playbackSpeed: number;
  autoPlay: boolean;
  highlightWords: boolean;

  // Display
  fontSizeAdjust: number;
  theme: 'profile' | 'light' | 'dark' | 'high-contrast' | 'cream';
  lineSpacing: 'compact' | 'normal' | 'relaxed';

  // Accessibility
  glossaryUnderlines: boolean;
  reduceMotion: boolean;

  // Actions
  set: <K extends keyof PrefsState>(key: K, value: PrefsState[K]) => void;
  reset: () => void;
}

const STORAGE_KEY = 'learnbridge_prefs';

const DEFAULTS = {
  playbackSpeed: 1,
  autoPlay: false,
  highlightWords: true,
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
        highlightWords: s.highlightWords,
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
