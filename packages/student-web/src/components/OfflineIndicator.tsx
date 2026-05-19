import { useState, useEffect } from 'react';
import { WifiOff } from 'lucide-react';

export function OfflineIndicator() {
  const [isOffline, setIsOffline] = useState(!navigator.onLine);

  useEffect(() => {
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  if (!isOffline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-1/2 -translate-x-1/2 z-toast inline-flex items-center gap-2 rounded-lg border border-warning-500/30 bg-warning-50 px-4 py-2.5 text-sm font-semibold text-warning-700 shadow-overlay animate-slide-in"
    >
      <WifiOff className="h-4 w-4" aria-hidden="true" />
      You're offline — cached lessons still work.
    </div>
  );
}
