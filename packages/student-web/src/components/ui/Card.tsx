import { HTMLAttributes, ReactNode } from 'react';

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  padded?: boolean;
  elevated?: boolean;
}

export function Card({ padded, elevated, className = '', children, ...rest }: CardProps) {
  return (
    <div
      className={[
        'card',
        padded ? 'p-5' : '',
        elevated ? 'shadow-elevated' : '',
        className,
      ].filter(Boolean).join(' ')}
      {...rest}
    >
      {children}
    </div>
  );
}

export function CardHeader({ title, subtitle, action }: { title: ReactNode; subtitle?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 mb-4">
      <div className="min-w-0">
        <h3 className="text-lg font-bold text-ink-primary truncate">{title}</h3>
        {subtitle ? <p className="text-sm text-ink-muted mt-0.5">{subtitle}</p> : null}
      </div>
      {action ? <div className="flex-none">{action}</div> : null}
    </div>
  );
}
