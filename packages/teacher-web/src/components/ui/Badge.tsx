import { HTMLAttributes, ReactNode } from 'react';

type Tone = 'neutral' | 'brand' | 'success' | 'warning' | 'danger' | 'info';

interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: Tone;
  icon?: ReactNode;
}

const toneClass: Record<Tone, string> = {
  neutral: 'badge-neutral',
  brand:   'badge-brand',
  success: 'badge-success',
  warning: 'badge-warning',
  danger:  'badge-danger',
  info:    'badge-info',
};

export function Badge({ tone = 'neutral', icon, className = '', children, ...rest }: BadgeProps) {
  return (
    <span className={['badge', toneClass[tone], className].filter(Boolean).join(' ')} {...rest}>
      {icon ? <span className="flex-none" aria-hidden="true">{icon}</span> : null}
      {children}
    </span>
  );
}
