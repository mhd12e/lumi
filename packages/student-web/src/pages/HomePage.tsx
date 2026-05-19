import { PrefetchLink } from '../components/PrefetchLink';
import { useAuthStore } from '../stores/auth.store';
import { useProgress, useClasses } from '../lib/queries';
import { Flame, CheckCircle2, Clock, BookOpen, ArrowRight, Activity } from 'lucide-react';
import { Card } from '../components/ui/Card';
import { EmptyState } from '../components/ui/EmptyState';

interface StatProps {
  Icon: typeof Flame;
  label: string;
  value: number | undefined;
  loading: boolean;
  tone: 'lumi' | 'blue' | 'amber' | 'purple';
}

const TONE_BG: Record<StatProps['tone'], string> = {
  lumi:   'bg-lumi-50    text-lumi-700',
  blue:   'bg-info-50    text-info-700',
  amber:  'bg-warning-50 text-warning-700',
  purple: 'bg-info-50    text-info-700',
};

function StatCard({ Icon, label, value, loading, tone }: StatProps) {
  return (
    <Card padded className="flex flex-col items-center gap-2 text-center">
      <span className={['inline-flex h-9 w-9 items-center justify-center rounded-full', TONE_BG[tone]].join(' ')} aria-hidden="true">
        <Icon className="h-4 w-4" />
      </span>
      <p className="text-2xl font-bold tabular-nums text-ink-primary">
        {loading ? '—' : value ?? 0}
      </p>
      <p className="text-xs font-semibold text-ink-muted">{label}</p>
    </Card>
  );
}

export function HomePage() {
  const { student } = useAuthStore();
  const { data: progress, isLoading: loadingProgress } = useProgress();
  const { data: classes = [], isLoading: loadingClasses } = useClasses();

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  return (
    <main id="main" className="mx-auto max-w-3xl px-4 py-8">
      {/* Hero */}
      <div className="mb-8">
        <p className="text-sm font-semibold text-lumi-600">{greeting}</p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight text-ink-primary">{student?.firstName}</h1>
      </div>

      {/* Personal stats */}
      <div className="mb-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard Icon={Flame}        label="Streak"        value={progress?.streak}        loading={loadingProgress} tone="amber"  />
        <StatCard Icon={CheckCircle2} label="Completed"     value={progress?.completed}     loading={loadingProgress} tone="lumi"   />
        <StatCard Icon={Clock}        label="In progress"   value={progress?.inProgress}    loading={loadingProgress} tone="blue"   />
        <StatCard Icon={BookOpen}     label="Total lessons" value={progress?.totalLessons}  loading={loadingProgress} tone="purple" />
      </div>

      {/* My Classes */}
      <section className="mb-10">
        <h2 className="mb-4 text-lg font-bold text-ink-primary">My classes</h2>

        {loadingClasses ? (
          <div className="space-y-3">
            {[1, 2].map((i) => (
              <Card key={i} padded className="animate-pulse">
                <div className="flex items-start justify-between">
                  <div className="flex-1 space-y-2">
                    <div className="h-5 w-32 rounded bg-line-subtle" />
                    <div className="h-3 w-24 rounded bg-line-subtle" />
                    <div className="h-3 w-20 rounded bg-line-subtle" />
                  </div>
                  <div className="h-9 w-28 rounded-md bg-line-subtle" />
                </div>
                <div className="mt-3 h-2 w-full rounded-full bg-line-subtle" />
              </Card>
            ))}
          </div>
        ) : classes.length === 0 ? (
          <EmptyState
            icon={<BookOpen className="h-5 w-5" />}
            title="No classes assigned yet"
            description="Your teacher will add you to a class soon."
          />
        ) : (
          <ul className="space-y-3">
            {classes.map((cls) => {
              const pct = cls.totalLessons > 0
                ? Math.round((cls.completedLessons / cls.totalLessons) * 100)
                : 0;

              return (
                <li key={cls.classId}>
                  <Card padded>
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <h3 className="font-bold text-ink-primary">{cls.className}</h3>
                        <p className="mt-0.5 text-xs font-medium text-ink-muted">{cls.grade} · {cls.subject}</p>
                        <p className="mt-0.5 text-xs text-ink-subtle">{cls.teacherName}</p>
                      </div>
                      <PrefetchLink
                        to={`/class/${cls.classId}`}
                        className="btn btn-sm btn-soft flex-none"
                      >
                        Open class
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </PrefetchLink>
                    </div>
                    <div className="mt-4">
                      <div className="mb-1 flex justify-between text-xs font-semibold text-ink-muted">
                        <span>{cls.completedLessons}/{cls.totalLessons} lessons</span>
                        <span className="tabular-nums">{pct}%</span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-line-subtle">
                        <div
                          className="h-full rounded-full bg-lumi-500 transition-all duration-500"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  </Card>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Recent Activity */}
      {progress?.recentActivity && progress.recentActivity.length > 0 && (
        <section className="mb-10">
          <div className="mb-4 flex items-center gap-2">
            <Activity className="h-4 w-4 text-ink-muted" aria-hidden="true" />
            <h2 className="text-lg font-bold text-ink-primary">Recent activity</h2>
          </div>
          <Card>
            <ul className="divide-y divide-line" aria-label="Recent activity">
              {progress.recentActivity.slice(0, 5).map((item) => (
                <li key={item.id} className="flex items-center justify-between px-5 py-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-ink-primary">{item.lessonTitle}</p>
                    <p className="mt-0.5 text-xs text-ink-muted">{item.event}</p>
                  </div>
                  <time className="ml-4 flex-none text-xs tabular-nums text-ink-subtle">
                    {new Date(item.date).toLocaleDateString()}
                  </time>
                </li>
              ))}
            </ul>
          </Card>
        </section>
      )}
    </main>
  );
}
