import { Outlet, useLocation } from 'react-router-dom';
import { StudentNav } from './StudentNav';
import { LoadingBar } from './LoadingBar';
import { useEffect, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';

export function AppShell() {
  const { pathname } = useLocation();
  const isFirstRender = useRef(true);
  const queryClient = useQueryClient();

  // Prefetch home page data on shell mount so "Back to Home" is always instant
  useEffect(() => {
    queryClient.prefetchQuery({ queryKey: ['progress'], queryFn: () => api.get('/me/progress') });
    queryClient.prefetchQuery({ queryKey: ['classes'], queryFn: () => api.get('/me/classes') });
  }, []);

  useEffect(() => {
    // Skip on initial mount
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }

    // Scroll to top on navigation
    window.scrollTo(0, 0);

    // Move focus to the main heading for screen readers
    requestAnimationFrame(() => {
      const heading = document.querySelector('main h1, main h2');
      if (heading instanceof HTMLElement) {
        heading.setAttribute('tabindex', '-1');
        heading.focus({ preventScroll: true });
      }
    });
  }, [pathname]);

  return (
    <div className="min-h-dvh" style={{ background: '#FFFBF5', fontFamily: 'Nunito, sans-serif' }}>
      <LoadingBar />
      <StudentNav />
      <Outlet />
    </div>
  );
}
