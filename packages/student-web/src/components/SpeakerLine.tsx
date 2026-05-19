import { ReactNode } from 'react';
import { Volume2 } from 'lucide-react';

interface SpeakerLineProps {
  /** Fired when the student clicks the speaker. If null the icon is hidden
   *  (no audio available for this line). */
  onSeek: (() => void) | null;
  /** The content to render. */
  children: ReactNode;
  /** Optional extra className on the wrapper. */
  className?: string;
  /** A11y label / tooltip — defaults to "Play from here". */
  label?: string;
}

/**
 * A row wrapper that hosts an opacity-0 speaker icon on the right. The
 * speaker fades in on hover (or keyboard focus) and clicking it triggers
 * `onSeek`. The icon is absolutely positioned inside a reserved 2rem
 * right gutter, so the text layout is stable — the icon never displaces
 * the surrounding content.
 *
 * Uses `group` so that ANY hover within the row reveals the icon, not
 * just hover directly on the icon.
 */
export function SpeakerLine({ onSeek, children, className, label }: SpeakerLineProps) {
  return (
    <div
      className={`group relative pr-8 ${className ?? ''}`}
    >
      {children}
      {onSeek && (
        <button
          type="button"
          onClick={onSeek}
          aria-label={label ?? 'Play from here'}
          title={label ?? 'Play from here'}
          // Sits in the reserved right gutter. `top-1` keeps it visually
          // aligned with the first text line; for multi-line rows the
          // icon stays anchored to the top of the row (so it doesn't
          // wander to a sentence's last visual line).
          className="absolute right-0 top-1 inline-flex h-6 w-6 items-center justify-center rounded-md text-ink-muted opacity-0 group-hover:opacity-100 focus-visible:opacity-100 hover:bg-surface-muted hover:text-ink-primary transition-opacity"
        >
          <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
