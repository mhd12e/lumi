import { useState } from 'react';
import { Link } from 'react-router-dom';
import { usePrefsStore } from '../stores/prefs.store';
import { useAuthStore } from '../stores/auth.store';
import { Volume2, Paintbrush, Accessibility, RotateCcw, Play, Type, Sun, BookOpen, Eye, Timer, Sparkles } from 'lucide-react';

type Tab = 'audio' | 'display' | 'focus' | 'accessibility';

function ClayToggle({ enabled, onToggle, label }: { enabled: boolean; onToggle: () => void; label: string }) {
  return (
    <button
      onClick={onToggle}
      role="switch"
      aria-checked={enabled}
      aria-label={label}
      className="shrink-0"
      style={{
        position: 'relative',
        width: 52,
        height: 28,
        borderRadius: 999,
        background: enabled ? '#F97316' : '#e5e7eb',
        border: `2px solid ${enabled ? '#EA580C' : '#d1d5db'}`,
        boxShadow: enabled ? 'none' : '3px 3px 0px #d1d5db',
        transition: 'all 0.15s ease',
      }}
    >
      <span
        style={{
          position: 'absolute',
          top: 2,
          left: enabled ? 24 : 2,
          width: 20,
          height: 20,
          borderRadius: '50%',
          background: '#fff',
          border: '2px solid #d1d5db',
          boxShadow: '2px 2px 0px rgba(0,0,0,0.1)',
          transition: 'left 0.15s ease',
        }}
      />
    </button>
  );
}

