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
      className="clay"
      style={{
        position: 'fixed',
        bottom: '16px',
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: 50,
        display: 'flex',
        alignItems: 'center',
        gap: '10px',
        padding: '12px 20px',
        fontFamily: 'Nunito, sans-serif',
        fontSize: '14px',
        fontWeight: 700,
        color: '#92400e',
        backgroundColor: '#fef3c7',
        animation: 'fadeIn 0.3s ease-out',
      }}
    >
      <WifiOff size={18} strokeWidth={2.5} aria-hidden="true" />
      <span>You're offline -- cached lessons still work</span>
    </div>
  );
}
