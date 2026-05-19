import { ReactNode } from 'react';
import { Info, CheckCircle2, AlertTriangle, AlertCircle } from 'lucide-react';

type Tone = 'info' | 'success' | 'warning' | 'danger';

const tone: Record<Tone, { cls: string; icon: ReactNode }> = {
  info:    { cls: 'banner-info',    icon: <Info className="h-4 w-4" /> },
  success: { cls: 'banner-success', icon: <CheckCircle2 className="h-4 w-4" /> },
  warning: { cls: 'banner-warning', icon: <AlertTriangle className="h-4 w-4" /> },
  danger:  { cls: 'banner-danger',  icon: <AlertCircle className="h-4 w-4" /> },
};

export function Banner({
  tone: t = 'info',
  title,
  children,
  action,
  className = '',
}: { tone?: Tone; title?: ReactNode; children?: ReactNode; action?: ReactNode; className?: string }) {
  const { cls, icon } = tone[t];
  return (
    <div role={t === 'danger' || t === 'warning' ? 'alert' : 'status'} className={[cls, 'banner', className].join(' ')}>
      <span className="flex-none mt-0.5" aria-hidden="true">{icon}</span>
      <div className="flex-1 min-w-0">
        {title ? <p className="font-semibold mb-0.5">{title}</p> : null}
        {children}
      </div>
      {action ? <div className="flex-none">{action}</div> : null}
    </div>
  );
}
