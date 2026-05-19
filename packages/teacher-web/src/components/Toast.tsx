import { useState, createContext, useContext, useCallback, useRef, ReactNode } from 'react';
import { CheckCircle2, AlertTriangle, AlertCircle, Info, X } from 'lucide-react';

type ToastType = 'success' | 'error' | 'info' | 'warning';

interface ToastEntry {
  id: number;
  message: string;
  type: ToastType;
}

const ToastContext = createContext<{
  addToast: (message: string, type?: ToastType) => void;
}>({ addToast: () => {} });

export function useToast() {
  return useContext(ToastContext);
}

const TYPE_META: Record<ToastType, { Icon: typeof Info; cls: string; ariaRole: 'status' | 'alert' }> = {
  success: { Icon: CheckCircle2,   cls: 'border-success-500/40 bg-success-50 text-success-700', ariaRole: 'status' },
  warning: { Icon: AlertTriangle,  cls: 'border-warning-500/40 bg-warning-50 text-warning-700', ariaRole: 'alert'  },
  error:   { Icon: AlertCircle,    cls: 'border-danger-500/40  bg-danger-50  text-danger-700',  ariaRole: 'alert'  },
  info:    { Icon: Info,           cls: 'border-info-500/40    bg-info-50    text-info-700',    ariaRole: 'status' },
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastEntry[]>([]);
  const counter = useRef(0);

  const addToast = useCallback((message: string, type: ToastType = 'info') => {
    const id = ++counter.current;
    setToasts((prev) => [...prev, { id, message, type }]);
    window.setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 5000);
  }, []);

  const dismiss = (id: number) => setToasts((prev) => prev.filter((t) => t.id !== id));

  return (
    <ToastContext.Provider value={{ addToast }}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed bottom-4 right-4 z-toast flex max-w-sm flex-col gap-2">
        {toasts.map((t) => {
          const { Icon, cls, ariaRole } = TYPE_META[t.type];
          return (
            <div
              key={t.id}
              role={ariaRole}
              className={[
                'pointer-events-auto flex items-start gap-3 rounded-lg border bg-surface px-4 py-3 shadow-overlay animate-slide-in',
                cls,
              ].join(' ')}
            >
              <Icon className="mt-0.5 h-4 w-4 flex-none" aria-hidden="true" />
              <p className="flex-1 text-sm leading-snug">{t.message}</p>
              <button
                type="button"
                onClick={() => dismiss(t.id)}
                aria-label="Dismiss notification"
                className="-mr-1 -mt-1 inline-flex h-6 w-6 flex-none items-center justify-center rounded-md text-ink-muted hover:bg-black/5"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}