export function SettingsPage() {
  const [tab, setTab] = useState<Tab>('audio');
  const prefs = usePrefsStore();
  const { student } = useAuthStore();
  // Pomodoro defaults ON for any student tagged ADHD (including dual-tag students).
  const studentProfileTypes = (student?.profiles ?? []).map((p) => p.profile?.type);
  const isAdhd = studentProfileTypes.includes('ADHD');
  const pomodoroDefault = isAdhd;
  const pomodoroEnabled = prefs.pomodoroMode ?? pomodoroDefault;

  const tabs: { key: Tab; label: string; icon: React.ReactNode }[] = [
    { key: 'audio', label: 'Audio', icon: <Volume2 size={18} /> },
    { key: 'display', label: 'Display', icon: <Paintbrush size={18} /> },
    { key: 'focus', label: 'Focus', icon: <Timer size={18} /> },
    { key: 'accessibility', label: 'Accessibility', icon: <Accessibility size={18} /> },
  ];

  const themeOptions = [
    { key: 'profile' as const, label: 'Auto', bg: '#f3f4f6', text: '#1f2937', border: '#d1d5db', icon: <Sun size={20} /> },
    { key: 'light' as const, label: 'Light', bg: '#ffffff', text: '#1f2937', border: '#e5e7eb', icon: <Sun size={20} /> },
    { key: 'cream' as const, label: 'Cream', bg: '#FBF0D9', text: '#1a1a1a', border: '#d4a574', icon: <BookOpen size={20} /> },
  ];

  return (
      <main className="max-w-3xl mx-auto px-4 py-8">
        <h2 className="text-3xl font-extrabold text-gray-900 mb-1">Settings</h2>
        <p className="text-sm text-gray-500 font-medium mb-8">Customize your learning experience</p>

        {/* Tabs - fixed height to prevent shift on switch */}
        <div className="clay p-2 mb-8 flex gap-2" style={{ borderRadius: 20, height: 60 }} role="tablist">
          {tabs.map((t) => {
            const active = tab === t.key;
            return (
              <button
                key={t.key}
                onClick={() => setTab(t.key)}
                role="tab"
                aria-selected={active}
                className={`flex-1 rounded-2xl text-sm font-bold flex items-center justify-center gap-2 ${active ? 'clay-press-green' : 'clay-press'}`}
                style={{
                  background: active ? '#F97316' : 'transparent',
                  color: active ? '#fff' : '#6b7280',
                  border: `2px solid ${active ? '#EA580C' : 'transparent'}`,
                  boxShadow: active ? 'none' : 'transparent 4px 4px 0px',
                  transition: 'all 0.15s ease',
                }}
              >
                {t.icon}
                {t.label}
              </button>
            );
          })}
        </div>

        {/* Audio Tab */}
        {tab === 'audio' && (
          <div className="space-y-6" role="tabpanel">
            {/* Playback Speed */}
            <div className="clay p-6">
              <div className="flex justify-between items-center mb-4">
                <div className="flex items-center gap-3">
                  <div className="clay-sm p-2 rounded-xl">
                    <Play size={20} className="text-lumi-600" />
                  </div>
                  <div>
                    <p className="font-bold text-gray-900">Playback Speed</p>
                    <p className="text-sm text-gray-500">How fast the narration plays</p>
                  </div>
                </div>
                <span
                  className="clay-sm px-4 py-2 rounded-xl text-2xl font-extrabold text-lumi-600"
                >
                  {prefs.playbackSpeed}x
                </span>
              </div>
              <div className="clay-sm p-4 rounded-2xl">
                <input
                  type="range"
                  min={0.5}
                  max={2}
                  step={0.1}
                  value={prefs.playbackSpeed}
                  onChange={(e) => prefs.set('playbackSpeed', parseFloat(e.target.value))}
                  aria-label="Playback speed"
                  className="clay-range"
                />
              </div>
            </div>

            {/* Auto-play */}
            <div className="clay p-6 flex justify-between items-center">
              <div className="flex items-center gap-3">
                <div className="clay-sm p-2 rounded-xl">
                  <Volume2 size={20} className="text-lumi-600" />
                </div>
                <div>
                  <p className="font-bold text-gray-900">Auto-play Audio</p>
                  <p className="text-sm text-gray-500">Start narration automatically when opening a lesson</p>
                </div>
              </div>
              <ClayToggle enabled={prefs.autoPlay} onToggle={() => prefs.set('autoPlay', !prefs.autoPlay)} label="Auto-play Audio" />
            </div>

            {/* Auto-play next */}
            <div className="clay p-6 flex justify-between items-center">
              <div className="flex items-center gap-3">
                <div className="clay-sm p-2 rounded-xl">
                  <Play size={20} className="text-lumi-600" />
                </div>
                <div>
                  <p className="font-bold text-gray-900">Auto-play Next Section</p>
                  <p className="text-sm text-gray-500">Advance to the next part automatically when audio ends</p>
                </div>
              </div>
              <ClayToggle enabled={prefs.autoPlayNextSection} onToggle={() => prefs.set('autoPlayNextSection', !prefs.autoPlayNextSection)} label="Auto-play Next Section" />
            </div>

            {/* Word Highlighting */}
            <div className="clay p-6 flex justify-between items-center">
              <div className="flex items-center gap-3">
                <div className="clay-sm p-2 rounded-xl">
                  <Type size={20} className="text-lumi-600" />
                </div>
                <div>
                  <p className="font-bold text-gray-900">Word Highlighting</p>
                  <p className="text-sm text-gray-500">Highlight each word as it's read aloud</p>
                </div>
              </div>
              <ClayToggle enabled={prefs.highlightWords} onToggle={() => prefs.set('highlightWords', !prefs.highlightWords)} label="Word Highlighting" />
            </div>
          </div>
        )}

        {/* Display Tab */}
        {tab === 'display' && (
          <div className="space-y-6" role="tabpanel">
            {/* Font Size */}
            <div className="clay p-6">
              <div className="flex justify-between items-center mb-4">
                <div className="flex items-center gap-3">
                  <div className="clay-sm p-2 rounded-xl">
                    <Type size={20} className="text-lumi-600" />
                  </div>
                  <div>
                    <p className="font-bold text-gray-900">Font Size Adjustment</p>
                    <p className="text-sm text-gray-500">Make text larger or smaller than the default</p>
                  </div>
                </div>
                <span className="clay-sm px-4 py-2 rounded-xl text-lg font-extrabold text-gray-700">
                  {prefs.fontSizeAdjust >= 0 ? '+' : ''}{prefs.fontSizeAdjust}px
                </span>
              </div>
              <div className="clay-sm p-4 rounded-2xl">
                <input
                  type="range"
                  min={-8}
                  max={16}
                  step={1}
                  value={prefs.fontSizeAdjust}
                  onChange={(e) => prefs.set('fontSizeAdjust', parseInt(e.target.value))}
                  aria-label="Font size adjustment"
                  className="clay-range"
                />
              </div>
              <div className="clay-sm mt-4 p-4 rounded-2xl" style={{ background: '#FFFBF5' }}>
                <p style={{ fontSize: `${16 + prefs.fontSizeAdjust}px` }} className="text-gray-700 font-medium">
                  Preview: This is how your text will look.
                </p>
              </div>
            </div>

            {/* Theme */}
            <div className="clay p-6">
              <div className="flex items-center gap-3 mb-4">
                <div className="clay-sm p-2 rounded-xl">
                  <Sun size={20} className="text-lumi-600" />
                </div>
                <div>
                  <p className="font-bold text-gray-900">Color Theme</p>
                  <p className="text-sm text-gray-500">Choose how lessons look</p>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                {themeOptions.map((t) => {
                  const active = prefs.theme === t.key;
                  return (
                    <button
                      key={t.key}
                      onClick={() => prefs.set('theme', t.key)}
                      aria-pressed={active}
                      className="clay-btn p-3 rounded-2xl text-center transition-all relative"
                      style={{
                        backgroundColor: t.bg,
                        color: t.text,
                        borderColor: active ? '#F97316' : t.border,
                        boxShadow: active ? 'none' : undefined,
                      }}
                    >
                      {active && (
                        <span className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-lumi-500 flex items-center justify-center" style={{ border: '2px solid #fff', boxShadow: '1px 1px 0px #EA580C' }}>
                          <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12" /></svg>
                        </span>
                      )}
                      <div className="flex justify-center mb-2">{t.icon}</div>
                      <span className="text-xs font-bold">{t.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Line Spacing */}
            <div className="clay p-6">
              <div className="flex items-center gap-3 mb-4">
                <div className="clay-sm p-2 rounded-xl">
                  <Eye size={20} className="text-lumi-600" />
                </div>
                <div>
                  <p className="font-bold text-gray-900">Line Spacing</p>
                  <p className="text-sm text-gray-500">Space between lines of text</p>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                {([
                  { key: 'compact', label: 'Compact', preview: 1.4 },
                  { key: 'normal', label: 'Normal', preview: 1.7 },
                  { key: 'relaxed', label: 'Relaxed', preview: 2.2 },
                ] as const).map((s) => {
                  const active = prefs.lineSpacing === s.key;
                  return (
                  <button
                    key={s.key}
                    onClick={() => prefs.set('lineSpacing', s.key)}
                    aria-pressed={active}
                    className="clay-btn p-4 rounded-2xl transition-all relative"
                    style={{
                      background: active ? '#FFF7ED' : '#fff',
                      borderColor: active ? '#F97316' : undefined,
                      boxShadow: active ? 'none' : undefined,
                    }}
                  >
                    {active && (
                      <span className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-lumi-500 flex items-center justify-center" style={{ border: '2px solid #fff', boxShadow: '1px 1px 0px #EA580C' }}>
                        <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12" /></svg>
                      </span>
                    )}
                    <p className="text-sm font-bold text-gray-900 mb-2">{s.label}</p>
                    <div className="text-xs text-gray-500 font-medium" style={{ lineHeight: s.preview }}>
                      Sample text<br />with this<br />spacing
                    </div>
                  </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Focus Tab */}
        {tab === 'focus' && (
          <div className="space-y-6" role="tabpanel">
            <div className="clay p-6">
              <div className="flex justify-between items-center mb-4">
                <div className="flex items-center gap-3">
                  <div className="clay-sm p-2 rounded-xl">
                    <Timer size={20} className="text-lumi-600" />
                  </div>
                  <div>
                    <p className="font-bold text-gray-900">Pomodoro Timer</p>
                    <p className="text-sm text-gray-500">Show a focus timer to help manage study time</p>
                  </div>
                </div>
                <ClayToggle
                  enabled={pomodoroEnabled}
                  onToggle={() => prefs.set('pomodoroMode', !pomodoroEnabled)}
                  label="Pomodoro Timer"
                />
              </div>

              {pomodoroEnabled && (
                <div className="grid grid-cols-2 gap-4 mt-6 animate-slide-in">
                  <div className="clay-sm p-4 rounded-2xl">
                    <p className="text-xs font-bold text-gray-400 uppercase mb-2">Focus (mins)</p>
                    <div className="flex gap-2">
                      {[15, 25, 45].map(m => (
                        <button 
                          key={m}
                          onClick={() => prefs.set('pomodoroFocusMinutes', m)}
                          className={`flex-1 py-2 rounded-xl text-sm font-bold border transition-colors ${prefs.pomodoroFocusMinutes === m ? 'bg-lumi-500 text-white border-lumi-600' : 'bg-white text-gray-500 border-gray-200'}`}
                        >
                          {m}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="clay-sm p-4 rounded-2xl">
                    <p className="text-xs font-bold text-gray-400 uppercase mb-2">Break (mins)</p>
                    <div className="flex gap-2">
                      {[3, 5, 10].map(m => (
                        <button 
                          key={m}
                          onClick={() => prefs.set('pomodoroBreakMinutes', m)}
                          className={`flex-1 py-2 rounded-xl text-sm font-bold border transition-colors ${prefs.pomodoroBreakMinutes === m ? 'bg-lumi-500 text-white border-lumi-600' : 'bg-white text-gray-500 border-gray-200'}`}
                        >
                          {m}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
            
            {isAdhd && (
              <div className="p-4 bg-lumi-50 rounded-2xl border-2 border-dashed border-lumi-200 text-sm text-lumi-800 font-medium text-center inline-flex items-center justify-center gap-2 w-full">
                <Sparkles size={16} aria-hidden="true" />
                Recommended for ADHD profiles to stay in the flow.
              </div>
            )}
          </div>
        )}

        {/* Accessibility Tab */}
        {tab === 'accessibility' && (
          <div className="space-y-6" role="tabpanel">
            <div className="clay p-6 flex justify-between items-center">
              <div className="flex items-center gap-3">
                <div className="clay-sm p-2 rounded-xl">
                  <BookOpen size={20} className="text-lumi-600" />
                </div>
                <div>
                  <p className="font-bold text-gray-900">Glossary Underlines</p>
                  <p className="text-sm text-gray-500">Show dotted underlines on words that have definitions</p>
                </div>
              </div>
              <ClayToggle enabled={prefs.glossaryUnderlines} onToggle={() => prefs.set('glossaryUnderlines', !prefs.glossaryUnderlines)} label="Glossary Underlines" />
            </div>

            <div className="clay p-6 flex justify-between items-center">
              <div className="flex items-center gap-3">
                <div className="clay-sm p-2 rounded-xl">
                  <Eye size={20} className="text-lumi-600" />
                </div>
                <div>
                  <p className="font-bold text-gray-900">Reduce Motion</p>
                  <p className="text-sm text-gray-500">Minimize animations and transitions</p>
                </div>
              </div>
              <ClayToggle enabled={prefs.reduceMotion} onToggle={() => prefs.set('reduceMotion', !prefs.reduceMotion)} label="Reduce Motion" />
            </div>

            {/* Reset All */}
            <div className="clay p-6">
              <div className="flex items-center gap-3 mb-4">
                <div className="clay-sm p-2 rounded-xl">
                  <RotateCcw size={20} className="text-red-500" />
                </div>
                <div>
                  <p className="font-bold text-gray-900">Reset All Settings</p>
                  <p className="text-sm text-gray-500">Restore everything to default values</p>
                </div>
              </div>
              <button
                onClick={() => { prefs.reset(); }}
                className="clay-btn px-5 py-2.5 rounded-xl text-sm font-bold text-red-600 transition-all hover:bg-red-50"
                style={{ borderColor: '#fca5a5', ['--clay-shadow' as any]: '#fca5a5', boxShadow: '3px 3px 0px #fca5a5' }}
              >
                <span className="flex items-center gap-2">
                  <RotateCcw size={16} />
                  Reset to Defaults
                </span>
              </button>
            </div>
          </div>
        )}
      </main>
  );
}
