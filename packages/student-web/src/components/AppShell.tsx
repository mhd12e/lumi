import { Outlet, useLocation } from 'react-router-dom';
import { useEffect, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { StudentNav } from './StudentNav';
import { LoadingBar } from './LoadingBar';
import { api } from '../lib/api';

export function AppShell() {
  const { pathname } = useLocation();
  const isFirstRender = useRef(true);
  const queryClient = useQueryClient();

  // Prefetch home-page data so back-navigation feels instant.
  useEffect(() => {
    queryClient.prefetchQuery({ queryKey: ['progress'], queryFn: () => api.get('/me/progress') });
    queryClient.prefetchQuery({ queryKey: ['classes'], queryFn: () => api.get('/me/classes') });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (isFirstRender.current) { isFirstRender.current = false; return; }
    window.scrollTo(0, 0);
    requestAnimationFrame(() => {
      const heading = document.querySelector('main h1, main h2');
      if (heading instanceof HTMLElement) {
        heading.setAttribute('tabindex', '-1');
        heading.focus({ preventScroll: true });
      }
    });
  }, [pathname]);

  return (
    <div className="min-h-dvh bg-surface-subtle">
      <LoadingBar />
      <StudentNav />
      <Outlet />
    </div>
  );
}
