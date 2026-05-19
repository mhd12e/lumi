import { useEffect, lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useAuthStore } from './stores/auth.store';
import { ProtectedRoute } from './components/ProtectedRoute';
import { AppShell } from './components/AppShell';
import { LessonViewerPage } from './pages/LessonViewerPage';
import { OfflineIndicator } from './components/OfflineIndicator';
import { SkipLink } from './components/SkipLink';
import { ErrorBoundary } from './components/ErrorBoundary';
import { DemoLockModal } from './components/DemoLockModal';

// Route-level code splitting
const LoginPage = lazy(() => import('./pages/LoginPage').then(m => ({ default: m.LoginPage })));
const HomePage = lazy(() => import('./pages/HomePage').then(m => ({ default: m.HomePage })));
const ClassLessonsPage = lazy(() => import('./pages/ClassLessonsPage').then(m => ({ default: m.ClassLessonsPage })));
const ProgressPage = lazy(() => import('./pages/ProgressPage').then(m => ({ default: m.ProgressPage })));
const SettingsPage = lazy(() => import('./pages/SettingsPage').then(m => ({ default: m.SettingsPage })));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      gcTime: 5 * 60_000,
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

function PageFallback() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-6">
      <div className="space-y-4 animate-pulse">
        <div className="h-8 w-48 rounded bg-line-subtle" />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 rounded-lg border border-line bg-surface" />
          ))}
        </div>
        <div className="h-32 rounded-lg border border-line bg-surface" />
      </div>
    </main>
  );
}

function App() {
  const loadUser = useAuthStore((s) => s.loadUser);

  useEffect(() => {
    loadUser();
  }, [loadUser]);

  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <SkipLink />
        <DemoLockModal />
        <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
          <Suspense fallback={<PageFallback />}>
            <Routes>
              <Route path="/login" element={<LoginPage />} />
              {/* Lesson viewer has its own nav layout */}
              <Route
                path="/lesson/:id"
                element={
                  <ProtectedRoute>
                    <LessonViewerPage />
                  </ProtectedRoute>
                }
              />
              {/* All other pages share the persistent shell */}
              <Route element={<ProtectedRoute><AppShell /></ProtectedRoute>}>
                <Route index element={<HomePage />} />
                <Route path="/class/:classId" element={<ClassLessonsPage />} />
                <Route path="/progress" element={<ProgressPage />} />
                <Route path="/settings" element={<SettingsPage />} />
              </Route>
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
          <OfflineIndicator />
        </BrowserRouter>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}

export default App;
