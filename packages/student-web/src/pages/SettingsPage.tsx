import { useState } from 'react';
import { usePrefsStore } from '../stores/prefs.store';
import { useAuthStore } from '../stores/auth.store';
import {
  Volume2, Paintbrush, Accessibility, RotateCcw, Play, Type, Sun,
  BookOpen, Eye, Timer, Sparkles, Check, Lightbulb, MessageCircle,
} from 'lucide-react';
import { Card } from '../components/ui/Card';
import { Switch } from '../components/ui/Switch';
import { Button } from '../components/ui/Button';
import { Banner } from '../components/ui/Banner';

type Tab = 'audio' | 'display' | 'focus' | 'accessibility';

interface Row {
  icon: React.ReactNode;
  title: string;
  description: string;
  children?: React.ReactNode;
  control?: React.ReactNode;
}

function SettingRow({ icon, title, description, children, control }: Row) {
  return (
    <div className="py-1">
      <div className="flex items-start justify-between gap-4">
        <div className="flex flex-1 items-start gap-3">
          <span className="inline-flex h-9 w-9 flex-none items-center justify-center rounded-md bg-lumi-50 text-lumi-700" aria-hidden="true">
            {icon}
          </span>
          <div className="min-w-0">
            <p className="font-bold text-ink-primary">{title}</p>
            <p className="text-sm text-ink-muted">{description}</p>
          </div>
        </div>
        {control ? <div className="flex-none">{control}</div> : null}
      </div>
      {children ? <div className="mt-4">{children}</div> : null}
    </div>
  );
}

