import { ReactNode } from 'react';

interface SwitchProps {
  checked: boolean;
  onCheckedChange: (next: boolean) => void;
  label: ReactNode;
  description?: ReactNode;
  disabled?: boolean;
  id?: string;
}

/**
 * Accessible switch (replaces the old ClayToggle). Renders as a button with
 * role="switch" so screen readers announce on/off state.
 */
export function Switch({ checked, onCheckedChange, label, description, disabled, id }: SwitchProps) {
  return (
    <div className="flex items-center justify-between gap-4 py-2">
      <div className="flex-1 min-w-0">
        <p id={id ? `${id}-label` : undefined} className="text-base font-semibold text-ink-primary">{label}</p>
        {description ? <p className="text-sm text-ink-muted mt-0.5">{description}</p> : null}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={id ? `${id}-label` : undefined}
        disabled={disabled}
        onClick={() => onCheckedChange(!checked)}
        className={[
          'relative inline-flex h-7 w-12 flex-none items-center rounded-full transition-colors',
          'disabled:opacity-50',
          checked ? 'bg-lumi-500' : 'bg-line-strong',
        ].join(' ')}
      >
        <span
          aria-hidden="true"
          className={[
            'inline-block h-5 w-5 rounded-full bg-white shadow-card transition-transform',
            checked ? 'translate-x-6' : 'translate-x-1',
          ].join(' ')}
        />
      </button>
    </div>
  );
}
