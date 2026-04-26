import { useEffect, useState, useRef } from 'react';
import { useIsFetching } from '@tanstack/react-query';
import { useLocation } from 'react-router-dom';

export function LoadingBar() {
  const isFetching = useIsFetching();
  const location = useLocation();
  const [visible, setVisible] = useState(false);
  const [progress, setProgress] = useState(0);
  const timerRef = useRef<ReturnType<typeof setTimeout>>();
  const intervalRef = useRef<ReturnType<typeof setInterval>>();

  useEffect(() => {
    if (isFetching > 0) {
      // 200ms grace period — most navs finish before the bar appears
      timerRef.current = setTimeout(() => {
        setVisible(true);
        setProgress(15);
        // Trickle progress
        intervalRef.current = setInterval(() => {
          setProgress(p => Math.min(p + Math.random() * 10, 90));
        }, 300);
      }, 200);
    } else {
      clearTimeout(timerRef.current);
      clearInterval(intervalRef.current);
      if (visible) {
        setProgress(100);
        setTimeout(() => {
          setVisible(false);
          setProgress(0);
        }, 200);
      }
    }
    return () => {
      clearTimeout(timerRef.current);
      clearInterval(intervalRef.current);
    };
  }, [isFetching > 0, location.pathname]);

  if (!visible && progress === 0) return null;

  return (
    <div
      className="fixed top-0 left-0 right-0 z-toast h-0.5"
      style={{ opacity: visible ? 1 : 0, transition: 'opacity 0.2s' }}
    >
      <div
        className="h-full bg-emerald-500"
        style={{
          width: `${progress}%`,
          transition: progress === 100 ? 'width 0.15s ease-out' : 'width 0.3s ease-out',
          boxShadow: '0 0 8px rgba(16, 185, 129, 0.4)',
        }}
      />
    </div>
  );
}