function SegmentedGroup<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex w-full overflow-hidden rounded-md border border-line bg-surface">
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.value)}
            className={[
              'flex-1 py-2 text-sm font-bold transition-colors',
              active ? 'bg-lumi-500 text-white' : 'text-ink-secondary hover:bg-surface-muted',
            ].join(' ')}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export function SettingsPage() {
  const [tab, setTab] = useState<Tab>('audio');
  const prefs = usePrefsStore();
  const { student } = useAuthStore();
  const studentProfileTypes = (student?.profiles ?? []).map((p) => p.profile?.type);
  const isAdhd = studentProfileTypes.includes('ADHD');
  const pomodoroEnabled = prefs.pomodoroMode ?? isAdhd;

  const tabs: { key: Tab; label: string; icon: React.ReactNode }[] = [
    { key: 'audio',         label: 'Audio',         icon: <Volume2 className="h-4 w-4" /> },
    { key: 'display',       label: 'Display',       icon: <Paintbrush className="h-4 w-4" /> },
    { key: 'focus',         label: 'Focus',         icon: <Timer className="h-4 w-4" /> },
    { key: 'accessibility', label: 'Accessibility', icon: <Accessibility className="h-4 w-4" /> },
  ];

  const themeOptions = [
    { key: 'profile' as const, label: 'Auto',  icon: <Sun className="h-4 w-4" /> },
    { key: 'light'   as const, label: 'Light', icon: <Sun className="h-4 w-4" /> },
    { key: 'cream'   as const, label: 'Cream', icon: <BookOpen className="h-4 w-4" /> },
  ];

  return (
    <main id="main" className="mx-auto max-w-3xl px-4 py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight text-ink-primary">Settings</h1>
        <p className="mt-1 text-sm text-ink-muted">Customize your learning experience.</p>
      </div>

      {/* Tabs */}
      <div role="tablist" className="mb-6 inline-flex w-full overflow-hidden rounded-lg border border-line bg-surface shadow-card">
        {tabs.map((t) => {
          const active = tab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(t.key)}
              className={[
                'inline-flex flex-1 items-center justify-center gap-2 px-3 py-2.5 text-sm font-semibold transition-colors',
                active ? 'bg-lumi-500 text-white' : 'text-ink-secondary hover:bg-surface-muted',
              ].join(' ')}
            >
              {t.icon}
              <span className="hidden sm:inline">{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* Audio */}
      {tab === 'audio' && (
        <div role="tabpanel" className="space-y-3">
          <Card padded>
            <SettingRow
              icon={<Play className="h-4 w-4" />}
              title="Playback speed"
              description="How fast the narration plays."
              control={
                <span className="rounded-md border border-line bg-surface-subtle px-3 py-1 text-base font-bold tabular-nums text-lumi-700">
                  {prefs.playbackSpeed}×
                </span>
              }
            >
              <input
                type="range"
                min={0.5}
                max={2}
                step={0.1}
                value={prefs.playbackSpeed}
                onChange={(e) => prefs.set('playbackSpeed', parseFloat(e.target.value))}
                aria-label="Playback speed"
                className="range-styled"
              />
            </SettingRow>
          </Card>

          {/* Lesson narration — grouped */}
          <Card padded>
            <p className="mb-3 text-xs font-bold uppercase tracking-wider text-ink-muted">Lesson narration</p>
            <div className="divide-y divide-line">
              <SettingRow
                icon={<Volume2 className="h-4 w-4" />}
                title="Auto-play on open"
                description="Start the lesson narration automatically. Off by default — you choose when to begin."
                control={
                  <Switch
                    checked={prefs.autoPlay}
                    onCheckedChange={(v) => prefs.set('autoPlay', v)}
                    label="Auto-play lesson narration on open"
                  />
                }
              />
              <SettingRow
                icon={<Play className="h-4 w-4" />}
                title="Auto-play next section"
                description="Advance to the next part automatically when audio for the current section ends."
                control={
                  <Switch
                    checked={prefs.autoPlayNextSection}
                    onCheckedChange={(v) => prefs.set('autoPlayNextSection', v)}
                    label="Auto-play next section"
                  />
                }
              />
              <SettingRow
                icon={<Type className="h-4 w-4" />}
                title="Word highlighting"
                description="Highlight each word as it's read aloud."
                control={
                  <Switch
                    checked={prefs.highlightWords}
                    onCheckedChange={(v) => prefs.set('highlightWords', v)}
                    label="Word highlighting"
                  />
                }
              />
            </div>
          </Card>

          {/* Quick Check — grouped */}
          <Card padded>
            <p className="mb-3 text-xs font-bold uppercase tracking-wider text-ink-muted">Quick Check</p>
            <div className="divide-y divide-line">
              <SettingRow
                icon={<MessageCircle className="h-4 w-4" />}
                title="Feedback sounds"
                description="Play the short voice reaction after each answer (Good job!, Try again, Last try!, the answer reveal)."
                control={
                  <Switch
                    checked={prefs.autoPlayFeedback}
                    onCheckedChange={(v) => prefs.set('autoPlayFeedback', v)}
                    label="Quick Check feedback sounds"
                  />
                }
              />
              <SettingRow
                icon={<Lightbulb className="h-4 w-4" />}
                title="Read hints aloud"
                description="After a wrong answer, read the hint automatically. You can always replay it with the speaker button."
                control={
                  <Switch
                    checked={prefs.autoPlayHint}
                    onCheckedChange={(v) => prefs.set('autoPlayHint', v)}
                    label="Auto-play Quick Check hint"
                  />
                }
              />
            </div>
          </Card>
        </div>
      )}

      {/* Display */}
      {tab === 'display' && (
        <div role="tabpanel" className="space-y-3">
          <Card padded>
            <SettingRow
              icon={<Type className="h-4 w-4" />}
              title="Font size adjustment"
              description="Make text larger or smaller than the default."
              control={
                <span className="rounded-md border border-line bg-surface-subtle px-3 py-1 text-sm font-bold tabular-nums text-ink-primary">
                  {prefs.fontSizeAdjust >= 0 ? '+' : ''}{prefs.fontSizeAdjust}px
                </span>
              }
            >
              <input
                type="range"
                min={-8}
                max={16}
                step={1}
                value={prefs.fontSizeAdjust}
                onChange={(e) => prefs.set('fontSizeAdjust', parseInt(e.target.value, 10))}
                aria-label="Font size adjustment"
                className="range-styled"
              />
              <div className="mt-4 rounded-md border border-line bg-surface-subtle px-4 py-3">
                <p style={{ fontSize: `${16 + prefs.fontSizeAdjust}px` }} className="text-ink-secondary">
                  Preview: This is how your text will look.
                </p>
              </div>
            </SettingRow>
          </Card>

          <Card padded>
            <SettingRow
              icon={<Sun className="h-4 w-4" />}
              title="Color theme"
              description="Choose how lessons look."
            >
              <div className="grid grid-cols-3 gap-2">
                {themeOptions.map((t) => {
                  const active = prefs.theme === t.key;
                  return (
                    <button
                      key={t.key}
                      type="button"
                      onClick={() => prefs.set('theme', t.key)}
                      aria-pressed={active}
                      className={[
                        'relative flex flex-col items-center gap-1 rounded-md border px-2 py-3 transition-colors',
                        active
                          ? 'border-lumi-500 bg-lumi-50 text-lumi-700'
                          : 'border-line bg-surface text-ink-secondary hover:bg-surface-muted',
                      ].join(' ')}
                    >
                      {active && (
                        <span className="absolute -right-1 -top-1 inline-flex h-5 w-5 items-center justify-center rounded-full bg-lumi-500 text-white shadow-card">
                          <Check className="h-3 w-3" aria-hidden="true" />
                        </span>
                      )}
                      {t.icon}
                      <span className="text-xs font-bold">{t.label}</span>
                    </button>
                  );
                })}
              </div>
            </SettingRow>
          </Card>

          <Card padded>
            <SettingRow
              icon={<Eye className="h-4 w-4" />}
              title="Line spacing"
              description="Space between lines of text."
            >
              <SegmentedGroup
                label="Line spacing"
                value={prefs.lineSpacing}
                onChange={(v) => prefs.set('lineSpacing', v)}
                options={[
                  { value: 'compact', label: 'Compact' },
                  { value: 'normal',  label: 'Normal' },
                  { value: 'relaxed', label: 'Relaxed' },
                ]}
              />
            </SettingRow>
          </Card>
        </div>
      )}

      {/* Focus */}
      {tab === 'focus' && (
        <div role="tabpanel" className="space-y-3">
          <Card padded>
            <SettingRow
              icon={<Timer className="h-4 w-4" />}
              title="Pomodoro timer"
              description="Show a focus timer to help manage study time."
              control={
                <Switch
                  checked={pomodoroEnabled}
                  onCheckedChange={(v) => prefs.set('pomodoroMode', v)}
                  label="Pomodoro timer"
                />
              }
            >
              {pomodoroEnabled && (
                <div className="grid grid-cols-2 gap-3 animate-slide-in">
                  <div>
                    <p className="mb-2 text-xs font-bold uppercase tracking-wide text-ink-muted">Focus (min)</p>
                    <SegmentedGroup
                      label="Focus minutes"
                      value={String(prefs.pomodoroFocusMinutes) as any}
                      onChange={(v) => prefs.set('pomodoroFocusMinutes', parseInt(v as any, 10))}
                      options={[
                        { value: '15', label: '15' },
                        { value: '25', label: '25' },
                        { value: '45', label: '45' },
                      ]}
                    />
                  </div>
                  <div>
                    <p className="mb-2 text-xs font-bold uppercase tracking-wide text-ink-muted">Break (min)</p>
                    <SegmentedGroup
                      label="Break minutes"
                      value={String(prefs.pomodoroBreakMinutes) as any}
                      onChange={(v) => prefs.set('pomodoroBreakMinutes', parseInt(v as any, 10))}
                      options={[
                        { value: '3',  label: '3' },
                        { value: '5',  label: '5' },
                        { value: '10', label: '10' },
                      ]}
                    />
                  </div>
                </div>
              )}
            </SettingRow>
          </Card>

          {isAdhd && (
            <Banner tone="info" title={undefined}>
              <span className="inline-flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                Recommended for ADHD profiles — it helps you stay in flow.
              </span>
            </Banner>
          )}
        </div>
      )}

      {/* Accessibility */}
      {tab === 'accessibility' && (
        <div role="tabpanel" className="space-y-3">
          <Card padded>
            <SettingRow
              icon={<BookOpen className="h-4 w-4" />}
              title="Glossary underlines"
              description="Show dotted underlines on words that have definitions."
              control={
                <Switch
                  checked={prefs.glossaryUnderlines}
                  onCheckedChange={(v) => prefs.set('glossaryUnderlines', v)}
                  label="Glossary underlines"
                />
              }
            />
          </Card>

          <Card padded>
            <SettingRow
              icon={<Eye className="h-4 w-4" />}
              title="Reduce motion"
              description="Minimize animations and transitions."
              control={
                <Switch
                  checked={prefs.reduceMotion}
                  onCheckedChange={(v) => prefs.set('reduceMotion', v)}
                  label="Reduce motion"
                />
              }
            />
          </Card>

          <Card padded>
            <SettingRow
              icon={<RotateCcw className="h-4 w-4" />}
              title="Reset all settings"
              description="Restore everything to default values."
            >
              <Button variant="danger" leadingIcon={<RotateCcw className="h-4 w-4" />} onClick={() => prefs.reset()}>
                Reset to defaults
              </Button>
            </SettingRow>
          </Card>
        </div>
      )}
    </main>
  );
}
