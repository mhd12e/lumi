import { useEffect, lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate, Outlet } from 'react-router-dom';
import { useAuthStore } from './stores/auth.store';
import { ProtectedRoute } from './components/ProtectedRoute';
import { ToastProvider } from './components/Toast';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Layout } from './components/Layout';
import { DemoLockModal } from './components/DemoLockModal';

// Public pages (no split needed - small)
import { LandingPage } from './pages/LandingPage';
import { SetupPage } from './pages/SetupPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';

// Route-level code splitting for app pages
const DashboardPage = lazy(() => import('./pages/DashboardPage').then(m => ({ default: m.DashboardPage })));
const ClassesPage = lazy(() => import('./pages/ClassesPage').then(m => ({ default: m.ClassesPage })));
const ClassDetailPage = lazy(() => import('./pages/ClassDetailPage').then(m => ({ default: m.ClassDetailPage })));
const LessonsPage = lazy(() => import('./pages/LessonsPage').then(m => ({ default: m.LessonsPage })));
const LessonDetailPage = lazy(() => import('./pages/LessonDetailPage').then(m => ({ default: m.LessonDetailPage })));
const AdaptationPage = lazy(() => import('./pages/AdaptationPage').then(m => ({ default: m.AdaptationPage })));
const AnalyticsPage = lazy(() => import('./pages/AnalyticsPage').then(m => ({ default: m.AnalyticsPage })));
const AuditLogPage = lazy(() => import('./pages/AuditLogPage').then(m => ({ default: m.AuditLogPage })));
const AdminTeachersPage = lazy(() => import('./pages/AdminTeachersPage').then(m => ({ default: m.AdminTeachersPage })));
const AdminStudentsPage = lazy(() => import('./pages/AdminStudentsPage').then(m => ({ default: m.AdminStudentsPage })));
const StudentsPage = lazy(() => import('./pages/StudentsPage').then(m => ({ default: m.StudentsPage })));
const StudentDetailPage = lazy(() => import('./pages/StudentDetailPage').then(m => ({ default: m.StudentDetailPage })));
const TeacherActivityPage = lazy(() => import('./pages/TeacherActivityPage').then(m => ({ default: m.TeacherActivityPage })));
const StudentActivityPage = lazy(() => import('./pages/StudentActivityPage').then(m => ({ default: m.StudentActivityPage })));

function AppShell() {
  return (
    <ProtectedRoute>
      <Layout>
        <Suspense fallback={
          <div className="space-y-4 animate-pulse">
            <div className="h-8 w-48 rounded bg-line-subtle" />
            <div className="h-64 rounded-lg border border-line bg-surface" />
          </div>
        }>
          <Outlet />
        </Suspense>
      </Layout>
    </ProtectedRoute>
  );
}

function App() {
  const loadUser = useAuthStore((s) => s.loadUser);
  useEffect(() => { loadUser(); }, [loadUser]);

  return (
    <ErrorBoundary>
      <ToastProvider>
        <DemoLockModal />
        <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
          <Routes>
            {/* Public */}
            <Route path="/" element={<LandingPage />} />
            <Route path="/app/setup" element={<SetupPage />} />
            <Route path="/app/login" element={<LoginPage />} />
            <Route path="/app/register" element={<RegisterPage />} />

            {/* Protected app routes - persistent shell */}
            <Route path="/app" element={<AppShell />}>
              <Route index element={<DashboardPage />} />
              <Route path="classes" element={<ClassesPage />} />
              <Route path="classes/:id" element={<ClassDetailPage />} />
              <Route path="classes/:classId/lessons" element={<LessonsPage />} />
              <Route path="classes/:classId/analytics" element={<AnalyticsPage />} />
              <Route path="lessons/:id" element={<LessonDetailPage />} />
              <Route path="lessons/:lessonId/adapt" element={<AdaptationPage />} />
              <Route path="audit" element={<AuditLogPage />} />
              <Route path="admin/teachers" element={<AdminTeachersPage />} />
              <Route path="admin/students" element={<AdminStudentsPage />} />
              <Route path="students" element={<StudentsPage />} />
              <Route path="students/:studentId" element={<StudentDetailPage />} />
              <Route path="admin/activity/teachers/:id" element={<TeacherActivityPage />} />
              <Route path="admin/activity/students/:id" element={<StudentActivityPage />} />
            </Route>

            {/* Catch-all */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </ToastProvider>
    </ErrorBoundary>
  );
}

export default App;
