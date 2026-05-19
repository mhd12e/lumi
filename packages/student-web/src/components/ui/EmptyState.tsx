import { ReactNode } from 'react';

interface EmptyStateProps {
  icon?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
}

export function EmptyState({ icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="card flex flex-col items-center justify-center text-center px-6 py-12">
      {icon ? (
        <div className="mb-4 inline-flex h-14 w-14 items-center justify-center rounded-full bg-surface-muted text-ink-muted" aria-hidden="true">
          {icon}
        </div>
      ) : null}
      <h3 className="text-lg font-bold text-ink-primary">{title}</h3>
      {description ? <p className="mt-1.5 max-w-md text-base text-ink-muted">{description}</p> : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}
