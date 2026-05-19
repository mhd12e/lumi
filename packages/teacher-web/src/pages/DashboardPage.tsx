import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Users, BookOpen, GraduationCap, ArrowRight, Building2, UserPlus } from 'lucide-react';
import { useAuthStore } from '../stores/auth.store';
import { api } from '../lib/api';
import { Card } from '../components/ui/Card';
import { CenteredSpinner } from '../components/ui/Spinner';
import { EmptyState } from '../components/ui/EmptyState';

interface ClassSummary {
  id: string;
  name: string;
  grade: string;
  subject: string;
  _count: { students: number; lessons: number };
}

interface AdminStats {
  totalTeachers: number;
  totalStudents: number;
  totalLessons: number;
}

function StatTile({ icon: Icon, label, value }: { icon: React.ComponentType<{ className?: string }>; label: string; value: number }) {
  return (
    <Card padded className="flex items-center gap-4">
      <span className="inline-flex h-10 w-10 flex-none items-center justify-center rounded-lg bg-lumi-50 text-lumi-700" aria-hidden="true">
        <Icon className="h-5 w-5" />
      </span>
      <div className="min-w-0">
        <p className="text-xs font-medium text-ink-muted">{label}</p>
        <p className="mt-0.5 text-2xl font-semibold tabular-nums text-ink-primary">{value}</p>
      </div>
    </Card>
  );
}

export function DashboardPage() {
  const { user } = useAuthStore();
  const isAdmin = user?.role === 'ADMIN';
  const [classes, setClasses] = useState<ClassSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [adminStats, setAdminStats] = useState<AdminStats | null>(null);

  useEffect(() => {
    api.get('/classes').then(setClasses).catch(() => {}).finally(() => setLoading(false));
    if (isAdmin) {
      api.get('/admin/dashboard').then(setAdminStats).catch(() => {});
    }
  }, [isAdmin]);

  const totalStudents = classes.reduce((sum, c) => sum + c._count.students, 0);
  const totalLessons = classes.reduce((sum, c) => sum + c._count.lessons, 0);

  return (
    <div>
      <header className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight text-ink-primary">Dashboard</h1>
        <p className="mt-1 text-sm text-ink-muted">Welcome back, {user?.name}.</p>
      </header>

      <div className="mb-8 grid gap-3 sm:grid-cols-3">
        <StatTile icon={GraduationCap} label="Classes" value={classes.length} />
        <StatTile icon={Users} label="Students" value={totalStudents} />
        <StatTile icon={BookOpen} label="Lessons" value={totalLessons} />
      </div>

      {isAdmin && adminStats && (
        <section className="mb-8" aria-labelledby="admin-overview">
          <div className="mb-3 flex items-center gap-2">
            <Building2 className="h-4 w-4 text-ink-muted" aria-hidden="true" />
            <h2 id="admin-overview" className="text-sm font-semibold text-ink-secondary">School overview</h2>
          </div>
          <div className="mb-3 grid gap-3 sm:grid-cols-3">
            <StatTile icon={UserPlus} label="Teachers" value={adminStats.totalTeachers} />
            <StatTile icon={Users} label="Students" value={adminStats.totalStudents} />
            <StatTile icon={BookOpen} label="Lessons" value={adminStats.totalLessons} />
          </div>
          <div className="flex flex-wrap gap-2">
            <Link to="/app/admin/teachers" className="btn btn-sm btn-secondary">Manage teachers</Link>
            <Link to="/app/admin/students" className="btn btn-sm btn-secondary">Manage students</Link>
          </div>
        </section>
      )}

      <section aria-labelledby="your-classes">
        <h2 id="your-classes" className="mb-3 text-sm font-semibold text-ink-secondary">Your classes</h2>
        {loading ? (
          <CenteredSpinner />
        ) : classes.length === 0 ? (
          <EmptyState
            icon={<GraduationCap className="h-5 w-5" />}
            title="No classes yet"
            description="Create your first class to get started."
            action={<Link to="/app/classes" className="btn btn-sm btn-primary">New class</Link>}
          />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {classes.map((cls) => (
              <Link
                key={cls.id}
                to={`/app/classes/${cls.id}`}
                className="group rounded-lg border border-line bg-surface p-4 shadow-card transition-shadow hover:shadow-elevated"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-ink-primary">{cls.name}</p>
                    <p className="mt-0.5 text-xs font-medium text-ink-muted">
                      {cls.grade} · {cls.subject}
                    </p>
                  </div>
                  <ArrowRight className="h-4 w-4 flex-none text-ink-subtle transition-transform group-hover:translate-x-0.5 group-hover:text-lumi-600" aria-hidden="true" />
                </div>
                <p className="mt-3 text-xs text-ink-subtle">
                  {cls._count.students} students · {cls._count.lessons} lessons
                </p>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
