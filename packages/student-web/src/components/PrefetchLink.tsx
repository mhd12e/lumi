import { Link, type LinkProps } from 'react-router-dom';
import { useCallback } from 'react';

// Map route patterns to their lazy import functions for prefetching
const ROUTE_CHUNKS: Record<string, () => Promise<unknown>> = {
  '/': () => import('../pages/HomePage'),
  '/progress': () => import('../pages/ProgressPage'),
  '/settings': () => import('../pages/SettingsPage'),
  '/class/': () => import('../pages/ClassLessonsPage'),
};

function prefetchRoute(to: string) {
  for (const [pattern, loader] of Object.entries(ROUTE_CHUNKS)) {
    if (to === pattern || (pattern.endsWith('/') && to.startsWith(pattern))) {
      loader();
      return;
    }
  }
}

export function PrefetchLink({ to, children, ...props }: LinkProps) {
  const handleIntent = useCallback(() => {
    if (typeof to === 'string') prefetchRoute(to);
  }, [to]);

  return (
    <Link
      to={to}
      onMouseEnter={handleIntent}
      onFocus={handleIntent}
      {...props}
    >
      {children}
    </Link>
  );
}
